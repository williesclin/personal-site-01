import assert from 'node:assert/strict';
import test from 'node:test';
import {scenarioSummary} from '../app/asset-scenarios.mjs';
const day='2026-12-31';
const listing={symbol:'AAA',market:'US',currency:'USD',asOf:day,persisted:true,status:'ready',
 scenarios:{bear:80,base:100,bull:120},quote:{sessionDate:day,price:60},
 levels:{firstBuy:80,add:70,deepBuy:60,trim:108,trimUpper:112,reentry:85}};
const summarize=(rows,feed=null,date=day)=>scenarioSummary({valuationStatus:'available',expected_session:day,
 valuations:{day,marketSessions:{US:day,TW:day},listings:rows,run:{savedAt:day+'T12:00:00Z'}}},feed,'US','AAA',date);
test('only display this listing and three scenario denominators',()=>{
 const x=summarize([listing,{...listing,symbol:'XYZ',privateValue:999}]);
 assert.deepEqual(x.gaps,[25,40,50]);assert.deepEqual(x.levels,[80,100,120]);assert.equal(x.price,60);
 assert.ok(!JSON.stringify(x).includes('XYZ'));
});
test('unpriced models may show values, never discounts',()=>{
 const x=summarize([{...listing,quote:null}]);
 assert.deepEqual(x.levels,[80,100,120]);assert.equal(x.gaps,null);assert.equal(x.state,'price');
});
test('reject stale dates, duplicates, other listings and conflicting closes',()=>{
 assert.equal(summarize([listing],null,'2027-01-01').state,'batch');
 assert.equal(summarize([listing,listing]).state,'duplicate');
 assert.equal(summarize([{...listing,market:'TW'}]).state,'absent');
 const feed={day,sessions:{US:day},archived:true,rows:[{market:'US',symbol:'AAA',venue:'market-data-commercial',session:day,close:61,name:'Test'}]};
 assert.equal(summarize([listing],feed).state,'conflict');
});
test('Taiwan session stays tied to the instrument and never borrows the US close',()=>{
 const tw={...listing,market:'TW',symbol:'2330',currency:'TWD',marketSession:day};
 const journal={valuationStatus:'available',expected_session:'2026-12-30',valuations:{day,marketSessions:{TW:day,US:'2026-12-30'},listings:[tw,listing],run:{savedAt:day+'T12:00:00Z'}}};
 const a=scenarioSummary(journal,null,'TW','2330',day);
 assert.equal(a.state,'ready');assert.equal(a.currency,'TWD');assert.equal(a.session,day);
 const other=scenarioSummary(journal,null,'US','AAA',day);assert.equal(other.state,'stale');assert.equal(other.gaps,null);
});
