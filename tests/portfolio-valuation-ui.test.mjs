import assert from 'node:assert/strict';
import test from 'node:test';
import {completeValuationCount,valuationAction,valuationBudget,valuationDecision,valuationPendingState,valuationReviewAction,valuationRunForDay,valuationWithConsistentClose} from '../app/portfolio-valuation-view.mjs';
import {capturedPriceRow,resolvedDailyClose,resolveHoldingSignals} from '../app/portfolio-action-view.mjs';

const day='2026-12-02', session='2026-12-01';
const report={
 status:'ready',asOf:day,signal:'trim',quote:{price:150,sessionDate:session},
 levels:{deepBuy:145,add:155,firstBuy:165,trim:215,reentry:140}
};

test('opposing saved research and a verified current valuation are surfaced as a dated review conflict',()=>{
 const valuation={...report,quote:{...report.quote,price:215}};
 const valuationReview=valuationReviewAction(valuation,day,session,{held:true});
 assert.equal(valuationReview,'reduce');
 assert.deepEqual(resolveHoldingSignals({researchAction:'add',priorResearch:true,valuationReview}),{action:'evidence',basis:'conflict'});
 assert.deepEqual(resolveHoldingSignals({researchAction:'add',valuationReview}),{action:'evidence',basis:'conflict'});
 assert.deepEqual(resolveHoldingSignals({researchAction:'reduce',priorResearch:true,valuationReview}),{action:'reduce',basis:'valuation'});
 assert.deepEqual(resolveHoldingSignals({researchAction:'add',priorResearch:true,valuationReview:'hold'}),{action:'hold',basis:'valuation'});
 assert.deepEqual(resolveHoldingSignals({researchAction:'add',priorResearch:true,
  valuationReview:valuationReviewAction(valuation,'2026-12-03',session,{held:true})}),{action:'evidence',basis:'previous'});
 assert.deepEqual(resolveHoldingSignals({researchAction:'evidence',valuationReview:'add'}),{action:'evidence',basis:'research'});
});

test('the dashboard uses the receipt day from the top-level database result',()=>{
 const receipt={savedAt:'2026-12-02T10:05:00Z',listings:10,ready:8,withCurrentQuotes:6};
 assert.equal(valuationRunForDay({day,run:receipt},day),receipt);
 assert.equal(valuationRunForDay({day,run:receipt},'2026-12-03'),null);
 assert.equal(valuationRunForDay({day,run:null},day),null);
});

test('the receipt separates saved models, verified closes, and valuations that have both',()=>{
 const twSession='2026-12-02';
 const saved={...report,market:'US',persisted:true};
 const valuations={day,marketSessions:{US:session,TW:twSession},run:{savedAt:'2026-12-02T10:05:00Z',
  listings:5,ready:4,withCurrentQuotes:3,usableOnTime:1},listings:[
   saved,{...saved,quote:null},{...saved,quote:{...saved.quote,sessionDate:'2026-11-30'}},
   {...saved,market:'TW',quote:{...saved.quote,sessionDate:twSession}},
   {...saved,status:'insufficient'},
   {...saved,asOf:'2026-12-01',latestCheck:{day,status:'insufficient',quote:saved.quote}},
   {...saved,persisted:false,publishedResearch:true}
  ]};
 assert.equal(completeValuationCount(valuations,day),2);
 assert.equal(completeValuationCount(valuations,'2026-12-03'),null);
 assert.equal(completeValuationCount({...valuations,marketSessions:undefined},day),null);
 assert.equal(completeValuationCount({...valuations,run:{...valuations.run,ready:3}},day),null);
 assert.equal(completeValuationCount({...valuations,run:{...valuations.run,usableOnTime:3}},day),null);
});

test('pending valuation describes the target close, next New York window, and a genuinely missed receipt',()=>{
 const context={day:'2026-12-05',expectedSession:'2026-12-04',availability:'available'};
 const state=(at,options={})=>valuationPendingState({...context,...options,now:Date.parse(at)});
 assert.equal(state('2026-12-04T20:59:59Z'),'waiting-for-close');
 assert.equal(state('2026-12-04T21:00:00Z'),'scheduled');
 assert.equal(state('2026-12-05T08:59:59Z'),'scheduled');
 assert.equal(state('2026-12-05T09:00:00Z'),'pending');
 assert.equal(state('2026-12-05T10:30:00Z'),'pending');
 assert.equal(state('2026-12-05T10:30:01Z'),'overdue');
 assert.equal(state('2026-12-05T10:30:01Z',{availability:'unavailable'}),'unavailable');
 assert.equal(state('2026-12-05T10:30:01Z',{day:'2026-12-04'}),'no-record');
 assert.equal(state('2026-12-24T17:59:59Z',{day:'2026-12-25',expectedSession:'2026-12-24'}),'waiting-for-close');
 assert.equal(state('2026-12-24T18:00:00Z',{day:'2026-12-25',expectedSession:'2026-12-24'}),'scheduled');
 assert.equal(state('2026-07-15T08:00:00Z',{day:'2026-07-15',expectedSession:'2026-07-14'}),'pending');
 assert.equal(state('2026-07-15T09:30:01Z',{day:'2026-07-15',expectedSession:'2026-07-14'}),'overdue');
});

