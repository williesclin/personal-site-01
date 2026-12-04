import React,{useEffect,useState} from 'react';
import {MarketCalendarPanel} from './market-calendar-panel';
import {publishedNews} from './news-articles.mjs';
import {ARTICLE_TOPICS,NEWS_MARKETS,articleDirectoryHref,articleMarketCodes,articleTopic,latestEditorialEdition,matchingResearchArticles,newsReaderHref,readNewsReaderFilters} from './news-reader-state.mjs';

const edition=latestEditorialEdition(publishedNews);
const featuredArticles=publishedNews.filter(item=>'featured' in item&&item.featured)
 .sort((a,b)=>b.updated.localeCompare(a.updated));
const newsMarketParam='newsMarket';
const marketLabels:Record<string,[string,string]>={
 '':['All','全部'],
 TW:['Taiwan','台股'],
 US:['U.S.','美股'],
 JP:['Japan','日股'],
 KR:['Korea','韓股'],
};
const countryLabels:Record<string,[string,string]>={
 TW:['Taiwan','台灣'],
 US:['U.S.','美國'],
 JP:['Japan','日本'],
 KR:['Korea','韓國'],
};

type NewsItem=typeof publishedNews[number];

function HomeNewsRow({item,locale,featured=false}:{item:NewsItem;locale:string;featured?:boolean}){
 const language=locale==='zh-hant'?1:0;
 const topic=articleTopic(item);
 const countries=articleMarketCodes(item).map(code=>countryLabels[code][language]);
 return <li className="news-story-row">
  <p className="news-story-meta">
   <span>{countries.join(' / ') || ['Cross-market','跨市場'][language]}</span>
   {featured?<span>{['Featured research','精選研究'][language]}</span>:
    topic&&<span className="news-focus-label">{ARTICLE_TOPICS[topic][language]}</span>}
   <time dateTime={item.published}>{item.published}</time>
  </p>
  <h3><a href={`/${locale}/news/${item.id}/`}>{item[locale].title}</a></h3>
 </li>;
}

export function HomeMarketNews({locale}:{locale:string}){
 const t=(en:string,zh:string)=>locale==='zh-hant'?zh:en;
 const language=locale==='zh-hant'?1:0;
 const [market,setMarket]=useState('');
 useEffect(()=>{
  const read=()=>{
   const candidate=new URLSearchParams(window.location.search).get(newsMarketParam);
   setMarket(candidate&&NEWS_MARKETS.includes(candidate)?candidate:'');
  };
  read();
  window.addEventListener('popstate',read);
  return ()=>window.removeEventListener('popstate',read);
 },[]);
 const pickMarket=(code:string)=>{
  setMarket(code);
  const url=new URL(window.location.href);
  if(code) url.searchParams.set(newsMarketParam,code);
  else url.searchParams.delete(newsMarketParam);
  window.history.replaceState(window.history.state,'',url);
  window.dispatchEvent(new Event('qpl-search-change'));
 };
 const filters={...readNewsReaderFilters(),market};
 const editionFilters={...filters,from:edition.day,to:edition.day};
 const matches=market?matchingResearchArticles(edition.articles,filters):edition.articles;
 const headlines=matches.slice(0,2);
 const more=matches[2];
 const featured=featuredArticles.find(item=>!matches.includes(item)&&(!market||articleMarketCodes(item).includes(market)));
 const count=matches.length;
 return <div className="market-home-content">
  <section className="market-home-headlines" aria-labelledby="market-home-news">
   <div className="public-section-head">
    <h2 id="market-home-news">{t('Latest articles','最新文章')}</h2>
    {count>0&&<a className="research-news-jump" href={articleDirectoryHref(locale,editionFilters)}>
     {t(`View all ${count} from this edition`,`查看本期 ${count} 篇`)} →
    </a>}
   </div>
   <div className="home-news-markets" role="group" aria-label={t('Filter latest articles by market','依市場篩選最新文章')}>
    {['',...NEWS_MARKETS].map(code=><button type="button" className="btn" key={code} aria-pressed={market===code} onClick={()=>pickMarket(code)}>
     {marketLabels[code][language]}
    </button>)}
   </div>
   <div className="home-edition-line">
    <div role="status" className="home-edition-status">
     {edition.day&&<time dateTime={edition.day}>{edition.day}</time>}
     <span>{t(`${count} ${count===1?'article':'articles'}`,`${count} 篇文章`)}</span>
    </div>
    <a href={`/${locale}/news/?group=mine`}>{t('My stocks news','我的標的新聞')} →</a>
   </div>
   {headlines.length>0?<ol className="news-story-list home-editorial-posts">
    {headlines.map(item=><HomeNewsRow key={item.id} item={item} locale={locale}/>)}
   </ol>:<p className="home-edition-empty">{t('No articles for this market in the latest edition.','本期沒有這個市場的文章。')}</p>}
  </section>
  <MarketCalendarPanel locale={locale}/>
  <section className="market-home-more" aria-labelledby="market-home-more">
   <h2 id="market-home-more">{t('More news and research','更多新聞與研究')}</h2>
   {(more||featured)&&<ul className="news-story-list home-editorial-posts">
    {more&&<HomeNewsRow item={more} locale={locale}/>}
    {featured&&<HomeNewsRow item={featured} locale={locale} featured/>}
   </ul>}
   <div className="market-home-reader-links">
    <a href={newsReaderHref(locale,filters)}>{market?t('More market news','更多市場新聞'):t('All news','全部新聞')} →</a>
    <a href={articleDirectoryHref(locale,filters)}>{t('Article archive','文章總覽')} →</a>
   </div>
  </section>
 </div>;
}
