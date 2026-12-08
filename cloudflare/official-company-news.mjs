import {AI_COMPANIES} from '../app/ai-universe.mjs';
import {AI_SECTORS,publicInstruments} from '../app/instrument-catalog.mjs';
import {normalizeNewsKeyword,uniqueNewsSymbol} from '../app/news-search.mjs';
import {enrichOfficialNewsEvent,matchesOfficialSourceLanguage,readOfficialSourceLanguage} from '../app/official-news-language.mjs';
import {loadTwseFundAnnouncements} from './taiwan-fund-announcements.mjs';
import {collectionDatabase} from './collection-database.mjs';

export const OFFICIAL_COMPANY_NEWS_CRON = '7,22,37 * * * *';
const taipeiFeed = 'https://openapi.twse.com.tw/v1/opendata/t187ap04_L';
const twseFundCalendar = 'https://openapi.twse.com.tw/v1/exchangeReport/TWT48U_ALL';
const taiwanEtfSymbols = ['0050','006208'];
const taipeiDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});
const mops = 'https://mops.twse.com.tw/';
const taiwanIssuers = new Map([
 ['2330', ['2330','TSM']], ['2317', ['2317']], ['2454', ['2454']],
 ['3711', ['3711']], ['2382', ['2382']],
]);
const usIssuers = AI_COMPANIES.map(({symbol,cik,name}) => ({symbols:[symbol],cik,name})).concat([
  {symbols:['ASML'],cik:'0000937966',name:'ASML'},
  {symbols:['2330','TSM'],cik:'0001046179',name:'TSMC'},
  {symbols:['WDAY'],cik:'0001327811',name:'Workday'},
  {symbols:['IAU'],cik:'0001278680',name:'iShares Gold Trust',fund:true},
 ]);
const usFunds = [
 {symbol:'IVV',cik:'0001100663',series:'S000004310',legacy:true},
 {symbol:'VTI',cik:'0000036405',series:'S000002848',legacy:true},
 {symbol:'QQQ',cik:'0001067839',series:'S000101292',legacy:true},
 {symbol:'CIBR',cik:'0001364608',series:'S000050385',legacy:true},
 {symbol:'ITOT',cik:'0001100663',series:'S000004317'},
 {symbol:'IXUS',cik:'0001100663',series:'S000038931'},
 {symbol:'SGOV',cik:'0001100663',series:'S000068768'},
 {symbol:'QQQM',cik:'0001378872',series:'S000069448'},
 {symbol:'SMH',cik:'0001137360',series:'S000034411'},
 {symbol:'EWJ',cik:'0000930667',series:'S000004249'},
 {symbol:'EZU',cik:'0000930667',series:'S000004268'},
 {symbol:'BND',cik:'0000794105',series:'S000002564'},
];
const legacyIssuers = new Set(['NVDA','MSFT','AMD','AVGO','AMZN','ASML','2330']);
const sourceRegistry = [
 ...usIssuers.map(issuer=>({id:`sec-${issuer.cik}`,market:'US',symbols:issuer.symbols,legacy:legacyIssuers.has(issuer.symbols[0]),issuer})),
 ...usFunds.map(fund=>({id:`sec-fund-${fund.cik}${fund.legacy?'':`-${fund.symbol}`}`,market:'US',symbols:[fund.symbol],legacy:fund.legacy===true,fund})),
 {id:'twse',market:'TW',symbols:[...new Set([...taiwanIssuers.values()].flat())].sort(),legacy:true},
 {id:'twse-etf-calendar',market:'TW',symbols:taiwanEtfSymbols,legacy:false},
].map((source,index)=>({...source,shard:index%2}));
export const OFFICIAL_NEWS_SOURCES = sourceRegistry.map(({id,market,symbols,legacy,shard,issuer,fund})=>({id,market,symbols,legacy,shard,cik:issuer?.cik??fund?.cik??null,series:fund?.series??null}));
export const OFFICIAL_COMPANY_NEWS_SYMBOLS = [...new Set(OFFICIAL_NEWS_SOURCES.flatMap(({symbols})=>symbols))].sort();
export const PENDING_OFFICIAL_NEWS_SYMBOLS = publicInstruments.map(({symbol})=>symbol).filter(symbol=>!OFFICIAL_COMPANY_NEWS_SYMBOLS.includes(symbol)).sort();
const officialSymbols = new Set(OFFICIAL_COMPANY_NEWS_SYMBOLS);
const pendingSymbols = new Set(PENDING_OFFICIAL_NEWS_SYMBOLS);
const listedForms = /^(8-K|10-K|10-Q|6-K|20-F)(\/A)?$/;
const fundForms = /^(497K?|N-CEN|N-CSR[S]?|NPORT-P|N-1A|485BPOS)(\/A)?$/;
const datePattern = /^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/;
const timestampPattern = /^20\d\d-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/;
const userAgent = 'QuantPath Labs official filings contact@quantpathlabs.com';
const secLookbackDays = 90;
const sourceRetryLimit = 5;

