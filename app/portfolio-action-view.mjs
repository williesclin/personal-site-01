import {portfolioQuoteStart, reviewPortfolio, reviewPosition} from './portfolio.mjs';
import {dailyPricePlan} from './portfolio-price-plan.mjs';

export const actionCopy = {
 exit: ['Review exit', '優先檢視賣出'], reduce: ['Review reducing', '檢視減碼'], add: ['Review adding', '檢視加碼'],
 hold: ['Hold and monitor', '持有觀察'], entry: ['Review entry conditions', '檢視買入條件'],
 reentry: ['Review re-entry', '檢視再買回'], evidence: ['Review news or filings', '檢視新聞／申報'],
 watch: ['Keep on watch', '持續觀察'], pending: ['Awaiting evidence', '等待資料']
};

export function listingKey({market, symbol}) { return `${market}:${symbol}`; }

export function actionHref(locale, {market, symbol}, destination = 'daily-action') {
 return `/${locale}/?${new URLSearchParams({actionMarket: market, actionSymbol: symbol})}#${destination}`;
}

function actionCode({held, group, research, threshold, filing, web}) {
 if (group === 'sold' && !held) {
  if (['reentry','review_add'].includes(research?.action) || web?.stance === 'supportive') return 'reentry';
  if (filing || research?.action === 'investigate' || web?.stance === 'adverse') return 'evidence';
  return research && research.action !== 'data_gap' || web?.stance === 'mixed' ? 'watch' : 'pending';
 }
 if (held) {
  if (research?.action === 'review_exit') return 'exit';
  if (threshold === 'sell-threshold' || research?.action === 'review_reduce') return 'reduce';
  if (threshold === 'buy-threshold' || research?.action === 'review_add') return 'add';
  if (filing || research?.action === 'investigate' || web?.stance === 'adverse') return 'evidence';
  if (research?.action === 'hold' || threshold === 'within-range') return 'hold';
 } else {
  if (research?.action === 'review_add' || web?.stance === 'supportive') return 'entry';
  if (filing || research?.action === 'investigate' || web?.stance === 'adverse') return 'evidence';
  if (research && research.action !== 'data_gap' || web && web.stance !== 'insufficient') return 'watch';
 }
 return 'pending';
}

export function listingAction(row, {group = 'held', held = true, research, filing, web} = {}) {
 return actionCode({held, group, research, threshold: row?.state, filing, web});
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

export function capturedPriceRow(row, evidence) {
 const close = evidence?.close;
 if (!close || (row.market ?? 'US') !== 'US' || !Number.isFinite(close.value) || close.value <= 0) return row;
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
  group, items.filter(item => market ? item.market === market && item.symbol === ticker : item.symbol.includes(ticker))
 ]));
 const destination = ticker && !matches[preferred].length
  ? ['held','watch','sell','sold','sector','ai'].find(group => matches[group]?.length)
  : null;
 return {matches, group: destination ?? preferred};
}

export function savedDailyListings(batch, day) {
 return new Map(batch && day && batch.day === day ? batch.listings.map(row => [listingKey(row), row]) : []);
}
