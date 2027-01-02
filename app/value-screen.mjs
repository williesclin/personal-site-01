import {verifiedReview} from './shared-screen.mjs';
import {findPublicInstrument} from './instrument-catalog.mjs';
import {instrumentSearchNames,searchText} from './site-search-keywords.mjs';
import {dailyPricePlan} from './portfolio-price-plan.mjs';
import {valuationRunForDay} from './portfolio-valuation-view.mjs';

const validNumber=n=>Number.isFinite(n)&&n>0;
export const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))
 &&new Date(d).toISOString().slice(0,10)===d;
export const screenLabels=locale=>({
 'zh-hant':['找低估股','不必先建立持倉','找高估股','美股五日回落'],
 en:['Find undervalued stocks','No holdings needed','Find overvalued stocks','U.S. five-session pullbacks'],
 es:['Buscar acciones infravaloradas','Sin cartera previa','Buscar acciones sobrevaloradas','Caídas en cinco sesiones de EE. UU.'],
 ja:['割安株を探す','保有銘柄がなくても検索できます','割高株を探す','米国株の5日間の下落'],
 ko:['저평가주 찾기','보유 종목 없이 검색 가능','고평가주 찾기','미국 주식 5거래일 하락']
 }[locale]??['Find undervalued stocks','No holdings needed','Find overvalued stocks','U.S. five-session pullbacks']);
const screenModes=['discount','premium','bear','bull','pullback','all','pending','waiting','closes','multiples','ai'];
export const screenTitle=(locale,kind)=>{
 const names={
  all:{'zh-hant':'台美股選股',en:'Stock screener',es:'Filtro de acciones',ja:'銘柄選択',ko:'종목 검색'},
  bear:{'zh-hant':'保守估值仍低估',en:'Undervalued in the bear case',es:'Infravaloradas en escenario bajista',ja:'弱気でも割安',ko:'보수적 저평가'},
  bull:{'zh-hant':'樂觀估值仍高估',en:'Overvalued in the bull case',es:'Sobrevaloradas en escenario alcista',ja:'強気でも割高',ko:'낙관적 고평가'}
 };
 return names[kind]?.[locale]||screenLabels(locale)[kind==='premium'||kind==='bull'?2:kind==='pullback'?3:0];
};
export const screenIntent=params=>screenModes.includes(params.get('valueScreen'))?params.get('valueScreen'):'';
export const screenThresholds=[10,15,20,30,40,50];
export const validCut=n=>/^(?:[1-9]|[1-8][0-9]|90)$/.test(String(n));
export function screenCaption(locale,request){
 const {market,venue,kind,threshold}=request;
 const label=locale==='zh-hant'?({TW:'台股',US:'美股'}[market]||''):market;
 return [label,venue,screenTitle(locale,kind),validCut(threshold)&&['bear','bull','discount','premium'].includes(kind)?'≥ '+threshold+'%':''].filter(Boolean).join(' · ');
}
export const sectorKey=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,40}$/.test(s)?s:'';
export function screenParams(kind,{market,venue,threshold,scope,limit,sector}={}) {
 const params=new URLSearchParams({portfolioView:'market',valueScreen:kind});
 if(['TW','US'].includes(market))params.set('screenMarket',market);
 if(market==='TW'&&['TWSE','TPEx'].includes(venue))params.set('screenVenue',venue);
 if(validCut(threshold))params.set('screenThreshold',String(Number(threshold)));
 if(['watch','held','outside'].includes(scope))params.set('screenScope',scope);
 if(sectorKey(sector))params.set('screenSector',sector);
 if(Number.isInteger(limit)&&limit>25&&limit<=10000&&limit%25===0)params.set('screenLimit',String(limit));
 return params;
}
export function screenState(params){
 const market=params.get('screenMarket');
 const state=screenParams(screenIntent(params),{market,venue:params.get('screenVenue'),
  threshold:params.get('screenThreshold'),scope:params.get('screenScope'),limit:Number(params.get('screenLimit')),sector:params.get('screenSector')});
 return {kind:screenIntent(params),market:state.get('screenMarket')||'',venue:state.get('screenVenue')||'',
  scope:state.get('screenScope')||'all',threshold:Number(state.get('screenThreshold'))||20,
  sector:state.get('screenSector')||'',limit:Number(state.get('screenLimit'))||25};
}

// Only non-identifying screen options may flow back through the login URL.
export function resumeScreen(view,search) {
 const params=new URLSearchParams(search);
 const intent=screenIntent(params);
 if(view!=='daily-action'||!intent)return undefined;
 const result=screenParams(intent,screenState(params));
 if(!params.has('screenThreshold')||!validCut(params.get('screenThreshold')))result.delete('screenThreshold');
 return result;
}

