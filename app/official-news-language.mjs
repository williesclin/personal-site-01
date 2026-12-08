const languages = new Set(['en','zh-Hant','ja','ko']);
const statuses = new Set(['original','verified','pending']);
const sources = new Map([
 ['SEC EDGAR','en'],
 ['TWSE / MOPS','zh-Hant'],
 ['TWSE ETF announcement','zh-Hant'],
 ['TWSE OpenAPI / ex-dividend calendar','zh-Hant'],
 ['Fubon Financial','zh-Hant'],
]);

export const OFFICIAL_SOURCE_LANGUAGE_FILTERS = ['en','zh-hant'];

export function readOfficialSourceLanguage(value) {
 const filter = typeof value === 'string' ? value.trim().toLowerCase() : '';
 return OFFICIAL_SOURCE_LANGUAGE_FILTERS.includes(filter) ? filter : '';
}

export function matchesOfficialSourceLanguage(originalLanguage, filter) {
 return !filter || originalLanguage === (filter === 'zh-hant' ? 'zh-Hant' : filter);
}

// Each brief is tied to a specific filing accession or verified exchange notice.
// Maintain both archive IDs for ETF notices migrated from the legacy collector.
const reviewed = new Map();

function addBrief(ids, source, symbol, publishedOn, titles, summaries, officialOriginUrl) {
 const brief = {source,symbol,publishedOn,titles,summaries,officialOriginUrl};
 for (const id of ids) reviewed.set(id,brief);
}

addBrief(['sec-0001046179-26-000796'],'SEC EDGAR','2330','2026-11-10', {
 en:'TSMC reports October 2026 revenue of NT$586.89 billion',
 zh:'台積電 2026 年 10 月營收為新台幣 5,868.9 億元',
}, {
 en:'October consolidated revenue rose 14.7% from September and 59.7% from October 2025.',
 zh:'10 月合併營收較 9 月增加 14.7%，較 2025 年 10 月增加 59.7%。',
}, 'https://www.sec.gov/Archives/edgar/data/1046179/000104617926000796/tsm-revenue20261110.htm');

addBrief(['sec-0001045810-26-000088'],'SEC EDGAR','NVDA','2026-11-17', {
 en:'NVIDIA reports fiscal 2027 third-quarter results',
 zh:'輝達公布 2027 財年第三季財報',
}, {
 en:'Revenue reached US$115.8 billion in the quarter ended October 25, 2026, up 103% year over year.',
 zh:'截至 2026 年 10 月 25 日的單季營收為 1,158 億美元，年增 103%。',
}, 'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/q3fy27pr.htm');

addBrief(['sec-0001327811-26-000057'],'SEC EDGAR','WDAY','2026-11-24', {
 en:'Workday reports fiscal 2027 third-quarter results',
 zh:'Workday 公布 2027 財年第三季財報',
}, {
 en:'Total revenue for the quarter ended October 31, 2026 was US$2.705 billion, up 11.2% year over year.',
 zh:'截至 2026 年 10 月 31 日的單季總營收為 27.05 億美元，年增 11.2%。',
}, 'https://www.sec.gov/Archives/edgar/data/1327811/000132781126000057/wday-10312026x991.htm');

addBrief(['twse-etf-notice-0050-20261014-expired-distributions','twse-etf-disclosure-0050-20261014-1'],'TWSE ETF announcement','0050','2026-10-14', {
 en:'Yuanta Taiwan 50 will return expired unclaimed distributions to fund assets',
 zh:'元大台灣 50 將逾期未領收益分配併回基金資產',
}, {
 en:'The notice says unclaimed distributions from 2021 or earlier whose claim period has expired will be returned to fund assets on December 31, 2026.',
 zh:'公告指出，2021 年及以前發放、請求權已屆滿的未領款項，將於 2026 年 12 月 31 日併入基金資產。',
}, 'https://www.twse.com.tw/zh/ETFortune/announcement?company=A00005&date=20261014&fund=0050&seq=1&type=distribution');

addBrief(['twse-etf-notice-006208-20261113-payment','twse-etf-disclosure-006208-20261113-1'],'TWSE ETF announcement','006208','2026-11-13', {
 en:'Fubon Taiwan 50 announces a NT$3.880 per unit distribution payable December 10',
 zh:'富邦台 50 公告每單位配息新台幣 3.880 元，12 月 10 日發放',
}, {
 en:'The fund’s distribution notice lists November 23, 2026 as the record date and December 10, 2026 as the payment date.',
 zh:'公告列出 2026 年 11 月 23 日為收益分配基準日，12 月 10 日為發放日。',
}, 'https://www.twse.com.tw/zh/ETFortune/announcement?company=A00010&date=20261113&fund=006208&seq=1&type=all');

