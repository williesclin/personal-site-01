import {SEC_MEMBER_AGENT,SEC_SNAPSHOT_PREFERRED,secSnapshotAge} from './member-sec-snapshot.mjs';

// Whole-market snapshots are fetched and cached before filtering. The cache and all
// upstream request URLs are shared by every member and contain no account data.
const secRoot = 'https://www.sec.gov/Archives/edgar/';
const mops = 'https://mops.twse.com.tw/';
const taiwan = {
 TWSE:{url:'https://openapi.twse.com.tw/v1/opendata/t187ap04_L',dataset:'https://data.gov.tw/dataset/18415',symbol:'公司代號',report:'出表日期',source:'TWSE / MOPS'},
 TPEx:{url:'https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O',dataset:'https://data.gov.tw/dataset/18418',symbol:'SecuritiesCompanyCode',report:'Date',source:'TPEx / MOPS'},
};
const secSource = 'SEC EDGAR';
const dayMillis = 86_400_000;
const maxBytes = 3_000_000;
const selectedSecDays = 3;
const staleMillis = 4 * dayMillis;
const allowedForms = /^(8-K|10-K|10-Q|6-K|20-F|40-F)(\/A)?$/;
const symbolPattern = /^[A-Z0-9][A-Z0-9.-]{0,11}$/;
const localFallBackCache = new Map();
const parsedSecSnapshots = new WeakMap();
const sourceDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const sourceDays = {
 'America/New_York':new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}),
 'Asia/Taipei':new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}),
};

function validDay(day) {
 const timestamp = typeof day === 'string' && sourceDate.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
 return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0,10) === day ? day : null;
}

function dayIn(now, timeZone) {
 return sourceDays[timeZone].format(now);
}

function compactDay(value) {
 const match = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(value ?? '');
 return match ? validDay(`${match[1]}-${match[2]}-${match[3]}`) : null;
}

function taiwanDay(value) {
 const match = /^(\d{3})(\d{2})(\d{2})$/.exec(value ?? '');
 return match ? validDay(`${Number(match[1])+1911}-${match[2]}-${match[3]}`) : null;
}

function quarterFor(day) {
 const month = Number(day.slice(5,7));
 return `${day.slice(0,4)}/QTR${Math.ceil(month/3)}/`;
}

function isoNow(now) {
 return new Date(now).toISOString();
}

function fresh(day, today) {
 return Date.parse(today)-Date.parse(day)<=staleMillis;
}

async function download(fetcher, url, accept) {
 const response = await fetcher(url,{
  headers:{Accept:accept,'User-Agent':SEC_MEMBER_AGENT},
  redirect:'manual',signal:AbortSignal.timeout(6000),
 });
 if (!response.ok || !response.body || Number(response.headers.get('content-length'))>maxBytes) throw Error('source-http');
 const reader = response.body.getReader(), decoder = new TextDecoder();
 let size=0, text='';
 try {
  for (;;) {
   const {done,value}=await reader.read();
   if (done) return text+decoder.decode();
   size+=value.byteLength;
   if (size>maxBytes) {await reader.cancel(); throw Error('source-size');}
   text+=decoder.decode(value,{stream:true});
  }
 } finally {reader.releaseLock();}
}

async function cachedPublicSnapshot(key, seconds, now, fetcher, cache, load) {
 const request = new Request(`https://quantpathlabs.com/_market-source-cache/v1/${key}`);
 const entry = fetcher===fetch ? localFallBackCache.get(key) : undefined;
 if (entry?.expires>now) return entry.value;
 let stored;
 try { stored=await cache?.match(request); } catch { /* Continue with the upstream source. */ }
 if (stored) {
  try {return await stored.json();} catch { /* Retry an unreadable cache entry. */ }
 }
 const value=await load();
 if (fetcher===fetch) {
  localFallBackCache.set(key,{expires:now+seconds*1000,value});
  if (localFallBackCache.size>12) localFallBackCache.delete(localFallBackCache.keys().next().value);
 }
 try {
  await cache?.put(request,Response.json(value,{headers:{'Cache-Control':`public, max-age=${seconds}`}}));
 } catch { /* The global snapshot still works when cache storage is unavailable. */ }
 return value;
}

export function parseSecDailyDirectory(payload, quarter, today) {
 const list = payload?.directory?.item;
 if (!Array.isArray(list) || list.length>2500) throw Error('sec-directory');
 const matches = new Set();
 for (const item of list) {
  const match=/^master\.(\d{8})\.idx$/.exec(item?.name ?? '');
  if (!match) continue;
  const day=compactDay(match[1]);
  if (!day || quarterFor(day)!==quarter || item.href!==item.name || item.type!=='file') throw Error('sec-directory');
  if (day<today) matches.add(day);
 }
 return [...matches].sort().reverse();
}

