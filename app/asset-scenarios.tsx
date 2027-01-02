import {readDeadline} from './read-deadline';
import {useState,useEffect} from 'react';
import {scenarioSummary} from './asset-scenarios.mjs';
import {portfolioDate} from './portfolio.mjs';
import {validCut} from './value-screen.mjs';
import {publicResearchReports} from './research-edition-public.mjs';
import './asset-scenarios.css';

type Props={market:string;symbol:string;locale:string;full:boolean};
const copy:Record<string,[string,string]>={
 batch:['本期估值尚未核對完成。','Current valuations are pending verification.'],
 conflict:['收盤價來源不一致。','Closing prices disagree.'],
 duplicate:['同日資料重複，需先核對。','Duplicate records require review.'],
 absent:['本期尚未收錄此標的的估值。','This listing has no valuation in this batch.'],
 model:['估值資料不足。','Valuation inputs are incomplete.'],
 basis:['每股價格與股數待核對。','Per-share data still needs verification.'],
 session:['交易日期尚未核對完成。','Market session is unverified.'],
 stale:['收盤日與估值使用的交易日不符。','The closing date does not match the required session.'],
 price:['當期收盤價待補。','The current close is pending.'],
 failed:['暫時無法讀取，請稍後重試。','Unable to load. Please try again later.']
};
export function AssetScenarios({market,symbol,locale,full}:Props){
 const zh=locale==='zh-hant',t=(a:string,b:string)=>zh?a:b,lang=zh?'zh':'en';
 const [attempt,retry]=useState(0);
 const [opened,setOpened]=useState(false);
 const [info,setInfo]=useState<ReturnType<typeof scenarioSummary>|null>(null);
 const [cut,setCut]=useState(20);
 const latest=publicResearchReports(locale).find(r=>r.primary?.market===market&&r.primary.symbol===symbol);
 useEffect(()=>{
  const threshold=new URLSearchParams(location.search).get('screenThreshold');
  setCut(validCut(threshold)?Number(threshold):20);
  if(!opened||!full)return;
  const controller=new AbortController();
  const close=()=>{controller.abort();setInfo(null);setOpened(false)};
  const hide=()=>{if(document.hidden)close()};
  window.addEventListener('pagehide',close);
  document.addEventListener('visibilitychange',hide);
  const read=async(path:string)=>{
   const res=await fetch(path,{signal:readDeadline(controller.signal),cache:'no-store',credentials:'same-origin'});
   if(!res.ok)throw Error('unavailable');
   return res.json();
  };
  Promise.all([read('/api/portfolio-journal'),read('/api/portfolio-journal?sharedScreen=1')])
   .then(([journal,feed])=>{if(!controller.signal.aborted)setInfo(scenarioSummary(journal,feed,market,symbol,portfolioDate()))})
   .catch(()=>{if(!controller.signal.aborted)setInfo({state:'failed'})});
  return ()=>{controller.abort();window.removeEventListener('pagehide',close);document.removeEventListener('visibilitychange',hide)};
 },[market,symbol,opened,full,attempt]);
 if(!full&&!latest)return null;
 const levels=info?.levels||[],price=info?.price;
 const peak=Math.max(1,...levels,price||0);
 const fmt=(v:number)=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 const labels=zh?['保守','基準','樂觀','收盤價']:['Bear','Base','Bull','Close'];
 const names=info?.state==='ready'?'':(copy[info?.state||'']||copy.model)[zh?0:1];
 return <section className="qp-scenarios" aria-label={t('估值與研究','Valuation and research')} lang={zh?'zh-Hant':'en'}>
  {full&&<button type="button" aria-expanded={opened} onClick={()=>{setOpened(!opened);setInfo(null)}}>
   {symbol} · {t('三種估值情境','Three valuation scenarios')} {opened?'−':'＋'}</button>}
  {full&&opened&&<div role="status">
   {!info?<p>{t('核對本期估值與收盤價…','Checking valuations and closing prices…')}</p>:<>
    {names&&<p><strong>{names}</strong> {t('暫不判定低估或高估。','No discount or premium classification yet.')}</p>}
    {info.state==='failed'&&<button type="button" onClick={()=>{setInfo(null);retry(n=>n+1)}}>{t('重試估值','Retry valuation')}</button>}
    {levels.length>0&&<>
     <p>{info.currency} · {t('估值日','Valued on')} {info.day} · {price?t('收盤日','Close on'):t('對應交易日','Session')} {info.session}</p>
     <div className="qp-case-chart">{[...levels,...price?[price]:[]].map((value,i)=>{
      const gap=info.gaps?.[i];
      return <div key={labels[i]}><span>{labels[i]}</span>
       <svg height="12" width="100%" aria-hidden="true"><rect width={value/peak*100+'%'} height="12" rx="3" fill={i===3?'#99510e':i===1?'#046553':'#607f96'}/></svg>
       <b>{fmt(value)}</b>{gap!=null&&<small>{gap===0?t('持平','At value'):(gap>0?t('折價','Discount'):t('溢價','Premium'))+' '+fmt(Math.abs(gap))+'%'}{Math.abs(gap)>=cut?' ✓':''}</small>}</div>
     })}</div>
     {price&&<p>{t('✓ 代表與該情境的價差達','✓ marks a gap of at least')} {cut}%{zh?'。':'. '}{t('折溢價不代表預期報酬。','A valuation gap is not a return forecast.')}</p>}
     {info.basis?.[lang]&&<p><b>{t('估值依據','Assumptions')}</b>　{info.basis[lang]}</p>}
     <p><b>{t('失效風險','Risks')}</b>　{info.risk?.[lang]||t('獲利、股數或估值假設變動後須重新核對。','Reassess after changes to earnings, share count or assumptions.')}</p>
    </>}
    <a href="#instrument-news-period">{t('查看公告與研究','See news and research')} ↓</a>
   </>}
  </div>}
  {latest&&<a href={'/'+locale+'/reports/'+latest.id+'/'}>{t('相關報告','Related report')} · {latest.publishedOn}　{latest.translations[locale].title} →</a>}
 </section>;
}