function dateOnly(value) {
 return datePattern.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}

function stamp(value) {
 return timestampPattern.test(value) && dateOnly(value.slice(0,10)) && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
}

function rocDate(value) {
 const match = /^(\d{3})(\d{2})(\d{2})$/.exec(value);
 if (!match) return null;
 const date = `${1911 + Number(match[1])}-${match[2]}-${match[3]}`;
 return dateOnly(date) ? date : null;
}

export function parseSecCompanyNews(payload, issuer, now, {cutoff} = {}) {
 if (String(payload?.cik).padStart(10,'0') !== issuer.cik) throw Error('sec-cik-mismatch');
 const recent = payload.filings?.recent;
 const required = ['accessionNumber','form','filingDate','acceptanceDateTime','reportDate'];
 if (!required.every(key => Array.isArray(recent?.[key]) && recent[key].length === recent.accessionNumber.length)) throw Error('sec-payload');
 const start = new Date(now.getTime()-secLookbackDays * 86400000).toISOString().slice(0,10);
 const end = now.toISOString().slice(0,10);
 const rows = new Map();
 for (const [index, accession] of recent.accessionNumber.entries()) {
  const form = recent.form[index], publishedOn = recent.filingDate[index];
  if (!listedForms.test(form)) continue;
  if (!dateOnly(publishedOn)) throw Error('sec-filing-date');
  if (publishedOn < start || publishedOn > end) continue;
  if (!/^\d{10}-\d{2}-\d{6}$/.test(accession)) throw Error('sec-accession');
  const publishedAt = stamp(recent.acceptanceDateTime[index]);
  if (!publishedAt) throw Error('sec-accepted-time');
  if (cutoff!==undefined && Date.parse(publishedAt)>cutoff) continue;
  if (Date.parse(publishedAt)>now.getTime()+300000) throw Error('sec-accepted-time');
  const eventOn = dateOnly(recent.reportDate[index]) ? recent.reportDate[index] : null;
  const id = `sec-${accession}`;
  const monthlyRevenue = issuer.cik==='0001046179' && form==='6-K' && /^tsm-revenue20\d{6}\.htm$/i.test(recent.primaryDocument?.[index]);
  const earnings = /^(8-K)(\/A)?$/.test(form) && String(recent.items?.[index]??'').split(',').some(item=>item.trim()==='2.02');
  rows.set(id,{
   id, symbols:issuer.symbols, kind:monthlyRevenue?'monthly-revenue':issuer.fund?'fund-filing':'filing',
   titles:monthlyRevenue ? {en:'TSMC reported monthly revenue (SEC Form 6-K)',zh:'台積電發布月營收（SEC 6-K）'}
    : earnings ? {en:`${issuer.name} disclosed results of operations (SEC Form ${form})`,zh:`${issuer.name} 公布營運結果（SEC ${form}）`}
    : {en:`${issuer.name} filed SEC Form ${form}`,zh:`${issuer.name} 提交 SEC ${form} 申報`},
   publishedOn, publishedAt, eventOn,
   url:`https://www.sec.gov/Archives/edgar/data/${Number(issuer.cik)}/${accession.replaceAll('-','')}/${accession}-index.html`,
   source:'SEC EDGAR',
  });
 }
 return [...rows.values()];
}

