import {matchListing} from './value-screen.mjs';
import {portfolioQuoteStart, reviewPortfolio, reviewPosition} from './portfolio.mjs';
import {dailyPricePlan} from './portfolio-price-plan.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import {valuationAction, valuationWithConsistentClose} from './portfolio-valuation-view.mjs';

export const actionCopy = {
 exit: ['Review exit', '優先檢視賣出'], reduce: ['Review reducing', '檢視減碼'], add: ['Review adding', '檢視加碼'],
 hold: ['Hold and monitor', '持有觀察'], entry: ['Review entry conditions', '檢視買入條件'],
 reentry: ['Review re-entry', '檢視再買回'], evidence: ['Pause trading for review', '暫緩交易，待覆核'],
 watch: ['Keep on watch', '持續觀察'], pending: ['Wait for research', '暫緩交易，待研究']
};

export const conflictingSignalCopy = /** @type {const} */ (['Signals differ · verify','訊號不一致，先核對']);

function signalDirection(action) {
 if (['add','entry','reentry'].includes(action)) return 1;
 if (['reduce','exit'].includes(action)) return -1;
 return 0;
}

/**
 * Reconcile a research assessment with a model decision valid for the selected day and trading session.
 * @param {{researchAction:keyof typeof actionCopy,priorResearch?:boolean,valuationReview?:keyof typeof actionCopy|null}} signals
 * @returns {{action:keyof typeof actionCopy,basis:'conflict'|'previous'|'valuation'|'research'}}
 */
export function resolveHoldingSignals({researchAction,priorResearch=false,valuationReview=null}) {
 const direction=signalDirection(researchAction);
 if (direction*signalDirection(valuationReview)===-1) return {action:'evidence',basis:'conflict'};
 if (priorResearch&&direction) return valuationReview
  ? {action:valuationReview,basis:'valuation'}
  : {action:'evidence',basis:'previous'};
 if (valuationReview&&['pending','watch','hold'].includes(researchAction)) return {action:valuationReview,basis:'valuation'};
 return {action:researchAction,basis:'research'};
}

export function listingKey({market, symbol}) { return `${market}:${symbol}`; }

export function hasCheckedResearchClose(price, session, sources) {
 if (!session || price?.session_date!==session || !dailyPricePlan(price) || !Array.isArray(sources)) return false;
 const hosts=new Set();
 for (const source of sources) {
  try {
   const url=new URL(source.url);
   if (url.protocol==='https:'&&!url.username&&!url.password) hosts.add(url.hostname.replace(/^www\./,''));
  } catch { /* An unparseable link does not substantiate a price. */ }
 }
 return hosts.size>=2;
}

export function actionHref(locale, {market, symbol}, destination = 'daily-action') {
 return workspaceHref(locale,destination,new URLSearchParams({actionMarket:market,actionSymbol:symbol}));
}

/** @param {'close'|'valuation'} data */
export function holdingDataHref(locale, data) {
 return workspaceHref(locale,'daily-action',new URLSearchParams({portfolioView:'held',portfolioData:data}));
}

/** @returns {'close'|'valuation'|'all'} */
export function readHoldingDataFilter(search, hash) {
 const query=new URLSearchParams(search);
 const data=query.get('portfolioData');
 if(hash!=='#daily-action'||query.get('portfolioView')!=='held'||query.has('actionSymbol')||query.has('actionMarket')) return 'all';
 return data==='close'||data==='valuation'?data:'all';
}

export function matchesHoldingDataFilter(coverage, filter) {
 return filter==='all'||Boolean(coverage&&coverage[filter==='close'?'close':'levels']!=='current');
}

export function positionMarketCloses(positions) {
 const closes=new Map();
 for (const position of positions) {
  const reference=position.market_reference;
  if (position.market!=='US'||!reference?.source||!Number.isFinite(reference.price)||reference.price<=0||
   !/^\d{4}-\d{2}-\d{2}$/.test(reference.date??'')) continue;
  const key=listingKey(position);
  if (!closes.has(key)||closes.get(key).session_date<reference.date) closes.set(key,{
   currency:'USD',value:reference.price,session_date:reference.date,source:reference.source
  });
 }
 return closes;
}

