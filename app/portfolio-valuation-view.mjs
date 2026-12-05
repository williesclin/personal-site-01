import {OFFICIAL_EXCHANGE_EVENTS} from './four-market-calendar-data.mjs';

const stages = [
 {key:'firstBuy',allocation:25},
 {key:'add',allocation:35},
 {key:'deepBuy',allocation:40}
];
const taipeiDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',dateStyle:'short'});
const newYorkClock = new Intl.DateTimeFormat('sv-SE',{
 timeZone:'America/New_York',dateStyle:'short',timeStyle:'medium',hourCycle:'h23'
});

export function valuationRunForDay(valuations, day) {
 return valuations?.day===day&&Number.isFinite(Date.parse(valuations.run?.savedAt))?valuations.run:null;
}

export function completeValuationCount(valuations, day) {
 const run=valuationRunForDay(valuations,day);
 const sessions=valuations?.marketSessions;
 if (!run||!Array.isArray(valuations.listings)||!(sessions?.US||sessions?.TW)) return null;
 const models=valuations.listings.filter(row=>row.persisted===true&&!row.publishedResearch
  &&row.asOf===day&&row.status==='ready');
 // The receipt and listing projection must cover the same saved models.
 if (models.length!==run.ready) return null;
 const complete=models.filter(row=>sessions[row.market]&&row.quote?.sessionDate===sessions[row.market]
  &&Number.isFinite(row.quote.price)&&row.quote.price>0).length;
 return complete<=run.withCurrentQuotes&&complete>=(run.usableOnTime??0)?complete:null;
}

export function valuationPendingState({day,expectedSession,availability,now=Date.now()}) {
 if (availability==='unavailable') return 'unavailable';
 if (day!==taipeiDate.format(now)) return 'no-record';
 const localTime=newYorkClock.format(now);
 const earlyClose=OFFICIAL_EXCHANGE_EVENTS.find(event=>event.market==='US'&&event.localDate===expectedSession&&event.at);
 if (expectedSession && localTime<(earlyClose?newYorkClock.format(Date.parse(earlyClose.at)):`${expectedSession} 16:00:00`)) return 'waiting-for-close';
 if (localTime<`${day} 04:00:00`) return 'scheduled';
 return localTime<=`${day} 05:30:00`?'pending':'overdue';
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

function purchaseLevels(levels, buyBack) {
 if (!buyBack) return levels;
 return {firstBuy:levels.reentry,add:levels.add<levels.reentry?levels.add:null,
  deepBuy:levels.deepBuy<levels.reentry?levels.deepBuy:null};
}

export function valuationDecision(valuation, day, expectedSession, {held=false,sold=false} = {}) {
 const signal=valuationAction(valuation,day,expectedSession);
 if (!signal) return {action:'pending',stage:null,limit:null};
 const {quote,levels}=valuation;
 if (sold&&!held) {
  const prices=purchaseLevels(levels,true);
  const stage=stages.findLast(({key})=>prices[key]>0&&quote.price<=prices[key])?.key;
  return stage?{action:'reentry',stage,limit:prices[stage]}:{action:'wait',stage:null,limit:null};
 }
 if (signal==='trim'&&held) return {action:'reduce',stage:null,limit:levels.trim};
 if (signal==='wait'||signal==='trim') return {action:held?'hold':'wait',stage:null,limit:null};
 return {action:held?'add':'entry',stage:signal,limit:levels[signal]};
}

export function valuationReviewAction(valuation, day, expectedSession, position) {
 const {action}=valuationDecision(valuation,day,expectedSession,position);
 return ['reduce','add','entry','reentry'].includes(action)?action:null;
}

export function valuationStages(levels, {buyBack=false} = {}) {
 if (!levels) return [];
 const prices=purchaseLevels(levels,buyBack);
 return stages.flatMap(({key,allocation})=>Number.isFinite(prices[key])&&prices[key]>0
  ?[{key,allocation,limit:prices[key]}]:[]);
}

export function valuationBudget(value, levels, {buyBack=false} = {}) {
 const amount=Number(value);
 if (!levels||! /^(?:\d+|\d*\.\d{1,2})$/.test(value)||!Number.isFinite(amount)||amount<=0||amount>100_000_000) return null;
 const budget=Math.round(amount*100);
 const orders=valuationStages(levels,{buyBack}).flatMap(({key,allocation,limit})=>{
  const limitUnits=Math.round(limit*1_000_000);
  if (limitUnits===0) return [];
  const allocatedCents=Math.floor(budget*allocation/100);
  const shares=Math.floor(allocatedCents*10_000/limitUnits);
  const spent=Math.ceil(shares*limitUnits/10_000)/100;
  return [{key,allocation,limit,shares,spent}];
 });
 const remaining=(budget-orders.reduce((sum,order)=>sum+Math.round(order.spent*100),0))/100;
 return {orders,remaining};
}
