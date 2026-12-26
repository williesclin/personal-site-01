'use client';

import {useEffect, useRef, useState, type ComponentProps} from 'react';
import {screenIntent,screenParams,screenTitle} from './value-screen.mjs';
import {listingKey} from './portfolio-action-view.mjs';
import {portfolioKey, reviewPortfolio} from './portfolio.mjs';
import {PortfolioEvidencePanel, type ModelReview} from './portfolio-evidence-panel';
import {PortfolioDailyJournal} from './portfolio-daily-journal';
import {PortfolioMarketInputs} from './portfolio-market-inputs';
import {LockedPortfolioResearch, PortfolioFeedback, usePortfolio} from './portfolio-workspace';
import {MemberNewsCoverage} from './member-news-coverage';
import {MemberNewsFeed} from './member-news-feed';
import {MemberResearchEdition} from './member-research-edition';
import {isSameDayReviewSave, readMemberHistoryRoute} from './member-edition-links.mjs';
import {readMemberReportRoute} from './member-report-route.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';

type HistoryRoute=ReturnType<typeof readMemberHistoryRoute>;
const historyParams={day:'editionDay',section:'editionSection',month:'historyMonth',kind:'historyKind'} as const;

export function PortfolioDailyActions({locale, member, go, watchlist = false, history = false}: {locale:string;member:boolean;go:(view:'portfolio'|'daily-action'|'watchlist'|'portfolio-history',search?:URLSearchParams)=>void;watchlist?:boolean;history?:boolean}) {
 const t=(en:string,zh:string)=>memberPortfolioText(locale,en,zh);
 const {data,setData,error,loading,reload}=usePortfolio(member,false,true);
 const [refreshVersion,setRefreshVersion]=useState(0);
 const [reviewVersion,setReviewVersion]=useState(0);
 const allowed=data&&['available','not-configured'].includes(data.ai.status);
 const membershipUnavailable=data?.ai.status==='membership-unavailable';
 const [reviews,setReviews]=useState<Record<string,ModelReview>>({});
 const heading=useRef<HTMLHeadingElement>(null);
 const [seed]=useState(()=>new URLSearchParams(typeof window==='undefined'?'':location.search));
 const [historyLocation,setHistoryLocation]=useState(()=>({search:seed.toString(),serial:0}));
 const archive=history&&data?readMemberHistoryRoute(historyLocation.search,data.today):undefined;
 const focusedReport=archive?.day&&archive.section==='reports'&&readMemberReportRoute(historyLocation.search);
 useEffect(()=>{
  if(!history)return;
  const restore=()=>setHistoryLocation(previous=>({search:window.location.search,serial:previous.serial+1}));
  window.addEventListener('popstate',restore);
  return ()=>window.removeEventListener('popstate',restore);
 },[history]);

 function updateHistory(change: Partial<HistoryRoute>,replace=false){
  const url=new URL(window.location.href);
  for(const key of Object.keys(change) as (keyof HistoryRoute)[]){
   const value=change[key];
   const name=historyParams[key];
   if(value)url.searchParams.set(name,value);
   else url.searchParams.delete(name);
  }
  if(url.href!==window.location.href){
   if(replace)window.history.replaceState(window.history.state,'',url);
   else window.history.pushState(window.history.state,'',url);
  }
  setHistoryLocation(previous=>({search:url.search,serial:previous.serial+(replace?0:1)}));
 }

 function openHistory(day=''){
  if(history){
   updateHistory({day,section:null,...(day?{month:day.slice(0,7)}:{})});
  }else{
   go('portfolio-history',new URLSearchParams(day?{editionDay:day}:{}));
  }
 }
 const symbol=seed.get('actionSymbol')??'';
 const market=seed.get('actionMarket')??'';
 const listing=/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol)&&['US','TW'].includes(market);
 const screen=!history&&!watchlist&&!listing?screenIntent(seed):'';
 const [screenHeading,setScreenHeading]=useState('');
 const reviewing=listing&&!history&&!watchlist&&seed.get('holdingReview')==='1'?{symbol,market}:undefined;
 const requestedView=seed.get('portfolioView');
 const startGroup=listing?'held':requestedView==='market'?'sector'
  :requestedView==='held'||requestedView==='sell'||requestedView==='watch'?requestedView
   :watchlist?'watch':'changes';

 const renderResearch:ComponentProps<typeof PortfolioDailyJournal>['renderResearch']=(item,reference)=>{
  if(!data)return null;
  const key=listingKey(item);
  const row=reviewPortfolio(data.positions,data.today).find(candidate=>listingKey(candidate.position)===key
   &&(!reviewing||Number(candidate.position.quantity)>0));
  if(reviewing&&!row)return <p className="portfolio-muted" role="status">{t('This listing is no longer in your holdings.','這檔標的已不在目前持倉中。')}</p>;
  const position=row?.position??{...item,account:'Watchlist'};
  const heldReference=reviewing?row:undefined;
  const researchRow={...row,position,state:reference?.state??heldReference?.state??'missing-price',
   price:reference?.reference_price??heldReference?.price??null,date:reference?.price_date??heldReference?.date??null,
   priceSource:reference?.price_source??heldReference?.priceSource??null,stale:reference?.state==='stale-price'||Boolean(heldReference?.stale),
   cost:row?.cost??null,value:row?.value??null,change:row?.change??null};
  return <PortfolioEvidencePanel key={key} locale={locale} rows={[researchRow]} evidence={data.evidence} officialNews={data.officialNews}
   ai={data.ai} selection={portfolioKey(position)} onSelect={()=>{}} headingRef={heading} single result={reviews[key]}
   onReview={review=>{
    setReviews(current=>({...current,[key]:review}));
    if(isSameDayReviewSave(review.savedAt,data.today))setReviewVersion(version=>version+1);
   }}
   onConnectionChange={ai=>setData(current=>current?{...current,ai}:current)}/>;
 };

 return <div className="portfolio-daily">
  <div className="page-heading portfolio-daily-heading"><h1>{screen?(screenHeading||screenTitle(locale,screen)):history?t('History','歷史紀錄'):watchlist?t('My watchlist','個人觀察'):t('Daily action','每日行動')}</h1>
   {allowed&&<div className="actions">
    <button className="btn" disabled={loading} onClick={()=>{reload();setRefreshVersion(version=>version+1);}}>
     {loading?t('Reloading…','讀取中…'):t('Reload saved data','重新讀取')}
    </button>
    {screen?<a className="btn" href={workspaceHref(locale,'daily-action')}>{t('Daily action','每日行動')} →</a>
     :!watchlist&&!history&&!listing?<a className="btn primary" href={workspaceHref(locale,'daily-action',screenParams('discount'))}>{screenTitle(locale,'discount')} →</a>
     :focusedReport?null:history
     ? <a className="btn" href={workspaceHref(locale,'daily-action')}>{t('Back to daily action','返回每日行動')} →</a>
     : <a className="btn" href={workspaceHref(locale,'portfolio')}>{t('Manage holdings','持倉管理')} →</a>}
   </div>}
  </div>
  {!screen&&member&&!allowed&&!history&&<MemberNewsFeed locale={locale} scope={startGroup==='watch'?'watch':startGroup==='held'||startGroup==='sell'?'held':undefined} market={listing?market:''} q={listing?symbol:''}/>}
  {!member?<LockedPortfolioResearch locale={locale} daily/>:!data?<PortfolioFeedback locale={locale} error={error} reload={reload}/>
   :membershipUnavailable?<p className="portfolio-message error" role="alert">
    {t('Membership access could not be checked. Please try again.','暫時無法確認會員權益，請重試。')}{' '}
    <button className="btn" type="button" onClick={reload} disabled={loading}>{t('Retry','重試')}</button></p>
   :!allowed?<LockedPortfolioResearch locale={locale} daily/>:<>
    {error&&<p className="portfolio-message error" role="alert">{t('Holdings refresh failed. Showing the last loaded holdings.','持倉更新失敗，目前顯示上次載入的持倉。')}</p>}
    {!screen&&!watchlist&&(!listing||history||reviewing)&&<MemberResearchEdition locale={locale} today={data.today}
     mode={history?'history':'daily'} refreshVersion={refreshVersion+reviewVersion} reviewing={reviewing} renderReview={renderResearch}
     reviewSavedToday={reviewing&&isSameDayReviewSave(reviews[listingKey(reviewing)]?.savedAt,data.today)}
     historyRoute={archive&&{...archive,serial:historyLocation.serial}} onHistoryDate={openHistory}
     onHistorySection={section=>updateHistory({section})}/>}
    {!reviewing&&!focusedReport&&<PortfolioDailyJournal screen={screen} onScreenTitle={setScreenHeading} key={history?`history:${archive?.day??''}`:watchlist?'watchlist':'daily-action'} locale={locale}
     data={screen&&location.hostname.endsWith('.workers.dev')&&new URLSearchParams(location.search).has('emptyView')?{...data,positions:[]}:data} refreshVersion={refreshVersion} startGroup={history?'held':startGroup}
     startMarket={!history&&listing?market:''} startSymbol={!history&&listing?symbol:''}
     archive={archive} onOpenHistory={openHistory}
     onHistoryMonth={month=>updateHistory({month},true)} onHistoryKind={kind=>updateHistory({kind},true)}
     webReviews={reviews} renderNews={selection=><MemberNewsFeed locale={locale} {...selection}/>} renderResearch={renderResearch}/>}
    {!screen&&!watchlist&&!history&&!reviewing&&<PortfolioMarketInputs locale={locale} data={data} onSaved={setData}/>}
   </>}
  {!screen&&member&&!history&&!reviewing&&<MemberNewsCoverage key={watchlist?'watchlist-coverage':'daily-action-coverage'} locale={locale}/>}
 </div>;
}
