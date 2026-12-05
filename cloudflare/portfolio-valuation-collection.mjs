import {AI_COMPANIES} from '../app/ai-universe.mjs';
import {ETFS} from '../app/etf-catalog.mjs';
import {publicInstruments} from '../app/instrument-catalog.mjs';
import {aiCandidateCatalogue} from '../app/ai-research-candidates.mjs';
import {sp500WatchCandidates, spaceWatchCandidates} from '../app/market-watch-candidates.mjs';
import {buildDailyValuation, secValuationFacts} from './portfolio-valuation.mjs';
import {parseSecCompanyNews} from './official-company-news.mjs';
import {loadTaiwanValuationEvidence, taiwanValuationInputs} from './taiwan-valuation-evidence.mjs';

const sectors = ['XLK','XLF','XLE','XLV','XLI','XLY','XLP','XLC','XLB','XLRE','XLU'];
const funds = new Set([...sectors,'SPY','QQQ',...ETFS.map(fund=>fund.symbol)]);
const unsupported = new Set(['BRK.A','BRK.B','EQIX','DLR','AMT','O','PLD','VNQ','TSM','ASML','ARM','SAP']);
const publicListings = [...new Map([...publicInstruments.map(item=>({market:item.market.startsWith('TW-')?'TW':'US',symbol:item.symbol})),
 ...[...funds,...aiCandidateCatalogue.map(({symbol})=>symbol),...sp500WatchCandidates.map(({symbol})=>symbol),...spaceWatchCandidates.map(({symbol})=>symbol)]
  .filter(symbol=>!publicInstruments.some(item=>item.symbol===symbol && item.market.startsWith('TW-'))).map(symbol=>({market:'US',symbol}))]
 .map(row=>[`${row.market}:${row.symbol}`,row])).values()];
const secOptions = {headers:{'User-Agent':'QuantPath Labs contact@quantpathlabs.com','Accept':'application/json'}};
const stateStreet = 'https://www.ssga.com/us/en/institutional/capabilities/equities/sector-investing/sector-and-industry-etfs';
const marketDataDocumentation = 'https://www.marketdata.app/docs/api/stocks/candles/';
const marketPattern = /^(US|TW)$/;
const symbolPattern = /^[A-Z0-9][A-Z0-9.-]{0,11}$/;
const taipeiDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});
const newYorkTime = new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const quote = ({close,session_date})=>({price:close,sessionDate:session_date});
const knownIssuers = new Map(AI_COMPANIES.map(({symbol,cik})=>[symbol,cik]));
const earningsTitle = / disclosed results of operations \(SEC Form 8-K(?:\/A)?\)$/;
const secCanonicalUrl = url=>typeof url==='string' && url.startsWith('https://www.sec.gov/Archives/edgar/data/')
 ? url.replace(/-index\.html$/,'-index.htm') : url;
const validDay = date => /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') && Number.isFinite(Date.parse(date))
 && new Date(date).toISOString().slice(0,10)===date;
function tickers(entries) {
 return new Map(Object.values(entries).filter(row=>row && symbolPattern.test(row.ticker) && Number.isSafeInteger(row.cik_str)
  && row.cik_str>0).map(({ticker,cik_str})=>[ticker,String(cik_str).padStart(10,'0')]));
}
const batch = (items,size) => Array.from({length:Math.ceil(items.length/size)},(_,n)=>items.slice(n*size,(n+1)*size));
const pace = delay => new Promise(resolve=>setTimeout(resolve,delay));

// Workers cron trigger times are UTC. Only the matching 04:05 New York tick should collect.
export function isPortfolioValuationSchedule(scheduledAt) {
 return Number.isFinite(Number(scheduledAt)) && newYorkTime.format(scheduledAt)==='04:05';
}

