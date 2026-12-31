import {researchEditionCatalog, researchEditionLocales} from './research-edition-catalog.mjs';

export const researchLocaleTags = {'zh-hant':'zh-Hant',en:'en',ja:'ja',ko:'ko',es:'es'};
export const researchLanguageNames = {'zh-hant':'繁體中文',en:'English',ja:'日本語',ko:'한국어',es:'Español'};
/** @type {ReadonlyArray<keyof typeof researchLanguageNames>} */
export const researchLanguageOrder = ['en','ja','ko','es','zh-hant'];
export const reportTopics = ['ai','semiconductors','biotech','crypto'];
export const reportFormats = ['flash','brief','deep'];
export const reportFocuses = ['stock','etf','market'];
export const reportMarkets = ['US','JP','KR','TW','EU','GLOBAL'];
export const researchReportPageSize = 4;

// Public directory card for a bilingual, fully rendered article.
const visibleReports = [...researchEditionCatalog,{
 "id": "tw-4560-strong-h-2026q3",
 "market": "TW",
 "focus": "stock",
 "format": "deep",
 "topic": "valuation",
 "primary": {
  "market": "TW",
  "symbol": "4560"
 },
 "asOf": "2026-12-31",
 "publishedOn": "2026-12-31",
 "status": "published",
 "translations": {
  "zh-hant": {
   "title": "強信-KY 的 37.50% 折價，關鍵在 20 倍上限",
   "summary": "強信-KY（4560）生產工業縫紉機零配件。12 月 31 日收盤 29.00 元，按前三季每股盈餘 2.32 元計算，相當於 12.50 倍。若只參照同樣經營縫紉機業務的伸興，折價縮至 4.31%。",
   "sections": [],
   "nextCheck": "下次財報要核對存貨是否消化、毛利率能否守住，以及營業現金流能否跟上淨利。"
  },
  "en": {
   "title": "Why Strong H’s 37.50% discount hinges on a 20× cap",
   "summary": "Strong H (4560) makes industrial sewing machine parts. Its 31 December close of TWD 29.00 was 12.50 times its nine-month earnings of TWD 2.32 per share. Using just one company with a related business, Zeng Hsing, cuts the discount to 4.31%.",
   "sections": [],
   "nextCheck": "In the next filing, check whether inventories are clearing, gross margin is holding up and operating cash flow is catching up with profit."
  }
 },
 "sources": []
}].filter(report => ['pilot','published'].includes(report.status));
const reportById = new Map(visibleReports.map(report => [report.id,report]));

export function findPublicResearchReport(page) {
 return page.startsWith('reports/') ? reportById.get(page.slice(8)) : undefined;
}

export function researchPageLocales(page) {
 if (page === 'reports') return researchEditionLocales;
 const report = findPublicResearchReport(page);
 return report ? researchEditionLocales.filter(locale => Boolean(report.translations[locale])) : [];
}

export function researchPagesForLocale(locale) {
 if (!researchEditionLocales.includes(locale)) return [];
 return ['reports',...visibleReports.filter(report => report.translations[locale]).map(report => 'reports/'+report.id)];
}

export function publicResearchReports(locale) {
 return visibleReports.filter(report => Boolean(report.translations[locale])).sort((first,second) =>
  second.publishedOn.localeCompare(first.publishedOn) || first.id.localeCompare(second.id));
}

function isCalendarDate(value) {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
 const date = new Date(value+'T00:00:00Z');
 return Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10) === value;
}

export function readResearchReportFilters(search = '') {
 const query = new URLSearchParams(search);
 const selected = (name, options) => {
  const value = query.get(name) ?? '';
  return options.includes(value) ? value : '';
 };
 const date = query.get('day') ?? '';
 const symbol = (query.get('symbol') ?? '').trim().toUpperCase();
 const page = query.get('page') ?? '';
 return {
  topic:selected('topic',reportTopics),
  format:selected('format',reportFormats),
  focus:selected('focus',reportFocuses),
  market:selected('market',reportMarkets),
  day:isCalendarDate(date) ? date : '',
  symbol:/^[0-9A-Z.\-]{1,16}$/.test(symbol) ? symbol : '',
  page:/^[1-9][0-9]{0,4}$/.test(page) ? Number(page) : 1,
 };
}

export function researchReportQuery(filters, {withPage = true} = {}) {
 const params = new URLSearchParams();
 for (const key of ['topic','format','focus','market','day','symbol']) if (filters[key]) params.set(key,filters[key]);
 if (withPage && filters.page > 1) params.set('page',String(filters.page));
 return params.size ? '?'+params.toString() : '';
}

export function matchingPublicResearchReports(locale, filters) {
 return publicResearchReports(locale).filter(report =>
  (!filters.topic || report.topic === filters.topic) &&
  (!filters.format || report.format === filters.format) &&
  (!filters.focus || report.focus === filters.focus) &&
  (!filters.market || report.market === filters.market) &&
  (!filters.day || report.publishedOn === filters.day) &&
  (!filters.symbol || [report.primary,...(report.related ?? [])].some(item => item?.symbol === filters.symbol))
 );
}

export function researchPublicationWeek(day) {
 if (!isCalendarDate(day)) return null;
 const date = new Date(day+'T00:00:00Z');
 date.setUTCDate(date.getUTCDate() - (date.getUTCDay()+6)%7);
 const start = date.toISOString().slice(0,10);
 date.setUTCDate(date.getUTCDate()+6);
 return {start,end:date.toISOString().slice(0,10)};
}

export function publicResearchWeekCounts(week) {
 const counts = Object.fromEntries(reportTopics.map(topic =>
  [topic,Object.fromEntries(reportFormats.map(format => [format,0]))]));
 if (!week) return counts;
 for (const report of visibleReports) {
  if (report.status !== 'published' || report.publishedOn < week.start || report.publishedOn > week.end) continue;
  if (Object.hasOwn(counts,report.topic) && Object.hasOwn(counts[report.topic],report.format)) counts[report.topic][report.format]++;
 }
 return counts;
}
