import {normalizeNewsKeyword,uniqueNewsSymbol} from './news-search.mjs';

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const dayPattern = /^20\d{2}-\d{2}-\d{2}$/;
const timePattern = /^20\d{2}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const checkStatuses = new Set(['new-item', 'no-new-item', 'next-confirmed', 'source-failed']);
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const date = value => typeof value === 'string' && dayPattern.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value ? value : null;
const timestamp = value => typeof value === 'string' && timePattern.test(value) &&
  date(value.slice(0, 10)) && Number.isFinite(Date.parse(value)) ? value : null;
const receiptFields = ['issuers', 'checked', 'sourceFailures', 'drafts', 'published', 'updates'];

export const editorialDailyTarget = 10;
const verifiedTitleStatuses = new Set(['original', 'verified']);

function titleStatus(value) {
  return verifiedTitleStatuses.has(value) ? value : 'pending';
}

export function bilingualCandidateCounts(events) {
  const ready = events.filter(event => verifiedTitleStatuses.has(event.titleStatus?.en) &&
    verifiedTitleStatuses.has(event.titleStatus?.zh)).length;
  return {ready, pending:events.length-ready};
}

function officialUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol==='https:' && !url.username && !url.password && !url.port &&
        (url.hostname==='www.sec.gov' && url.pathname.startsWith('/Archives/edgar/data/') ||
          url.hostname==='mops.twse.com.tw' && url.pathname==='/' ||
          url.hostname==='www.twse.com.tw' && url.pathname==='/zh/ETFortune/announcement' ||
          url.hostname==='www.fubon.com' && /^\/financialholdings\/news\/news_\d+_\d+\.htm$/.test(url.pathname))) return url;
  } catch { /* An incomplete source cannot support a candidate. */ }
  return null;
}

function editorialEvents(rows) {
  if (!Array.isArray(rows) || rows.length > 30) return [];
  return rows.flatMap(row => {
    const url=officialUrl(row?.url);
    const publishedAt=timestamp(row?.publishedAt);
    const validSymbols=Array.isArray(row?.symbols) && row.symbols.length>=1 && row.symbols.length<=2 &&
      row.symbols.every(symbol=>typeof symbol==='string' && /^[A-Z0-9.]{1,12}$/.test(symbol));
    const titles=row?.titles;
    const validTitles=[titles?.en,titles?.zh].every(title=>typeof title==='string' && title.trim().length>0 && title.length<=320);
    if (!url || !publishedAt || !validSymbols || !validTitles) return [];
    const sources = {'www.sec.gov':'SEC EDGAR','mops.twse.com.tw':'TWSE / MOPS',
      'www.twse.com.tw':'TWSE ETF announcement','www.fubon.com':'Fubon Financial'};
    return [{url:url.href,publishedAt,symbols:row.symbols,titles:{en:titles.en,zh:titles.zh},
      titleStatus:{en:titleStatus(row.titleStatus?.en),zh:titleStatus(row.titleStatus?.zh)},source:sources[url.hostname]}];
  });
}

export function newsDeskCandidates(events, articles) {
  const accession=url=>/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\/\d+\/(\d{18})\//iu.exec(url)?.[1];
  const covered=new Set(articles.flatMap(article=>article.sources.map(source=>accession(source.url))).filter(Boolean));
  const candidates=new Map();
  for (const event of [...events].sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt))) {
    if (covered.has(accession(event.url))) continue;
    const key=event.symbols.some(symbol=>symbol==='TSM' || symbol==='2330')?'TSM':event.symbols[0];
    if (!candidates.has(key)) candidates.set(key,event);
  }
  return [...candidates.values()];
}

function validReceipt(row) {
  if (!date(row?.day) || !timestamp(row?.checkedAt) ||
      receiptFields.some(key => count(row[key]) === null) || row.checked > row.issuers) return false;
  const listingsTotal = count(row.listingsTotal);
  const listingsChecked = count(row.listingsChecked);
  return listingsTotal !== null && listingsChecked !== null && listingsTotal >= row.issuers &&
    listingsChecked >= row.checked && listingsChecked <= listingsTotal;
}

function listingChecks(checks) {
  if (!Array.isArray(checks) || checks.length > 128) return [];
  return checks.flatMap(check => {
    const checkedAt = timestamp(check?.checkedAt);
    if (!checkedAt || !['TW', 'US'].includes(check?.market) || !checkStatuses.has(check?.status) ||
        typeof check?.symbol !== 'string' || !/^[A-Z0-9.]{1,12}$/.test(check.symbol)) return [];
    return [{market: check.market, symbol: check.symbol, status: check.status, checkedAt}];
  });
}