export function isPortfolioValuationBatchSchedule(scheduledAt) {
 if (!Number.isFinite(Number(scheduledAt))) return false;
 const [hour,minute]=newYorkTime.format(scheduledAt).split(':').map(Number);
 return minute%5===0 && ((hour===4 && minute>=5) || (hour===5 && minute<=25));
}

async function json(fetcher,url,init={},timeout=15000) {
 const response = await fetcher(url,{...init,signal:AbortSignal.timeout(timeout)});
 if (!response.ok) throw Error(`valuation-provider-${response.status}`);
 return response.json();
}

function scopeListings(listings) {
 if (!Array.isArray(listings)) throw Error('valuation-scope');
 const clean = new Map();
 for (const row of listings) {
  if (!row || !marketPattern.test(row.market) || !symbolPattern.test(row.symbol)) continue;
  clean.set(`${row.market}:${row.symbol}`,{...row});
 }
 return [...clean.values()];
}

function valuationScope(scope,now) {
 if (!Number.isFinite(Number(now)) || !validDay(scope?.day) || scope.day!==taipeiDay.format(now)) throw Error('valuation-day');
 const listings=scopeListings(scope.listings), sessions=scope.sessions;
 if (!validDay(scope.session) || !Array.isArray(sessions) || !sessions.length || sessions.length>20 || sessions[0]!==scope.session ||
  !sessions.every((date,index)=>validDay(date) && date<(index?sessions[index-1]:scope.day))) throw Error('valuation-sessions');
 return {listings,sessions};
}

function valuationCutoff(value,day) {
 const cutoff=Date.parse(value);
 if (!Number.isFinite(cutoff) || taipeiDay.format(cutoff)!==day) throw Error('valuation-cutoff');
 return cutoff;
}

function sourceLinks(sources,session) {
 const evidence=new Map();
 for (const source of Array.isArray(sources)?sources:[]) {
  if (source?.kind!=='market' || source.date!==session || typeof source.url!=='string' || source.url.length>1200 ||
   typeof source.title!=='string' || !source.title.trim() || source.title.length>160) continue;
  try {
   const url=new URL(source.url);
   if (url.protocol==='https:' && !url.username && !url.password && !url.port &&
    /^https:\/\/[a-zA-Z0-9.-]+([/?][^\s]*)?$/.test(url.href)) {
    const host=url.hostname.replace(/^www\./,'');
    evidence.set(host,{kind:'market',date:session,title:source.title.trim(),url:url.href});
   }
  } catch {continue;}
 }
 return evidence;
}

function privateCloseQuotes(observations,listings,session) {
 const symbols=new Set(listings.filter(row=>row.market==='US').map(row=>row.symbol));
 const quotes=new Map(), conflicts=new Set();
 for (const row of observations) {
  if (!row || !symbols.has(row.symbol) || row.price?.session_date!==session ||
   !Number.isFinite(row.price.close) || row.price.close<.000001 || row.price.close>999999999) continue;
  const evidence=sourceLinks(row.sources,session);
  if (evidence.size<2) continue;
  const prior=quotes.get(row.symbol);
  if (prior && prior.price!==row.price.close) conflicts.add(row.symbol);
  if (!prior) quotes.set(row.symbol,{price:row.price.close,sessionDate:session,evidence:[...evidence.values()].slice(0,4)});
 }
 for (const symbol of conflicts) quotes.delete(symbol);
 return {quotes,conflicts};
}

function sourcesFor(listing,sources,verified,day) {
 const registeredFund = ETFS.find(fund=>fund.symbol===listing.symbol);
 const issuer = registeredFund?.url ?? (sectors.includes(listing.symbol)?stateStreet:null);
 const events = [...new Map([...(sources??[]),...(verified??[])]
  .filter(source=>validDay(source?.date) && source.date<=day)
  .map(source=>[secCanonicalUrl(source.url),source])).values()].sort((a,b)=>b.date.localeCompare(a.date)||Number(Boolean(b.earnings))-Number(Boolean(a.earnings)));
 return issuer ? [...events,{title:'Issuer fund profile',url:issuer,date:day,kind:'issuer'}] : events;
}