export async function parseTwseCompanyNews(payload, now) {
 if (!Array.isArray(payload) || payload.length > 2000) throw Error('twse-payload');
 const entries = new Map();
 for (const record of payload) {
  if (typeof record?.['公司代號'] !== 'string' || typeof record['發言日期'] !== 'string') throw Error('twse-schema');
  const symbol = record['公司代號'].trim(), symbols = taiwanIssuers.get(symbol);
  if (!symbols) continue;
  const publishedOn = rocDate(record['發言日期']);
  const clock = /^\d{5,6}$/.test(record['發言時間']) ? record['發言時間'].padStart(6,'0').replace(/^(\d\d)(\d\d)(\d\d)$/,'$1:$2:$3') : null;
  const publishedAt = publishedOn && clock ? stamp(`${publishedOn}T${clock}+08:00`) : null;
  const eventOn = rocDate(record['事實發生日']);
  const title = String(record['主旨 '] ?? record['主旨'] ?? '').replace(/\s+/gu,' ').trim();
  if (!publishedAt || Date.parse(publishedAt)>now.getTime()+300000 || !title || title.length>320) throw Error('twse-announcement');
  const identity = `${symbol}|${publishedAt}|${title}`;
  entries.set(identity,{
   symbols, kind:'announcement', titles:{en:`${symbol} material announcement`,zh:title},
   publishedAt, publishedOn, eventOn, url:mops, source:'TWSE / MOPS',
  });
 }
 return Promise.all([...entries].map(async ([identity,row])=>{
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity)));
  return {id:`twse-${[...digest].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`,...row};
 }));
}

export function parseTwseFundCalendar(payload, now) {
 const checkedOn = taipeiDate.format(now);
 const recentBoundary = taipeiDate.format(new Date(now.getTime() - 3 * 86400000));
 const futureBoundary = taipeiDate.format(new Date(now.getTime() + 45 * 86400000));
 if (!Array.isArray(payload) || !payload.length || payload.length > 2000) throw Error('twse-fund-calendar-payload');
 let current = false;
 const events = new Map();
 for (const row of payload) {
  const eventOn = rocDate(row?.Date);
  if (!eventOn || typeof row.Code !== 'string' || typeof row.Name !== 'string' ||
      typeof row.CashDividend !== 'string' || !['息','權','權息'].includes(row.Exdividend)) throw Error('twse-fund-calendar-schema');
  if (eventOn >= recentBoundary && eventOn <= futureBoundary) current = true;
  if (!taiwanEtfSymbols.includes(row.Code) || !row.Exdividend.includes('息') || eventOn < recentBoundary) continue;
  const id = `twse-etf-exdiv-${row.Code}-${eventOn}`;
  const cash = /^\d{1,6}(?:\.\d{1,8})?$/.test(row.CashDividend) && Number(row.CashDividend)>0 ? Number(row.CashDividend) : null;
  const event = {
   id, symbols:[row.Code], kind:'fund-calendar',
   titles:{
    en:`${row.Code} ex-dividend date ${eventOn}${cash===null?'':` (NT$ ${cash} per unit)`}`,
    zh:`${row.Code} 除息日 ${eventOn}${cash===null?'':`（每單位新台幣 ${cash} 元）`}`,
   },
   publishedOn:checkedOn, publishedAt:now.toISOString(), eventOn, url:twseFundCalendar,
   source:'TWSE OpenAPI / ex-dividend calendar',
  };
  if (events.has(id) && events.get(id).titles.en !== event.titles.en) throw Error('twse-fund-calendar-conflict');
  events.set(id,event);
 }
 if (!current) throw Error('twse-fund-calendar-stale');
 return [...events.values()];
}

export function parseSecFundNews(feed, fund, now) {
 const field = (xml, tag) => new RegExp(`<${tag}>([^<]+)</${tag}>`).exec(xml)?.[1];
 const company = /<company-info>([\s\S]*?)<\/company-info>/.exec(feed)?.[1] ?? '';
 if (!feed.includes('xmlns="http://www.w3.org/2005/Atom"') || !feed.includes('</feed>') || field(company,'cik')!==fund.cik) throw Error('fund-feed-identity');
 const start = new Date(now.getTime()-secLookbackDays * 86400000).toISOString().slice(0,10);
 const end = now.toISOString().slice(0,10);
 const results = new Map();
 for (const [,entry] of feed.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
  const form = field(entry,'filing-type');
  if (!fundForms.test(form)) continue;
  const publishedOn = field(entry,'filing-date');
  if (!dateOnly(publishedOn)) throw Error('fund-filing-date');
  if (publishedOn < start || publishedOn > end) continue;
  const accession = field(entry,'accession-number'), publishedAt = stamp(field(entry,'updated'));
  const url = field(entry,'filing-href');
  if (!/^\d{10}-\d{2}-\d{6}$/.test(accession) || !publishedAt || Date.parse(publishedAt)>now.getTime()+300000 ||
   url!==`https://www.sec.gov/Archives/edgar/data/${Number(fund.cik)}/${accession.replaceAll('-','')}/${accession}-index.htm`) throw Error('fund-filing');
  const id = `fund-${fund.symbol}-${accession}`;
  results.set(id,{id,symbols:[fund.symbol],kind:'fund-filing',titles:{en:`${fund.symbol} filed SEC Form ${form}`,zh:`${fund.symbol} 提交 SEC ${form} 基金申報`},
   publishedOn,publishedAt,eventOn:null,url,source:'SEC EDGAR'});
 }
 return [...results.values()];
}