/** @param {{market:string,symbol:string,captured?:object,positionClose?:object,valuation?:import('./portfolio-valuation').DailyValuation,day:string,session?:string|null}} listing */
export function holdingMarketData({market, symbol, captured, positionClose, valuation, day, session}) {
 const persisted=valuation?.persisted===true&&!valuation.publishedResearch;
 const scope={market,symbol,day,session,allowPrior:true};
 const capturedClose=resolvedDailyClose({...scope,captured});
 const labClose=resolvedDailyClose({...scope,captured:{close:positionClose}});
 const verified=labClose&&(!capturedClose||labClose.session_date>capturedClose.session_date)?labClose:capturedClose;
 const quote=resolvedDailyClose({...scope,captured:{close:verified},valuation:persisted?valuation:null});
 const model=valuation?.quote&&!persisted?{...valuation,quote:null}:valuation;
 return {quote,valuation:valuationWithConsistentClose(model,quote?.value,quote?.session_date)};
}

/** @param {{quote?:{value:number,session_date:string}|null,references?:(string|null|undefined)[],valuation?:import('./portfolio-valuation').DailyValuation,valuationRun:object|null,day:string,session?:string|null}} data */
export function holdingDataCoverage({quote, references = [], valuation, valuationRun, day, session}) {
 const cutoff=session??day;
 const date=[quote?.session_date,...references].filter(value=>/^\d{4}-\d{2}-\d{2}$/.test(value??'')&&value<=cutoff).sort().at(-1);
 const close=session&&quote?.session_date===session?'current':session&&date===session?'reference':date?'saved':'missing';
 const positive=value=>Number.isFinite(value)&&value>0;
 const model=valuation?.status==='ready'&&valuation.asOf<=day
  &&['deepBuy','add','firstBuy','trim','trimUpper','reentry'].every(key=>positive(valuation.levels?.[key]))
  &&['bear','base','bull'].every(key=>positive(valuation.scenarios?.[key]));
 const complete=model&&valuation.persisted===true&&!valuation.publishedResearch
  &&valuationRun&&Boolean(valuationAction(valuation,day,session));
 const levels=complete?'current':!model?'missing':valuation.asOf<day?'saved':'reference';
 return {close,levels};
}

/** @type {Record<ReturnType<typeof holdingDataCoverage>['close'],[string,string]>} */
export const holdingCloseLabels = {
 current:['Verified closing price','已驗證收盤價'],reference:['Same-session reference','同交易日參考價'],
 saved:['Older reference price','舊參考價'],missing:['Closing price pending','收盤價待補']
};

/** @type {Record<ReturnType<typeof holdingDataCoverage>['levels'],[string,string]>} */
export const holdingValuationLabels = {
 current:['Complete valuation saved','本期已入庫完整估值'],reference:['Model available, valuation pending','有模型，完整估值待補'],
 saved:['Prior valuation','上期參考估值'],missing:['Valuation inputs pending','估值所需資料待補']
};

export function referencePriceState(reference, {market, today, expectedSession, journalStatus, valuationStatus}) {
 if (!reference) {
  if (journalStatus==='loading') return 'loading';
  return journalStatus==='unavailable'||valuationStatus==='unavailable' ? 'unavailable' : 'missing';
 }
 if ((market==='US'||market==='TW') && expectedSession) {
  if (reference.date===expectedSession) return market==='US'||reference.verified===true?'current':'saved';
  return reference.date<expectedSession ? 'older' : 'saved';
 }
 return reference.date<portfolioQuoteStart(today) ? 'older' : 'saved';
}

export function listingAction({group = 'held', held = true, research, filing, web} = {}) {
 if (group === 'sold' && !held) {
  if (['reentry','review_add'].includes(research?.action) || web?.stance === 'supportive') return 'reentry';
  if (filing || research?.action === 'investigate' || web?.stance === 'adverse') return 'evidence';
  return research && research.action !== 'data_gap' || web?.stance === 'mixed' ? 'watch' : 'pending';
 }
 if (held) {
  if (research?.action === 'review_exit') return 'exit';
  if (research?.action === 'review_reduce') return 'reduce';
  if (research?.action === 'review_add') return 'add';
  if (filing || research?.action === 'investigate' || web?.stance === 'adverse') return 'evidence';
  if (research?.action === 'hold') return 'hold';
 } else {
  if (research?.action === 'review_add' || web?.stance === 'supportive') return 'entry';
  if (filing || research?.action === 'investigate' || web?.stance === 'adverse') return 'evidence';
  if (research && research.action !== 'data_gap' || web && web.stance !== 'insufficient') return 'watch';
 }
 return 'pending';
}

