// Scenario levels share one versioned rule across the daily cards. The five sessions use USD regular-session prices.
export function dailyPricePlan(price) {
 if (!price || price.observation_count !== 5) return null;
 const {close, previous_close: previous, range_low: low, range_high: high} = price;
 if (![close, previous, low, high].every(value => Number.isFinite(value) && value > 0)
  || high <= low || close < low || close > high || previous < low || previous > high) return null;
 const quarter = (high - low) / 4;
 return {
  addLow: low, addHigh: low + quarter,
  reduceLow: high - quarter, reduceHigh: high, exitLevel: low,
  sessionChange: 100 * (close / previous - 1)
 };
}

export function savedPortfolioPriceRange(prices, through, verifiedClose) {
 const day = /^\d{4}-\d{2}-\d{2}$/;
 if (!day.test(through ?? '')) return undefined;
 return prices.filter(price=>day.test(price?.session_date ?? '') && price.session_date<=through && dailyPricePlan(price)
  && (verifiedClose?.session_date!==price.session_date || Math.abs(price.close-verifiedClose.value)<.0001))
  .sort((a,b)=>b.session_date.localeCompare(a.session_date))[0];
}

export const watchMarket = symbol => /^\d{4,6}[A-Z]?$/.test(symbol) ? 'TW' : 'US';

export function memberActionGroups(holdings, universe, reports, liveWatch = [], events = []) {
 const items = new Map();
 const get = (market, symbol) => {
  const key = `${market}:${symbol}`;
  if (!items.has(key)) items.set(key, {market, symbol, positions: []});
  return items.get(key);
 };
 for (const row of holdings) get(row.market ?? 'US', row.symbol).positions.push(row);
 for (const target of universe) get(target.watched ? watchMarket(target.symbol) : 'US', target.symbol).target = target;
 for (const symbol of liveWatch) get(watchMarket(symbol), symbol).isWatched = true;
 for (const event of events) {
  if (event.action !== 'sell') continue;
  const item = get('US', event.symbol);
  if (!item.recentSale) item.recentSale = event;
 }
 const all = [...items.values()].map(item => {
  const research = item.market === 'US' ? reports.get(item.symbol) : undefined;
  const sell = item.positions.some(row => row.state === 'sell-threshold') || ['review_reduce','review_exit'].includes(research?.action);
  return {...item, research, sell};
 });
 return {
  held: all.filter(item => item.positions.length),
  sell: all.filter(item => item.positions.length && item.sell),
  sold: all.filter(item => !item.positions.length && (item.recentSale || item.target?.sold_on)),
  watch: all.filter(item => item.isWatched || item.target?.watched),
  sector: all.filter(item => item.target?.sector)
 };
}

// An observation level comes from the member's saved rule or a corroborated plan for the selected session.
export function directionalObservationLevel(action, positions, price, expectedSession) {
 const kind = {add:'buy',entry:'buy',reentry:'buy',reduce:'sell',exit:'exit'}[action];
 if (!kind) return null;
 const field = kind==='buy' ? 'buy_at_or_below' : 'sell_at_or_above';
 const thresholds = kind==='exit' ? [] : positions.map(row=>Number(row[field])).filter(value=>Number.isFinite(value)&&value>0);
 const unique = [...new Set(thresholds)];
 if (unique.length>1 || unique.length && thresholds.length!==positions.length) return {kind,source:'accounts'};
 if (unique.length===1) return {kind,source:'personal',value:unique[0]};

 const plan = expectedSession && price?.session_date===expectedSession ? dailyPricePlan(price) : null;
 if (!plan) return {kind,source:'missing'};
 if (kind==='exit') return {kind,source:'research',value:plan.exitLevel,session:price.session_date};
 const [low,high] = kind==='buy' ? [plan.addLow,plan.addHigh] : [plan.reduceLow,plan.reduceHigh];
 return {kind,source:'research',low,high,session:price.session_date};
}

export function aiCandidateObservation({close, savedPrice, savedRange, approved, expectedSession, history, chatGpt}) {
 const usable = (date,value) => /^\d{4}-\d{2}-\d{2}$/.test(date ?? '')
  && (!expectedSession || date<=expectedSession) && Number.isFinite(value) && value>0;
 const historical = history?.reference;
 const latestChecked = chatGpt?.price;
 const verified = close?.session_date===expectedSession && close?.currency==='USD'
  && usable(close.session_date,close.value);
 const reference = [
  verified && {value:close.value,date:close.session_date,verified:true},
  usable(historical?.date,historical?.value) && {...historical,verified:false,historical:true},
  dailyPricePlan(latestChecked) && usable(latestChecked.session_date,latestChecked.close)
   && {value:latestChecked.close,date:latestChecked.session_date,verified:false,chatGpt:true},
  usable(savedPrice?.session_date,savedPrice?.close) && {value:savedPrice.close,date:savedPrice.session_date,verified:false}
 ].filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date))[0]??null;
 const displayRange = savedPortfolioPriceRange(
  [approved?.price,history?.price,latestChecked,savedRange,savedPrice],expectedSession,verified?close:null);
 const pause = ['review_reduce','review_exit','investigate'].includes(approved?.action);
 const official = directionalObservationLevel('entry', [], approved?.price, expectedSession);
 const backfill = directionalObservationLevel('entry', [], history?.price, expectedSession);
 const checked = directionalObservationLevel('entry', [], latestChecked, expectedSession);
 const entry = pause ? null : [official,backfill,checked].find(level=>level?.source==='research')??null;
 const previous = expectedSession && !pause && !entry
  ? [[latestChecked,'chatgpt'],[savedRange,'research'],[history?.price,'history']]
    .filter(([price])=>price?.session_date<expectedSession && dailyPricePlan(price))
    .sort(([a],[b])=>b.session_date.localeCompare(a.session_date))[0] : null;
 const priorEntry = previous ? directionalObservationLevel('entry', [], previous[0], previous[0].session_date) : null;
 const condition = pause ? approved?.condition : approved?.entry_condition || (approved?.action==='review_add' ? approved.condition : null);
 return {reference, referenceOutdated:Boolean(reference && expectedSession && reference.date<expectedSession), displayRange, entry, priorEntry, pause, condition:condition?.trim() || null, entryFromHistory:entry!==null&&entry===backfill,
  entryFromChatGpt:entry!==null&&entry===checked,
  checkedSources:reference?.chatGpt||entry!==null&&entry===checked||previous?.[1]==='chatgpt'?chatGpt.sources:[],
  observations:history?.observation_count??0, storedSessions:history?.stored_sessions??0};
}
