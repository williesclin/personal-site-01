import {readDeadline} from './read-deadline';
import {LookupInfo} from './reading-context';
import {useEffect,useId,useState} from 'react';
import {AssetScenarios} from './asset-scenarios.tsx';
import {useMemberAccess} from './use-member-access';
import {findInstrument,findPublicInstrument} from './instrument-catalog.mjs';
import {publishedNews} from './news-articles.mjs';
import {researchEditionCatalog} from './research-edition-catalog.mjs';
import {NEWS_PERIODS, articleAssetContext, articleSearchCopy, newsReaderHref, readNewsReaderFilters} from './news-reader-state.mjs';
import {memberNewsArchiveGaps, normalizeNewsKeyword, uniqueNewsSymbol} from './news-search.mjs';
import {localizeOfficialNewsEvent} from './official-news-language.mjs';
import {OfficialNewsLanguageLabels} from './official-news-labels';
import {useNewsFollows} from './public-engagement';
import {loginHref} from './return-path.mjs';
import {memberPublicHref,memberPublicLink,memberPublicLocale,workspaceHref,workspaceLanguages,workspaceLanguageTag} from './workspace-locale.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';
import './member-news-feed.css';

type Group = 'held'|'watch'|'following';
type Listing = {symbol:string;market:string;groups:Group[]};
type Event = {
 id:string;symbols:string[];publishedOn:string;publishedAt?:string|null;
 titles:{en:string;zh:string};source:string;url:string;kind?:string;lookupRequired?:boolean;
};
type Archive = {
 events:Event[];coverage?:string[]|null;status:'ready'|'partial'|'unavailable';
 hasMore?:boolean;nextOffset?:number|null;reason?:string;lastSuccessfulAt?:string|null;
};
type Feed = {listings:Listing[];archive:Archive;sources?:Record<string,string>;device?:boolean};
type SupplementalListing = {
 market:string;symbol:string;status:'ready'|'partial'|'unsupported'|'source-unavailable';from?:string|null;through?:string|null;
 sourceUrl?:string|null;sourceLabel?:string|null;overlapsSelection:boolean;retrievedAt?:string|null;
 events:{publishedOn:string;title:{en:string;zh:string};url:string;source:string}[];
};
type Supplemental = {status:'available'|'unavailable'|'empty-scope';listings:SupplementalListing[]};
type Row = {
 lookup?:string[];
 id:string;day:string;at?:string|null;title:string;href:string;source:string;matched:Listing[];external?:boolean;
 summary?:string|null;originalLanguage?:string|null;contentLanguage?:string;displayedTitleLanguage?:string;status?:string|null;
};
type Range = {from:string;to:string};
const emptyArchive:Archive={events:[],coverage:null,status:'unavailable'};
const groupLabels={held:['Held in your portfolio','因為你持有'],watch:['On your watchlist','因為你在觀察'],following:['Followed by you','因為你已追蹤']} as const;
const marketLabels = {TW:['Taiwan','台股'],US:['U.S.','美股'],JP:['Japan','日股'],KR:['Korea','韓股']} as const;
const taipeiDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei'});
const legacyDay = /^20\d{2}-\d{2}-\d{2}$/;

function daysAgo(days:number) {
 return taipeiDay.format(new Date(Date.now()-(days-1)*86_400_000));
}

function matchListings(symbols:string[],listings:Listing[]) {
 return listings.filter(listing => symbols.includes(listing.symbol) &&
  findInstrument(listing.symbol)?.market===`${listing.market}-listed`);
}

function externalHref(value:string|null) {
 if(!value) return null;
 try {
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password ? url.href : null;
 } catch {return null;}
}

