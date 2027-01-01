import {inputCoverage,actionUnavailable} from './input-coverage.mjs';
import {actionNames,changedFirst,changeSummary} from './action-guide.mjs';
import {reviewLine} from './valuation-guide.mjs';
import {screenRows,validDay} from '../value-screen.mjs';
import {valuationDecision,valuationRunForDay} from '../portfolio-valuation-view.mjs';
import {offsetDay} from './model.mjs';
import {positionBook,comparePosition,units,weight} from './inventory.mjs';

export const actions=actionNames;
export function planningLine(x){
 const tag=x.owned?actions[x.action]:x.change;
 const price=x.close?' · '+x.session+' 收盤 '+(x.market==='TW'?'NT$':'$')+fmt(x.close):'';
 return x.symbol+' · '+tag+price+(x.c?' · '+gap(x.c.discount):'')+'。'+reviewLine(x);
}
const missing={
 'split-basis':'拆股前後的每股盈餘口徑待核對','new-results':'新財報待納入','profitable-eps':'缺少可用的正每股盈餘',
 'cash-flow-cross-check':'現金流驗證未完成','recent-period':'財報期間待更新','latest-close':'待補同日收盤價',
 'issuer-id':'掛牌識別與財報來源待核對','model-suitability':'模型適用性待確認','close-conflict':'收盤價來源不一致','revenue-growth':'營收成長口徑待核對',
 'fund-history':'待補 ETF 20 日歷史區間','local-facts':'缺少本地財報估值資料','earnings-source':'盈餘來源待確認'
};
export const idOf=x=>x.market+':'+x.symbol;
export const fmt=n=>Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
export const pct=n=>Number.isFinite(n)?Math.abs(n).toFixed(1)+'%':'—';
export const gap=n=>Number.isFinite(n)?(n>=0?'折價 ':'溢價 ')+pct(n):'暫無可比估值';
export function source(url){
 try{
  const u=new URL(url);
  if(u.origin==='https://www.sec.gov'&&u.pathname.startsWith('/Archives/edgar/')&&!u.username&&!u.password)return u.href;
 }catch{}
 return '';
}
const isFundMethod=method=>['fund-market-range','tw-etf-nav-reference'].includes(method);
// Compare only evidence available as of the displayed batch. Keep the original rows intact.
function classificationChecks(batches){
 const prior=new Map(),byDay=new Map();
 for(const batch of [...batches].sort((a,b)=>a.day.localeCompare(b.day))){
  const conflicts=new Set();
  for(const row of batch.listings){
   if(!row.method||!row.persisted||row.asOf!==batch.day||row.publishedResearch)continue;
   const id=idOf(row);
   const kind=isFundMethod(row.method)?'fund':['workday-forward-eps','equity-forward-eps'].includes(row.method)?'equity':null;
   if(!kind)continue;
   if(!prior.has(id))prior.set(id,new Set());
   prior.get(id).add(kind);
  }
  for(const row of batch.listings)if(prior.get(idOf(row))?.size>1)conflicts.add(idOf(row));
  byDay.set(batch.day,conflicts);
 }
 return byDay;
}
function project(batch,positions,ledger,journal,threshold,conflicts){
 const {day,marketSessions}=batch;
 const saved=validDay(day)&&valuationRunForDay(batch,day);
 const values=new Map(batch.listings.map(v=>[idOf(v),v]));
 const held=new Set(positions.map(idOf));
 const eligible=conflicts.size?{...batch,listings:batch.listings.filter(v=>!conflicts.has(idOf(v)))}:batch;
 const screened=screenRows({day,usSession:marketSessions.US,batch:eligible,values,
  held:new Set([...held].filter(id=>!conflicts.has(id))),kind:'all',threshold});
 const valid=new Map(screened.results.map(r=>[r.id,r.comparison]));
 const rows=new Map();
 for(const id of new Set([...values.keys(),...held])){
  const v=values.get(id);
  const [market,symbol]=id.split(':');
  const classPending=conflicts.has(id);
  const fund=!classPending&&isFundMethod(v?.method);
  const session=marketSessions[market];
  const current=saved&&validDay(session)&&session<=day&&v?.persisted===true&&!v.publishedResearch&&
    v.asOf===day&&(v.marketSession==null||v.marketSession===session)&&['TW','US'].includes(market);
  const close=current&&v.quote?.sessionDate===session&&Number.isFinite(v.quote.price)&&v.quote.price>0&&
    v.currency===(market==='TW'?'TWD':'USD')&&!v.missingDetails?.some(d=>d.key==='close-conflict')?v.quote.price:null;
  const c=classPending||fund||!close?null:valid.get(id);
  const owned=held.has(id);
  const gate=c&&owned?valuationDecision(v,day,session,{held:true}):null;
  const action=fund?'fund':gate?.action??'pending';
  const reasons=v?.missingDetails?.map(d=>missing[d.key]).filter(Boolean)??[];
  const why=classPending?'分類待核對，歷次估值分別使用基金與個股模型':action==='fund'?'以基金歷史區間觀察，不套用個股估值':action==='pending'?
    reasons.join('、')||(!close?'缺少當期收盤價':'未通過估值檢查'):
    action==='hold'?'尚未觸及兩側複核門檻':(action==='add'?'低於或等於 ':'高於或等於 ')+fmt(gate.limit);
  rows.set(id,{id,market,symbol,owned,fund,classPending,model:v,c,close,session,gate,action,why,day});
 }
 const totals=positionBook(rows,positions,ledger,day,journal);
 return {day,rows,screened,marketSessions,totals,knownInventory:!journal||!!journal[day]};
}
export function computeResearch(data,threshold=30,follow=[],ledger={}){
 const checks=classificationChecks(data.batches);
 const histories=new Map(data.batches.map(batch=>[batch.day,project(batch,
   data.inventory?data.inventory[batch.day]||[]:data.positions,ledger,data.inventory,threshold,checks.get(batch.day))]));
 const firstDay=[...histories.keys()].sort()[0];
 const meets=x=>!!x?.c&&x.c.discount>=threshold;
 // Preserve calendar-day inventory comparisons. A screening transition needs
 // a later market session and the same valuation method and known version.
 const comparableModel=(a,b)=>a?.model?.method===b?.model?.method
   && (a?.model?.modelVersion??a?.model?.model_version)===
      (b?.model?.modelVersion??b?.model?.model_version);
 const advances=(x,y)=>!!(x?.c&&y?.c&&x.session>y.session&&comparableModel(x,y));
 return data.batches.map(batch=>{
  const {day,rows,screened,marketSessions,totals,knownInventory}=histories.get(batch.day);
  const previous=histories.get(offsetDay(day,-1));
  const enrich=x=>{
   const y=previous?.rows.get(x.id);
   const history=Array.from({length:7},(_,i)=>{
    const d=offsetDay(day,-i),row=histories.get(d)?.rows.get(x.id);
    return {day:d,discount:row?.c?.discount,met:meets(row),action:row?.owned?row.action:null,quantity:row?.quantity,known:data.usJournalOnly&&x.market==='TW'&&d!==data.inventoryDay&&!row?.owned?false:histories.get(d)?.knownInventory,session:row?.session,close:row?.close,stage:row?.gate?.stage,why:row?.why};
   }).filter(t=>t.day>=firstDay);
   const closes=new Set();
   let latest=x.session;
   for(const t of history){
    const row=histories.get(t.day)?.rows.get(x.id);
    if(!t.met||!comparableModel(x,row)||t.session>latest)break;
    closes.add(t.session);
    latest=t.session;
   }
   const streak=closes.size,sessions=streak;
   const change=x.classPending?'分類待核對':x.fund?'ETF 區間':!x.c?'資料待補':
    !y?.c?(meets(x)?'無前日比較':'未達門檻'):
    !comparableModel(x,y)?'估值版本改變':
    x.session===y.session?(x.c.base!==y.c.base?'估值更新':'沿用收盤日'):
    !advances(x,y)?'收盤日待核':
    !meets(x)?meets(y)?'退出名單':'未達門檻':meets(y)?'持續':'新入選';
   const sameClose=!!x.close&&y?.close===x.close&&x.session===y.session;
   const diff=comparePosition(x,y,previous?.knownInventory&&(!data.usJournalOnly||x.market!=='TW'));
   return {...x,history,streak,sessions,change,sameClose,previous:y,diff,delta:x.c&&y?.c?x.c.discount-y.c.discount:null};
  };
  const picks=[...rows.values()].filter(meets).sort((a,b)=>a.market.localeCompare(b.market)||b.c.discount-a.c.discount||a.id.localeCompare(b.id)).map(enrich);
  // A bookmark must remain accessible after a cutoff change or an incomplete batch.
  const tracked=[...new Set(follow)].map(id=>{
   const [market,symbol]=id.split(':');
   return enrich(rows.get(id)??{id,market,symbol,day,owned:false,action:'pending',why:'本日沒有這檔標的的估值資料'});
  });
  const holdings=[...rows.values()].filter(x=>x.owned).map(enrich).sort((a,b)=>
    Number(b.diff.changed)-Number(a.diff.changed)||Object.keys(actions).indexOf(a.action)-Object.keys(actions).indexOf(b.action)||
    (b.weight??0)-(a.weight??0)||a.symbol.localeCompare(b.symbol));
  const changed=holdings.filter(x=>x.diff.changed);
  const updates=changedFirst(holdings);
  const priorities=new Map(updates.map((x,i)=>[x.id,i]));
  holdings.sort((a,b)=>(priorities.get(a.id)??Infinity)-(priorities.get(b.id)??Infinity));
  const removed=knownInventory&&previous?.knownInventory?[...previous.rows.values()].filter(x=>x.owned&&!rows.get(x.id)?.owned):[];
  const hasPriorInventory=!!(previous?.knownInventory&&knownInventory);
  const groups=Object.fromEntries(Object.keys(actions).map(k=>[k,holdings.filter(h=>h.action===k)]));
  const continued=picks.filter(x=>x.change==='持續').length;
  const added=picks.filter(x=>x.change==='新入選').length;
  const priorPicks=previous?[...previous.rows.values()].filter(meets):[];
  const dropped=priorPicks.filter(y=>{
   const x=rows.get(y.id);
   return advances(x,y)&&!meets(x);
  }).map(y=>({...y,comparable:true}));
  const unverified=priorPicks.filter(y=>!rows.get(y.id)?.c).map(y=>y.symbol);
  const revised=priorPicks.filter(y=>{
   const x=rows.get(y.id);
   return x?.c&&!advances(x,y)&&!meets(x);
  }).map(y=>y.symbol);
  return {day,marketSessions,run:batch.run,screened,picks,tracked,holdings,groups,continued,added,dropped,unverified,revised,hasPrevious:!!previous,
   totals,knownInventory,hasPriorInventory,changed,updates,removed,previousDay:previous?.day,
   sameSession:!!previous&&!!marketSessions.US&&marketSessions.US===previous.marketSessions.US,threshold};
 });
}

