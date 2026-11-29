const normalized = text => text.normalize('NFKC').trim();
const nonSymbols = new Set(['ACCOUNT', 'AVERAGE', 'COST', 'CURRENCY', 'DESCRIPTION', 'EQUITY', 'HOLDING', 'HOLDINGS', 'MARKET', 'NAME', 'PRICE', 'QTY', 'QUANTITY', 'SHARE', 'SHARES', 'STOCK', 'SYMBOL', 'TICKER', 'TOTAL', 'USD', 'TWD', 'VALUE', 'VOLUME']);
const typical = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const middle = word => (word.bbox.y0 + word.bbox.y1) / 2;
const sameLine = (a, b, height) => Math.abs(middle(a) - middle(b)) <= height * .65;

function columns(words, alignment, tolerance) {
 const groups = [];
 for (const word of [...words].sort((a, b) => alignment(a) - alignment(b))) {
  const x = alignment(word);
  const last = groups.at(-1);
  if (last && x - last.x <= tolerance) last.words.push(word);
  else groups.push({x, words: [word]});
 }
 return groups;
}

function quantityText(text) {
 const value = normalized(text).replace(/^\+\s*/, '');
 return /^(?:\d{1,9}|\d{1,3}(?:,\d{3}){1,2})(?:\.\d{1,6})?$/.test(value) && Number(value.replaceAll(',', '')) > 0 ? value.replaceAll(',', '') : '';
}

function symbolText(text, market) {
 const raw = normalized(text);
 const symbol = raw.toUpperCase();
 if (market === 'TW') return /^\d{4,6}[A-Z]?(?:\.(TW|TWO))?$/.test(symbol) ? symbol.replace(/\.(TW|TWO)$/, '') : '';
 return /^[A-Z][A-Z0-9.-]{0,9}$/.test(symbol) && !nonSymbols.has(symbol) ? symbol : '';
}

// Prefer a populated left-hand symbol column and the first aligned numerical column to its right.
export function findPhotoColumns(words, market) {
 const height = typical(words.map(({bbox}) => bbox.y1 - bbox.y0).filter(n => n >= 7)) || 12;
 const symbols = words.filter(word => symbolText(word.text, market));
 const amounts = words.filter(word => quantityText(word.text));
 const tickerColumns = columns(symbols, word => word.bbox.x0, height * .55);
 const amountColumns = [
  ...columns(amounts, word => word.bbox.x1, height * .7),
  ...columns(amounts, word => word.bbox.x0, height * .55)
 ];
 const pairs = tickerColumns.flatMap(ticker => {
  const right = Math.max(...ticker.words.map(word => word.bbox.x1));
  return amountColumns.map(quantity => {
   const aligned = quantity.words.filter(n => n.bbox.x0 > right + height * .5 && ticker.words.some(s => sameLine(n, s, height)));
   return {ticker, quantity: aligned, score: aligned.length, x: typical(aligned.map(word => word.bbox.x0))};
  }).filter(pair => pair.score > 0);
 });
 const best = Math.max(0, ...pairs.map(pair => pair.score));
 const choice = pairs.filter(pair => pair.score >= (best < 4 ? best : Math.ceil(best * .75)))
  .sort((a, b) => a.ticker.x - b.ticker.x || a.x - b.x || b.score - a.score)[0];
 if (!choice) return null;
 const first = Math.min(...choice.quantity.map(middle)) - height * 2.2;
 const last = Math.max(...choice.quantity.map(middle)) + height * 2.2;
 const shareEdge = typical(choice.quantity.map(word => word.bbox.x1));
 const shareStart = typical(choice.quantity.map(word => word.bbox.x0));
 const inQuantityColumn = amounts.filter(word => (Math.abs(word.bbox.x1 - shareEdge) <= height * .8 || Math.abs(word.bbox.x0 - shareStart) <= height * .65)
  && word.bbox.x0 > choice.ticker.x + height && middle(word) >= first && middle(word) <= last);
 const rows = choice.ticker.words.filter(word => middle(word) >= first && middle(word) <= last)
  .map(ticker => ({ticker, quantity: inQuantityColumn.find(word => sameLine(ticker, word, height))}));
 for (const quantity of inQuantityColumn) {
  if (rows.some(row => row.quantity && sameLine(quantity, row.quantity, height))) continue;
  const ticker = words.find(word => Math.abs(word.bbox.x0 - choice.ticker.x) <= height * .55 && sameLine(word, quantity, height));
  rows.push({ticker, quantity});
 }
 return {height, tickerX: choice.ticker.x, rows: rows.sort((a, b) => middle(a.quantity ?? a.ticker) - middle(b.quantity ?? b.ticker)).slice(0, 200)};
}

export function photoImportRow(ticker, quantity, market) {
 const code = symbolText(ticker?.text ?? '', market);
 const shares = quantityText(quantity?.text ?? '');
 const needsReview = !code || !shares || ticker.confidence < 78 || quantity.confidence < 72 || /[a-z]/.test(ticker.text);
 return {symbol: code, quantity: shares, needsReview, include: !needsReview};
}

const similarSymbol = symbol => symbol.replaceAll('VV', 'W').replace(/[1IL]/g, 'I').replace(/0/g, 'O');

export function suggestPhotoTickers(rows, existingSymbols) {
 const known = new Set(existingSymbols);
 return rows.map(row => {
  if (!row.symbol || known.has(row.symbol)) return row;
  const candidates = [...known].filter(symbol => similarSymbol(symbol) === similarSymbol(row.symbol));
  if (candidates.length !== 1) return row;
  return {...row, symbol: candidates[0], recognizedSymbol: row.symbol, needsReview: true, include: false};
 });
}
