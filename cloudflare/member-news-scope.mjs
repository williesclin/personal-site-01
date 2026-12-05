import {findInstrument} from '../app/instrument-catalog.mjs';
import {watchMarket} from '../app/portfolio-price-plan.mjs';
import {normalizeNewsFollowSymbol} from '../app/public-news-follows.mjs';
import {memberNewsArchiveGaps,normalizeNewsKeyword} from '../app/news-search.mjs';

const groups = ['held', 'watch', 'following', 'saved', 'sold'];
const symbolPattern = /^[A-Z0-9][A-Z0-9.-]{0,11}$/;
const taiwanSuffix = /\.(TW|TWO)$/;
const array = value => Array.isArray(value) ? value : [];
const reviewBatchSize = 1024;
const reviewResource = '/rest/v1/rpc/member_news_review_days';
const evidenceRank = {'daily-source':0,'saved-price-research':1,'market-close':2};

function listing(value, market) {
 if (typeof value !== 'string') return null;
 const original = value.trim().toUpperCase();
 const inferredMarket = taiwanSuffix.test(original) ? 'TW' : watchMarket(original);
 const resolvedMarket = market ?? inferredMarket;
 if (resolvedMarket !== 'US' && resolvedMarket !== 'TW') return null;
 const symbol = resolvedMarket === 'TW' ? original.replace(taiwanSuffix, '') : original;
 if (!symbolPattern.test(symbol) || (resolvedMarket !== 'TW' && taiwanSuffix.test(symbol))) return null;
 return {market:resolvedMarket, symbol};
}

function savedSymbols(saved) {
 const direct = typeof saved?.query === 'string' ? findInstrument(saved.query.trim().toUpperCase())?.symbol : null;
 return [direct, ...array(saved?.layout?.chart?.selected),
  ...array(saved?.layout?.selectedFunds), ...array(saved?.journey?.symbols)];
}

function sales(journal) {
 const trades = new Map();
 for (const target of array(journal?.focus?.universe)) {
  const asset = listing(target?.symbol, target?.market);
  if (asset && typeof target?.sold_on === 'string') {
   trades.set(`${asset.market}:${asset.symbol}`, {asset, action:'sell', date:target.sold_on, recorded:''});
  }
 }
 for (const entry of array(journal?.events)) {
  const asset = listing(entry?.symbol, entry?.market);
  if (!asset || !['buy','sell'].includes(entry?.action) || typeof entry.execution_date !== 'string') continue;
  const key = `${asset.market}:${asset.symbol}`;
  const previous = trades.get(key);
  const date = entry.execution_date;
  const recorded = typeof entry.recorded_at === 'string' ? entry.recorded_at : '';
  if (!previous || date > previous.date || (date === previous.date && recorded > previous.recorded)) {
   trades.set(key, {asset, action:entry.action, date, recorded});
  }
 }
 return [...trades.values()].filter(trade => trade.action === 'sell').map(trade => trade.asset);
}

function verifiedDay(value) {
 if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
 const date = new Date(`${value}T00:00:00Z`);
 return Number.isFinite(+date) && date.toISOString().slice(0,10) === value ? value : null;
}

const linkedSources = value => array(value).filter(source => typeof source?.url === 'string' && /^https:\/\/[a-z\d][a-z\d.-]+(?:\/|$)/i.test(source.url));
const regulators = new Map([
 ['www.sec.gov','SEC EDGAR'],['data.sec.gov','SEC EDGAR'],
 ['mops.twse.com.tw','MOPS'],['www.twse.com.tw','TWSE'],['openapi.twse.com.tw','TWSE'],
 ['www.tpex.org.tw','TPEx'],
]);

function savedOfficialLinks(sources) {
 return linkedSources(sources).flatMap(source=>{
  if (!['filing','issuer'].includes(source.kind)) return [];
  const day=verifiedDay(source.date);
  try {
   const url=new URL(source.url), label=regulators.get(url.hostname);
   return day&&label&&!url.port&&!url.username&&!url.password&&!url.search&&!url.hash
    ? [{day,label,url:url.href}] : [];
  } catch {return [];}
 });
}