export function parseSecDailyMaster(text, archiveDay) {
 const lines = text.split(/\r?\n/);
 const first = lines.findIndex(line=>line.trim()==='CIK|Company Name|Form Type|Date Filed|File Name');
 if (first<0 || !/^[-]{10,}$/.test(lines[first+1]?.trim() ?? '')) throw Error('sec-index-header');
 const filings=[];
 let total=0;
 for (const line of lines.slice(first+2)) {
  if (!line.trim()) continue;
  total++;
  const fields=line.split('|');
  if (fields.length!==5) throw Error('sec-index-row');
  const [cik,,form,filed,path]=fields;
  if (!allowedForms.test(form)) continue;
  const date=compactDay(filed);
  const document=/^edgar\/data\/(\d{1,10})\/(\d{10}-\d{2}-\d{6})\.txt$/.exec(path);
  if (!/^\d{1,10}$/.test(cik) || !date || date>archiveDay || !document || document[1]!==cik) throw Error('sec-filing');
  const accession=document[2];
  filings.push({cik:cik.padStart(10,'0'),publishedOn:date,
   title:{en:`SEC Form ${form}`,zh:`SEC ${form} 申報`},
   url:`${secRoot}data/${cik}/${accession.replaceAll('-','')}/${accession}-index.html`,
   source:secSource});
 }
 if (!total) throw Error('sec-index-empty');
 return filings;
}

export function parseTaiwanMarketDaily(payload, board, today) {
 const source=taiwan[board];
 if (!source || !Array.isArray(payload) || !payload.length || payload.length>2500) throw Error('tw-daily-payload');
 const records=[], reports=new Set();
 for (const row of payload) {
  const report=taiwanDay(row?.[source.report]);
  const publishedOn=taiwanDay(row?.['發言日期']);
  const symbol=String(row?.[source.symbol] ?? '').trim().toUpperCase();
  const subject=String(row?.['主旨'] ?? row?.['主旨 '] ?? '').replace(/\s+/gu,' ').trim();
  if (!report || report>today || !publishedOn || publishedOn>report || !symbolPattern.test(symbol) || !subject) throw Error('tw-daily-row');
  reports.add(report);
  records.push({symbol,publishedOn,title:{en:`${symbol} material announcement`,zh:subject.slice(0,320)},url:mops,source:source.source});
 }
 const reportDay=[...reports].sort().at(-1);
 const dates=records.map(record=>record.publishedOn).sort();
 return {reportDay,records,from:dates[0],through:dates.at(-1),sourceUrl:source.dataset,sourceLabel:source.source};
}

async function secSnapshot(fetcher, cache, now) {
 const today = dayIn(now,'America/New_York');
 const quarter=quarterFor(today);
 const lookback=quarterFor(new Date(Date.parse(today)-10*dayMillis).toISOString().slice(0,10));
 const quarters=[...new Set([quarter,lookback])];
 const indexes=await Promise.allSettled(quarters.map(part=>cachedPublicSnapshot(
  `sec-directory/${part}${today}`,900,now,fetcher,cache,async()=>{
   const text=await download(fetcher,`${secRoot}daily-index/${part}index.json`,'application/json');
   return parseSecDailyDirectory(JSON.parse(text),part,today);
  },
 )));
 const days=[...new Set(indexes.flatMap(result=>result.status==='fulfilled'?result.value:[]))].sort().reverse().slice(0,selectedSecDays);
 const fetched=await Promise.allSettled(days.map(day=>cachedPublicSnapshot(`sec-index/${day}`,10800,now,fetcher,cache,
  async()=>parseSecDailyMaster(await download(fetcher,`${secRoot}daily-index/${quarterFor(day)}master.${day.replaceAll('-','')}.idx`,'text/plain'),day),
 )));
 const loaded=days.filter((_,index)=>fetched[index]?.status==='fulfilled');
 const through=loaded[0], from=loaded.at(-1);
 const records=fetched.flatMap(result=>result.status==='fulfilled'?result.value:[])
  .filter(record=>record.publishedOn>=from&&record.publishedOn<=through);
 const status=!loaded.length?'source-unavailable':loaded.length===selectedSecDays&&fresh(through,today)?'ready':'partial';
 return {status,records,from,through,sourceUrl:`${secRoot}daily-index/`,sourceLabel:secSource};
}

