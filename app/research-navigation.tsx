import {readHomeFilters,marketCalendarHref} from './market-calendar-panel';
import {HistoricalNote} from './reading-context';
import {MarketMenu,ResumeResearch,MarketCoverage,useRecentAsset} from './market-discovery';
import {publicResearchReports} from './research-edition-public.mjs';
import {newsPreview} from './news-preview.generated.mjs';
import {listingName,listings,translate} from './world-listings.mjs';
import {listingStudyHref} from './study-listing.mjs';
import {TaskNav} from './task-nav';
import {FundProfile} from './research-path';
import {ETFS} from './etf-catalog.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {Search as SearchIcon,Wrench} from 'lucide-react';
import {AI_SECTORS,coverageTopics,findInstrument,findPublicInstrument,instrumentHref,publicInstrumentProfiles,publicInstruments} from './instrument-catalog.mjs';
import {screenAccess} from './screen-access.mjs';
import {screenLabels,screenParams} from './value-screen.mjs';
import {searchCatalog,SEARCH_TYPES} from './site-search.mjs';
import {useMemberAccess,PublicMemberAccess} from './use-member-access';
import {ResearchEntry} from './equity-research';
import {NextAssetEvent,UpcomingMarketEvents} from './public-market-updates';
import {publishedNews} from './news-articles.mjs';
import {newsEditorialCover} from './news-editorial-media';
import {instrumentLandings} from './public-page-meta.mjs';
import {articleDirectoryHref,matchingResearchArticles,readNewsReaderFilters} from './news-reader-state.mjs';
import {HomeMarketNews} from './home-market-news';
import {trackCalendar} from './calendar-analytics.mjs';
import {type AssetHeadline,AssetNewsFeed} from './member-news-feed';
import {asiaHeadline,AsiaMarketNews} from './asia-market-news';
import {AssetDividendCalendar} from './asset-dividend-calendar';
import {FundHighlights,AssetFundOverview,PublicQuarterlyChart} from './public-instrument-overview';
import {FollowButton} from './public-engagement';
import {loginHref} from './return-path.mjs';
import {publicRoute} from './public-content.mjs';
import {researchLanguageNames,researchLanguageOrder,researchLocaleTags} from './research-edition-public.mjs';
import {LanguageMenu} from './language-menu';
import {PublicLinkLanguage} from './public-link-language';
import {publicContentHref,publicContentLocale} from './public-language-coverage.mjs';
import {publicWords} from './public-locale-copy.mjs';
import {readingPublicLocale} from './localized-ui/scope.mjs';
import {localizedInstrumentProfile} from './asset-profile-copy.mjs';
import {coreEtfComparisonHref,nasdaqFundComparisonHref} from './research-journey.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import {fxSelectionQuery,readFxSelection} from './market-fx.mjs';
import './research-news-entry.css';
import './public-navigation.css';
import './asset-news.css';
import './site-search.css';
import './market-home-layout.css';
import './value-screen.css';
const words=(locale:string)=>(en:string,zh:string)=>locale==='zh-hant'?zh:en;
const queryParam=(key:string,fallback='')=>typeof window==='undefined'?fallback:new URLSearchParams(window.location.search).get(key)||fallback;
function shortSearch(locale:string){
 return translate(readingPublicLocale(locale),'Ticker or name','代號或公司','コード・社名','종목·회사명','Cód. o nombre');
}
export function SearchBox({locale,compact=false}:{locale:string;compact?:boolean}){
 const t=publicWords(locale);
 return <form role="search" className={`global-search${compact?' compact':''}`} action={publicContentHref(locale,'/search/')}>
  <label><span className="sr-only">{t('Search across QuantPath','搜尋 QuantPath 全站')}</span>
   <input name="q" type="search" maxLength={120} placeholder={shortSearch(locale)}
    list={compact?'header-examples':'search-examples'}/>
  </label>
  <datalist id={compact?'header-examples':'search-examples'}>
   <option value="2330"/><option value={locale==='zh-hant'?'台積電':'TSMC'}/>
   <option value={t('US undervalued','美股低估')}/>
  </datalist>
  <button className="btn primary" type="submit">{t('Search','搜尋')}</button>
 </form>;
}
export function SiteHeader({locale,page,initialSearch=''}:{locale:string;page:string;initialSearch?:string}){
 const t=publicWords(locale);
 const [locationSuffix,setLocationSuffix]=useState(initialSearch);
 const header=useRef<HTMLElement>(null);
 const newsSection=page==='news'||page.startsWith('news/');
 const newsPage=newsSection||page.startsWith('assets/');
 const preserveFragment=page==='search'||newsPage||page==='macro'||page==='research'||page==='study'||page==='digital'||page==='markets'||page==='tools'||page==='coverage'||page==='';
 const showSearch=page!==''&&page!=='search'&&!newsSection;
 useEffect(()=>{
  const read=()=>setLocationSuffix(window.location.search+(preserveFragment?window.location.hash:''));
  read();
  if(page==='coverage'&&window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  const events=['qpl-search-change','popstate','hashchange'];
  events.forEach(event=>window.addEventListener(event,read));
  return()=>events.forEach(event=>window.removeEventListener(event,read));
 },[page,preserveFragment]);
 useEffect(()=>{
  const closeOutside=(event:PointerEvent)=>{
   header.current?.querySelectorAll<HTMLDetailsElement>('details[open]').forEach(menu=>{
    if(!menu.contains(event.target as Node)) menu.open=false;
   });
  };
  document.addEventListener('pointerdown',closeOutside);
  return ()=>document.removeEventListener('pointerdown',closeOutside);
 },[]);
 const toolNav=[
  ['macro',translate(locale,'Calendar','行事曆','カレンダー','캘린더','Calendario')],
  ['study',translate(locale,'Compare','並排比較','比較','비교','Comparar')],
  ['coverage',t('Data coverage','資料範圍')],
  ['tools',translate(locale,'All tools','全部工具','すべてのツール','모든 도구','Todas las herramientas')],
 ];
 const current=(path:string)=>page===path||path==='research'&&page.startsWith('assets/')||path==='news'&&page.startsWith('news/');
 const languagePath=(language:string)=>`/${language}/${page}${page?'/':''}`;
 const navigationLink=(page:string,label:string)=> {
  const path=page?`/${page}/`:'/';
  const language=publicContentLocale(locale,path);
  return <a key={page} href={publicContentHref(locale,path)+(page==='macro'?'#calendar':'')} hrefLang={researchLocaleTags[language]} aria-current={current(page)?'page':undefined}>
   {label}<PublicLinkLanguage locale={locale} language={language}/>
  </a>;
 };
 return <header ref={header} className={`public-header${newsPage||page===''?' public-header--market-news':''}${page===''?' public-header--home':''}`} onBlur={event=>{
  const menu=(event.target as HTMLElement).closest<HTMLDetailsElement>('details[open]');
  if(menu&&event.relatedTarget&&!menu.contains(event.relatedTarget)) menu.open=false;
 }} onKeyDown={event=>{
  if(event.key!=='Escape') return;
  const menu=(event.target as HTMLElement).closest<HTMLDetailsElement>('details[open]');
  if(!menu) return;
  event.preventDefault();
  menu.open=false;
  menu.querySelector('summary')?.focus();
 }}>
  <div className="header-top">
   <a className="brand" href={`/${locale}/`}><img src="/favicon.svg" alt=""/><strong>QuantPath <em>Labs</em></strong></a>
   <LanguageMenu locale={locale as keyof typeof researchLanguageNames} label={t('Change language','切換語言')}
    choices={researchLanguageOrder.map(language=>{
     const path=languagePath(language);
     return {language,href:publicRoute(path)?path+locationSuffix:undefined};
    })}/>
   <PublicMemberAccess locale={locale} path={languagePath(locale)}/>
  </div>
  <div className="header-bottom">
   <TaskNav locale={locale} page={page}/>
    <details className="public-tool-nav">
     <summary aria-label={t('Tools','研究工具')}>
      <span className="public-tool-label">{t('Tools','研究工具')}</span>
      <Wrench className="public-tool-icon" size={17} aria-hidden="true"/>
      <span className="public-tools-arrow" aria-hidden="true">▾</span>
     </summary>
     <ul>{toolNav.map(([path,label])=><li key={path}>{navigationLink(path,label)}</li>)}</ul>
    </details>
    {showSearch&&<details className="public-mobile-search">
     <summary aria-label={t('Show site search','展開全站搜尋')}><SearchIcon size={19} aria-hidden="true"/></summary>
     <SearchBox locale={locale}/>
    </details>}
   {showSearch&&<SearchBox locale={locale} compact/>}
  </div>
 </header>;
}
export function ResearchHome({locale}:{locale:string}){
 const [calendar,setCalendar]=useState(readHomeFilters);
 useEffect(()=>{
  const sync=()=>setCalendar(readHomeFilters());
  window.addEventListener('popstate',sync);
  window.addEventListener('qpl-search-change',sync);
  return ()=>{window.removeEventListener('popstate',sync);window.removeEventListener('qpl-search-change',sync)};
 },[]);
 const t=words(locale);
 const [,noHoldings]=screenLabels(locale);
 const language=readingPublicLocale(locale);
 const [access,explore]=screenAccess(language);
 return <div className="market-home-page">
  <section className="research-home-hero market-home-hero">
   <div className="market-home-intro">
    <h1>{t('Find stocks & ETFs','查股票與 ETF')}</h1>
   </div>
   <SearchBox locale={locale}/>
   <ResumeResearch locale={language}/>
   <MarketMenu locale={language}/>
   <div className="qp-shortcuts">
    <b>{translate(language,'Screener','選股','銘柄選択','종목 검색','Filtrar')}</b>
    <a href={workspaceHref(locale,'daily-action',screenParams('discount',{market:'TW'}))}>{t('Taiwan value','台股低估')} <span aria-hidden="true">→</span></a>
    <a href={workspaceHref(locale,'daily-action',screenParams('discount',{market:'US'}))}>{t('US value','美股低估')} <span aria-hidden="true">→</span></a>
    <small>{noHoldings} · {access} <a className="qp-public" href={'/'+language+'/reports/'}>{explore} →</a></small>
   </div>
   <nav className="home-calendar-shortcuts" aria-label={t('Investor shortcuts','投資研究捷徑')}>
    <a href={marketCalendarHref(locale,{...calendar,days:10})} onClick={()=>trackCalendar('open',{surface:'home'})}>
     {language==='ja'?'市場予定':t('Market calendar','市場行事曆')} <span aria-hidden="true">→</span>
    </a>
    <a href={`/${locale}/macro/?type=dividend&days=10#calendar`}
     onClick={()=>trackCalendar('open',{surface:'home',type:'dividend',range:10})}>
     {language==='ja'?'配当予定':t('Dividend calendar','配息日曆')} <span aria-hidden="true">→</span>
    </a>
    <a href={`/${locale}/study/`}>{t('Compare instruments','比較標的')} <span aria-hidden="true">→</span></a>
   </nav>
  </section>
  <HomeMarketNews locale={locale}/>
   <nav className="home-profile-links" aria-label={t('Instrument shortcuts','標的捷徑')}>
    <span aria-hidden="true">{t('Instrument shortcuts','標的捷徑')}</span>
    {['NVDA','IVV','2330','006208'].map(symbol=><a key={symbol} href={instrumentHref(locale,symbol)}>
     {symbol==='2330'?t('TSMC · 2330','台積電 · 2330'):symbol}
    </a>)}
   </nav>

  <section className="home-resource-section" aria-labelledby="home-research-tools-heading">
   <div className="home-resource-heading">
    <h2 id="home-research-tools-heading">{t('Research guides & tools','研究指南與工具')}</h2>
    <a href={`/${locale}/coverage/`}>{t('Data coverage','查看資料範圍')} <span aria-hidden="true">→</span></a>
   </div>
   <div className="home-resource-grid home-investor-grid">
    {[
     ['library/stock-etf-research',t('Financials & ETF costs','財報與 ETF 費用'),t('Reporting periods, holdings and comparable fees','財報期間、持股曝險與費用口徑')],
     ['library/biotech-etf-comparison',t('Biotech ETF comparison','生技 ETF 比較'),t('XBI and IBB benchmarks, weights and holdings','XBI、IBB 的指數、權重、持股')],
     ['digital',t('Crypto & stablecoins','加密貨幣與穩定幣'),t('BTC, ETH, spot ETPs and reserve disclosures','BTC、ETH、現貨 ETP 與儲備揭露')],
     ['markets',t('Gold & currencies','黃金與外匯'),t('FX reference rates and gold trust exposure','匯率參考值與黃金信託曝險')],
    ].map(([path,title,description])=><a className="home-resource-card" key={path} href={`/${locale}/${path}/`}>
     <h3>{title}</h3><span className="home-resource-arrow" aria-hidden="true">→</span>
     <p>{description}</p>
    </a>)}
   </div>
   <details className="home-industry-details">
    <summary id="home-industry-heading">{t('Browse AI and semiconductor industries','瀏覽 AI 與半導體子產業')}</summary>
    <div className="home-resource-grid">{Object.entries(AI_SECTORS).map(([id,sector])=>{
     const companies=publicInstruments.filter(asset=>asset.sector===id);
     const title=sector[locale==='zh-hant'?'zh-hant':'en'];
     return <a className="home-resource-card" key={id} href={`/${locale}/search/?type=stock&q=${encodeURIComponent(title)}`}>
      <h3>{title}</h3><span className="home-resource-arrow" aria-hidden="true">→</span>
      <p className="home-resource-meta"><span>{companies.slice(0,3).map(asset=>asset.symbol).join(' · ')}</span>
       <span>{companies.length} {t('companies','家公司')}</span></p>
     </a>;
    })}</div>
   </details>
  </section>
 </div>;
}
export function SearchPage({locale}:{locale:string}){
 const readingLocale=readingPublicLocale(locale);
 const t=words(locale);
 const [query,setQuery]=useState(()=>queryParam('q').slice(0,120));
 const [type,setType]=useState(()=>SEARCH_TYPES.includes(queryParam('type'))?queryParam('type'):'all');
 const matches=searchCatalog(query,type,readingLocale);
 const pair=/^(台積電|臺積電|2330(?:\.tw)?|tsm|tsmc)$/i.test(query.trim())&&['all','stock'].includes(type);
 const priority=(row:any)=>row.id==='member-value-screen'?-2:pair&&['2330','TSM'].includes(row.id)?(row.id==='2330'?-1:0):1+['stock','etf','report','article','event','guide','coverage'].indexOf(row.type);
 const results=[...matches].sort((a,b)=>priority(a)-priority(b));
 const reports=publicResearchReports(readingLocale);
 const labels:Record<string,string>={
  all:t('All','全部'),stock:t('Stocks','股票'),etf:'ETF',guide:t('Guides','指南'),
  article:t('Articles','文章'),report:t('Research reports','研究報告'),event:t('Filings','申報'),coverage:t('Coverage','資料範圍'),
 };
 const listings:Record<string,[string,string]> = {
  'US-listed':[t('U.S.','美國'),'USD'],'TW-listed':[t('Taiwan','台灣'),'TWD'],
  'JP-listed':[t('Japan','日本'),'JPY'],'KR-listed':[t('Korea','韓國'),'KRW'],
 };
 const clear=()=>{setQuery('');setType('all');};
 useEffect(()=>{
  const params=new URLSearchParams();
  if(query)params.set('q',query);
  if(type!=='all')params.set('type',type);
  window.history.replaceState(null,'',window.location.pathname+(params.size?'?'+params:'')+window.location.hash);
  window.dispatchEvent(new Event('qpl-search-change'));
 },[query,type]);
 return <section className="site-search-page" aria-labelledby="site-search-heading">
  <h1 id="site-search-heading">{t('Site search','全站搜尋')}</h1>
  <div role="search" className="global-search site-search-controls">
   <label>
    <span className="sr-only">{t('Search keyword','搜尋關鍵字')}</span>
    <input type="search" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)}
     placeholder={shortSearch(locale)}/>
   </label>
   <button type="button" className="btn" onClick={clear}>{t('Clear','清除')}</button>
  </div>
  <div className="search-tabs site-search-filters" role="group" aria-label={t('Result type','結果類型')}>
   {SEARCH_TYPES.map(key=><button key={key} type="button" className="btn" aria-pressed={type===key} onClick={()=>setType(key)}>{labels[key]}</button>)}
  </div>
  <p role="status" className="result-count">{results.length} {t('results','項結果')}{query&&` · “${query}”`}</p>
  {results.length===0?<div className="public-note">
   <h2>{t('No search results','找不到符合的結果')}</h2>
   <p>{t('Try a shorter keyword, select All, or check which data is available.','請縮短關鍵字、切回全部類型，或查看資料範圍。')}</p>
   <a href={`/${locale}/coverage/`}>{t('Check coverage','查看資料範圍')} →</a>
  </div>:<div className="search-results">
   {results.map((result,index)=>{
    const listing=result.market?listings[result.market]:undefined;
    const story=result.type==='article'?publishedNews.find(article=>article.id===result.id):undefined;
    const cover=story?newsEditorialCover(story,locale):null;
    const thumbnail=cover&&!cover.attribution?cover.smallSrc??cover.src:null;
    const screening=result.id==='member-value-screen';
    const dual=pair&&['2330','TSM'].includes(result.id);
    const date=story?.published||reports.find(x=>x.id===result.id)?.publishedOn||newsPreview.documents.find(x=>x.id===result.id)?.publishedOn;
    return <React.Fragment key={result.href+result.id}>
     {type==='all'&&results[index-1]?.type!==result.type&&<h2 className="qp-search-group">{screening?t('Screener · active membership','選股工具 · 需有效資格'):labels[result.type]}</h2>}
     <a className={`search-result search-result--${result.type}${thumbnail?' has-result-thumbnail':''}`} key={result.type+result.id} href={result.href}
     hrefLang={result.destinationLocale?researchLocaleTags[result.destinationLocale]:undefined}>
     <div className="search-result-copy">
      <div className="search-result-labels">
       <span className="result-type">{screening?t('Screener','選股工具'):labels[result.type]}</span>
       {date&&<time dateTime={date}>{date}</time>}
       {result.destinationLocale&&<PublicLinkLanguage locale={readingLocale} language={result.destinationLocale}/>}
       {listing&&<span>{[...listing,result.exchange].filter(Boolean).join(' · ')}</span>}
       {result.status!=='public'&&<span className={`access-label ${result.status}`}>{
        result.status==='member'?t('Research / Pro tools','工具需 Research／Pro'):
        result.status==='preview'?t('Public preview','公開預覽'):t('Not connected / released','尚未接入／發布')
       }</span>}
      </div>
      <h2 lang={researchLocaleTags[result.titleLocale]}>{dual?(result.id==='2330'?t('TSMC 2330 · Taiwan · TWD','台積電 2330 · 台股 · TWD'):t('TSMC TSM · U.S. ADR · USD','台積電 TSM · 美股 ADR · USD')):result.title}</h2>
      {dual&&<small>{result.title}</small>}
      <p lang={researchLocaleTags[result.summaryLocale]}>{result.summary}</p>
     </div>
    {thumbnail&&<img className="search-result-thumbnail" src={thumbnail} alt="" width="112" height="63" loading="lazy" decoding="async"/>}
    </a>
    {story&&<HistoricalNote item={story} locale={locale}/>}
    {screening&&<div className="qp-related">
     <a href={publicContentHref(readingLocale,'/methodology/')}>{t('Public methodology','公開估值方法')} →</a>
     {result.href.includes('screenMarket=TW')&&reports.filter(r=>r.market==='TW'&&r.topic==='valuation').slice(0,1).map(r=>
      <a key={r.id} href={'/'+readingLocale+'/reports/'+r.id+'/'}>{t('Public case','公開案例')} · {r.primary?.symbol} · {r.publishedOn}</a>)}
    </div>}</React.Fragment>;
   })}
  </div>}
 </section>;
}
const directoryMarkets=[
 ['US','U.S.','美股'], ['JP','Japan','日股'], ['KR','Korea','韓股'], ['TW','Taiwan','台股'],
] as const;
const directoryPageSize=8;
const starterProfiles=['NVDA','IVV','7203','005930','2330','0050','006208','QQQM'];