function sourceCoverage(coverage, day) {
  const counts = ['listingsTotal','listingsAttempted','listingsChecked','sourceFailures','pending'];
  if (coverage?.day!==day || counts.some(key=>count(coverage[key])===null) ||
      !Array.isArray(coverage.checks) || coverage.checks.length!==coverage.listingsTotal || coverage.checks.length>128) return null;
  const checks=coverage.checks.flatMap(check=>{
    if (!['US','TW'].includes(check?.market) || typeof check?.symbol!=='string' || !/^[A-Z0-9.]{1,12}$/.test(check.symbol) ||
        (!checkStatuses.has(check?.status) && check?.status!=='pending') ||
        !['official-filings','etf-ex-dividend-schedule','etf-official-disclosures'].includes(check?.scope)) return [];
    return [{market:check.market,symbol:check.symbol,status:check.status,scope:check.scope,
      checkedAt:timestamp(check.lastAttemptAt),successfulAt:timestamp(check.lastSuccessfulAt)}];
  });
  if (checks.length!==coverage.listingsTotal ||
      new Set(checks.map(check=>check.market+':'+check.symbol)).size!==checks.length) return null;
  return {...Object.fromEntries(counts.map(key=>[key,coverage[key]])),
    listingsFullyAttempted:count(coverage.listingsFullyAttempted),checks};
}

export function readNewsDeskState(payload) {
  const sources = payload?.source;
  const publication = payload?.publication;
  const receipts = payload?.receipts;
  const editorial = payload?.editorial;
  const checkedAt = timestamp(publication?.checkedAt);
  const productionSlugsValid = Array.isArray(publication?.articleSlugs) &&
    publication.articleSlugs.every(slug => typeof slug === 'string' && slugPattern.test(slug));
  const productionVerified = publication?.status === 'verified' && checkedAt && productionSlugsValid;
  const sourceCheckedAt = timestamp(sources?.checkedAt);
  const sourceEvents = count(sources?.events);
  const sourceCount = count(sources?.sources);
  const sourceReady = ['ready', 'partial'].includes(sources?.status) &&
    (sourceCheckedAt !== null || sourceEvents !== null || sourceCount !== null);
  const receiptsReady = receipts?.status === 'ready' && Array.isArray(receipts.rows) &&
    receipts.rows.every(validReceipt);
  const setup = payload?.setup;
  return {
    setup: ['officialWriter','valuationWriter','displayPrices'].every(key=>typeof setup?.[key]==='boolean')
      ? {officialWriter:setup.officialWriter,valuationWriter:setup.valuationWriter,displayPrices:setup.displayPrices}
      : null,
    publication: {
      status: productionVerified ? 'verified' : 'unknown',
      checkedAt: productionVerified ? checkedAt : null,
      revision: productionVerified && typeof publication.revision === 'string' &&
        /^[a-f0-9]{7,64}$/i.test(publication.revision) ? publication.revision : '',
      articleSlugs: new Set(productionVerified ? publication.articleSlugs : []),
    },
    source: {
      status: sourceReady ? sources.status : 'unavailable',
      checkedAt: sourceCheckedAt,
      events: sourceReady ? sourceEvents : null,
      sources: sourceReady ? sourceCount : null,
    },
    receipts: {
      status: receiptsReady ? 'ready' : 'unavailable',
      rows: receiptsReady ? receipts.rows
        .map(row => ({
          day: row.day, checkedAt: row.checkedAt, listingsTotal: row.listingsTotal, listingsChecked: row.listingsChecked,
          ...Object.fromEntries(receiptFields.map(key => [key, row[key]])),
          editorialRecorded:row.editorialRecorded!==false,
          checks: listingChecks(row.checks),
          dailyCoverage:sourceCoverage(row.dailyCoverage,row.day),
        }))
        .sort((a, b) => b.day.localeCompare(a.day)).slice(0, 14) : [],
    },
    editorial: {
      status: ['ready','partial'].includes(editorial?.status) ? editorial.status : 'unavailable',
      events: editorialEvents(editorial?.events),
      hasMore: editorial?.hasMore===true,
    },
  };
}

export function newsDeskArticles(items, productionSlugs, query, filter) {
  const searchQuery = normalizeNewsKeyword(query);
  const ticker = uniqueNewsSymbol(searchQuery);
  const words = searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(article => {
    const verified = productionSlugs.has(article.id);
    if ((filter === 'verified' && !verified) || (filter === 'unconfirmed' && verified)) return false;
    if (ticker) return article.symbols.includes(ticker);
    const search = normalizeNewsKeyword([article.id, article.en.title, article['zh-hant'].title, ...(article.symbols ?? [])]
      .join(' ')).toLowerCase();
    return words.every(word => search.includes(word));
  }).sort((a, b) => b.updated.localeCompare(a.updated) || a.id.localeCompare(b.id));
}
