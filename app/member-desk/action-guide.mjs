import {units,weight} from './inventory.mjs';
import {valuationDecision} from '../portfolio-valuation-view.mjs';

export const actionNames={add:'評估加碼',reduce:'評估減碼',hold:'先觀察',pending:'等資料補齊',fund:'檢查配置'};
export const stageNames={firstBuy:'第一階',add:'第二階',deepBuy:'第三階'};
const number=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export const money=(x,n)=>Number.isFinite(n)?(x.market==='TW'?'NT$':'$')+number(n):'—';
const priceDiff=(a,b)=>Math.round((a-b)*100)/100;
const signed=n=>(n>0?'+':'')+n.toFixed(2);
export function trial(x,delta,price=x.close){
 if(![1,-1].includes(delta)||!Number.isFinite(price)||price<=0||!Number.isFinite(x.quantity)||x.quantity<=0||x.quantity+delta<0)return null;
 // Only the selected holding is repriced. Other securities stay at their saved closes.
 const rest=Number.isFinite(x.bookValue)&&Number.isFinite(x.value)?Math.max(0,x.bookValue-x.value):null;
 const shares=Number((x.quantity+delta).toFixed(6));
 const before=rest===null?null:100*x.quantity*price/(rest+x.quantity*price);
 const after=rest===null||rest+shares*price===0?null:100*shares*price/(rest+shares*price);
 return {shares,amount:price,before,after,points:after==null?null:after-before,exits:shares===0};
}
export function crossed(x,price=x.close){
 if(!x.c||!x.gate||!Number.isFinite(price)||price<=0)return null;
 if(price===x.close)return x.gate;
 const hypothetical={...x.model,quote:{...x.model.quote,price}};
 const gate=valuationDecision(hypothetical,x.day,x.session,{held:true});
 return gate.action==='pending'?null:gate;
}
export function priceWords(x,price=x.close){
 const gate=crossed(x,price);
 if(!gate)return x.fund?'看配置比例':x.why;
 if(gate.action==='hold')return '介於 '+money(x,x.model.levels.firstBuy)+' 和 '+money(x,x.model.levels.trim)+' 之間';
 const gap=priceDiff(price,gate.limit);
 return gap===0?'剛好達到 '+money(x,gate.limit):'比 '+money(x,gate.limit)+(gap<0?' 低 ':' 高 ')+money(x,Math.abs(gap));
}
export function shortReason(x){
 if(x.action==='add'||x.action==='reduce')return priceWords(x);
 if(x.action==='hold'){
  const {firstBuy,trim}=x.model.levels;
  const near=x.close-firstBuy<trim-x.close;
  return near?'再跌 '+money(x,priceDiff(x.close,firstBuy))+' 才看加碼':'再漲 '+money(x,priceDiff(trim,x.close))+' 才看減碼';
 }
 if(x.fund&&x.close&&x.model?.scenarios?.base){
  const diff=priceDiff(x.close,x.model.scenarios.base);
  return !diff?'等於近 20 日中位價':'比 20 日中位價'+(diff<0?'低 ':'高 ')+money(x,Math.abs(diff));
 }
 return x.why;
}
export function rationale(x){
 const price=money(x,x.close);
 if(!x.c){
  if(x.fund)return x.close&&x.model?.scenarios?.base?
   '收盤 '+price+'，'+shortReason(x)+'。這是基金過去的交易區間，無法判斷便宜或昂貴。先對照你希望的配置比例。':
   '基金缺少完整的價格區間，先確認最新淨值及追蹤指數。';
  return x.why+'。目前無法可靠估值，先等資料補齊，再判斷是否調整。';
 }
 const {firstBuy,trim}=x.model.levels;
 if(x.action==='hold')return '收盤 '+price+' 落在兩條提醒線之間。跌到 '+money(x,firstBuy)+' 或更低再看加碼，漲到 '+money(x,trim)+' 或更高再看減碼。';
 const add=x.action==='add',limit=money(x,x.gate.limit);
 const direction=add?'低':'高';
 const discount=Math.abs(x.c.discount).toFixed(1);
 const gap=priceDiff(x.close,x.gate.limit);
 const msg='模型估算每股價值為 '+money(x,x.c.base)+'，收盤 '+price+'，比估值'+(x.c.discount>=0?'低':'高')+' '+discount+'%。';
 const trigger=limit+(add?' 或更低就符合這一級的加碼提醒。':' 或更高就符合減碼提醒。');
 return msg+trigger+(gap===0?'這次收盤剛好達到提醒線。':'這次收盤已比提醒線'+direction+' '+money(x,Math.abs(gap))+'。');
}
export function reviewQuestion(x){
 if(x.action==='pending')return x.why+'，暫不依價格調整。';
 if(x.action==='fund')return '核對這檔基金的占比 '+weight(x.weight)+' 和你的原訂配置。';
 if(x.action==='hold')return '留意下一次收盤是否越過提醒線。';
 const m=x.model;
 if(x.action==='add'){
  if(Number.isFinite(m.growth))return '估值假設每股盈餘一年後成長 '+(m.growth*100).toFixed(1)+'%。'+(m.growth>=.18?'這已是模型上限。':'')+'若最新獲利跟不上，這個估值可能偏高。';
  return '先核對最新財報能否支持這個估值。';
 }
 if(x.close>m.scenarios.bull)return '收盤超過模型的樂觀估值 '+money(x,m.scenarios.bull)+'，先查獲利是否已上修，或模型是否低估了成長。';
 return '收盤尚未超過樂觀估值 '+money(x,m.scenarios.bull)+'。先確認新財報是否支持較高價格，再看占比是否超過原計畫。';
}
export function actionComparison(x){
 const d=x.diff,y=x.previous;
 if(!d||d.state==='unknown')return '';
 if(d.state==='new')return '前日未持有，這次有 '+units(x.quantity)+' 股';
 if(d.stageChanged)return '加碼評估從'+stageNames[y.gate.stage]+'改為'+stageNames[x.gate.stage];
 if(d.actionChanged){
  if(y.action==='pending'&&x.c)return y.why==='現金流驗證未完成'?'前一天尚未完成現金流驗證，這次已能估值':'前一天'+y.why+'，這次已能估值';
  if(x.action==='pending')return '前日可估值，現在'+x.why;
  return actionNames[y.action]+' → '+actionNames[x.action];
 }
 return '';
}
export function changeFacts(x){
 const y=x.previous,d=x.diff;
 if(!d||!y?.owned||d.state==='unknown')return [];
 const items=[];
 if(d.shares)items.push('股數 '+units(y.quantity)+' → '+units(x.quantity));
 if(d.price!=null&&d.price!==0)items.push('收盤 '+money(x,y.close)+' → '+money(x,x.close)+'（'+signed(d.price)+'%）');
 if(d.price==null&&!!x.close!==!!y.close)items.push(x.close?'已補收盤價 '+money(x,x.close):'缺少本次收盤價');
 if(d.thresholdChanged&&x.gate?.limit&&y.gate?.limit)items.push('提醒線 '+money(x,y.gate.limit)+' → '+money(x,x.gate.limit));
 if(!d.actionChanged&&x.action==='pending'&&x.why!==y.why)items.push('待補項目由「'+y.why+'」改為「'+x.why+'」');
 if(x.c&&y.c&&x.c.base!==y.c.base)items.push('估值 '+money(x,y.c.base)+' → '+money(x,x.c.base));
 if(d.points!=null&&Math.abs(d.points)>=.005)items.push('占比 '+weight(y.weight)+' → '+weight(x.weight));
 return items;
}
export function changeSummary(x){
 return [actionComparison(x),...changeFacts(x)].filter(Boolean);
}
export function commonRecovery(rows){
 const recovered=rows.filter(x=>x.diff.actionChanged&&x.previous?.action==='pending'&&x.c);
 if(recovered.length<2||!recovered.every(x=>x.previous.why===recovered[0].previous.why))return null;
 return {rows:recovered,cause:actionComparison(recovered[0])};
}
export function changedFirst(holdings){
 const priority=x=>x.diff.changed?0:x.diff.shares||x.diff.thresholdChanged?1:changeFacts(x).length?2:3;
 const changes=holdings.filter(x=>priority(x)<3);
 return changes.sort((a,b)=>priority(a)-priority(b)||Math.abs(b.diff.price||0)-Math.abs(a.diff.price||0));
}
export function oneShareLabel(x){
 if(x.action!=='add'&&x.action!=='reduce')return {label:'先不調整',caption:x.fund?'比對原訂配置':x.action==='pending'?'等資料補齊':'未達提醒線'};
 const add=x.action==='add';
 const t=trial(x,add?1:-1);
 if(!t)return {label:'暫不試算',caption:x.quantity<1?'持有不足 1 股':'缺少資料'};
 return {label:(add?'多 1 股':'少 1 股')+' · '+units(t.shares)+' 股',caption:t.exits?'將不再持有':t.after==null?'占比待補':weight(x.weight)+' → '+weight(t.after)};
}
export function dayRuns(history){
 const groups=[];
 for(const h of history){
  const last=groups.at(-1);
  if(last&&last.action===h.action&&last.known===h.known&&last.quantity===h.quantity&&last.session===h.session&&last.stage===h.stage&&last.close===h.close&&last.why===h.why)last.start=h.day;
  else groups.push({...h,start:h.day});
 }
 return groups;
}