function feedRows(locale:string, listings:Listing[], archive:Archive, dates:Range, query:string, articleContext='') {
 const zh=locale==='zh-hant';
 const t=(en:string,tw:string)=>memberPortfolioText(locale,en,tw);
 const exact=uniqueNewsSymbol(query);
 const keywords=normalizeNewsKeyword(query).toLowerCase().split(' ').filter(Boolean);
 const inside=(day:string)=>(!dates.from||day>=dates.from)&&(!dates.to||day<=dates.to);
 const rows=new Map<string,Row>();
 for(const event of archive.events){
  const day=event.publishedOn;
  if(!legacyDay.test(day??'')||!inside(day)||!Array.isArray(event.symbols)) continue;
  const matched=matchListings(event.symbols,listings);
  const {title,summary,status,displayedTitleLanguage,originalLanguage,originalUrl}=localizeOfficialNewsEvent(event,locale);
  const href=externalHref(originalUrl);
  if(!matched.length||!href||!title) continue;
  const lookup=new URL(href).hostname==='mops.twse.com.tw'||event.lookupRequired&&href===externalHref(event.url);
  const source=event.source+(lookup?` · ${t('Look up on MOPS','到觀測站查詢')}`:'');
  // The archive associates an issuer event with both TSMC listings. Its ID stays
  // the same whichever listings were selected, so both matches use one row.
  const id=`event:${event.id}`;
  rows.set(id,{id,day,at:event.publishedAt,title,href,source,matched,lookup:lookup?[event.symbols.join(" / "),day,event.kind==="announcement"?t("Company announcement","公司公告"):event.kind||event.source,title]:undefined,external:true,summary,status,displayedTitleLanguage,originalLanguage});
 }
 for(const article of publishedNews){
  if(!inside(article.published)) continue;
  const matched=matchListings(article.symbols,listings);
  if(!matched.length) continue;
  const path=`/news/${article.id}/`;
  const articleLocale=memberPublicLocale(locale,path);
  const content=article[articleLocale]??article[zh?'zh-hant':'en'];
  const names=matched.map(({symbol})=>[symbol,findInstrument(symbol)?.name,findInstrument(symbol)?.aliases].join(' '));
  const searchText=normalizeNewsKeyword([...articleSearchCopy(article),...names].join(' ')).toLowerCase();
  if(exact?!article.symbols.includes(exact):!keywords.every(keyword=>searchText.includes(keyword))) continue;
  const id=`article:${article.id}`;
  const {href,hrefLang}=memberPublicLink(locale,path+(locale===articleLocale?articleContext:''));
  rows.set(id,{id,day:article.published,title:content.title,href,contentLanguage:hrefLang,
   displayedTitleLanguage:workspaceLanguageTag(article[articleLocale]?articleLocale:zh?'zh-hant':'en'),source:t('Editorial article','編輯文章'),matched});
 }
 for(const report of researchEditionCatalog){
  if(!inside(report.publishedOn)||!['published','pilot'].includes(report.status)) continue;
  const keys=[report.primary,...report.related].filter(Boolean);
  const matched=listings.filter(listing=>keys.some(key=>key.market===listing.market&&key.symbol===listing.symbol));
  const path=`/reports/${report.id}/`;
  const reportLocale=memberPublicLocale(locale,path);
  const content=report.translations[reportLocale];
  if(!matched.length||!content) continue;
  const searchText=normalizeNewsKeyword([content.title,content.summary,report.topic,...keys.map(key=>key.symbol)].join(' ')).toLowerCase();
  if(exact?!matched.some(listing=>listing.symbol===exact):!keywords.every(keyword=>searchText.includes(keyword))) continue;
  const id=`edition:${report.id}`;
  const reportLanguage=workspaceLanguageTag(reportLocale);
  rows.set(id,{id,day:report.publishedOn,title:content.title,summary:content.summary,
   href:memberPublicHref(locale,path),contentLanguage:reportLanguage,displayedTitleLanguage:reportLanguage,
   source:report.status==='pilot'?t('Sample research','研究示例'):report.format==='flash'?t('News brief','快訊整理')
    :report.format==='brief'?t('Data brief','數據短析'):t('In-depth research','深度研究'),matched});
 }
 return [...rows.values()].sort((a,b)=>(b.at??`${b.day}T00:00:00`).localeCompare(a.at??`${a.day}T00:00:00`)||a.id.localeCompare(b.id));
}

