import React,{useEffect,useState} from 'react';
import {markets,marketName,listingRows,translate} from './world-listings.mjs';
import {findPublicInstrument,instrumentHref} from './instrument-catalog.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import {useNewsFollows} from './public-engagement';
import {publicContentHref} from './public-language-coverage.mjs';
import {newsPreview} from './news-preview.generated.mjs';
import {WorldLinks} from './world-directory';
import './market-discovery.css';

const recentKey='qpl-public-last',hideKey='qpl-hide-last';
export function useRecentAsset(symbol:string){
 useEffect(()=>{
  if(!findPublicInstrument(symbol))return;
  try{if(!localStorage.getItem(hideKey))sessionStorage.setItem(recentKey,symbol)}catch{}
 },[symbol]);
}
export function ResumeResearch({locale}:{locale:string}){
 const t=(...labels:string[])=>translate(locale,...labels);
 const [recent,setRecent]=useState(''),[hidden,setHidden]=useState(false);
 const follows=useNewsFollows();
 useEffect(()=>{
  try{
   const last=sessionStorage.getItem(recentKey);
   setHidden(!!localStorage.getItem(hideKey));
   if(last&&findPublicInstrument(last))setRecent(last);
  }catch{}
 },[]);
 function clear(hide:boolean){
  setRecent('');setHidden(hide);
  try{sessionStorage.removeItem(recentKey);if(hide)localStorage.setItem(hideKey,'1');else localStorage.removeItem(hideKey)}catch{}
 }
 const tracked=follows.symbols.length;
 return <div className="qp-resume">
  {tracked>0&&<a href={workspaceHref(locale,'watchlist')}>{t('Followed updates','追蹤動態','フォローの更新','팔로우 소식','Novedades')} · {tracked} →</a>}
  {recent&&!hidden?<a href={instrumentHref(locale,recent)}>{t('Continue','繼續研究','続き','이어 보기','Continuar')} · {recent} →</a>
   :!tracked&&<a href={instrumentHref(locale,'2330')}>{t('Public example','公開範例','公開例','공개 예시','Ejemplo público')} · 2330 →</a>}
  {recent&&!hidden&&<button onClick={()=>clear(false)}>{t('Clear recent','清除最近','履歴を消す','기록 지우기','Borrar reciente')}</button>}
  <button onClick={()=>clear(!hidden)}>{hidden?t('Show recent','顯示最近','履歴を表示','기록 표시','Mostrar recientes'):t('Hide recent','隱藏最近','履歴を隠す','기록 숨기기','Ocultar recientes')}</button>
 </div>;
}
export function MarketMenu({locale}:{locale:string}){
 const t=(...labels:string[])=>translate(locale,...labels);
 return <details className="qp-directory"><summary>{t('Directory','查目錄','銘柄一覧','종목 목록','Directorio')} ▾</summary>
 <WorldLinks locale={locale}/>
 <a href={publicContentHref(locale,'/coverage/')+'#market-coverage'}>{t('Data by market','各市場資料範圍','市場別データ','시장별 자료','Cobertura')} →</a></details>;
}

export function MarketCoverage({locale}:{locale:string}){
 const t=(en:string,zh:string)=>locale==='zh-hant'?zh:en;
 const [asOf,setDate]=useState('');
 useEffect(()=>{
  const ac=new AbortController();
  fetch('/api/data-status',{signal:ac.signal}).then(r=>r.ok?r.json():null).then(d=>{
   const date=d?.equities?.retrievedAt?.slice(0,10);
   if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date))setDate(date);
  }).catch(()=>{});
  return ()=>ac.abort();
 },[]);
 const headers=[t('Market','市場'),t('Directory','目錄'),t('Financials','公司財報'),t('Disclosures','官方公告'),t('Calendar','行事曆'),t('Valuation','估值')];
 const partial=t('Partial','部分'),missing=t('Not covered','未涵蓋'),undated=t('Date unavailable','日期未提供');
 return <section id="market-coverage" className="qp-matrix">
  <h2>{t('Market coverage','各市場資料範圍')}</h2>
  <p>{t('Counts reflect this directory. Dates apply to the named source. Check trading dates in each tool.','目錄筆數按本站現有掛牌計算。日期僅代表該來源，日曆與估值請在工具內核對事件日及交易日。')}</p>
  <small>{t('Scroll horizontally for announcements, calendar and valuation coverage.','在窄螢幕可左右滑動，查看公告、日曆與估值涵蓋情況。')}</small>
  <div className="qp-scroll" tabIndex={0}><table>
   <thead><tr>{headers.map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
   <tbody>{markets.map(m=>{
    const rows=listingRows({market:m}),us=m==='US',covered=m!=='EU';
    const date=newsPreview.documents.map(x=>x.publishedOn).sort().at(-1);
    const part=(link:string,day?:string)=><><a href={link}>{partial} ↗</a><small>{day||undated}</small></>;
    return <tr key={m} id={'scope-'+m}><th scope="row">{marketName(locale,m)}</th>
     <td><a href={'/'+locale+'/research/?market='+m+'#instrument-directory'}>{rows.length} {t('listings','筆')}</a><small>{t('Current edition','本版目錄')}</small></td>
     <td>{us?part('/'+locale+'/study/',asOf):missing}</td>
     <td>{covered?part('/'+locale+'/news/?group=official&market='+m,us&&date?t('Sample ','樣本 ')+date:undefined):missing}</td>
     <td>{covered?part('/'+locale+'/macro/?market='+m+'#calendar'):missing}</td>
     <td>{us||m==='TW'?part(workspaceHref(locale,'daily-action',new URLSearchParams({portfolioView:'market',valueScreen:'discount',screenMarket:m})),t('Per batch · members','依批次 · 會員')):missing}</td></tr>
   })}</tbody></table></div>
 </section>;
}
