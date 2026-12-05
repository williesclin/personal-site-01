import {findInstrument} from './instrument-catalog.mjs';
import {memberPublicHref,memberSecurityNewsLink} from './workspace-locale.mjs';

export const portfolioMarkets = {US: 'USD', TW: 'TWD'};
export const portfolioFields = ['account', 'market', 'symbol', 'quantity', 'unit_cost', 'reference_price', 'price_date', 'buy_at_or_below', 'sell_at_or_above'];
export const portfolioLimit = 200;
export const portfolioRequiredFields = portfolioFields.slice(0, 4);
const numericFields = portfolioFields.filter(field => !['account', 'market', 'symbol', 'price_date'].includes(field));
const aliases = Object.fromEntries(['券商別名', '市場', '股票代號', '股數', '每股成本', '參考價', '價格日期', '加碼門檻', '減碼門檻'].map((key, index) => [key, portfolioFields[index]]));
const dayMs = 86_400_000;

export function portfolioDate(now = new Date()) {
 return new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit'}).format(now);
}

export function nextPortfolioDayDelay(now = new Date(), day = portfolioDate(now)) {
 return Date.parse(`${day}T00:00:00+08:00`) + dayMs - now.getTime();
}

export function portfolioKey({account, market, symbol}) {
 return JSON.stringify([account, market, symbol]);
}

export function validPortfolioDate(date, today = portfolioDate()) {
 return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
  && new Date(date).toISOString().slice(0, 10) === date && date >= '2000-01-01' && date <= today;
}

export function validatePositionKey(input) {
 const account = typeof input?.account === 'string' ? input.account.trim() : '';
 const market = typeof input?.market === 'string' ? input.market.trim().toUpperCase() : '';
 let symbol = typeof input?.symbol === 'string' ? input.symbol.trim().toUpperCase() : '';
 if (market === 'TW') symbol = symbol.replace(/\.(TW|TWO)$/, '');
 if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,39}$/u.test(account)) throw Error('account');
 if (!Object.hasOwn(portfolioMarkets, market)) throw Error('market');
 if (!/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol)) throw Error('symbol');
 return {account, market, symbol};
}

export function validatePosition(input, today = portfolioDate()) {
 const key = validatePositionKey(input);
 const position = {...key, currency: portfolioMarkets[key.market]};
 for (const field of numericFields) {
  const value = input[field];
  if (value != null && typeof value !== 'number' && typeof value !== 'string') throw Error(field);
  const raw = String(value ?? '').trim();
  if (!raw && !portfolioRequiredFields.includes(field)) {
   position[field] = null;
   continue;
  }
  if (!/^\d{1,9}(?:\.\d{1,6})?$/.test(raw) || (field !== 'unit_cost' && Number(raw) <= 0)) throw Error(field);
  position[field] = raw;
 }
 if (input.price_date != null && typeof input.price_date !== 'string') throw Error('price_date');
 const date = (input.price_date ?? '').trim();
 if (date && !validPortfolioDate(date, today)) throw Error('price_date');
 if (Boolean(position.reference_price) !== Boolean(date)) throw Error('price_date');
 if (position.buy_at_or_below && position.sell_at_or_above && Number(position.buy_at_or_below) >= Number(position.sell_at_or_above)) throw Error('threshold_order');
 position.price_date = date || null;
 return position;
}

// A position file is a snapshot by account and symbol. Empty optional columns clear those values.
export function parsePositionCsv(raw, current = [], today = portfolioDate()) {
 const lines = [];
 const row = /(?:^|\r\n|\n|\r)((?:"(?:[^"]|"")*"|[^",\r\n]*)(?:,(?:"(?:[^"]|"")*"|[^",\r\n]*))*)(?=\r\n|\n|\r|$)/gy;
 const source = raw.replace(/^\uFEFF/, '').trimEnd();
 let offset = 0;
 while (offset < source.length) {
  const match = row.exec(source);
  if (!match || row.lastIndex === offset) throw Error('csv');
  offset = row.lastIndex;
  if (match[1].trim()) lines.push((',' + match[1]).match(/,("(?:[^"]|"")*"|[^",]*)/g).map(cell => cell.replace(/^,/, '').replace(/^"(.*)"$/s, '$1').replaceAll('""', '"').trim()));
 }
 const header = lines.shift()?.map(value => aliases[value] ?? value.toLowerCase());
 if (!header || new Set(header).size !== header.length || portfolioRequiredFields.some(field => !header.includes(field)) || !lines.length || lines.length > portfolioLimit) throw Error('headers');
 const existing = new Map(current.map(position => [portfolioKey(position), position]));
 const seen = new Set();
 return lines.map((cells, index) => {
  try {
   if (cells.length !== header.length) throw Error('csv');
   const fields = Object.fromEntries(header.map((field, column) => [field, cells[column]]).filter(([field]) => portfolioFields.includes(field)));
   const key = portfolioKey(validatePositionKey(fields));
   if (seen.has(key)) throw Error('duplicate');
   seen.add(key);
   const previous = existing.get(key);
   return validatePosition({...previous, ...fields}, today);
  } catch (error) {
   throw Error(`row:${index + 1}:${error.message}`);
  }
 });
}

