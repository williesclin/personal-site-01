import React from 'react';
import {priorScreen,screenCaption,screenParams,screenState} from './value-screen.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import './selection-navigation.css';

export function SelectionNavigation({market,threshold,personal=false}:{market?:URLSearchParams;threshold:number;personal?:boolean}){
 const previous=personal&&typeof window!=='undefined'?priorScreen(window.location?.search||''):null;
 const source=market||previous||screenParams('discount',{threshold});
 const state=screenState(source);
 const specific:Record<string,string>={pending:'暫不可比',waiting:'有估值待補價',closes:'共用收盤價',multiples:'上市低倍數',ai:'複核清單'};
 const summary=specific[state.kind]?[state.market,state.venue,specific[state.kind]].filter(Boolean).join(' · '):screenCaption('zh-hant',state);
 return <div className="qp-switch">
  <nav aria-label="選股範圍">
   <a aria-current={!personal?'page':undefined} href={workspaceHref('zh-hant','daily-action',source)}>{previous?'返回市場篩選':'市場篩選'}</a>
   <a aria-current={personal?'page':undefined} href={workspaceHref('zh-hant','discount',new URLSearchParams({fromScreen:source.toString()}))}>個人研究快照</a>
  </nav>
  <p>{personal?'個人研究快照 · 依本期已收錄的個股，基準折價至少 '+threshold+'%。可選 10%、20%、30%。':'市場篩選 · '+summary+'。個人快照需 Pro，僅支援基準折價 10%、20%、30%。'}</p>
  {previous&&<p className="qp-return">原市場條件保留於返回連結 · {summary}。此處使用獨立的快照設定。</p>}
 </div>;
}

export function HoldingNavigation({view,pro,locale}:{view:string;pro:boolean;locale:string}){
 const zh=locale==='zh-hant';
 const snapshot=pro&&zh;
 const group=typeof location!=='undefined'?new URLSearchParams(location.search).get('group'):'';
 const selected=view==='portfolio-history'?3:view==='portfolio'?2:group==='updated'||group==='changes'?1:0;
 const routes=snapshot?['positions','positions','portfolio','portfolio-history']:['dashboard','daily-action','portfolio','portfolio-history'];
 const labels=zh?['概況','變化','管理','歷史']:['Overview','Changes','Manage','History'];
 return <nav className="qp-holding-nav" aria-label={zh?'持倉功能':'Holdings'}>
  {routes.map((route,i)=><a key={i} aria-current={selected===i?'page':undefined} href={workspaceHref(locale,route,i===1?new URLSearchParams(snapshot?'group=updated':'portfolioView=held'):undefined)}>{labels[i]}</a>)}
 </nav>;
}
