import {caseHeading,caseId,caseSummary} from './value-case.mjs';
import {readingLinks} from './reading-links.mjs';
import {TaskNav} from './task-nav';
import React, {useEffect, useRef, useState, type FormEvent, type MouseEvent} from 'react';
import {findPublicInstrument} from './instrument-catalog.mjs';
import {publicContentLocale} from './public-language-coverage.mjs';
import {PublicLinkLanguage} from './public-link-language';
import {researchEditionCopy} from './research-edition-copy.mjs';
import {reportAnnouncementVisual} from './research-report-visuals.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import {
 findPublicResearchReport, matchingPublicResearchReports,
 valueLabel, valueLocale, readResearchReportFilters, reportFocuses, reportFormats, reportMarkets, reportTopics, researchLanguageOrder,
 researchLocaleTags, researchPageLocales, researchReportPageSize, researchReportQuery,
} from './research-edition-public.mjs';
import './public-research-editions.css';
import {LanguageMenu} from './language-menu';

type Locale = keyof typeof researchEditionCopy;
type Copy = (typeof researchEditionCopy)[Locale];
type Filters = ReturnType<typeof readResearchReportFilters>;
type Report = NonNullable<ReturnType<typeof findPublicResearchReport>>;
type MainListing = {market:string;symbol:string};

const emptyFilters = readResearchReportFilters();
const topicKeys = reportTopics as Array<keyof Copy['topics']>;
const formatKeys = reportFormats as Array<keyof Copy['formats']>;
const focusKeys = reportFocuses as Array<keyof Copy['focuses']>;
const marketKeys = reportMarkets as Array<keyof Copy['markets']>;

function useReportFilters() {
 const [filters,setFilters] = useState<Filters>(() => typeof window==='undefined'?emptyFilters:readResearchReportFilters(window.location.search));
 useEffect(() => {
  const sync = () => setFilters(readResearchReportFilters(window.location.search));
  window.addEventListener('popstate',sync);
  return () => window.removeEventListener('popstate',sync);
 },[]);
 function select(next:Filters) {
  const search = researchReportQuery(next);
  if (window.location.search !== search) window.history.pushState(null,'',window.location.pathname+search);
  setFilters(next);
 }
 return {filters,select};
}

function dateText(day:string, locale:Locale) {
 return new Intl.DateTimeFormat(researchLocaleTags[locale],{
  timeZone:'UTC',year:'numeric',month:'short',day:'numeric',
 }).format(new Date(day+'T00:00:00Z'));
}

function DateValue({day,locale}:{day:string;locale:Locale}) {
 return <time dateTime={day}>{dateText(day,locale)}</time>;
}

function reportHref(locale:Locale, id:string, filters:Filters) {
 return '/' + locale + '/reports/' + id + '/' + researchReportQuery(filters);
}

function listingLink(listing:MainListing, locale:Locale) {
 const instrument = findPublicInstrument(listing.symbol);
 if (instrument?.market !== listing.market+'-listed') return null;
 const path = `/assets/${listing.symbol}/`;
 const language = publicContentLocale(locale,path) as Locale;
 return {href:`/${language}${path}`,language};
}

