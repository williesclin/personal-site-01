import {safeSECLink} from './news-engine.mjs';

/** @param {unknown} value */
export function portfolioEvidenceHref(value) {
 if(typeof value!=='string'||!/^https:\/\//i.test(value.trim()))return null;
 try {
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
 } catch {return null;}
}
import {portfolioDate, reviewPortfolio, summarizePortfolioReview, validatePositionKey} from './portfolio.mjs';

const dayMs = 86_400_000;
const recentStart = (today, days) => new Date(Date.parse(today) - (days - 1) * dayMs).toISOString().slice(0, 10);
const isoDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const publicKey = ({market, symbol}) => `${market}:${symbol}`;

export function portfolioResearchPrompt({market, symbol}, locale) {
 const listing = validatePositionKey({account: 'Research', market, symbol});
 if (locale === 'zh-hant') {
  return [
   `請用繁體中文研究 ${listing.symbol}（${listing.market === 'TW' ? '台灣市場' : '美國市場'}），先查證標的全名與交易所。`,
   '提供最近一個已完成交易日的收盤價、幣別與日期，以及最近一次財報或 ETF 公告的重點。',
   '分別列出近 7 天及 30 天查到的不同公告與新聞事件數，合併同一事件的多篇報導，並說明搜尋範圍。',
   '列出支持進一步研究加碼、減碼或繼續觀察的證據、主要風險與待確認條件。附上發表日期及原始來源連結，優先使用監管機構、交易所與發行人資料。',
   '查不到可驗證的資料時，說明缺口及需要補查的資訊。'
  ].join('\n');
 }
 return [
  `Research ${listing.symbol} (${listing.market === 'TW' ? 'Taiwan market' : 'US market'}). First verify its name and exchange.`,
  'Provide the latest completed session close, currency, and date, plus key points from the latest earnings release or ETF update.',
  'Report the distinct filing and news event counts you found over 7 and 30 days. Deduplicate coverage of the same event and explain the scope of your search.',
  'Summarize evidence for researching an addition, a reduction, or continued monitoring, including risks and conditions to check. Give publication dates and original links, prioritizing regulators, exchanges, and issuers.',
  'Identify gaps if you cannot verify the data.'
 ].join('\n');
}

function selectFilings(documents, symbols, start, today, now) {
 const bySymbol = new Map();
 for (const doc of documents) {
  const url = safeSECLink(doc.url);
  const availableAt = Date.parse(doc.acceptedAt || doc.firstObservedAt);
  if (doc.sourceId !== 'sec-edgar' || doc.kind !== 'filing' || !url || !/^\d{10}-\d{2}-\d{6}$/.test(doc.accession) || !isoDay(doc.publishedOn) || doc.publishedOn < start || doc.publishedOn > today || !Number.isFinite(availableAt) || availableAt > now) continue;
  for (const symbol of doc.symbols ?? []) {
   if (!symbols.has(symbol)) continue;
   if (!bySymbol.has(symbol)) bySymbol.set(symbol, new Map());
   const collection = bySymbol.get(symbol);
   collection.set(doc.accession, {id: doc.accession, date: doc.publishedOn, url, form: doc.form, items: doc.items ?? ''});
  }
 }
 return bySymbol;
}

export function portfolioEvidence(positions, {feed, quarterly, now = new Date()}) {
 const today = portfolioDate(now), start7 = recentStart(today, 7), start30 = recentStart(today, 30);
 const companies = new Map(quarterly.companies.map(company => [company.symbol, company]));
 const assets = new Map(positions.map(position => [publicKey(position), {market: position.market, symbol: position.symbol}]));
 const supported = new Set([...assets.values()].filter(asset => asset.market === 'US' && companies.has(asset.symbol)).map(asset => asset.symbol));
 const selected = selectFilings(feed.documents, supported, start30, today, Number(now));
 const retrievedAt = Date.parse(feed.retrievedAt);
 const current = Number.isFinite(retrievedAt) && retrievedAt <= Number(now) && Number(now) - retrievedAt <= 3 * dayMs;
 const latestRun = feed.runs?.[0];
 const failures = new Set((latestRun?.failures ?? []).map(failure => failure.symbol));
 const feedState = current && latestRun?.succeeded > 0 ? 'current' : 'stale';
 return [...assets.values()].map(asset => {
  const {symbol, market} = asset;
  const covered = market === 'US' && companies.has(symbol);
  const matches = [...(covered ? selected.get(symbol)?.values() ?? [] : [])].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const quarter = covered ? companies.get(symbol).quarters.find(q => q.revenue?.filed <= today) : null;
  const newEarnings = matches.find(doc => /^8-K(?:\/A)?$/.test(doc.form) && /\b2\.02\b/.test(doc.items) && (!quarter || doc.date > quarter.revenue.filed));
  return {
   ...asset,
   scope: covered ? failures.has(symbol) ? 'partial' : feedState : 'uncovered',
   start7,
   start30,
   today,
   retrievedAt: covered ? feed.retrievedAt : null,
   count7: covered ? matches.filter(doc => doc.date >= start7).length : null,
   count30: covered ? matches.length : null,
   latestQuarterEnd: quarter?.end ?? null,
   latestQuarterFiled: quarter?.revenue.filed ?? null,
   newerEarnings: newEarnings ?? null,
   filings: matches.slice(0, 4)
  };
 });
}

const actionOrder = ['threshold', 'filing', 'data', 'monitor'];

export function buildDailyPortfolioReview(positions, evidence, today) {
 const rows = reviewPortfolio(positions, today);
 const byListing = new Map(evidence.map(facts => [publicKey(facts), facts]));
 const since = recentStart(today, 7);
 const recent = filing => filing && isoDay(filing.date) && filing.date >= since && filing.date <= today && safeSECLink(filing.url);

 const actions = rows.map(row => {
  const facts = byListing.get(publicKey(row.position));
  const earnings = recent(facts?.newerEarnings) ? facts.newerEarnings : null;
  const filing = earnings ?? facts?.filings.find(recent) ?? null;
  const needsPrice = row.state === 'missing-price' || row.state === 'stale-price';
  const needsRule = row.position.buy_at_or_below == null && row.position.sell_at_or_above == null;
  const threshold = row.state === 'buy-threshold' || row.state === 'sell-threshold';
  const priority = threshold ? 'threshold' : filing ? 'filing' : needsPrice || needsRule ? 'data' : 'monitor';
  return {...row, priority, filing, earnings: Boolean(earnings), needsPrice, needsRule};
 });

 actions.sort((a, b) => actionOrder.indexOf(a.priority) - actionOrder.indexOf(b.priority)
  || Number(b.earnings) - Number(a.earnings)
  || (b.filing?.date ?? '').localeCompare(a.filing?.date ?? '')
  || a.position.symbol.localeCompare(b.position.symbol));

 return {actions, ...summarizePortfolioReview(rows)};
}

export function publicModelEvidence(evidence, {quarterly, equities}) {
 const select = records => records.filter(period => period.revenue?.filed <= evidence.today).slice(0, 2).map(period => {
  const metrics = {};
  for (const key of ['revenue', 'netIncome', 'operatingCashFlow']) {
   const fact = period[key];
   if (Number.isFinite(fact?.value) && fact.filed <= evidence.today) metrics[key] = fact.value;
  }
  return {start: period.start, end: period.end, filed: period.revenue.filed, accession: period.revenue.accession, currency: 'USD', ...metrics};
 });
 const company = quarterly.companies.find(row => row.symbol === evidence.symbol);
 const yearly = equities.companies.find(row => row.symbol === evidence.symbol);
 return {symbol: evidence.symbol, market: evidence.market, asOf: evidence.today, count7: evidence.count7, count30: evidence.count30,
  filings: evidence.filings, newerEarnings: evidence.newerEarnings, quarters: select(company?.quarters ?? []), years: select(yearly?.years ?? [])};
}

export function portfolioResearchDirection(row, evidence, review) {
 if (evidence?.scope !== 'current' || evidence.newerEarnings || review?.status !== 'reviewed') return 'needs-evidence';
 if (row.stale || !row.priceSource) return 'needs-verified-price';
 if (review.stance === 'insufficient') return 'needs-evidence';
 if (row.state === 'buy-threshold' && review.stance === 'supportive') return 'review-add';
 if (row.state === 'sell-threshold' && review.stance === 'adverse') return 'review-reduce';
 return 'watch';
}

export function officialPortfolioNews(context, now = new Date()) {
 const today = portfolioDate(now), start = recentStart(today, 7);
 const items = new Map();
 let sources = 0;
 for (const [key, hostname] of [['bls-news', 'www.bls.gov'], ['fed-news', 'www.federalreserve.gov']]) {
  const source = context.sources[key];
  if (!source || !Array.isArray(source.rows)) continue;
  const retrieved = Date.parse(source.retrievedAt);
  if (source.status === 'available' && Number.isFinite(retrieved) && retrieved <= Number(now) && Number(now) - retrieved <= 3 * dayMs) sources++;
  for (const row of source.rows) {
   try {
    const url = new URL(row.url), date = new Date(row.publishedAt);
    if (url.protocol !== 'https:' || url.hostname !== hostname || url.username || url.password || !Number.isFinite(Number(date)) || Number(date) > Number(now)) continue;
    const published = portfolioDate(date);
    if (published < start || published > today) continue;
    url.hash = '';
    url.search = '';
    items.set(url.href, {title: row.title, url: url.href, published});
   } catch { /* Ignore invalid source observations. */ }
  }
 }
 return {count: items.size, sources, from: start, through: today, latest: [...items.values()].sort((a,b) => b.published.localeCompare(a.published)).slice(0, 3)};
}
