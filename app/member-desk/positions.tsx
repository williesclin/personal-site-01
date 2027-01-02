import {inputCoverage} from './input-coverage.mjs';
import {useState} from 'react';
import {Bookmark,BookmarkCheck,ArrowRight,PencilLine,ClipboardList,ChevronRight} from 'lucide-react';
import {actions,fmt,computeResearch} from './research.mjs';
import {units,weight,parseCosts,validCost} from './inventory.mjs';
import {priceGuide,thesis} from './valuation-guide.mjs';
import {changeSummary,commonRecovery,changeFacts} from './action-guide.mjs';
import {localDate} from './model.mjs';
import './positions.css';

type Report=ReturnType<typeof computeResearch>[number];
type Row=Report['holdings'][number];
export type Price={id:string;quantity:number;unitCost:number|null;day:string};
export type Ledger=Record<string,Price[]>;
export function readLedger(key:string):Ledger{
 try{
  const values:Ledger=JSON.parse(localStorage.getItem(key+'-basis')||'{}');
  return Object.fromEntries(Object.entries(values).filter(([id,list])=>/^(US|TW):[A-Z0-9.-]{1,12}$/.test(id)&&Array.isArray(list)&&list.every(v=>v&&typeof v.day==='string'&&Number.isFinite(v.quantity)&&(v.unitCost===null||Number.isFinite(v.unitCost)))));
 }catch{return {}}
}
const cash=(x:Row,n:number|null)=>n==null?'—':(x.market==='US'?'$':'NT$')+fmt(n);
const cost=(x:Row)=>x.unitCost==null?'待補':(x.market==='US'?'$':'NT$')+units(x.unitCost);
const sign=(n:number)=>n>0?'+':'';
export function Overview({r,latest,previousChange,edit,reset,showChanges}:{r:Report;latest:boolean;reset:()=>void;previousChange?:Report;edit:()=>void;showChanges:(date:string)=>void}){
 const missingComparison=inputCoverage(r).unverified>0;
 const known=r.holdings.filter(x=>x.unitCost!=null).length;
 const incomplete=r.totals.some(b=>b.value===null);
 const quantityChanges=r.holdings.filter(x=>x.diff.shares).length;
 const same=r.hasPriorInventory&&!r.changed.length&&!r.removed.length;
 return <section className="iv-overview md-panel">
  <div className="iv-value"><span>{localDate(r.day)} 持倉市值</span>
   {r.totals.map(b=><strong key={b.code}><small>{b.code}</small> {fmt(b.value)}</strong>)}
   <em>{!r.knownInventory?'尚無庫存快照':incomplete?'收盤價不全，暫不計占比':r.holdings.length+' 檔 · 按同幣別市值計算占比'}</em>
   {r.totals.filter(b=>b.priced<b.count).map(b=><em key={b.code}>{b.code} · {b.count-b.priced} 檔缺股數或報價，該幣別市值與占比待補</em>)}
   {known<r.holdings.length&&<em>{r.holdings.length-known} 檔缺成本，無法計算其損益</em>}
  </div>
  <div className="iv-change"><span>{r.previousDay?'與 '+localDate(r.previousDay)+' 相比':'前日比較'}</span>
   <strong>{!r.hasPriorInventory?'無可比庫存':missingComparison?'部分行動尚無法比較':same?r.updates.length?'行動未變':'沒有新變化':r.changed.length?r.changed.length+' 檔行動有變':r.removed.length+' 檔移出'}</strong>
   {missingComparison&&r.hasPriorInventory&&!r.updates.length?<em>缺件期間無法確認行動變化</em>:same&&!r.updates.length&&previousChange?<button className="md-link" onClick={()=>showChanges(previousChange.day)}>看 {localDate(previousChange.day)} 的 {previousChange.updates.length+previousChange.removed.length} 檔變化 <ArrowRight/></button>:
    r.hasPriorInventory&&r.updates.length>0?<button className="md-link" onClick={()=>showChanges(r.day)}>只看有變化的標的 <ArrowRight/></button>:
    <em>{!r.hasPriorInventory?'缺少前一天的紀錄':r.updates.length?r.updates.length+' 檔資料有變化':'股數及提醒均相同'}</em>}
  </div>
  <div className="iv-fill"><span>每股均價</span><strong>{known} <small>/ {r.holdings.length} 檔已填</small></strong>
   {latest?<button className="md-link" onClick={edit}><ClipboardList/>本機 · 批次貼上成本</button>:<button className="md-link" onClick={reset}>回最新研究日 <ArrowRight/></button>}
  </div>
  {(!!r.removed.length||quantityChanges>0||known===r.holdings.length&&!!known)&&<div className="iv-extra">
    {quantityChanges>0&&<span>{quantityChanges} 檔股數異動</span>}
    {!!r.removed.length&&<span>本日已無持倉　{r.removed.map(x=>x.symbol).join('、')}</span>}
    {r.totals.filter(b=>b.pnl!=null).map(b=><span key={b.code}>{b.code} 總成本 {fmt(b.basis)}　未實現損益 {sign(b.pnl)+fmt(b.pnl)}</span>)}
  </div>}
 </section>;
}