function recordEvidence(index, asset, field, value, kind = null) {
 if (!asset) return;
 const row = index.get(`${asset.market}:${asset.symbol}`);
 const day = verifiedDay(value);
 if (!row || !day) return;
 row.evidence ??= {savedReviewDay:null,dailyResearchDay:null,cachedEvidenceDay:null,cachedEvidenceKind:null,savedPriceResearchDay:null};
 const previous = row.evidence[field] ?? '';
 if (day > previous) row.evidence[field] = day;
 if (field === 'cachedEvidenceDay' && (day > previous ||
  (day === previous && evidenceRank[kind] > (evidenceRank[row.evidence.cachedEvidenceKind] ?? -1)))) {
  row.evidence.cachedEvidenceKind = kind;
 }
}

function recordSavedPriceEvidence(index,asset,day) {
 recordEvidence(index,asset,'savedPriceResearchDay',day);
 recordEvidence(index,asset,'cachedEvidenceDay',day,'saved-price-research');
}

function addCachedEvidence(index, journal) {
 if (!journal) return;
 const reports = [
  {day:journal.focus?.day ?? journal.day, research:journal.focus?.published_at ? journal.focus.research : []},
  journal.previous_focus,
  {day:journal.day,research:journal.brief?.research},
 ];
 for (const report of reports) for (const record of array(report?.research)) {
  const links=linkedSources(record?.sources);
  if (record?.action !== 'data_gap' && record?.status !== 'draft' && links.length) {
   const asset=listing(record.symbol,record.market);
   recordEvidence(index,asset,'dailyResearchDay',report.day);
   const session=verifiedDay(record?.price?.session_date);
   if (session&&record.price.close>0) {
    const sources=links.filter(link=>link.kind==='market'&&link.date===session&&URL.canParse(link.url));
    if(new Set(sources.map(link=>new URL(link.url).hostname)).size>=2)recordSavedPriceEvidence(index,asset,session);
   }
   const listingRow=asset&&index.get(`${asset.market}:${asset.symbol}`);
   if (listingRow?.evidence) {
    const official=[...array(listingRow.evidence.officialLinks),...savedOfficialLinks(links)];
    if(official.length) listingRow.evidence.officialLinks=[...new Map(
     official.sort((a,b)=>a.day.localeCompare(b.day)).map(link=>[link.url,link]),
    ).values()].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,3);
   }
  }
 }
 for (const row of array(journal.daily_evidence?.listings)) {
  const asset = listing(row?.symbol,row?.market ?? 'US');
  if (linkedSources(row?.filings).length) recordEvidence(index,asset,'cachedEvidenceDay',journal.daily_evidence.day,'daily-source');
  if (row?.close?.value > 0) recordEvidence(index,asset,'cachedEvidenceDay',row.close.session_date,'market-close');
 }
 for (const row of array(journal.ai_history?.listings)) {
  if (row?.reference?.value > 0) recordEvidence(index,listing(row.symbol,'US'),'cachedEvidenceDay',row.reference.date,'market-close');
 }
 for (const row of array(journal.ai_chatgpt_prices)) {
  if (row?.price?.close > 0 && linkedSources(row.sources).length >= 2) recordSavedPriceEvidence(index,listing(row.symbol,'US'),row.price.session_date);
 }
}

async function readSavedReviewDays(index, read) {
 const listings = [...index.values()].map(({market,symbol}) => ({market,symbol}));
 try {
  const batches = [];
  for (let offset=0; offset<listings.length; offset+=reviewBatchSize) {
   const p_listings = listings.slice(offset,offset+reviewBatchSize);
   batches.push(Promise.resolve().then(() => read(reviewResource,'POST',{p_listings})));
  }
  const results = await Promise.all(batches);
  if (!results.every(Array.isArray)) return 'unavailable';
  for (const rows of results) for (const row of rows) {
   if (!row?.market) continue;
   const asset = listing(row.symbol,row.market);
   recordEvidence(index,asset,'savedReviewDay',row.saved_review_day);
   recordEvidence(index,asset,'dailyResearchDay',row.daily_research_day);
   recordSavedPriceEvidence(index,asset,row.saved_price_research_day);
  }
  return 'available';
 } catch {
  return 'unavailable';
 }
}

