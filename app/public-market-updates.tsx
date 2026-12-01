import React, {useEffect, useState} from 'react';
import {findInstrument, instrumentHref} from './instrument-catalog.mjs';
import {publishedNews, stockArticles} from './news-articles.mjs';
import {calendar} from './research-path-data.mjs';

export const featuredSymbols = ['NVDA', 'AMD', 'MSFT', '2330', 'TSM', 'IVV', 'VTI', 'QQQ', 'CIBR'];

const tsmcRevenueDates = [
 {at:'2026-12-10T05:30:00Z', period:'2026-11'},
 {at:'2027-01-08T05:30:00Z', period:'2026-12'},
].map(({at, period}) => ({
 id:`tsmc-revenue-${period}`, at, localDate:at.slice(0,10), period, symbols:['2330','TSM'], zone:'Asia/Taipei', source:'TSMC IR',
 title:{en:'TSMC monthly revenue', 'zh-hant':'台積電月營收'},
 url:'https://investor.tsmc.com/english/financial-calendar',
 urlZh:'https://investor.tsmc.com/chinese/financial-calendar',
}));

type CalendarEvent = {id:string; at:string|null; localDate:string; period:string|null; symbols:string[]; zone:string; source:string; title:{en:string; 'zh-hant':string}; url:string; urlZh?:string};
type OfficialCalendarEvent = {id:string; startsAt:string|null; localDate:string; period:string|null; timeZone:string; status:string; title:{en:string; zh:string}; source:{name:string; url:string}};
type OfficialCalendarSource = {id:string; status:string; events:OfficialCalendarEvent[]};
const backupMarketCalendar:CalendarEvent[] = calendar.map(event => ({...event, localDate:event.at.slice(0,10), symbols:[]}));

const localeText = (locale:string, en:string, zh:string) => locale === 'zh-hant' ? zh : en;

function displayTime(at:string, locale:string, timeZone:string) {
 return new Intl.DateTimeFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-US', {
  dateStyle:'medium', timeStyle:'short', timeZone,
 }).format(new Date(at));
}

