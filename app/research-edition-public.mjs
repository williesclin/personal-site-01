import dailyValue from './daily-value.json' with {type:'json'};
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

// These directory cards link to separately rendered public HTML.
export const valueLabel = locale => locale==='zh-hant'?'每日低估個股研究':'Daily undervalued stocks';
export const valueLocale = locale => locale==='en'||locale==='zh-hant';
const visibleReports = [...researchEditionCatalog,...dailyValue].filter(report=>['pilot','published'].includes(report.status));
export function latestValue(locale) {
 return valueLocale(locale)?publicResearchReports(locale).filter(r=>r.topic==='valuation').slice(0,2):[];
}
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
  (second.releasedAt??second.publishedOn).localeCompare(first.releasedAt??first.publishedOn) || first.id.localeCompare(second.id));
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
  topic:selected('topic',[...reportTopics,'valuation']),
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