// Every read uses the caller's existing member token. The result contains ticker
// identities, membership categories and dates only. Source jobs remain unchanged.
export async function loadMemberNewsScope({userId, research, read, feedOnly = false}) {
 const [holdingsResult, followsResult, stateResult, journalResult] = await Promise.allSettled([
  read('/rest/v1/rpc/member_portfolio','POST',{}),
  read('/rest/v1/rpc/member_official_news_follows','POST',{}),
  research === 'available' ? read(`/rest/v1/research_state?user_id=eq.${encodeURIComponent(userId)}&select=payload`,'GET') : null,
  research === 'available' && !feedOnly ? read('/rest/v1/rpc/portfolio_daily_board','POST',{p_day:null}) : null,
 ]);
 const holdings = holdingsResult.status === 'fulfilled' && Array.isArray(holdingsResult.value) ? holdingsResult.value : null;
 const follows = followsResult.status === 'fulfilled' && Array.isArray(followsResult.value?.symbols) ? followsResult.value.symbols : null;
 const rows = stateResult.status === 'fulfilled' && Array.isArray(stateResult.value) ? stateResult.value : null;
 const state = rows?.length === 0 ? {watchlist:[], saved:[]} : rows?.[0]?.payload;
 const watch = Array.isArray(state?.watchlist) ? state.watchlist : null;
 const saved = Array.isArray(state?.saved) ? state.saved : null;
 const journal = journalResult.status === 'fulfilled' && Array.isArray(journalResult.value?.events) ? journalResult.value : null;
 const sourceStatus = (value, permitted = 'available') => permitted !== 'available' ? permitted : value === null ? 'unavailable' : 'available';
 const sources = {
  holdings:sourceStatus(holdings), following:sourceStatus(follows),
  watch:sourceStatus(watch,research), saved:sourceStatus(saved,research),
  sold:sourceStatus(holdings && journal,research),
 };

 const index = new Map();
 function add(asset, group) {
  if (!asset) return;
  const key = `${asset.market}:${asset.symbol}`;
  if (!index.has(key)) index.set(key, {...asset, groups:new Set()});
  index.get(key).groups.add(group);
 }
 for (const row of holdings ?? []) add(row?.market ? listing(row.symbol,row.market) : null,'held');
 for (const symbol of watch ?? []) add(listing(symbol),'watch');
 for (const value of follows ?? []) {
  const symbol = normalizeNewsFollowSymbol(value);
  add(listing(symbol),'following');
  if (symbol === 'TSM') add(listing('2330','TW'),'following');
 }
 if (feedOnly) return {listings:[...index.values()].map(asset=>({...asset,groups:[...asset.groups]})),
  sources:{holdings:sources.holdings,watch:sources.watch,following:sources.following}};
 for (const item of saved ?? []) for (const symbol of savedSymbols(item)) add(listing(symbol),'saved');
 if (sources.sold === 'available') for (const asset of sales(journal)) {
  if (!index.get(`${asset.market}:${asset.symbol}`)?.groups.has('held')) add(asset,'sold');
 }

 addCachedEvidence(index,journal);
 const researchAvailability = {
  savedReviews:research === 'available' ? await readSavedReviewDays(index,read) : research,
  cachedJournal:sourceStatus(journal,research),
 };
 const listings = [...index.values()]
  .sort((a,b) => a.market.localeCompare(b.market) || a.symbol.localeCompare(b.symbol))
  .map(asset => ({market:asset.market,symbol:asset.symbol,groups:groups.filter(group => asset.groups.has(group)),
   ...(asset.evidence ? {evidence:asset.evidence} : {}),
  }));
 return {listings,sources,researchAvailability};
}

