import {useNewsFollows} from './public-engagement';
import {caseId,caseHeading,caseSummary} from './value-case.mjs';
import {HistoricalNote} from './reading-context';
import React,{useEffect,useState} from 'react';
import {AsiaMarketNews} from './asia-market-news';
import {HOME_RESEARCH_TOPICS,filterHomeResearchArticles,homeResearchArticleInstruments,homeResearchQuery,homeResearchTickerOptions,readHomeResearchFilters} from './home-research-topics.mjs';
import {instrumentHref} from './instrument-catalog.mjs';
import {MarketCalendarPanel} from './market-calendar-panel';
import {publishedNews} from './news-articles.mjs';
import {NewsEditorialCover,newsEditorialCover} from './news-editorial-media';
import {ARTICLE_TOPICS,NEWS_MARKETS,RESEARCH_FOCUS_TOPICS,articleDirectoryHref,articleMarketCodes,articleResearchFocus,articleTopic,newsReaderHref,readNewsReaderFilters} from './news-reader-state.mjs';
import {PublicCompanyNews} from './public-market-updates';
import {PublicTopicReports,isPublicReportTopic} from './public-topic-reports';
import {topicResearchGuides} from './topic-research-guides.mjs';
import {readingPublicLocale} from './localized-ui/scope.mjs';
import {publicResearchReports,latestValue,valueLabel} from './research-edition-public.mjs';
import {translate} from './world-listings.mjs';
import {PublicLinkLanguage} from './public-link-language';
import {publicContentLocale,publicContentHref} from './public-language-coverage.mjs';

type NewsItem=typeof publishedNews[number];
type HomeFilters=ReturnType<typeof readHomeResearchFilters>;
type TickerOption=ReturnType<typeof homeResearchTickerOptions>[number];

const contentTypes=[
 ['latest','Latest','最新'],
 ['official','Official disclosures','官方公告'],
 ['research','Articles','編輯文章'],
] as const;
const views=[
 ['topic','By topic','依主題'],
 ['symbol','By instrument','依標的'],
] as const;
const compactEnglishViews={topic:'Topics',symbol:'Tickers'};
const marketLabels:Record<string,[string,string]>={
 '':['All markets','全部市場'],
 US:['U.S.','美股'],
 JP:['Japan','日股'],
 KR:['Korea','韓股'],
 TW:['Taiwan','台股'],
};
const countryLabels:Record<string,[string,string]>={
 US:['U.S.','美國'],
 JP:['Japan','日本'],
 KR:['Korea','韓國'],
 TW:['Taiwan','台灣'],
};
const starterGuideIds={biotech:'biotech-etf-comparison',crypto:'crypto-spot-etp-basics'} as const;
const compactEnglishTopics:Record<string,string>={etf:'ETF & yield',earnings:'Earnings','market-trends':'Macro & trends'};
const sampleTickers=['NVDA','2330','0050','QQQM','7203','005930'];
const listingMarketBySuffix:Record<string,string>={T:'JP',KS:'KR',KQ:'KR',TW:'TW',TWO:'TW'};
const evergreenCategories=new Set(['stock-research','fund-research']);
const currentArticles=publishedNews.filter(item=>!evergreenCategories.has(item.category));
const featuredArticle=publishedNews.filter(item=>'featured' in item&&item.featured)
 .sort((a,b)=>b.updated.localeCompare(a.updated))[0];

function tickerHref(locale:string,listing:TickerOption){
 if(listing.profile)return instrumentHref(locale,listing.symbol);
 return articleDirectoryHref(locale,{...readNewsReaderFilters(),market:listing.market,q:listing.symbol});
}

