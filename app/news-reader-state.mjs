import {AI_SECTORS, findInstrument} from './instrument-catalog.mjs';
import {normalizeNewsKeyword, uniqueNewsSymbol} from './news-search.mjs';

export const NEWS_GROUPS = ['mine', 'all', 'official', 'research'];
export const NEWS_MARKETS = ['TW', 'US', 'JP', 'KR'];
export const NEWS_THEMES = [...Object.keys(AI_SECTORS), 'funds'];
export const NEWS_DATE = /^20\d{2}-\d{2}-\d{2}$/;
export const NEWS_PERIODS = [7, 30, 90];
const MEMBER_SCOPES = ['held', 'watch', 'following'];

function dateValue(value) {
 if (typeof value !== 'string' || !NEWS_DATE.test(value)) return '';
 const time = Date.parse(value + 'T00:00:00Z');
 return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? value : '';
}

function boundedNumber(value, maximum, fallback) {
 if (typeof value !== 'string' || !/^\d{1,5}$/.test(value)) return fallback;
 return Math.min(Number(value), maximum);
}

export function readNewsReaderFilters(search = '') {
 const params = new URLSearchParams(search);
 const ticker = params.get('stock') || params.get('symbol') || '';
 const market = params.get('market');
 const theme = params.get('theme');
 const requestedGroup = params.get('group');
 const days = Number(params.get('days'));
 const group = NEWS_GROUPS.includes(requestedGroup) ? requestedGroup : 'all';
 const scope = params.get('scope');
 return {
  q: (params.get('q') || uniqueNewsSymbol(ticker) || '').trim().slice(0, 100),
  market: NEWS_MARKETS.includes(market) ? market : '',
  theme: NEWS_THEMES.includes(theme) ? theme : '',
  from: dateValue(params.get('from')),
  to: dateValue(params.get('to')),
  group,
  scope: group === 'mine' && MEMBER_SCOPES.includes(scope) ? scope : '',
  days: NEWS_PERIODS.includes(days) ? days : 30,
  researchPage: Math.max(1, boundedNumber(params.get('researchPage'), 20, 1)),
  offset: boundedNumber(params.get('offset'), 10000, 0),
 };
}

export function newsReaderQuery(filters) {
 const params = new URLSearchParams();
 for (const key of ['q', 'market', 'theme', 'from', 'to']) {
  if (filters[key]) params.set(key, filters[key]);
 }
 if (filters.group && filters.group !== 'all') params.set('group', filters.group);
 if (filters.group === 'mine' && MEMBER_SCOPES.includes(filters.scope)) params.set('scope', filters.scope);
 if (NEWS_PERIODS.includes(filters.days) && filters.days !== 30) params.set('days', String(filters.days));
 if (filters.researchPage > 1) params.set('researchPage', String(filters.researchPage));
 if (filters.offset > 0) params.set('offset', String(filters.offset));
 const query = params.toString();
 return query ? '?' + query : '';
}

export function newsReaderHref(locale, filters, hash = '#news-search') {
 return `/${locale}/news/${newsReaderQuery(filters)}${hash}`;
}

export function matchingResearchArticles(items, filters) {
 const exact = uniqueNewsSymbol(filters.q);
 const keywords = normalizeNewsKeyword(filters.q).toLowerCase().split(' ').filter(Boolean);
 return items.filter(item => {
  const identities = item.symbols.map(findInstrument).filter(Boolean);
  if (filters.market && !identities.some(asset => asset.market.startsWith(filters.market + '-'))) return false;
  if (filters.theme && !identities.some(asset => asset.sector === filters.theme)) return false;
  if (filters.from && item.published < filters.from || filters.to && item.published > filters.to) return false;
  if (exact) return item.symbols.includes(exact);
  const fields = [item.en.title, item.en.summary, item['zh-hant'].title, item['zh-hant'].summary];
  for (const asset of identities) fields.push(asset.symbol, asset.name, asset.aliases, ...Object.values(AI_SECTORS[asset.sector] || {}));
  const searchable = normalizeNewsKeyword(fields.join(' ')).toLowerCase();
  return keywords.every(keyword => searchable.includes(keyword));
 });
}