export function InstrumentDirectory({locale}:{locale:string}){
 const t=words(locale);
 function readFilters(){
  const params=new URLSearchParams(typeof window==='undefined'?'':window.location.search);
  const type=params.get('type');
  const market=params.get('market');
  const page=Number(params.get('page'));
  return {type:type==='stock'||type==='etf'?type:'all',query:(params.get('q')||'').slice(0,120),
   market:directoryMarkets.some(([code])=>code===market)?market||'':'',
   page:Number.isSafeInteger(page)&&page>0?page:1};
 }
 const [filters,setFilters]=useState(readFilters);
 const {type,query,market}=filters;
 useEffect(()=>{
  const restore=()=>setFilters(readFilters());
  window.addEventListener('popstate',restore);
  return()=>window.removeEventListener('popstate',restore);
 },[]);
 function update(changes:Partial<typeof filters>){
  const next={...filters,page:1,...changes};
  const params=new URLSearchParams(window.location.search);
  const nextQuery={q:next.query,type:next.type==='all'?'':next.type,market:next.market,page:next.page===1?'':String(next.page)};
  for(const [key,value] of Object.entries(nextQuery)) {
   if(value)params.set(key,value);
   else params.delete(key);
  }
  history.replaceState(history.state,'',location.pathname+(params.size?'?'+params:'')+location.hash);
  setFilters(next);
  window.dispatchEvent(new Event('qpl-search-change'));
 }
 const filtered=searchCatalog(query,type,readingPublicLocale(locale)).filter(row=>{
  if(row.type!=='stock'&&row.type!=='etf') return false;
  return !market||findPublicInstrument(row.id)?.market===`${market}-listed`;
 });
 const rows=!query.trim()&&!market&&type==='all'?[
  ...starterProfiles.flatMap(symbol=>filtered.filter(row=>row.id===symbol)),
  ...filtered.filter(row=>!starterProfiles.includes(row.id)),
 ]:filtered;
 const pages=Math.max(1,Math.ceil(rows.length/directoryPageSize));
 const page=Math.min(filters.page,pages);
 const first=(page-1)*directoryPageSize;
 return <section id="instrument-directory" className="instrument-directory" aria-labelledby="instrument-directory-heading">
  <div className="public-section-head instrument-directory-heading">
   <h2 id="instrument-directory-heading">{t('Stock & ETF directory','股票與 ETF 目錄')}</h2>
   <a className="btn primary" href="#comparison">{t('Open comparison tools','直接比較標的')} ↓</a>
  </div>
  <div className="eq-controls instrument-directory-controls">
   <label>{t('Find an instrument','搜尋標的')}<input type="search" maxLength={120} value={query}
    onChange={event=>update({query:event.target.value})} placeholder={t('Ticker or company name','代號或公司名稱')}/></label>
   <label>{t('Asset type','標的類型')}<select value={type} onChange={event=>update({type:event.target.value})}>
    <option value="all">{t('Stocks & ETFs','股票與 ETF')}</option><option value="stock">{t('Stocks','股票')}</option><option value="etf">ETF</option>
   </select></label>
   <label>{t('Listing market','上市市場')}<select value={market} onChange={event=>update({market:event.target.value})}>
    <option value="">{t('All markets','全部市場')}</option>
    {directoryMarkets.map(([value,en,zh])=><option key={value} value={value}>{t(en,zh)}</option>)}
   </select></label>
  </div>
  {rows.length>0?<>
   <div id="instrument-results" className="instrument-grid instrument-directory-results">
    {rows.slice(first,first+directoryPageSize).map(row=>{
     const listing=findPublicInstrument(row.id);
     const marketLabel=directoryMarkets.find(([code])=>listing?.market===`${code}-listed`);
     return <a key={row.id} href={row.href}>
      <strong>{row.id}</strong><span>{row.title.slice(row.id.length+3)}</span>
      <small>{marketLabel&&t(marketLabel[1],marketLabel[2])} · {row.type==='etf'?'ETF':t('Stock','股票')}</small>
     </a>;
    })}
   </div>
   <div className="instrument-directory-footer">
    <p role="status">{t(`${first+1}–${Math.min(first+directoryPageSize,rows.length)} of ${rows.length} profiles`,`第 ${first+1}–${Math.min(first+directoryPageSize,rows.length)} 個，共 ${rows.length} 個標的`)}</p>
    {pages>1&&<nav className="instrument-directory-pagination" aria-label={t('Instrument pages','標的結果頁次')}>
     <button className="btn" type="button" aria-controls="instrument-results" disabled={page===1} onClick={()=>update({page:page-1})}>{t('Previous','上一頁')}</button>
     <button className="btn" type="button" aria-controls="instrument-results" disabled={page===pages} onClick={()=>update({page:page+1})}>{t('Next','下一頁')}</button>
    </nav>}
   </div>
  </>:<p className="public-note" role="status">{t('No profiles match these filters.','找不到符合條件的標的。')} <a href={`/${locale}/coverage/`}>{t('View coverage','查看資料範圍')}</a></p>}
  <nav className="instrument-directory-topics" aria-label={t('Related investment research','相關投資研究')}>
   <a href="#research-preview">{t('Public research preview','公開研究預覽')} ↓</a>
   <a href={`/${locale}/library/biotech-etf-comparison/`}>{t('Biotech ETF comparison','生技 ETF 比較')} →</a>
   <a href={`/${locale}/digital/`}>{t('Digital asset research','加密資產研究')} →</a>
  </nav>
 </section>;
}
export function CoveragePage({locale}:{locale:string}){
 const t=words(locale);
 const scopes:Record<string,[string,string]> = {
  macro:[t('U.S. · Japan · Korea · Taiwan','美國・日本・韓國・台灣'),'macro'],
  'fx-gold':[t('Federal Reserve · ECB','聯準會・歐洲央行'),'markets'],
  digital:[t('Protocols · issuers','協定・發行機構'),'digital'],
  attention:[t('Regulators · exchanges · issuers','監管機構・交易所・發行商'),'news'],
  models:[t('Financial research','財務研究'),'methodology'],
  'global-lottery':[t('Taiwan · United States','台灣・美國'),'lottery'],
 };
 const rows=[
  {id:'financials',name:t('Company financials & ETF costs','公司財報與 ETF 費用'),
   sources:t('Company filings · fund issuers','公司申報・基金發行商'),path:'research',
   detail:t('Selected public previews are available. Full company figures require Research or Pro.','提供部分公開預覽。完整公司數字需 Research 或 Pro。')},
  ...coverageTopics.map(topic=>({id:topic.id,name:t(topic.en,topic.zh),sources:scopes[topic.id][0],path:scopes[topic.id][1],detail:t(topic.enText,topic.zhText)})),
 ];
 return <section className="data-coverage-page" aria-labelledby="data-coverage-title">
  <h1 id="data-coverage-title">{t('Data coverage','資料範圍')}</h1>
  <p className="public-lead">{t('Check which sources and tools are available. Each linked page shows the periods or dates for its records.','查各類資料源與工具的可用範圍，並在對應頁面核對收錄期間及日期。')}</p>
  <MarketCoverage locale={locale}/>
  <div className="coverage-data-list">
   <div className="coverage-data-head" aria-hidden="true"><span>{t('Data','資料類型')}</span><span>{t('Scope & sources','市場／來源')}</span><span>{t('Current coverage','收錄狀態')}</span></div>
   {rows.map(row=><section id={row.id} key={row.id} className="coverage-data-row">
    <h2><a href={`/${locale}/${row.path}/`}>{row.name}</a></h2>
    <span>{row.sources}</span>
    <p>{row.detail}</p>
   </section>)}
  </div>
  <div className="public-actions"><a className="btn" href={`/${locale}/pricing/`}>{t('Check membership access','查看各方案權益')} →</a></div>
 </section>;
}
export function AssetPage({locale,symbol}:{locale:string;symbol:string}){
 useRecentAsset(symbol);
 const [headline,setHeadline]=useState<AssetHeadline>();
 const readingLocale=readingPublicLocale(locale),t=publicWords(readingLocale);
 type Profile=ReturnType<typeof findPublicInstrument>&{
  newsOnly?:boolean;nameZh?:string;exchange?:string;benchmark?:string;calendarPilot?:boolean;preview?:boolean;issuerUrlZh?:string;issuerUrl?:string;
 };
 const asset:Profile|undefined=findPublicInstrument(symbol);
 const member=useMemberAccess(Boolean(asset&&!asset.newsOnly&&asset.type==='stock'));
 useEffect(()=>{
  function followSection(){
   const id=location.hash.slice(1);
   if(['asset-research','asset-updates','asset-dividends','asset-calendar','asset-financial-analysis'].includes(id))
    document.getElementById(id)?.scrollIntoView({block:'start',behavior:'instant'});
  }
  followSection();
  window.addEventListener('hashchange',followSection);
  return ()=>window.removeEventListener('hashchange',followSection);
 },[symbol]);
 const full=member.status==='ready'&&['research','pro'].includes(member.access.plan);
 if (!asset) return null;
 const landing=instrumentLandings[symbol];
 const localizedLanding=localizedInstrumentProfile(readingLocale,symbol)||landing?.[locale];
 const isFund=asset.type==='etf', taiwan=asset.market==='TW-listed';
 const isGoldTrust=symbol==='IAU';
 const asiaMarket=asset.market==='JP-listed'?'JP':asset.market==='KR-listed'?'KR':null;
 const market=asiaMarket||(taiwan?'TW':'US');
 const marketLabel={
  US:t('U.S.-listed','美國上市'),
  TW:t('Taiwan-listed','台灣上市'),
  JP:t('Japan-listed','日本上市'),
  KR:t('Korea-listed','韓國上市'),
 }[market];
 const listing=listings.find(item=>item.symbol===symbol&&item.market===market);
 const name=locale==='zh-hant'&&listing?listingName(locale,listing):localizedLanding?.name||(locale==='zh-hant'&&asset.nameZh)||asset.name;
 const currency={US:'USD',TW:'TWD',JP:'JPY',KR:'KRW'}[market];
 const fund=ETFS.find(item=>item.symbol===symbol);
 const benchmarkPeers=fund?ETFS.filter(item=>item.symbol!==symbol&&item.benchmark===fund.benchmark):[];
 const fundGroup=fund?ETFS.filter(item=>item.symbol!==symbol&&item.group===fund.group&&!benchmarkPeers.includes(item)):[];
 const nasdaqPeer=symbol==='QQQ'?'QQQM':symbol==='QQQM'?'QQQ':null;
 const fundPeers=nasdaqPeer?[findPublicInstrument(nasdaqPeer)!]:[...benchmarkPeers,...fundGroup].map(item=>findPublicInstrument(item.symbol)!);
 const equityPeers=asset.sector?publicInstrumentProfiles.filter(item=>item.type==='stock'&&item.market===asset.market&&
  item.symbol!==symbol&&item.sector===asset.sector):[];
 const relatedProfiles=(isFund?fundPeers:equityPeers).slice(0,3);
 const comparisonPeer=benchmarkPeers[0]?.symbol||fundGroup[0]?.symbol||'IVV';
 const compare=new URLSearchParams({case:taiwan?'taiwan-inflation':symbol==='SGOV'||isGoldTrust?'inflation':'ai-capex',symbols:`${symbol},${comparisonPeer}`,
  period:'ttm',benchmark:'IVV'});
 const peer=symbol==='TSM'?'2330':symbol==='2330'?'TSM':null;
 const issuerUrl=(locale==='zh-hant'&&asset.issuerUrlZh) || asset.issuerUrl || fund?.url;
 const compareLink=coreEtfComparisonHref(readingLocale,symbol)??(nasdaqPeer?nasdaqFundComparisonHref(readingLocale):
  listingStudyHref(readingLocale,market,symbol,asset.newsOnly?undefined:compare));
 const articleFilters={...readNewsReaderFilters(),q:symbol};
 const relatedArticles=matchingResearchArticles(publishedNews,articleFilters);
 const referenceArticle=relatedArticles.find(item=>item.id===`${symbol.toLowerCase()}-${isFund?'fund':'stock'}-research`)
  ??(peer?relatedArticles.find(item=>item.category==='company-revenue'&&item.symbols?.includes(peer)):undefined);
 const researchLabel=isFund?t('Fund facts & risks','基金資料與風險'):asset.newsOnly?t('Sources & research','來源與研究'):t('Financials & chart','財務與圖表');
 const goldBackHref=isGoldTrust
  ?publicContentHref(readingLocale,`/markets/${fxSelectionQuery(readFxSelection(typeof window==='undefined'?'':window.location.search))}#gold-research`)
  :null;
 return <>
  <nav className="breadcrumbs asset-breadcrumbs" aria-label={t('Breadcrumb','所在位置')}>
   <a href={`/${locale}/`}>{t('Market overview','市場總覽')}</a><span aria-hidden="true">/</span>
   <a href={`/${locale}/research/`}>{t('Stocks & ETFs','股票與 ETF')}</a><span>/ {symbol}</span>
  </nav>
  <header className="asset-heading asset-summary">
   <p className="eyebrow">{isGoldTrust?t('Gold trust','黃金信託'):isFund?'ETF':t('Stock','股票')} · {marketLabel}{asset.exchange&&` · ${asset.exchange}`}</p>
   <h1>{symbol} <span>{name}</span></h1>
   <p className="asset-quote-note">{t('Trading currency','交易幣別')} · {currency} · {t('No live quote feed','未接入即時行情')}</p>
   {isFund?<FundHighlights locale={readingLocale} symbol={symbol} market={market} benchmark={asset.benchmark}/>:
    <dl className="asset-highlights">
     <div><dt>{t('Latest on file','最近收錄公告')}</dt>
      <dd aria-live="polite"><a href={asiaMarket?"#asset-updates":"#instrument-news-period"} className="asset-headline"><span>{asiaMarket?asiaHeadline(readingLocale,asiaMarket,symbol):
       headline?.symbol===symbol?headline.label:t('Checking…','查詢中…')}</span></a></dd></div>
     <div><dt>{t('Next event','下一事件')}</dt>
      <dd><a href="#asset-calendar"><NextAssetEvent locale={readingLocale} symbol={symbol} market={market}/></a></dd></div>
    </dl>}
   <div className="actions asset-actions">
    {isFund&&!asset.newsOnly?<a className="btn primary" href={compareLink}>{t('Compare side by side','並排比較')} →</a>:
     <a className="btn primary" href="#asset-updates">{t('News & research','新聞與研究')} <span aria-hidden="true">↓</span></a>}
    {!asset.calendarPilot&&<FollowButton locale={readingLocale} symbol={symbol}/>}
   </div>
   {landing&&<p className="public-lead">{localizedLanding?.description || asset.summary[locale]}</p>}
   {!asset.calendarPilot&&<div className="asset-secondary">
    {!fund&&<a href={compareLink}>{asset.newsOnly?t('Open research tools','開啟研究工具'):t('Compare & save research','比較與保存研究')} →</a>}
    {isFund&&!asset.newsOnly&&<a href="#asset-updates">{t('News & research','新聞與研究')} ↓</a>}
    <a href={workspaceHref(readingLocale,'portfolio',new URLSearchParams({symbol,market}))}>{t('Add to my holdings','加入我的持倉')} →</a>
   </div>}
   {peer&&<p className="paired-listing"><a href={instrumentHref(locale,peer)}>{t('Other TSMC listing','台積電另一上市標的')} · {peer} →</a></p>}
   {goldBackHref&&<div className="asset-summary-links"><a href={goldBackHref}>← {t('Back to gold and currencies','返回黃金與外匯')}</a></div>}
   {landing&&<div className="asset-summary-links">
    {landing.links.map(link=><a key={link.url || link.path} href={link.url || `/${locale}/${link.path}/`} rel={link.url?'noreferrer':undefined}>
     {isFund&&link.path?.startsWith('news/')&&/compare/i.test(link.en)?t('Read comparison article','讀比較文章'):link[locale]} {link.url?'↗':'→'}
    </a>)}
   </div>}
  </header>
  <nav className="search-tabs asset-jump-links" aria-label={t('On this instrument page','此標的頁導覽')}>
   <a className="btn" href="#asset-research">{researchLabel}</a>
   <a className="btn" href="#asset-calendar">{t('Official schedule','官方日程')}</a>
   <a className="btn" href="#asset-dividends">{t('Dividends & distributions','股息與配息')}</a>
  </nav>
  {isFund&&<div id="asset-research" className="asset-fund-panel">
   <AssetFundOverview locale={readingLocale} symbol={symbol} market={market} issuerUrl={issuerUrl}
    currency={currency} benchmark={asset.benchmark} compareHref={asset.newsOnly?undefined:compareLink}/>
   {fund&&<div className="asset-investor-panel"><FundProfile locale={locale} symbol={symbol}/></div>}
  </div>}
  {!isFund&&asset.preview&&<div id="asset-research" className="asset-research-panel">
   <PublicQuarterlyChart locale={readingLocale}/>
   <a href="#asset-financial-analysis">{t('Explore detailed financials','查看完整財務分析')} ↓</a>
  </div>}
  {!landing&&<p className="public-lead">{localizedLanding?.description || asset.summary[locale]}</p>}
  <div className="asset-investor-workspace">
   <section id="asset-updates" className="market-front-section asset-news-section asset-investor-panel" aria-labelledby="asset-updates-heading" tabIndex={-1}>
    <div className="public-section-head asset-news-heading">
     <h2 id="asset-updates-heading">{t('{symbol} news & research','{symbol} 新聞與研究').replace('{symbol}',symbol)}</h2>
    </div>
    {asiaMarket
     ? <AsiaMarketNews locale={readingLocale} market={asiaMarket} limit={3} filters={{q:symbol}}/>
     : <AssetNewsFeed onHeadline={isFund?undefined:setHeadline} locale={readingLocale} symbol={symbol} market={market}/>}
    {relatedArticles.length>0&&<div className="asset-news-links">
     {referenceArticle&&!landing?.links.some(link=>link.path===`news/${referenceArticle.id}`)&&
      <a href={`/${locale}/news/${referenceArticle.id}/`}>{t('Read the research guide','閱讀基礎研究')} →</a>}
     <a className="research-news-jump asset-related-articles" href={articleDirectoryHref(readingLocale,articleFilters)}>
      {t(relatedArticles.length===1?'Browse the research article':'Browse all {count} research articles',
       '查看全部 {count} 篇相關文章').replace('{count}',String(relatedArticles.length))} →
     </a>
    </div>}
   </section>
   <div className="asset-schedule-panel asset-investor-panel">
    <section id="asset-calendar" className="market-front-section" aria-labelledby="asset-calendar-heading">
     <h2 id="asset-calendar-heading">{t('Upcoming official events','近期官方日程')}</h2>
     <UpcomingMarketEvents locale={readingLocale} symbol={symbol} profileMarket={market} limit={2}/>
     {issuerUrl&&!fund&&<a href={issuerUrl} rel="noreferrer">{t('Issuer information','發行機構資料')} ↗</a>}
    </section>
    <AssetDividendCalendar locale={readingLocale} market={market} symbol={symbol} issuerUrl={issuerUrl}/>
   </div>
  </div>
  {!fund&&<section id={isFund||asset.preview?'asset-financial-analysis':'asset-research'} className="asset-research-panel">
   {asset.newsOnly ? <div className="public-note">
    <h2>{t('Public sources and research','公開來源與研究')}</h2>
    <p>{t('Use the issuer sources on this page to verify the announcement. Financial comparison data for this listing is pending.','可由此頁發行機構來源核對公告。此交易標的的財務比較資料尚未接入。')}</p>
    {asset.calendarPilot&&issuerUrl
     ? <a href={issuerUrl} rel="noreferrer">{t('Open issuer information','查看發行機構資料')} ↗</a>
     : <a href={compareLink}>{t('Open research tools','前往研究工具')} →</a>}
   </div> :
   full||asset.preview ? <ResearchEntry locale={readingLocale} initialQuery={symbol} focused/> : <div className="public-note">
    <h2>{member.status==='loading'?t('Checking access…','確認使用資格中…'):member.status==='error'?t('Membership could not be confirmed','無法確認會員資格'):t('Financial research access','財務研究存取')}</h2>
    <p>{t('Detailed financial research requires active Research or Pro access.','詳細財務研究需要有效 Research 或 Pro 資格。')}</p>
    {member.status==='error' ? <button className="btn" onClick={member.retry}>{t('Retry access check','重新確認資格')}</button> :
     member.status==='guest' ? <a className="btn primary" href={loginHref(readingLocale,instrumentHref(readingLocale,symbol))}>{t('Sign in and return here','登入後回到此標的')} →</a> : null}
    <p><a href={`/${locale}/pricing/`}>{t('Check membership plans','查看會員方案')}</a></p>
   </div>}
  </section>}
  {relatedProfiles.length>0&&<section className="public-note asset-related-profiles">
   <h2>{isFund?t('Compare related funds','比較同類基金'):t('Explore same-sector companies','比較同產業公司')}</h2>
   <div className="quick-symbols">{relatedProfiles.map(profile=>{
    const path=`/assets/${profile.symbol}/`;
    const language=publicContentLocale(readingLocale,path);
    const name=localizedInstrumentProfile(language,profile.symbol)?.name ?? ((language==='zh-hant'&&profile.nameZh)||profile.name);
    const tag=researchLocaleTags[language];
    return <a href={publicContentHref(readingLocale,path)} hrefLang={tag} key={profile.symbol}>
     <span lang={tag}>{profile.symbol} · {name}</span> → <PublicLinkLanguage locale={readingLocale} language={language}/>
    </a>;
   })}</div>
  </section>}
 </>;
}
