import {useState} from 'react';
import {ArrowRight,ChevronRight,CalendarDays,RefreshCw} from 'lucide-react';
import {computeResearch,actions} from './research.mjs';
import {units,weight} from './inventory.mjs';
import {localDate} from './model.mjs';
import {trial,crossed,priceWords,changeSummary,shortReason,rationale,reviewQuestion,stageNames,money,dayRuns,commonRecovery} from './action-guide.mjs';
import './action-guide.css';

type Report=ReturnType<typeof computeResearch>[number];
type Row=Report['holdings'][number];
const movement=(x:Row)=>x.action==='add'?1:x.action==='reduce'?-1:0;
const caption=(x:Row)=>x.action==='add'?'若多 1 股':x.action==='reduce'?'若少 1 股':'先不調整';
const date=(d:string)=>d?localDate(d):'—';

export function Briefing({r,top,last,select,open,link}:{r:Report;top:Report;last?:Report;select:(d:string)=>void;open:(x:Row)=>void;link:string}){
 const reviewing=r.day!==top.day;
 const count=r.updates.length+r.removed.length;
 const same=r.hasPriorInventory&&!count;
 const ongoing=r.holdings.filter(x=>movement(x));
 const rows=(count?r.updates:ongoing).slice(0,3);
 const shared=commonRecovery(rows);
 const headline=!r.knownInventory?'這天缺少庫存紀錄':!r.hasPriorInventory?'缺少前日庫存，暫時無法比較':same?
  r.holdings.length+' 檔持倉都沒有新變化':r.changed.length?r.changed.length+' 檔的行動有變化':count+' 檔持倉資料有變化';
 const intro=same?'以下是延續的提醒，不必每天重複操作。':shared?shared.rows.map(x=>x.symbol).join('、')+' '+shared.cause+'。':
  r.hasPriorInventory?'先列出行動改變的標的，再看股數和價格。':'先看當日的價格與持倉。';
 return <section className="ag-board md-panel" aria-label="優先查看持倉變化">
  <div className="ag-top">
   <div>
    <span className="ag-date"><CalendarDays/>{date(r.day)} {r.previousDay?' 與 '+date(r.previousDay)+' 比較':'持倉摘要'}{reviewing?' · 歷史回顧':''}</span>
    <h2>{headline}</h2>
    <p>{r.sameSession?'美股沿用 '+date(r.marketSessions.US)+' 收盤。':''}{intro}</p>
   </div>
   {reviewing?<button onClick={()=>select('')}>回到 {date(top.day)} <ArrowRight/></button>:
    !!last&&same?<button onClick={()=>select(last.day)}>上次變化 · {date(last.day)} <ArrowRight/></button>:<a href={link}>查看持倉 <ArrowRight/></a>}
  </div>
  {r.removed.length>0&&<div className="ag-removed">已無持倉　{r.removed.map(x=>x.symbol).join('、')}</div>}
  {!!rows.length&&<>
   <div className="ag-columns ag-head"><span>持倉／收盤</span><span>{count?'變化與原因':'延續的提醒'}</span><span>試算 1 股</span><span>持倉占比</span></div>
   {rows.map(x=>{
    const q=movement(x),sim=q?trial(x,q):null;
    const changes=changeSummary(x);
    const note=changes[shared?.rows.includes(x)?1:0]||shortReason(x);
    return <button key={x.id} className="ag-columns ag-row" onClick={()=>open(x)} aria-label={'查看 '+x.symbol+' 的原因與單股試算'}>
     <span className="ag-symbol"><b>{x.symbol}</b><small>{money(x,x.close)}</small></span>
     <span className="ag-what"><span className={'rv-tag '+x.action}>{actions[x.action]}</span><small>{note}</small></span>
     <span className="ag-single"><b>{q&&!sim?'不足 1 股':caption(x)}</b>
      <small>{sim?(q===1?'支出 ':'收回 ')+money(x,x.close):units(x.quantity)+' 股'}</small></span>
     <span className="ag-weight"><small>{weight(x.weight)}</small><b>{sim?'→ '+weight(sim.after):'維持原配置'}</b></span>
     <ChevronRight/>
    </button>
   })}
  </>}
  <div className="ag-footer"><span>提醒價只用來檢查持倉。點選個股，試算增減 1 股。</span><a className="md-link" href={link}>{count?'查看所有變化':'全部持倉行動'} <ArrowRight/></a></div>
 </section>;
}

