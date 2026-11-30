import {useState} from 'react';
import {aiResearchCategories,aiWatchReviewedOn,unheldAiCandidates} from './ai-research-candidates.mjs';
import {instrumentHref} from './instrument-catalog.mjs';
import {listingKey} from './portfolio-action-view.mjs';

type Candidate = ReturnType<typeof unheldAiCandidates>[number];

export function PortfolioAiCandidates({locale,items,watch,open,onOpen,onWatch,pending,watchAvailable,preview=false,searching=false}: {
 locale:string;items:Candidate[];watch:string[];open:string;onOpen:(key:string)=>void;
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
   <p className="portfolio-muted">{t('Up to 50 U.S.-listed names across seven AI themes. Research priority rotates by theme after excluding direct holdings.',
    '涵蓋 7 個 AI 主題，排除已直接持有的標的後，各主題輪流取出優先研究標的，最多 50 檔。')}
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
      return <li className="portfolio-candidate-item" key={key}>
       <div className="portfolio-candidate-top">
        <strong><small className="portfolio-candidate-rank">{item.rank}</small>{item.symbol}</strong><span>{item.name}</span>
        {onWatchlist&&<small className="portfolio-candidate-watched">{t('On watchlist','已在觀察清單')}</small>}
        <button className="btn portfolio-action-expand" type="button" aria-expanded={isOpen}
         aria-controls={`candidate-${item.symbol}`} aria-label={t(`Research for ${item.symbol}`,`查看 ${item.symbol} 的研究`)}
         onClick={()=>onOpen(isOpen?'':key)}>{isOpen?t('Close','收合'):t('Research','看研究')}</button>
       </div>
       <p className="portfolio-watch-condition"><strong>{t('Track','追蹤重點')}</strong> {text(item.check)}</p>
       <div id={`candidate-${item.symbol}`} hidden={!isOpen}>
        {isOpen&&<div className="portfolio-action-details portfolio-candidate-detail">
         <dl>
          <div><dt>{t('Why it is here','研究理由')}</dt><dd>{text(item.thesis)}</dd></div>
          <div><dt>{t('Risks to verify','風險與待核對事項')}</dt><dd>{text(item.risk)}</dd></div>
         </dl>
         <div className="actions">
          <a className="text-link" href={item.url} target="_blank" rel="noreferrer">{t('Research source','研究來源')}{item.date&&` · ${item.date}`} ↗</a>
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
