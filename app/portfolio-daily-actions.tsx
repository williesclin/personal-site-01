'use client';

import {useRef, useState} from 'react';
import {listingKey} from './portfolio-action-view.mjs';
import {portfolioKey, reviewPortfolio} from './portfolio.mjs';
import {PortfolioEvidencePanel, type ModelReview} from './portfolio-evidence-panel';
import {PortfolioDailyJournal} from './portfolio-daily-journal';
import {PortfolioMarketInputs} from './portfolio-market-inputs';
import {LockedPortfolioResearch, PortfolioFeedback, usePortfolio} from './portfolio-workspace';

export function PortfolioDailyActions({locale, member, go, watchlist = false}: {locale:string;member:boolean;go:(view:'portfolio'|'daily-action'|'watchlist')=>void;watchlist?:boolean}) {
 const t=(en:string,zh:string)=>locale==='zh-hant'?zh:en;
 const {data,setData,error,reload}=usePortfolio(member);
 const allowed=data&&['available','not-configured'].includes(data.ai.status);
 const [reviews,setReviews]=useState<Record<string,ModelReview>>({});
 const heading=useRef<HTMLHeadingElement>(null);
 const [seed]=useState(()=>new URLSearchParams(typeof window==='undefined'?'':location.search));
 const symbol=seed.get('actionSymbol')??'';
 const market=seed.get('actionMarket')??'';
 const listing=/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol)&&['US','TW'].includes(market);

 return <div className="portfolio-daily">
  <div className="page-heading"><div><h1>{watchlist?t('My watchlist','我的觀察清單'):t('Daily action','每日行動')}</h1>{allowed&&<p><time dateTime={data.today}>{data.today}</time> · {t('Taipei time','台北時間')}</p>}</div>
   {allowed&&<div className="actions">
    <button className="btn" onClick={reload}>{t('Refresh','重新整理')}</button>
    <button className="btn" onClick={()=>go(watchlist?'daily-action':'portfolio')}>{watchlist?t('Daily action','每日行動'):t('Manage holdings','管理持倉')} →</button>
   </div>}
  </div>
  {!member?<LockedPortfolioResearch locale={locale} daily/>:error||!data?<PortfolioFeedback locale={locale} error={error} reload={reload}/>
   :!allowed?<LockedPortfolioResearch locale={locale} daily/>:<>
    <PortfolioDailyJournal locale={locale} data={data} startGroup={watchlist?'watch':'held'} startMarket={listing?market:''} startSymbol={listing?symbol:''}
     webReviews={reviews} renderResearch={(item,status)=>{
      const row=reviewPortfolio(data.positions,data.today).find(candidate=>listingKey(candidate.position)===listingKey(item));
      const key=listingKey(item);
      const position=row?.position??{...item,account:'Watchlist'};
      const researchRow=row??{position,state:status};
      return <PortfolioEvidencePanel key={key} locale={locale} rows={[researchRow]} evidence={data.evidence} officialNews={data.officialNews}
       ai={data.ai} selection={portfolioKey(position)} onSelect={()=>{}} headingRef={heading} single result={reviews[key]}
       onReview={review=>setReviews(current=>({...current,[key]:review}))}
       onConnectionChange={ai=>setData(current=>current?{...current,ai}:current)}/>;
     }}/>
    {!watchlist&&<PortfolioMarketInputs locale={locale} data={data} onSaved={setData}/>}
   </>}
 </div>;
}