function secEarnings(submissions,{cik,symbol},cutoff) {
 const recent=submissions?.filings?.recent;
 if (!Array.isArray(recent?.items) || recent.items.length!==recent?.accessionNumber?.length) throw Error('sec-items');
 const name=typeof submissions.name==='string'?submissions.name.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,100):'';
 return parseSecCompanyNews(submissions,{cik,symbols:[symbol],name:name||symbol},new Date(cutoff),{cutoff})
  .filter(event=>earningsTitle.test(event.titles.en))
  .sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt))
  .map(event=>({title:event.titles.en,url:secCanonicalUrl(event.url),kind:'filing',date:event.publishedOn,
   acceptedAt:event.publishedAt,earnings:true}));
}

async function obtainFacts(listings, day, cutoff, fetcher, pause) {
 if (!listings.some(row=>row.market==='US')) return new Map();
 const cikBySymbol = await json(fetcher,'https://www.sec.gov/files/company_tickers.json',secOptions)
  .then(tickers).catch(()=>new Map());
 for (const [symbol,cik] of knownIssuers) if (!cikBySymbol.has(symbol)) cikBySymbol.set(symbol,cik);
 cikBySymbol.set('WDAY','0001327811');
 const requests = new Map();
 for (const row of listings) {
  row.family = funds.has(row.symbol) ? 'fund' : 'equity';
  row.unsupported = unsupported.has(row.symbol);
  if (row.market!=='US' || row.family==='fund' || row.unsupported) continue;
  row.cik = cikBySymbol.get(row.symbol) ?? cikBySymbol.get(row.symbol.replaceAll('.','-'));
  if (row.cik && !requests.has(row.cik)) requests.set(row.cik,{cik:row.cik,symbol:row.symbol});
 }
 const results = new Map();
 const groups = batch([...requests.values()],3);
 for (const [index,group] of groups.entries()) {
  const fetched = await Promise.all(group.map(async issuer=>{
   const {cik}=issuer;
   const [facts,news]=await Promise.allSettled([
    json(fetcher,`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`,secOptions,9000).then(raw=>secValuationFacts(raw,cik,day)),
    json(fetcher,`https://data.sec.gov/submissions/CIK${cik}.json`,secOptions,9000).then(raw=>secEarnings(raw,issuer,cutoff))
   ]);
   return [cik,{facts:facts.status==='fulfilled'?facts.value:null,unavailable:facts.status!=='fulfilled',
    news:news.status==='fulfilled'?news.value:null,newsUnavailable:news.status!=='fulfilled'}];
  }));
  for (const [key,value] of fetched) results.set(key,value);
  if (index+1<groups.length) await pause(1050);
 }
 return results;
}

export async function prepareMemberPortfolioValuationRows({scope,fetcher,now,pause=pace}) {
 const {listings,sessions}=valuationScope(scope,now);
 const cutoff=scope.cutoff_at==null?Number(now):valuationCutoff(scope.cutoff_at,scope.day);
 const {day,session}=scope;
 if (Number(now)<cutoff) return {status:'before-cutoff',day,session};
 if (!listings.length || listings.length>1000) throw Error('valuation-scope');
 if (!Array.isArray(scope.quoteObservations)) throw Error('valuation-owner-quotes');
 const {quotes,conflicts}=privateCloseQuotes(scope.quoteObservations,listings,session);
 const facts=await obtainFacts(listings,day,cutoff,fetcher,pause);
 const rows=listings.map(listing=>{
  const observed=listing.market==='US'?quotes.get(listing.symbol):null;
  const issuer=facts.get(listing.cik);
  return buildDailyValuation({listing,asOf:day,session,sessions,
   quote:observed?{price:observed.price,sessionDate:observed.sessionDate}:null,quoteEvidence:observed?.evidence,
   closeConflict:listing.market==='US' && conflicts.has(listing.symbol),facts:issuer?.facts,
   secUnavailable:issuer?.unavailable,secNewsUnavailable:issuer?.newsUnavailable,
   filings:sourcesFor(listing,scope.sources?.[`${listing.market}:${listing.symbol}`],issuer?.news,day)});
 });
 const ready=rows.filter(row=>row.status==='ready').length;
 const withCurrentQuotes=rows.filter(row=>row.quote?.sessionDate===session).length;
 return {status:ready===rows.length && withCurrentQuotes===rows.length?'complete':'partial',day,session,rows,
  listings:rows.length,ready,withCurrentQuotes,insufficient:rows.length-ready,closeConflicts:conflicts.size,
  secFactsFailed:[...facts.values()].filter(item=>item.unavailable).length,
  secSubmissionsFailed:[...facts.values()].filter(item=>item.newsUnavailable).length};
}

