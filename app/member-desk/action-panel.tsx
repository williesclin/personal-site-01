import {useState} from 'react';
import {ArrowRight,ChevronRight,CalendarDays,RefreshCw} from 'lucide-react';
import {computeResearch,actions} from './research.mjs';
import {units,weight} from './inventory.mjs';
import {localDate} from './model.mjs';
import {priceGuide,thesis} from './valuation-guide.mjs';
import {trial,changeSummary,stageNames,money,dayRuns,commonRecovery} from './action-guide.mjs';
import './action-guide.css';

type Report=ReturnType<typeof computeResearch>[number];
type Row=Report['holdings'][number];
const movement=(x:Row)=>x.action==='add'?1:x.action==='reduce'?-1:0;
const date=(d:string)=>d?localDate(d):'—';

export function Briefing({r,top,last,select,open,link}:{r:Report;top:Report;last?:Report;select:(d:string)=>void;open:(x:Row)=>void;link:string}){
 const reviewing=r.day!==top.day;
 const count=r.updates.length+r.removed.length;
 const same=r.hasPriorInventory&&!count;
 const ongoing=r.holdings.filter(x=>movement(x));
 const rows=(count?r.updates:ongoing).slice(0,3);
 const shared=commonRecovery(rows);
 const add=r.groups.add.length,reduce=r.groups.reduce.length;
 const headline=!r.knownInventory?'這天缺少庫存紀錄':!r.hasPriorInventory?'持倉價格總覽':
  r.changed.length?r.changed.length+' 檔持倉的行動有變':count?count+' 檔持倉資料有變':
  add?add+' 檔持倉在加碼觀察區':reduce?reduce+' 檔持倉達到減碼觀察價':'目前沒有持倉觸及觀察價';
 const intro=shared?shared.rows.map(x=>x.symbol).join('、')+' '+shared.cause:
  same?'與 '+date(r.previousDay)+' 相同'+(add&&reduce?'，另有 '+reduce+' 檔達減碼觀察價':''):
  r.hasPriorInventory?'依行動、股數與價格變化排序':'缺少前日庫存，無法比較';
 return <section className="ag-board md-panel" aria-label="優先查看持倉變化">
  <div className="ag-top">
   <div>
    <span className="ag-date"><CalendarDays/>{date(r.day)} 持倉摘要　·　美股{r.sameSession?'沿用 ':''}{date(r.marketSessions.US)} 收盤{reviewing?' · 歷史回顧':''}</span>
    <h2>{headline}</h2>
    <p>{intro}</p>
   </div>
   {reviewing?<button onClick={()=>select('')}>回到 {date(top.day)} <ArrowRight/></button>:
    !!last&&same?<button onClick={()=>select(last.day)}>上次變化 · {date(last.day)} <ArrowRight/></button>:<a href={link}>查看持倉 <ArrowRight/></a>}
  </div>
  {r.removed.length>0&&<div className="ag-removed">已無持倉　{r.removed.map(x=>x.symbol).join('、')}</div>}
  {!!rows.length&&<>
   <div className="ag-columns ag-head"><span>持倉／收盤</span><span>基準觀察價</span><span>{count?'變化與依據':'判斷依據'}</span><span>持倉占比</span></div>
   {rows.map(x=>{
    const price=priceGuide(x),reason=thesis(x);
    const changes=changeSummary(x);
    const change=changes[shared?.rows.includes(x)?1:0];
    return <button key={x.id} className="ag-columns ag-row" onClick={()=>open(x)} aria-label={'查看 '+x.symbol+' 的觀察價與判斷依據'}>
     <span className="ag-symbol"><b>{x.symbol}</b><small>{money(x,x.close)}</small></span>
     <span className="ag-what"><span className={'rv-tag '+x.action}>{actions[x.action]}</span><b>{price?.summary??reason.focus}</b></span>
     <span className={'ag-reason'+(reason.warning?' ag-warning':'')}><b>{change||(!reason.warning&&price?.alternative)||reason.brief}</b>
      {change?<small>{reason.brief}</small>:price&&<small>{reason.lens||'基準估值 '+money(x,x.c.base)}</small>}</span>
     <span className="ag-weight"><b>{weight(x.weight)}</b><small>{units(x.quantity)} 股</small></span>
     <ChevronRight/>
    </button>
   })}
  </>}
  <div className="ag-footer"><span>{count?'優先顯示有變化的持倉':rows.length?'觀察價供研究，點選個股查看理由。':'查看持倉的觀察價與資料狀態。'}</span><a className="md-link" href={link}>{count?'查看所有變化':'全部持倉行動'} <ArrowRight/></a></div>
 </section>;
}

export function OneShare({x}:{x:Row}){
 const [custom,setCustom]=useState('');
 const price=custom===''?x.close:/^\d{1,8}(?:\.\d{1,2})?$/.test(custom)&&Number(custom)>0?Number(custom):null;
 if(!x.close||!(x.quantity>0))return null;
 return <details className="ag-more ag-detail"><summary>試算持倉占比</summary>
  <div className="ag-prompt">
   <label>每股試算價 <input aria-label="每股試算價" inputMode="decimal" value={custom} placeholder={x.close.toFixed(2)} onChange={e=>setCustom(e.target.value)}/></label>
   {custom!==''&&<button aria-label="還原收盤價" onClick={()=>setCustom('')}><RefreshCw/></button>}
  </div>
  {price?<div className="rv-past">{[1,-1].map(delta=>{
   const s=trial(x,delta,price);
   return <div key={delta}><span>{delta===1?'多 1 股':'少 1 股'}</span>{s?<><em>{units(s.shares)} 股</em><b>{weight(s.before)} → {weight(s.after)}</b></>:<em>不足 1 股</em>}</div>
  })}</div>:<p role="alert">請輸入大於零的價格，最多兩位小數。</p>}
  <p className="ag-fine">試算以實際 {units(x.quantity)} 股為起點，僅限此頁，不更改帳冊。其他股價固定，不含現金與稅費。</p>
 </details>;
}
export function PriceBands({x}:{x:Row}){
 const {firstBuy,add,deepBuy,trim}=x.model.levels;
 const levels=[['deepBuy',money(x,deepBuy)+' 或以下'],['add','高於 '+money(x,deepBuy)+' 至 '+money(x,add)],['firstBuy','高於 '+money(x,add)+' 至 '+money(x,firstBuy)],['hold','高於 '+money(x,firstBuy)+' 且低於 '+money(x,trim)],['reduce',money(x,trim)+' 或以上']];
 return <details className="ag-more">
  <summary>查看各階段觀察價</summary>
  <div className="rv-past">{levels.map(([key,label])=>{
   const active=(x.gate?.stage||x.gate?.action)===key;
   return <div key={key} className={active?'rv-hit':''}>
    <span>{key==='hold'?'先觀察':key==='reduce'?'評估減碼':'加碼'+stageNames[key]}</span>
    <b>{label}</b>
   </div>
  })}</div>
  <p className="rv-caption">同時符合多條觀察價時，顯示已達到的最低一條。</p>
 </details>;
}
export function PositionHistory({x}:{x:Row}){
 return <details className="ag-more"><summary>近七日庫存與行動</summary>
  <div className="rv-past">{dayRuns(x.history).map(h=><div key={h.day}>
   <span>{h.start===h.day?date(h.day):date(h.start)+'–'+date(h.day)}</span>
   <em>{money(x,h.close)}</em>
   <b>{h.action?units(h.quantity)+' 股 · '+actions[h.action]+(stageNames[h.stage]||''):h.known?'未持有':'缺庫存'}</b>
  </div>)}</div>
 </details>
}