function HomeNewsRow({item,locale,filterTopic,featured=false,visual}:{item:NewsItem;locale:string;filterTopic:string;featured?:boolean;visual?:'lead'|'thumbnail'}){
 const language=locale==='zh-hant'?1:0;
 const content=item[readingPublicLocale(locale)]??item[locale];
 const topic=articleTopic(item);
 const chosen=HOME_RESEARCH_TOPICS.find(candidate=>candidate.id===filterTopic);
 const countries=articleMarketCodes(item).map(code=>countryLabels[code][language]);
 const labels=featured?['Featured research','精選研究'][language]:
  chosen?.label[locale==='zh-hant'?'zh-hant':'en']??(topic&&ARTICLE_TOPICS[topic][language]);
 const related=homeResearchArticleInstruments(item).slice(0,3);
 const cover=visual?newsEditorialCover(item,locale):null;
 const reader=readingPublicLocale(locale);
 const destination=publicContentLocale(reader,'/news/'+item.id+'/');
 const lead=visual==='lead'&&cover;
 return <li className="news-story-row">
  <article className={cover?`home-news-story home-news-story--${visual}`:'home-news-story'}>
   <div>
    <p className="news-story-meta">
     <span>{countries.join(' / ') || ['Cross-market','跨市場'][language]}</span>
     {labels&&<span className="news-focus-label">{labels}</span>}
     <PublicLinkLanguage locale={reader} language={destination}/>
     <time dateTime={item.published}>{item.published}</time>
    </p>
    <h3><a href={`/${locale}/news/${item.id}/`}>{content.title}</a></h3>
    <HistoricalNote item={item} locale={locale}/>
    {lead&&<p className="home-news-story-summary">{content.summary}</p>}
    {related.length>0&&<p className="home-story-symbols" aria-label={['Related instruments','相關標的'][language]}>
     {related.map(listing=><a key={listing.market+listing.symbol} href={tickerHref(locale,listing)}>{listing.symbol}</a>)}
    </p>}
   </div>
   {cover&&<NewsEditorialCover image={cover} priority={Boolean(lead)}/>}
  </article>
 </li>;
}

function tickerShortcuts(options:TickerOption[]){
 const priority=sampleTickers.map(symbol=>options.find(option=>option.symbol===symbol)).filter((option):option is TickerOption=>Boolean(option));
 return [...priority,...options.filter(option=>!priority.includes(option))].slice(0,4);
}

function sameTicker(option:TickerOption,input:string){
 if(option.symbol===input)return true;
 const qualified=/^(.+)\.([A-Z]+)$/.exec(input);
 return Boolean(qualified&&option.symbol===qualified[1]&&option.market===listingMarketBySuffix[qualified[2]]);
}

function InstrumentPicker({locale,selected,options,pick}:{locale:string;selected:string;options:TickerOption[];pick:(symbol:string)=>void}){
 const zh=locale==='zh-hant';
 const t=(en:string,tw:string)=>zh?tw:en;
 const [draft,setDraft]=useState(selected);
 const [invalid,setInvalid]=useState(false);
 useEffect(()=>{setDraft(selected);setInvalid(false);},[selected]);
 if(!options.length) return <p className="home-edition-empty">{t('No instruments with articles are listed for this market.','這個市場目前沒有已關聯文章的標的。')}</p>;
 const name=(option:TickerOption)=>zh?option.nameZh||option.name:option.name;
 function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  const input=draft.normalize('NFKC').trim().toLocaleUpperCase();
  const match=options.find(option=>sameTicker(option,input)||
   option.name.toLocaleUpperCase()===input||option.nameZh?.toLocaleUpperCase()===input);
  if(match){setInvalid(false);setDraft(match.symbol);pick(match.symbol);}
  else {setInvalid(true);}
 }
 return <div className="home-instrument-picker">
  <form className="home-instrument-form" role="search" aria-label={t('Find article by instrument','依標的找文章')} onSubmit={submit}>
   <label>
    <span className="sr-only">{t('Ticker or company name','股票代號或公司名稱')}</span>
    <input type="search" list="home-research-instruments" maxLength={70} required
     placeholder={t('Ticker or company name','股票代號或公司名稱')} value={draft}
     aria-invalid={invalid||undefined} aria-describedby={invalid?'home-instrument-invalid':undefined}
     onChange={event=>{setDraft(event.currentTarget.value);setInvalid(false);}}/>
   </label>
   <button type="submit" className="btn">{t('Find','查詢')}</button>
   <datalist id="home-research-instruments">
    {options.map(option=><option key={option.symbol} value={option.symbol} label={name(option)}/>)}
   </datalist>
  </form>
  {invalid&&<p role="status" id="home-instrument-invalid" className="home-edition-empty">
   {t('Choose a listed ticker or enter its company name.','請選擇清單中的代號，或輸入公司全名。')}
  </p>}
  <div className="home-news-choices home-ticker-shortcuts" role="group" aria-label={t('Instrument shortcuts','標的捷徑')}>
   {tickerShortcuts(options).map(option=><button type="button" className="btn" key={option.symbol}
    aria-label={`${option.symbol} · ${name(option)}`} aria-pressed={sameTicker(option,selected)}
    onClick={()=>pick(option.symbol)}>{option.symbol}</button>)}
  </div>
 </div>;
}

