import {findInstrument, publicInstruments} from './instrument-catalog.mjs';

export function normalizeNewsKeyword(input) {
 return typeof input === 'string' ? input.normalize('NFKC').replaceAll('臺', '台').replace(/\s+/gu, ' ').trim() : '';
}

const fundNames = {
 '0050': ['元大台灣50', '元大台灣 50', '元大台灣卓越50', 'Yuanta Taiwan 50'],
 '006208': ['富邦台50', '富邦台 50', '富邦台灣50', 'Fubon Taiwan 50'],
};
const aliases = new Map();
for (const asset of publicInstruments) {
 const names = [asset.name, ...asset.aliases.split(/\s+/u), ...(fundNames[asset.symbol] ?? [])];
 for (const name of names) {
  const key = normalizeNewsKeyword(name).toLowerCase();
  if (!key) continue;
  if (!aliases.has(key)) aliases.set(key, new Set());
  aliases.get(key).add(asset.symbol);
 }
}

export function uniqueNewsSymbol(input) {
 const keyword = normalizeNewsKeyword(input);
 const ticker = keyword.toUpperCase();
 if (findInstrument(ticker)) return ticker;
 const taiwan = /^(\d{4,6})\.(?:TW|TWO)$/.exec(ticker);
 if (taiwan && findInstrument(taiwan[1])?.market === 'TW-listed') return taiwan[1];
 const matching = aliases.get(keyword.toLowerCase());
 return matching?.size === 1 ? matching.values().next().value : null;
}

export function memberNewsArchiveGaps(listings, coverage, query) {
 const term=normalizeNewsKeyword(query).toUpperCase();
 const exact=uniqueNewsSymbol(term)??(listings.some(row=>row.symbol===term)?term:null);
 if(!Array.isArray(coverage))return {listings:[],exact};
 const registered=new Set(coverage);
 return {exact,listings:listings.filter(({market,symbol})=>
  (!exact||exact===symbol)&&(!registered.has(symbol)||findInstrument(symbol)?.market!==`${market}-listed`))};
}
