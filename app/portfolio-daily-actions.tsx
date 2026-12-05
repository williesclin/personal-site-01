'use client';

import {useRef, useState} from 'react';
import {listingKey} from './portfolio-action-view.mjs';
import {portfolioKey, reviewPortfolio} from './portfolio.mjs';
import {PortfolioEvidencePanel, type ModelReview} from './portfolio-evidence-panel';
import {PortfolioDailyJournal} from './portfolio-daily-journal';
import {PortfolioMarketInputs} from './portfolio-market-inputs';
import {LockedPortfolioResearch, PortfolioFeedback, usePortfolio} from './portfolio-workspace';
import {MemberNewsCoverage} from './member-news-coverage';
import {MemberNewsFeed} from './member-news-feed';
import {MemberResearchEdition} from './member-research-edition';

export function PortfolioDailyActions({locale, member, go, watchlist = false, history = false}: {locale:string;member:boolean;go:(view:'portfolio'|'daily-action'|'watchlist')=>void;watchlist?:boolean;history?:boolean}) {
 const t=(en:string,zh:string)=>locale==='zh-hant'?zh:en;
 const {data,setData,error,loading,reload}=usePortfolio(member,false,true);
 const [refreshVersion,setRefreshVersion]=useState(0);
 const allowed=data&&['available','not-configured'].includes(data.ai.status);
 const [reviews,setReviews]=useState<Record<string,ModelReview>>({});
 const heading=useRef<HTMLHeadingElement>(null);
 const [seed]=useState(()=>new URLSearchParams(typeof window==='undefined'?'':location.search));
 const symbol=seed.get('actionSymbol')??'';
 const market=seed.get('actionMarket')??'';
 const listing=/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol)&&['US','TW'].includes(market);
 const requestedView=seed.get('portfolioView');
 const startGroup=listing?'held':requestedView==='market'?'sector'
  :requestedView==='held'||requestedView==='sell'||requestedView==='watch'?requestedView
   :watchlist?'watch':'changes';

 return <div className="portfolio-daily">
  <div className="page-heading portfolio-daily-heading"><h1>{history?t('History','歷史紀錄'):watchlist?t('My watchlist','個人觀察'):t('Daily action','每日行動')}</h1>
   {allowed&&<div className="actions">
    <button className="btn" disabled={loading} onClick={()=>{reload();setRefreshVersion(version=>version+1);}}>
     {loading?t('Reloading…','讀取中…'):t('Reload saved data','重新讀取')}
    </button>
    {history
     ? <button className="btn" onClick={()=>go('daily-action')}>{t('Back to daily action','返回每日行動')} →</button>
     : <button className="btn" onClick={()=>go('portfolio')}>{t('Manage holdings','持倉管理')} →</button>}
   </div>}
  </div>
  {member&&!allowed&&!history&&<MemberNewsFeed locale={locale} scope={startGroup==='watch'?'watch':startGroup==='held'||startGroup==='sell'?'held':undefined} market={listing?market:''} q={listing?symbol:''}/>}
  {!member?<LockedPortfolioResearch locale={locale} daily/>:!data?<PortfolioFeedback locale={locale} error={error} reload={reload}/>
   :!allowed?<LockedPortfolioResearch locale={locale} daily/>:<>
    {error&&<p className="portfolio-message error" role="alert">{t('Holdings refresh failed. Showing the last loaded holdings.','持倉更新失敗，目前顯示上次載入的持倉。')}</p>}
    {!watchlist&&(!listing||history)&&<MemberResearchEdition locale={locale} today={data.today}
     mode={history?'history':'daily'} refreshVersion={refreshVersion}/>}
    <PortfolioDailyJournal key={history?'history':watchlist?'watchlist':'daily-action'} locale={locale} data={data} refreshVersion={refreshVersion} startGroup={startGroup} startTimeline={history||requestedView==='timeline'} startMarket={listing?market:''} startSymbol={listing?symbol:''}
     webReviews={reviews} renderNews={selection=><MemberNewsFeed locale={locale} {...selection}/>} renderResearch={(item,reference)=>{
      const row=reviewPortfolio(data.positions,data.today).find(candidate=>listingKey(candidate.position)===listingKey(item));
      const key=listingKey(item);
      const position=row?.position??{...item,account:'Watchlist'};
      const researchRow={...row,position,state:reference?.state??'missing-price',
       price:reference?.reference_price??null,date:reference?.price_date??null,priceSource:reference?.price_source??null,
       stale:reference?.state==='stale-price',cost:row?.cost??null,value:row?.value??null,change:row?.change??null};
      return <PortfolioEvidencePanel key={key} locale={locale} rows={[researchRow]} evidence={data.evidence} officialNews={data.officialNews}
       ai={data.ai} selection={portfolioKey(position)} onSelect={()=>{}} headingRef={heading} single result={reviews[key]}
       onReview={review=>setReviews(current=>({...current,[key]:review}))}
       onConnectionChange={ai=>setData(current=>current?{...current,ai}:current)}/>;
     }}/>
    {!watchlist&&!history&&<PortfolioMarketInputs locale={locale} data={data} onSaved={setData}/>}
   </>}
  {member&&!history&&<MemberNewsCoverage key={watchlist?'watchlist-coverage':'daily-action-coverage'} locale={locale}/>}
 </div>;
}
