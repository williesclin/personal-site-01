import {researchEditionCopy} from './research-edition-copy.mjs';
import {matchingPublicResearchReports, readResearchReportFilters, reportFormats, reportTopics, researchReportQuery} from './research-edition-public.mjs';
import {readingPublicLocale} from './localized-ui/scope.mjs';
import {publicText} from './public-locale-copy.mjs';
import {normalizeNewsKeyword} from './news-search.mjs';

type Topic = keyof typeof researchEditionCopy.en.topics;
type Format = keyof typeof researchEditionCopy.en.formats;
type Locale = keyof typeof researchEditionCopy;

export const isPublicReportTopic = (topic:string):topic is Topic => reportTopics.includes(topic);

export function PublicTopicReports({locale:baseLocale,topic,format,market,from='',to='',query=''}:{
 locale:string; topic:Topic; format?:Format; market:string; from?:string; to?:string; query?:string;
}) {
 const locale=readingPublicLocale(baseLocale) as Locale;
 const copy=researchEditionCopy[locale];
 const keywords=normalizeNewsKeyword(query).toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const filters=readResearchReportFilters(new URLSearchParams({topic,market,format:format??'',day:from===to?from:''}));
 const reports=matchingPublicResearchReports(locale,filters).filter(report=>{
  if (report.status!=='published'||from&&report.publishedOn<from||to&&report.publishedOn>to) return false;
  const content=report.translations[locale];
  const symbols=[report.primary,...(report.related??[])].map(listing=>listing?.symbol).join(' ');
  const search=normalizeNewsKeyword(`${content.title} ${content.summary} ${symbols}`).toLocaleLowerCase();
  return keywords.every(keyword=>search.includes(keyword));
 }).slice(0,3);
 const suffix=researchReportQuery(filters);
 const reportIndex=`/${locale}/reports/`;
 return <section className="public-topic-reports" aria-label={copy.topics[topic]}>
  <h3>{copy.topics[topic]}</h3>
  <nav className="news-topic-links" aria-label={copy.format}>
   {(reportFormats as Format[]).map(key=><a key={key} className="btn" aria-current={format===key?'true':undefined} href={reportIndex+researchReportQuery({...filters,format:key})}>
    {copy.formats[key]}
   </a>)}
  </nav>
  {reports.length>0?<ul className="news-story-list">{reports.map(report=><li key={report.id} className="news-story-row">
   <p className="news-story-meta"><span>{copy.formats[report.format]}</span><time dateTime={report.publishedOn}>{report.publishedOn}</time></p>
   <h4><a href={`${reportIndex}${report.id}/${suffix}`}>{report.translations[locale].title}</a></h4>
   <p>{report.translations[locale].summary}</p>
  </li>)}</ul>:<p>{publicText(locale,'No published reports match this selection.','目前沒有符合這組條件的已發布報告。')}</p>}
  <a href={reportIndex+suffix}>{copy.more} →</a>
 </section>;
}