addBrief(['twse-etf-notice-006208-20261022-split-meeting','twse-etf-disclosure-006208-20261022-1'],'TWSE ETF announcement','006208','2026-10-22', {
 en:'Fubon Taiwan 50 schedules a December 18 vote on a proposed split',
 zh:'富邦台 50 公告 12 月 18 日召開受益人會議審議分割提案',
}, {
 en:'The notice schedules the written unitholder meeting for December 18, 2026. The split remains a proposal in this notice.',
 zh:'公告排定於 2026 年 12 月 18 日以書面召開受益人會議，分割列為提案。',
}, 'https://www.twse.com.tw/zh/ETFortune/announcement?company=A00010&date=20261022&fund=006208&seq=1&type=other');

addBrief(['fubon-etf-notice-006208-20261126-split-voting'],'Fubon Financial','006208','2026-11-26', {
 en:'Fubon Taiwan 50 announces electronic voting for its proposed split',
 zh:'富邦台 50 公告分割提案的電子投票日程',
}, {
 en:'Fubon announced an electronic voting window from November 27 through December 15, 2026, with the written unitholder meeting scheduled for December 18.',
 zh:'富邦公告，2026 年 11 月 27 日至 12 月 15 日開放電子投票，12 月 18 日以書面召開受益人會議。',
}, 'https://www.fubon.com/financialholdings/news/news_1261127_776351.htm');

function text(value) {
 return typeof value === 'string' ? value.trim() || null : null;
}

function httpsUrl(value) {
 try {
  const url = new URL(value);
  if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
 } catch { /* Some legacy records have no direct original URL. */ }
 return null;
}

function pendingEnglish(event) {
 const title = text(event.titles?.en) ?? '';
 return (event.source === 'TWSE / MOPS' && /^[A-Z0-9.-]+ material announcement$/i.test(title))
  || (event.source === 'TWSE ETF announcement' && /^(0050|006208) issuer disclosure(?:\s*·|$)/i.test(title));
}

export function enrichOfficialNewsEvent(event) {
 const originalLanguage = languages.has(event.originalLanguage) ? event.originalLanguage : sources.get(event.source) ?? null;
 const brief = reviewed.get(event.id);
 if (brief && event.source === brief.source && event.publishedOn === brief.publishedOn
  && Array.isArray(event.symbols) && event.symbols.includes(brief.symbol)) {
  return {
   ...event, originalLanguage, titleStatus:{en:'verified',zh:'verified'},
   titles:{...brief.titles}, summaries:{...brief.summaries}, officialOriginUrl:brief.officialOriginUrl,
  };
 }
 const status = (key, language) => {
  if (!text(event.titles?.[key])) return 'pending';
  if (key === 'en' && pendingEnglish(event)) return 'pending';
  if (statuses.has(event.titleStatus?.[key])) return event.titleStatus[key];
  const issuerHeadline = event.source === 'TWSE / MOPS' || event.source === 'TWSE ETF announcement';
  // SEC and calendar labels summarize structured records without claiming to be reviewed article headlines.
  return originalLanguage === language && issuerHeadline ? 'original' : null;
 };
 return {...event, originalLanguage, titleStatus:{en:status('en','en'),zh:status('zh','zh-Hant')}};
}

export function localizeOfficialNewsEvent(event, locale) {
 const news = enrichOfficialNewsEvent(event);
 const key = locale === 'en' ? 'en' : 'zh';
 const fallback = key === 'en' ? 'zh' : 'en';
 const desiredLanguage = key === 'en' ? 'en' : 'zh-Hant';
 const fallbackLanguage = fallback === 'en' ? 'en' : 'zh-Hant';
 const status = news.titleStatus[key];
 const localTitle = text(news.titles?.[key]);
 const fallbackTitle = text(news.titles?.[fallback]);
 const useFallback = Boolean(fallbackTitle && (!localTitle || (status === 'pending' && news.titleStatus[fallback] !== 'pending')));
 return {
  title:useFallback ? fallbackTitle : localTitle ?? '',
  summary:status === 'pending' ? null : text(news.summaries?.[key]),
  originalLanguage:news.originalLanguage,
  originalUrl:httpsUrl(news.officialOriginUrl) ?? httpsUrl(news.url),
  status:useFallback ? 'pending' : status,
  displayedTitleLanguage:useFallback ? fallbackLanguage : desiredLanguage,
 };
}