function NewsRows({locale,rows,showListing=true,showSummary=false}:{locale:string;rows:Row[];showListing?:boolean;showSummary?:boolean}) {
 const requested=workspaceLanguageTag(locale);
 return <ul className="personal-news-rows">{rows.map((row,index)=><li key={row.id}>
   <a className="personal-news-title" href={row.href} hrefLang={row.contentLanguage??row.originalLanguage??undefined} lang={row.displayedTitleLanguage} target={row.external?'_blank':undefined}
    rel={row.external?'noopener noreferrer':undefined}>{row.title}{row.external&&<span aria-hidden="true"> ↗</span>}</a>
   <div className="personal-news-meta">
    {showListing&&<span className="personal-news-symbols">{row.matched.map(item=>
     <span className="personal-news-listing" key={`${item.market}:${item.symbol}`}>
      <a {...memberPublicLink(locale,`/assets/${item.symbol}/`)}>{item.symbol}</a>{' '}
      {item.groups.length>0&&<span>{item.groups.filter(group=>group!=='following'||!['2330','TSM'].includes(item.symbol)).map(group=>memberPortfolioText(locale,...groupLabels[group])).join(' · ')}</span>}
     </span>)}</span>}
    <span>{row.source}</span>
    {row.contentLanguage&&row.contentLanguage!==requested&&<span lang={row.contentLanguage}>
     {workspaceLanguages.find(language=>language.tag===row.contentLanguage)?.label}
    </span>}
    <OfficialNewsLanguageLabels locale={locale} originalLanguage={row.originalLanguage} status={row.status}/><time dateTime={row.day}>{row.day}</time>
   </div>
   {row.lookup&&<LookupInfo values={row.lookup} locale={locale}/>}
   {showSummary&&index===0&&row.summary&&<p className="news-story-summary" lang={row.displayedTitleLanguage}>{row.summary}</p>}
  </li>)}</ul>;
}

function NewsPeriod({locale,days,select}:{locale:string;days:number;select:(days:number)=>void}) {
 const t=(en:string,tw:string)=>memberPortfolioText(locale,en,tw);
 return <div className="personal-news-period" role="group" aria-label={t('News date range','新聞日期範圍')}>
  {NEWS_PERIODS.map(option=><button key={option} type="button" className="btn" aria-pressed={days===option}
   onClick={()=>select(option)}>{t('{days} days','近 {days} 天').replace('{days}',String(option))}</button>)}
 </div>;
}