function ResearchShell({locale,page,filters,children}:{locale:Locale;page:string;filters:Filters;children:React.ReactNode}) {
 const t = researchEditionCopy[locale];
 const [large,setLarge] = useState(false);
 useEffect(() => {
  try { setLarge(window.localStorage.getItem('qpl-report-large-text') === '1'); } catch {}
 },[]);
 function toggleSize() {
  const value = !large;
  setLarge(value);
  try { window.localStorage.setItem('qpl-report-large-text',value?'1':'0'); } catch {}
 }
 const pageLanguages = researchPageLocales(page);
 return <div className={`public-site research-edition${large?' research-edition--large':''}`} lang={researchLocaleTags[locale]}>
  <a className="skip-link" href="#content">{t.contents}</a>
  <header className="edition-header">
   <div className="edition-header-main">
    <a className="edition-logo" href={`/${locale}/`}><img src="/favicon.svg" alt="" width="30" height="30"/>QuantPath Labs</a>
    <LanguageMenu locale={locale} label={t.language} choices={researchLanguageOrder
     .filter(language=>pageLanguages.includes(language))
     .map(language=>({language,href:`/${language}/${page}/${filters.topic==='valuation'&&!valueLocale(language)?'':researchReportQuery(filters)}`}))}/>
    <div className="edition-header-actions">
     <a href={`/${locale}/`}>{t.home}</a>
     <a href={workspaceHref(locale,'dashboard')}>{t.member}</a>
     <button type="button" className="edition-text-toggle" aria-pressed={large} onClick={toggleSize}>{t.largeText}</button>
    </div>
   </div>
  </header>
  <TaskNav locale={locale} page="reports"/>
  <main className="public-main edition-main" id="content">{children}</main>
  <footer className="public-footer edition-footer"><strong>QuantPath Labs</strong><p>{t.disclaimer}</p></footer>
 </div>;
}

const allResearch={'zh-hant':'全部研究',en:'All reports',ja:'すべてのレポート',ko:'전체 보고서',es:'Todos los informes'};

function ReportCard({report,locale,filters}:{report:Report;locale:Locale;filters:Filters}) {
 const t = researchEditionCopy[locale];
 const content = report.translations[locale];
 return <li className="edition-card">
  <div className="edition-meta"><span>{t.formats[report.format]}</span>
   {report.status === 'pilot' && <span className="edition-pilot">{t.pilot}</span>}
   {report.topic==='valuation'&&<span>{locale==='zh-hant'?'研究案例':'Case study'}</span>}
   <span>{report.topic==='valuation'?valueLabel(locale):t.topics[report.topic]}</span><span>{t.focuses[report.focus]}</span><span>{t.markets[report.market]}</span>
  </div>
  <h3><a id={'report-'+report.id} title={report.id===caseId?content.title:undefined} href={reportHref(locale,report.id,filters)} onClick={e=>{
   if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)history.replaceState({...history.state,reportFocus:e.currentTarget.id},'');
  }}>{report.id===caseId?caseHeading(locale):content.title}</a></h3>
  <p className="edition-date">{t.published} <DateValue day={report.publishedOn} locale={locale}/> · {t.dataDate} <DateValue day={report.asOf} locale={locale}/></p>
  <p>{report.id===caseId?caseSummary(locale):content.summary}</p>
 </li>;
}

