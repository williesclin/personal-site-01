import {workspaceHref} from '../workspace-locale.mjs';
import {screenParams} from '../value-screen.mjs';

// Member batch statistics describe the personal projection only. The market
// screens use their own coverage and are never restricted to owned positions.
export function marketLinks(market, threshold){
 if(!['TW','US'].includes(market))throw new RangeError('Unknown market');
 const screen=kind=>workspaceHref('zh-hant','daily-action',screenParams(kind,{market,threshold}));
 return {low:screen('discount'),high:screen('premium')};
}

export function memberOverview({source,report,day,today}){
 const positions=source?.positions;
 const holdings=Array.isArray(positions)?new Set(positions.map(p=>p.market+':'+p.symbol)).size:null;
 const current=!!report && day===today && report.day===day;
 const rows=current?report.holdings:[];
 const uncertain=rows.filter(x=>x.classPending).length;
 const ready=rows.filter(x=>x.c && x.close>0 && !x.fund);
 const funds=rows.filter(x=>x.fund).length;
 const missingClose=rows.filter(x=>!x.fund && !x.classPending && !(x.close>0)).length;
 const missingModel=rows.filter(x=>!x.fund && !x.classPending && x.close>0 && !x.c).length;
 const missingInventory=current && (!report.knownInventory||holdings===null||rows.length!==holdings);
 const market=['TW','US'].map(code=>{
  const session=report?.marketSessions?.[code]||null;
  const comparable=current?report.screened.results.filter(x=>x.market===code&&x.comparison).length:0;
  const held=rows.filter(x=>x.market===code);
  const pending=held.filter(x=>x.classPending).length;
  const stocks=held.filter(x=>!x.fund&&!x.classPending);
  const covered=stocks.filter(x=>x.c&&x.close>0&&x.gate).length;
  const missing=stocks.length-covered;
  const summary=!current||missingInventory||!holdings?'':!held.length?'未持有此市場標的':
    !stocks.length&&!pending?'僅持有 ETF，另看價格區間':
    [covered?'個股持倉可比 '+covered+' 檔':'',missing?missing+' 檔待核對':'',
     pending?'分類待核對 '+pending+' 檔':'',held.some(x=>x.fund)?'ETF 另列':''].filter(Boolean).join(' · ');
  return {code,session,comparable,summary};
 });
 const noCoverage=holdings>0&&(!current||!report.screened.comparable)&&funds!==holdings;
 let title,detail;
 if(holdings===0&&!missingInventory){
  title='從台股或美股開始研究';
  detail='尚無持倉。可直接選股、閱讀報告，或加入自選標的。';
 }else if(holdings===null||missingInventory){
  title='持倉資料待確認';
  detail='這期庫存未能完整核對，暫不顯示持倉變化。';
 }else if(!current){
  title='等待本期估值';
  detail='目前持倉 '+holdings+' 檔。舊批次只供歷史查閱。';
  const priorPending=report?.knownInventory&&report?.day<day?report.holdings.filter(x=>x.classPending).length:0;
  if(priorPending)detail+=' '+report.day+' 批次有 '+priorPending+' 檔分類待核對，暫停估值與價格提醒。';
 }else if(missingClose+missingModel+uncertain>0){
  title=missingClose+missingModel+uncertain+' 檔持倉待核對';
  detail=[...(uncertain?['分類待核對 '+uncertain+' 檔']:[]),'缺當期收盤 '+missingClose+' 檔','有收盤但估值待補 '+missingModel+' 檔','可比較 '+ready.length+' 檔'].join(' · ');
 }else if(funds===holdings){
  title='持倉以基金配置為主';
  detail='ETF 另看配置與價格區間，不套用個股估值。';
 }else{
  const changes=report.updates.length+report.removed.length;
  title=changes?changes+' 檔持倉有變化':'檢視本期持倉';
  detail='可比較 '+ready.length+' 檔。'+(!report.hasPriorInventory?'前期庫存不足，無法比較變化。':changes?'優先查看價格、股數及估值變化。':'與前期相比，未見持倉變化。');
 }
 const changes=current&&!missingInventory&&report.hasPriorInventory?
  [...report.updates.map(x=>({symbol:x.symbol,market:x.market,removed:false,row:x})),
   ...report.removed.map(x=>({symbol:x.symbol,market:x.market,removed:true,row:x}))].slice(0,3):[];
 return {market,title,detail,holdings,current,funds,noCoverage,changes,
  showBriefing:current&&!missingInventory&&ready.length>0&&missingClose+missingModel+uncertain===0,
  showPrivate:current&&!missingInventory&&holdings>0&&ready.length>0};
}

export function pageSlice(rows,requested,size=25){
 const pages=Math.max(1,Math.ceil(rows.length/size));
 const page=Math.max(1,Math.min(pages,Number.isSafeInteger(requested)?requested:1));
 const start=(page-1)*size;
 return {rows:rows.slice(start,start+size),page,pages,start};
}
