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

export function readNewsDeskState(payload) {
  const sources = payload?.source;
  const publication = payload?.publication;
  const receipts = payload?.receipts;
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
  return {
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
          checks: listingChecks(row.checks),
        }))
        .sort((a, b) => b.day.localeCompare(a.day)).slice(0, 14) : [],
    },
  };
}

export function newsDeskArticles(items, productionSlugs, query, filter) {
  const searchQuery = query.normalize('NFKC').trim();
  const ticker = searchQuery.toUpperCase();
  const exact = items.some(article => article.symbols?.includes(ticker));
  const words = searchQuery.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(article => {
    const verified = productionSlugs.has(article.id);
    if ((filter === 'verified' && !verified) || (filter === 'unconfirmed' && verified)) return false;
    if (exact) return article.symbols.includes(ticker);
    const search = [article.id, article.en.title, article['zh-hant'].title, ...(article.symbols ?? [])]
      .join(' ').normalize('NFKC').toLowerCase();
    return words.every(word => search.includes(word));
  }).sort((a, b) => b.updated.localeCompare(a.updated) || a.id.localeCompare(b.id));
}
