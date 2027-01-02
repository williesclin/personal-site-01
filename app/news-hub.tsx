import {HistoricalNote} from './reading-context';
import {reportDestination} from './reading-links.mjs';
import {OfficialNews} from './cross-assets';
import {loginHref} from './return-path.mjs';
import {useMemberAccess} from './use-member-access';
import React,{useEffect,useId,useRef,useState} from 'react';
import {newsPreview} from './news-preview.generated.mjs';
import {filterNews,safeSECLink} from './news-engine.mjs';
import {COMPANIES} from './equity-engine.mjs';
import {AI_SECTORS,findInstrument,instrumentHref} from './instrument-catalog.mjs';
import {ARTICLE_TOPICS, NEWS_GROUPS, NEWS_MARKETS, NEWS_THEMES, articleDirectoryHref, articleReaderReturn, articleResearchFocus, latestEditorialEdition, newsReaderHref, newsReaderQuery, readNewsReaderFilters} from './news-reader-state.mjs';
import {DailyArticlePreview,InstrumentLinks,InvestmentResearchDirectory,PublicCompanyNews,UpcomingMarketEvents,featuredSymbols} from './public-market-updates';
import {hasIssuerSchedule,issuerCalendarHref} from './public-market-calendar.mjs';
import {uniqueNewsSymbol} from './news-search.mjs';
import {publishedNews} from './news-articles.mjs';
import {editorialVisualFor} from './news-editorial-images.mjs';
import {EditorialPhotoCredit} from './news-editorial-media';
import {FollowedNewsList,ShareButton} from './public-engagement';
import {MemberNewsFeed} from './member-news-feed';
import {AsiaMarketNews} from './asia-market-news';
import {OfficialNewsLanguageLabels,OfficialNewsSourceLanguageFilter} from './official-news-labels';
import {HOME_RESEARCH_TOPICS} from './home-research-topic-labels.mjs';
import {topicResearchGuides} from './topic-research-guides.mjs';
import {PublicTopicReports,isPublicReportTopic} from './public-topic-reports';
import {publicContentHref,publicContentLocale} from './public-language-coverage.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';
import {PublicLinkLanguage} from './public-link-language';
import './news-hub.css';
import './news-article-reading.css';
import {localizedPublicHref,publicText,readingPublicLocale} from './localized-ui/scope.mjs';
import {MonthlyRevenueChart} from './monthly-revenue-chart';
import {ReferenceEvidenceFigure} from './reference-evidence-figure';
import {ArticleDataFigure} from './article-data-figure';
import {newsArticleTranslations} from './news-article-translations.mjs';
import {coreEtfComparisonHref,nasdaqFundComparisonHref} from './research-journey.mjs';
import {iauCalculations,iauEvidence} from './iau-research.mjs';
import {coreEtfArticlePair} from './core-etf-articles.mjs';

const articleKinds:Record<string,[string,string]> = {
 'stock-research':['Stock research','個股研究'],
 'fund-research':['ETF research','ETF 研究'],
 'fund-analysis':['ETF analysis','ETF 分析'],
 'macro-analysis':['Market analysis','市場分析'],
 'company-revenue':['Company update','公司消息'],
 'event-analysis':['Event analysis','事件解讀'],
 'industry-analysis':['Industry analysis','產業分析'],
 explainer:['Investing guide','投資指南'],
};

type ValuationTable = {caption:string; headers:string[]; rows:string[][]};

function ArticleValuationTable({table}: {table:ValuationTable}) {
 return <div className="article-valuation-scroll" role="region" aria-label={table.caption} tabIndex={0}>
  <table className="article-valuation-table">
   <caption>{table.caption}</caption>
   <thead><tr>{table.headers.map(heading=><th key={heading} scope="col">{heading}</th>)}</tr></thead>
   <tbody>{table.rows.map(([scenario,...values])=><tr key={scenario}>
    <th scope="row">{scenario}</th>{values.map((value,index)=><td key={table.headers[index+1]}>{value}</td>)}
   </tr>)}</tbody>
  </table>
 </div>;
}

type IauEvidenceCopy = {title:string;metric:string;nav:string;fx:string;usd:string;twd:string;snapshot:string;fee:string;spread:string;premium:string};

