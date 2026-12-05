import assert from 'node:assert/strict';
import test from 'node:test';
import {holdingDataCoverage, holdingDataHref, holdingMarketData, matchesHoldingDataFilter, positionMarketCloses, readHoldingDataFilter} from '../app/portfolio-action-view.mjs';
import {valuationRunForDay} from '../app/portfolio-valuation-view.mjs';

test('dashboard coverage links keep the locale and open the selected holdings data filter', () => {
 for (const [locale, filter] of [['zh-hant','close'],['en','valuation']]) {
  const target = new URL(holdingDataHref(locale,filter),'https://quantpathlabs.com');
  assert.equal(target.pathname,`/${locale}/`);
  assert.equal(target.hash,'#daily-action');
  assert.equal(target.searchParams.get('portfolioView'),'held');
  assert.equal(readHoldingDataFilter(target.search,target.hash),filter);
 }
});

test('the coverage filter only seeds the current holdings route', () => {
 assert.equal(readHoldingDataFilter('?portfolioView=held&portfolioData=close','#portfolio-history'),'all');
 assert.equal(readHoldingDataFilter('?portfolioView=watch&portfolioData=valuation','#daily-action'),'all');
 assert.equal(readHoldingDataFilter('?portfolioView=held&portfolioData=all','#daily-action'),'all');
 assert.equal(readHoldingDataFilter('?portfolioView=held&portfolioData=valuation&actionSymbol=MSFT&actionMarket=US','#daily-action'),'all');
});

test('coverage filters include only matching U.S. listings and preserve the all-listings reset', () => {
 const checked={close:'current',levels:'saved'};
 assert.equal(matchesHoldingDataFilter(checked,'close'),false);
 assert.equal(matchesHoldingDataFilter(checked,'valuation'),true);
 assert.equal(matchesHoldingDataFilter({close:'missing',levels:'current'},'valuation'),false);
 assert.equal(matchesHoldingDataFilter({close:'missing',levels:'current'},'close'),true);
 assert.equal(matchesHoldingDataFilter(undefined,'close'),false);
 assert.equal(matchesHoldingDataFilter(undefined,'valuation'),false);
 assert.equal(matchesHoldingDataFilter(undefined,'all'),true);
});

const day='2026-12-05', session='2026-12-04';
const listing={market:'US',symbol:'NVDA',day,session};
const receipt={savedAt:'2026-12-05T10:20:00.000Z'};
const report={market:listing.market,symbol:listing.symbol,asOf:day,persisted:true,
 status:'ready',quote:{price:150,sessionDate:session},
 levels:{deepBuy:110,add:120,firstBuy:130,trim:190,trimUpper:200,reentry:125},
 scenarios:{bear:140,base:160,bull:185}};

function classify(valuation, captured, references=[], run=receipt) {
 const resolved=holdingMarketData({...listing,captured,valuation});
 return holdingDataCoverage({...resolved,references,day,session,valuationRun:valuationRunForDay({day,run},day)});
}

test('target session coverage only counts verified, valid closing prices',()=>{
 assert.deepEqual(classify(undefined,undefined,[session]),{close:'reference',levels:'missing'});
 assert.deepEqual(classify(undefined,undefined,['2026-12-03']),{close:'saved',levels:'missing'});
 assert.deepEqual(classify(undefined,undefined,['not-a-date','2026-12-06']),{close:'missing',levels:'missing'});
 const close={value:150,currency:'USD',session_date:session,source:'Saved market feed'};
 assert.deepEqual(classify(undefined,{close},[session]),{close:'current',levels:'missing'});
 assert.deepEqual(classify(undefined,{close:{...close,currency:'TWD'}},[session]),{close:'reference',levels:'missing'});
 assert.equal(matchesHoldingDataFilter(classify(undefined,undefined,[session]),'close'),true);
});

test('a complete valuation requires a persisted current model, target close and dated receipt',()=>{
 const verified=classify(report);
 assert.deepEqual(verified,{close:'current',levels:'current'});
 assert.equal(matchesHoldingDataFilter(verified,'valuation'),false);
 assert.deepEqual(classify({...report,persisted:false},undefined,[session]),{close:'reference',levels:'reference'});
 assert.deepEqual(classify({...report,publishedResearch:true}),{close:'missing',levels:'reference'});
 assert.deepEqual(classify({...report,quote:null}),{close:'missing',levels:'reference'});
 assert.deepEqual(classify({...report,levels:{...report.levels,trimUpper:NaN}}),{close:'current',levels:'missing'});
 assert.deepEqual(classify({...report,scenarios:null}),{close:'current',levels:'missing'});
 assert.deepEqual(classify(report,undefined,[],{savedAt:'missing'}),{close:'current',levels:'reference'});
 assert.deepEqual(classify({...report,asOf:'2026-12-04',quote:{price:145,sessionDate:'2026-12-03'}}),{close:'saved',levels:'saved'});
});

test('a conflicting captured close still counts as a known price while valuation stays pending',()=>{
 const captured={close:{value:151,currency:'USD',session_date:session,source:'Saved market feed'}};
 const resolved=holdingMarketData({...listing,captured,valuation:report});
 assert.equal(resolved.quote,captured.close);
 assert.equal(resolved.valuation.quote,null);
 assert.equal(resolved.valuation.missingDetails[0].key,'close-conflict');
 assert.deepEqual(classify(report,captured),{close:'current',levels:'reference'});
});

test('portfolio results consume independently verified market prices without treating manual inputs as closes',()=>{
 const verified={price:150,date:session,source:'approved-market-feed'};
 const positions=[{market:'US',symbol:'MSFT',reference_price:250,price_date:session},
  {market:'US',symbol:'NVDA',market_reference:verified},
  {market:'US',symbol:'NVDA',market_reference:{...verified,date:'2026-12-03'}}];
 const closes=positionMarketCloses(positions);
 assert.equal(closes.has('US:MSFT'),false);
 const positionClose=closes.get('US:NVDA');
 const resolved=holdingMarketData({...listing,positionClose});
 assert.equal(resolved.quote.source,verified.source);
 assert.equal(holdingDataCoverage({...resolved,day,session,valuationRun:null}).close,'current');
});