test('today’s valuation review uses the verified quote, actual level and position context',()=>{
 assert.equal(valuationAction(report,day,session),'add');
 assert.equal(valuationReviewAction(report,day,session,{held:true}),'add');
 assert.equal(valuationReviewAction(report,day,session),'entry');
 assert.equal(valuationReviewAction(report,day,session,{sold:true}),null);
 const lower={...report,quote:{...report.quote,price:140}};
 assert.equal(valuationReviewAction(lower,day,session,{sold:true}),'reentry');
 const higher={...report,quote:{...report.quote,price:215}};
 assert.equal(valuationReviewAction(higher,day,session,{held:true}),'reduce');
 assert.equal(valuationReviewAction(higher,day,session),null);
 assert.equal(valuationReviewAction(report,day,'2026-11-30',{held:true}),null);
 assert.equal(valuationReviewAction(report,'2026-12-03',session,{held:true}),null);
 assert.equal(valuationReviewAction({...report,status:'insufficient'},day,session,{held:true}),null);
 const conflict=valuationWithConsistentClose(report,215,session);
 assert.equal(conflict.missingDetails[0].key,'close-conflict');
 assert.equal(valuationReviewAction(conflict,day,session,{held:true}),null);
});

test('daily decision identifies one stage and pauses when the price or valuation is old',()=>{
 const quoted=price=>({...report,quote:{price,sessionDate:session}});
 assert.deepEqual(valuationDecision(report,day,session,{held:true}),{action:'add',stage:'add',limit:155});
 assert.deepEqual(valuationDecision(quoted(145),day,session),{action:'entry',stage:'deepBuy',limit:145});
 assert.deepEqual(valuationDecision(quoted(175),day,session,{held:true}),{action:'hold',stage:null,limit:null});
 assert.deepEqual(valuationDecision(quoted(215),day,session,{held:true}),{action:'reduce',stage:null,limit:215});
 assert.equal(valuationDecision(quoted(215),day,session).action,'wait');
 assert.equal(valuationDecision(report,day,'2026-12-02',{held:true}).action,'pending');
 assert.equal(valuationDecision(report,'2026-12-03',session,{held:true}).stage,null);
 assert.equal(valuationDecision({...report,quote:null},day,session).action,'pending');
});

test('re-entry decision and budget both use the dedicated buy-back limit',()=>{
 assert.deepEqual(valuationDecision(report,day,session,{sold:true}),{action:'wait',stage:null,limit:null});
 const reentry={...report,quote:{price:140,sessionDate:session}};
 assert.deepEqual(valuationDecision(reentry,day,session,{sold:true}),{action:'reentry',stage:'firstBuy',limit:140});
 assert.deepEqual(valuationBudget('1000',report.levels,{buyBack:true}),{
  orders:[{key:'firstBuy',allocation:25,limit:140,shares:1,spent:140}],remaining:860
 });
 assert.deepEqual(valuationBudget('1000',{...report.levels,reentry:165},{buyBack:true}).orders.map(({shares,spent})=>[shares,spent]),
  [[1,165],[2,310],[2,290]]);
 const subDollar=valuationBudget('1.01',{firstBuy:.0091,add:.0085,deepBuy:.0075});
 assert.deepEqual(subDollar.orders.map(({shares,spent})=>[shares,spent]),[[27,.25],[41,.35],[53,.4]]);
 assert.equal(subDollar.remaining,.01);
});

test('one approved quote reaches the personal threshold evaluator, with licensed ties winning',()=>{
 const params={market:'US',symbol:'AAPL',day,session,valuation:{...report,market:'US',symbol:'AAPL'}};
 const close=resolvedDailyClose(params);
 assert.equal(close.value,150);
 const row={market:'US',symbol:'AAPL',quantity:2,buy_at_or_below:110,sell_at_or_above:250};
 const reviewed=capturedPriceRow(row,{close});
 assert.equal(reviewed.reference_price,150);
 assert.equal(reviewed.state,'within-range');
 const licensed={currency:'USD',session_date:session,value:149,source:'licensed fixture'};
 assert.equal(resolvedDailyClose({...params,captured:{close:licensed}}),licensed);
 assert.equal(resolvedDailyClose({...params,session:'2026-11-30'}),null);
 const earlier={...params.valuation,asOf:'2026-12-01',quote:{price:100,sessionDate:'2026-11-30'},
  latestCheck:{day,quote:{price:150,sessionDate:session}}};
 assert.equal(resolvedDailyClose({...params,valuation:earlier}).value,150);
});
