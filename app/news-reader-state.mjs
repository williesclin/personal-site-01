import {AI_SECTORS, findInstrument} from './instrument-catalog.mjs';
import {normalizeNewsKeyword, uniqueNewsSymbol} from './news-search.mjs';
import {MARKET_CODES} from './four-market-calendar-data.mjs';
import {isHomeResearchTopic} from './home-research-topic-labels.mjs';
import {hasTranslatedPublicPage,publicContentHref} from './public-language-coverage.mjs';
import {publicLanguages} from './public-locales.mjs';
import {readOfficialSourceLanguage} from './official-news-language.mjs';

export const NEWS_GROUPS = ['mine', 'all', 'official', 'research'];
export const NEWS_MARKETS = MARKET_CODES;
export const NEWS_THEMES = [...Object.keys(AI_SECTORS), 'funds'];
export const NEWS_DATE = /^20\d{2}-\d{2}-\d{2}$/;
export const NEWS_PERIODS = [7, 30, 90];
export const RESEARCH_FOCUS_TOPICS = ['entry','trend'];
export const ARTICLE_TOPICS = {
 entry: ['Entry watch', '進場觀察'],
 trend: ['Market trends', '市場趨勢'],
 company: ['Companies & earnings', '個股與財報'],
 etf: ['ETFs & indices', 'ETF 與指數'],
 macro: ['Macro & markets', '總經與跨市場'],
 industry: ['Industry', '產業分析'],
 guide: ['Research methods', '研究方法'],
 events: ['Event analysis', '事件解讀'],
};
const articleTopicsByCategory = {
 'stock-research':'company', 'company-revenue':'company', 'fund-research':'etf', 'fund-analysis':'etf',
 'macro-analysis':'macro', 'industry-analysis':'industry', explainer:'guide', 'event-analysis':'events',
};
const MEMBER_SCOPES = ['held', 'watch', 'following'];

function matchesArticleTopic(item, identities, topic) {
 if (!topic || articleTopicsByCategory[item.category] === topic || item.topics?.includes(topic)) return true;
 if (item.category !== 'event-analysis') return false;
 return identities.some(asset => (asset.type === 'etf' ? 'etf' : 'company') === topic);
}

export function articleResearchFocus(article) {
 return RESEARCH_FOCUS_TOPICS.find(topic=>article.topics?.includes(topic));
}

export function articleTopic(article) {
 return articleResearchFocus(article) || articleTopicsByCategory[article.category];
}

export function articleMarketCodes(article, identities = (article.symbols || []).map(findInstrument).filter(Boolean)) {
 const declared = (article.market || '').split('·').map(value => value.trim().replace(/-listed$/u, ''));
 return NEWS_MARKETS.filter(market => declared.includes(market) || identities.some(asset => asset.market === market + '-listed'));
}

export function compareArticleFocus(a,b) {
 const order = article => {
  const index=RESEARCH_FOCUS_TOPICS.indexOf(articleResearchFocus(article));
  return index<0 ? RESEARCH_FOCUS_TOPICS.length : index;
 };
 return order(a)-order(b);
}

function dateValue(value) {
 if (typeof value !== 'string' || !NEWS_DATE.test(value)) return '';
 const time = Date.parse(value + 'T00:00:00Z');
 return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? value : '';
}

function boundedNumber(value, maximum, fallback) {
 if (typeof value !== 'string' || !/^\d{1,5}$/.test(value)) return fallback;
 return Math.min(Number(value), maximum);
}

export function readNewsReaderFilters(search = '', {articleIndex = false} = {}) {
 const params = new URLSearchParams(search);
 const ticker = params.get('stock') || params.get('symbol') || '';
 const market = params.get('market');
 const theme = params.get('theme');
 const requestedGroup = params.get('group');
 const days = Number(params.get('days'));
 const group = articleIndex ? 'research' : NEWS_GROUPS.includes(requestedGroup) ? requestedGroup : 'all';
 const scope = params.get('scope');
 const topic = params.get('topic');
 const newsTopic = params.get('newsTopic');
 return {
  q: (params.get('q') || uniqueNewsSymbol(ticker) || '').trim().slice(0, 100),
  market: NEWS_MARKETS.includes(market) ? market : '',
  theme: NEWS_THEMES.includes(theme) ? theme : '',
  from: dateValue(params.get('from')),
  to: dateValue(params.get('to')),
  group,
  topic: group === 'research' && Object.hasOwn(ARTICLE_TOPICS, topic ?? '') ? topic : '',
  newsTopic: group !== 'mine' && isHomeResearchTopic(newsTopic) ? newsTopic : '',
  sourceLanguage: (group === 'all' || group === 'official') ? readOfficialSourceLanguage(params.get('sourceLanguage')) : '',
  scope: group === 'mine' && MEMBER_SCOPES.includes(scope) ? scope : '',
  days: NEWS_PERIODS.includes(days) ? days : 30,
  researchPage: Math.max(1, boundedNumber(params.get('researchPage'), articleIndex ? 10000 : 20, 1)),
  offset: boundedNumber(params.get('offset'), 10000, 0),
 };
}

