import {MacroPage,StudyPage} from './research-path';
import {MarketsPage,DigitalPage,LotteryDirectory} from './cross-assets';
import {SiteHeader,ResearchHome,SearchPage,InstrumentDirectory,CoveragePage,AssetPage} from './research-navigation';
import {NewsHub,NewsArticle} from './news-hub';
import {publishedNews} from './news-articles.mjs';
import {Pricing} from './pricing';
import {ResearchEntry} from './equity-research';
import {ResearchDataStatus} from './research-data-status';
import React from 'react';
import {articles,publicRoute} from './public-content.mjs';
import {publicPageMeta} from './public-page-meta.mjs';
import {PublicResearchPreview} from './public-instrument-overview';
import {AboutQuantPath,GuideArticle,GuideLibrary,Methodology,ResearchTools} from './public-reading';
import {PublicResearchEditions} from './public-research-editions';
import {basePublicLocale} from './public-locales.mjs';
import {publicContentHref} from './public-language-coverage.mjs';
import {publicWords} from './public-locale-copy.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';
import './investor-page-layout.css';
export {withPublicLocale} from './localized-ui/scope.mjs';

function StockResearchPage({locale}:{locale:string}){
 const meta=publicPageMeta.research[locale];
 React.useEffect(()=>{
  const openComparison=()=>{
   const drawer=document.querySelector<HTMLDetailsElement>('#comparison');
   if(!drawer)return;
   const id=location.hash.slice(1);
   if(!id || !drawer.contains(document.getElementById(id)))return;
   drawer.open=true;
   document.getElementById(id)?.scrollIntoView();
  };
  openComparison();
  window.addEventListener('hashchange',openComparison);
  return ()=>window.removeEventListener('hashchange',openComparison);
 },[]);
 const zh=locale==='zh-hant';
 return <>
  <div className="public-page-heading stock-research-heading investor-page-intro">
   <h1>{meta.title}</h1>
   <p className="public-lead">{zh?'先找標的，再將財報、ETF 持股與費用放在一起比較。':'Find an instrument, then compare financials, fund holdings and costs.'}</p>
  </div>
  <InstrumentDirectory locale={locale}/>
  <details className="investor-disclosure" id="comparison">
   <summary>{zh?'財報、ETF 與成本比較':'Compare financials, ETFs and costs'}</summary>
   <ResearchEntry locale={locale}/>
  </details>
  <PublicResearchPreview locale={locale}/>
  <details className="investor-disclosure" id="research-data-status">
   <summary>{zh?'查看研究資料日期與來源':'Research data dates and sources'}</summary>
   <ResearchDataStatus locale={locale}/>
  </details>
 </>;
}

function ResourcePage({locale,page}:{locale:string;page:string}) {
 const zh=locale==='zh-hant';
 const t=publicWords(locale);
 const resources={
  pricing:{title:zh?'會員方案':'Membership plans',body:<Pricing locale={locale}/>},
  library:{title:t('Research library','知識庫'),body:<GuideLibrary locale={locale}/>},
  tools:{title:t('Research tools','研究工具'),body:<ResearchTools locale={locale}/>},
  methodology:{title:t('Research methodology','研究方法'),body:<Methodology locale={locale}/>},
  about:{title:zh?'關於 QuantPath Labs':'About QuantPath Labs',body:<AboutQuantPath locale={locale}/>},
 };
 const resource=resources[page as keyof typeof resources]??resources.about;
 return <div className="public-resource-page">
  <div className="public-page-heading"><h1>{resource.title}</h1></div>
  {resource.body}
 </div>;
}

function PageContents({locale,page,search}:{locale:string;page:string;search:string}) {
 switch (page) {
  case '': return <ResearchHome locale={locale}/>;
  case 'macro': return <MacroPage locale={locale}/>;
  case 'study': return <StudyPage locale={locale}/>;
  case 'markets': return <MarketsPage locale={locale}/>;
  case 'digital': return <DigitalPage locale={locale}/>;
  case 'lottery': return <LotteryDirectory locale={locale}/>;
  case 'news':
  case 'news/articles': return <NewsHub locale={locale} articleIndex={page==='news/articles'} initialSearch={search}/>;
  case 'research': return <StockResearchPage locale={locale}/>;
  case 'search': return <SearchPage locale={locale}/>;
  case 'coverage': return <CoveragePage locale={locale}/>;
 }
 if (page.startsWith('assets/')) return <AssetPage locale={locale} symbol={page.split('/')[1]}/>;
 const newsArticle=publishedNews.find(article=>'news/'+article.id===page);
 if (newsArticle) return <NewsArticle locale={locale} item={newsArticle}/>;
 const guide=articles.find(article=>'library/'+article.id===page);
 if (guide) return <GuideArticle locale={locale} guide={guide}/>;
 return <ResourcePage locale={locale} page={page}/>;
}

export function PublicSite({path='/',search=''}:{path?:string;search?:string}) {
 const route=publicRoute(path);
 const locale=route?.locale||'en';
 const page=route?.page||'';
 if(page==='reports'||page.startsWith('reports/'))return <PublicResearchEditions page={page} search={search} locale={locale as React.ComponentProps<typeof PublicResearchEditions>['locale']}/>;
 const zh=locale==='zh-hant';
 const base=basePublicLocale(locale);
 const contentLocale=['digital','markets','library','tools','methodology'].includes(page)||page.startsWith('library/')?locale:base;
 return <div className="public-site" lang={researchLocaleTags[locale]}>
  <a className="skip-link" href="#content">{zh?'跳至內容':'Skip to content'}</a>
  <SiteHeader locale={locale} page={page} initialSearch={search}/>
  <main id="content" className="public-main">
   {locale!==base&&['','search'].includes(page)&&
    <p className="public-original-language-note">This section includes links to articles and sources available in English.</p>}
   <PageContents locale={contentLocale} page={page} search={search}/>
  </main>
  <footer className="public-footer">
   <strong>QuantPath Labs</strong>
   <p>{zh?'先看證據，再建立信心。不保證結果。':'Evidence before confidence. No guaranteed outcomes.'}</p>
   <a href={publicContentHref(locale,'/methodology/')}>{zh?'研究方法':'Research methodology'}</a>
   <a href={`/${base}/about/`}>{zh?'關於與分析選擇':'About & analytics choices'}</a>
   <a href={publicContentHref(locale,'/tools/#lottery')}>{zh?'樂透工作台':'Lottery workspace'}</a>
   <a href={`/${base}/pricing/`}>{zh?'會員方案':'Membership plans'}</a>
   <small>© 2026 QuantPath Labs</small>
  </footer>
 </div>;
}
