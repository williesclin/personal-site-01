import {AI_COMPANIES} from '../app/ai-universe.mjs';
import {ETFS} from '../app/etf-catalog.mjs';
import {publicInstruments} from '../app/instrument-catalog.mjs';
import {aiCandidateCatalogue} from '../app/ai-research-candidates.mjs';
import {sp500WatchCandidates, spaceWatchCandidates} from '../app/market-watch-candidates.mjs';
import {buildDailyValuation, secValuationFacts} from './portfolio-valuation.mjs';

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
const sessionPattern = /^\d{4}-\d{2}-\d{2}$/;
const quote = ({close,session_date})=>({price:close,sessionDate:session_date});
const knownIssuers = new Map(AI_COMPANIES.map(({symbol,cik})=>[symbol,cik]));
function tickers(entries) {
 return new Map(Object.values(entries).filter(row=>row && symbolPattern.test(row.ticker) && Number.isSafeInteger(row.cik_str)
  && row.cik_str>0).map(({ticker,cik_str})=>[ticker,String(cik_str).padStart(10,'0')]));
}
const batch = (items,size) => Array.from({length:Math.ceil(items.length/size)},(_,n)=>items.slice(n*size,(n+1)*size));
const pace = delay => new Promise(resolve=>setTimeout(resolve,delay));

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
  clean.set(`${row.market}:${row.symbol}`,row);
 }
 return [...clean.values()];
}

function sourcesFor(listing,sources,day) {
 const registeredFund = ETFS.find(fund=>fund.symbol===listing.symbol);
 const issuer = registeredFund?.url ?? (sectors.includes(listing.symbol)?stateStreet:null);
 const events = (sources ?? []).filter(source=>typeof source.date==='string' && source.date<=day);
 return issuer ? [...events,{title:'Issuer fund profile',url:issuer,date:day,kind:'issuer'}] : events;
}

async function obtainFacts(listings, day, fetcher, pause) {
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
  if (row.cik) requests.set(row.cik,row.cik);
 }
 const results = new Map();
 const groups = batch([...requests.values()],4);
 for (const [index,group] of groups.entries()) {
  const fetched = await Promise.all(group.map(cik=>json(fetcher,`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`,secOptions,9000)
   .then(raw=>[cik,{facts:secValuationFacts(raw,cik,day),unavailable:false}]).catch(()=>[cik,{facts:null,unavailable:true}])));
  for (const [key,value] of fetched) results.set(key,value);
  if (index+1<groups.length) await pause(1050);
 }
 return results;
}

export async function collectPortfolioValuationRows({call,fetcher,now,loadCloses,pause=pace}) {
 const scope = await call('portfolio_valuation_scope',{p_catalogue:publicListings});
 if (!sessionPattern.test(scope?.day ?? '')) throw Error('valuation-day');
 const cutoff = Date.parse(scope.cutoff_at);
 if (!Number.isFinite(cutoff) || Number(now)<cutoff) return {status:'before-cutoff'};
 const listings = scopeListings(scope.listings);
 const sessions = (scope.sessions ?? []).slice(0,20);
 if (!sessions.every(date=>sessionPattern.test(date)) || new Set(sessions).size!==sessions.length ||
  (sessions.length && sessions[0]!==scope.session)) throw Error('valuation-sessions');
 const fundSymbols = listings.filter(row=>row.market==='US' && funds.has(row.symbol)).map(row=>row.symbol);
 const latestSymbols = listings.filter(row=>row.market==='US').map(row=>row.symbol);
 const loadPrices = async () => {
  const result=[];
  if (!loadCloses) return result;
  const jobs=sessions.flatMap((session,index)=>batch(index===0?latestSymbols:fundSymbols,200).map(group=>({session,group})));
  for (const group of batch(jobs,2)) {
   result.push(...await Promise.all(group.map(({session,group})=>loadCloses(session,group,true).catch(()=>[]))));
  }
  return result;
 };
 const [facts,closes]=await Promise.all([obtainFacts(listings,scope.day,fetcher,pause),loadPrices()]);
 const quotes = new Map((scope.quotes??[]).map(row=>[row.symbol,quote(row)]));
 const histories = new Map();
 for (const part of closes) {
  for (const row of part) {
   if (row.session_date===scope.session) quotes.set(row.symbol,quote(row));
   if (!histories.has(row.symbol)) histories.set(row.symbol,[]);
   histories.get(row.symbol).push(row);
  }
 }
 const quoteEvidence = [{title:'Market Data App · regular-session close',url:marketDataDocumentation,date:scope.session,kind:'market'}];
 const rows = listings.map(listing=>buildDailyValuation({listing,asOf:scope.day,session:scope.session,quoteEvidence,
  quote:listing.market==='US' ? quotes.get(listing.symbol) : null, facts:facts.get(listing.cik)?.facts,
  secUnavailable:facts.get(listing.cik)?.unavailable,
  filings:sourcesFor(listing,scope.sources?.[`${listing.market}:${listing.symbol}`],scope.day),
  history:histories.get(listing.symbol),sessions}));
 const saved = await call('portfolio_valuation_collect',{p_day:scope.day,p_rows:rows});
 return {status:saved.ready===rows.length && saved.withCurrentQuotes===rows.length?'complete':'partial',day:scope.day,
  listings:rows.length,ready:saved.ready??0,withCurrentQuotes:saved.withCurrentQuotes??0,insufficient:saved.insufficient??0};
}