const listingKey = ({market,symbol}) => `${market}:${symbol}`;

async function savedValuationCoverage(call,scope,listings) {
 const read=await call('portfolio_valuation_readback',{p_day:scope.day,
  p_listings:listings.map(({market,symbol})=>({market,symbol}))});
 const count=value=>Number.isInteger(value)&&value>=0&&value<=listings.length;
 const expected=new Set(listings.map(listingKey));
 if (read?.day!==scope.day || read.session!==scope.session ||
     Date.parse(read.deadlineAt)!==Date.parse(scope.deadline_at) ||
     ![read.stored,read.ready,read.insufficient,read.withCurrentQuotes,read.usable,read.onTime,read.usableOnTime].every(count) ||
     read.ready+read.insufficient!==read.stored || read.withCurrentQuotes>read.stored || read.onTime>read.stored ||
     read.usable>Math.min(read.ready,read.withCurrentQuotes) || read.usableOnTime>Math.min(read.onTime,read.usable) ||
     (read.stored>0&&!Number.isFinite(Date.parse(read.savedAt))) ||
     !Array.isArray(read.missingListings) || read.missingListings.length+read.stored!==listings.length ||
     !Array.isArray(read.retryListings) || read.retryListings.length>read.stored-read.usable) {
  throw Error('valuation-readback');
 }
 const missing=new Set(read.missingListings.map(item=>item&&listingKey(item)));
 if (missing.size!==read.missingListings.length || [...missing].some(key=>!expected.has(key))) throw Error('valuation-readback');
 const retry=new Map(read.retryListings.map(item=>[item&&listingKey(item),item]));
 if (retry.size!==read.retryListings.length || [...retry].some(([key,item])=>!expected.has(key)||missing.has(key)||
    !Number.isInteger(item.attempts)||item.attempts<1||item.attempts>=4||!Array.isArray(item.reasons)||
    !item.reasons.length||item.reasons.some(reason=>typeof reason!=='string'))) throw Error('valuation-readback');
 return {read,missing,retry};
}

function valuationBatch(planned,coverage,batchSize,canLoadUsPrices,scope) {
 const priority=listing=>Number.isInteger(listing.priority)?listing.priority:3;
 const byPriority=(first,second)=>priority(first)-priority(second);
 const cachedCloses=new Set((scope.quotes??[]).filter(row=>row?.session_date===scope.session&&Number.isFinite(row.close)&&row.close>0)
  .map(row=>row.symbol));
 const missing=planned.filter(listing=>coverage.missing.has(listingKey(listing))).sort(byPriority);
 const retry=planned.filter(listing=>{
  const attempts=coverage.retry.get(listingKey(listing));
  return attempts?.reasons.some(reason=>listing.market==='TW'||canLoadUsPrices||
   reason==='latest-close'&&cachedCloses.has(listing.symbol)||
   !['latest-close','fund-history','fund-price-basis','close-conflict'].includes(reason));
 }).sort((first,second)=>byPriority(first,second)||coverage.retry.get(listingKey(first)).attempts-coverage.retry.get(listingKey(second)).attempts);
 // Reserve one quarter for recoverable failures while new listings are still waiting.
 const reserved=retry.slice(0,Math.max(1,Math.floor(batchSize/4)));
 return [...reserved,...missing,...retry.slice(reserved.length)].slice(0,batchSize);
}