export function PositionRows({rows,follow,latest,toggle,detail,edit}:{rows:Row[];follow:string[];latest:boolean;toggle:(id:string)=>void;detail:(id:string)=>void;edit:(id:string)=>void}){
 if(!rows.length)return null;
 const common=commonRecovery(rows);
 return <>
  {common&&<div className="rv-legend">{common.rows.map(x=>x.symbol).join('、')} {common.cause}。各檔的新提醒列在下方。</div>}
  <div className="iv-grid iv-head"><span>標的／收盤</span><span>股數／占比</span><span>均價／損益率</span><span>{latest?'今日行動':'當日行動'}／觀察價</span><span>判斷依據</span><span>稍後讀</span></div>
  {rows.map(x=>{
   const marked=follow.includes(x.id);
   const price=priceGuide(x),reason=thesis(x);
   const changes=common?.rows.includes(x)?changeFacts(x):changeSummary(x);
   return <div className={'iv-grid iv-stock'+(x.diff.changed?' iv-moved':'')} key={x.id}>
    <button className="iv-open" aria-label={'檢視 '+x.symbol+' 依據'} onClick={()=>detail(x.id)}>
     <span className="iv-name"><b>{x.symbol}</b><em>{cash(x,x.close)}</em></span>
     <span className="iv-stake"><b>{units(x.quantity)} 股</b><em><i aria-hidden="true"><i style={{width:(x.weight||0)+'%'}}/></i>{weight(x.weight)}</em></span>
     <span className="iv-action"><span className={'rv-tag '+x.action}>{actions[x.action]}</span><em>{price?.summary??reason.focus}</em></span>
     <span className={'iv-diff'+(reason.warning?' iv-warning':'')}><b>{reason.brief}</b>{price&&<em>基準估值 {cash(x,x.c.base)}</em>}</span>
     {!!changes.length&&<span className="iv-change-line">較前日　{changes.join(' · ')}</span>}
    </button>
    <button className="iv-price" aria-label={'設定 '+x.symbol+' 每股均價'} onClick={()=>edit(x.id)} disabled={!latest}>
     <span>{x.unitCost!=null&&<small className="iv-cost-hint">均價</small>}{x.staleCost&&x.unitCost==null?'重核均價':x.unitCost==null&&latest?'填均價':cost(x)}{latest&&<PencilLine/>}</span>
     <em>{x.pnlPct==null?'損益率 —':<><small className="iv-cost-hint">損益率 </small>{sign(x.pnlPct)+x.pnlPct.toFixed(2)+'%'}</>}</em>
    </button>
    <button className="md-icon iv-bookmark" title="稍後讀 · 僅限本機" aria-pressed={marked} aria-label={(marked?'移出本機稍後讀 ':'加入本機稍後讀 ')+x.symbol} onClick={()=>toggle(x.id)}>{marked?<BookmarkCheck/>:<Bookmark/>}</button>
   </div>
  })}
 </>;
}
export function PositionDetail({x,edit}:{x:Row;edit?:()=>void}){
 return <div className="iv-detail">
  <p className="md-sub">帳冊股數 × 當期核對收盤計算市值。{x.localCost?'本機均價優先用於損益，帳冊不變。':x.unitCost==null?'缺少均價，損益待補。':'損益採用帳冊成本。'}{!x.close?'缺報價，暫停同幣別市值與占比計算。':!x.c&&!x.fund?'缺估值，只暫停價格提醒。':''}</p>
  <div className="iv-cells">{[
    ['股數',units(x.quantity)],['市值',cash(x,x.value)],['持倉占比',weight(x.weight)],
    ['均價'+(x.localCost?' · 本機':''),cost(x)],['持倉成本',cash(x,x.basis)],['未實現損益',cash(x,x.pnl)]].map(([label,n])=><div key={label}><em>{label}</em><b>{n}</b></div>)}</div>
  {edit&&<button className="md-link" onClick={edit}><PencilLine/>{x.unitCost==null?'填寫每股均價':'修改每股均價'}<ChevronRight/></button>}

 </div>;
}

