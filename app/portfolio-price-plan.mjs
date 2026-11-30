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

export function aiCandidateObservation({close, savedPrice, approved, expectedSession, history, chatGpt}) {
 const verified = expectedSession && close?.session_date === expectedSession && close.currency === 'USD'
  && Number.isFinite(close.value) && close.value > 0;
 const savedDate = savedPrice?.session_date;
 const saved = /^\d{4}-\d{2}-\d{2}$/.test(savedDate ?? '') && (!expectedSession || savedDate <= expectedSession)
  && Number.isFinite(savedPrice.close) && savedPrice.close > 0;
 const historical = history?.reference;
 const useHistory = expectedSession && /^\d{4}-\d{2}-\d{2}$/.test(historical?.date ?? '')
  && historical.date<=expectedSession && (!saved || historical.date>=savedDate)
  && Number.isFinite(historical.value) && historical.value>0;
 const pause = ['review_reduce','review_exit','investigate'].includes(approved?.action);
 const official = directionalObservationLevel('entry', [], approved?.price, expectedSession);
 const backfill = directionalObservationLevel('entry', [], history?.price, expectedSession);
 const checked = directionalObservationLevel('entry', [], chatGpt?.price, expectedSession);
 const reference = verified ? {value:close.value, date:close.session_date, verified:true}
  : useHistory && historical.date===expectedSession ? {...historical, verified:false, historical:true}
   : checked?.source==='research' ? {value:chatGpt.price.close, date:expectedSession, verified:false, chatGpt:true}
    : useHistory ? {...historical, verified:false, historical:true}
     : saved ? {value:savedPrice.close, date:savedDate, verified:false} : null;
 const entry = pause ? null : [official,backfill,checked].find(level=>level?.source==='research')??null;
 const condition = pause ? approved?.condition : approved?.entry_condition || (approved?.action==='review_add' ? approved.condition : null);
 return {reference, entry, pause, condition:condition?.trim() || null, entryFromHistory:entry!==null&&entry===backfill,
  entryFromChatGpt:entry!==null&&entry===checked,
  checkedSources:checked?.source==='research'?chatGpt.sources:[],
  observations:history?.observation_count??0, storedSessions:history?.stored_sessions??0};
}
