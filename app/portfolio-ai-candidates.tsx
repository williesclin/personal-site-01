import {useState} from 'react';
import {aiResearchCategories,aiWatchReviewedOn,unheldAiCandidates} from './ai-research-candidates.mjs';
import {instrumentHref} from './instrument-catalog.mjs';
import {listingKey} from './portfolio-action-view.mjs';
import type {aiCandidateObservation} from './portfolio-price-plan.mjs';

type Candidate = ReturnType<typeof unheldAiCandidates>[number];
type Observation = ReturnType<typeof aiCandidateObservation>;
const usd = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:4});

export function PortfolioAiCandidates({locale,items,observations,watch,open,onOpen,onWatch,pending,watchAvailable,preview=false,searching=false}: {
 locale:string;items:Candidate[];observations:ReadonlyMap<string,Observation>;watch:string[];open:string;onOpen:(key:string)=>void;
 onWatch:(symbol:string)=>void;pending:boolean;watchAvailable:boolean;preview?:boolean;searching?:boolean;
}) {
 const t=(en:string,zh:string)=>locale==='zh-hant'?zh:en;
 const text=(value:string[])=>value[locale==='zh-hant'?1:0];
 const watched=new Set(watch);
 const [theme,setTheme]=useState('');
 const shown=theme&&!searching&&!preview ? items.filter(item=>item.category===theme) : items;
 const sections=preview ? [{id:'preview',title:'',assets:items.slice(0,3)}]
  : aiResearchCategories.map(category=>({id:category.id,title:t(category.en,category.zh),assets:shown.filter(item=>item.category===category.id)}));

 return <section className="portfolio-ai-candidates" aria-label={t('AI Watch','AI 觀察清單')}>
  {!preview&&<div className="portfolio-ai-toolbar">
   <p className="portfolio-muted">{t('Seven AI themes · Up to 50 unheld U.S. listings · Research priority rotates by theme.',
    '7 個 AI 主題 · 最多 50 檔未持有美股 · 依主題輪流排序。')}
    {t(' Reviewed ',' 整理日期 ')}<time dateTime={aiWatchReviewedOn}>{aiWatchReviewedOn}</time></p>
   {!searching&&<select aria-label={t('AI theme','AI 主題')} value={theme} onChange={event=>setTheme(event.target.value)}>
    <option value="">{t('All themes','全部主題')}</option>
    {aiResearchCategories.map(category=><option key={category.id} value={category.id}>{t(category.en,category.zh)}</option>)}
   </select>}
  </div>}
  {!shown.length&&<p className="portfolio-empty">{t('No unheld candidates match this view.','此篩選範圍沒有未持有的研究候選。')}</p>}
  {sections.map(({id,title,assets})=>{
   if (!assets.length) return null;
   return <div key={id} className={title?'portfolio-candidate-category':'portfolio-candidate-preview'}>
    {title&&<h3>{title}</h3>}
    <ul className="portfolio-journal-rows">
     {assets.map(item=>{
      const key=listingKey(item),isOpen=open===key,onWatchlist=watched.has(item.symbol);
      const observation=observations.get(key);
      const {reference,entry,pause}=observation??{};
      const criteria=observation?.condition??text(item.check);
      return <li className="portfolio-candidate-item" key={key}>
       <div className="portfolio-candidate-top">
        <div className="portfolio-candidate-identity">
         <strong><small className="portfolio-candidate-rank">{item.rank}</small>{item.symbol}</strong>
         <small>{item.name}</small>
         {onWatchlist&&<small className="portfolio-candidate-watched">{t('On watchlist','已在觀察清單')}</small>}
        </div>
        <p className="portfolio-watch-condition">
         <span className={`portfolio-action-pill ${pause?'evidence':'watch'}`}>{pause?t('Review risk first','先檢視風險'):t('Watch for entry','觀察買進條件')}</span>
         <span>{criteria}</span>
        </p>
        <div className="portfolio-action-price">
         <strong>{reference?`USD ${usd.format(reference.value)}`:t('Reference pending','參考價待補')}</strong>
         {reference&&<small><time dateTime={reference.date}>{reference.date}</time> · {reference.verified
          ?t('Verified close','已驗證收盤'):reference.historical?t('Backfilled close','補錄歷史收盤')
           :reference.chatGpt?t('ChatGPT research reference','ChatGPT 查核參考價'):t('Saved research reference','已存研究參考價')}</small>}
        </div>
        <div className="portfolio-observation-level">
         <strong>{t('Entry watch zone','買進觀察區')}</strong>
         {entry?<><span>{`USD ${usd.format(entry.low)}–${usd.format(entry.high)}`}</span>
          <small>{observation?.entryFromHistory?t('Five backfilled sessions','五日補錄行情')
           :observation?.entryFromChatGpt?t('ChatGPT · Five sessions','ChatGPT · 五日查核'):t('Five-session research','五日研究')}
           {' · '}<time dateTime={entry.session}>{entry.session}</time></small></>
          :<small>{pause?t('Reassess after risk review','風險確認後再評估'):t('Price pending verification','價位待確認')}
           {!pause&&observation?.observations?` · ${observation.observations}/5`:''}</small>}
        </div>
        <button className="btn portfolio-action-expand" type="button" aria-expanded={isOpen}
         aria-controls={`candidate-${item.symbol}`} aria-label={t(`Research for ${item.symbol}`,`查看 ${item.symbol} 的研究`)}
         onClick={()=>onOpen(isOpen?'':key)}>{isOpen?t('Close','收合'):t('Research','看研究')}</button>
       </div>
       <div id={`candidate-${item.symbol}`} hidden={!isOpen}>
        {isOpen&&<div className="portfolio-action-details portfolio-candidate-detail">
         <dl>
          <div><dt>{t('Why it is here','研究理由')}</dt><dd>{text(item.thesis)}</dd></div>
          {observation?.condition&&<div><dt>{t('What to track','追蹤重點')}</dt><dd>{text(item.check)}</dd></div>}
          <div><dt>{t('Risks to verify','風險與待核對事項')}</dt><dd>{text(item.risk)}</dd></div>
          {entry&&<div><dt>{t('Basis for the price zone','價位依據')}</dt>
           <dd>{t('The lower quarter of the high–low range from five corroborated trading sessions.','取五個可核對交易日的最高價與最低價，並以區間下四分之一作為觀察區。')}</dd></div>}
          {!!observation?.storedSessions&&<div><dt>{t('Historical data coverage','歷史行情涵蓋')}</dt><dd>
           {t(`${observation.storedSessions} of the latest 10 trading sessions, split adjusted.`, `近 10 個交易日已補錄 ${observation.storedSessions} 日，價格已按拆股調整。`)}
          </dd></div>}
         </dl>
         <div className="actions">
          <a className="text-link" href={item.url} target="_blank" rel="noreferrer">{t('Research source','研究來源')}{item.date&&` · ${item.date}`} ↗</a>
          {(reference?.historical||observation?.entryFromHistory)&&<a className="text-link" href="https://www.marketdata.app/docs/api/stocks/bulkcandles/"
           target="_blank" rel="noreferrer">{t('Historical price source','歷史行情來源')} ↗</a>}
          {(reference?.chatGpt||observation?.entryFromChatGpt)&&observation?.checkedSources.map(({url,title}:{url:string;title:string})=>
           <a key={url} className="text-link" href={url} target="_blank" rel="noreferrer">{title} ↗</a>)}
          {!reference&&<a className="text-link" href={`https://www.nasdaq.com/market-activity/stocks/${encodeURIComponent(item.symbol.toLowerCase())}/historical`}
           target="_blank" rel="noreferrer">{t('Check historical prices on Nasdaq','到 Nasdaq 查歷史行情')} ↗</a>}
          {item.profile?<a className="text-link" href={instrumentHref(locale,item.symbol)}>{t('Financial profile','查看財報')} ↗</a>
           :<a className="text-link" href={item.filings} target="_blank" rel="noreferrer">{t('SEC filings','查看 SEC 申報')} ↗</a>}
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