async function downloadText(fetcher, url, accept) {
 const response = await fetcher(url,{
  headers:{Accept:accept,'User-Agent':userAgent},
  signal:AbortSignal.timeout(12_000),redirect:'manual',
 });
 const maxBytes = 4_000_000;
 if (response.status===429 || response.status>=500) throw Error('source-temporary');
 if (!response.ok || !response.body || Number(response.headers.get('content-length'))>maxBytes) throw Error('source-http');
 const reader = response.body.getReader(), decoder = new TextDecoder();
 let bytes = 0, raw = '';
 try {
  for (;;) {
   const {done,value} = await reader.read();
   if (done) break;
   bytes += value.byteLength;
   if (bytes>maxBytes) {await reader.cancel();throw Error('source-size');}
   raw += decoder.decode(value,{stream:true});
  }
 } finally {reader.releaseLock();}
 return raw+decoder.decode();
}

const downloadJson = async (fetcher,url) => JSON.parse(await downloadText(fetcher,url,'application/json'));

function databaseUrl(env, procedure) {
 return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.SUPABASE_URL??'') ? `${env.SUPABASE_URL}/rest/v1/rpc/${procedure}` : null;
}

async function databaseCall(fetcher, url, key, payload) {
 const headers = {apikey:key,'Content-Type':'application/json'};
 if (!key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_')) headers.Authorization = `Bearer ${key}`;
 const response = await fetcher(url,{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(20_000)});
 if (response.status===404 && (await response.json().catch(()=>null))?.code==='PGRST202') throw Error('database-rpc-unavailable');
 if (!response.ok) throw Error('database-http');
 return response.json();
}

function successfulReport(source,events) {
 // The archive stores bilingual titles. The read layer attaches summaries, provenance, and review status.
 return {source,status:'ok',events:events.map(event=>{
  const {titles}=enrichOfficialNewsEvent(event);
  return titles===event.titles ? event : {...event,titles};
 })};
}

export async function collectOfficialCompanyNews(env, fetcher=fetch, scheduledAt=new Date(), now=new Date()) {
 const call = collectionDatabase(env,'official-news',fetcher);
 if (!call) return {status:'awaiting-configuration'};
 // Cloudflare's trigger time can include seconds. Postgres identifies a receipt by its UTC slot.
 const slotAt=new Date(scheduledAt);
 slotAt.setUTCSeconds(0,0);
 const minute=slotAt.getUTCMinutes();
 if (![7,22,37].includes(minute)) throw Error('invalid-collection-slot');
 const slotTime=slotAt.toISOString();
 if (minute===22) {
  const source='twse-etf-announcements';
  let report;
  try {
   const events=await loadTwseFundAnnouncements(url=>downloadText(fetcher,url,'text/html'),now);
   report=successfulReport(source,events);
  } catch (error) {
   const reason=error instanceof Error && /^twse-etf-(?:list|detail)-[a-z]+$/.test(error.message) ? error.message : 'source-unavailable';
   console.warn(JSON.stringify({event:'official_company_news_source',source,reason}));
   report={source,status:'unavailable',events:[]};
  }
  const receipt=await call('collect_twse_etf_announcements',{p_scheduled_at:slotTime,p_reports:[report]});
  return verifyDailyChecks(call,slotAt,2,receipt,1);
 }
 async function collect({id:source,issuer,fund}) {
  try {
   let events;
   if(issuer) events= parseSecCompanyNews(await downloadJson(fetcher,`https://data.sec.gov/submissions/CIK${issuer.cik}.json`),issuer,now);
   else if(fund) {
    const url = `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${fund.series}&owner=exclude&count=20&output=atom`;
    events= parseSecFundNews(await downloadText(fetcher,url,'application/atom+xml'),fund,now);
   } else if (source==='twse-etf-calendar') events=parseTwseFundCalendar(await downloadJson(fetcher,twseFundCalendar),now);
   else events=await parseTwseCompanyNews(await downloadJson(fetcher,taipeiFeed),now);
   return {report:successfulReport(source,events),retry:false};
  } catch(error) {
   const retry=error?.message==='source-temporary'||error?.name==='TimeoutError'||error?.name==='TypeError';
   return {report:{source,status:'unavailable',events:[]},retry};
  }
 }
 const shard = minute===7?0:1;
 const sources = sourceRegistry.filter(source=>source.shard===shard);
 const reports = [];
 const retries = [];
 // Separate half-hour invocations each stay below the Worker subrequest cap. Space out SEC requests across both hosts.
 for (const [index,source] of sources.entries()) {
  if(index) await new Promise(resolve=>setTimeout(resolve,125));
  const {report,retry} = await collect(source);
  reports.push(report);
  if(retry&&retries.length<sourceRetryLimit) retries.push(index);
 }
 for(const index of retries) {
  await new Promise(resolve=>setTimeout(resolve,250));
  reports[index]=(await collect(sources[index])).report;
 }
 const receipt = await call('collect_official_company_news_shard',{p_scheduled_at:slotTime,p_shard:shard,p_reports:reports});
 return verifyDailyChecks(call,slotAt,shard,receipt,reports.length);
}

async function verifyDailyChecks(call,scheduledAt,shard,receipt,reportsExpected) {
 if (!receipt || !['ready','partial','unavailable'].includes(receipt.status) || receipt.sourcesWritten!==reportsExpected ||
     !Number.isInteger(receipt.sourcesSucceeded) || receipt.sourcesSucceeded<0 || receipt.sourcesSucceeded>reportsExpected ||
     receipt.shard!==shard || Date.parse(receipt.scheduledAt)!==scheduledAt.getTime()) throw Error('database-receipt');
 const day = taipeiDate.format(scheduledAt);
 const [slot,daily]=await Promise.all([
  call('read_official_news_collection_receipt',{p_scheduled_at:scheduledAt.toISOString(),p_shard:shard}),
  call('read_official_news_daily_checks',{p_day:day}),
 ]);
 if (!slot || slot.shard!==shard || Date.parse(slot.scheduledAt)!==scheduledAt.getTime() ||
     slot.sourcesExpected!==reportsExpected || slot.sourcesStored!==reportsExpected ||
     !Number.isInteger(slot.sourcesSucceeded) || slot.sourcesSucceeded<receipt.sourcesSucceeded ||
     slot.sourcesSucceeded>reportsExpected) throw Error('database-slot-readback');
 const expected = new Set(publicInstruments.map(({symbol,market})=>`${market==='TW-listed'?'TW':'US'}:${symbol}`));
 const returned = new Set(daily?.checks?.map(({market,symbol})=>`${market}:${symbol}`));
 if (daily?.day!==day || daily.listingsTotal!==expected.size || daily.checks?.length!==expected.size ||
     returned.size!==expected.size || [...returned].some(key=>!expected.has(key)) ||
     !Number.isInteger(receipt.dailyChecks?.listingsAttempted) || !Number.isInteger(daily.listingsAttempted) ||
     daily.listingsAttempted<receipt.dailyChecks.listingsAttempted) throw Error('database-daily-checks-readback');
 const {checks,...dailyChecks} = daily;
 const status=slot.sourcesSucceeded===reportsExpected?'ready':slot.sourcesSucceeded>0?'partial':'unavailable';
 return {...receipt,status,sourcesSucceeded:slot.sourcesSucceeded,slotReadBack:true,dailyChecks:{...dailyChecks,readBack:true}};
}

export function companyNewsQuery(params) {
 const symbol = (params.get('symbol') ?? '').trim().toUpperCase() || null;
 const input = params.get('limit') ?? '10';
 const offset = params.get('offset') ?? '0';
 const market = (params.get('market') ?? '').trim().toUpperCase() || null;
 const theme = (params.get('theme') ?? '').trim().toLowerCase() || null;
 const from = (params.get('from') ?? '').trim() || null;
 const to = (params.get('to') ?? '').trim() || null;
 const q = normalizeNewsKeyword(params.get('q')) || null;
 const languageInput = params.get('sourceLanguage');
 const sourceLanguage = readOfficialSourceLanguage(languageInput);
 if ((symbol && !/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol)) || !/^\d{1,2}$/.test(input) || Number(input)<1 || Number(input)>30 ||
  !/^\d{1,5}$/.test(offset) || Number(offset)>10000 || (market && !['US','TW'].includes(market)) ||
  (theme && !Object.hasOwn(AI_SECTORS,theme) && theme!=='funds') || (from && !dateOnly(from)) || (to && !dateOnly(to)) ||
  (from && to && from>to) || (q && (q.length>100 || /[\p{Cc}]/u.test(q))) || (languageInput && !sourceLanguage)) return null;
 return {symbol,limit:Number(input),market,theme,from,to,q,offset:Number(offset),...(sourceLanguage?{sourceLanguage}:{})};
}