function Scenario({x,delta,price,marked}:{x:Row;delta:number;price:number;marked:boolean}){
 const add=delta===1;
 const s=trial(x,delta,price);
 const amt=add?'支出':'收回';
 return <div className={'ag-option'+(marked?' ag-marked':'')}>
  <span>{add?'多 1 股':'少 1 股'}{s&&s.exits?' · 全數賣出':''}</span>
  {!s?<b>{!add&&x.quantity<1?'持有不足 1 股':'缺少有效股數或價格'}</b>:<>
   <strong>{amt} {money(x,s.amount)}</strong>
   <div><small>股數</small><b>{units(x.quantity)} → {units(s.shares)}</b></div>
   <div><small>占比</small><b>{weight(s.before)} → {weight(s.after)}</b></div>
  </>}
 </div>;
}
export function OneShare({x}:{x:Row}){
 const [custom,setCustom]=useState('');
 const price=custom===''?x.close:/^\d{1,8}(?:\.\d{1,2})?$/.test(custom)&&Number(custom)>0?Number(custom):null;
 const signal=crossed(x,price);
 const changed=changeSummary(x);
 const sameSignal=x.diff.state==='same'&&x.sameClose&&!changed.length;
 return <section className="ag-detail">
  <p className="ag-explanation">{rationale(x)}</p>
  {changed.length>0&&<div className="ag-change"><b>與 {date(x.previous?.day)} 比較</b>{changed.map(s=><span key={s}>{s}</span>)}</div>}
  {sameSignal&&<p className="ag-quiet">{date(x.day)} 和 {date(x.previous.day)} 都用 {date(x.session)} 收盤。{movement(x)?'這是同一次提醒，無須重複操作。':'沒有新的價格訊號。'}</p>}
  {x.close&&x.quantity>0&&<>
   <div className="ag-prompt"><h3>增減 1 股會怎樣？</h3>
    <label>每股試算價 <input aria-label="每股試算價" inputMode="decimal" value={custom} placeholder={x.close.toFixed(2)} onChange={e=>setCustom(e.target.value)}/></label>
    {custom!==''&&<button aria-label="還原收盤價" onClick={()=>setCustom('')}><RefreshCw/></button>}
   </div>
   {price?<><div className="ag-options">
    <Scenario x={x} delta={1} price={price} marked={signal?.action==='add'}/>
    <Scenario x={x} delta={-1} price={price} marked={signal?.action==='reduce'}/>
   </div>
   {custom!==''&&<p className="ag-custom" role="status">假設每股 {money(x,price)}，{signal?priceWords(x,price)+'，模型會顯示「'+actions[signal.action]+'」。':'僅試算股數金額，不產生估值提醒。'}</p>}
   <p className="ag-fine">以 {custom===''?date(x.session)+' 收盤價':'輸入價格'} 試算，其他持股價格固定。占比不含現金，金額未計稅費。試算不會下單。</p></>:<p role="alert">請輸入大於零的價格，最多兩位小數。</p>}
  </>}
  <div className="ag-next"><b>{movement(x)?'決定前先確認':'接下來看什麼'}</b><span>{reviewQuestion(x)}</span></div>
 </section>;
}
export function PriceBands({x}:{x:Row}){
 const {firstBuy,add,deepBuy,trim}=x.model.levels;
 const levels=[['deepBuy',money(x,deepBuy)+' 或以下'],['add','高於 '+money(x,deepBuy)+' 至 '+money(x,add)],['firstBuy','高於 '+money(x,add)+' 至 '+money(x,firstBuy)],['hold','高於 '+money(x,firstBuy)+' 且低於 '+money(x,trim)],['reduce',money(x,trim)+' 或以上']];
 return <details className="ag-more">
  <summary>哪些價格會改變提醒？</summary>
  <div className="rv-past">{levels.map(([key,label])=>{
   const active=(x.gate.stage||x.gate.action)===key;
   return <div key={key} className={active?'rv-hit':''}>
    <span>{key==='hold'?'先觀察':key==='reduce'?'評估減碼':'加碼'+stageNames[key]}</span>
    <b>{label}</b>
   </div>
  })}</div>
  <p className="rv-caption">加碼提醒線越低，股價和模型估值的差距越大。同時符合多條線時，只標出已達到的最低一條。每條線僅供檢查持倉。</p>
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