function HomeOfficialUpdates({locale,market,limit=2}:{locale:string;market:string;limit?:number}){
 const filters={...readNewsReaderFilters(),group:'official',market};
 if(market==='JP'||market==='KR') return <AsiaMarketNews locale={locale} market={market} limit={2} filters={filters} compact/>;
 return <PublicCompanyNews locale={locale} limit={limit} compact localizedOnly showPaging={false}
  archive={{filters,setOffset:()=>{}}}/>;
}

function HomeResearchGuide({locale,guide}:{locale:string;guide:typeof topicResearchGuides[number]}){
 const language=readingPublicLocale(locale);
 return <div className="home-research-guide">
  <p>{language==='zh-hant'?'研究指南':'Research guide'}</p>
  <a href={publicContentHref(language,`/library/${guide.id}/`)}>{(guide[language]??guide.en).title} →</a>
 </div>;
}

function LatestResearch({locale}:{locale:string}){
 const zh=locale==='zh-hant';
 const reader=readingPublicLocale(locale);
 const report=publicResearchReports(locale).find(item=>item.status==='published');
 const values=latestValue(locale).filter(item=>item.status==='published');
 const rows=report&&report.topic!=='valuation'?[report,...values]:values;
 if(!rows.length)return null;
 return <section className="daily-value-strip" aria-labelledby="daily-value-title">
  <div className="daily-value-index">
   <h2 id="daily-value-title"><a href={'/'+locale+'/reports/'}>{zh?'研究報告':'Research reports'} →</a></h2>
   {values.length>0&&<><a href={'/'+locale+'/reports/?topic=valuation&format=deep'}>{valueLabel(locale)} →</a>
    <small>{zh?'研究案例 · 四組同業，兩種估值皆折價至少 30%':'Case study · 4 peer groups · 2 methods · ≥30% discount'}</small></>}
  </div>
  {rows.map(item=><a className="daily-value-latest" key={item.id} title={item.id===caseId?item.translations[locale].title:undefined} href={'/'+locale+'/reports/'+item.id+'/'}>
   <span><b>{item.market} {item.primary?.symbol}</b>
    <PublicLinkLanguage locale={reader} language={item.translations[reader]?reader:'en'}/> <time dateTime={item.publishedOn}>{item.publishedOn}</time></span>
   <strong>{item.id===caseId?caseHeading(locale):item.translations[locale].title}</strong>
   {item.id===caseId&&<small>{zh?"資料日":"As of"} {item.asOf} · {caseSummary(locale)}</small>}
  </a>)}
 </section>;
}

