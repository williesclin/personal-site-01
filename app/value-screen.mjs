import {verifiedReview} from './shared-screen.mjs';
import {findPublicInstrument} from './instrument-catalog.mjs';
import {instrumentSearchNames,searchText} from './site-search-keywords.mjs';
import {dailyPricePlan} from './portfolio-price-plan.mjs';
import {valuationRunForDay} from './portfolio-valuation-view.mjs';

const validNumber=n=>Number.isFinite(n)&&n>0;
const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))
 &&new Date(d).toISOString().slice(0,10)===d;
export const screenLabels=locale=>({
 'zh-hant':['找低估股','不必先建立持倉','找高估股','美股五日回落'],
 en:['Find undervalued stocks','No holdings needed','Find overvalued stocks','U.S. five-session pullbacks'],
 es:['Buscar acciones infravaloradas','Sin cartera previa','Buscar acciones sobrevaloradas','Caídas en cinco sesiones de EE. UU.'],
 ja:['割安株を探す','保有銘柄がなくても検索できます','割高株を探す','米国株の5日間の下落'],
 ko:['저평가주 찾기','보유 종목 없이 검색 가능','고평가주 찾기','미국 주식 5거래일 하락']
 }[locale]??['Find undervalued stocks','No holdings needed','Find overvalued stocks','U.S. five-session pullbacks']);
export const screenTitle=(locale,kind)=>screenLabels(locale)[kind==='premium'?2:kind==='pullback'?3:0];
export function screenParams(kind,{market}={}) {
 const params=new URLSearchParams({portfolioView:'market',valueScreen:kind});
 if(market==='TW'||market==='US')params.set('screenMarket',market);
 return params;
}
export function screenSearch(query){
 const q=searchText(query).replace(/\s/g,'').replace(/臺/g,'台');
 const prefix=/^(?:找|今日|查詢)?(台股|美股|台灣|美國|tw|us|taiwan)/.exec(q);
 const market=prefix?(['美股','美國','us'].includes(prefix[1])?'US':'TW'):'';
 const kind=screenKind(prefix?q.slice(prefix[0].length):q);
 return !kind||(kind==='pullback'&&market==='TW')?null:{kind,market};
}
export const screenIntent=params=>['discount','premium','pullback'].includes(params.get('valueScreen'))?params.get('valueScreen'):'';

// A guest can already be at #daily-action while looking at the login form.
// Pass an explicit destination so the same-view shortcut cannot clear it.
export function resumeScreen(view,search) {
 const intent=screenIntent(new URLSearchParams(search));
 return view==='daily-action'&&intent?screenParams(intent,{market:new URLSearchParams(search).get("screenMarket")}):undefined;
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
export const screenKind=query=>{
 const q=searchText(query).replace(/\s/g,'');
 if (/^(找|查詢|今日)?(嚴重|超|深度)?(低估|低估股|低估股票|選股|undervalued|undervaluedstocks|stockscreener|割安株|저평가주|accionesinfravaloradas)$/.test(q)) return 'discount';
 if (/^(高估|高估股|高估股票|overvalued|overvaluedstocks|割高株|고평가주|accionessobrevaloradas)$/.test(q)) return 'premium';
 if (/^(超跌|超跌股|超跌股票|oversold|oversoldstocks)$/.test(q)) return 'pullback';
 return '';
};

// Use the authenticated journal projection. Exclude stale and inconsistent models.
function currentModel(v,day,session,run) {
 if (!run||!v||!['firstBuy','add','deepBuy','trim','trimUpper','reentry'].every(k=>validNumber(v.levels?.[k]))||v.persisted!==true||v.publishedResearch||v.status!=='ready'||v.asOf!==day||
     !validDay(day)||!validDay(session)||session>day||v.missingDetails?.some(x=>['close-conflict','split-basis'].includes(x.key))||
     (v.marketSession!=null&&v.marketSession!==session)||v.latestCheck?.day>=day||
     (v.filingDate&&(!validDay(v.filingDate)||v.filingDate>day))||
     v.currency!==({US:'USD',TW:'TWD'})[v.market]) return null;
 const {bear,base,bull}=v.scenarios??{};
 if (![bear,base,bull].every(validNumber)||bear>=base||base>=bull) return null;
 return {base,bear,session};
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
 const {base,bear,session}=model;
 const gap=x=>Number(((x-price)*100/x).toFixed(10));
 if (![gap(base),gap(bear)].every(Number.isFinite)) return null;
 return {price,base,bear,session,discount:gap(base),downsideCase:gap(bear)};
}

export function compareModel(v,day,session,run) {
 return v?.quote?.sessionDate===session?trialDiscount(v?.quote?.price,currentModel(v,day,session,run)):null;
}

export function screenRows({day,usSession,batch,values,catalogue=[],held=new Set(),watch=new Set(),market='',scope='all',query='',kind='discount',threshold=30,ranges=new Map(),shared=new Map()}) {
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
 let excludedFunds=0;
 const filtered=[];
 for(const item of available.values()){
  const {id,symbol}=item;
  const owned=held.has(id),related=heldIssuers.has(issuerKey(id));
  if (kind==='pullback'&&item.market!=='US'||market&&market!==item.market||scope==='outside'&&related||scope==='held'&&!owned||
      scope==='watch'&&!watch.has(id)||(exact?symbol!==term.toUpperCase():!matchListing(item,term))) continue;
  if(funds.has(id)){excludedFunds++;continue;}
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
  const close=shared.get(id);
  if(kind==='closes'&&!close)continue;
  if(kind==='multiples'&&!(close?.venue==='TWSE'&&validNumber(close.pe)&&validNumber(close.pb)))continue;
  const review=kind==='pullback'?null:verifiedReview(close,comparison);
  filtered.push({...item,owned,related,comparison,model:kind==='pullback'?null:model,close,review});
 }
 const comparable=filtered.filter(x=>x.comparison).length;
 const waiting=filtered.filter(x=>x.model&&!x.comparison);
 const results=filtered.filter(({comparison:c,model,review,close})=>{
  if(kind==='multiples')return close.pe<=12&&close.pb<=1.5;
  if(kind==='closes')return true;
  if(kind==='ai')return review?.risk==='clear'&&c?.discount>=threshold;
  if(kind==='waiting')return model&&!c;
  if(kind==='pending')return !c;
  if(!c)return false;
  if(kind==='all')return true;
  if(kind==='premium')return c.discount<=-threshold;
  if(kind==='pullback')return c.discount>=threshold;
  return (kind==='bear'?c.downsideCase:c.discount)>=threshold;
 });
 const order=c=>kind==='bear'?c.downsideCase:kind==='premium'?-c.discount:c.discount;
 results.sort((a,b)=>kind==='closes'||kind==='multiples'?a.id.localeCompare(b.id):kind==='ai'?
  a.market.localeCompare(b.market)||a.review.rank-b.review.rank||a.id.localeCompare(b.id):(a.comparison&&b.comparison?order(b.comparison)-order(a.comparison):0)||a.id.localeCompare(b.id));
 waiting.sort((a,b)=>a.id.localeCompare(b.id));
 return {results,waiting,priceOnly:filtered.filter(x=>x.close&&!x.comparison&&!x.model),excludedFunds,total:filtered.length,comparable,pending:filtered.length-comparable};
}
