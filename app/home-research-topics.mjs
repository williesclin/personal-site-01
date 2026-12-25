import {findPublicInstrument} from './instrument-catalog.mjs';
import {NEWS_MARKETS, articleMarketCodes, compareArticleFocus} from './news-reader-state.mjs';
import {normalizeNewsKeyword, uniqueNewsSymbol} from './news-search.mjs';
import {HOME_RESEARCH_TOPICS, isHomeResearchTopic} from './home-research-topic-labels.mjs';

export {HOME_RESEARCH_TOPICS, isHomeResearchTopic};

const financialCategories = new Set(['stock-research', 'company-revenue']);
const fundCategories = new Set(['fund-research', 'fund-analysis']);
const semiconductorSectors = new Set(['chips', 'equipment', 'semiconductors']);
const listingSuffixes = {T:'JP', KS:'KR', KQ:'KR', TW:'TW', TWO:'TW'};
const tickerPattern = /^(?:[A-Z][A-Z\d]{0,8}(?:[.-][A-Z\d]{1,3})?|\d{4,6}|\d{3,5}[A-Z])$/;
const asianSubjectPattern = {JP:/^\d{3}[A-Z\d]$/, KR:/^\d{6}$/, TW:/^\d{4,6}[A-Z]?$/};

function parseTicker(value) {
 const raw = normalizeNewsKeyword(value).toUpperCase();
 const qualified = /^(.+)\.(T|KS|KQ|TW|TWO)$/.exec(raw);
 if (qualified && tickerPattern.test(qualified[1])) return {symbol:qualified[1], market:listingSuffixes[qualified[2]]};
 const symbol = uniqueNewsSymbol(raw) || raw;
 return tickerPattern.test(symbol) ? {symbol, market:''} : null;
}

function instrumentListing(value, defaultMarket) {
 const ticker = parseTicker(value);
 if (!ticker) return null;
 const asset = findPublicInstrument(ticker.symbol);
 const actualMarket = asset?.market?.replace(/-listed$/u, '');
 if (actualMarket && ticker.market && actualMarket !== ticker.market) return null;
 return {
  symbol:ticker.symbol,
  market:actualMarket || ticker.market || defaultMarket,
  name:asset?.name || ticker.symbol,
  nameZh:asset?.nameZh,
  profile:Boolean(asset),
 };
}

export function homeResearchArticleInstruments(article) {
 const markets = articleMarketCodes(article);
 const defaultMarket = markets.length === 1 ? markets[0] : '';
 const subjectPattern = asianSubjectPattern[defaultMarket];
 const subjectTickers = subjectPattern ? (article.subjects || []).filter(subject => subjectPattern.test(subject)) : [];
 const listings = new Map();
 for (const raw of [...(article.symbols || []), ...subjectTickers]) {
  const listing = instrumentListing(raw, defaultMarket);
  if (listing) listings.set(`${listing.market}:${listing.symbol}`, listing);
 }
 return [...listings.values()];
}

export function homeResearchTopicIds(article) {
 const tags = new Set([...(article.topics || []), ...(article.homeTopics || [])]);
 const assets = (article.symbols || []).map(findPublicInstrument).filter(Boolean);
 const title = `${article.en?.title || ''} ${article['zh-hant']?.title || ''}`;

 const matching = {
  etf:tags.has('etf') || fundCategories.has(article.category) || assets.some(asset => asset.type === 'etf') ||
   /\b(?:ETFs?|dividends?|distributions)\b|配息|除息/u.test(title),
  ai:tags.has('ai') || /\b(?:AI|artificial intelligence|machine learning|large language models?)\b|人工智慧|人工智能|生成式模型/iu.test(title),
  semiconductors:tags.has('semiconductors') || assets.some(asset => semiconductorSectors.has(asset.sector)) ||
   /\b(?:semiconductors?|chips?|HBM|DRAM)\b|半導體|晶片/iu.test(title),
  earnings:tags.has('earnings') || financialCategories.has(article.category) ||
   /\b(?:earnings|quarterly results|valuation|monthly revenue)\b|財報|估值|月營收/i.test(title),
  'market-trends':tags.has('market-trends') || tags.has('trend') || article.category==='macro-analysis',
  biotech:tags.has('biotech') || article.category === 'biotech' ||
   /\b(?:biotech(?:nology)?|drug pipeline|drug clinical trials?)\b|生技|生物科技|藥物研發|新藥臨床/iu.test(title),
  crypto:tags.has('crypto') || article.category === 'crypto' ||
   /\b(?:bitcoin|ethereum|crypto(?:currency|currencies|assets?)?|stablecoins?)\b|加密貨幣|加密資產|穩定幣|比特幣|以太幣/iu.test(title),
 };
 const topics = HOME_RESEARCH_TOPICS.filter(topic => matching[topic.id]).map(topic => topic.id);
 // Retain combined links without treating a broad legacy tag as proof of either narrower topic.
 if (tags.has('ai-semiconductors') || matching.ai || matching.semiconductors) topics.push('ai-semiconductors');
 return topics;
}