const issuerKey=key=>({'US:GOOG':'US:GOOGL','US:FOX':'US:FOXA','US:NWS':'US:NWSA','US:BRK.A':'US:BRK.B','US:TSM':'TW:2330'})[key]??key;
export function matchListing(item,query) {
 const q=searchText(query.trim());
 if (!q) return true;
 const symbol=item.symbol;
 if (/^\d+\.tw$/.test(q)) return item.market==='TW'&&q.slice(0,-3)===symbol;
 if (symbol.toLowerCase().includes(q)) return true;
 if (q.length<2||/^[0-9]+$/.test(q)) return false;
 const p=findPublicInstrument(symbol);
 return [item.name,p?.name,p?.nameZh,p?.aliases,instrumentSearchNames(symbol)]
  .some(name=>typeof name==='string'&&searchText(name).includes(q));
}
const genericKind=query=>{
 const q=searchText(query).replace(/\s/g,'');
 if (/^(找|查詢|今日)?(嚴重|超|深度)?(低估|低估股|低估股票|選股|undervalued|undervaluedstocks|stockscreener|割安株|저평가주|accionesinfravaloradas)$/.test(q)) return 'discount';
 if (/^(高估|高估股|高估股票|overvalued|overvaluedstocks|割高株|고평가주|accionessobrevaloradas)$/.test(q)) return 'premium';
 if (/^(超跌|超跌股|超跌股票|oversold|oversoldstocks)$/.test(q)) return 'pullback';
 return '';
};

// Parse complete intents, never incidental words in an issuer name or an article.
export function screenSearch(query){
 const text=searchText(String(query??'')).replace(/\s/g,'').replace(/臺/g,'台');
 const match=text.match(/^(?:找|查詢|今日)?(台股|美股|台灣|美國|taiwan|tw|us)?(上櫃|上市|twse|tpex)?(.+?)(?:([1-9]|[1-8][0-9]|90)%)?$/);
 if(!match)return null;
 const [,prefix,board,term,cut]=match;
 const venue=/^(上櫃|tpex)$/.test(board)?'TPEx':board?'TWSE':'';
 const market=/^(美股|美國|us)$/.test(prefix)?'US':board||prefix?'TW':'';
 if(venue&&market!=='TW')return null;
 const kind=/^(保守估值|保守(?:情境|估值)?(?:下)?(?:仍)?低估(?:股)?)$/.test(term)?'bear'
  :/^(樂觀(?:情境|估值)?(?:下)?(?:仍)?高估(?:股)?)$/.test(term)?'bull'
  :/^全部個股$/.test(term)?'all':genericKind(term);
 if(!kind||(kind==='pullback'&&market==='TW')||(cut&&!['bear','bull','discount','premium'].includes(kind)))return null;
 return {kind,market,venue,threshold:cut?Number(cut):undefined};
}
export const screenKind=query=>screenSearch(query)?.kind||'';

// Use the authenticated journal projection. Exclude stale and inconsistent models.
function currentModel(v,day,session,run) {
 if (!run||!v||!['firstBuy','add','deepBuy','trim','trimUpper','reentry'].every(k=>validNumber(v.levels?.[k]))||v.persisted!==true||v.publishedResearch||v.status!=='ready'||v.asOf!==day||
     !validDay(day)||!validDay(session)||session>day||v.missingDetails?.some(x=>['close-conflict','split-basis'].includes(x.key))||
     (v.marketSession!=null&&v.marketSession!==session)||v.latestCheck?.day>=day||
     (v.filingDate&&(!validDay(v.filingDate)||v.filingDate>day))||
     v.currency!==({US:'USD',TW:'TWD'})[v.market]) return null;
 const {bear,base,bull}=v.scenarios??{};
 if (![bear,base,bull].every(validNumber)||bear>=base||base>=bull) return null;
 return {base,bear,bull,session};
}

// Published scenarios are in cents. Round the ceiling down so entering
// the displayed price always meets the selected minimum discount.
export function discountCeiling(base,threshold) {
 if(!validNumber(base)||!Number.isInteger(threshold)||threshold<0||threshold>=100)return null;
 const cents=Math.round(base*100);
 if(!Number.isSafeInteger(cents*100)||Math.abs(cents-base*100)>1e-6)return null;
 const limit=Math.floor(cents*(100-threshold)/100);
 return limit>0?limit/100:null;
}