export function HomeMarketNews({locale}:{locale:string}){
 const language=locale==='zh-hant'?1:0;
 const t=(en:string,tw:string)=>language?tw:en;
 const follows=useNewsFollows();
 const [filters,setFilters]=useState(()=>readHomeResearchFilters(''));
 useEffect(()=>{
  const read=()=>setFilters(readHomeResearchFilters(window.location.search));
  read();
  window.addEventListener('popstate',read);
  return ()=>window.removeEventListener('popstate',read);
 },[]);

 function update(changes:Partial<HomeFilters>){
  const url=new URL(window.location.href);
  url.search=homeResearchQuery({...filters,...changes},url.search).toString();
  const next=readHomeResearchFilters(url.search);
  setFilters(next);
  if(url.href!==window.location.href){
   window.history.pushState(window.history.state,'',url);
   window.dispatchEvent(new Event('qpl-search-change'));
  }
 }

 const official=filters.type==='official';
 const bySymbol=!official&&filters.view==='symbol';
 const topic=bySymbol?'':filters.topic;
 const reportTopic=isPublicReportTopic(topic)?topic:null;
 const symbol=bySymbol?filters.symbol:'';
 const options=bySymbol?homeResearchTickerOptions(publishedNews,{market:filters.market}):[];
 const listing=bySymbol?options.find(option=>sameTicker(option,symbol)):undefined;
 const hasCriteria=Boolean(topic||symbol||filters.market);
 const articleFilter={market:filters.market,topic,symbol};
 const articles=official||(bySymbol&&!listing)?[]:filterHomeResearchArticles(
  filters.type==='latest'?currentArticles:publishedNews,
  articleFilter,
 );
 const evergreen=filters.type==='latest'&&hasCriteria&&!articles.length&&!official&&(!bySymbol||listing)?
  filterHomeResearchArticles(publishedNews,articleFilter).slice(0,2):[];
 const guide=(!official&&!bySymbol&&(!filters.market||filters.market==='US')&&
  (topic==='biotech'||topic==='crypto'))?topicResearchGuides.find(item=>item.id===starterGuideIds[topic]):null;
 const archiveHref=articleDirectoryHref(locale,{...readNewsReaderFilters(),market:filters.market,q:symbol,newsTopic:topic});
 const officialHref=newsReaderHref(locale,{...readNewsReaderFilters(),group:'official',market:filters.market,newsTopic:reportTopic??''},'#official-company-updates');
 const defaultLatest=filters.type==='latest'&&!bySymbol&&!hasCriteria;
 const highlights=defaultLatest?RESEARCH_FOCUS_TOPICS.flatMap(focus=>{
  const article=articles.find(item=>item.published===articles[0]?.published&&articleResearchFocus(item)===focus);
  return article?[article]:[];
 }):[];
 const ordered=[...new Set([...highlights,...articles])];
 const featured=defaultLatest&&featuredArticle&&!ordered.slice(0,3).includes(featuredArticle)?
  featuredArticle:null;
 const visible=defaultLatest?[...ordered].sort((a,b)=>b.published.localeCompare(a.published)).slice(0,3):ordered.slice(0,3);
 const remaining=defaultLatest?visible.slice(1):visible;
 const showArchive=!official&&(articles.length>0||evergreen.length>0);
 const showDigital=topic==='crypto'&&Boolean(guide);

 return <div className="market-home-content">
  <section className="market-home-headlines" aria-labelledby="market-home-news">
   <div className="public-section-head home-news-header">
    <h2 id="market-home-news">{t('Market news & research','市場新聞與研究')}</h2>
    <a className="home-news-personal" href={newsReaderHref(locale,{...readNewsReaderFilters(),group:'mine'})}
     aria-label={language?undefined:'My stocks news'}>
     {language?'我的標的新聞':<><span className="home-news-label-full">My stocks news</span>
      <span className="home-news-label-compact" aria-hidden="true">My stocks</span></>}
     <span aria-hidden="true">→</span>
    </a>
   </div>
   <div className="home-news-choices home-news-type" role="group" aria-label={t('Content type','內容類型')}>
    {contentTypes.map(([type,en,tw])=><button type="button" key={type}
     aria-pressed={filters.type===type} onClick={()=>update({type})}>{type==='official'?translate(readingPublicLocale(locale),en,tw,'公式発表','공시','Anuncios'):t(en,tw)}</button>)}
   </div>
   {defaultLatest&&<section className="latest-official">
    <h2><a href={officialHref}>{t('Official announcements','官方公告')} →</a></h2>
    <HomeOfficialUpdates locale={locale} market="" limit={1}/>
   </section>}
   {defaultLatest&&<>
    <LatestResearch locale={locale}/>
    <h2 className="latest-editorial"><a href={archiveHref}>{t('Editorial articles','編輯文章')} →</a></h2>
    {visible[0]&&<ol className="news-story-list home-editorial-posts latest-lead">
     <HomeNewsRow item={visible[0]} locale={locale} filterTopic={topic} visual="lead"/>
    </ol>}
   </>}
   <div className="home-news-filters">
    <div className="home-news-refinements">
     {!official&&<div className="home-news-choices home-news-view" role="group" aria-label={t('Browse articles','文章瀏覽方式')}>
      {views.map(([view,en,tw])=><button type="button" key={view} aria-label={language?undefined:en}
       aria-pressed={filters.view===view} onClick={()=>{
        if(view==='symbol'&&!filters.symbol){
         const firstTicker=tickerShortcuts(homeResearchTickerOptions(publishedNews,{market:filters.market}))[0];
         update({view,symbol:firstTicker?.symbol??''});
        }else update({view});
       }}>{language?tw:<><span className="home-news-label-full">{en}</span>
        <span className="home-news-label-compact" aria-hidden="true">{compactEnglishViews[view]}</span></>}</button>)}
     </div>}
     <label className="home-news-markets">
      <span className="sr-only">{t('Listing market','上市市場')}</span>
      <select value={filters.market} onChange={event=>{
       const market=event.currentTarget.value;
       const firstTicker=bySymbol?tickerShortcuts(homeResearchTickerOptions(publishedNews,{market}))[0]:undefined;
       update({market,symbol:firstTicker?.symbol??''});
      }}>
       {['',...NEWS_MARKETS].map(code=><option key={code} value={code}>{marketLabels[code][language]}</option>)}
      </select>
     </label>
    </div>
    {bySymbol?
     <InstrumentPicker locale={locale} options={options} selected={symbol} pick={symbol=>update({symbol})}/>:
     <div className={`home-news-choices home-news-topics${language?'':' home-news-topics--english'}`} role="group" aria-label={t('Research topics','研究主題')}>
      <button type="button" aria-pressed={!topic} onClick={()=>update({topic:''})}>{t('All topics','全部主題')}</button>
      {HOME_RESEARCH_TOPICS.filter(item=>!official||isPublicReportTopic(item.id)).map(item=>{
       const label=item.label[language?'zh-hant':'en'];
       const compact=language?undefined:compactEnglishTopics[item.id];
       return <button type="button" key={item.id} aria-pressed={topic===item.id} aria-label={compact?label:undefined}
        onClick={()=>update({topic:item.id})}>
        {compact?<><span className="home-news-topic-full">{label}</span><span className="home-news-topic-compact" aria-hidden="true">{compact}</span></>:label}
       </button>;
      })}
     </div>}
   </div>

   {reportTopic&&<PublicTopicReports locale={locale} topic={reportTopic} market={filters.market}
    format={official?'flash':filters.type==='research'?'deep':undefined}/>}
   {official?(reportTopic?null:<HomeOfficialUpdates locale={locale} market={filters.market}/>):<>
    {listing&&<p className="home-article-selection">
     {t('Articles about','相關文章')} <a href={tickerHref(locale,listing)}>{listing.symbol} · {language?listing.nameZh||listing.name:listing.name}</a>
    </p>}
    {bySymbol&&!listing&&options.length>0&&<p className="home-edition-empty">
     {t('Choose an instrument to view its articles.','選擇標的後即可查看相關文章。')}
    </p>}
    {remaining.length>0?<ol className="news-story-list home-editorial-posts">
     {remaining.map((item,index)=><HomeNewsRow key={item.id} item={item} locale={locale} filterTopic={topic} featured={item===featured} visual={!defaultLatest&&index===0?'lead':'thumbnail'}/>)}
    </ol>:!visible.length&&(!bySymbol||listing)&&!evergreen.length&&!guide&&!reportTopic&&
     <p className="home-edition-empty">{t('No published articles match this selection.','目前沒有符合這組篩選條件的已刊文章。')}</p>}
    {featured&&!visible.includes(featured)&&<p className="home-featured-link">{t('Featured research','精選研究')} · <a href={'/'+locale+'/news/'+featured.id+'/'}>{featured[locale].title}</a></p>}
    {evergreen.length>0&&<section className="home-reference-articles" aria-label={t('Background research','背景研究')}>
     <h3>{t('Background research','背景研究')}</h3>
     <ol className="news-story-list home-editorial-posts">
      {evergreen.map(item=><HomeNewsRow key={item.id} item={item} locale={locale} filterTopic={topic}/>)}
     </ol>
    </section>}
    {guide&&<HomeResearchGuide locale={locale} guide={guide}/>}
   </>}
   {(showArchive||official||showDigital)&&<div className="market-home-reader-links">
    {showArchive&&<a href={archiveHref}>{t('View all matching articles','查看符合條件的文章')} →</a>}
    {official&&<a href={officialHref}>{t('Open official announcements','查看官方公告')} →</a>}
    {showDigital&&<a href={`/${locale}/digital/`}>{t('Digital assets','數位資產')} →</a>}
   </div>}
  </section>
  <aside className="qp-upcoming"><a className="qp-follow-link" href={'/'+locale+'/#watchlist'}>{t('My follows and disclosures','我的追蹤與公告')}{follows.symbols.length>0&&' · '+follows.symbols.length} →</a><MarketCalendarPanel locale={locale}/></aside>
 </div>;
}
