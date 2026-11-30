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