export function trialDiscount(price,model) {
 if(!model||!validNumber(price))return null;
 const {base,bear,bull,session}=model;
 if(!validNumber(base)||!validNumber(bear))return null;
 // Use decimal units for the cent-based quote and model. Never rank a rounded display value.
 const gap=x=>{
  const places=Math.max(...[x,price].map(n=>n.toString().split('.')[1]?.length??0));
  const factor=10**places,a=Math.round(x*factor),b=Math.round(price*factor);
  if(a>0&&b>0&&Number.isSafeInteger(a*100)&&Number.isSafeInteger(b*100)
     &&a/factor===x&&b/factor===price)return (a-b)*100/a;
  return (x-price)*100/x;
 };
 const discount=gap(base),downsideCase=gap(bear),upsideCase=validNumber(bull)?gap(bull):null;
 if(!Number.isFinite(discount)||!Number.isFinite(downsideCase)||upsideCase!==null&&!Number.isFinite(upsideCase))return null;
 return {price,base,bear,bull,session,discount,downsideCase,upsideCase};
}

export function compareModel(v,day,session,run) {
 return v?.quote?.sessionDate===session?trialDiscount(v?.quote?.price,currentModel(v,day,session,run)):null;
}

export function valueBand(discount){
 if(!Number.isFinite(discount))return 'pending';
 return discount>=30?'deep':discount>=20?'discount':discount<=-30?'extreme':discount<=-20?'premium':'within';
}
// Existing data callers may omit the historical 30% threshold. Interactive
// screens always pass the validated route preference (20% on first visit).
export function screenRows({day,sector='',venue='',usSession,batch,values,catalogue=[],held=new Set(),watch=new Set(),market='',scope='all',query='',kind='discount',threshold=30,ranges=new Map(),shared=new Map()}) {
 const run=valuationRunForDay(batch,day);
 const heldIssuers=new Set([...held].map(issuerKey));
 const available=new Map();
 const seen=new Set(),duplicates=new Set();
 const funds=new Set((batch?.listings??[]).filter(v=>['fund-market-range','tw-etf-nav-reference'].includes(v.method)).map(v=>v.market+':'+v.symbol));
 const add=item=>{
  const id=item.market+':'+item.symbol;
  if(item.market!=='TW'&&item.market!=='US')return;
  if(findPublicInstrument(item.symbol)?.type==='etf'||item.type==='etf'||item.market==='TW'&&/^00/.test(item.symbol))funds.add(id);
  if(!available.has(id)) available.set(id,{id,market:item.market,symbol:item.symbol,
    name:item.name||findPublicInstrument(item.symbol)?.name||item.symbol});
  const entry=available.get(id);
  entry.sector ||= sectorKey(item.sector)||sectorKey(findPublicInstrument(item.symbol)?.sector);
  entry.venue ||= item.venue||item.exchange;
  if(entry.name===entry.symbol&&item.name)entry.name=item.name;
 };
 for(const item of catalogue) add(item);
 for(const key of new Set([...held,...watch])){
  const [market,symbol]=key.split(':');
  if(symbol) add({market,symbol});
 }
 for(const row of batch?.listings??[]) {
  const id=row.market+':'+row.symbol;
  if(seen.has(id)) duplicates.add(id);
  seen.add(id);add(row);
 }
 // A price-only listing is discoverable by name or symbol but cannot inflate model coverage.
 if(kind==='closes'||kind==='multiples'||(query.trim()&&!screenKind(query)))for(const item of shared.values()){
  const key=item.market+':'+item.symbol;
  add(item);
  if(available.has(key)&&item.name!==item.symbol)available.get(key).name=item.name;
 }
 const text=query.trim(),term=screenKind(text)?'':text;
 const exact=[...available.values()].some(item=>item.symbol===term.toUpperCase());
 // Count excluded ETFs after applying the same scope, market and query as the stocks.
 let excludedFunds=0,scopeStocks=0;
 const sectors=new Set();
 const filtered=[];
 for(const item of available.values()){
  const {id,symbol}=item;
  const owned=held.has(id),related=heldIssuers.has(issuerKey(id));
  if (kind==='pullback'&&item.market!=='US'||market&&market!==item.market||scope==='outside'&&related||scope==='held'&&!owned||
      scope==='watch'&&!watch.has(id)||(exact?symbol!==term.toUpperCase():!matchListing(item,term))) continue;
  const close=shared.get(id);
  const listingVenue=close?.venue??item.venue;
  if(venue&&item.market==='TW'&&listingVenue!==venue)continue;
  const industry=item.sector||'unknown';
  if(!funds.has(id))sectors.add(industry);
  if(sector&&industry!==sector)continue;
  if(funds.has(id)){excludedFunds++;continue;}
  // Missing quotes or ratios do not change the instruments in the selection.
  scopeStocks++;
  const session=batch?.marketSessions?.[item.market];
  const aligned=item.market!=='US'||!usSession||usSession===session;
  const v=values.get(id);
  const valid=aligned&&!duplicates.has(id)&&v?.market===item.market&&v?.symbol===item.symbol&&seen.has(id);
  const model=valid?currentModel(v,day,session,run):null;
  const valuation=model&&v.quote?.sessionDate===session?trialDiscount(v.quote.price,model):null;
  let comparison=valuation;
  if(kind==='pullback'){
   const range=ranges.get(id);
   comparison=!duplicates.has(id)&&item.market==='US'&&validDay(usSession)&&usSession<=day&&dailyPricePlan(range)
    &&range.session_date===usSession&&(!valuation||Math.abs(range.close-valuation.price)<0.0001)
    &&(v?.quote?.sessionDate!==usSession||Math.abs(range.close-v.quote.price)<0.0001)
    ?{session:usSession,price:range.close,high:range.range_high,discount:(range.range_high-range.close)*100/range.range_high}:null;
  }
  if(kind==='closes'&&!close)continue;
  if(kind==='multiples'&&!(close?.venue==='TWSE'&&validNumber(close.pe)&&validNumber(close.pb)))continue;
  const reason=comparison?null:kind==='pullback'?'range':duplicates.has(id)?'duplicate'
   :v?.missingDetails?.some(x=>x.key==='close-conflict')?'conflict'
   :v?.missingDetails?.some(x=>x.key==='split-basis')?'basis'
   :!run?'batch':!validDay(session)||!aligned||session>day||v?.marketSession&&v.marketSession!==session?'session'
   :!model?'model':v?.quote&&v.quote.sessionDate!==session?'stale':'price';
  const review=kind==='pullback'?null:verifiedReview(close,comparison);
  filtered.push({...item,venue:listingVenue,owned,related,reason,band:valueBand(comparison&&valuation?valuation.discount:null),comparison,model:kind==='pullback'?null:model,close,review});
 }
 const comparable=filtered.filter(x=>x.comparison).length;
 const waiting=filtered.filter(x=>['price','stale'].includes(x.reason));
 const results=filtered.filter(({comparison:c,reason,review,close})=>{
  if(kind==='multiples')return close.pe<=12&&close.pb<=1.5;
  if(kind==='closes')return true;
  if(kind==='ai')return review?.risk==='clear'&&c?.discount>=threshold;
  if(kind==='waiting')return ['price','stale'].includes(reason);
  if(kind==='pending')return !c;
  if(!c)return false;
  if(kind==='all')return true;
  if(kind==='premium')return c.discount<=-threshold;
  if(kind==='bull')return Number.isFinite(c.upsideCase)&&c.upsideCase<=-threshold;
  if(kind==='pullback')return c.discount>=threshold;
  return (kind==='bear'?c.downsideCase:c.discount)>=threshold;
 });
 const order=c=>kind==='bear'?c.downsideCase:kind==='premium'?-c.discount:kind==='bull'?-c.upsideCase:c.discount;
 results.sort((a,b)=>a.market.localeCompare(b.market)||(kind==='closes'||kind==='multiples'?a.id.localeCompare(b.id):kind==='ai'?
  a.review.rank-b.review.rank||a.id.localeCompare(b.id):(a.comparison&&b.comparison?order(b.comparison)-order(a.comparison):0)||a.id.localeCompare(b.id)));
 waiting.sort((a,b)=>a.id.localeCompare(b.id));
 /** @type {Record<string, number>} */
 const reasons={};
 for(const row of filtered)if(row.reason)reasons[row.reason]=(reasons[row.reason]||0)+1;
 const eligible=filtered.filter(x=>x.comparison);
 const low=eligible.filter(x=>x.comparison.discount>=threshold).length;
 const high=eligible.filter(x=>x.comparison.discount<=-threshold).length;
 const reviewed=eligible.filter(x=>x.review);
 const reviewStats={count:reviewed.length,flagged:reviewed.filter(x=>x.review.risk==='review').length,
  versions:[...new Set(reviewed.map(x=>x.review.version))].sort()};
 return {results,missingRows:filtered.filter(item=>!item.comparison),waiting,reasons,reviewStats,sectors:[...sectors].sort(),low,high,within:comparable-low-high,priceOnly:filtered.filter(x=>x.close&&!x.comparison&&!x.model),excludedFunds,scopeStocks,total:filtered.length,comparable,pending:filtered.length-comparable};
}

// Round-trip only whitelisted screener filters, never a caller-supplied URL.
export function priorScreen(search){
 const raw=new URLSearchParams(search).get('fromScreen');
 if(!raw||raw.length>512)return null;
 return resumeScreen('daily-action',raw)||null;
}