export function UpcomingMarketEvents({locale, symbol, limit=3}:{locale:string; symbol?:string; limit?:number}) {
 const [calendarSources, setCalendarSources] = useState<OfficialCalendarSource[]|null>(null);
 const [feedError, setFeedError] = useState(false);
 useEffect(() => {
  if (symbol) return;
  const controller = new AbortController();
  fetch('/api/official-portfolio-outlook-feed',{signal:controller.signal})
   .then(async response => {
    if (!response.ok) throw Error(`Official calendar request failed: ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.sources)) throw Error('Invalid official calendar response');
    if (!controller.signal.aborted) setCalendarSources(data.sources);
   })
   .catch(() => {
    if (!controller.signal.aborted) setFeedError(true);
   });
  return () => controller.abort();
 },[symbol]);

 const now = Date.now();
 const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(now);
 const officialEvents:CalendarEvent[] = (calendarSources || []).flatMap(source=>source.events)
  .filter(event=>['scheduled','time-tbd','rescheduled'].includes(event.status))
  .map(event=>({id:event.id,at:event.startsAt,localDate:event.localDate,period:event.period,zone:event.timeZone,symbols:[],source:event.source.name,url:event.source.url,title:{en:event.title.en,'zh-hant':event.title.zh}}));
 const usingFallback=!symbol&&!calendarSources?.some(source=>source.id==='us-bls'&&source.status==='ok');
 const events = [...tsmcRevenueDates,...officialEvents,...(usingFallback?backupMarketCalendar:[])]
  .filter(event => (event.at ? Date.parse(event.at)>now : event.localDate>=today) && (!symbol || event.symbols.includes(symbol)))
  .sort((a,b) => (a.at||a.localDate).localeCompare(b.at||b.localDate)).slice(0,limit);
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 return <div className="market-calendar">
  {events.length > 0 ? <ul>{events.map(event => <li key={event.id}>
   <div><h3>{event.title[locale]}</h3><span>{event.period ? `${event.period} · ` : ''}{event.source}</span></div>
   {event.at ? <p><time dateTime={event.at}>{displayTime(event.at,locale,'Asia/Taipei')}</time> · {t('Taipei','台北')}
    {event.zone === 'America/New_York' && <><br/><time dateTime={event.at}>{displayTime(event.at,locale,event.zone)}</time> · {t('New York','紐約')}</>}
   </p> : <p><time dateTime={event.localDate}>{event.localDate}</time> · {event.zone === 'America/New_York'?t('New York','紐約'):t('Taipei','台北')}<br/>{t('Time to be announced','時間待定')}</p>}
   {safeSourceLink(event.url)&&<a href={locale==='zh-hant'?(event.urlZh||event.url):event.url}>{t('Official schedule','官方日程')} ↗</a>}
  </li>)}</ul> : <p>{t('No upcoming release is listed in this selection.','目前沒有列入本區的後續發布日程。')}</p>}
  {!symbol&&(feedError||calendarSources?.some(source=>source.status!=='ok'))&&<p className="market-quiet">{t('Some schedules could not be refreshed. Check the original calendar for changes.','部分日程目前無法更新。改期以官方日曆為準。')}</p>}
 </div>;
}

export function EditorialCards({locale, symbol, limit=3}:{locale:string; symbol?:string; limit?:number}) {
 const items = publishedNews.filter(item => symbol ? item.symbols?.includes(symbol) : item.category !== 'stock-research')
  .sort((a,b) => b.published.localeCompare(a.published)).slice(0,limit);
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 if (!items.length) return <p className="market-quiet">{symbol ? t('No editorial article for this instrument yet.','這個標的目前沒有原創解讀。') : t('New editorial articles will appear here.','新的編輯文章將刊登於此。')}</p>;
 return <ArticleCards locale={locale} items={items}/>;
}

const initialArticleCount = 9;
const researchDirectory = [...stockArticles].sort((a,b) => a.symbols[0].localeCompare(b.symbols[0]));

export function StockArticleDirectory({locale, initialSymbol = 'all'}:{locale:string; initialSymbol?:string}) {
 return <StockArticleResults key={initialSymbol} locale={locale} initialSymbol={initialSymbol}/>;
}

function StockArticleResults({locale, initialSymbol}:{locale:string; initialSymbol:string}) {
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 const [query, setQuery] = useState(initialSymbol === 'all' ? '' : initialSymbol);
 const [limit, setLimit] = useState(initialArticleCount);
 const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 const exact = query.trim().toUpperCase();
 const exactMatches = researchDirectory.filter(item => item.symbols.includes(exact));
 const items = exactMatches.length ? exactMatches : researchDirectory.filter(item => {
  const identity = item.symbols.map(symbol => {
   const stock = findInstrument(symbol);
   return `${symbol} ${stock?.name ?? ''} ${stock?.aliases ?? ''}`;
  });
  const searchable = [...identity, item.en.title, item['zh-hant'].title].join(' ').toLowerCase();
  return words.every(word => searchable.includes(word));
 });

 return <>
  <div className="news-filters research-directory-filters">
   <label>{t('Search stock articles','搜尋個股文章')}
    <input type="search" value={query} maxLength={100} placeholder={t('Try NVDA, Workday or TSMC','輸入輝達、Workday 或 2330')}
     onChange={event => { setQuery(event.target.value); setLimit(initialArticleCount); }}/>
   </label>
   {query && <button className="btn" type="button" onClick={() => {setQuery(''); setLimit(initialArticleCount);}}>{t('Clear search','清除搜尋')}</button>}
  </div>
  <p className="news-meta" role="status">{t(`${items.length} articles`,`${items.length} 篇文章`)}</p>
  {items.length > 0 ? <ArticleCards locale={locale} items={items.slice(0,limit)}/>
   : <p>{t('No matching stock articles. Try a ticker or company name.','找不到符合的個股文章，請試用代號或公司名。')}</p>}
  {limit < items.length && <button type="button" className="btn" onClick={() => setLimit(count => count + initialArticleCount)}>{t('Show more articles','顯示更多文章')}</button>}
 </>;
}

function ArticleCards({locale,items}:{locale:string; items:typeof publishedNews}) {
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 return <div className="market-update-grid">{items.map(item => <article className="market-update-card" key={item.id}>
  <small>{item.category==='stock-research'?t('Stock research','個股研究'):t('Event analysis','事件解讀')} · <time dateTime={item.published}>{item.published}</time></small>
  <h3><a href={`/${locale}/news/${item.id}/`}>{item[locale].title}</a></h3>
  <p>{item[locale].summary}</p>
  <InstrumentLinks locale={locale} symbols={item.symbols || []}/>
 </article>)}</div>;
}

export function InstrumentLinks({locale,symbols}:{locale:string;symbols:readonly string[]}) {
 const profiles = symbols.map(findInstrument).filter(Boolean);
 if (!profiles.length) return null;
 return <ul className="market-symbols" aria-label={localeText(locale,'Related instruments','相關標的')}>
  {profiles.map(asset => <li key={asset.symbol}><a href={instrumentHref(locale,asset.symbol)}>{asset.symbol}</a></li>)}
 </ul>;
}

type CompanyEvent = {
 id:string; symbols:string[]; kind:string; titles:{en:string; zh:string}; publishedOn:string|null;
 publishedAt:string|null; eventOn:string|null; url:string; source:string; lookupRequired?:boolean;
};
type CompanyFeed = {events:CompanyEvent[]; status:'ready'|'partial'|'unavailable'; checkedAt:string|null; reason?:string};

function safeSourceLink(value:string) {
 try {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
 } catch {
  return null;
 }
}

export function PublicCompanyNews({locale,symbol,limit=6}:{locale:string;symbol?:string;limit?:number}) {
 const [feed,setFeed] = useState<CompanyFeed|null>(null);
 const t = (en:string, zh:string) => localeText(locale, en, zh);
 useEffect(() => {
  const controller = new AbortController();
  const params = new URLSearchParams({limit:String(limit)});
  if (symbol) params.set('symbol',symbol);
  setFeed(null);
  fetch(`/api/public-company-news?${params}`,{signal:controller.signal})
   .then(async response => {
    if (!response.ok) throw Error(`Official company news request failed: ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data.events)) throw Error('Invalid company news response');
    if (!controller.signal.aborted) setFeed(data);
   })
   .catch(() => {
    if (!controller.signal.aborted) setFeed({events:[],status:'unavailable',checkedAt:null});
   });
  return () => controller.abort();
 },[symbol,limit]);

 if (!feed) return <p className="market-quiet" role="status">{t('Checking official company updates…','正在查詢官方公司公告…')}</p>;
 if (feed.reason === 'not-covered') return <p className="market-quiet">{t('Automated announcement coverage is not configured for this instrument.','這個標的的官方公告尚未納入自動更新。')}</p>;
 if (feed.status === 'unavailable') return <p className="market-quiet" role="status">{t('The official company feed is temporarily unavailable.','目前無法讀取公司公告資料。')}</p>;
 return <>
  {feed.status === 'partial' && <p className="market-quiet">{t('Showing available records from selected official sources.','以下為目前取得的部分官方來源紀錄。')}</p>}
  {!feed.events.length ? <p className="market-quiet">{t('No official update for this selection in the available records.','目前可查的資料沒有這個篩選範圍的公告。')}</p> :
   <div className="market-update-grid">{feed.events.map(event => {
    const href = safeSourceLink(event.url);
    const title = locale === 'zh-hant' ? event.titles.zh || event.titles.en : event.titles.en || event.titles.zh;
    const at = event.publishedAt ? new Date(event.publishedAt) : null;
    const dated = at && !Number.isNaN(at.valueOf());
    return <article className="market-update-card" key={event.id}>
     <small>{event.source} · {dated ? <time dateTime={event.publishedAt!}>{displayTime(event.publishedAt!,locale,'Asia/Taipei')} · {t('Taipei','台北')}</time> : event.publishedOn ? <time dateTime={event.publishedOn}>{event.publishedOn}</time> : t('Release date unavailable','發布日期未提供')}</small>
     <h3>{title}</h3>
     <InstrumentLinks locale={locale} symbols={event.symbols}/>
     {href && <a href={href}>{event.lookupRequired || new URL(href).hostname.endsWith('.twse.com.tw') ? t('Look up on MOPS','查公開資訊觀測站') : t('Official source','查看官方來源')} ↗</a>}
    </article>;
   })}</div>}
  {feed.events.some(event=>event.source.toLowerCase().includes('twse') || event.url.includes('mops.twse.com.tw')) && <p className="market-quiet">
   {t('Taiwan disclosure source','台股重大訊息來源')} · <a href="https://data.gov.tw/dataset/18415">{t('Securities and Futures Bureau, daily listed-company disclosures','金管會證期局「上市公司每日重大訊息」')}</a> · <a href="https://data.gov.tw/license">{t('Government Open Data License, v1.0','政府資料開放授權條款 v1.0')}</a>
  </p>}
 </>;
}