function IauEvidence({locale,copy}:{locale:string;copy:IauEvidenceCopy}){
 const {start,end,snapshot}=iauEvidence;
 const tag=researchLocaleTags[locale];
 const nav=new Intl.NumberFormat(tag,{minimumFractionDigits:6,maximumFractionDigits:6});
 const fx=new Intl.NumberFormat(tag,{minimumFractionDigits:2,maximumFractionDigits:2});
 const percent=new Intl.NumberFormat(tag,{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
 return <section id="iau-research-evidence" className="iau-evidence" aria-labelledby="iau-evidence-heading">
  <h2 id="iau-evidence-heading">{copy.title}</h2>
  <table>
   <thead><tr><th scope="col">{copy.metric}</th>
    {[start,end].map(point=><th key={point.date} scope="col"><time dateTime={point.date}>{point.date}</time></th>)}
   </tr></thead>
   <tbody>
    <tr><th scope="row">{copy.nav}</th><td>{nav.format(start.nav)}</td><td>{nav.format(end.nav)}</td></tr>
    <tr><th scope="row">{copy.fx}</th><td>{fx.format(start.fx)}</td><td>{fx.format(end.fx)}</td></tr>
   </tbody>
  </table>
  <dl>
   <div><dt>{copy.usd}</dt><dd>{percent.format(iauCalculations.usdReturn)}</dd></div>
   <div><dt>{copy.twd}</dt><dd>{percent.format(iauCalculations.twdReturn)}</dd></div>
  </dl>
  <h3>{copy.snapshot} · <time dateTime={snapshot.date}>{snapshot.date}</time></h3>
  <dl>
   <div><dt>{copy.fee}</dt><dd>{percent.format(snapshot.annualFee)}</dd></div>
   <div><dt>{copy.spread}</dt><dd>{percent.format(snapshot.medianSpread)}</dd></div>
   <div><dt>{copy.premium}</dt><dd>{percent.format(iauCalculations.closePremium)}</dd></div>
  </dl>
 </section>;
}

export function NewsArticle({locale,item}:{locale:string;item:any}){
 const zh=locale==='zh-hant';
 const readingLocale=readingPublicLocale(locale);
 const article=item[readingLocale]??item[locale];
 const localizedRevenueChart=item.id==='tsmc-october-2026-revenue'&&(readingLocale==='ja'||readingLocale==='ko'||readingLocale==='es');
 const symbols:string[]=(item.symbols || []).filter((symbol:string)=>findInstrument(symbol));
 const primarySymbol=symbols[0];
 const iauResearch=item.id==='iau-fund-research';
 const taiwanPairOverview=item.id==='0050-006208-how-to-compare-same-index-etfs';
 const originalWithChart=taiwanPairOverview&&readingLocale===locale;
 const isNasdaqFundGuide=item.id==='qqqm-fund-research'||item.id==='qqq-fund-research';
 if(isNasdaqFundGuide) symbols.push(primarySymbol==='QQQM'?'QQQ':'QQQM');
 const path=localizedPublicHref(readingLocale,`/${locale}/news/${item.id}/`);
 const fundComparison=Object.hasOwn(coreEtfArticlePair,item.id)&&primarySymbol?coreEtfComparisonHref(readingLocale,primarySymbol):null;
 const compareHref=fundComparison??(isNasdaqFundGuide?nasdaqFundComparisonHref(readingLocale):primarySymbol&&!findInstrument(primarySymbol)?.newsOnly&&Object.hasOwn(newsArticleTranslations,item.id)
  ?publicContentHref(readingLocale,`/study/?${new URLSearchParams({case:iauResearch?'inflation':'ai-capex',symbols:`${primarySymbol},IVV`,period:'ttm',benchmark:'IVV'})}#compare`)
  :null);
 const focus=articleResearchFocus(item);
 const kind=(iauResearch ? ['Gold trust','黃金信託'] : focus ? ARTICLE_TOPICS[focus] : articleKinds[item.category])?.[zh?1:0];
 const investmentResearch=['stock-research','fund-research'].includes(item.category)&&symbols.length>0;
 const figureLabel=zh?'查看原圖（新分頁）':'View full-size figure (new tab)';
 const figureCaption=article.image?.startsWith('/images/news/reference/') && !article.valuationTable ? '' : article.imageAlt;
 const visual=editorialVisualFor(item,locale);
 const evidence=visual?.evidence||(article.image&&{
  src:article.image,alt:article.imageAlt||'',width:1200,height:item.imageHeight??630,caption:figureCaption,
 });
 const localizedReference=zh&&evidence?.src.startsWith('/images/news/reference/');
 const archivePhoto=visual?.cover?.attribution?visual.cover:undefined;
 const [returnContext,setReturnContext]=useState<ReturnType<typeof articleReaderReturn>>(null);
 useEffect(()=>setReturnContext(articleReaderReturn(readingLocale,location.search,symbols)),[readingLocale,item.id]);
 const indexPath=returnContext?.href ?? (investmentResearch
  ? articleDirectoryHref(readingLocale,readNewsReaderFilters(new URLSearchParams({q:primarySymbol}).toString()))
  : articleDirectoryHref(readingLocale));
 const returnLabel=returnContext?.kind==='overview'
  ? (zh?'返回新聞搜尋':'Back to news search')
  : returnContext?.kind==='asset' ? (zh?'返回標的頁':'Back to instrument')
  : (zh?'返回文章列表':'Back to articles');
 const officialNewsPath=primarySymbol ? newsReaderHref(readingLocale,readNewsReaderFilters(new URLSearchParams({q:primarySymbol,group:'official'}).toString()),'#official-company-updates') : null;
 const related=symbols.length ? publishedNews.filter(other=>other.id!==item.id&&other.symbols.some(symbol=>symbols.includes(symbol)))
  .sort((a,b)=>b.published.localeCompare(a.published)).slice(0,3) : [];
 return <article className="public-article news-reading-article">
  <header className="news-article-head">
   <div className="news-article-context">
    <a className="news-editorial-link" href={indexPath}>← {returnLabel}</a>
    {kind&&<span className="news-article-kind">{kind}</span>}
   </div>
   <h1>{article.title}</h1>
   <HistoricalNote item={item} locale={locale}/>
   <p className="public-lead news-article-summary">{article.summary}</p>
   <div className="news-article-dates">
    {item.observed&&<p className="news-observed-date">{zh?'分析資料截至':'Data through'} <time dateTime={item.observed}>{item.observed}</time></p>}
    <p className="public-meta news-article-publication">
     <span>{item.author || 'QuantPath Labs'}</span>
     <span>{zh?'發布':'Published'} <time dateTime={item.published}>{item.published}</time></span>
     {item.updated!==item.published&&<span>{zh?'更新':'Updated'} <time dateTime={item.updated}>{item.updated}</time></span>}
     {item.disclosed&&<span>{zh?'原始資料發布':'Source release'} <time dateTime={item.disclosed}>{item.disclosed}</time></span>}
    </p>
   </div>
   <div className="news-article-references">
    <InstrumentLinks locale={readingLocale} symbols={symbols}/>
    {officialNewsPath&&<a href={officialNewsPath}>{zh?'同標的官方公告':'Official announcements'} →</a>}
    <a href="#news-article-sources">{zh?'原始來源':'Original sources'} ↓</a>
   </div>
  </header>
  {article.sections.length>=3&&<details className="news-article-contents">
   <summary>{zh?'文章段落':'In this article'}</summary>
   <nav aria-label={zh?'文章段落導覽':'Article sections'}><ul>
    {hasIssuerSchedule({articleId:item.id})&&<li><a href="#article-calendar">{zh?'相關官方日程':'Official schedule'}</a></li>}
    {article.sections.map(([heading]:[string,string],index:number)=>
     <li key={heading}><a href={`#article-section-${index+1}`}>{heading}</a></li>
    )}
    {iauResearch&&<li><a href="#iau-research-evidence">{article.evidence.title}</a></li>}
    {related.length>0&&<li><a href="#related-instrument-articles">{zh?'同標的延伸研究':'Related research'}</a></li>}
   </ul></nav>
  </details>}
  {article.figure&&!originalWithChart?<ArticleDataFigure locale={readingLocale} id={item.id} copy={article.figure} original={item.en.image}/>:
   localizedRevenueChart?<MonthlyRevenueChart locale={readingLocale}/>:
   localizedReference?<ReferenceEvidenceFigure item={item} original={evidence.src}/>:evidence&&<figure className="news-article-figure" data-visual-role="evidence">
   <a href={evidence.src} target="_blank" rel="noopener noreferrer">
    <img className="market-article-image" src={evidence.src} alt={evidence.alt} width={evidence.width} height={evidence.height}
     fetchPriority="high" decoding="async"/>
    <span>{figureLabel} ↗</span>
   </a>
   {evidence.caption&&<figcaption>{evidence.caption}</figcaption>}
  </figure>}
  {hasIssuerSchedule({articleId:item.id})&&<section id="article-calendar" aria-labelledby="article-calendar-heading">
   <h2 id="article-calendar-heading">{zh?'文章相關官方日程':'Official schedule for this article'}</h2>
   <UpcomingMarketEvents locale={readingLocale} articleId={item.id}/>
  </section>}
  {article.sections.map(([heading,body]:[string,string], index:number)=><section key={heading} id={`article-section-${index+1}`}>
   <h2>{heading}</h2>{body.split('\n\n').map((paragraph,paragraphIndex)=><p key={paragraphIndex}>{paragraph}</p>)}
   {originalWithChart&&index===1&&<ArticleDataFigure locale={readingLocale} id={item.id} copy={article.figure} original={item.en.image}/>}
   {article.valuationTable?.afterSection === index+1 && <>
    <p className="news-article-table-hint">{zh?'可左右滑動查看各項估值。':'Scroll sideways to see all valuation figures.'}</p>
    <ArticleValuationTable table={article.valuationTable}/>
   </>}
  </section>)}
  {iauResearch&&<IauEvidence locale={readingLocale} copy={article.evidence}/>}
  {archivePhoto&&<figure className="news-article-figure news-article-archive-photo" data-visual-role="archive-photo">
   <img className="market-article-image" src={archivePhoto.src} alt={archivePhoto.alt} width={archivePhoto.width} height={archivePhoto.height}
    loading="lazy" decoding="async"/>
   <figcaption>{archivePhoto.caption} <EditorialPhotoCredit attribution={archivePhoto.attribution}/></figcaption>
  </figure>}
  <section id="news-article-sources" tabIndex={-1}><h2>{zh?'原始來源':'Original sources'}</h2>
   <ul>{item.sources.map((source:{url:string;urlZh?:string;label:string;labelZh?:string},index:number)=>
    <li key={source.url}><a href={zh?(source.urlZh||source.url):source.url} rel="noreferrer">
     {article.sourceLabels?.[index]||(zh?(source.labelZh||source.label):source.label)}
    </a></li>)}</ul>
  </section>
  {related.length>0&&<section id="related-instrument-articles" className="news-article-related">
   <h2>{zh?'同標的延伸研究':'Related research on these instruments'}</h2>
   <ul>{related.map(other=>{
    const path=`/news/${other.id}/`;
    const language=publicContentLocale(readingLocale,path);
    const tag=researchLocaleTags[language];
    return <li key={other.id}>
     <a href={publicContentHref(readingLocale,path)} hrefLang={tag} lang={tag}>{other[language].title}</a>
     <PublicLinkLanguage locale={readingLocale} language={language}/> <time dateTime={other.published}>{other.published}</time>
    </li>;
   })}</ul>
  </section>}
  <nav className="qp-edition-tabs"><a href={indexPath}>← {returnLabel}</a>
   {symbols[0]&&<><a href={reportDestination(readingLocale,symbols[0],'')}>{zh?'同標的研究':'Related reports'}</a>
    <a href={officialNewsPath||newsReaderHref(readingLocale,{group:'official',q:symbols[0]})}>{zh?'查看公告':'Disclosures'}</a>
    {!primarySymbol&&<a href={'/'+locale+'/search/?q='+encodeURIComponent(symbols[0])}>{zh?'搜尋':'Search'} {symbols[0]}</a>}</>}
  </nav>
  <div className="public-actions">
   {primarySymbol&&<a className="btn primary" href={returnContext?.kind==='asset'?returnContext.href:instrumentHref(locale,primarySymbol)}>{zh?'查看及追蹤標的':'View and follow the instrument'} · {primarySymbol} →</a>}
   {compareHref&&<a className="btn" href={compareHref}>{zh?'在比較工具中開啟':'Compare in the research tool'} →</a>}
   <ShareButton locale={locale} path={path} title={article.title}/>
  </div>
  <p className="public-meta">{zh?'本文整理公開資料及研究觀點。投資可能虧損。':'This article covers public information and research views. Investments can lose value.'}</p>
 </article>;
}
type ReaderFilters = ReturnType<typeof readNewsReaderFilters>;
const emptyReaderFilters = readNewsReaderFilters();
const emptyArticleFilters = readNewsReaderFilters('',{articleIndex:true});
const latestEdition = latestEditorialEdition(publishedNews);
const archiveLimit = 18;
const latestLimit = 4;
const groupLabels:Record<string,[string,string]> = {
 mine:['My stocks','我的標的'], all:['Latest','市場最新'],
 official:['Filings & releases','官方公告'], research:['Editorial articles','編輯文章'],
};
const marketLabels:Record<string,[string,string]> = {
 '':['All markets','全部市場'], TW:['Taiwan','台股'], US:['U.S.','美股'],
 JP:['Japan','日股'], KR:['Korea','韓股'],
};
const topicGuideIds:Record<string,string> = {biotech:'biotech-etf-comparison',crypto:'crypto-spot-etp-basics'};

function NewsSearch({locale,value,setValue,onSubmit,onReset,invalid,articleIndex,children}:{locale:string;value:ReaderFilters;setValue:(value:ReaderFilters)=>void;onSubmit:()=>boolean;onReset:()=>void;invalid:boolean;articleIndex:boolean;children?:React.ReactNode}) {
 const t=(en:string,zh:string)=>locale==='zh-hant'?zh:en;
 const advanced=useRef<HTMLDetailsElement>(null);
 function closeFilters(){if(advanced.current) advanced.current.open=false;}
 function update(key:keyof ReaderFilters, next:string){setValue({...value,[key]:next});}
 return <form id="news-search" tabIndex={-1} className="news-reader-form" role="search" aria-label={t('News and research search','新聞與投資研究搜尋')} action={articleIndex?articleDirectoryHref(locale):`/${locale}/news/`} onSubmit={event=>{
  event.preventDefault();
  if (!onSubmit()) return;
  closeFilters();
  if (value.q.trim()) window.dispatchEvent(new Event('qpl-analytics-news-search'));
 }}>
  <div className="news-reader-keyword">
   <label><span className="sr-only">{t('Search news and investment research','搜尋新聞與投資研究')}</span>
    <input name="q" type="search" maxLength={100} value={value.q} placeholder={t('Ticker, company or keyword','標的代號、公司或關鍵字')} onChange={event=>update('q',event.target.value)}/>
   </label>
   <button type="submit" className="btn primary">{t('Search','搜尋')}</button>
  </div>
  {value.market&&<input type="hidden" name="market" value={value.market}/>}
  {!articleIndex&&value.group!=='all'&&<input type="hidden" name="group" value={value.group}/>}
  {value.newsTopic&&<input type="hidden" name="newsTopic" value={value.newsTopic}/>}
  {value.scope&&<input type="hidden" name="scope" value={value.scope}/>}
  {value.days!==30&&<input type="hidden" name="days" value={value.days}/>}
  <details className="news-advanced" ref={advanced}>
  <summary>{t('More filters','其他篩選')}{(value.theme||value.from||value.to||value.topic)&&<span className="news-filter-active"> · {t('Active','已套用')}</span>}</summary>
  <div className="news-reader-controls">
   {value.group==='research'&&<label>{t('Article type','文章類型')}<select name="topic" value={value.topic} onChange={event=>update('topic',event.target.value)}>
    <option value="">{t('All article types','全部文章類型')}</option>
    {Object.entries(ARTICLE_TOPICS).map(([topic,labels])=><option key={topic} value={topic}>{t(...labels as [string,string])}</option>)}
   </select></label>}
   {value.group!=='mine'&&value.market!=='JP'&&value.market!=='KR'&&<label>{t('Industry or fund type','產業或基金類型')}<select name="theme" value={value.theme} onChange={event=>update('theme',event.target.value)}>
    <option value="">{t('All types','全部類型')}</option>
    {NEWS_THEMES.map(theme=><option key={theme} value={theme}>{theme==='funds'?t('ETFs and trusts','ETF 與信託'):AI_SECTORS[theme][locale]}</option>)}
   </select></label>}
   <fieldset className="news-reader-dates">
    <legend>{t('Publication dates','發布日期')}</legend>
    <label>{t('From','起日')}<input name="from" type="date" value={value.from} onChange={event=>update('from',event.target.value)} aria-invalid={invalid} aria-describedby={invalid?'news-date-error':undefined}/></label>
    <label>{t('Through','迄日')}<input name="to" type="date" value={value.to} onChange={event=>update('to',event.target.value)} aria-invalid={invalid} aria-describedby={invalid?'news-date-error':undefined}/></label>
   </fieldset>
   <div className="news-filter-actions">
    <button className="btn" type="submit">{t('Apply','套用')}</button>
    <button className="btn" type="button" onClick={()=>{onReset();closeFilters();}}>{t('Clear filters','清除篩選')}</button>
   </div>
  </div>
  </details>
  {children}
  {invalid&&<p id="news-date-error" role="alert">{t('The end date must be on or after the start date.','迄日須為起日當天或之後。')}</p>}
 </form>;
}

function ResearchTopicLinks({locale,filters,select}:{locale:string;filters:ReaderFilters;select:(topic:string)=>boolean}) {
 const [expanded,setExpanded]=useState(false);
 const toggle=useRef<HTMLButtonElement>(null);
 const linksId=useId();
 const official=filters.group==='official';
 const inGroup=official||filters.group==='research';
 const topics=official?HOME_RESEARCH_TOPICS.filter(item=>isPublicReportTopic(item.id)):HOME_RESEARCH_TOPICS;
 const options=inGroup?[{id:'',label:{en:'All topics','zh-hant':'全部主題'}},...topics]:topics;
 const language=locale==='zh-hant'?'zh-hant':'en';
 return <>
  <button type="button" ref={toggle} className="btn news-topic-toggle" aria-expanded={expanded} aria-controls={linksId}
   data-active={Boolean(filters.newsTopic)} onClick={()=>setExpanded(value=>!value)}>{language==='zh-hant'?'主題':'Topics'}</button>
  <nav className="news-topic-links" id={linksId} data-expanded={expanded} aria-label={language==='zh-hant'?'投資主題':'Investment topics'}>
  {options.map(({id,label})=><a key={id} className="btn" aria-current={inGroup&&filters.newsTopic===id?'true':undefined}
   href={official?newsReaderHref(locale,{...filters,newsTopic:id,offset:0}):articleDirectoryHref(locale,{...filters,newsTopic:id,researchPage:1})}
   onClick={event=>{
    if(!inGroup||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    if(select(id)&&expanded){setExpanded(false);toggle.current?.focus();}
   }}>{label[language]}</a>)}
  </nav>
 </>;
}

export function NewsHub({locale='en',articleIndex=false,initialSearch=''}:{locale?:string;articleIndex?:boolean;initialSearch?:string}){
 const zh=locale==='zh-hant',t=(a:string,b:string)=>zh?b:a;
 const access=useMemberAccess(),plan=access.status==='ready'?access.access.plan:'free',checking=access.status==='loading';
 const initialFilters=articleIndex?emptyArticleFilters:emptyReaderFilters;
 const [filters,setFilters]=useState(()=>readNewsReaderFilters(initialSearch,{articleIndex}));
 const [draft,setDraft]=useState(filters);
 const [initialView,setInitialView]=useState(false);
 const [invalid,setInvalid]=useState(false);
 const [archiveOpen,setArchiveOpen]=useState(false);
 const [relatedOpen,setRelatedOpen]=useState(false);
 useEffect(()=>{
  function openLinkedSection(){
   const hash=location.hash;
   if(hash.startsWith('#event-')||hash==='#events-heading')setArchiveOpen(true);
   if(hash==='#upcoming-market-events'||hash==='#tracked-stocks')setRelatedOpen(true);
  }
  const read=()=>{
   const stored=readNewsReaderFilters(location.search,{articleIndex});
   setFilters(stored);
   setDraft(stored);
   setInitialView(!articleIndex && !location.search && !location.hash);
   setInvalid(false);
   openLinkedSection();
  };
  read();
  window.addEventListener('popstate',read);
  window.addEventListener('hashchange',openLinkedSection);
  return ()=>{
   window.removeEventListener('popstate',read);
   window.removeEventListener('hashchange',openLinkedSection);
  };
 },[articleIndex]);
 useEffect(()=>{
  const hash=location.hash;
  if(!relatedOpen||(hash!=='#upcoming-market-events'&&hash!=='#tracked-stocks'))return;
  const frame=requestAnimationFrame(()=>document.getElementById(hash.slice(1))?.scrollIntoView());
  return ()=>cancelAnimationFrame(frame);
 },[relatedOpen]);
 useEffect(()=>{
  if (!initialView || access.status!=='ready') return;
  setInitialView(false);
  const preferred={...emptyReaderFilters,group:'mine'};
  history.replaceState(history.state,'',location.pathname+newsReaderQuery(preferred));
  setFilters(preferred);
  setDraft(preferred);
  window.dispatchEvent(new Event('qpl-search-change'));
 },[access.status,initialView]);
 function commit(next:ReaderFilters,anchor?:string){
  const search=newsReaderQuery(next)||(access.status==='ready'?'?group=all':'');
  const hash=anchor||location.hash;
  const target=articleIndex?articleDirectoryHref(readingPublicLocale(locale),next,hash):location.pathname+search+hash;
  if (target!==location.pathname+location.search+location.hash) history.pushState(history.state,'',target);
  setInitialView(false);
  setFilters(next);
  setDraft(next);
  setInvalid(false);
  window.dispatchEvent(new Event('qpl-search-change'));
  if (anchor) requestAnimationFrame(()=>{
   const section=document.getElementById(anchor.slice(1));
   if (section?.hasAttribute('tabindex')) section.focus({preventScroll:true});
   section?.scrollIntoView();
  });
 }
 function apply(group=filters.group,market=filters.market,newsTopic=draft.newsTopic,sourceLanguage=draft.sourceLanguage){
  const next=readNewsReaderFilters(newsReaderQuery({...draft,group,market,newsTopic,sourceLanguage,theme:group==='mine'||market==='JP'||market==='KR'?'':draft.theme,researchPage:1,offset:0}),{articleIndex});
  if(next.from&&next.to&&next.from>next.to){setInvalid(true);return false;}
  const hiddenAnchor=(group==='official'||group==='mine')&&location.hash==='#stock-articles'||(group==='research'||group==='mine')&&location.hash==='#official-company-updates';
  commit(next,hiddenAnchor?'#news-search':undefined);
  return true;
 }
 const [error,setError]=useState(false),[loading,setLoading]=useState(false),[attempt,setAttempt]=useState(0),[rows,setRows]=useState<any[]>(newsPreview.documents),[hasMore,setHasMore]=useState(false),[page,setPage]=useState(0),[symbol,setSymbol]=useState(()=>{const value=typeof window==='undefined'?'all':new URLSearchParams(window.location.search).get('symbol');return COMPANIES.some(c=>c.symbol===value)?value:'all'});
 const full=plan==='research'||plan==='pro';
 useEffect(()=>{if(!full){setRows(newsPreview.documents);return;}if(!archiveOpen)return;const ac=new AbortController();setLoading(true);setRows([]);setError(false);fetch('/api/news-events?'+new URLSearchParams({symbol,page:String(page)}),{signal:ac.signal}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.documents))throw Error();return d}).then(d=>{if(!ac.signal.aborted){setRows(d.documents);setHasMore(d.hasMore)}}).catch(e=>{if(e.name!=='AbortError')setError(true)}).finally(()=>{if(!ac.signal.aborted)setLoading(false)});return()=>ac.abort()},[full,symbol,page,attempt,archiveOpen]);
 useEffect(()=>{
  if (!archiveOpen || loading || checking || !location.hash.startsWith('#event-')) return;
  const frame=requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
  return ()=>cancelAnimationFrame(frame);
 },[archiveOpen,loading,checking]);
 const visible=filterNews(rows,filters.q,'all').filter(d=>full||symbol==='all'||d.symbols.includes(symbol));
 const contentLocale=readingPublicLocale(locale);
 const dateLocale=contentLocale==='en'?'en-GB':researchLocaleTags[contentLocale];
 const date=(v:string|null)=>v?new Intl.DateTimeFormat(dateLocale,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(v)):'—';
 const asianMarket=filters.market==='JP'||filters.market==='KR'?filters.market:null;
 const marketOverview=filters.group==='all'&&!filters.market&&!filters.q&&!filters.theme&&!filters.newsTopic&&!filters.from&&!filters.to;
 const calendarSymbol=uniqueNewsSymbol(filters.q);
 const calendarMarket=calendarSymbol&&findInstrument(calendarSymbol)?.market==='TW-listed'?'TW':'US';
 const showTickerCalendar= Boolean(calendarSymbol && (!filters.market||filters.market===calendarMarket) &&
  ['all','official'].includes(filters.group) && hasIssuerSchedule({symbol:calendarSymbol}));
 const showUsFilings=filters.group!=='research'&&(!filters.sourceLanguage||filters.sourceLanguage==='en')&&(!filters.market||filters.market==='US');
 const latestSelected=Boolean(latestEdition.day&&filters.from===latestEdition.day&&filters.to===latestEdition.day);
 const reportTopic=isPublicReportTopic(filters.newsTopic)?filters.newsTopic:null;
 const showTopicFlash=reportTopic&&!filters.sourceLanguage;
 const topicGuide=(!filters.market||filters.market==='US')&&topicResearchGuides.find(guide=>guide.id===topicGuideIds[filters.newsTopic]);
 const setEdition=(day:string)=>commit({...filters,from:day,to:day,researchPage:1});
 const officialSection=<section id="official-company-updates" className="news-results-section" aria-labelledby="official-company-heading" tabIndex={-1}>
  <div className="news-section-head"><h2 id="official-company-heading">{showTopicFlash?t('News briefs','快訊整理'):t('Official disclosures','官方公告')}{filters.market?` · ${t(...marketLabels[filters.market])}`:''}</h2>
   {filters.group==='all'&&<button className="btn news-all-announcements" type="button" onClick={()=>{apply('official');document.getElementById('news-search')?.scrollIntoView();}}>{t('All filings','全部公告')} →</button>}
  </div>
  {!showTopicFlash&&(filters.group==='official'||filters.sourceLanguage)&&
   <OfficialNewsSourceLanguageFilter locale={contentLocale} value={filters.sourceLanguage}
    onChange={sourceLanguage=>apply(filters.group,filters.market,draft.newsTopic,sourceLanguage)}/>}
  {showTopicFlash?<PublicTopicReports locale={locale} topic={reportTopic} format="flash" market={filters.market} from={filters.from} to={filters.to} query={filters.q}/>:
   asianMarket?<AsiaMarketNews locale={locale} market={asianMarket} limit={filters.group==='all'?latestLimit:archiveLimit} filters={filters} compact={filters.group==='all'}/>:
   <PublicCompanyNews locale={locale} compact limit={filters.group==='all'?latestLimit:archiveLimit} localizedOnly={filters.group==='all'&&!filters.sourceLanguage} showPaging={filters.group==='official'} archive={{filters,setOffset:offset=>commit({...filters,offset},'#official-company-updates')}}/>}
 </section>;
 const relatedTools=(marketOverview||showTickerCalendar)&&<details className="news-related-tools" open={relatedOpen} onToggle={event=>setRelatedOpen(event.currentTarget.open)}>
  <summary>{showTickerCalendar?publicText(contentLocale,t('{symbol} official schedule','{symbol} 官方日程')).replace('{symbol}',calendarSymbol??''):t('Market calendar and watchlist','市場日曆與追蹤清單')}</summary>
  {relatedOpen&&<div className="news-related-grid">
   <section id="upcoming-market-events" aria-labelledby="upcoming-events-heading">
    <div className="news-section-head">
     <h2 id="upcoming-events-heading">{t('Upcoming official events','近期官方日程')}</h2>
     <a href={showTickerCalendar?issuerCalendarHref(locale):`/${locale}/macro/#calendar`}>{t('Full calendar','完整日曆')} →</a>
    </div>
    <UpcomingMarketEvents locale={locale} symbol={showTickerCalendar?calendarSymbol??undefined:undefined} limit={2}/>
   </section>
   {marketOverview&&<section id="tracked-stocks" aria-labelledby="tracked-stocks-heading">
    <div className="news-section-head">
     <h2 id="tracked-stocks-heading">{t('Follow stocks & ETFs','追蹤股票與 ETF')}</h2>
     <a href={`/${locale}/research/`}>{t('Instrument directory','標的目錄')} →</a>
    </div>
    <FollowedNewsList locale={locale}/>
    <div className="market-follow-picker">
     {featuredSymbols.slice(0,4).map(symbol=><a key={symbol} className="btn" href={instrumentHref(locale,symbol)}>{symbol==='2330'?t('TSMC · 2330','台積電 · 2330'):symbol}</a>)}
    </div>
   </section>}
  </div>}
 </details>;
 return <div className="news-hub news-hub-compact">
 <header className="news-heading">
  <h1>{articleIndex?t('Editorial articles','編輯文章'):t('News & research','新聞與研究')}</h1>
  {(filters.from||filters.to)&&filters.from!==filters.to&&<small>{t('Reports support a single publication date. This range will be cleared.','報告只支援單一發布日，切換後會清除日期區間。')}</small>}
  <a className="qp-report-jump"  href={reportDestination(locale,calendarSymbol||filters.q,filters.market,filters.from===filters.to?filters.from:"")}>{calendarSymbol&&showTickerCalendar?calendarSymbol+' · ':''}{t('Research reports','研究報告')} →</a>
 </header>
 <div className="news-reader-workspace">
  <div className="news-reader-navigation">
   <div className="news-nav-tabs search-tabs" role="group" aria-label={t('Content type','內容類型')}>
   {NEWS_GROUPS.map(group=>{
    const selected=filters.group===group;
    const next={...filters,group,researchPage:1,offset:0};
    if(group==='research'||group==='official'||articleIndex){
     const href=group==='research'?articleDirectoryHref(locale,selected?filters:next):newsReaderHref(locale,next);
     return <a className="btn" key={group} href={href} aria-current={selected?'page':undefined} onClick={event=>{
      if(group!=='official'||articleIndex||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      apply('official');
     }}>{t(...groupLabels[group])}</a>;
    }
    return <button type="button" className="btn" key={group} aria-pressed={selected} onClick={()=>apply(group)}>{t(...groupLabels[group])}</button>;
   })}
   </div>
   <nav className="news-market-links" aria-label={t('Listing market','上市市場')}>
    {['',...NEWS_MARKETS].map(market=>{
     const next={...filters,market,theme:filters.group==='mine'||market==='JP'||market==='KR'?'':filters.theme,researchPage:1,offset:0};
     const href=articleIndex?articleDirectoryHref(locale,next):newsReaderHref(locale,next);
     return <a className="btn" key={market} href={href} aria-current={market===filters.market?'true':undefined}
      aria-label={market?undefined:t('All markets','全部市場')} onClick={event=>{
       if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
       event.preventDefault();
       apply(filters.group,market);
      }}>{market?t(...marketLabels[market]):t('All','全部')}</a>;
    })}
   </nav>
  </div>
  <NewsSearch locale={locale} value={draft} setValue={value=>{setDraft(value);setInvalid(false);}}
   onSubmit={()=>apply()}
   onReset={()=>commit({...initialFilters,group:filters.group,market:filters.market,scope:filters.scope})} invalid={invalid} articleIndex={articleIndex}>
   {filters.group!=='mine'&&<ResearchTopicLinks locale={locale} filters={filters}
    select={topic=>apply(filters.group==='official'?'official':'research',filters.market,topic)}/>}
  </NewsSearch>
 </div>
 {filters.group==='mine'&&<section className="news-results-section" aria-label={t('My stocks news','我的標的新聞')}>
  <MemberNewsFeed locale={contentLocale} market={filters.market} from={filters.from} to={filters.to} q={filters.q}
   scope={(filters.scope||undefined) as 'held'|'watch'|'following'|undefined} days={filters.days} onDaysChange={days=>commit({...filters,days})} compact={false}/>
 </section>}
 {showTickerCalendar&&relatedTools}
 {filters.group==='all'&&<div className="news-overview-columns"><DailyArticlePreview locale={locale} filters={filters}/>{officialSection}</div>}
 {filters.group==='official'&&officialSection}
 {filters.group==='research'&&<section id="stock-articles" className="news-results-section news-article-index-results" aria-labelledby="stock-articles-heading" tabIndex={-1}>
  <div className="news-section-head news-research-results-head">
   <h2 id="stock-articles-heading">{t('Matching articles','符合條件的文章')}</h2>
   {latestEdition.day&&<button type="button" className="btn news-latest-edition" aria-pressed={latestSelected} onClick={()=>setEdition(latestSelected?'':latestEdition.day)}>
    {t('Latest edition','最新一期')} <time dateTime={latestEdition.day}>{latestEdition.day}</time>
   </button>}
  </div>
  {reportTopic&&<PublicTopicReports locale={locale} topic={reportTopic} market={filters.market} from={filters.from} to={filters.to} query={filters.q}/>}
  {topicGuide&&<aside className="news-topic-guide" aria-label={t('Related guide','相關研究指南')}>
   <a href={publicContentHref(contentLocale,`/library/${topicGuide.id}/`)}>{(topicGuide[contentLocale]??topicGuide[locale]).title} →</a>
   {filters.newsTopic==='crypto'&&<a href={publicContentHref(contentLocale,'/digital/')}>{t('Digital asset research','數位資產研究')} →</a>}
  </aside>}
  <InvestmentResearchDirectory locale={locale} filters={filters} articleIndex={articleIndex} onPage={researchPage=>commit({...filters,researchPage},articleIndex?'#stock-articles':undefined)}/>
 </section>}
 {marketOverview&&!showTickerCalendar&&relatedTools}
 {showUsFilings&&<details className="public-note news-source-fold"><summary>{t('Original economic releases and source status','經濟公告原文與來源狀態')}</summary><OfficialNews locale={locale}/></details>}
 {showUsFilings&&<details className="public-note news-source-fold" open={archiveOpen} onToggle={event=>setArchiveOpen(event.currentTarget.open)}>
  <summary>{t('SEC filing archive','SEC 申報歷史')}</summary>
 <section aria-labelledby="events-heading"><div className="news-section-head"><h2 id="events-heading">{t('Official filing events','官方申報事件')}</h2><span className="news-tag">{t('Source records · not AI signals','來源紀錄 · 非 AI 訊號')}</span></div>
 {!full&&<div className="news-access"><strong>{t('Public preview · NVIDIA','公開預覽 · NVIDIA')}</strong><p>{t('Up to three recent NVIDIA observations. Broader company records require active Research or Pro access. Subscriptions are not on sale.','最多三筆近期 NVIDIA 觀測。其他公司的完整來源紀錄需有效 Research 或 Pro 資格；訂閱尚未銷售。')}</p><div className="news-actions"><a className="btn" href={`/${locale}/study/?case=ai-capex`}>{t('Event → comparison → save','事件 → 比較 → 保存')}</a><a className="btn" href={access.status==='ready'?`/${locale}/pricing/`:loginHref(locale,`/${locale}/news/`,symbol==='all'?'':'?symbol='+symbol)}>{access.status==='ready'?t('Membership availability','會員方案狀態'):t('Sign in for member events','登入查看會員事件')}</a><a href={`/${locale}/research/`}>{t('Compare the financial facts','比較財報事實')} →</a></div></div>}
 <p className="news-meta">{full?t('Records read from the research database. Dates are shown in UTC; date-only filings have no inferred time.','來源紀錄讀取自研究資料庫。時間採 UTC；只有日期的申報不補造時間。'):<>{t('Preview snapshot retrieved (UTC)','預覽快照擷取時間（UTC）')}: {newsPreview.retrievedAt}</>}</p>
 <p>{t('A filing date is not necessarily the event date. Historical backfills are not new alerts. These observations are not a comprehensive news feed, social attention, or sentiment analysis.','申報日不一定是事件日；歷史回補不當作新警示。這些觀測不代表完整新聞、社群聲量或情緒分析。')}</p>
 <div className="news-filters">{<label>{t('Company','公司')}<select value={symbol} onChange={e=>{setSymbol(e.target.value);setPage(0)}}><option value="all">{t('All companies','所有公司')}</option>{COMPANIES.map((c:any)=><option key={c.symbol} value={c.symbol}>{c.symbol} · {c.name}</option>)}</select></label>}<button className="btn" onClick={()=>{setSymbol('all');setPage(0)}}>{t('Reset filters','重設篩選')}</button></div>
 {checking||loading?<p role="status">{t('Loading source records…','載入來源紀錄…')}</p>:(error||access.status==='error')?<div role="alert" className="news-empty"><p>{t('Source access could not be confirmed. This does not mean there were no filings.','無法確認來源存取狀態，不代表沒有申報。')}</p><button className="btn" onClick={()=>{access.retry();setAttempt(a=>a+1)}}>{t('Retry','重試')}</button><a href={loginHref(locale,`/${locale}/news/`,symbol==='all'?'':'?symbol='+symbol)}>{t('Sign in','登入')}</a></div>:<><p role="status" className="news-meta">{t('Displayed records','本頁顯示')}：{visible.length} / {rows.length}{full?' · '+t('Page','頁')+' '+(page+1):''}</p>{visible.length?<div className="news-grid">{visible.map((d:any)=><article id={'event-'+d.id} className="news-card" key={d.id}><div className="news-card-top"><span className="news-tag">SEC · {d.form||t('Filing','申報')}</span><span>{d.symbols.join(' · ')}</span><OfficialNewsLanguageLabels locale={locale} originalLanguage="en" status={zh?'pending':'original'}/></div><h3 lang="en">{safeSECLink(d.url)?<a href={safeSECLink(d.url)!} hrefLang="en" target="_blank" rel="noreferrer">{d.title} ↗</a>:d.title}</h3><p>{d.summary?.[locale]||t('Read the original filing for details.','詳情請回查原始申報。')}</p><dl><div><dt>{t('Filed','申報日')}</dt><dd>{date(d.publishedOn)}</dd></div><div><dt>{t('Reported date / period end','報告日期／期末')}</dt><dd>{date(d.eventOn)}</dd></div><div><dt>{t('First recorded · UTC','首次記錄 · UTC')}</dt><dd>{d.firstSeenAt||'—'}</dd></div></dl>{d.backfill&&<small>{t('Historical backfill · no new-event alert','歷史回補 · 不發新事件警示')}</small>}</article>)}</div>:<div className="news-empty"><h3>{!full&&symbol!=='all'&&symbol!=='NVDA'?t('Company events require Research / Pro','此公司事件需 Research／Pro'):t('No matching records','沒有符合的紀錄')}</h3><p>{t('Clear the keyword or select another company. Missing observations are not zero market activity.','清除關鍵字或改選公司；缺少觀測不代表市場活動為零。')}</p><button className="btn" onClick={()=>{setSymbol('all');setPage(0)}}>{t('Show available records','顯示可用紀錄')}</button></div>}{full&&<div className="news-actions"><button className="btn" disabled={page===0} onClick={()=>{setPage(p=>p-1)}}>{t('Previous','上一頁')}</button><button className="btn" disabled={!hasMore} onClick={()=>{setPage(p=>p+1)}}>{t('Next','下一頁')}</button></div>}</>}
 </section></details>}</div>
}
