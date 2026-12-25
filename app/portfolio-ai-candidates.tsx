import {useState} from 'react';
import type {marketWatchGroups,sp500WatchCandidates} from './market-watch-candidates.mjs';
import type {unheldAiCandidates} from './ai-research-candidates.mjs';
import {memberPublicLink} from './workspace-locale.mjs';
import {listingKey,resolvedDailyClose} from './portfolio-action-view.mjs';
import type {aiCandidateObservation} from './portfolio-price-plan.mjs';
import {PortfolioChartDisclosure} from './portfolio-chart-disclosure';
import {PortfolioValuationDetail, PortfolioValuationSummary, type DailyValuation} from './portfolio-valuation';

type Candidate = ReturnType<typeof unheldAiCandidates>[number] | typeof sp500WatchCandidates[number];
type Observation = ReturnType<typeof aiCandidateObservation>;
const usd = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:4});

export function PortfolioMarketCandidates({locale,group,collection,items,observations,watch,held,open,onOpen,onWatch,pending,watchAvailable,archiveDay,valuations,valuationDay,valuationSession,searching=false}: {
 locale:string;group:keyof typeof marketWatchGroups;collection:typeof marketWatchGroups[keyof typeof marketWatchGroups];items:Candidate[];observations:ReadonlyMap<string,Observation>;watch:string[];held:ReadonlySet<string>;open:string;onOpen:(key:string)=>void;
 onWatch:(symbol:string)=>void;pending:boolean;watchAvailable:boolean;archiveDay:string;valuations:ReadonlyMap<string,DailyValuation>;valuationDay:string;valuationSession?:string|null;searching?:boolean;
}) {
 const t=(en:string,zh:string)=>locale==='zh-hant'?zh:en;
 const text=(value:string[])=>value[locale==='zh-hant'?1:0];
 const watched=new Set(watch);
 const [theme,setTheme]=useState('');
 const shown=theme&&!searching ? items.filter(item=>item.category===theme) : items;
 const sections=collection.categories.map(category=>({id:category.id,title:t(category.en,category.zh),assets:shown.filter(item=>item.category===category.id)}));

 return <section className="portfolio-ai-candidates" aria-label={text(collection.title)}>
  {archiveDay&&<p className="portfolio-muted">{t('Current catalogue with prices saved through','現行清單，行情截至')} <time dateTime={archiveDay}>{archiveDay}</time></p>}
  <div className="portfolio-ai-toolbar">
   <p className="portfolio-muted">{text(collection.description)}
    {t(' Reviewed ',' 整理日期 ')}<time dateTime={collection.reviewedOn}>{collection.reviewedOn}</time>
    {'source' in collection&&collection.source&&<> · <a className="text-link" href={collection.source} target="_blank" rel="noreferrer">{t('SPY holdings','SPY 成分與權重')} ↗</a></>}
   </p>
   {!searching&&<select aria-label={group==='ai'?t('AI theme','AI 主題'):t('Research theme','研究主題')} value={theme} onChange={event=>setTheme(event.target.value)}>
    <option value="">{t('All themes','全部主題')}</option>
    {collection.categories.map(category=><option key={category.id} value={category.id}>{t(category.en,category.zh)}</option>)}
   </select>}
  </div>
  <p role="status" className="portfolio-muted">{t('Showing','顯示')} {shown.length} / {items.length} {t('after search and data filters','檔（搜尋與資料篩選後）')}</p>
  {!shown.length&&<p className="portfolio-empty">{t('No candidates match this view.','此篩選範圍沒有符合的研究標的。')}</p>}
  {sections.map(({id,title,assets})=>{
   if (!assets.length) return null;
   return <div key={id} className="portfolio-candidate-category">
    <h3>{title}</h3>
    <ul className="portfolio-journal-rows">
     {assets.map(item=>{
      const key=listingKey(item),isOpen=open===key,onWatchlist=watched.has(item.symbol);
      const observation=observations.get(key);
      const isHeld=held.has(key);
      const {reference:observed,entry,priorEntry,pause}=observation??{};
      const valuation=valuations.get(key);
      const modelQuote=resolvedDailyClose({market:item.market,symbol:item.symbol,valuation,day:valuationDay,session:valuationSession,allowPrior:true});
      const reference=modelQuote&&(!observed||modelQuote.session_date>observed.date)
       ? {date:modelQuote.session_date,value:modelQuote.value,verified:true,historical:false,chatGpt:false} : observed;
      const referenceOutdated=Boolean(reference&&valuationSession&&reference.date<valuationSession);
      const visibleZone=entry??priorEntry;
      const criteria=observation?.condition??text(item.check);
      return <li className="portfolio-candidate-item" key={key}>
       <div className="portfolio-listing-grid portfolio-candidate-top">
        <div className="portfolio-listing-identity">
         <strong>{'rank' in item&&<small className="portfolio-candidate-rank">{item.rank}</small>}{item.symbol}</strong>
         <small>{item.name}</small>
         {isHeld&&<small className="portfolio-candidate-watched">{t('Held','已持有')}</small>}
         {onWatchlist&&<small className="portfolio-candidate-watched">{t('On watchlist','已在觀察清單')}</small>}
        </div>
        <div className="portfolio-listing-status">
         <span className={`portfolio-action-pill ${pause?'evidence':'watch'}`}>{pause?t('Review risk first','先檢視風險'):isHeld?t('Monitor holding','追蹤持倉'):t('Watch for entry','觀察買進條件')}</span>
        </div>
        <div className={`portfolio-action-price${referenceOutdated?' previous':''}`}>
         <strong>{reference?`USD ${usd.format(reference.value)}`:t('Reference pending','參考價待補')}</strong>
         {reference&&<small><time dateTime={reference.date}>{reference.date}</time>{' · '}{referenceOutdated
          ?<span className="portfolio-period-tag previous">{t('Previous reference','上期參考價')}</span>:reference.verified
          ?t('Verified close','已驗證收盤'):reference.historical?t('Backfilled close','補錄歷史收盤')
           :reference.chatGpt?t('ChatGPT research reference','ChatGPT 查核參考價'):t('Saved research reference','已存研究參考價')}</small>}
        </div>
        <div className="portfolio-quick-thresholds">
         <PortfolioValuationSummary locale={locale} valuation={valuation} day={valuationDay} expectedSession={valuationSession}
          held={isHeld} buyPaused={pause} fallback={{price:observation?.displayRange,condition:criteria}}/>
        </div>
        <button className="btn portfolio-action-expand" type="button" aria-expanded={isOpen}
         aria-controls={`candidate-${group}-${item.symbol}`} aria-label={t(`Research for ${item.symbol}`,`查看 ${item.symbol} 的研究`)}
         onClick={()=>onOpen(isOpen?'':key)}>{isOpen?t('Close','收合'):t('Research','看研究')}</button>
        {!isOpen&&<p className="portfolio-watch-condition portfolio-scan-summary"><strong>{t('Highlight','重點')}</strong> {text(item.thesis)}</p>}
       </div>
       <div id={`candidate-${group}-${item.symbol}`} hidden={!isOpen}>
        {isOpen&&<div className="portfolio-action-details portfolio-candidate-detail">
         <PortfolioValuationDetail locale={locale} valuation={valuation} day={valuationDay} expectedSession={valuationSession} market="US" symbol={item.symbol}
          held={isHeld} buyPaused={pause} historical={Boolean(archiveDay)}/>
         <PortfolioChartDisclosure locale={locale} symbol={item.symbol} market="US" through={archiveDay||undefined}/>
         <dl>
          {reference&&referenceOutdated&&<div><dt>{t('Reference source','參考價來源')}</dt><dd>{reference.chatGpt
           ?t('ChatGPT research reference','ChatGPT 查核參考價'):reference.historical?t('Backfilled close','補錄歷史收盤'):t('Saved research reference','已存研究參考價')}</dd></div>}
          <div><dt>{t('Research context','研究重點')}</dt><dd>{text(item.thesis)}</dd></div>
          <div><dt>{t('What to watch next','接下來看')}</dt><dd>{criteria}</dd></div>
          {observation?.condition&&<div><dt>{t('What to track','追蹤重點')}</dt><dd>{text(item.check)}</dd></div>}
          <div><dt>{t('Risks to verify','風險與待核對事項')}</dt><dd>{text(item.risk)}</dd></div>
          {visibleZone&&<div><dt>{t('Five-session technical range','五日技術區間')}</dt>
           <dd>{`USD ${usd.format(visibleZone.low)}–${usd.format(visibleZone.high)}`} · <time dateTime={visibleZone.session}>{visibleZone.session}</time><br/>{t('Lower quarter of the range from five corroborated trading sessions.','五個可核對交易日高低價區間的下四分之一。')}</dd></div>}
          {!!observation?.storedSessions&&<div><dt>{t('Historical data coverage','歷史行情涵蓋')}</dt><dd>
           {t(`${observation.storedSessions} of the latest 10 trading sessions, split adjusted.`, `近 10 個交易日已補錄 ${observation.storedSessions} 日，價格已按拆股調整。`)}
          </dd></div>}
         </dl>
         <div className="actions">
          <a className="text-link" href={item.url} target="_blank" rel="noreferrer">{t('Research source','研究來源')}{'date' in item&&item.date&&` · ${item.date}`} ↗</a>
          {(reference?.historical||observation?.entryFromHistory)&&<a className="text-link" href="https://www.marketdata.app/docs/api/stocks/bulkcandles/"
           target="_blank" rel="noreferrer">{t('Historical price source','歷史行情來源')} ↗</a>}
          {observation?.checkedSources.map(({url,title}:{url:string;title:string})=>
           <a key={url} className="text-link" href={url} target="_blank" rel="noreferrer">{title} ↗</a>)}
          {!reference&&item.symbol!=='BRK.B'&&<a className="text-link" href={`https://www.nasdaq.com/market-activity/stocks/${encodeURIComponent(item.symbol.toLowerCase())}/historical`}
           target="_blank" rel="noreferrer">{t('Check historical prices on Nasdaq','到 Nasdaq 查歷史行情')} ↗</a>}
          {'profile' in item&&item.profile?<a className="text-link" {...memberPublicLink(locale,`/assets/${item.symbol}/`)}>{t('Financial profile','查看財報')} ↗</a>
           :item.filings!==item.url&&<a className="text-link" href={item.filings} target="_blank" rel="noreferrer">{t('SEC filings','查看 SEC 申報')} ↗</a>}
          {watchAvailable&&!onWatchlist&&<button className="btn" type="button" disabled={pending} onClick={()=>onWatch(item.symbol)}>
           {t('Add to my watchlist','加入我的觀察')}</button>}
         </div>
        </div>}
       </div>
      </li>;
     })}
    </ul>
   </div>;
  })}
 </section>;
}
