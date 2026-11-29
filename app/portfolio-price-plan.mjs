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

export function memberActionGroups(holdings, universe, reports, liveWatch = [], events = []) {
 const items = new Map();
 for (const row of holdings) {
  if (!items.has(row.symbol)) items.set(row.symbol, {symbol: row.symbol, positions: []});
  items.get(row.symbol).positions.push(row);
 }
 for (const target of universe) {
  const item = items.get(target.symbol) ?? {symbol: target.symbol, positions: []};
  items.set(target.symbol, {...item, target});
 }
 for (const symbol of liveWatch) {
  const item = items.get(symbol) ?? {symbol, positions: []};
  items.set(symbol, {...item, isWatched: true});
 }
 const sales = new Map();
 for (const event of events) {
  if (event.action === 'sell' && !sales.has(event.symbol)) sales.set(event.symbol,event);
 }
 const priority = {review_exit: 0, review_reduce: 1, review_add: 2, investigate: 3, hold: 4, reentry: 4, watch: 5, data_gap: 6};
 const all = [...items.values()].map(item => {
  const research = reports.get(item.symbol);
  const sell = item.positions.some(row => row.state === 'sell-threshold') || ['review_reduce','review_exit'].includes(research?.action);
  const add = item.positions.some(row => row.state === 'buy-threshold');
  return {...item, research, sell, add, recentSale: sales.get(item.symbol), order: sell ? -2 : add ? -1 : priority[research?.action] ?? 7};
 }).sort((a,b) => a.order - b.order || a.symbol.localeCompare(b.symbol));
 return {
  held: all.filter(item => item.positions.length),
  sell: all.filter(item => item.positions.length && item.sell),
  sold: all.filter(item => item.recentSale || !item.positions.length && item.target?.sold_on),
  watch: all.filter(item => item.isWatched || item.target?.watched || item.target?.sector)
 };
}