// Quick entry only updates explicitly entered fields. Prices and rules are retained on existing positions.
export function parsePositionPaste(raw, account, market, current = [], today = portfolioDate()) {
 const lines = raw.split(/\r\n|\n|\r/).map((text, index) => ({text: text.trim(), line: index + 1})).filter(row => row.text);
 if (!lines.length || lines.length > portfolioLimit) throw Error('headers');
 const existing = new Map(current.map(position => [portfolioKey(position), position]));
 const seen = new Set();
 return lines.map(({text, line}) => {
  try {
   const cells = text.split(/\s*[,，;；]\s*|\s+/);
   const [symbol, quantity, unit_cost] = cells;
   if (cells.length < 2 || cells.length > 3 || !quantity) throw Error('paste');
   const key = validatePositionKey({account, market, symbol});
   const id = portfolioKey(key);
   if (seen.has(id)) throw Error('duplicate');
   seen.add(id);
   return validatePosition({...existing.get(id), ...key, quantity: quantity.replace(/^\+/, ''), ...(unit_cost ? {unit_cost} : {})}, today);
  } catch (error) {
   throw Error(`row:${line}:${error.message}`);
  }
 });
}

export function positionInstrument(position) {
 const instrument = findInstrument(position.symbol);
 return instrument?.market === `${position.market}-listed` ? instrument : undefined;
}

// A single US reference applies to every broker row for that ticker.
export function parsePortfolioReferencePaste(raw, date, positions, today = portfolioDate()) {
 if (!validPortfolioDate(date, today)) throw Error('price_date');
 const lines = raw.trim().split(/\r?\n/).filter(line => line.trim());
 if (!lines.length || lines.length > portfolioLimit) throw Error('format');
 const seen = new Set();
 return lines.flatMap((line, index) => {
  const [symbol, price, extra] = line.trim().toUpperCase().split(/\s*,\s*|\s+/);
  const matches = positions.filter(position => position.market === 'US' && position.symbol === symbol);
  if (extra !== undefined || !price || !matches.length || seen.has(symbol)
   || matches.some(position => position.price_date && position.price_date > date)) throw Error(`row:${index + 1}`);
  seen.add(symbol);
  try {
   return matches.map(position => ({
    ...validatePosition({...position, reference_price: price, price_date: date}, today),
    expected_revision: position.revision ?? null
   }));
  } catch { throw Error(`row:${index + 1}`); }
 });
}

export function positionStudyHref(locale, positions) {
 const symbols = [...new Set(positions.filter(positionInstrument).map(position => position.symbol))].slice(0, 6);
 return memberPublicHref(locale,`/study/${symbols.length ? '?' + new URLSearchParams({symbols: symbols.join(',')}) : ''}`);
}

export function positionResearchLinks(locale, position) {
 const instrument = positionInstrument(position);
 if (!instrument) return null;
 return {
  profile: memberPublicHref(locale,`/assets/${position.symbol}/`),
  study: positionStudyHref(locale, [position]),
  news: instrument.type === 'stock' ? memberSecurityNewsLink(locale,position.market,position.symbol).href
   : ['0050','006208'].includes(instrument.symbol) ? memberPublicHref(locale,`/assets/${position.symbol}/#asset-updates`) : null
 };
}

export function portfolioQuoteStart(today) {
 return new Date(Date.parse(today) - 4 * dayMs).toISOString().slice(0, 10);
}

export function attachPortfolioQuotes(positions, quotes, today) {
 const latest = new Map(), start = portfolioQuoteStart(today);
 for (const quote of quotes) {
  const key = `${quote.symbol}:${quote.currency}`;
  if (!latest.has(key) && quote.price_type === 'close' && quote.quality_status === 'verified' && quote.rights_status === 'approved' && Number.isFinite(Number(quote.value)) && Number(quote.value) > 0 && quote.session_date >= start && quote.session_date <= today) {
   latest.set(key, {price: Number(quote.value), date: quote.session_date, source: quote.source_key});
  }
 }
 return positions.map(position => {
  const quote = positionInstrument(position) && latest.get(`${position.symbol}:${position.currency}`);
  return quote && (!position.price_date || quote.date >= position.price_date) ? {...position, market_reference: quote} : position;
 });
}

export function reviewPosition(position, today = portfolioDate()) {
 const {quantity, unit_cost, reference_price, price_date, buy_at_or_below, sell_at_or_above} = position;
 const price = position.market_reference?.price ?? (reference_price == null ? null : Number(reference_price));
 const date = position.market_reference?.date ?? price_date;
 const stale = price !== null && date < portfolioQuoteStart(today);
 const cost = unit_cost == null ? null : Number(quantity) * Number(unit_cost);
 const value = price === null ? null : Number(quantity) * price;
 const result = {cost, value, change: value === null || cost === null ? null : value - cost, price, date, priceSource: position.market_reference?.source ?? null, stale, state: 'within-range'};
 if (price === null) result.state = 'missing-price';
 else if (stale) result.state = 'stale-price';
 else if (sell_at_or_above != null && price >= Number(sell_at_or_above)) result.state = 'sell-threshold';
 else if (buy_at_or_below != null && price <= Number(buy_at_or_below)) result.state = 'buy-threshold';
 else if (buy_at_or_below == null && sell_at_or_above == null) result.state = 'no-rule';
 return result;
}

export function reviewPortfolio(positions, today = portfolioDate()) {
 const order = ['sell-threshold', 'buy-threshold', 'stale-price', 'missing-price', 'no-rule', 'within-range'];
 return positions.map(position => ({position, ...reviewPosition(position, today)})).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
}

export function summarizePortfolioReview(rows) {
 const triggered = rows.filter(row => row.state === 'buy-threshold' || row.state === 'sell-threshold').length;
 return {
  checked: triggered + rows.filter(row => row.state === 'within-range').length,
  triggered,
  needsPrice: rows.filter(row => row.state === 'missing-price' || row.state === 'stale-price').length,
  needsRule: rows.filter(({position}) => position.buy_at_or_below == null && position.sell_at_or_above == null).length
 };
}
