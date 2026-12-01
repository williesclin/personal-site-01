const stages = [
 {key:'firstBuy',allocation:25},
 {key:'add',allocation:35},
 {key:'deepBuy',allocation:40}
];

export function valuationBudget(value, levels) {
 const amount=Number(value);
 if (!levels||! /^(?:\d+|\d*\.\d{1,2})$/.test(value)||!Number.isFinite(amount)||amount<=0||amount>100_000_000) return null;
 const budget=Math.round(amount*100);
 const orders=stages.map(({key,allocation})=>{
  const limit=levels[key];
  const limitCents=Math.round(limit*100);
  const shares=limitCents>0?Math.floor(budget*allocation/100/limitCents):0;
  return {key,allocation,limit,shares,spent:shares*limitCents/100};
 });
 const remaining=(budget-orders.reduce((sum,order)=>sum+Math.round(order.spent*100),0))/100;
 return {orders,remaining};
}