export function EditCosts({r,x,save,cancel}:{r:Report;x?:Row;save:(updates:Price[])=>boolean;cancel:()=>void}){
 const [input,setInput]=useState(x?.unitCost!=null?String(Number(x.unitCost.toFixed(6))):'');
 const [error,setError]=useState('');
 const parsed=x?null:parseCosts(input,r.holdings);
 const commit=(updates:Price[])=>{
  if(!save(updates))setError('本機儲存失敗，請確認此瀏覽器可使用網站儲存空間。');
 };
 const apply=()=>{
  if(!x)return parsed&&!parsed.errors.length&&commit(parsed.updates);
  if(!validCost(input))return setError('請填入非負均價，最多六位小數。');
  commit([{id:x.id,quantity:x.quantity,day:x.day,unitCost:Number(input)}]);
 };
 return <div className="iv-editor">
  {x?<>{x.staleCost&&<p role="alert">股數曾變動，前次補填的均價已停用，請按券商資料核對。</p>}<p>{x.symbol}　{units(x.quantity)} 股　·　{localDate(x.session||r.day)} 收盤 {cash(x,x.close)}</p>
   <label>每股平均成本（{x.code}）<input autoFocus aria-label="每股平均成本" inputMode="decimal" value={input} onChange={e=>{setInput(e.target.value);setError('')}} placeholder="請依券商資料填寫"/></label>
   {validCost(input)&&<p className="rv-caption">持倉成本 {cash(x,x.quantity*Number(input))}{x.close&&'　未實現損益 '+cash(x,(x.close-Number(input))*x.quantity)}</p>}
  </>:<>
   <p>從試算表複製兩欄，每行一檔。第一欄為代號，第二欄為每股均價，使用該檔原幣。可用 Tab、空格或逗號分隔，金額請免千分位。</p>
   <textarea autoFocus maxLength={30000} rows={5} value={input} aria-label="批次貼上代號和每股均價" placeholder={'代號,每股均價\nAAA,12.34\nBBB,56.78'} onChange={e=>{setInput(e.target.value);setError('')}}/>
   {input.trim()&&!!parsed?.errors.length&&<p role="alert">{parsed.errors.slice(0,4).join(' ')} 請修正後再儲存，尚未套用任何一列。</p>}
   {input.trim()&&!parsed?.errors.length&&<div className="rv-past">{parsed?.updates.map(v=>{
    const row=r.holdings.find(h=>h.id===v.id)!;
    return <div key={v.id}><b>{row.symbol}</b><span>{cost(row)} → {row.code} {units(v.unitCost)}</span></div>
   })}</div>}
  </>}
  <p className="rv-caption">僅儲存在這個瀏覽器。本機均價自 {localDate(r.day)} 起優先採用，股數異動後需重新核對。未填的成本會保留空白。</p>
  {error&&<p role="alert">{error}</p>}
  {x?.localCost&&<button className="md-link" onClick={()=>commit([{id:x.id,quantity:x.quantity,day:x.day,unitCost:null}])}>清除本機均價，還原同步值</button>}
  <p className="md-sub">此處均價僅存本機，用於估算損益，不會更改帳號帳冊。</p><div className="md-actions"><button className="md-btn" onClick={cancel}>取消</button><button className="md-btn solid" disabled={!x&&!!parsed?.errors.length} onClick={apply}>{x?'儲存均價':'套用 '+(parsed?.updates.length||0)+' 檔'}</button></div>
 </div>;
}