const sessionMoveLead = /^(?:(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2})\s+)?(?:正式收盤(?:單日|日)?(?:變動|漲跌)|(?:regular\s+)?(?:session|close)\s+(?:move|change))\s*[:：]?\s*[+\-−]?\d+(?:\.\d+)?\s*%\s*(?:[。.!！]\s*|$)/i;
const cleanText = value => typeof value==='string' ? value.trim() : '';
const reasonText = value => cleanText(value).replace(sessionMoveLead,'');
const followUpText = value => cleanText(value).replace(/^先查核是否出現以下情況[。．：:]\s*/,'');

export function positionReviewReason(action, research) {
 if (!['add','reduce','hold'].includes(action)) return null;
 const holding=action==='hold';
 const adding=action==='add';
 const matching=research?.action===(holding?'hold':adding?'review_add':'review_reduce');
 const field=holding?'evidence_next':adding?'entry_condition':'reduce_condition';
 const next=matching?(followUpText(research[field])||followUpText(research.condition)):'';
 if (matching) {
  const text=reasonText(research.main_reason)||(holding&&reasonText(research.evidence_reason))||reasonText(research.reason);
  if (text) return {kind:'research',text,next};
 }
 return {kind:'pending',next};
}

const reviewConditions = {
 exit: ['Review an exit if the latest filing confirms the risk behind the signal.', '若最新申報證實訊號所指的風險，再檢視是否賣出。'],
 reduce: ['Check the price against the sell threshold and review position size before reducing.', '先核對賣出觀察價及目前持倉比重，再評估減碼。'],
 add: ['Check the price against the buy threshold and review position size before adding.', '先核對買進觀察價及目前持倉比重，再評估加碼。'],
 entry: ['Check the latest results and the entry price before considering a first purchase.', '核對最新財報與買進觀察價，再評估是否首次買進。'],
 evidence: ['Check whether the latest news or filing changes the reason to hold or enter.', '核對最新新聞或申報是否改變持有或買進的理由。']
};
const matchingResearchActions = {exit:'review_exit',reduce:'review_reduce',add:'review_add',entry:'review_add',evidence:'investigate'};
const conditionFields = {exit:'exit_condition',reduce:'reduce_condition',add:'entry_condition',entry:'entry_condition',evidence:'condition'};
const fundWatchConditions = {
 VTI: ['Review if your broad U.S. equity allocation drifts from target or overlaps too much with other ETFs.', '若美股大盤部位偏離配置目標，或與其他 ETF 重疊過高，再檢視是否調整。'],
 CIBR: ['Check overlap with your current cybersecurity holdings and the fund’s top weights before reviewing an entry.', '先看與既有資安股的重疊及基金前幾大持股權重，再評估是否納入。']
};

export function evidenceReview(locale, {action, held, research, filing, web, summary}) {
 if (action!=='evidence') return null;
 const zh=locale==='zh-hant';
 const adverse=web?.status==='web-reviewed'&&web.stance==='adverse';
 const keepHolding=held&&research?.action==='hold'&&!adverse;
 const useResearch=keepHolding||research?.action==='investigate'&&!adverse;
 const lead=useResearch?(keepHolding&&reasonText(research.main_reason))||reasonText(research.evidence_reason)||reasonText(research.reason):'';
 const source=adverse?web.events?.[0]??filing:filing;
 const why=lead||(adverse?reasonText(web.findings):'')||reasonText(summary)||source?.title||'';
 const next=useResearch
  ? followUpText(research.evidence_next)||followUpText(research.condition)
  : adverse?reasonText(web.risk):'';
 return {
  label:keepHolding?(zh?'持有觀察 · 有新資料':'Hold & monitor · update'):actionCopy.evidence[zh?1:0],
  why:why||(zh?'研究資料待補。':'Research details are pending.'),
  next:next||reviewConditions.evidence[zh?1:0],
  source:!lead&&source?.url?source:null
 };
}