// Apply the same topic rules to both source languages. A generic filing
// title alone does not establish an AI, biotech or cryptocurrency topic.
export function matchesAnnouncementTopic(event, topic) {
 if (!topic) return true;
 const titles = event.titles ?? event.title;
 const summaries = event.summaries ?? event.summary;
 const copy = language => ({title:[titles?.[language],summaries?.[language]].filter(Boolean).join(' ')});
 return homeResearchTopicIds({
  symbols:event.symbols ?? [], en:copy('en'), 'zh-hant':copy('zh'),
  category:event.kind==='monthly-revenue' ? 'company-revenue' : undefined,
 }).includes(topic);
}

export function filterHomeResearchArticles(items, {topic = '', market = '', symbol = ''} = {}) {
 const ticker = parseTicker(symbol);
 if (symbol && !ticker) return [];
 if (ticker?.market && market && ticker.market !== market) return [];
 const targetMarket = market || ticker?.market || '';
 return items.filter(article => {
  if (article.status !== 'published') return false;
  if (topic && !homeResearchTopicIds(article).includes(topic)) return false;
  if (ticker) return homeResearchArticleInstruments(article).some(listing =>
   listing.symbol === ticker.symbol && (!targetMarket || listing.market === targetMarket));
  return !targetMarket || articleMarketCodes(article).includes(targetMarket);
 }).sort((a,b) => b.published.localeCompare(a.published) || compareArticleFocus(a,b) || b.updated.localeCompare(a.updated));
}

export function homeResearchTickerOptions(items, {market = ''} = {}) {
 const unique = new Map();
 for (const article of filterHomeResearchArticles(items, {market})) {
  for (const listing of homeResearchArticleInstruments(article)) {
   if ((!market || listing.market === market) && !unique.has(listing.symbol)) unique.set(listing.symbol, listing);
  }
 }
 return [...unique.values()].sort((a,b) => a.symbol.localeCompare(b.symbol, 'en', {numeric:true}));
}

export function readHomeResearchFilters(search = '') {
 const params = new URLSearchParams(search);
 const view = params.get('newsView');
 const type = params.get('newsType');
 const market = params.get('newsMarket');
 const topic = params.get('newsTopic');
 const rawSymbol = params.get('newsSymbol');
 const ticker = parseTicker(rawSymbol);
 return {
  view:view === 'symbol' ? 'symbol' : 'topic',
  type:type === 'official' || type === 'research' ? type : 'latest',
  market:NEWS_MARKETS.includes(market) ? market : '',
  topic:isHomeResearchTopic(topic) ? topic : '',
  symbol:ticker ? (ticker.market ? normalizeNewsKeyword(rawSymbol).toUpperCase() : ticker.symbol) : '',
 };
}

export function homeResearchQuery(filters, search = '') {
 const params = new URLSearchParams(search);
 const normalized = readHomeResearchFilters(new URLSearchParams({
  newsView:filters.view ?? '', newsType:filters.type ?? '', newsMarket:filters.market ?? '',
  newsTopic:filters.topic ?? '', newsSymbol:filters.symbol ?? '',
 }));
 const pairs = {
  newsView:normalized.view === 'symbol' ? 'symbol' : '',
  newsType:normalized.type === 'latest' ? '' : normalized.type,
  newsMarket:normalized.market, newsTopic:normalized.topic, newsSymbol:normalized.symbol,
 };
 for (const [key,value] of Object.entries(pairs)) {
  if (value) params.set(key,value);
  else params.delete(key);
 }
 return params;
}
