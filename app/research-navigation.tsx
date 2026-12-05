import {FundProfile} from './research-path';
import {ETFS} from './etf-catalog.mjs';
import React,{useEffect,useRef,useState} from 'react';
import {AI_SECTORS,coverageTopics,findInstrument,findPublicInstrument,instrumentHref,publicInstrumentProfiles,publicInstruments} from './instrument-catalog.mjs';
import {searchCatalog,SEARCH_TYPES} from './site-search.mjs';
import {useMemberAccess,PublicMemberAccess} from './use-member-access';
import {ResearchEntry} from './equity-research';
import {UpcomingMarketEvents} from './public-market-updates';
import {publishedNews} from './news-articles.mjs';
import {instrumentLandings} from './public-page-meta.mjs';
import {articleDirectoryHref,matchingResearchArticles,readNewsReaderFilters} from './news-reader-state.mjs';
import {HomeMarketNews} from './home-market-news';
import {trackCalendar} from './calendar-analytics.mjs';
import {AssetNewsFeed} from './member-news-feed';
import {AsiaMarketNews} from './asia-market-news';
import {AssetDividendCalendar} from './asset-dividend-calendar';
import {FollowButton} from './public-engagement';
import {loginHref} from './return-path.mjs';
import './research-news-entry.css';
import './public-navigation.css';
import './asset-news.css';
import './site-search.css';
import './market-home-layout.css';
const words=(locale:string)=>(en:string,zh:string)=>locale==='zh-hant'?zh:en;
const queryParam=(key:string,fallback='')=>typeof window==='undefined'?fallback:new URLSearchParams(window.location.search).get(key)||fallback;
export function SearchBox({locale,compact=false}:{locale:string;compact?:boolean}){
 const t=words(locale);
 return <form role="search" className={`global-search${compact?' compact':''}`} action={`/${locale}/search/`}>
  <label><span className="sr-only">{t('Search across QuantPath','搜尋 QuantPath 全站')}</span>
   <input name="q" type="search" maxLength={120} placeholder={t('Ticker, name or topic','股票代號、公司或主題')}/>
  </label>
  <button className="btn primary" type="submit">{t('Search','搜尋')}</button>
 </form>;
}
export function SiteHeader({locale,page}:{locale:string;page:string}){
 const t=words(locale);
 const [locationSuffix,setLocationSuffix]=useState('');
 const toolMenu=useRef<HTMLDetailsElement>(null);
 const newsSection=page==='news'||page.startsWith('news/');
 const newsPage=newsSection||page.startsWith('assets/');
 const preserveFragment=newsPage||page==='macro';
 useEffect(()=>{
  const read=()=>setLocationSuffix(window.location.search+(preserveFragment?window.location.hash:''));
  read();
  const events=['qpl-search-change','popstate','hashchange'];
  events.forEach(event=>window.addEventListener(event,read));
  return()=>events.forEach(event=>window.removeEventListener(event,read));
 },[page,preserveFragment]);
 useEffect(()=>{
  const closeOutside=(event:PointerEvent)=>{
   const menu=toolMenu.current;
   if(menu?.open&&!menu.contains(event.target as Node)) menu.open=false;
  };
  document.addEventListener('pointerdown',closeOutside);
  return ()=>document.removeEventListener('pointerdown',closeOutside);
 },[]);
 const mainNav=[
  ['',t('Markets','市場總覽')],
  ['research',t('Stocks & ETFs','股票與 ETF')],
  ['news',t('News','新聞與研究')],
 ];
 const toolNav=[
  ['macro',t('Market calendar','市場行事曆')],
  ['study',t('Compare & save research','比較與保存研究')],
  ['library',t('Research guides','研究指南')],
  ['markets',t('Gold & FX','黃金與外匯')],
  ['digital',t('Digital assets','數位資產')],
  ['coverage',t('Data coverage','資料範圍')],
  ['lottery',t('Lottery tools','樂透工具')],
 ];
 const current=(path:string)=>page===path||path==='research'&&page.startsWith('assets/')||path==='news'&&page.startsWith('news/');
 const languagePath=(language:string)=>`/${language}/${page}${page?'/':''}${locationSuffix}`;
 return <header className={`public-header${newsPage||page===''?' public-header--market-news':''}${page===''?' public-header--home':''}`}>
  <div className="header-top">
   <a className="brand" href={`/${locale}/`}><img src="/favicon.svg" alt=""/><strong>QuantPath <em>Labs</em></strong></a>
   {newsPage?<div role="group" className="news-language-switch" aria-label={t('Reading language','閱讀語言')}>
    {([['zh-hant','zh-Hant','繁體中文'],['en','en','English']] as const).map(([id,lang,label])=>
     id===locale?<span key={id} lang={lang} aria-current="page">{label}</span>:
      <a key={id} href={languagePath(id)} hrefLang={lang} lang={lang}>{label}</a>)}
   </div>:<a className="locale-link" href={languagePath(locale==='en'?'zh-hant':'en')} hrefLang={locale==='en'?'zh-Hant':'en'}>{locale==='en'?'繁體中文':'English'}</a>}
   <PublicMemberAccess locale={locale} path={`/${locale}/${page}${page?'/':''}`}/>
  </div>
  <div className="header-bottom">
   <nav aria-label={t('Main navigation','主要導覽')}>
    {mainNav.map(([path,label])=><a key={path} href={`/${locale}/${path}${path?'/':''}`} aria-current={current(path)?'page':undefined}>{label}</a>)}
    <details className="public-tool-nav" ref={toolMenu} onBlur={event=>{
     if(!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open=false;
    }} onKeyDown={event=>{
     if(event.key!=='Escape'||!event.currentTarget.open) return;
     event.preventDefault();
     event.currentTarget.open=false;
     event.currentTarget.querySelector('summary')?.focus();
    }}>
     <summary>{t('Tools','研究工具')} <span className="public-tools-arrow" aria-hidden="true">▾</span></summary>
     <ul>{toolNav.map(([path,label])=><li key={path}><a href={`/${locale}/${path}/`} aria-current={current(path)?'page':undefined}>{label}</a></li>)}</ul>
    </details>
   </nav>
   {page!==''&&page!=='search'&&!newsSection&&<SearchBox locale={locale} compact/>}
  </div>
 </header>;
}
export function ResearchHome({locale}:{locale:string}){
 const t=words(locale);
 return <div className="market-home-page">
  <section className="research-home-hero market-home-hero">
   <h1>{t('Stocks & market news','查股票、看市場新聞')}</h1>
   <SearchBox locale={locale}/>
   <nav className="home-calendar-shortcuts" aria-label={t('Calendar shortcuts','行事曆捷徑')}>
    <a href={`/${locale}/macro/#calendar`} onClick={()=>trackCalendar('open',{surface:'home'})}>
     {t('Market calendar','市場行事曆')} <span aria-hidden="true">→</span>
    </a>
    <a href={`/${locale}/macro/?type=dividend&days=10#calendar`}
     onClick={()=>trackCalendar('open',{surface:'home',type:'dividend',range:10})}>
     {t('Dividend calendar','配息日曆')} <span aria-hidden="true">→</span>
    </a>
   </nav>
   <nav className="home-profile-links" aria-label={t('Popular profiles','常看標的')}>
    <span aria-hidden="true">{t('Popular profiles','常看標的')}</span>
    {['NVDA','MSFT','IVV','2330'].map(symbol=><a key={symbol} href={instrumentHref(locale,symbol)}>
     {symbol==='2330'?t('TSMC · 2330','台積電 · 2330'):symbol}
    </a>)}
   </nav>
  </section>
  <HomeMarketNews locale={locale}/>
  <section className="home-resource-section" aria-labelledby="home-industry-heading">
   <div className="home-resource-heading">
    <h2 id="home-industry-heading">{t('Explore by industry','依產業找股票')}</h2>
    <a href={`/${locale}/research/`}>{t('All stocks & ETFs','全部股票與 ETF')} <span aria-hidden="true">→</span></a>
   </div>
   <div className="home-resource-grid">{Object.entries(AI_SECTORS).map(([id,sector]:any)=>{
    const companies=publicInstruments.filter(asset=>asset.sector===id);
    return <a className="home-resource-card" key={id} href={`/${locale}/search/?type=stock&q=${encodeURIComponent(sector[locale])}`}>
     <h3>{sector[locale]}</h3><span className="home-resource-arrow" aria-hidden="true">↗</span>
     <p className="home-resource-meta">
      <span>{companies.slice(0,3).map(asset=>asset.symbol).join(' · ')}</span>
      <span>{companies.length} {t('companies','家公司')}</span>
     </p>
    </a>;
   })}</div>
  </section>
  <section className="home-resource-section" aria-labelledby="home-research-tools-heading">
   <div className="home-resource-heading"><h2 id="home-research-tools-heading">{t('Research tools','研究工具')}</h2></div>
   <div className="home-resource-grid">
    {[
     ['study',t('Compare companies and ETFs','比較公司與 ETF'),t('Compare reporting periods, fund exposure, and original filings.','比較財報期間、基金曝險及原始公告。')],
     ['library/stock-etf-research',t('Read financials and fund fees','讀懂財報與基金費用'),t('Check which dates and amounts can be compared.','先確認可比較的日期及費用口徑。')],
     ['coverage',t('Check available data','查看資料範圍'),t('Find source coverage and available research tools.','查詢涵蓋的來源與可使用的研究工具。')],
    ].map(([path,title,description])=><a className="home-resource-card" key={path} href={`/${locale}/${path}/`}>
     <h3>{title}</h3><span className="home-resource-arrow" aria-hidden="true">→</span>
     <p>{description}</p>
    </a>)}
   </div>
  </section>
 </div>;
}
export function SearchPage({locale}:{locale:string}){
 const t=words(locale);
 const [query,setQuery]=useState(()=>queryParam('q').slice(0,120));
 const [type,setType]=useState(()=>SEARCH_TYPES.includes(queryParam('type'))?queryParam('type'):'all');
 const results=searchCatalog(query,type,locale);
 const labels:Record<string,string>={
  all:t('All','全部'),stock:t('Stocks','股票'),etf:'ETF',guide:t('Guides','指南'),
  article:t('Articles','文章'),event:t('Filings','申報'),coverage:t('Coverage','資料範圍'),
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
     placeholder={t('Symbol, company or topic','股票代號、公司或主題')}/>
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
   {results.map(result=><a className="search-result" key={result.type+result.id} href={result.href}>
    <h2>{result.title}</h2>
    <div>
     <span className="result-type">{labels[result.type]}</span>
     {result.status!=='public'&&<span className={`access-label ${result.status}`}>{
      result.status==='member'?t('Public profile · Research / Pro tools','公開資料頁 · 工具需 Research／Pro'):
      result.status==='preview'?t('Public preview','公開預覽'):t('Not connected / released','尚未接入／發布')
     }</span>}
    </div>
    <p>{result.summary}</p>
   </a>)}
  </div>}
 </section>;
}
export function InstrumentDirectory({locale}:{locale:string}){const t=words(locale),[type,setType]=useState('all'),[query,setQuery]=useState('');const rows=searchCatalog(query,type,locale).filter(x=>['stock','etf'].includes(x.type));return <section className="instrument-directory"><p className="eyebrow">{t('INSTRUMENT DIRECTORY','標的目錄')}</p><h2>{t('Start with a company or ETF','先找到公司或 ETF')}</h2><p>{t('Profiles are public. Each profile explains its available financial data and access requirements.','標的資料頁公開瀏覽；各頁標示可用財務資料與使用資格。')}</p><div className="eq-controls"><label>{t('Search all profiles','搜尋全部標的')} · {publicInstrumentProfiles.length}<input type="search" maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Symbol or company name','代號或公司名稱')}/></label><label>{t('Asset type','標的類型')}<select value={type} onChange={e=>setType(e.target.value)}><option value="all">{t('Stocks & ETFs','股票與 ETF')}</option><option value="stock">{t('Stocks','股票')}</option><option value="etf">ETF</option></select></label><a className="btn" href="#comparison">{t('Open comparison tools','開啟比較工具')} ↓</a></div><p role="status">{rows.length} {t('profiles','個標的')}</p>{rows.length?<div className="instrument-grid">{rows.map(r=><a key={r.id} href={r.href}><strong>{r.id}</strong><span>{r.title.split(' · ')[1]}</span><small>{r.type==='etf'?t('Public fund profile','公開基金資料'):r.status==='preview'?t('Public preview','公開預覽'):r.status==='public'?t('Public event coverage','公開事件資料'):'Research / Pro'}</small></a>)}</div>:<p className="public-note">{t('Symbol not covered. A paid plan does not add unlisted symbols.','此標的不在目前範圍；付費方案不會新增尚未列入的標的。')} <a href={`/${locale}/coverage/`}>{t('View coverage','查看資料範圍')}</a></p>}</section>}
export function CoveragePage({locale}:{locale:string}){const t=words(locale);return <><p className="eyebrow">QUANTPATH / COVERAGE</p><h1>{t('Know what is available','清楚知道，可以研究什麼')}</h1><p className="public-lead">{t('Market, data and membership are separate. A paid plan unlocks existing tools; it does not create missing data or validate a model.','市場範圍、資料與會員資格各自標示。付費資格開啟既有工具，不會補上尚未接入的資料，也不代表模型已驗證。')}</p><div className="public-grid public-grid-two"><section className="public-card"><span className="access-label preview">{t('Available','可使用')}</span><h2>{t('Company financials & ETF costs','公司財報與 ETF 費用')}</h2><p>{t('50 U.S.-listed companies: annual, quarterly and TTM financials. Fourteen ETF / trust profiles span U.S., Taiwan, Japan and Europe exposures. Full company figures require Research / Pro. Licensed quotes, valuation and validated rankings remain unavailable.','50 家美國上市公司：年度、季度與 TTM 財報。14 檔 ETF／信託涵蓋美國、台灣、日本及歐洲曝險；完整公司數字需 Research／Pro。具授權報價、估值及已驗證排名仍未提供。')}</p><a href={`/${locale}/research/`}>{t('Explore instruments','探索標的')} →</a></section><section className="public-card"><span className="access-label preview">{t('Available','可使用')}</span><h2>{t('Filing events & research guides','申報事件與研究指南')}</h2><p>{t('Public company updates, bilingual guides and source-linked research briefs. The complete SEC filing archive requires Research or Pro.','提供公開公司更新、雙語指南與附來源的研究短評。完整 SEC 申報歷史需 Research 或 Pro。')}</p><a href={`/${locale}/news/`}>{t('Check events','核對事件')} →</a></section></div><h2>{t('Coverage and remaining gaps','資料範圍與待補缺漏')}</h2><div className="public-grid public-grid-two">{coverageTopics.map(x=><section id={x.id} className="public-card" key={x.id}><span className="access-label planned">{t('Check available data and gaps','查看可用資料與缺漏')}</span><h3>{locale==='en'?x.en:x.zh}</h3><p>{locale==='en'?x.enText:x.zhText}</p><a href={`/${locale}/${({macro:'macro','fx-gold':'markets',digital:'digital',attention:'news','global-lottery':'lottery',models:'methodology'})[x.id]}/`}>{t('Open this area','開啟此領域')} →</a></section>)}</div><a className="btn" href={`/${locale}/pricing/`}>{t('Check membership access','查看各方案權益')} →</a></>}
export function AssetPage({locale,symbol}:{locale:string;symbol:string}){
 const t=words(locale), asset=findPublicInstrument(symbol), member=useMemberAccess(Boolean(asset&&!asset.newsOnly&&asset.type==='stock'));
 const full=member.status==='ready'&&['research','pro'].includes(member.access.plan);
 if (!asset) return null;
 const landing=instrumentLandings[symbol];
 const localizedLanding=landing?.[locale];
 const isFund=asset.type==='etf', taiwan=asset.market==='TW-listed';
 const asiaMarket=asset.market==='JP-listed'?'JP':asset.market==='KR-listed'?'KR':null;
 const market=asiaMarket||(taiwan?'TW':'US');
 const marketLabel={
  US:t('U.S.-listed','美國上市'),
  TW:t('Taiwan-listed','台灣上市'),
  JP:t('Japan-listed','日本上市'),
  KR:t('Korea-listed','韓國上市'),
 }[market];
 const taiwan50=['0050','006208'].includes(symbol);
 const compare=new URLSearchParams({case:taiwan?'taiwan-inflation':'ai-capex',symbols:taiwan50?'0050,006208':symbol==='IVV'?'IVV,NVDA':symbol+',IVV',period:'ttm',benchmark:taiwan50?'0050':'IVV'});
 const peer=symbol==='TSM'?'2330':symbol==='2330'?'TSM':null;
 const issuerUrl=(locale==='zh-hant'&&asset.issuerUrlZh) || asset.issuerUrl || ETFS.find(fund=>fund.symbol===symbol)?.url;
 const compareLink=asset.newsOnly ? `/${locale}/study/` : `/${locale}/study/?${compare}`;
 const articleFilters={...readNewsReaderFilters(),q:symbol};
 const relatedArticles=matchingResearchArticles(publishedNews,articleFilters);
 const referenceArticle=relatedArticles.find(item=>item.id===`${symbol.toLowerCase()}-${isFund?'fund':'stock'}-research`);
 return <>
  <nav className="breadcrumbs asset-breadcrumbs" aria-label={t('Breadcrumb','所在位置')}>
   <a href={`/${locale}/`}>{t('Market overview','市場總覽')}</a><span aria-hidden="true">/</span>
   <a href={`/${locale}/research/`}>{t('Stocks & ETFs','股票與 ETF')}</a><span>/ {symbol}</span>
  </nav>
  <header className="asset-heading asset-summary">
   <p className="eyebrow">{isFund?'ETF':t('Stock','股票')} · {marketLabel}{asset.exchange&&` · ${asset.exchange}`}</p>
   <h1>{symbol} <span>{localizedLanding?.name || (locale==='zh-hant'&&asset.nameZh) || asset.name}</span></h1>
   <p className="public-lead">{localizedLanding?.description || asset.summary[locale]}</p>
   {peer&&<p className="paired-listing"><a href={instrumentHref(locale,peer)}>{t('Other TSMC listing','台積電另一上市標的')} · {peer} →</a></p>}
   {landing&&<div className="asset-summary-links">
    {landing.links.map(link=><a key={link.url || link.path} href={link.url || `/${locale}/${link.path}/`} rel={link.url?'noreferrer':undefined}>
     {link[locale]} {link.url?'↗':'→'}
    </a>)}
   </div>}
   <nav className="search-tabs asset-jump-links" aria-label={t('On this instrument page','此標的頁導覽')}>
    <a className="btn" href="#asset-updates">{t('News','最新消息')}</a>
    <a className="btn" href="#asset-calendar">{t('Official schedule','官方日程')}</a>
    <a className="btn" href="#asset-dividends">{t('Dividends & distributions','股息與配息')}</a>
    <a className="btn" href="#asset-research">{asset.newsOnly?t('Sources & research','來源與研究'):isFund?t('Scope & costs','範圍與費用'):t('Financials & chart','財務與圖表')}</a>
   </nav>
  </header>
  <section id="asset-updates" className="market-front-section asset-news-section" aria-labelledby="asset-updates-heading">
   <div className="public-section-head asset-news-heading">
    <h2 id="asset-updates-heading">{t(`${symbol} latest news`,`${symbol} 最新消息`)}</h2>
   </div>
   {asiaMarket
    ? <AsiaMarketNews locale={locale} market={asiaMarket} filters={{q:symbol}}/>
    : <AssetNewsFeed locale={locale} symbol={symbol} market={taiwan?'TW':'US'}/>}
   {relatedArticles.length>0&&<a className="research-news-jump asset-related-articles" href={articleDirectoryHref(locale,articleFilters)}>
    {t(`Browse all ${relatedArticles.length} research ${relatedArticles.length===1?'article':'articles'}`,`查看全部 ${relatedArticles.length} 篇相關文章`)} →
   </a>}
  </section>
  {!asset.calendarPilot&&<div className="actions asset-actions">
   <FollowButton locale={locale} symbol={symbol}/>
   <a className="btn" href={`/${locale}/?${new URLSearchParams({symbol,market:taiwan?'TW':'US'})}#portfolio`}>{t('Add to my holdings','加入我的持倉')} →</a>
  </div>}
  <div className="asset-tags asset-data-scope">
   <span>{asset.calendarPilot?t('Selected announcements and dividends','精選官方公告與股息'):isFund?t('Public fund profile','公開基金資料'):asset.newsOnly?t('Public research and sources','公開研究與來源'):asset.preview?t('Public financial preview available','提供財務公開預覽'):t('Full tools: Research / Pro','完整工具：Research／Pro')}</span>
   <span>{t('No live quote feed','未接入即時行情')}</span>
  </div>
  {!asset.calendarPilot&&<div className="search-tabs">
   {referenceArticle&&<a className="btn" href={`/${locale}/news/${referenceArticle.id}/`}>{t('Research guide','基礎研究')}</a>}
   <a className="btn" href={compareLink}>{taiwan50?t('Compare 0050 and 006208','比較 0050 和 006208'):t('Compare & save research','比較與保存研究')}</a>
  </div>}
  <section id="asset-calendar" className="market-front-section" aria-labelledby="asset-calendar-heading">
   <h2 id="asset-calendar-heading">{t('Upcoming official events','近期官方日程')}</h2>
   <UpcomingMarketEvents locale={locale} symbol={symbol} profileMarket={market} limit={2}/>
   {issuerUrl&&<a href={issuerUrl}>{t('Issuer information','發行機構資料')} ↗</a>}
  </section>
  <AssetDividendCalendar locale={locale} market={market} symbol={symbol} issuerUrl={issuerUrl}/>
  <section id="asset-research">
   {asset.newsOnly ? <div className="public-note">
    <h2>{t('Public sources and research','公開來源與研究')}</h2>
    <p>{t('Use the issuer sources on this page to verify the announcement. Financial comparison data for this listing is pending.','可由此頁發行機構來源核對公告。此交易標的的財務比較資料尚未接入。')}</p>
    {asset.calendarPilot&&issuerUrl
     ? <a href={issuerUrl} rel="noreferrer">{t('Open issuer information','查看發行機構資料')} ↗</a>
     : <a href={compareLink}>{t('Open research tools','前往研究工具')} →</a>}
   </div> : isFund ? <FundProfile locale={locale} symbol={symbol}/> :
   full||asset.preview ? <ResearchEntry locale={locale} initialQuery={symbol} focused/> : <div className="public-note">
    <h2>{member.status==='loading'?t('Checking access…','確認使用資格中…'):member.status==='error'?t('Membership could not be confirmed','無法確認會員資格'):t('Financial research access','財務研究存取')}</h2>
    <p>{t('Detailed financial research requires active Research or Pro access.','詳細財務研究需要有效 Research 或 Pro 資格。')}</p>
    {member.status==='error' ? <button className="btn" onClick={member.retry}>{t('Retry access check','重新確認資格')}</button> :
     member.status==='guest' ? <a className="btn primary" href={loginHref(locale,instrumentHref(locale,symbol))}>{t('Sign in and return here','登入後回到此標的')} →</a> : null}
    <p><a href={`/${locale}/pricing/`}>{t('Check membership plans','查看會員方案')}</a></p>
   </div>}
  </section>
  {!asset.calendarPilot&&<section className="public-note">
   <h2>{t('Explore related funds','探索其他基金')}</h2>
   <p>{t('Compare fund market scope and issuer sources.','比較基金的市場範圍與發行機構資料。')}</p>
   <div className="quick-symbols">{['IVV','ITOT','IXUS'].filter(assetSymbol=>assetSymbol!==symbol).map(assetSymbol=><a href={instrumentHref(locale,assetSymbol)} key={assetSymbol}>{assetSymbol} · {findInstrument(assetSymbol).summary[locale]} →</a>)}</div>
  </section>}
 </>;
}