function ResearchIndex({locale,filters,select}:{locale:Locale;filters:Filters;select:(filters:Filters)=>void}) {
 const t = researchEditionCopy[locale];
 const base = '/' + locale + '/reports/';
 const resultsHeading = useRef<HTMLHeadingElement>(null);
 const daily=filters.topic==='valuation'&&valueLocale(locale);
 const reports = matchingPublicResearchReports(locale,filters);
 useEffect(()=>{
  let frame=0;
  const restore=()=>{
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
    const id=location.hash.slice(1)||history.state?.reportFocus;
    if(!id||!/^report-[a-z0-9-]+$/.test(id))return;
    const card=document.getElementById(id);
    if(!card?.closest('.edition-card'))return;
    card.focus({preventScroll:true});
    const rect=card.getBoundingClientRect();
    if(rect.top<80||rect.bottom>innerHeight-90)card.scrollIntoView({block:'center'});
   });
  };
  restore();
  window.addEventListener('pageshow',restore);
  return ()=>{cancelAnimationFrame(frame);window.removeEventListener('pageshow',restore)};
 },[filters]);
 const totalPages = Math.max(1,Math.ceil(reports.length / researchReportPageSize));
 const pageNumber = filters.format ? Math.min(filters.page,totalPages) : 1;
 const visible=filters.format?reports.slice((pageNumber-1)*researchReportPageSize,pageNumber*researchReportPageSize):reports;
 const zh=locale==='zh-hant';
 const summary=[filters.topic==='valuation'?valueLabel(locale):t.topics[filters.topic],t.formats[filters.format],t.focuses[filters.focus],t.markets[filters.market],filters.symbol,filters.day].filter(Boolean).join(' · ');
 const options = <T extends string>(values:T[],labels:Record<T,string>) =>
  values.map(value => <option key={value} value={value}>{labels[value]}</option>);
 const href = (next:Filters) => base + researchReportQuery(next);
 function filter(next:Filters) {
  select(next);
  resultsHeading.current?.focus();
 }
 function navigate(event:MouseEvent<HTMLAnchorElement>,next:Filters) {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  filter(next);
 }
 function apply(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();
  filter(readResearchReportFilters(new URLSearchParams(Array.from(
   new FormData(event.currentTarget),([key,value]) => [key,String(value)],
  )).toString()));
 }
 return <>
  <header className="edition-hero">
   <h1>{daily?valueLabel(locale):t.title}</h1>
   {daily?<p>{locale==='zh-hant'?'同產業、營收相近、營益率相近及排除高倍數四組，各組盈餘與淨值估值折價均須達 30%。資料不足就暫停刊出。':'Four groups compare industry, sales, operating margin and a multiple limit. Every earnings and book value comparison must show a discount of at least 30%. We skip publication when evidence is insufficient.'}</p>:null}
  </header>
  <form className={'edition-filters'+(daily?' edition-filters--value':'')} key={researchReportQuery(filters)} action={base} onSubmit={apply}>
   <label>{t.topic}<select name="topic" defaultValue={filters.topic}><option value="">{t.all}</option>{valueLocale(locale)&&<option value="valuation">{valueLabel(locale)}</option>}{options(topicKeys,t.topics)}</select></label>
   <label>{t.symbol}<input name="symbol" type="search" maxLength={16} defaultValue={filters.symbol}/></label>
   <details className="qp-filter-more"><summary>{zh?'篩選':'Filters'} · {summary||t.all}</summary><div>
   <label>{t.format}<select name="format" defaultValue={filters.format}><option value="">{t.all}</option>{options(formatKeys,t.formats)}</select></label>
   <label>{t.focus}<select name="focus" defaultValue={filters.focus}><option value="">{t.all}</option>{options(focusKeys,t.focuses)}</select></label>
   <label>{t.market}<select name="market" defaultValue={filters.market}><option value="">{t.all}</option>{options(marketKeys,t.markets)}</select></label>
   <label>{t.anyDate}<input name="day" type="date" defaultValue={filters.day}/></label>
   </div></details>
   <div className="edition-filter-actions">
    <button className="btn primary" type="submit">{t.apply}</button>
    <a className="btn" href={base} onClick={event => navigate(event,emptyFilters)}>{t.clear}</a>
   </div>
  </form>
  <div className="edition-result-title">
   <h2 ref={resultsHeading} id="edition-result-title" tabIndex={-1}>{t.results}</h2>
   <span aria-live="polite">{reports.length} {locale==='en'&&reports.length===1?'report':t.count}</span>
  </div>
  {reports.length>0&&<div className="qp-result-count">{zh?'顯示':'Showing'} {visible.length} / {reports.length} · {zh?'最近發布':'Last published'} {reports[0].publishedOn}
   {summary&&<> · <a href={base} onClick={e=>navigate(e,emptyFilters)}>{allResearch[locale]}</a></>}
  </div>}
  {reports.length ? <ul className="edition-card-grid">
    {visible.map(report => <ReportCard key={report.id} report={report} locale={locale} filters={filters}/>)}
   </ul> : <p className="edition-empty">{t.empty}</p>}
  {filters.format && totalPages > 1 && <nav className="edition-pagination" aria-label={t.pagination}>
   {pageNumber>1 && <a href={href({...filters,page:pageNumber-1})} onClick={event => navigate(event,{...filters,page:pageNumber-1})}>← {t.previous}</a>}
   <span>{pageNumber} / {totalPages}</span>
   {pageNumber<totalPages && <a href={href({...filters,page:pageNumber+1})} onClick={event => navigate(event,{...filters,page:pageNumber+1})}>{t.next} →</a>}
  </nav>}

 </>;
}

