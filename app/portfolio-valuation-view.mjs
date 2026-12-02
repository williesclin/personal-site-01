const stages = [
 {key:'firstBuy',allocation:25},
 {key:'add',allocation:35},
 {key:'deepBuy',allocation:40}
];

export function valuationRunForDay(valuations, day) {
 return valuations?.day===day && valuations.run ? valuations.run : null;
}

export function valuationWithConsistentClose(valuation, price, session) {
 const quote=valuation?.quote;
 if (!quote||quote.sessionDate!==session||!Number.isFinite(price)||Math.abs(quote.price-price)<.0001) return valuation;
 return {...valuation,quote:null,missingDetails:[{key:'close-conflict',
  en:'Closing-price sources disagree for this session.',zh:'同一交易日的收盤價來源不一致。'},...(valuation.missingDetails??[])]};
}

export function valuationAction(valuation, day, expectedSession) {
 const {quote,levels}=valuation??{};
 if (valuation?.status!=='ready'||valuation.asOf!==day||!expectedSession
  ||quote?.sessionDate!==expectedSession||!Number.isFinite(quote.price)||quote.price<=0||!levels
  ||!['deepBuy','add','firstBuy','trim','reentry'].every(key=>Number.isFinite(levels[key])&&levels[key]>0)) return null;
 if (quote.price>=levels.trim) return 'trim';
 if (quote.price<=levels.deepBuy) return 'deepBuy';
 if (quote.price<=levels.add) return 'add';
 if (quote.price<=levels.firstBuy) return 'firstBuy';
 return 'wait';
}

export function valuationReviewAction(valuation, day, expectedSession, {held=false,sold=false} = {}) {
 const signal=valuationAction(valuation,day,expectedSession);
 if (!signal) return null;
 if (sold&&!held) return valuation.quote.price<=valuation.levels.reentry?'reentry':null;
 if (signal==='trim') return held?'reduce':null;
 return ['firstBuy','add','deepBuy'].includes(signal)?(held?'add':'entry'):null;
}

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
