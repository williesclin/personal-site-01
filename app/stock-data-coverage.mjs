// Aggregates only. A different disclosure basis never fills a primary metric.
const day=d=>Date.parse(d)/86400000;
const keys=['revenue','operatingIncome','operatingCashFlow','capitalExpenditure'];
const supplements=['productiveAssetPurchases','otherPpePurchases','realEstateDevelopment','operatingSubtotal'];
export function stockDataCoverage(snapshot){
 const {companies,asOf,retrievedAt}=snapshot;
 const n=companies.length;
 if(n!==50||new Set(companies.map(c=>c.symbol)).size!==n||!Number.isFinite(day(asOf)))return null;
 const counts=Object.fromEntries(keys.map(k=>[k,0]));
 let comparable=0,alternate=0,stale=0;
 for(const c of companies){
  const q=c.quarters.slice(0,8);
  if(!q.length||!Number.isFinite(day(q[0].end))||day(asOf)-day(q[0].end)>155)stale++;
  if(q.length!==8||!q.every((x,i)=>x.end<=asOf&&day(x.end)-day(x.start)+1>=75&&day(x.end)-day(x.start)+1<=105&&
    (!i||day(q[i-1].start)-day(x.end)===1))||![0,4].every(i=>{
     const d=day(q[i].end)-day(q[i+3].start)+1;return d>=350&&d<=380;
    }))continue;
  const has=k=>q.every(x=>Number.isFinite(x[k]?.value)&&x[k].start===x.start&&x[k].end===x.end&&x[k].filed<=asOf);
  for(const k of keys)if(has(k))counts[k]++;
  if(keys.every(has))comparable++;
  else if(has('revenue')&&has('operatingCashFlow')&&
   (has('operatingIncome')||has('operatingSubtotal'))&&
   (has('capitalExpenditure')||supplements.slice(0,3).some(has)))alternate++;
 }
 return {n,asOf,retrievedAt,counts,comparable,alternate,unresolved:n-comparable-alternate,stale};
}
