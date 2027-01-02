import {readDeadline} from './read-deadline';
import {HistoricalNote,LookupInfo} from './reading-context';
import React, {useEffect, useState} from 'react';
import {findInstrument} from './instrument-catalog.mjs';
import {publishedNews} from './news-articles.mjs';
import {ARTICLE_ARCHIVE_PAGE_SIZE} from './article-archive-public.mjs';
import {NewsEditorialCover,newsEditorialCover} from './news-editorial-media';
import {issuerCalendarHref, selectFourMarketCalendarEvents, selectMarketCalendarEvents} from './public-market-calendar.mjs';
import {ARTICLE_TOPICS, articleDirectoryHref, articleReaderContext, articleResearchFocus, compareArticleFocus, latestEditorialEdition, matchingResearchArticles, newsReaderHref, readNewsReaderFilters} from './news-reader-state.mjs';
import {normalizeNewsKeyword, uniqueNewsSymbol} from './news-search.mjs';
import {localizeOfficialNewsEvent,matchesOfficialSourceLanguage} from './official-news-language.mjs';
import {OfficialNewsLanguageLabels} from './official-news-labels';
import {marketCalendarHref} from './market-calendar-panel';
import {trackCalendar} from './calendar-analytics.mjs';
import {publicText} from './public-locale-copy.mjs';
import {baselinePublicLocale,publicContentHref} from './public-language-coverage.mjs';
import {publicResearchReports,researchLocaleTags} from './research-edition-public.mjs';
import {homeResearchTopicIds} from './home-research-topics.mjs';
import {readingPublicLocale} from './localized-ui/scope.mjs';

export const featuredSymbols = ['NVDA', 'AMD', 'MSFT', '2330', 'TSM', 'IVV', 'VTI', 'QQQ', 'CIBR'];
const featureRank = (item:typeof publishedNews[number]) => Number('featured' in item && item.featured===true);

type CalendarEvent = {id:string; at:string|null; localDate:string; period:string|null; symbols:string[]; zone:string; source:string; title:{en:string; 'zh-hant':string}; url:string; urlZh?:string; articleId?:string; checkedOn?:string; upcoming:boolean};
type OfficialCalendarEvent = {id:string; startsAt:string|null; localDate:string; period:string|null; timeZone:string; status:string; title:{en:string; zh:string}; source:{name:string; url:string}};
type OfficialCalendarSource = {id:string; status:string; events:OfficialCalendarEvent[]};

const localeText=publicText;

function displayTime(at:string, locale:string, timeZone:string) {
 return new Intl.DateTimeFormat(researchLocaleTags[locale]||'en', {
  dateStyle:'medium', timeStyle:'short', timeZone,
 }).format(new Date(at));
}

