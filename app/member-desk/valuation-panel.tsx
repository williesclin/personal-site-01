import {ValuationReasons} from '../valuation-reasons';
import {useState} from 'react';
import {ArrowUpRight,ChartNoAxesColumn,ScanEye} from 'lucide-react';
import {computeResearch,gap,source} from './research.mjs';
import {changeSummary,money,rationale} from './action-guide.mjs';
import {priceGuide,thesis} from './valuation-guide.mjs';
import {localDate} from './model.mjs';
import './valuation-panel.css';

type Row=ReturnType<typeof computeResearch>[number]['holdings'][number];

export function Valuation({x,threshold}:{x:Row;threshold?:number}){
 const [stress,setStress]=useState(false);
 const m=x.model,p=priceGuide(x);
 const alt=stress&&p?.stress!=null&&!p.reducing;
 const t=thesis(x,alt);
 const changes=x.owned?changeSummary(x):[];
 const delta=changes.length>0&&<div className="ag-change"><b>{x.previous?'較 '+localDate(x.previous.day):'持倉變化'}</b>{changes.map(v=><span key={v}>{v}</span>)}</div>;
 const reasons=x.c&&m?.scenarios&&<ValuationReasons locale="zh-hant" symbol={x.symbol} price={x.close}
  currency={x.market==='TW'?'TWD':'USD'} session={x.session} day={x.day} model={m.scenarios}
  method={m.method} mode={threshold?'discount':'all'} threshold={threshold} inputs={m.inputs}
  basis={m.assumptions?.basis?.zh||m.summary?.zh} risk={m.invalidation?.zh||t.risk}/>;
 if(!p)return <>{delta}{reasons}<p className="rv-callout">{x.fund&&x.close&&m?.scenarios?.base?t.focus+'。請對照追蹤指數、淨值和原訂配置比例。':rationale(x)}</p></>;
 const {base,bear,bull}=m.scenarios;
 const cap=alt?p.stress:p.limit;
 const entry=money(x,cap)+' 以下';
 const hit=x.close<=cap;
 const status=hit?(t.warning?'已到價，先查風險':'已進入觀察區'):'尚未到價';
 const earnings=m.evidence?.baseEps;
 const valuation=alt?bear:base;
 const stage=p.stage==='deepBuy'?'第三階':p.stage==='add'?'第二階':'第一階';
 const standard=m.method==='equity-forward-eps';
 const baseProfit=alt?thesis(x).profit:t.profit;
 return <section className="vg" aria-label="價格與估值分析">
  {delta}
  <section className={'vg-price'+(p.reducing?' vg-reduce':alt?' vg-alt':'')} aria-label="觀察價">
   <div className="vg-tools"><b>{p.reducing?p.label:p.title+' · '+stage}</b>
    {!p.reducing&&p.stress!=null&&<div role="group" aria-label="比較估值情境">
     <button aria-pressed={!alt} onClick={()=>setStress(false)}>基準</button>
     <button aria-pressed={alt} onClick={()=>setStress(true)}>保守試算</button>
    </div>}
   </div>
   <div aria-live="polite" aria-atomic="true">
    <div className="vg-target"><strong>{p.reducing?p.trim:entry}</strong><span className={t.warning&&hit?'vg-flag':''}>{p.reducing?'已進入觀察區':status}</span></div>
    <div className="vg-basis">{alt?'保守':'基準'}估值 {money(x,valuation)}{p.reducing?' · 樂觀估值 '+money(x,bull):p.stress!=null?' · 預留 '+p.margin+'% 折價':''}
     {alt?' · 不改變原提醒':''}</div>
   </div>
   {x.owned&&!p.reached&&<div className="vg-trim">{p.reducing?'回落至 '+entry+'再看加碼':'減碼觀察價 '+p.trim}</div>}
  </section>
  {threshold!=null&&<p className="rv-caption">上方是個人觀察價。下方以清單設定的 {threshold}% 折價判定是否入選。</p>}
  {reasons}
  <div className="vg-body">
   <h3><ChartNoAxesColumn/>{t.title}</h3>
   {alt?<p><b>{t.underStress}</b></p>:t.support&&<p>{t.support}</p>}
   <p>{alt?'':t.basis}{t.comparison}</p>
   <h3 className="vg-risk"><ScanEye/>下次財報要看什麼</h3>
   <p>{t.risk}</p>
  </div>
  <div className="vg-source">
   <span>{m.financialPeriod?'財報截至 '+m.financialPeriod:m.filingDate?'財報來源日 '+m.filingDate:'會員估值快照'}</span>
   {source(m.proof)&&<a className="md-link" href={source(m.proof)} rel="noreferrer" target="_blank">相關 SEC 申報 <ArrowUpRight/></a>}
  </div>
  <details className="ag-more"><summary>估值假設與三種情境</summary>
   <div className="rv-cases">{[bear,base,bull].map((v,i)=><div key={i}><span>{['保守','基準','樂觀'][i]}</span><b>{money(x,v)}</b></div>)}</div>
   <p>收盤相較基準估值{gap(x.c.discount)}，相較保守估值{gap(x.c.downsideCase)}。</p>
   {baseProfit&&<p>基準情境採用的基期每股盈餘為 {money(x,earnings)}，預估一年後為 {money(x,baseProfit)}，採用 {Number(m.multiple.toFixed(3))} 倍本益比。</p>}
   {standard&&baseProfit&&<p>模型將近期營收年增率與 5% 取平均，作為每股盈餘成長假設，最低 −4%、最高 18%。本益比從 15 倍起算，成長率每增加 1 個百分點就增加 0.3 倍。自由現金流用來檢查獲利品質，未計入估值公式。</p>}
   <p className="rv-caption">這些價格來自 QuantPath 的情境假設。若獲利或市場願意給的倍數下滑，實際價值可能低於保守情境。{!p.reducing&&p.stress!=null?'保守試算以保守估值保留相同折價，四捨五入至小數點後兩位。':''}</p>
  </details>
 </section>;
}
