import {HoldingNavigation} from './selection-navigation';
import {ReadingLinks} from './reading-links.tsx';
import React from 'react';
import {workspaceHref} from './workspace-locale.mjs';
import {screenParams} from './value-screen.mjs';
import {publicContentHref} from './public-language-coverage.mjs';
import {findPublicInstrument} from './instrument-catalog.mjs';
import './task-nav.css';

const copy:Record<string,string[]>={
 'zh-hant':['市場','選股','研究','自選','持倉','主要導覽'],
 en:['Markets','Screener','Research','Watchlist','Holdings','Main navigation'],
 ja:['市場','銘柄選択','調査','お気に入り','保有','主なナビゲーション'],
 ko:['시장','종목 검색','리서치','관심','보유','주요 메뉴'],
 es:['Mercado','Filtrar','Análisis','Seguir','Cartera','Menú principal'],
};
export function TaskNav({locale,page}:{locale:string;page:string}){
 const labels=copy[locale]||copy.en;
 // Calendar-only and non-domestic listings have no direct holdings-entry form.
 const asset=page.startsWith('assets/')?findPublicInstrument(page.slice(7)):null;
 const held=asset && !['US-listed','TW-listed'].includes(asset.market)
  ?workspaceHref(locale,'daily-action',new URLSearchParams({portfolioView:'held'}))
  :workspaceHref(locale,'portfolio',asset?new URLSearchParams({market:asset.market.split('-')[0],symbol:asset.symbol}):undefined);
 const links=[publicContentHref(locale,'/'),workspaceHref(locale,'daily-action',screenParams('all')),
  '/'+locale+'/reports/',workspaceHref(locale,'watchlist'),held];
 const active=['','macro','markets'].includes(page)?0:page==='screen'?1:
  /^(news|reports|research|study|assets)(\/|$)/.test(page)?2:page==='watchlist'?3:page==='portfolio'?4:-1;
 return <><nav className="qp-tasks" aria-label={labels[5]}>
  {links.map((href,i)=><a key={i} href={href} aria-current={i===active?'page':undefined}>{labels[i]}</a>)}
 </nav>{page==='reports'&&<ReadingLinks locale={locale}/>}</>;
}

export function MemberTasks({locale,view,pro=false}:{locale:string;view:string;pro?:boolean}){
 const page=view==='positions'||view==='portfolio-history'?'portfolio':view==='discount'||(view==='daily-action'&&new URLSearchParams(location.search).has('valueScreen'))?'screen':view==='daily-action'?'reports/daily':view;
 return <div className="qp-member-tasks"><TaskNav locale={locale} page={page}/>
  <nav className="qp-account-nav" aria-label={locale==='zh-hant'?'會員導覽':'Member navigation'}>
   <a href={workspaceHref(locale,'dashboard')} aria-current={view==='dashboard'?'page':undefined}>{locale==='zh-hant'?'會員首頁':'Member home'}</a>
   <a href={'/'+locale+'/'}>{locale==='zh-hant'?'返回公開首頁':'Public home'}</a>
  </nav>
  {page==='portfolio'&&<HoldingNavigation view={view} locale={locale} pro={pro}/>}
 </div>;
}