function upcomingEvents({calendarSources,scope='all',symbol,articleId,profileMarket}:{
 calendarSources?:OfficialCalendarSource[]|null;scope?:'all'|'issuer'|'macro';symbol?:string;articleId?:string;profileMarket?:'US'|'TW'|'JP'|'KR';
}){
 const now=Date.now();
 const legacyEvents = selectMarketCalendarEvents({
  sources:calendarSources ?? [], scope, symbol, articleId, now,
 }) as CalendarEvent[];
 const additionalEvents = profileMarket&&symbol
  ? (selectFourMarketCalendarEvents({market:profileMarket,symbol,kind:'schedule',days:30,now}) as CalendarEvent[])
   .filter(event=>!legacyEvents.some(existing=>existing.id===event.id))
  : [];
 return [...legacyEvents,...additionalEvents].sort((a,b)=>(a.at??a.localDate).localeCompare(b.at??b.localDate));
}
export function NextAssetEvent({locale,symbol,market}:{locale:string;symbol:string;market:'US'|'TW'|'JP'|'KR'}){
 const event=upcomingEvents({symbol,profileMarket:market})[0];
 if(!event)return <>{localeText(locale,'No verified upcoming date','尚無已核對的日程')}</>;
 return <>{event.at?displayTime(event.at,locale,event.zone):event.localDate} · {localeText(locale,event.title.en,event.title['zh-hant'])}</>;
}
export function UpcomingMarketEvents({locale, symbol, articleId, profileMarket, scope='all', limit=3}:{
 locale:string; symbol?:string; articleId?:string; scope?:'all'|'macro'|'issuer'; limit?:number;
 profileMarket?:'US'|'TW'|'JP'|'KR';
}) {
 const [calendarSources, setCalendarSources] = useState<OfficialCalendarSource[]|null>(null);
 const [feedError, setFeedError] = useState(false);
 const [attempt,retry]=useState(0);
 const loadMacroFeed = !symbol && !articleId && scope!=='issuer';
 useEffect(() => {
  if (!loadMacroFeed) return;
  const controller = new AbortController();
  fetch('/api/official-portfolio-outlook-feed',{signal:readDeadline(controller.signal)})
   .then(async response => {
    if (!response.ok) throw Error(`Official calendar request failed: ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.sources) || data.sources.some(source=>!Array.isArray(source.events))) {
     throw Error('Invalid official calendar response');
    }
    if (!controller.signal.aborted){setCalendarSources(data.sources);setFeedError(false)}
   })
   .catch(() => {
    if (!controller.signal.aborted) setFeedError(true);
   });
  return () => controller.abort();
 },[loadMacroFeed,attempt]);

 const events=upcomingEvents({calendarSources,scope,symbol,articleId,profileMarket}).slice(0,limit);
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 const zoneNames:Record<string,string> = {
  'America/New_York':t('New York','紐約'),
  'Asia/Taipei':t('Taipei','台北'),
  'Asia/Tokyo':t('Tokyo','東京'),
  'Asia/Seoul':t('Seoul','首爾'),
 };
 return <div className="market-calendar">
  {events.length > 0 ? <ul>{events.map(event => {
   const title=t(event.title.en,event.title['zh-hant']);
   const titleLocale=title===event.title[baselinePublicLocale(locale)]?baselinePublicLocale(locale):locale;
   return <li key={event.id} id={`market-event-${event.id}`}>
   <div><h3 lang={researchLocaleTags[titleLocale]}>{title}</h3>
    <span>{event.period ? `${event.period} · ` : ''}{event.source}
     {event.checkedOn&&<> · {t('Checked','查核')} <time dateTime={event.checkedOn}>{event.checkedOn}</time></>}
    </span>
    {articleId&&!event.upcoming&&<small className="market-calendar-status">{t('Scheduled date or time has passed. Check the official outcome.','預定日程已過，結果請查閱官方公告。')}</small>}
   </div>
   {event.at ? <p><time dateTime={event.at}>{displayTime(event.at,locale,'Asia/Taipei')}</time> · {zoneNames['Asia/Taipei']}
    {zoneNames[event.zone]&&event.zone!=='Asia/Taipei'&&<><br/><time dateTime={event.at}>{displayTime(event.at,locale,event.zone)}</time> · {zoneNames[event.zone]}</>}
   </p> : <p><time dateTime={event.localDate}>{event.localDate}</time> · {zoneNames[event.zone]||event.zone}
    <br/>{event.articleId?t('Date as published','來源僅列日期'):t('Time to be announced','時間待定')}
   </p>}
   <div className="market-calendar-links">
    {safeSourceLink(event.url)&&<a href={locale==='zh-hant'?(event.urlZh||event.url):event.url}>{t('Official schedule','官方日程')} ↗</a>}
    {event.articleId&&!articleId&&<a href={publicContentHref(locale,`/news/${event.articleId}/#article-calendar`)}>{t('Read the analysis','閱讀解讀')} →</a>}
    {event.articleId&&!symbol&&!articleId&&<a href={publicContentHref(locale,`/assets/${event.symbols[0]}/`)}>{t('View the instrument','查看標的')} →</a>}
   </div>
  </li>;
  })}</ul> : <p>{t('No upcoming event is listed in this selection.','目前沒有列入本區的後續官方日程。')}</p>}
  {articleId&&events.some(event=>event.articleId&&event.upcoming)&&
   <a href={issuerCalendarHref(locale)}>{t('Open the issuer calendar','查看發行機構日程')} →</a>}
  {profileMarket&&symbol&&<a href={marketCalendarHref(locale,{market:profileMarket,type:'schedule',symbol})}
   onClick={()=>trackCalendar('open',{surface:'asset',market:profileMarket,type:'schedule',range:30})}>
   {t('View this instrument’s calendar','查看此標的日程')} →</a>}
  {loadMacroFeed&&(feedError||calendarSources?.some(source=>source.status!=='ok'))&&<p className="market-quiet">{t('Some schedules could not be refreshed. Check the original calendar for changes.','部分日程目前無法更新。改期以官方日曆為準。')}
   <button className="btn" type="button" onClick={()=>{setFeedError(false);retry(n=>n+1)}}>{t('Retry events','重試事件')}</button></p>}
 </div>;
}

const researchDirectory = [...publishedNews].sort((a,b) => b.published.localeCompare(a.published) ||
 compareArticleFocus(a,b) ||
 featureRank(b)-featureRank(a) ||
 b.updated.localeCompare(a.updated) || a.id.localeCompare(b.id));
type NewsFilters = ReturnType<typeof readNewsReaderFilters>;

export function DailyArticlePreview({locale,filters}:{locale:string;filters:NewsFilters}) {
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 const matches = matchingResearchArticles(researchDirectory,filters);
 const {day,articles} = latestEditorialEdition(matches);
 const items = (articles.length ? articles : matches).slice(0,2);
 const directory = articleDirectoryHref(locale,{...filters,researchPage:1});
 return <section id="stock-articles" className="news-results-section news-editorial-preview" aria-labelledby="daily-articles-heading">
  <div className="news-section-head">
   <div className="news-editorial-title">
    <h2 id="daily-articles-heading">{t('Latest articles','最新文章')}</h2>
    {day&&<p className="news-edition-date"><time dateTime={day}>{day}</time><span>{t(`${articles.length} ${articles.length===1?'article':'articles'}`,`${articles.length} 篇`)}</span></p>}
   </div>
   <a className="news-editorial-link" href={directory}>{t('All articles','全部文章')} <span aria-hidden="true">→</span></a>
  </div>
  {items.length ? <ArticleCards locale={locale} items={items} context={articleReaderContext(filters,{overview:true})} condensed showDate={!day}/> :
   <p className="market-quiet">{t('No articles match these filters.','沒有符合篩選條件的文章。')}</p>}
 </section>;
}

export function InvestmentResearchDirectory({locale, filters, onPage, articleIndex=false}:{locale:string; filters:NewsFilters; onPage:(page:number)=>void; articleIndex?:boolean}) {
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 const items = matchingResearchArticles(researchDirectory, filters)
  .filter(item=>!filters.newsTopic||homeResearchTopicIds(item).includes(filters.newsTopic));
 const listingCount = new Set(items.flatMap(item=>item.symbols)).size;
 const totalPages = Math.max(1,Math.ceil(items.length / ARTICLE_ARCHIVE_PAGE_SIZE));
 const page = Math.min(filters.researchPage,totalPages);
 const limit = ARTICLE_ARCHIVE_PAGE_SIZE * page;
 const start = articleIndex ? limit-ARTICLE_ARCHIVE_PAGE_SIZE : 0;
 const context = articleReaderContext({...filters,researchPage:page});
 function pageLink(next:number,label:string) {
  const target={...filters,researchPage:next};
  const href=articleIndex?articleDirectoryHref(locale,target,'#stock-articles'):newsReaderHref(locale,target,'#stock-articles');
  return <a className="btn" href={href} onClick={event=>{
   if (event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
   event.preventDefault();
   onPage(next);
  }}>{label}</a>;
 }
 return <>
  <p className="news-meta" role="status">{t(`${items.length} ${items.length===1?'article':'articles'}`,`${items.length} 篇文章`)}{listingCount>0&&t(` · ${listingCount} related ${listingCount===1?'listing':'listings'}`,` · ${listingCount} 個相關標的`)}</p>
  {items.length > 0 ? <ArticleCards locale={locale} items={items.slice(start,limit)} context={context}/>
   : <p>{t('No matching research articles. Try another ticker, name, or filter.','找不到符合的研究文章，請試用其他代號、名稱或篩選條件。')}</p>}
  {articleIndex&&totalPages>1&&<nav className="news-archive-pagination" aria-label={t('Article pages','文章頁次')}>
   {page>1&&pageLink(page-1,t('Previous page','上一頁'))}
   <span role="status">{t(`Page ${page} of ${totalPages}`,`第 ${page} / ${totalPages} 頁`)}</span>
   {page<totalPages&&pageLink(page+1,t('Next page','下一頁'))}
  </nav>}
  {!articleIndex&&page<totalPages&&pageLink(page+1,t('Show more articles','顯示更多文章'))}
 </>;
}

const articleCategoryLabels = {
 'stock-research': ['Stock research', '個股研究'],
 'fund-research': ['ETF research', 'ETF 研究'],
 'fund-analysis': ['ETF analysis', 'ETF 解讀'],
 'macro-analysis': ['Macro analysis', '總體經濟解讀'],
 'industry-analysis': ['Industry analysis', '產業分析'],
 'explainer': ['Explainer', '觀念解讀'],
} as const;

function ArticleCards({locale,items,context='',condensed=false,showDate=true}:{locale:string; items:typeof publishedNews; context?:string; condensed?:boolean; showDate?:boolean}) {
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 const readingLocale=readingPublicLocale(locale);
 const categoryLabel = (category:string) => {
  const [en,zh] = articleCategoryLabels[category as keyof typeof articleCategoryLabels] ?? ['Event analysis','事件解讀'];
  return t(en,zh);
 };
 return <ol className="news-story-list">{items.map((item,index)=>{
  const content=item[readingLocale]??item[locale];
  const focus=articleResearchFocus(item);
  const observed='observed' in item?item.observed:undefined;
  const dataDate=focus ? observed : undefined;
  const publicationDate=showDate&&(!condensed||!dataDate)&&item.published!==dataDate;
  const cover=index<(condensed?1:3)?newsEditorialCover(item,locale):null;
  const lead=index===0&&cover;
  return <li className="news-story-row" key={item.id}>
   <article className={cover?`news-story-with-image news-story-with-image--${lead?'lead':'thumbnail'}`:undefined}>
    <div>
     <h3><a href={`/${locale}/news/${item.id}/${context}`}>{content.title}</a></h3>
     <HistoricalNote item={item} locale={locale}/>
     {(!condensed||index===0||focus)&&<p className="news-story-meta">
      {item.symbols.length>0&&<span>{item.symbols.join(' · ')}</span>}
      <span className={focus?'news-focus-label':undefined}>{focus?ARTICLE_TOPICS[focus][locale==='zh-hant'?1:0]:categoryLabel(item.category)}</span>
      {dataDate&&<span>{t('Data through','資料截至')} <time dateTime={dataDate}>{dataDate}</time></span>}
      {publicationDate&&<span>{dataDate&&t('Published ','發布 ')}<time dateTime={item.published}>{item.published}</time></span>}
     </p>}
     {index===0&&(!condensed||lead)&&<p className="news-story-summary">{content.summary}</p>}
    </div>
    {cover&&<NewsEditorialCover image={cover} priority={Boolean(lead)}/>}
   </article>
  </li>;
 })}</ol>;
}

export function InstrumentLinks({locale,symbols}:{locale:string;symbols:readonly string[]}) {
 const profiles = symbols.map(findInstrument).filter(Boolean);
 if (!profiles.length) return null;
 return <ul className="market-symbols" aria-label={localeText(locale,'Related instruments','相關標的')}>
  {profiles.map(asset => <li key={asset.symbol}><a href={publicContentHref(locale,`/assets/${asset.symbol}/`)}>{asset.symbol}</a></li>)}
 </ul>;
}

type CompanyEvent = {
 id:string; symbols:string[]; kind:string; titles:{en:string; zh:string}; publishedOn:string|null;
 firstSeenAt?:string; publishedAt:string|null; eventOn:string|null; url:string; source:string; lookupRequired?:boolean; market?:string;
};
type SourceState = {id:string; name?:string; market?:string; symbols?:string[]; status?:string; checkedAt?:string|null; lastSuccessfulAt?:string|null};
type CompanyFeed = {
 events:CompanyEvent[]; status:'ready'|'partial'|'unavailable'; checkedAt:string|null;
 lastSuccessfulAt?:string|null; reason?:string; sourceStates?:SourceState[]; hasMore?:boolean; nextOffset?:number|null;
 archiveMode?:'legacy';
};
type ArchiveProps = {filters:NewsFilters; setOffset:(offset:number)=>void};

async function loadCompanyNews(query:string|URLSearchParams,signal:AbortSignal):Promise<CompanyFeed> {
 const response=await fetch(`/api/public-company-news?${query}`,{signal:readDeadline(signal)});
 if(!response.ok) throw Error(`Official company news request failed: ${response.status}`);
 const feed=await response.json();
 if(!Array.isArray(feed.events)) throw Error('Invalid company news response');
 return feed;
}

function localizedHeadline(event:CompanyEvent,locale:string) {
 const item=localizeOfficialNewsEvent(event,baselinePublicLocale(locale));
 return Boolean(item.title&&item.status!=='pending');
}

function safeSourceLink(value:string|null|undefined) {
 if (!value) return null;
 try {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
 } catch {
  return null;
 }
}

function timestamp(value:string|null|undefined, locale:string) {
 return value && Number.isFinite(Date.parse(value)) ? displayTime(value,locale,'Asia/Taipei') : null;
}

function sourceStatus(value:string|undefined, locale:string) {
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 if (value === 'ok' || value === 'ready') return t('Current','已更新');
 if (value === 'partial' || value === 'stale') return t('Partial or delayed','部分或延遲');
 if (value === 'pending') return t('Awaiting first check','等待首次查核');
 return t('Unavailable','無法取得');
}

export function PublicCompanyNews({locale,symbol,limit=6,archive,compact=false,showPaging=true,localizedOnly=false}:{locale:string;symbol?:string;limit?:number;archive?:ArchiveProps;compact?:boolean;showPaging?:boolean;localizedOnly?:boolean}) {
 const [request,setRequest] = useState<{key:string; data:CompanyFeed; loadingMore?:boolean}|null>(null);
 const [retry,setRetry] = useState(0);
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 const params = new URLSearchParams({limit:String(localizedOnly?Math.max(limit,18):limit)});
 const filter = archive?.filters;
 const exactSymbol = symbol || uniqueNewsSymbol(filter?.q);
 if (exactSymbol) params.set('symbol',exactSymbol);
 if (filter) {
  if (!exactSymbol && filter.q) params.set('q',normalizeNewsKeyword(filter.q));
  for (const key of ['market','theme','from','to','sourceLanguage'] as const) {
   if (filter[key]) params.set(key,filter[key]);
  }
  if (filter.offset) params.set('offset',String(filter.offset));
 }
 const query = params.toString();
 const key = `${query}:${retry}:${localizedOnly?locale:'archive'}`;
 const activeRequest = request?.key === key ? request : null;
 const feed = activeRequest?.data;
 useEffect(() => {
  const controller = new AbortController();
  loadCompanyNews(query,controller.signal)
   .then(async data => {
    if(controller.signal.aborted) return;
    const next=new URLSearchParams(query);
    const nextOffset=data.nextOffset;
    const loadingMore=localizedOnly&&data.hasMore===true&&typeof nextOffset==='number'&&Number.isInteger(nextOffset)&&
     nextOffset>Number(next.get('offset')??0)&&nextOffset<=10000&&data.events.filter(event=>localizedHeadline(event,locale)).length<limit;
    setRequest({key,data,loadingMore});
    if(!loadingMore) return;
    next.set('offset',String(nextOffset));
    const additional=await loadCompanyNews(next,controller.signal).catch(()=>null);
    if(controller.signal.aborted) return;
    const events=[...new Map([...data.events,...(additional?.events??[])].map(event=>[event.id,event])).values()];
    setRequest({key,data:{...data,events}});
   })
   .catch(() => {
    if (!controller.signal.aborted) setRequest({key,data:{events:[],status:'unavailable',checkedAt:null}});
   });
  return () => controller.abort();
 },[key,query,limit,locale,localizedOnly]);

 if (!feed) return <p className="market-quiet" role="status">{t('Checking official company updates…','正在查詢官方公司公告…')}</p>;
 if (feed.reason === 'not-covered') return <p className="market-quiet">{t('Automated announcement coverage is not configured for this instrument.','這個標的的官方公告尚未納入自動更新。')}</p>;
 if (feed.reason === 'source-language-mismatch') return <p className="market-quiet" role="status">{t('No announcements match the selected original language in this market.','此市場沒有符合所選原文語言的公告。')}</p>;
 if (feed.reason === 'archive-filter-unavailable') {
  const recent = {...readNewsReaderFilters(),q:exactSymbol??'',group:filter?.group??'official'};
  return <div className="market-quiet" role="status">
   <p>{t('The saved archive supports recent announcements by ticker. Advanced filters will be available after the archive update.','目前可依股票代號查看已存的近期公告。進階篩選將在公告庫更新後開放。')}</p>
   <a className="btn" href={newsReaderHref(locale,recent,'#official-company-updates')}>{t('Show recent announcements','查看近期公告')}</a>
  </div>;
 }
 const latestCheck = timestamp(feed.checkedAt,locale);
 const published=(event:CompanyEvent)=>Date.parse(event.publishedAt||event.publishedOn||'')||0;
 const events=compact&&!showPaging?[...feed.events].sort((a,b)=>published(b)-published(a)):feed.events;
 const seenIds=new Set<string>();
 const uniqueEvents=events.filter(event=>{
  if(!event.id)return true;
  if(seenIds.has(event.id))return false;
  seenIds.add(event.id);return true;
 });
 const headlines = uniqueEvents.map(event=>({event,...localizeOfficialNewsEvent(event,baselinePublicLocale(locale))}))
  .filter(item=>item.title&&matchesOfficialSourceLanguage(item.originalLanguage,filter?.sourceLanguage)&&(!localizedOnly||item.status!=='pending')).slice(0,limit);
 const hasPendingHeadlines=localizedOnly&&feed.events.length>0&&!headlines.length;
 const requiresLookup=(event:CompanyEvent,href:string|null)=>Boolean(href&&(
  new URL(href).hostname==='mops.twse.com.tw'||(event.lookupRequired&&href===safeSourceLink(event.url))
 ));
 const successful = timestamp(feed.lastSuccessfulAt,locale);
 const typeLabels:Record<string,string> = {
  filing:'SEC', 'fund-filing':t('ETF filing','ETF 申報'), 'monthly-revenue':t('Monthly revenue','月營收'),
  announcement:t('Company announcement','公司公告'),
  'fund-notice':t('ETF issuer disclosure','ETF 發行人公告'),
  'fund-calendar':t('ETF ex-dividend schedule','ETF 除息預告'),
 };
 const lookupInfo=(event:CompanyEvent,title:string,href:string|null)=><>
  {event.firstSeenAt&&<small>{t('First recorded','首次收錄')} {timestamp(event.firstSeenAt,locale)} · {t('Taipei','台北')}</small>}
  {requiresLookup(event,href)&&<LookupInfo locale={locale} values={[event.symbols.join(' / '),event.publishedOn||'',typeLabels[event.kind]||event.kind,title]}/>}
 </>;
 // Associate only a direct source with a matching disclosure day.
 const related=(event:CompanyEvent,href:string|null)=>{
  if(!href||requiresLookup(event,href)||!event.publishedOn||new URL(href).pathname==='/')return null;
  const language=readingPublicLocale(locale);
  const summaries=publicResearchReports(language).filter(r=>r.status==='published'&&r.sources.some(s=>s.url===href&&s.publishedOn===event.publishedOn));
  const articles=publishedNews.filter(a=>'disclosed' in a&&a.disclosed===event.publishedOn&&a.sources?.some(s=>s.url===href||'urlZh' in s&&s.urlZh===href));
  return !summaries.length&&!articles.length?null:<div className="qp-related">
   {summaries.map(r=><a key={r.id} href={'/'+language+'/reports/'+r.id+'/'}>{r.format==='flash'?t('News brief','快訊整理'):t('Research report','研究報告')} →</a>)}
   {articles.map(a=><a key={a.id} href={'/'+language+'/news/'+a.id+'/'}>{t('Editorial article','編輯文章')} →</a>)}
  </div>;
 };
 const hasPrevious = (filter?.offset ?? 0) > 0;
 const hasNext = Boolean(feed.hasMore && feed.nextOffset != null && feed.nextOffset > (filter?.offset ?? 0));
 const sourceNames:Record<string,string> = {
  'twse-etf-calendar':t('TWSE ETF distribution calendar','證交所 ETF 除息預告'),
  'twse-etf-announcements':t('TWSE ETF issuer announcements','證交所 ETF 發行人公告'),
 };
 const sourceDetails = archive&&<div className="official-archive-status">
   <p role="status"><strong>{t('Source status','來源狀態')} · {sourceStatus(feed.status,locale)}</strong>
   {latestCheck&&<span>{t('Last checked','最近查核')} {latestCheck} · {t('Taipei','台北')}</span>}
   {successful&&<span>{t('Last successful retrieval','最近成功擷取')} {successful} · {t('Taipei','台北')}</span>}</p>
   {Boolean(feed.sourceStates?.length)&&<details><summary>{t('Source details','各來源查核明細')}</summary><ul>{feed.sourceStates!.map(source=><li key={source.id}>{source.name || sourceNames[source.id] || (source.market === 'TW' ? 'TWSE' : 'SEC EDGAR')} · {source.symbols?.join(', ') || source.id} · {sourceStatus(source.status,locale)}{timestamp(source.lastSuccessfulAt,locale)?' · '+timestamp(source.lastSuccessfulAt,locale):''}</li>)}</ul></details>}
  </div>;
 return <>
  {compact ? <>
    {feed.status==='partial'&&<p className="news-source-summary" role="status">{t('Some sources are delayed · showing saved records','部分來源延遲 · 顯示已收錄紀錄')}</p>}
   </> : <>
    {sourceDetails}
    {feed.archiveMode==='legacy'&&feed.status!=='unavailable' ? <p className="market-quiet">{t('Showing recent announcements saved in the official archive.','目前顯示公告庫已存的近期紀錄。')}</p>
     : feed.status==='partial'&&<p className="market-quiet">{t('Showing available records from selected official sources.','以下為目前取得的部分官方來源紀錄。')}</p>}
  </>}
  {feed.status === 'unavailable' && <div className="market-quiet" role="status">
   <p>{t('The official company feed is temporarily unavailable.','目前無法讀取公司公告資料。')}</p>
   <button className="btn" type="button" onClick={()=>setRetry(count=>count+1)}>{t('Retry','重試')}</button>
  </div>}
  {!headlines.length ? feed.status !== 'unavailable' && <p className="market-quiet">{activeRequest?.loadingMore
   ?t('Checking more official updates…','正在查詢更多官方公告…')
   :hasPendingHeadlines
   ?t('Headlines in this language are pending review. See the official announcements for the originals.','這個篩選範圍的標題譯文待核對，可先到官方公告查看原文。')
   :t('No official update for this selection in the available records.','目前可查的資料沒有這個篩選範圍的公告。')}</p> : compact ?
   <ol className="news-story-list">{headlines.map(({event,title,summary,status,displayedTitleLanguage,originalLanguage,originalUrl},index)=>{
    const href=safeSourceLink(originalUrl);
    const date=timestamp(event.publishedAt,locale);
    return <li className="news-story-row" key={event.id}><article>
     <h3 lang={displayedTitleLanguage}>{href?<a href={href} hrefLang={originalLanguage??undefined}>{title}</a>:title}</h3>
     <p className="news-story-meta">
      {event.symbols.map(item=>findInstrument(item)?<a key={item} href={publicContentHref(locale,`/assets/${item}/`)}>{item}</a>:<span key={item}>{item}</span>)}
      <span>{event.source}</span>
      <OfficialNewsLanguageLabels locale={locale} originalLanguage={originalLanguage} status={status}/>
      {(date||event.publishedOn)&&<time dateTime={event.publishedAt||event.publishedOn!}>{date||event.publishedOn}{date&&t(' · Taipei',' · 台北')}</time>}
      {requiresLookup(event,href)&&<span>{t('Look up on MOPS','到觀測站查詢')}</span>}
     </p>
     {lookupInfo(event,title,href)}{related(event,href)}
     {!localizedOnly&&index===0&&summary&&<p className="news-story-summary" lang={researchLocaleTags[baselinePublicLocale(locale)]}>{summary}</p>}
    </article></li>;
   })}</ol> :
   <div className="market-update-grid">{headlines.map(({event,title,summary,status,displayedTitleLanguage,originalLanguage,originalUrl}) => {
    const href = safeSourceLink(originalUrl);
    const published = timestamp(event.publishedAt,locale);
    const market = event.market === 'TW' ? t('Taiwan','台灣') : event.market === 'US' ? t('United States','美國') : '';
    return <article className="market-update-card" key={event.id}>
     <small>{[market,typeLabels[event.kind],event.source].filter(Boolean).join(' · ')}</small>
     <h3 lang={displayedTitleLanguage}>{title}</h3>
     <p className="news-story-meta"><OfficialNewsLanguageLabels locale={locale} originalLanguage={originalLanguage} status={status}/></p>
     {summary&&<p lang={researchLocaleTags[baselinePublicLocale(locale)]}>{summary}</p>}
     <p className="market-quiet">{event.kind==='fund-calendar'?t('First recorded','首次收錄'):t('Source publication date','來源公布日')} · {event.publishedOn ? <time dateTime={event.publishedOn}>{event.publishedOn}</time> : t('Date unavailable','日期未提供')}
      {published&&<><br/><time dateTime={event.publishedAt!}>{published}</time> · {t('Taipei','台北')}</>}</p>
     {event.eventOn&&event.eventOn!==event.publishedOn&&<small>{t('Event / reporting date','事件／報告日期')} · <time dateTime={event.eventOn}>{event.eventOn}</time></small>}
     <InstrumentLinks locale={locale} symbols={event.symbols}/>
     {lookupInfo(event,title,href)}{related(event,href)}
     {href && <a href={href} hrefLang={originalLanguage??undefined}>{requiresLookup(event,href) ? t('Look up on MOPS','到觀測站查詢') : t('Official source','查看官方來源')} ↗</a>}
    </article>;
   })}</div>}
  {!compact&&feed.events.some(event=>event.source==='TWSE / MOPS' || event.url.includes('mops.twse.com.tw')) && <p className="market-quiet">
   {t('Taiwan disclosure source','台股重大訊息來源')} · <a href="https://data.gov.tw/dataset/18415">{t('Securities and Futures Bureau, daily listed-company disclosures','金管會證期局「上市公司每日重大訊息」')}</a> · <a href="https://data.gov.tw/license">{t('Government Open Data License, v1.0','政府資料開放授權條款 v1.0')}</a>
  </p>}
  {archive&&showPaging&&(hasPrevious||hasNext)&&<nav className="news-archive-pagination" aria-label={t('Announcement pages','公告頁次')}>
   <button className="btn" type="button" disabled={!hasPrevious} onClick={()=>archive.setOffset(Math.max(0,archive.filters.offset-limit))}>{t('Previous announcements','上一頁公告')}</button>
   <span>{t('Page','第')} {Math.floor(archive.filters.offset/limit)+1} {locale==='zh-hant'?'頁':''}</span>
   <button className="btn" type="button" disabled={!hasNext} onClick={()=>archive.setOffset(feed.nextOffset!)}>{t('Next announcements','下一頁公告')}</button>
  </nav>}
  {compact&&archive&&<details className="news-source-fold news-feed-sources"><summary>{t('Source status and checks','來源狀態與查核')}</summary>{sourceDetails}
   {Boolean(feed.sourceStates?.some(source=>source.id==='twse-etf-calendar'))&&<p className="market-quiet"><a href="https://data.gov.tw/dataset/89748">{t('Taiwan ETF ex-dividend schedule','台灣 ETF 除息預告資料')}</a></p>}
   {feed.events.some(event=>event.source==='TWSE / MOPS'||event.url.includes('mops.twse.com.tw'))&&<p className="market-quiet"><a href="https://data.gov.tw/dataset/18415">{t('Daily Taiwan listed-company disclosures','上市公司每日重大訊息')}</a> · <a href="https://data.gov.tw/license">{t('Government Open Data License v1.0','政府資料開放授權條款 v1.0')}</a></p>}
  </details>}
 </>;
}
