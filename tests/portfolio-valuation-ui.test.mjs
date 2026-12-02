import assert from 'node:assert/strict';
import test from 'node:test';
import {valuationAction,valuationReviewAction,valuationRunForDay,valuationWithConsistentClose} from '../app/portfolio-valuation-view.mjs';
import {capturedPriceRow,resolvedDailyClose} from '../app/portfolio-action-view.mjs';

const day='2026-12-02', session='2026-12-01';
const report={
 status:'ready',asOf:day,signal:'trim',quote:{price:150,sessionDate:session},
 levels:{deepBuy:145,add:155,firstBuy:165,trim:215,reentry:140}
};

test('the dashboard uses the receipt day from the top-level database result',()=>{
 const receipt={savedAt:'2026-12-02T10:05:00Z',listings:10,ready:8,withCurrentQuotes:6};
 assert.equal(valuationRunForDay({day,run:receipt},day),receipt);
 assert.equal(valuationRunForDay({day,run:receipt},'2026-12-03'),null);
 assert.equal(valuationRunForDay({day,run:null},day),null);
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