function ReportChart({report,locale}:{report:Report;locale:Locale}) {
 const t = researchEditionCopy[locale];
 const content = report.translations[locale];
 const chart = report.chart;
 if (!chart || chart.points.length === 0) return null;
 const series = chart.points.map(point => point.value);
 const min = Math.min(0,...series);
 const max = Math.max(0,...series);
 const extent = max-min || 1;
 const zero = -min / extent * 100;
 const format = new Intl.NumberFormat(researchLocaleTags[locale],{maximumFractionDigits:12});
 const valueText = (value:number) => format.format(value)+(chart.unit==='%'?'%':'');
 const unit = content.unitLabel || chart.unit;
 const sources = new Map(report.sources.map((source,index) => [source.id,{source,number:index+1}]));
 const pointLabel = (point:{label:string},index:number) => content.pointLabels?.[index] || point.label;
 return <figure className="edition-chart" aria-labelledby="edition-chart-title">
  <h2 id="edition-chart-title">{content.chartTitle}</h2>
  <figcaption>
   <span className="edition-chart-unit">{unit}</span>
   <span>{content.chartCaption}</span>
   <span className="qp-chart-text">{chart.points.map((point,index)=>pointLabel(point,index)+' '+valueText(point.value)).join(' · ')}</span>
  </figcaption>
  <div className="edition-chart-bars" aria-hidden="true">
   {chart.points.map((point,index) => {
    const width = Math.abs(point.value)/extent*100;
    const start = point.value<0 ? zero-width : zero;
    return <div className="edition-chart-row" key={point.label}>
     <span>{pointLabel(point,index)}</span><strong>{valueText(point.value)}</strong>
     <span className="edition-chart-track"><span className="edition-chart-fill" style={{insetInlineStart:start+'%',width:width+'%'}}/></span>
    </div>;
   })}
   <div className="edition-chart-scale"><span>{valueText(min)}</span><span>{valueText(max)}</span></div>
  </div>
  <details className="edition-chart-details" open>
   <summary>{t.valueTable}</summary>
   <table>
    <caption>{content.chartTitle} · {unit}</caption>
    <thead><tr><th scope="col">{t.chartItem}</th><th scope="col">{t.chartValue}</th><th scope="col">{t.chartSource}</th></tr></thead>
    <tbody>{chart.points.map((point,index) => {
     const reference = sources.get(point.sourceId);
     return <tr key={point.label}>
      <th scope="row">{pointLabel(point,index)}</th><td>{valueText(point.value)}</td>
      <td>{reference ? <a href={'#source-'+reference.source.id} aria-label={t.chartSource+' '+reference.number+' · '+reference.source.name}>[{reference.number}]</a> : '–'}</td>
     </tr>;
    })}</tbody>
   </table>
  </details>
 </figure>;
}

