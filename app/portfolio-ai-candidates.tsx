import {aiResearchCategories,unheldAiCandidates} from './ai-research-candidates.mjs';
import {instrumentHref} from './instrument-catalog.mjs';
import {listingKey} from './portfolio-action-view.mjs';

type Candidate = ReturnType<typeof unheldAiCandidates>[number];

export function PortfolioAiCandidates({locale,items,watch,open,onOpen,onWatch,pending,watchAvailable}: {
 locale:string;items:Candidate[];watch:string[];open:string;onOpen:(key:string)=>void;
 onWatch:(symbol:string)=>void;pending:boolean;watchAvailable:boolean;
}) {
 const t=(en:string,zh:string)=>locale==='zh-hant'?zh:en;
 const text=(value:string[])=>value[locale==='zh-hant'?1:0];
 const watched=new Set(watch);

 return <section className="portfolio-ai-candidates" aria-label={t('AI research candidates','AI 研究候選')}>
  <p className="portfolio-muted">{t('AI-related stocks outside your direct holdings. Grouped by business role, with dated sources and questions to research.',
   '依業務類型整理未直接持有的 AI 相關股票。展開可看研究理由、風險與具日期的原始來源。')}</p>
  {!items.length&&<p className="portfolio-empty">{t('No unheld candidates match this view.','此篩選範圍沒有未持有的研究候選。')}</p>}
  {aiResearchCategories.map(category=>{
   const assets=items.filter(item=>item.category===category.id);
   if (!assets.length) return null;
   return <div key={category.id} className="portfolio-candidate-category">
    <h3>{t(category.en,category.zh)}</h3>
    <ul className="portfolio-journal-rows">
     {assets.map(item=>{
      const key=listingKey(item),isOpen=open===key,onWatchlist=watched.has(item.symbol);
      return <li className="portfolio-candidate-item" key={key}>
       <div className="portfolio-candidate-top">
        <strong>{item.symbol}</strong><span>{item.name}</span>
        {onWatchlist&&<small className="portfolio-candidate-watched">{t('On watchlist','已在觀察清單')}</small>}
        <button className="btn portfolio-action-expand" type="button" aria-expanded={isOpen}
         aria-controls={`candidate-${item.symbol}`} aria-label={t(`Research for ${item.symbol}`,`查看 ${item.symbol} 的研究`)}
         onClick={()=>onOpen(isOpen?'':key)}>{isOpen?t('Close','收合'):t('Research','看研究')}</button>
       </div>
       <div id={`candidate-${item.symbol}`} hidden={!isOpen}>
        <div className="portfolio-action-details portfolio-candidate-detail">
         <dl>
          <div><dt>{t('Why it is here','研究理由')}</dt><dd>{text(item.thesis)}</dd></div>
          <div><dt>{t('What to track','接下來追蹤')}</dt><dd>{text(item.check)}</dd></div>
          <div><dt>{t('Risks to verify','風險與待核對事項')}</dt><dd>{text(item.risk)}</dd></div>
         </dl>
         <div className="actions">
          <a className="text-link" href={item.url} target="_blank" rel="noreferrer">{t('Issuer or SEC source','公司或 SEC 原始資料')} · {item.date} ↗</a>
          <a className="text-link" href={instrumentHref(locale,item.symbol)}>{t('Financial profile','查看財報')} ↗</a>
          {watchAvailable&&!onWatchlist&&<button className="btn" type="button" disabled={pending} onClick={()=>onWatch(item.symbol)}>
           {t('Add to my watchlist','加入我的觀察')}</button>}
         </div>
        </div>
       </div>
      </li>;
     })}
    </ul>
   </div>;
  })}
 </section>;
}
