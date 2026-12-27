const key=p=>p.market+':'+p.symbol;
const currency=market=>market==='TW'?'TWD':'USD';
export const units=n=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:6}):'—';
export const weight=n=>Number.isFinite(n)?(n>0&&n<0.005?'<0.01':n.toFixed(2))+'%':'—';
export function validCost(value){
 const s=String(value).trim();
 return /^\d+(?:\.\d{1,6})?$/.test(s)&&Number(s)<1e9;
}
export function parseCosts(raw,holdings){
 const seen=new Set(),updates=[],errors=[];
 if(raw.length>30000)return {updates,errors:['文字過長，請只貼代號和均價兩欄。']};
 const rows=raw.trim().split(/\r?\n/);
 for(let i=0;i<rows.length;i++){
  const row=rows[i].trim();
  if(!row)continue;
  const fields=row.split(/\s*[,，\t]\s*|\s+/).map(s=>s.replace(/^"([^"]*)"$/,'$1'));
  const symbol=fields[0].toUpperCase();
  if(i===0&&/^(股票)?(代號|代碼)$|^SYMBOL$|^TICKER$/.test(symbol))continue;
  const candidates=holdings.filter(x=>x.symbol===symbol||x.id===symbol);
  const line='第 '+(i+1)+' 列';
  if(fields.length!==2||!validCost(fields[1]))errors.push(line+'請提供代號及非負均價，最多六位小數。');
  else if(candidates.length!==1)errors.push(line+'無法對應目前庫存，請核對代號。');
  else if(seen.has(candidates[0].id))errors.push(line+'代號重複。');
  else{
   seen.add(candidates[0].id);
   const x=candidates[0];
   updates.push({id:x.id,day:x.day,quantity:x.quantity,unitCost:Number(fields[1])});
  }
 }
 if(!updates.length&&!errors.length)errors.push('請貼上代號和每股均價。');
 return {updates,errors};
}
export function savePrices(ledger,updates){
 const next={...ledger};
 for(const {id,day,quantity,unitCost} of updates){
  if(!/^(US|TW):[A-Z0-9.-]{1,12}$/.test(id)||!/^\d{4}-\d\d-\d\d$/.test(day)||!(quantity>0)||!(unitCost===null||validCost(unitCost)))throw Error('Invalid cost');
  const entries=(next[id]||[]).filter(v=>v.day!==day);
  next[id]=[...entries,{day,quantity,unitCost}].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,8);
 }
 return next;
}
export function positionBook(rows,positions,ledger,day,journal){
 const totals=new Map();
 const lots=new Map(positions.map(x=>[key(x),x]));
 for(const x of rows.values()){
  if(!x.owned)continue;
  const p=lots.get(x.id);
  const entry=ledger[x.id]?.find?.(v=>v.day<=day);
  const override=entry&&Number.isFinite(entry.unitCost)&&entry.unitCost>=0;
  const stale=override&&(p.quantity!==entry.quantity||Object.entries(journal||{}).some(([d,stocks])=>
    d>=entry.day&&d<day&&!stocks.some(s=>key(s)===x.id&&s.quantity===entry.quantity)));
  const local=override&&!stale;
  const unitCost=local?entry.unitCost:p.unitCost??null;
  const quantity=Number.isFinite(p.quantity)&&p.quantity>0?p.quantity:null;
  const value=x.close&&quantity?x.close*quantity:null;
  const basis=unitCost!=null&&quantity?unitCost*quantity:null;
  const pnl=basis!=null&&value!=null?value-basis:null;
  const code=currency(x.market);
  const bucket=totals.get(code)??{code,count:0,known:0,priced:0,value:0,pnl:0,basis:0};
  bucket.count++;
  if(value!=null){bucket.priced++;bucket.value+=value}
  if(basis!=null){bucket.known++;bucket.basis+=basis}
  if(pnl!=null)bucket.pnl+=pnl;
  totals.set(code,bucket);
  Object.assign(x,{quantity,unitCost,localCost:!!local,staleCost:!!stale,value,basis,pnl,code,weight:null,
   pnlPct:pnl!==null&&basis>0?100*pnl/basis:null});
 }
 for(const b of totals.values()){
  if(b.priced!==b.count)b.value=null;
  if(b.known!==b.count)b.basis=null;
  if(b.value==null||b.basis==null)b.pnl=null;
 }
 for(const x of rows.values()){
  const total=totals.get(x.code);
  if(total?.value>0&&x.value!=null){x.bookValue=total.value;x.weight=100*x.value/total.value}
 }
 return [...totals.values()];
}
export function comparePosition(x,y,hasPrior){
 if(!hasPrior)return {state:'unknown',changed:false,detail:'無前日庫存'};
 if(!y?.owned)return {state:'new',changed:true,detail:'前日未持有'};
 const actionChanged=x.action!==y.action;
 const stageChanged=!actionChanged&&x.action==='add'&&x.gate.stage!==y.gate.stage;
 const shares=x.quantity!=null&&y.quantity!=null?Number((x.quantity-y.quantity).toFixed(6)):null;
 const points=x.weight!=null&&y.weight!=null?x.weight-y.weight:null;
 const price=x.close&&y.close?(x.close/y.close-1)*100:null;
 const thresholdChanged=!actionChanged&&!stageChanged&&x.gate?.limit!==y.gate?.limit;
 const changed=actionChanged||stageChanged;
 const detail=shares?'股數 '+(shares>0?'+':'')+units(shares):thresholdChanged?'門檻調整':
   x.close&&x.close===y.close&&x.session===y.session?'沿用同一收盤':
   price!=null?'收盤 '+(price>0?'+':'')+price.toFixed(2)+'%':'缺可比收盤';
 return {state:changed?'changed':'same',changed,actionChanged,stageChanged,shares,points,price,thresholdChanged,detail};
}
