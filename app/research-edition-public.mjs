import {reportTopics,reportFormats,isCalendarDate} from './report-filters.mjs';
import dailyValue from './daily-value.json' with {type:'json'};
import {researchEditionCatalog, researchEditionLocales} from './research-edition-catalog.mjs';

export const researchLocaleTags = {'zh-hant':'zh-Hant',en:'en',ja:'ja',ko:'ko',es:'es'};
export const researchLanguageNames = {'zh-hant':'繁體中文',en:'English',ja:'日本語',ko:'한국어',es:'Español'};
/** @type {ReadonlyArray<keyof typeof researchLanguageNames>} */
export const researchLanguageOrder = ['en','ja','ko','es','zh-hant'];
export {reportTopics,reportFormats,reportFocuses,reportMarkets,readResearchReportFilters,researchReportQuery} from './report-filters.mjs';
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
