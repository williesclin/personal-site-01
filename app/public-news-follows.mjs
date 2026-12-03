import {publicInstruments} from './instrument-catalog.mjs';

const issuerKey = symbol => symbol === '2330' ? 'TSM' : symbol;
export const NEWS_FOLLOW_SYMBOLS = Object.freeze([...new Set(publicInstruments.map(({symbol}) => issuerKey(symbol)))].sort());

export function normalizeNewsFollowSymbol(value) {
 if (typeof value !== 'string') return null;
 const symbol = issuerKey(value.trim().toUpperCase());
 return NEWS_FOLLOW_SYMBOLS.includes(symbol) ? symbol : null;
}