function changedText(r){
 return r.updates.length+r.removed.length?'行動變更 '+r.changed.length+' 檔，其他變化 '+(r.updates.length-r.changed.length+r.removed.length)+' 檔':'行動、股數和價格均無變化';
}
export function researchLines(report){
 if(!report)return ['當日沒有匯入估值資料。'];
 const coverage=inputCoverage(report);
 const {day,marketSessions,threshold,picks,groups,holdings,added,continued,tracked,hasPrevious}=report;
 return [
  day+' 估值 · 美股收盤 '+(marketSessions.US||'待補')+' · 台股收盤 '+(marketSessions.TW||'待補'),
  coverage.none?coverage.screening+'。'+coverage.screenDetail:'低估候選 '+picks.length+' 檔 · 基準折價至少 '+threshold+'% · '+(hasPrevious?
    '新入選 '+added+' · 持續 '+continued+' · 沿用、重估或無法比較 '+(picks.length-added-continued):'沒有前日資料可比較'),
  ...picks.map(x=>x.symbol+(x.owned?'（持有）':'')+' '+gap(x.c.discount)+' · '+x.change+' · 連續符合 '+x.streak+' 個收盤日 · '+reviewLine(x)),
  report.knownInventory?'當日庫存 '+holdings.length+' 檔':'缺少當日庫存',
  ...(coverage.unverified&&coverage.ready?['以下個股行動限可判斷範圍。'+coverage.detail]:[]),
  ...Object.entries(actions).map(([k,label])=>actionUnavailable(coverage,k)?label+' 待核對':label+' '+groups[k].length+' 檔　'+groups[k].map(x=>x.symbol).join('、')),
  coverage.unverified&&!coverage.ready?'持倉資料待補，無法確認行動變化。'+coverage.detail:report.hasPriorInventory?'與前日比較　'+changedText(report):'缺少前日庫存，無法比較',
  ...report.updates.map(x=>x.symbol+' · '+changeSummary(x).join('，')),
  ...report.removed.map(x=>x.symbol+' · 本日已無庫存'),
  ...holdings.map(x=>x.symbol+' · '+actions[x.action]+' · '+units(x.quantity)+' 股 · 占比 '+weight(x.weight)+
    ' · 均價 '+(x.unitCost==null?'待補':x.code+' '+units(x.unitCost))+' · '+reviewLine(x)),
  ...tracked.map(x=>'本機追蹤 '+x.symbol+' · '+x.change+(x.c?' · '+gap(x.c.discount):'')),
  '占比按同幣別持倉市值計算。行動分類依估值門檻，僅供研究複核。'
 ];
}
