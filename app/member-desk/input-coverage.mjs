// Coverage is scoped to this research day. An ETF range is not an equity comparison.
export function inputCoverage(r){
 const rows = r.knownInventory ? r.holdings : [];
 const uncertain = rows.filter(x=>x.classPending).length;
 const equity = rows.filter(x=>!x.fund&&!x.classPending);
 const ready = equity.filter(x=>x.c && x.close>0 && x.gate).length;
 const gap = rows.filter(x=>!(x.close>0)).length;
 const funds = rows.length-equity.length-uncertain;
 const unverified = equity.length-ready+uncertain;
 const none = !r.screened.comparable;
 const count = r.picks.length;
 const scope = r.screened.pending>0?'可比範圍內':'';
 const screening = none ? (r.screened.total?'資料不足，暫時無法判斷低估':'本期尚無可比較的個股')
   : scope+count+' 檔達標';
 const action = !r.knownInventory?'缺少庫存快照':!rows.length?'尚無持倉'
   : !equity.length&&uncertain?'持倉分類待核對':!equity.length?'ETF 另查區間':!ready?'持倉暫時無法判斷'
   : '可判斷 '+ready+' 檔 · 達到觀察價 '+(r.groups.add.length+r.groups.reduce.length)+' 檔';
 const reasons = new Set();
 for(const x of rows)for(const key of x.model?.missingDetails??[]){
  const msg=labels[key.key];if(msg)reasons.add(msg);
 }
 const facts = [
  gap?'收盤待核對 '+gap+' / '+rows.length+' 檔':'',
  equity.length?'個股可判斷 '+ready+' / '+equity.length+' 檔':'',
  uncertain?'分類待核對 '+uncertain+' 檔，暫停估值與價格提醒':'',
  funds?'ETF '+funds+' 檔另看價格區間':''
 ].filter(Boolean).join(' · ');
 const detail = [facts,[...reasons].join('、')].filter(Boolean).join('。');
 return {none,ready,gap,uncertain,unverified,action,screening,detail,
   heldMissing:unverified>0||gap>0,
   screenDetail:none?'待收盤與估值核對完成後再排名。':r.screened.pending?'另有 '+r.screened.pending+' 檔未納入判斷。':''};
}
export function actionUnavailable(coverage,key){
 return coverage.unverified>0 && !coverage.ready && ['add','reduce','hold','changes'].includes(key);
}
const labels = {
 'cash-flow-cross-check':'現金流待核對','earnings-source':'財報公告待確認','new-results':'新業績待納入',
 'profitable-eps':'目前不適用正盈餘模型','fund-history':'ETF 待補 20 個交易日','close-conflict':'收盤來源不一致',
 'issuer-id':'掛牌識別待核對','recent-period':'財報期間待更新',
 'split-basis':'拆股口徑待核對','local-facts':'財報待補'
};