const emptyNews = {events:[],status:'unavailable',checkedAt:null,lastSuccessfulAt:null,hasMore:false,nextOffset:null,sourceStates:[],
 coverage:null,pendingCoverage:PENDING_OFFICIAL_NEWS_SYMBOLS};
const validCompanyFeed = result => Array.isArray(result?.events) && ['ready','partial','unavailable'].includes(result.status);
const localizedFeed = (feed,sourceLanguage) => ({...feed,events:feed.events.map(enrichOfficialNewsEvent)
 .filter(event=>matchesOfficialSourceLanguage(event.originalLanguage,sourceLanguage))});

async function readLegacyOfficialCompanyNews(env,query,exactSymbol,fetcher) {
 const {symbol,limit,market,theme,from,to,q,offset,sourceLanguage} = query;
 const filtered = Boolean(market || theme || from || to || offset || sourceLanguage || (q && (symbol || !exactSymbol)));
 const url = databaseUrl(env,'read_official_company_news');
 const legacy = await databaseCall(fetcher,url,env.SUPABASE_ANON_KEY,{p_symbol:filtered?null:exactSymbol,p_limit:filtered?1:limit});
 if (!validCompanyFeed(legacy)) return emptyNews;
 const coverage = Array.isArray(legacy.coverage) ? legacy.coverage : [];
 const covered = new Set(coverage);
 const pendingCoverage = publicInstruments.map(({symbol})=>symbol).filter(symbol=>!covered.has(symbol)).sort();
 const metadata = {coverage,pendingCoverage,archiveMode:'legacy'};
 if (exactSymbol && !covered.has(exactSymbol)) return {...emptyNews,...metadata,reason:'not-covered',coverageStatus:'pending'};
 if (filtered) return {...emptyNews,...metadata,reason:'archive-filter-unavailable'};
 return localizedFeed({...emptyNews,...legacy,...metadata,coverageStatus:'configured'});
}