export function watchReviewCondition(locale, item, action, candidate) {
 const language = locale === 'zh-hant' ? 1 : 0;
 const research = item.research;
 const fallback = reviewConditions[action];
 if (fallback) {
  const condition = research?.action === matchingResearchActions[action]
   ? research[conditionFields[action]]?.trim() || research.condition?.trim() : '';
  return condition || fallback[language];
 }
 const fundCondition = item.market === 'US' && fundWatchConditions[item.symbol];
 if (fundCondition) return fundCondition[language];
 if (research?.action !== 'data_gap' && research?.condition?.trim()) return research.condition.trim();
 if (candidate) return candidate.check[language];
 return item.positions.length
  ? ['Review the updated valuation and any changes to the investment case.', '核對更新的估值及持有理由有沒有變化。'][language]
  : ['Check the next official release and confirm an entry price before considering a first purchase.', '等下一次官方公告，並確認買進觀察價，再評估是否首次買進。'][language];
}

export function actionReviewRows(positions, reports, today) {
 const start = portfolioQuoteStart(today);
 return reviewPortfolio(positions.map(position => {
  const price = position.market === 'US' ? reports.get(position.symbol)?.price : null;
  const date = price?.session_date;
  const currentDate = position.market_reference?.date ?? position.price_date;
  if (!date || date < start || date > today || currentDate && date < currentDate || !dailyPricePlan(price)) return position;
  return {...position, market_reference: {price:price.close,date,source:'daily-research'}};
 }), today);
}

export function boardPositions(positions, saved, today, reports = new Map()) {
 const history = new Map(saved.map(row => [JSON.stringify([row.account, row.symbol]), row]));
 return actionReviewRows(positions, reports, today).map(row => {
  const position = row.position;
  const snapshot = position.market === 'US' && history.get(JSON.stringify([position.account, position.symbol]));
  return {
   account: position.account, market: position.market, symbol: position.symbol, quantity: Number(position.quantity), state: row.state,
   reference_price: row.price, price_date: row.date, price_source: row.priceSource, buy_at_or_below: position.buy_at_or_below,
   sell_at_or_above: position.sell_at_or_above, earlier_reference: snapshot?.earlier_reference ?? null,
   earlier_date: snapshot?.earlier_date ?? null, recordable: Boolean(snapshot)
  };
 });
}

export function resolvedDailyClose({market, symbol, captured = null, valuation = null, day, session, allowPrior = false}) {
 if (!['US','TW'].includes(market)||!session) return null;
 const currency=market==='TW'?'TWD':'USD';
 const usable=(date,value)=>/^\d{4}-\d{2}-\d{2}$/.test(date??'')&&Number.isFinite(value)&&value>0
  &&(date===session||allowPrior&&date<session);
 const licensed=captured?.close;
 const stored=licensed?.currency===currency&&(market!=='TW'||licensed.source==='valuation-research')&&
  usable(licensed.session_date,licensed.value)?licensed:null;
 if (valuation?.market!==market||valuation.symbol!==symbol||valuation.asOf>day) return stored;
 const review=valuation.latestCheck?.day===day?valuation.latestCheck.quote:null;
 const quote=[{row:review,marketSession:valuation.latestCheck?.marketSession},{row:valuation.quote,marketSession:valuation.marketSession}]
  .filter(({row,marketSession})=>usable(row?.sessionDate,row?.price)&&(market!=='TW'||marketSession===row.sessionDate))
  .map(({row})=>row)
  .sort((a,b)=>b.sessionDate.localeCompare(a.sessionDate))[0];
 if (!quote||stored&&stored.session_date>=quote.sessionDate) return stored;
 return {value:quote.price,session_date:quote.sessionDate,currency,source:'valuation-research'};
}

export function capturedPriceRow(row, evidence) {
 const close = evidence?.close;
 const session = evidence?.session;
 const market=row.market??'US';
 if (market!=='US'&&(market!=='TW'||close?.currency!=='TWD'||close.source!=='valuation-research')) return row;
 if (!close || !Number.isFinite(close.value) || close.value <= 0 || session && close.session_date!==session) {
  return session && row.reference_price != null && row.price_date!==session ? {...row,state:'stale-price'} : row;
 }
 const settings = {
  quantity: row.quantity, unit_cost: null, buy_at_or_below: row.buy_at_or_below, sell_at_or_above: row.sell_at_or_above,
  market_reference: {price: close.value, date: close.session_date, source: close.source}
 };
 const review = reviewPosition(settings, close.session_date);
 return {...row, state: review.state, reference_price: review.price, price_date: review.date, price_source: review.priceSource};
}