function SupplementalResults({locale,result}:{locale:string;result:Supplemental}) {
 const zh=locale==='zh-hant';
 const t=(en:string,tw:string)=>memberPortfolioText(locale,en,tw);
 const labels={
  ready:t('Recent index checked','已核對近期索引'),
  partial:t('Some index dates unavailable','部分索引日期待補'),
  unsupported:t('Index coverage unavailable','此標的尚無支援的索引'),
  'source-unavailable':t('Source check failed','來源查核失敗'),
 };
 if(result.status==='empty-scope')return <p className="personal-news-status">{t('This selection has no listings outside the scheduled archive.','此篩選範圍的標的均已納入公告庫。')}</p>;
 if(result.status!=='available')return <p className="personal-news-status" role="status">{t('Supplemental source results could not be verified.','暫時無法確認官方來源補查結果。')}</p>;
 const checked=result.listings.filter(listing=>listing.status==='ready').length;
 const retrievedAt=result.listings.find(item=>item.retrievedAt&&Number.isFinite(Date.parse(item.retrievedAt)))?.retrievedAt;
 return <div className="personal-news-supplement">
  <p className="personal-news-status" role="status">{t('Recent regulator index checked for {checked} of {total} listings.',
   '已核對 {checked}／{total} 檔的近期監管索引。').replace('{checked}',String(checked)).replace('{total}',String(result.listings.length))}</p>
  {retrievedAt&&<p className="personal-news-status">{t('SEC index snapshot retrieved · Taipei','SEC 索引快照擷取時間（台北）')}{' '}
   <time dateTime={retrievedAt}>{new Intl.DateTimeFormat(workspaceLanguageTag(locale),{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Taipei'}).format(new Date(retrievedAt))}</time>
  </p>}
  <details>
   <summary>{t('Supplemental filings and index coverage dates','補查公告與索引涵蓋日期')}</summary>
   <ul className="personal-news-rows">{result.listings.map(item=>{
    const href=externalHref(item.sourceUrl??null);
    return <li key={`${item.market}:${item.symbol}`}>
     <div><strong>{item.symbol}</strong> · {labels[item.status]}</div>
     {item.from&&item.through&&<div className="personal-news-meta"><time dateTime={item.from}>{item.from}</time> – <time dateTime={item.through}>{item.through}</time></div>}
     {item.events.length ? <ul>{item.events.map(event=>{
      const link=externalHref(event.url);
      const name=event.title[zh?'zh':'en'];
      return <li key={event.url+'|'+event.publishedOn+'|'+name}>
       {link?<a href={link} lang={zh?'zh-Hant':'en'} target="_blank" rel="noopener noreferrer">{name} ↗</a>:<span lang={zh?'zh-Hant':'en'}>{name}</span>}
       {' · '}<time dateTime={event.publishedOn}>{event.publishedOn}</time>
      </li>;
     })}</ul>:item.status==='ready'&&<p className="personal-news-status">{item.overlapsSelection
      ?t('No filings match the filters within this index.','本索引無符合篩選條件的申報。')
      :t('The selected dates fall outside this index window.','所選日期超出此索引的查核區間。')}</p>}
     {href&&<a href={href} target="_blank" rel="noopener noreferrer">{item.sourceLabel??t('Official archive','官方索引')} ↗</a>}
    </li>;
   })}</ul>
  </details>
 </div>;
}

async function readJson(path:string,signal:AbortSignal,privateRequest=false) {
 const response=await fetch(path,{signal:readDeadline(signal),cache:'no-store',credentials:privateRequest?'same-origin':'omit'});
 if(!response.ok) throw Error(`News response ${response.status}`);
 return response.json();
}

async function readDeviceNews(symbols:string[],market:string,params:URLSearchParams,signal:AbortSignal):Promise<Feed> {
 const listings:Listing[]=symbols.flatMap(symbol=>symbol==='TSM'?['2330','TSM']:[symbol]).flatMap(symbol=>{
  const listingMarket=findInstrument(symbol)?.market?.split('-')[0];
  return listingMarket&&(!market||market===listingMarket)?[{symbol,market:listingMarket,groups:['following' as const]}]:[];
 });
 if(!listings.length) return {listings,archive:emptyArchive,device:true};
 const archives:Archive[]=[];
 // Visitors keep their follows on this browser. Only ordinary anonymous
 // symbol lookups leave it, and an account's list always uses the private API.
 for(let start=0;start<listings.length&&!signal.aborted;start+=6){
  const batch=await Promise.all(listings.slice(start,start+6).map(async ({symbol})=>{
   const query=new URLSearchParams(params);
   query.set('symbol',symbol);
   query.delete('market');query.delete('scope');query.delete('offset');
   try {return await readJson(`/api/public-company-news?${query}`,signal) as Archive;}
   catch {return emptyArchive;}
  }));
  archives.push(...batch);
 }
 const status=archives.every(item=>item.status==='ready')?'ready':archives.some(item=>item.status!=='unavailable')?'partial':'unavailable';
 return {listings,device:true,archive:{status,events:archives.flatMap(item=>Array.isArray(item.events)?item.events:[]),
  coverage:[...new Set(archives.flatMap(item=>item.coverage??[]))]}};
}

export function MemberNewsFeed({locale,market='',compact=true,scope,from='',to='',q='',days=30,onDaysChange}:{
 locale:string;market?:string;compact?:boolean;scope?:Group;from?:string;to?:string;q?:string;days?:number;onDaysChange?:(days:number)=>void;
}) {
 const t=(en:string,zh:string)=>memberPortfolioText(locale,en,zh);
 const title=scope==='held'?t('Latest news for my holdings','持倉最新消息'):scope==='watch'?t('Latest news for my watchlist','自選股最新消息')
  :scope==='following'?t('Latest news for followed stocks','追蹤標的最新消息'):t('News for my investments','我的標的新聞');
 const follows=useNewsFollows();
 const requiresSignIn=follows.mode==='device'&&(scope==='held'||scope==='watch');
 const headingId=useId();
 const [attempt,setAttempt]=useState(0);
 const [visible,setVisible]=useState({key:'',limit:15});
 const [result,setResult]=useState<{key:string;feed?:Feed}>();
 const [page,setPage]=useState({key:'',offset:0});
 const [pendingMore,setPendingMore]=useState(false);
 const [supplementRequest,setSupplementRequest]=useState<{key:string;attempt:number}>();
 const [supplementResult,setSupplementResult]=useState<{request:typeof supplementRequest;data:Supplemental}>();
 const marketKey=market==='all'?'':market;
 const dates={from:from||(to?'':daysAgo(days)),to};
 const params=new URLSearchParams({limit:'30'});
 for(const [key,value] of Object.entries({market:marketKey,scope,from:dates.from,to,q})) if(value)params.set(key,value);
 const query=params.toString();
 const symbolKey=follows.symbols.join(',');
 const key=[query,attempt,follows.mode,follows.revision,symbolKey].join('|');
 const supplement=supplementRequest?.key===key?supplementRequest:undefined;
 const supplemental=supplement&&supplementResult?.request===supplement?supplementResult.data:null;
 const offset=page.key===key?page.offset:0;
 useEffect(()=>{
  const refresh=()=>setAttempt(value=>value+1);
  window.addEventListener('qpl-member-news-scope-change',refresh);
  return ()=>window.removeEventListener('qpl-member-news-scope-change',refresh);
 },[]);
 useEffect(()=>{
  if(follows.mode==='loading'||requiresSignIn) return;
  const controller=new AbortController();
  const filters=new URLSearchParams(query);
  if(offset) filters.set('offset',String(offset));
  const request=follows.mode==='device'
   ? readDeviceNews(symbolKey?symbolKey.split(','):[],marketKey,filters,controller.signal)
   : readJson(`/api/member-news-feed?${filters}`,controller.signal,true) as Promise<Feed>;
  request.then(feed=>{
   if(!Array.isArray(feed?.listings)||!Array.isArray(feed.archive?.events)) throw Error('Invalid personal feed');
   if(!controller.signal.aborted) {
    setResult(previous=>({key,feed:offset&&previous?.key===key&&previous.feed?
     {...feed,archive:{...feed.archive,events:[...previous.feed.archive.events,...feed.archive.events]}}:feed}));
    setPendingMore(false);
   }
  }).catch(()=>{
   if(!controller.signal.aborted) {
    setResult(previous=>offset&&previous?.key===key?previous:{key});
    setPendingMore(false);
   }
  });
  return ()=>controller.abort();
 },[key,offset,query,symbolKey,marketKey,follows.mode,requiresSignIn]);
 useEffect(()=>{
  if(!supplement)return;
  const controller=new AbortController();
  const filters=new URLSearchParams(query);
  filters.set('supplemental','1');
  readJson(`/api/member-news-feed?${filters}`,controller.signal,true)
   .then(data=>{
    if(!Array.isArray(data?.listings))throw Error('Invalid supplemental results');
    if(!controller.signal.aborted)setSupplementResult({request:supplement,data});
   })
   .catch(()=>{if(!controller.signal.aborted)setSupplementResult({request:supplement,data:{status:'unavailable',listings:[]}});});
  return ()=>controller.abort();
 },[query,supplement]);
 const loaded=result?.key===key?result:undefined;
 const feed=loaded?.feed;
 const rows=feed?feedRows(locale,feed.listings,feed.archive,dates,q):[];
 const limit=compact?3:visible.key===key?visible.limit:15;
 const canLoadMore=!compact&&feed?.archive.hasMore&&Number.isInteger(feed.archive.nextOffset);
 const moreError=Boolean(offset&&!pendingMore&&feed?.archive.nextOffset===offset);
 const more=()=>{
  const nextOffset=feed?.archive.nextOffset;
  setVisible({key,limit:limit+15});
  if (limit+15>rows.length&&canLoadMore&&typeof nextOffset==='number'&&nextOffset>offset) {
   setPendingMore(true);
   setPage({key,offset:nextOffset});
  }
 };
 const uncovered=feed?memberNewsArchiveGaps(feed.listings,feed.archive.coverage,q).listings.length:0;
 const marketLabel=marketLabels[marketKey as keyof typeof marketLabels];
 const region=marketLabel?t(...marketLabel):null;
 const scopeStatus=scope?feed?.sources?.[scope==='held'?'holdings':scope]:undefined;
 const listUnavailable=scope?scopeStatus==='unavailable':Object.values(feed?.sources??{}).includes('unavailable');
 const newsLanguage=memberPublicLocale(locale,'/news/');
 const allNewsHref=newsReaderHref(newsLanguage,{...readNewsReaderFilters(),group:'mine',scope:scope??'',market:marketKey,q,from,to,days},'');
 const allNewsLabel=scope==='held'?t('All holdings news','全部持倉新聞'):scope==='watch'?t('All watchlist news','全部自選股新聞')
  :scope==='following'?t('All followed news','全部追蹤新聞'):t('All my news','我的所有新聞');
 return <section className={`personal-news-feed${compact?' personal-news-compact':''}`} aria-labelledby={headingId}>
  <div className="personal-news-heading">
   <h2 id={headingId}>{title}</h2>
   {compact&&<a href={allNewsHref} hrefLang={workspaceLanguageTag(newsLanguage)}>{allNewsLabel} →</a>}
  </div>
  {feed&&feed.listings.length>0&&<p className="personal-news-status">
   {feed.listings.some(item=>item.groups.includes('following')&&['2330','TSM'].includes(item.symbol))&&<><b>{t('You follow TSMC · same issuer, 2330 / TSM','你追蹤了台積電 · 同公司掛牌 2330／TSM')}</b> {t('Distributions apply to the listing shown.','配息依各筆標示的證券分開查核。')}<br/></>}
   {dates.from||'…'} – {dates.to||daysAgo(1)} · {t('Taipei','台北')}
  </p>}
  {!compact&&!from&&!to&&onDaysChange&&<NewsPeriod locale={locale} days={days} select={onDaysChange}/>}
  {requiresSignIn?<p className="personal-news-status">{scope==='held'
   ?t('Sign in to see news for the holdings in your account.','登入後即可查看帳號持倉的相關新聞。')
   :t('Sign in to see news for your account watchlist.','登入後即可查看帳號自選股的相關新聞。')}{' '}
   <a className="btn" href={loginHref(locale,allNewsHref)}>{t('Sign in','會員登入')} →</a></p>
   :!loaded&&<p className="personal-news-status" role="status">{t('Loading news for your lists…','正在讀取標的最新消息…')}</p>}
  {loaded&&!feed&&<p className="personal-news-status" role="status">{t('Personal news could not be loaded.','目前無法讀取個人新聞。')} <button type="button" className="btn" onClick={()=>setAttempt(value=>value+1)}>{t('Retry','重試')}</button></p>}
  {feed&&(!feed.listings.length?<p className="personal-news-status">{scope==='watch'&&scopeStatus==='restricted'
   ?<>{t('Your membership does not include an account watchlist.','目前方案未開放帳號自選股。')}{' '}
    <a href={workspaceHref(locale,'account')} hrefLang={workspaceLanguageTag(locale)}>{t('View my membership','查看我的會員方案')} →</a></>
   :listUnavailable?t('Some of your lists are temporarily unavailable.','部分帳號清單暫時無法讀取。')
   :region?t('There are no matching listings for {market} in your lists.','清單目前沒有符合的{market}標的。').replace('{market}',region)
    :scope==='held'?t('Add holdings to see their news here.','新增持倉後，這裡會顯示相關消息。')
    :scope==='watch'?t('Add a stock to your watchlist to see its news here.','加入自選股後，這裡會顯示相關消息。')
    :<>{t('Follow a stock or ETF to see its news here.','追蹤股票或 ETF，即可在這裡看最新消息。')} <a {...memberPublicLink(locale,'/research/')}>{t('Find stocks and ETFs','選擇股票與 ETF')} →</a></>}</p>:<>
   {rows.length?<NewsRows locale={locale} rows={rows.slice(0,limit)} showSummary={!compact}/>:<p className="personal-news-status">
    {feed.archive.status==='ready'?t('No matching news in this period.','所選期間沒有符合的消息。')
     :t('No recent matched news is available from the connected sources.','已接入來源目前沒有可顯示的近期消息。')}</p>}
   {feed.archive.status!=='ready'&&<p className="personal-news-status">{t('Some official sources are delayed or unavailable.','部分官方來源延遲或暫時無法讀取。')}</p>}
   {uncovered>0&&<div className="personal-news-supplement">
    <p className="personal-news-status">{t('{count} listings are outside the scheduled archive.','{count} 檔尚未納入定期公告庫。').replace('{count}',String(uncovered))}</p>
    {!feed.device&&(!supplement||supplemental?.status==='unavailable')&&<button className="btn" type="button" onClick={()=>
     setSupplementRequest({key,attempt:(supplement?.attempt??0)+1})}>{supplement?t('Retry official index check','重試官方索引補查'):t('Check recent official indexes','補查近期官方索引')}</button>}
    {supplement&&!supplemental&&<p className="personal-news-status" role="status">{t('Checking recent regulator indexes…','正在補查近期官方索引…')}</p>}
    {supplemental&&<SupplementalResults locale={locale} result={supplemental}/>}
   </div>}
   {moreError&&<p className="personal-news-status" role="status">{t('The next page could not be loaded.','下一頁暫時無法載入。')} <button className="btn" type="button" onClick={()=>setAttempt(value=>value+1)}>{t('Retry','重試')}</button></p>}
   {!compact&&(rows.length>limit||canLoadMore&&!moreError)&&<button type="button" className="btn" disabled={pendingMore&&page.key===key} onClick={more}>
    {pendingMore&&page.key===key?t('Loading…','載入中…'):t('More news','顯示更多新聞')}
   </button>}
  </>)}
 </section>;
}

export type AssetHeadline={symbol:string;label:string};
export function AssetNewsFeed({locale,symbol,market,onHeadline}:{locale:string;symbol:string;market:string;onHeadline?:(headline:AssetHeadline)=>void}) {
 const stock=findPublicInstrument(symbol)?.type==='stock'&&['TW','US'].includes(market);
 const membership=useMemberAccess(stock);
 const full=membership.status==='ready'&&['research','pro'].includes(membership.access?.plan);
 const t=(en:string,zh:string)=>memberPortfolioText(locale,en,zh);
 const [days,setDays]=useState(30);
 const [retry,setRetry]=useState(0);
 const [result,setResult]=useState<{key:string;archive:Archive}>();
 useEffect(()=>{
  const read=()=>setDays(readNewsReaderFilters(location.search).days);
  read();
  window.addEventListener('popstate',read);
  return ()=>window.removeEventListener('popstate',read);
 },[]);
 const selectDays=(next:number)=>{
  setDays(next);
  const search=new URLSearchParams(location.search);
  if(next===30) search.delete('days');
  else search.set('days',String(next));
  const query=search.toString();
  history.replaceState(history.state,'',location.pathname+(query?'?'+query:'')+location.hash);
  window.dispatchEvent(new Event('qpl-search-change'));
 };
 const from=daysAgo(days);
 const params=new URLSearchParams({symbol,limit:'20',from});
 const key=params.toString();
 useEffect(()=>{
  const controller=new AbortController();
  readJson(`/api/public-company-news?${key}`,controller.signal).then(archive=>{
   if(!controller.signal.aborted)setResult({key,archive:Array.isArray(archive?.events)&&['partial','ready','unavailable'].includes(archive.status)?archive:emptyArchive});
  }).catch(()=>{if(!controller.signal.aborted)setResult({key,archive:emptyArchive});});
  return ()=>controller.abort();
 },[key,retry]);
 const archive=result?.key===key?result.archive:null;
 const rows=feedRows(locale,[{market,symbol,groups:[]}],archive??emptyArchive,{from,to:''},'',articleAssetContext(symbol,days));
 // Only dated, validated official rows can supply the headline, never editorial items.
 const latest=rows.find(row=>row.id.startsWith('event:'));
 const label=!archive?t('Checking…','查詢中…'):archive.reason==='not-covered'?t('Coverage pending','來源尚待接入'):
  archive.status==='unavailable'?t('Unavailable · retry below','暫時無法讀取，可至下方重試'):
  (latest?latest.day+' · '+latest.title:t('No record in the last ','近 ')+days+t(' days',' 天未收錄'))+
  (archive.status==='partial'?t(' · Partial',' · 部分來源延遲'):'');
 useEffect(()=>{onHeadline?.({symbol,label})},[symbol,label,onHeadline]);
 // TSMC announcements can apply to both listings irrespective of the exchange used to file them.
 const archiveFilters={...readNewsReaderFilters(),q:symbol,from,market:['2330','TSM'].includes(symbol)?'':market};
 const newsLanguage=memberPublicLocale(locale,'/news/');
 const viewNews=newsReaderHref(newsLanguage,archiveFilters);
 const viewOfficial=newsReaderHref(newsLanguage,{...archiveFilters,group:'official'},'#official-company-updates');
 const lastSuccessfulAt=archive?.lastSuccessfulAt;
 const lastSuccessfulText=lastSuccessfulAt&&Number.isFinite(Date.parse(lastSuccessfulAt))
  ? new Intl.DateTimeFormat(workspaceLanguageTag(locale),{
    dateStyle:'medium', timeStyle:'short', timeZone:'Asia/Taipei',
   }).format(new Date(lastSuccessfulAt))
  : null;
 return <>{stock&&<AssetScenarios key={symbol+market+String(full)} symbol={symbol} market={market} full={full} locale={locale}/>}
 <div className="personal-news-feed asset-news-feed" id="instrument-news-period">
  <NewsPeriod locale={locale} days={days} select={selectDays}/>
  {rows.length>0&&<NewsRows locale={locale} rows={rows.slice(0,3)} showListing={false}/>}
  {!archive&&<p className="personal-news-status" role="status">{t('Checking official updates…','正在查詢官方公告…')}</p>}
  {archive?.reason==='not-covered'?<p className="personal-news-status">{t('Official announcement coverage is pending for this listing.','此標的的官方公告來源尚待接入。')}</p>:
   archive?.status==='ready'&&!rows.length?<p className="personal-news-status">{t('No matching news in this period. Select a longer range.','所選期間未收錄相關消息，可切換較長期間。')}</p>:
   archive?.status==='partial'?<p className="personal-news-status">{t('Showing the available records. Some official sources are delayed.','目前顯示已收錄資料，部分官方來源延遲。')}</p>:
   archive?.status==='unavailable'&&<p className="personal-news-status" role="status">{t('Official announcements could not be loaded.','暫時無法讀取官方公告。')} <button className="btn" type="button" onClick={()=>{setResult(undefined);setRetry(value=>value+1)}}>{t('Retry','重試')}</button></p>}
  {lastSuccessfulText&&<p className="personal-news-status">{t('Last successful official retrieval','最近成功擷取官方公告')} <time dateTime={lastSuccessfulAt!}>{lastSuccessfulText}</time> · {t('Taipei','台北')}</p>}
  <div className="asset-news-links">
   <a href={viewNews} hrefLang={workspaceLanguageTag(newsLanguage)}>{t('All {symbol} news in this period','查看同期間 {symbol} 新聞').replace('{symbol}',symbol)} →</a>
   <a href={viewOfficial} hrefLang={workspaceLanguageTag(newsLanguage)}>{t('Official announcements','查看官方公告')} →</a>
  </div>
 </div></>;
}