export function newsReaderQuery(filters) {
 const params = new URLSearchParams();
 for (const key of ['q', 'market', 'theme', 'from', 'to']) {
  if (filters[key]) params.set(key, filters[key]);
 }
 if (filters.group && filters.group !== 'all') params.set('group', filters.group);
 if (filters.group === 'research' && Object.hasOwn(ARTICLE_TOPICS, filters.topic ?? '')) params.set('topic', filters.topic);
 if (filters.group !== 'mine' && isHomeResearchTopic(filters.newsTopic)) params.set('newsTopic', filters.newsTopic);
 const sourceLanguage = readOfficialSourceLanguage(filters.sourceLanguage);
 if (sourceLanguage && (filters.group === 'all' || filters.group === 'official')) params.set('sourceLanguage', sourceLanguage);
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

function articleDirectoryParams(filters) {
 const params = new URLSearchParams(newsReaderQuery({...filters, group:'research', offset:0, days:30}));
 params.delete('group');
 return params;
}

export function articleDirectoryHref(locale, filters = readNewsReaderFilters(), hash = '') {
 const params = articleDirectoryParams(filters);
 const search = params.toString();
 return `/${locale}/news/articles/${search ? '?' + search : ''}${hash}`;
}

export function articleReaderContext(filters, {overview = false} = {}) {
 const params = overview
  ? new URLSearchParams(newsReaderQuery({...filters,group:'all',offset:0,researchPage:1}))
  : articleDirectoryParams(filters);
 if (!overview && !params.size) return '';
 params.set('reader',overview?'overview':'1');
 return '?' + params;
}

export function articleAssetContext(symbol,days) {
 const params=new URLSearchParams({reader:'asset',symbol});
 if (NEWS_PERIODS.includes(days)&&days!==30) params.set('days',String(days));
 return '?'+params;
}

export function articleReaderReturn(locale, search, symbols=[]) {
 const params = new URLSearchParams(search);
 const source = params.get('reader');
 const preferred = params.get('readerLocale');
 const destinationLocale = locale==='en'&&hasTranslatedPublicPage(preferred,'news')?preferred:locale;
 if (source === 'overview') {
  const filters = {...readNewsReaderFilters(search),group:'all',offset:0,researchPage:1};
  return {kind:'overview',href:newsReaderHref(destinationLocale,filters,'#stock-articles')};
 }
 if (source === '1') {
  const filters = readNewsReaderFilters(search,{articleIndex:true});
  return {kind:'directory',href:articleDirectoryHref(destinationLocale,filters,'#stock-articles')};
 }
 if (source==='asset') {
  const symbol=params.get('symbol');
  if (!symbols.includes(symbol)) return null;
  const {days}=readNewsReaderFilters(search);
  return {kind:'asset',href:publicContentHref(destinationLocale,`/assets/${symbol}/${days===30?'':'?days='+days}#asset-updates`)};
 }
 return null;
}

export function latestEditorialEdition(items) {
 const posts = items.filter(item => item.status === 'published' && !['stock-research', 'fund-research'].includes(item.category));
 const day = posts.reduce((latest,item) => item.published > latest ? item.published : latest, '');
 return {day, articles:posts.filter(item => item.published === day).sort(compareArticleFocus)};
}

export function articleSearchCopy(article) {
 return publicLanguages.flatMap(locale=>{
  const copy=article[locale];
  return copy?[copy.title,copy.summary]:[];
 });
}

export function matchingResearchArticles(items, filters) {
 const exact = uniqueNewsSymbol(filters.q);
 const query = normalizeNewsKeyword(filters.q).toLowerCase();
 const exactTicker = exact && (query.toUpperCase() === exact || /^\d{4,6}\.(tw|two)$/.test(query));
 const asianTicker = /^([\da-z]+)\.(t|ks|kq)$/.exec(query);
 const tickerMarket = asianTicker ? (asianTicker[2] === 't' ? 'JP' : 'KR') : '';
 if (tickerMarket && filters.market && filters.market !== tickerMarket) return [];
 const market = filters.market || tickerMarket;
 const keywords = (asianTicker ? asianTicker[1] : query).split(' ').filter(Boolean);
 return items.filter(item => {
  const symbols = item.symbols || [];
  const identities = symbols.map(findInstrument).filter(Boolean);
  if (market && !articleMarketCodes(item, identities).includes(market)) return false;
  if (!matchesArticleTopic(item,identities,filters.topic)) return false;
  if (filters.theme && !identities.some(asset => asset.sector === filters.theme)) return false;
  if ((filters.from && item.published < filters.from) || (filters.to && item.published > filters.to)) return false;
  const subjects = [item.subjects, item.aliases].flat().filter(value => typeof value === 'string');
  const fields = [...articleSearchCopy(item), ...symbols, ...subjects];
  if (exact) {
   const subjectTokens = normalizeNewsKeyword(subjects.join(' ')).toUpperCase().split(/[^A-Z0-9]+/u);
   if (symbols.includes(exact) || subjectTokens.includes(exact)) return true;
   if (exactTicker) return false;
  }
  for (const asset of identities) fields.push(asset.symbol, asset.name, asset.aliases, ...Object.values(AI_SECTORS[asset.sector] || {}));
  const searchable = normalizeNewsKeyword(fields.join(' ')).toLowerCase();
  return keywords.every(keyword => searchable.includes(keyword));
 });
}