export function boardPriority(action) {
 return ['exit','reduce','add','evidence','entry','reentry','hold','watch','pending'].indexOf(action);
}

export function filterActionLists(lists, preferred, query, market = '') {
 const ticker = query.trim().toUpperCase();
 const matches = Object.fromEntries(Object.entries(lists).map(([group, items]) => [
  group, items.filter(item => market ? item.market === market && item.symbol === ticker : matchListing(item,ticker))
 ]));
 const destination = ticker && !matches[preferred].length
  ? ['held','watch','sell','sold','sector','ai','sp500','space'].find(group => matches[group]?.length)
  : null;
 return {matches, group: destination ?? preferred};
}

export function savedDailyListings(batch, day) {
 return new Map(batch && day && batch.day === day ? batch.listings.map(row => [listingKey(row), row]) : []);
}

export const notableCloseMove = 3;

const reviewActions = ['review_add','review_reduce','review_exit','reentry','investigate'];
const actionableResearch = research => research?.action && research.action!=='data_gap';
const companySources = research => (research?.sources??[]).filter(source=>['issuer','filing','news'].includes(source.kind));

export function dailyListingChanges({current, previous, previousCutoff, positions, close, price, session, filings = []}) {
 const prior = !actionableResearch(current)&&reviewActions.includes(previous?.action);
 const evidence = companySources(previous);
 const seen = new Set(evidence.map(source=>source.url));
 const previousSourceDate = evidence.reduce((latest,source)=>source.date>latest?source.date:latest,'');
 const changedAction = actionableResearch(current)&&current.action!==previous?.action
  && (actionableResearch(previous)||reviewActions.includes(current.action));
 const newSource = previousCutoff&&actionableResearch(current)&&companySources(current).find(source=>
  !seen.has(source.url)&&source.date>previousSourceDate&&source.date>=previousCutoff.slice(0,10));
 const newFiling = previousCutoff&&filings.find(source=>!seen.has(source.url)&&source.available_at
  && Date.parse(source.available_at)>Date.parse(previousCutoff));
 const update = newFiling||newSource||null;

 const verifiedPlan = session&&price?.session_date===session&&dailyPricePlan(price) ? price : null;
 const official = session&&close?.session_date===session&&close.currency==='USD'&&Number.isFinite(close.value)&&close.value>0 ? close.value : null;
 const value = official??verifiedPlan?.close;
 const previousPrice = previous?.price;
 const oldClose = verifiedPlan?.previous_close??(previousPrice?.session_date<session&&dailyPricePlan(previousPrice)?previousPrice.close:null);
 const move = value&&oldClose&&previousPrice?.session_date!==session ? 100*(value/oldClose-1) : null;
 const sellLevel = move===null ? null : positions.find(row=>row.sell_at_or_above>0
  &&oldClose<row.sell_at_or_above&&value>=row.sell_at_or_above)?.sell_at_or_above;
 const buyLevel = move===null ? null : positions.find(row=>row.buy_at_or_below>0
  &&oldClose>row.buy_at_or_below&&value<=row.buy_at_or_below)?.buy_at_or_below;
 const threshold = sellLevel ? {kind:'sell',level:sellLevel} : buyLevel ? {kind:'buy',level:buyLevel} : null;
 const plan = move===null ? null : dailyPricePlan(previousPrice);
 const zone = plan&&oldClose!==null&&(
  ['review_add','reentry'].includes(previous.action)&&(oldClose<plan.addLow||oldClose>plan.addHigh)&&value>=plan.addLow&&value<=plan.addHigh ? 'entry'
   : previous.action==='review_reduce'&&(oldClose<plan.reduceLow||oldClose>plan.reduceHigh)&&value>=plan.reduceLow&&value<=plan.reduceHigh ? 'reduce' : null);

 return {prior,changedAction,update,threshold,zone,move,comparison:verifiedPlan?'session':'research',
  fresh:Boolean(changedAction||update||threshold||zone||(move!==null&&Math.abs(move)>=notableCloseMove-1e-8))};
}
