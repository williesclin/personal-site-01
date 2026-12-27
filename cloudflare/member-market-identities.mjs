import {SEC_MEMBER_AGENT,SEC_SNAPSHOT_PREFERRED,secSnapshotAge} from './member-sec-snapshot.mjs';

const secCompanyUrl = 'https://www.sec.gov/files/company_tickers_exchange.json';
const secFundUrl = 'https://www.sec.gov/files/company_tickers_mf.json';
const taiwanCompanyUrl = 'https://openapi.twse.com.tw/v1/opendata/t187ap03_L';
const taiwanOtcUrl = 'https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap03_O';
const secDirectory = 'https://www.sec.gov/edgar/search/';
const mops = 'https://mops.twse.com.tw/';
const userAgent = SEC_MEMBER_AGENT;
const refreshInterval = 6 * 60 * 60 * 1000;
const staleLimit = 7 * 24 * 60 * 60 * 1000;
const failureDelay = 5 * 60 * 1000;
const cacheByFetcher = new WeakMap();
const symbolPattern = /^[A-Z0-9][A-Z0-9.-]{0,11}$/;

function normalizedSymbol(value) {
 const symbol = typeof value === 'string' ? value.trim().toUpperCase() : '';
 return symbolPattern.test(symbol) ? symbol : '';
}

function filingCik(value) {
 const digits = String(value);
 return /^\d{1,10}$/.test(digits) && Number(digits) > 0 ? digits.padStart(10,'0') : null;
}

function safeLabel(value) {
 return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/gu,' ').trim().slice(0,200) : '';
}

function rememberUnique(map, symbol, record, identity) {
 if (!map.has(symbol)) {map.set(symbol,record);return;}
 const existing = map.get(symbol);
 if (existing && existing[identity] !== record[identity]) map.set(symbol,null);
}

function secRows(payload, required, selected) {
 if (!Array.isArray(payload?.fields) || !Array.isArray(payload.data) ||
  payload.data.length < 1 || payload.data.length > 100_000) throw Error('sec-directory-shape');
 const positions = required.map(key=>payload.fields.indexOf(key));
 if (positions.some(index=>index<0)) throw Error('sec-directory-fields');
 if(selected){
  const ticker=payload.fields.indexOf(required.includes('ticker')?'ticker':'symbol');
  const result=[];
  let hasTicker=false;
  for(const row of payload.data){
   const raw=Array.isArray(row)?row[ticker]:null;
   if(typeof raw!=='string')continue;
   if(!hasTicker&&normalizedSymbol(raw))hasTicker=true;
   if(selected.has(raw.trim().toUpperCase()))result.push(positions.map(index=>row[index]));
  }
  if(!hasTicker)throw Error('sec-directory-empty');
  return result;
 }
 return payload.data.map(row=>Array.isArray(row)?positions.map(index=>row[index]):[]);
}

export function parseSecCompanyIdentities(payload, selected) {
 const index = new Map();
 for (const [rawCik,rawName,rawTicker,rawExchange] of secRows(payload,['cik','name','ticker','exchange'],selected)) {
  const symbol=normalizedSymbol(rawTicker), cik=filingCik(rawCik), name=safeLabel(rawName), exchange=safeLabel(rawExchange);
  if (!symbol || !cik || !name || !exchange) continue;
  const sourceUrl='https://www.sec.gov/edgar/browse/?'+new URLSearchParams({CIK:cik,owner:'exclude'});
  rememberUnique(index,symbol,{cik,name,exchange,instrumentType:'issuer',sourceUrl,sourceLabel:'SEC EDGAR'},'cik');
 }
 if (!index.size&&!selected) throw Error('sec-company-directory-empty');
 return index;
}

export function parseSecFundIdentities(payload, selected) {
 const index = new Map();
 for (const [rawCik,series,classId,rawTicker] of secRows(payload,['cik','seriesId','classId','symbol'],selected)) {
  const symbol=normalizedSymbol(rawTicker), cik=filingCik(rawCik);
  if (!symbol || !cik || !/^S\d{9}$/.test(series) || !/^C\d{9}$/.test(classId)) continue;
  const sourceUrl='https://www.sec.gov/cgi-bin/browse-edgar?'+new URLSearchParams({action:'getcompany',CIK:series,owner:'exclude'});
  rememberUnique(index,symbol,{cik,series,classId,instrumentType:'fund',sourceUrl,sourceLabel:'SEC EDGAR'},'classId');
 }
 if (!index.size&&!selected) throw Error('sec-fund-directory-empty');
 return index;
}

function parseTaiwanDirectory(payload, board, fields) {
 if (!Array.isArray(payload) || payload.length < 1 || payload.length > 10_000) throw Error('twse-directory-shape');
 const index = new Map();
 for (const record of payload) {
  const symbol=normalizedSymbol(record?.[fields.symbol]);
  const name=safeLabel(record?.[fields.name]) || safeLabel(record?.[fields.shortName]);
  const englishName=safeLabel(record?.[fields.englishName]);
  if (!symbol || !name) continue;
  rememberUnique(index,symbol,{name,englishName,taiwanBoard:board,exchange:board,instrumentType:'issuer',sourceUrl:mops,sourceLabel:board+' / MOPS'},'name');
 }
 if (!index.size) throw Error('twse-directory-empty');
 return index;
}