function OfficialAnnouncementFigure({report,locale}:{report:Report;locale:Locale}) {
 const visual = reportAnnouncementVisual(report,locale);
 if (!visual) return null;
 const t = researchEditionCopy[locale];
 return <figure className="edition-chart edition-announcement" aria-labelledby="edition-announcement-title">
  <h2 id="edition-announcement-title">{visual.title}</h2>
  <dl className="edition-announcement-facts">
   {visual.items.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>
  <figcaption>
   <a href={'#source-'+visual.source.id}>{t.chartSource} · {visual.source.name.split(' · ')[0]}</a>
   <DateValue day={visual.source.publishedOn || visual.source.asOf} locale={locale}/>
  </figcaption>
 </figure>;
}

function ResearchDetail({report,locale,filters}:{report:Report;locale:Locale;filters:Filters}) {
 const t = researchEditionCopy[locale];
 const content = report.translations[locale];
 const instruments = [report.primary,...(report.related ?? [])].filter((listing):listing is MainListing => Boolean(listing));
 const [official,,same]=readingLinks(locale,reportHref(locale,report.id,emptyFilters),researchReportQuery(filters));
 const profile=report.primary&&listingLink(report.primary,locale);
 const zh=locale==='zh-hant';
 return <article className="edition-article">
  <a className="edition-back" href={'/'+locale+'/reports/'+researchReportQuery(filters)+(researchReportQuery(filters)?'#report-'+report.id:'')}>← {t.back}</a>
  <a className="edition-back-all" href={'/'+locale+'/reports/'}>{allResearch[locale]}</a>
  <header className="edition-hero">
   <div className="edition-meta">
    {report.status === 'pilot' && <span className="edition-pilot">{t.pilot}</span>}
    <span>{report.topic==='valuation'?valueLabel(locale):t.topics[report.topic]}</span><span>{t.formats[report.format]}</span><span>{t.focuses[report.focus]}</span>
   </div>
   <h1><span aria-current="page">{content.title}</span></h1>
   <p>{report.id===caseId?caseSummary(locale):content.summary}</p>
   <dl className="edition-article-meta">
    <div><dt>{t.market}</dt><dd>{t.markets[report.market]}</dd></div>
    <div><dt>{t.published}</dt><dd><DateValue day={report.publishedOn} locale={locale}/></dd></div>
    <div><dt>{t.dataDate}</dt><dd><DateValue day={report.asOf} locale={locale}/></dd></div>
   </dl>
  </header>
  {instruments.length>0 && <div className="edition-instruments">
   <strong>{t.related}</strong>
   {instruments.map(listing => {
    const label = listing.market + ' ' + listing.symbol;
    const link = listingLink(listing,locale);
    return link ? <a key={label} href={link.href} hrefLang={researchLocaleTags[link.language]}>
     {label}<PublicLinkLanguage locale={locale} language={link.language}/>
    </a> : <span key={label}>{label}</span>;
   })}
  </div>}
  {report.format==='flash' ? <OfficialAnnouncementFigure report={report} locale={locale}/> : <ReportChart report={report} locale={locale}/>}
  {content.sections.map(section => <section className="edition-prose" key={section.title}><h2>{section.title}</h2><p>{section.body}</p></section>)}
  <section className="edition-next"><h2>{t.nextCheck}</h2><p>{content.nextCheck}</p></section>
  <section className="edition-prose" aria-labelledby="edition-sources">
   <h2 id="edition-sources">{t.sources}</h2>
   <ul className="edition-sources">
    {report.sources.map(source => <li key={source.id} id={'source-'+source.id}>
     <a href={source.url} rel="noopener noreferrer">{source.name} ↗</a>
     {source.asOf && <p>{t.dataDate} <DateValue day={source.asOf} locale={locale}/></p>}
    </li>)}
   </ul>
  </section>
  <nav className="qp-edition-tabs">
   <a href={'/'+locale+'/reports/'+researchReportQuery(filters)+'#report-'+report.id}>← {t.back}</a>
   {report.primary&&<><a href={same}>{zh?'同標的研究':'Related reports'}</a>
   <a href={official}>{zh?'查看公告':'Disclosures'}</a>
   <a href={profile?.href||'/'+locale+'/search/?q='+encodeURIComponent(report.primary.symbol)}>{profile?(zh?'詳細資料':'Profile'):(zh?'搜尋':'Search')} {report.primary.symbol}</a></>}
  </nav>
 </article>;
}

export function PublicResearchEditions({locale,page}:{locale:Locale;page:string}) {
 const {filters,select} = useReportFilters();
 const report = findPublicResearchReport(page);
 return <ResearchShell locale={locale} page={page} filters={filters}>
  {report ? <ResearchDetail report={report} locale={locale} filters={filters}/>
   : <ResearchIndex locale={locale} filters={filters} select={select}/>}
 </ResearchShell>;
}