function verifiedSecSnapshot(snapshot,now) {
 const age=secSnapshotAge(snapshot,now);
 if(age===null)return null;
 const today=dayIn(now,'America/New_York');
 if(!parsedSecSnapshots.has(snapshot)){
  const {days,records}=snapshot;
  const valid=Array.isArray(days)&&days.length===selectedSecDays&&days.every((day,index)=>
   validDay(day)&&(!index||day<days[index-1]))&&Array.isArray(records)&&records.length<=20_000;
  if(!valid)return null;
  const dates=new Set(days), recordsByCik=new Map();
  for(const row of records){
   if(!/^\d{10}$/.test(row?.cik??'')||!dates.has(row.publishedOn)||
      typeof row.title?.en!=='string'||typeof row.title?.zh!=='string'||row.source!==secSource||
      !/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/\d{18}\/\d{10}-\d{2}-\d{6}-index\.html$/.test(row.url??''))return null;
   if(!recordsByCik.has(row.cik))recordsByCik.set(row.cik,[]);
   recordsByCik.get(row.cik).push(row);
  }
  parsedSecSnapshots.set(snapshot,{recordsByCik,from:days.at(-1),through:days[0],sourceUrl:`${secRoot}daily-index/`,
   sourceLabel:secSource,retrievedAt:snapshot.retrievedAt});
 }
 const stored=parsedSecSnapshots.get(snapshot);
 if(!stored||stored.through>=today) return null;
 return {...stored,status:age<=SEC_SNAPSHOT_PREFERRED&&fresh(stored.through,today)?'ready':'partial'};
}

async function availableSecSnapshot(fetcher,cache,now,snapshot) {
 const stored=verifiedSecSnapshot(snapshot,now);
 if(stored?.status==='ready')return stored;
 const current=await secSnapshot(fetcher,cache,now).catch(()=>null);
 if(current?.status==='ready'||current?.status==='partial'&&(!stored||current.through>stored.through))return current;
 return stored??current??{status:'source-unavailable',records:[],sourceUrl:`${secRoot}daily-index/`,sourceLabel:secSource};
}

async function taiwanSnapshot(board, fetcher, cache, now) {
 const entry=taiwan[board];
 const today=dayIn(now,'Asia/Taipei');
 try {
  const value=await cachedPublicSnapshot(`tw-daily/${board}/${today}`,900,now,fetcher,cache,async()=>
   parseTaiwanMarketDaily(JSON.parse(await download(fetcher,entry.url,'application/json')),board,today));
  return {...value,status:fresh(value.through,today)?'ready':'partial'};
 } catch {return {status:'source-unavailable',records:[],sourceUrl:entry.dataset,sourceLabel:entry.source};}
}

function announcementsFor(snapshot, key, value, accept) {
 const found=new Map();
 for (const record of snapshot.recordsByCik?(snapshot.recordsByCik.get(value)??[]):snapshot.records) {
  if (record[key]!==value) continue;
  const {publishedOn,title,url,source}=record;
  const identity=source===secSource?url:`${publishedOn}|${title.zh}`;
  const event={publishedOn,title,url,source};
  if (!found.has(identity)&&(!accept||accept(event))) found.set(identity,event);
 }
 return [...found.values()].sort((a,b)=>b.publishedOn.localeCompare(a.publishedOn)).slice(0,5);
}

/** @param {Array<{symbol:string,market:string,status:string}>} identities
 * @param {{fetcher?:typeof fetch,now?:number,cache?:unknown,filterEvent?:(identity:unknown,event:unknown)=>boolean,snapshot?:unknown}} [options] */
export async function readMemberMarketAnnouncements(identities,{fetcher=fetch,now=Date.now(),cache=globalThis.caches?.default,filterEvent,snapshot:storedSnapshot}={}) {
 const time=Number(now);
 const checkedAt=isoNow(time);
 if (!identities.length) return [];
 const issuers=identities.filter(row=>row.status==='resolved'&&row.instrumentType==='issuer');
 const [us,twse,tpex]=await Promise.all([
  issuers.some(row=>row.market==='US'&&/^\d{10}$/.test(row.cik??''))
   ? availableSecSnapshot(fetcher,cache,time,storedSnapshot)
   : null,
  issuers.some(row=>row.market==='TW'&&row.taiwanBoard==='TWSE')?taiwanSnapshot('TWSE',fetcher,cache,time):null,
  issuers.some(row=>row.market==='TW'&&row.taiwanBoard==='TPEx')?taiwanSnapshot('TPEx',fetcher,cache,time):null,
 ]);
 return identities.map(identity=>{
  const {market,symbol,status,instrumentType,cik,taiwanBoard}=identity;
  const base={market,symbol,checkedAt};
  if (status!=='resolved') return {...base,status:status==='source-unavailable'?'source-unavailable':'unsupported',events:[]};
  if (instrumentType!=='issuer') return {...base,status:'unsupported',events:[]};
  const snapshot=market==='US'&&/^\d{10}$/.test(cik??'')?us:market==='TW'&&taiwanBoard==='TWSE'?twse:market==='TW'&&taiwanBoard==='TPEx'?tpex:null;
  if (!snapshot) return {...base,status:'unsupported',events:[]};
  const {from,through,sourceUrl,sourceLabel,retrievedAt}=snapshot;
  const events=announcementsFor(snapshot,market==='US'?'cik':'symbol',market==='US'?cik:symbol,
   filterEvent?event=>filterEvent(identity,event):null);
  return {...base,status:snapshot.status,from,through,sourceUrl,sourceLabel,events,...(retrievedAt?{retrievedAt}:{})};
 });
}