// A preview can use the current public archive before its batch read migration
// has been applied. The session listings stay inside the Worker and are matched
// against the catalogue before any public archive row is returned to the client.
export async function readMemberNewsArchive({listings,query,readBatch,readPublic}) {
 const unavailable={status:'unavailable',events:[],coverage:null,hasMore:false,nextOffset:null,checkedAt:null,lastSuccessfulAt:null};
 if(!listings.length) return unavailable;
 try {
  return await readBatch(listings,query);
 } catch(error) {
  if(error?.code!=='PGRST202') return unavailable;
 }
 const symbols=new Set(listings.filter(item=>findInstrument(item.symbol)?.market===`${item.market}-listed`).map(item=>item.symbol));
 if(!symbols.size) return {...unavailable,coverage:[]};
 const wanted=query.offset+query.limit;
 const collected=new Map();
 let publicOffset=0, historyHasMore=false, first;
 try {
  for(let page=0;page<10;page++) {
   const history=await readPublic({symbol:null,market:null,theme:null,q:query.q,from:query.from,to:query.to,limit:30,offset:publicOffset});
   if(!Array.isArray(history?.events)||history.status==='unavailable'||history.archiveMode==='legacy') return unavailable;
   first??=history;
   for(const event of history.events) if(typeof event?.id==='string'&&event.symbols?.some(symbol=>symbols.has(symbol))) collected.set(event.id,event);
   historyHasMore=history.hasMore===true;
   if(collected.size>wanted||!historyHasMore) break;
   if(!Number.isInteger(history.nextOffset)||history.nextOffset<=publicOffset) return unavailable;
   publicOffset=history.nextOffset;
  }
 } catch {return unavailable;}
 const relevant=(first?.sourceStates??[]).filter(source=>source.symbols?.some(symbol=>symbols.has(symbol)));
 const coverage=(first?.coverage??[]).filter(symbol=>symbols.has(symbol));
 const exhausted=!historyHasMore;
 const truncated=!exhausted&&collected.size<=wanted;
 const dates=field=>relevant.map(source=>source[field]).filter(Boolean).sort().at(-1)??null;
 const successfulAt=dates('lastSuccessfulAt');
 const hasMore=collected.size>wanted;
 const status=relevant.length&&!truncated&&relevant.every(source=>['ready','ok'].includes(source.status))?'ready'
  :successfulAt||collected.size?'partial':'unavailable';
 return {status,events:[...collected.values()].slice(query.offset,wanted),coverage,hasMore,nextOffset:hasMore?wanted:null,
  checkedAt:dates('checkedAt'),lastSuccessfulAt:successfulAt};
}

// This is a recent regulator snapshot, independent of the scheduled issuer
// archive. Member-specific listing identities stay inside the Worker.
export async function readMemberNewsSupplement({listings,archive,query,resolveIdentities,readAnnouncements}) {
 if (!Array.isArray(archive?.coverage)) return {status:'unavailable',listings:[]};
 const {listings:targets,exact}=memberNewsArchiveGaps(listings,archive.coverage,query.q);
 if (!targets.length) return {status:'empty-scope',listings:[]};
 try {
  const keys=targets.map(({market,symbol})=>({market,symbol}));
  const identities=await resolveIdentities(keys);
  const key=({market,symbol})=>`${market}:${symbol}`;
  const names=new Map(identities.map(row=>[key(row),row.name??'']));
  const term=normalizeNewsKeyword(query.q).toLowerCase();
  const keywords=term&&!exact?term.split(' '):[];
  const filterEvent=(asset,event)=>{
   const day=verifiedDay(event?.publishedOn);
   const description=normalizeNewsKeyword([asset.symbol,names.get(key(asset)),event?.title?.en,event?.title?.zh,event?.source].filter(Boolean).join(' ')).toLowerCase();
   return day&&(!query.from||day>=query.from)&&(!query.to||day<=query.to)&&keywords.every(word=>description.includes(word));
  };
  const observations=await readAnnouncements(identities,{filterEvent});
  if (!Array.isArray(observations)) throw Error('supplemental-news-result');
  const byKey=new Map(observations.map(row=>[key(row),row]));
  return {status:'available',listings:keys.map(asset=>{
   const row=byKey.get(key(asset));
   const from=verifiedDay(row?.from), through=verifiedDay(row?.through);
   const windowValid=from&&through&&from<=through;
   const status=row?.status==='ready'||row?.status==='partial'
    ? windowValid?row.status:'source-unavailable'
    : row?.status==='unsupported'?'unsupported':'source-unavailable';
   const sourceUrl=linkedSources([row&&{url:row.sourceUrl}])[0]?.url??null;
   const retrievedAt=typeof row?.retrievedAt==='string'&&Number.isFinite(Date.parse(row.retrievedAt))?row.retrievedAt:null;
   const overlapsSelection=windowValid&&(!query.from||through>=query.from)&&(!query.to||from<=query.to);
   return {...asset,status,from,through,overlapsSelection:Boolean(overlapsSelection),retrievedAt,sourceUrl,sourceLabel:row?.sourceLabel??null,
    events:status==='ready'||status==='partial'?array(row.events).filter(event=>
     filterEvent(asset,event)&&event.publishedOn>=from&&event.publishedOn<=through):[]};
  })};
 } catch {
  return {status:'unavailable',listings:[]};
 }
}