export async function collectPortfolioValuationRows({call,fetcher,now,loadCloses,pause=pace,batchSize}) {
 const scope = await call('portfolio_valuation_scope',{p_catalogue:publicListings});
 const {listings:planned,sessions}=valuationScope(scope,now);
 const cutoff=valuationCutoff(scope.cutoff_at,scope.day);
 const deadline=valuationCutoff(scope.deadline_at,scope.day);
 if (deadline<=cutoff) throw Error('valuation-cutoff');
 if (Number(now)<cutoff) return {status:'before-cutoff',day:scope.day,session:scope.session};
 if (!planned.length || planned.length>1000) throw Error('valuation-scope');
 const scheduled=Number.isInteger(batchSize)&&batchSize>0;
 const coverage=scheduled ? await savedValuationCoverage(call,scope,planned) : null;
 const expired=scheduled&&Number(now)>=deadline;
 const listings=expired?[]:coverage?valuationBatch(planned,coverage,batchSize,Boolean(loadCloses),scope):planned;
 if (coverage && !listings.length) {
  const {read}=coverage;
  return {status:read.usable===planned.length?'complete':'partial',day:read.day,session:read.session,
   marketConfigured:Boolean(loadCloses),listings:planned.length,written:0,remaining:coverage.missing.size,readBack:true,
   dueRetries:coverage.retry.size,expired,
   stored:read.stored,usable:read.usable,ready:read.ready,withCurrentQuotes:read.withCurrentQuotes,
   insufficient:read.insufficient,onTimeListings:read.onTime,usableOnTimeListings:read.usableOnTime,
   onTime:read.usableOnTime===planned.length,
   savedAt:read.savedAt,deadlineAt:read.deadlineAt};
 }
 const fundSymbols = listings.filter(row=>row.market==='US' && funds.has(row.symbol)).map(row=>row.symbol);
 const latestSymbols = listings.filter(row=>row.market==='US').map(row=>row.symbol);
 const loadPrices = async () => {
  const result=[];
  if (!loadCloses) return result;
  const jobs=[
   ...batch(latestSymbols,200).map(group=>({session:scope.session,group,adjustSplits:false})),
   ...(sessions.length===20?sessions.flatMap(session=>batch(fundSymbols,200).map(group=>({session,group,adjustSplits:true}))):[])
  ];
  for (const group of batch(jobs,2)) {
   result.push(...await Promise.all(group.map(async ({session,group,adjustSplits})=>{
    try {
     const allowed=new Set(group);
     const rows=await loadCloses(session,group,adjustSplits);
     return {adjustSplits,rows:rows.filter(row=>row?.session_date===session && allowed.has(row.symbol) &&
      Number.isFinite(row.close) && row.close>0 && row.close<1e9)};
    } catch {return {adjustSplits,rows:[],failed:true};}
   })));
  }
  return result;
 };
 const [facts,closes,taiwan]=await Promise.all([
  obtainFacts(listings,scope.day,cutoff,fetcher,pause),loadPrices(),loadTaiwanValuationEvidence(fetcher,new Date(cutoff),listings),
 ]);
 const activeSymbols = new Set(latestSymbols);
 const quotes = new Map((scope.quotes??[]).filter(row=>row?.session_date===scope.session &&
  activeSymbols.has(row.symbol) && Number.isFinite(row.close) && row.close>0 && row.close<1e9).map(row=>[row.symbol,quote(row)]));
 const quoteConflicts = new Set();
 const histories = new Map();
 for (const {adjustSplits,rows} of closes) {
  for (const row of rows) {
   if (!adjustSplits) {
    const stored=quotes.get(row.symbol);
    if (stored && Math.abs(stored.price-row.close)>=.0001) quoteConflicts.add(row.symbol);
    else if (!stored) quotes.set(row.symbol,quote(row));
    continue;
   }
   if (!histories.has(row.symbol)) histories.set(row.symbol,[]);
   histories.get(row.symbol).push(row);
  }
 }
 const quoteEvidence = [{title:'Market Data App · regular-session close',url:marketDataDocumentation,date:scope.session,kind:'market'}];
 const rows = listings.map(listing=>buildDailyValuation({listing,asOf:scope.day,session:scope.session,quoteEvidence,
  quote:listing.market==='US' ? quotes.get(listing.symbol) : null, closeConflict:listing.market==='US' && quoteConflicts.has(listing.symbol),
  facts:facts.get(listing.cik)?.facts,
  secUnavailable:facts.get(listing.cik)?.unavailable,
  secNewsUnavailable:facts.get(listing.cik)?.newsUnavailable,
  filings:sourcesFor(listing,scope.sources?.[`${listing.market}:${listing.symbol}`],facts.get(listing.cik)?.news,scope.day),
  taiwanEvidence:listing.market==='TW'?taiwanValuationInputs(taiwan,listing.symbol):undefined,
  history:histories.get(listing.symbol),sessions}));
 const saved = await call('portfolio_valuation_collect',{p_day:scope.day,p_rows:rows});
 const savedAt = Date.parse(saved?.savedAt);
 const validCount = count=>Number.isSafeInteger(count) && count>=0 && count<=rows.length;
 if (saved?.day!==scope.day || saved.session!==scope.session ||
  ![saved.saved,saved.ready,saved.withCurrentQuotes,saved.insufficient].every(validCount) ||
    saved.ready+saved.insufficient!==rows.length || Date.parse(saved.deadlineAt)!==deadline ||
    !Number.isFinite(savedAt) || taipeiDay.format(savedAt)!==scope.day ||
    typeof saved.onTime!=='boolean' || (saved.onTime ? savedAt>deadline : savedAt<deadline)) throw Error('valuation-receipt');
 const verified=scheduled?await savedValuationCoverage(call,scope,planned):null;
 if (verified && listings.some(item=>verified.missing.has(listingKey(item)))) throw Error('valuation-readback');
 const durable=verified?.read;
 const complete = saved.ready===rows.length && saved.withCurrentQuotes===rows.length
  && rows.every(row=>row.status==='ready' && row.quote?.sessionDate===(row.market==='TW'?row.marketSession:scope.session));
 return {status:(durable?durable.usable===planned.length:complete)?'complete':'partial',day:scope.day,session:scope.session,
  marketConfigured:Boolean(loadCloses),deadlineAt:saved.deadlineAt,savedAt:durable?.savedAt??saved.savedAt,
  onTime:durable?durable.usableOnTime===planned.length:complete&&saved.onTime,
  listings:planned.length,written:saved.saved,ready:durable?.ready??saved.ready,
  withCurrentQuotes:durable?.withCurrentQuotes??saved.withCurrentQuotes,insufficient:durable?.insufficient??saved.insufficient,
  ...(verified?{readBack:true,stored:durable.stored,usable:durable.usable,remaining:verified.missing.size,
   onTimeListings:durable.onTime,usableOnTimeListings:durable.usableOnTime,dueRetries:verified.retry.size}:{}),
  marketRequestsFailed:closes.filter(part=>part.failed).length,closeConflicts:quoteConflicts.size,
  secFactsFailed:[...facts.values()].filter(item=>item.unavailable).length,
  secSubmissionsFailed:[...facts.values()].filter(item=>item.newsUnavailable).length};
}