export async function readOfficialCompanyNews(env, query, fetcher=fetch) {
 const {symbol,limit,market=null,theme=null,from=null,to=null,q=null,offset=0,sourceLanguage} = query;
 const ticker = q?.toUpperCase();
 const exactSymbol = symbol ?? (officialSymbols.has(ticker) || pendingSymbols.has(ticker) ? ticker : uniqueNewsSymbol(q));
 if (exactSymbol && !officialSymbols.has(exactSymbol)) {
  const pending = pendingSymbols.has(exactSymbol);
  return {...emptyNews,reason:'not-covered',coverageStatus:pending?'pending':'unsupported'};
 }
 // The archive market identifies the source, not the listing. SEC is the
 // English collection, and TWSE is the Chinese collection, also for dual listings.
 const sourceMarket = sourceLanguage === 'en' ? 'US' : sourceLanguage === 'zh-hant' ? 'TW' : null;
 if (sourceMarket && ((market && market!==sourceMarket) ||
     (exactSymbol && !sourceRegistry.some(source=>source.market===sourceMarket && source.symbols.includes(exactSymbol))))) {
  return {...emptyNews,status:'ready',reason:'source-language-mismatch'};
 }
 const url = databaseUrl(env,'search_official_company_news');
 if (!url || !env.SUPABASE_ANON_KEY) return emptyNews;
 try {
  const result = await databaseCall(fetcher,url,env.SUPABASE_ANON_KEY,{
   p_symbol:exactSymbol,p_limit:limit,p_market:sourceMarket??market,p_theme:theme,p_from:from,p_to:to,p_query:!symbol&&exactSymbol?null:q,p_offset:offset,
  });
  return validCompanyFeed(result)? localizedFeed(result,sourceLanguage) : emptyNews;
 } catch (error) {
  if (error?.message!=='database-rpc-unavailable') return emptyNews;
  return readLegacyOfficialCompanyNews(env,query,exactSymbol,fetcher).catch(()=>emptyNews);
 }
}

export async function readOfficialCompanyNewsAdminMetrics(env, fetcher=fetch) {
 const call=collectionDatabase(env,'official-news',fetcher);
 if(!call)return null;
 try {
  const result=await call('official_company_news_admin_metrics',{});
  return result&&Number.isSafeInteger(result.totalEvents)&&Number.isSafeInteger(result.totalReceipts)?result:null;
 }catch{return null;}
}