const sources = {
 companies:{url:secCompanyUrl,parse:parseSecCompanyIdentities,maxBytes:2_000_000},
 funds:{url:secFundUrl,parse:parseSecFundIdentities,maxBytes:4_000_000},
 taiwan:{url:taiwanCompanyUrl,maxBytes:3_000_000,parse:payload=>parseTaiwanDirectory(payload,'TWSE',{
  symbol:'公司代號',name:'公司名稱',shortName:'公司簡稱',englishName:'英文簡稱',
 })},
 taiwanOtc:{url:taiwanOtcUrl,maxBytes:3_000_000,timeout:15_000,parse:payload=>parseTaiwanDirectory(payload,'TPEx',{
  symbol:'SecuritiesCompanyCode',name:'CompanyName',shortName:'CompanyAbbreviation',englishName:'Symbol',
 })},
};

async function downloadDirectory(fetcher,{url,parse,maxBytes,timeout=6000}) {
 const response = await fetcher(url,{
  headers:{Accept:'application/json','User-Agent':userAgent},
  signal:AbortSignal.timeout(timeout),
  redirect:'manual',
 });
 if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxBytes) throw Error('market-directory-http');
 const reader=response.body.getReader(), decoder=new TextDecoder();
 let size=0, json='';
 try {
  for (;;) {
   const {done,value}=await reader.read();
   if (done) break;
   size+=value.byteLength;
   if (size>maxBytes) {await reader.cancel();throw Error('market-directory-size');}
   json+=decoder.decode(value,{stream:true});
  }
 } finally {
  reader.releaseLock();
 }
 return parse(JSON.parse(json+decoder.decode()));
}

async function cachedDirectory(fetcher,key,now) {
 let cache=cacheByFetcher.get(fetcher);
 if (!cache) {cache=new Map();cacheByFetcher.set(fetcher,cache);}
 let entry=cache.get(key);
 if (!entry) {
  entry={items:null,verifiedAt:null,retryAt:0,inFlight:null};
  cache.set(key,entry);
 }
 if (entry.inFlight) await entry.inFlight;
 if (now>=entry.retryAt && (entry.verifiedAt===null || now-entry.verifiedAt>=refreshInterval)) {
  entry.inFlight=downloadDirectory(fetcher,sources[key]).then(items=>{
   entry.items=items;
   entry.verifiedAt=now;
   entry.retryAt=0;
  }).catch(()=>{
   entry.retryAt=now+failureDelay;
  }).finally(()=>{entry.inFlight=null;});
  await entry.inFlight;
 }
 const age=entry.verifiedAt===null ? Infinity : now-entry.verifiedAt;
 if (age>staleLimit) return {items:null,checkedAt:null,stale:false};
 return {items:entry.items,checkedAt:new Date(entry.verifiedAt).toISOString(),stale:age>=refreshInterval};
}

function verifiedDirectory(snapshot,key,clock,selected) {
 const age=secSnapshotAge(snapshot,clock);
 if(age===null) return null;
 try {
  const items=sources[key].parse(snapshot[key],selected);
  return {items,checkedAt:snapshot.retrievedAt,stale:age>SEC_SNAPSHOT_PREFERRED};
 } catch {
  return null;
 }
}

async function memberSecDirectory(fetcher,key,clock,snapshot,selected) {
 const stored=verifiedDirectory(snapshot,key,clock,selected);
 if(stored&&!stored.stale) return stored;
 const current=await cachedDirectory(fetcher,key,clock);
 return current.items&&(!stored||current.checkedAt>stored.checkedAt)?current:stored??current;
}

/** @param {Array<{symbol:string,market:string}>} listings
 * @param {{fetcher?:typeof fetch,now?:number,snapshot?:unknown}} [options] */
export async function resolveMemberMarketIdentities(listings,{fetcher=fetch,now=Date.now(),snapshot}={}) {
 const clock=Number(now);
 if (!Number.isFinite(clock)) throw Error('market-directory-time');
 const usSymbols=new Set(listings.filter(item=>item.market==='US').map(({symbol})=>normalizedSymbol(symbol)).filter(Boolean));
 const hasTaiwan=listings.some(listing=>listing.market==='TW');
 const [companies,funds,taiwan,taiwanOtc]=await Promise.all([
  usSymbols.size?memberSecDirectory(fetcher,'companies',clock,snapshot,usSymbols):null,
  usSymbols.size?memberSecDirectory(fetcher,'funds',clock,snapshot,usSymbols):null,
  hasTaiwan?cachedDirectory(fetcher,'taiwan',clock):null,
  hasTaiwan?cachedDirectory(fetcher,'taiwanOtc',clock):null,
 ]);
 return listings.map(({market,symbol})=>{
  const ticker=normalizedSymbol(symbol);
  const candidates=market==='US'?[funds,companies]:market==='TW'?[taiwan,taiwanOtc]:[];
  const available=candidates.filter(directory=>directory?.items);
  const knownFund=market==='US'&&funds?.items?.has(ticker);
  const matchedDirectories=available.filter(directory=>directory.items.get(ticker));
  const matched=knownFund ? (funds.items.get(ticker) ? funds : null) : matchedDirectories.length===1 ? matchedDirectories[0] : null;
  const fallback=market==='TW'?{sourceUrl:mops,sourceLabel:'TWSE / MOPS'}:{sourceUrl:secDirectory,sourceLabel:'SEC EDGAR'};
  if (matched) return {market,symbol,status:'resolved',checkedAt:matched.checkedAt,stale:matched.stale,...matched.items.get(ticker)};
  const checkedAt=available.map(directory=>directory.checkedAt).sort().at(-1)??null;
  const ambiguous=available.some(directory=>directory.items.has(ticker));
  const status=available.length===candidates.length && available.length && !available.some(directory=>directory.stale)?'unlisted':'source-unavailable';
  return {market,symbol,status,checkedAt,reason:ambiguous?'ambiguous-identity':market==='TW'?'not-in-taiwan-company-directories':'not-in-sec-directories',...fallback};
 });
}
