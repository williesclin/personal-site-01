import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildDailyValuation,secValuationFacts} from '../cloudflare/portfolio-valuation.mjs';
import {collectPortfolioValuationRows} from '../cloudflare/portfolio-valuation-collection.mjs';

const day='2026-12-01', session='2026-11-30';
const workday={market:'US',symbol:'WDAY',cik:'0001327811'};
const closeSource={kind:'market',date:session,title:'Verified exchange close',url:'https://exchange.example/session'};
const quoteEvidence=[closeSource];

function durationFacts(current,annual,previous) {
 return [
  {start:'2026-02-01',end:'2026-10-31',filed:'2026-11-25',accn:'0001327811-26-000058',form:'10-Q',val:current},
  {start:'2025-02-01',end:'2026-01-31',filed:'2026-02-25',accn:'0001327811-26-000011',form:'10-K',val:annual},
  {start:'2025-02-01',end:'2025-10-31',filed:'2025-11-25',accn:'0001327811-25-000052',form:'10-Q',val:previous},
 ];
}

const unit=(values,key='USD')=>({units:{[key]:durationFacts(...values)}});
const report={cik:1327811,facts:{'us-gaap':{
 Revenues:unit([9e9,10e9,8e9]),
 EarningsPerShareDiluted:unit([4.2,5,3.9],'USD/shares'),
 NetCashProvidedByUsedInOperatingActivities:unit([2.1e9,2.5e9,1.9e9]),
 PaymentsToAcquirePropertyPlantAndEquipment:unit([.5e9,.7e9,.4e9]),
 WeightedAverageNumberOfDilutedSharesOutstanding:unit([250e6,249e6,248e6],'shares')
}}};

test('Workday retains dated, separately sourced research assumptions and requires a fresh session for today’s signal',()=>{
 const analysis=buildDailyValuation({listing:workday,asOf:day,session,quote:{price:177.6,sessionDate:session},quoteEvidence});
 assert.deepEqual(analysis.levels,{firstBuy:165,add:155,deepBuy:145,trim:215,trimUpper:230,reentry:165});
 assert.deepEqual(analysis.forecast.map(row=>row.year),[2028,2029,2030]);
 assert.equal(analysis.signal,'wait');
 assert.equal(analysis.financialPeriod,'2026-10-31');
 assert.ok(analysis.evidence.filter(source=>source.kind!=='market').length>=3);
 assert.deepEqual(analysis.evidence.find(source=>source.kind==='market'),closeSource);
 const stale=buildDailyValuation({listing:workday,asOf:day,session,quote:{price:155,sessionDate:'2026-11-27'},quoteEvidence});
 assert.equal(stale.signal,'pending');
 assert.equal(stale.quote,null);
 assert.ok(stale.missing.includes('latest-close'));
 const unsourced=buildDailyValuation({listing:workday,asOf:day,session,quote:{price:155,sessionDate:session}});
 assert.equal(unsourced.signal,'pending');
 assert.equal(unsourced.quote,null);
 assert.ok(unsourced.levels);
 const superseded=buildDailyValuation({listing:workday,asOf:day,session,filings:[{earnings:true,date:'2026-11-30'}]});
 assert.equal(superseded.status,'insufficient');
 assert.equal(superseded.levels,null);
});

test('SEC inputs reconcile annual and comparable YTD reports, with dated evidence and no look-ahead',()=>{
 report.facts['us-gaap'].Revenues.units.USD.push({start:'2026-02-01',end:'2026-10-31',filed:day,
  accn:'0001327811-26-000099',form:'10-Q/A',val:20e9});
 const facts=secValuationFacts(report,workday.cik,day);
 assert.equal(facts.end,'2026-10-31');
 assert.equal(facts.filed,'2026-11-25');
 assert.ok(Math.abs(facts.eps-5.3)<1e-8);
 assert.equal(facts.growth,.125);
 assert.equal(facts.cashFlow,1.9e9);
 assert.equal(facts.inputs.find(input=>input.key==='operatingCashFlow').value,2.7e9);
 assert.equal(facts.inputs.find(input=>input.key==='capitalExpenditure').value,800e6);
 const old=buildDailyValuation({listing:{...workday,symbol:'AMZN'},asOf:day,session,facts,
  filings:[{earnings:true,date:'2026-11-30'}]});
 assert.equal(old.status,'insufficient');
 assert.ok(old.missing.includes('new-results'));
 const losses=buildDailyValuation({listing:{...workday,symbol:'AMZN'},asOf:day,session,facts:{...facts,eps:-1}});
 assert.equal(losses.status,'insufficient');
 assert.ok(losses.missing.includes('profitable-eps'));
 const rounded=buildDailyValuation({listing:{...workday,symbol:'AMZN'},asOf:day,session,facts:{...facts,eps:.001}});
 assert.equal(rounded.status,'insufficient');
 assert.ok(rounded.missing.includes('model-suitability'));
});

test('ETF thresholds require each of 20 finished sessions and label the price-distribution method',()=>{
 const sessions=Array.from({length:20},(_,index)=>`2026-11-${30-index}`);
 const history=sessions.map((session_date,index)=>({symbol:'XLE',session_date,close:100-index}));
 const args={listing:{market:'US',symbol:'XLE',family:'fund'},asOf:day,session,sessions,history,quoteEvidence};
 const full=buildDailyValuation(args);
 assert.equal(full.method,'fund-market-range');
 assert.equal(full.forecast.length,0);
 assert.equal(full.quote.price,100);
 assert.equal(full.signal,'trim');
 assert.equal(full.inputs[0].url,closeSource.url);
 const partial=buildDailyValuation({...args,history:history.slice(1)});
 assert.equal(partial.status,'insufficient');
 assert.ok(partial.missing.includes('fund-history'));
 assert.equal(partial.levels,null);
});

test('collector persists every scoped row and passes only public filing keys to SEC',async()=>{
 const calls=[];
 const now=new Date('2026-12-01T10:05:00Z');
 const marketScope={day,session,cutoff_at:'2026-12-01T10:00:00Z',sessions:[session],
  listings:[{market:'US',symbol:'WDAY'},{market:'TW',symbol:'2330'}],
  quotes:[{symbol:'WDAY',session_date:session,close:177.6}],sources:{}};
 const response=await collectPortfolioValuationRows({now,call:async (name,args)=>{
  if (name==='portfolio_valuation_scope') return marketScope;
  assert.equal(name,'portfolio_valuation_collect');
  assert.equal(args.p_rows.length,2);
  assert.deepEqual(args.p_rows.map(row=>[row.symbol,row.status]),[['WDAY','ready'],['2330','insufficient']]);
  return {ready:1,insufficient:1,withCurrentQuotes:1};
 },fetcher:async url=>{calls.push(url); return new Response(JSON.stringify(url.includes('company_tickers')?{}:report));},pause:async()=>{}});
 assert.equal(response.status,'partial');
 assert.deepEqual(calls,['https://www.sec.gov/files/company_tickers.json','https://data.sec.gov/api/xbrl/companyfacts/CIK0001327811.json']);
});
