import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildDailyValuation,secValuationFacts,withPublishedPortfolioResearch} from '../cloudflare/portfolio-valuation.mjs';
import {collectPortfolioValuationRows,isPortfolioValuationSchedule,prepareMemberPortfolioValuationRows} from '../cloudflare/portfolio-valuation-collection.mjs';
import {collectPortfolioValuations} from '../cloudflare/portfolio-daily-collection.mjs';
import {loadTaiwanValuationEvidence,readTaiwanCloses,readTaiwanNavs,sitcaNavUrl,twseCloseUrl} from '../cloudflare/taiwan-valuation-evidence.mjs';
import {referencePriceState,resolvedDailyClose} from '../app/portfolio-action-view.mjs';

const day='2026-12-01', session='2026-11-30';
const cutoffAt='2026-12-01T09:00:00Z', deadlineAt='2026-12-01T10:30:00Z';
const receiptTiming={deadlineAt,savedAt:'2026-12-01T09:07:00Z',onTime:true};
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
const emptySubmissions={cik:1327811,name:'Workday',filings:{recent:{
 accessionNumber:[],form:[],filingDate:[],acceptanceDateTime:[],reportDate:[],items:[]
}}};
const secResponse=url=>Response.json(url.includes('/submissions/')?emptySubmissions:url.includes('company_tickers')?{}:report);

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

test('published Workday research is dated and supplies planning levels without a saved run or a trade signal',()=>{
 const fallback=withPublishedPortfolioResearch(null,'2026-12-02');
 assert.equal(fallback.run,null);
 const [row]=fallback.listings;
 assert.equal(row.publishedResearch,true);
 assert.equal(row.asOf,'2026-12-02');
 assert.equal(row.levels.firstBuy,165);
 assert.equal(row.quote,null);
 assert.equal(row.signal,'pending');
 assert.equal(withPublishedPortfolioResearch(null,'2026-12-01'),null);
 assert.equal(withPublishedPortfolioResearch(null,'2026-12-09'),null);
 const stored={day:'2026-12-02',listings:[{...row,publishedResearch:false}]};
 assert.equal(withPublishedPortfolioResearch(stored,stored.day),stored);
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

test('Qualcomm excludes the verified fiscal 2026 tax benefit or suspends the affected EPS basis',()=>{
 const annual='https://www.sec.gov/Archives/edgar/data/804328/000080432826000128/0000804328-26-000128-index.html';
 const facts={end:'2026-09-27',filed:'2026-11-04',latestUrl:annual,eps:12.70,growth:-.026,cashFlow:8e9};
 const args={listing:{market:'US',symbol:'QCOM',cik:'0000804328'},asOf:day,session,facts,quoteEvidence,
  quote:{price:170.73,sessionDate:session}};
 const normalized=buildDailyValuation(args);
 assert.equal(normalized.assumptions.baseEps,7.38);
 assert.ok(normalized.inputs.some(input=>input.key==='normalizedEps' && input.value===7.38));
 const unreconciled=buildDailyValuation({...args,facts:{...facts,eps:12.02}});
 assert.equal(unreconciled.signal,'pending');
 assert.ok(unreconciled.missing.includes('normalized-earnings'));
});

test('ETF thresholds require each of 20 finished sessions and label the price-distribution method',()=>{
 const sessions=Array.from({length:20},(_,index)=>`2026-11-${30-index}`);
 const history=sessions.map((session_date,index)=>({symbol:'XLE',session_date,close:100-index}));
 const args={listing:{market:'US',symbol:'XLE',family:'fund'},asOf:day,session,sessions,history,quoteEvidence,
  quote:{price:100,sessionDate:session}};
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
 const mismatch=buildDailyValuation({...args,quote:{price:105,sessionDate:session}});
 assert.deepEqual(mismatch.quote,{price:105,sessionDate:session});
 assert.equal(mismatch.signal,'pending');
 assert.equal(mismatch.levels,null);
 assert.ok(mismatch.missingDetails.some(gap=>gap.key==='fund-price-basis'));
 const adjustedOnly=buildDailyValuation({...args,quote:null});
 assert.equal(adjustedOnly.quote,null);
 assert.equal(adjustedOnly.signal,'pending');
});

test('only the 04:05 New York tick runs across both daylight-saving transitions',()=>{
 for (const [date,expected] of [
  ['2026-03-07','09:05'],['2026-03-08','08:05'],['2026-10-31','08:05'],['2026-11-01','09:05']
 ]) {
  for (const time of ['08:05','09:05','10:05']) {
   assert.equal(isPortfolioValuationSchedule(new Date(`${date}T${time}:00Z`)),time===expected);
  }
 }
 assert.equal(isPortfolioValuationSchedule(NaN),false);
});

test('collector persists every scoped row and passes only public filing keys to SEC',async()=>{
 const calls=[];
 const now=new Date('2026-12-01T09:05:00Z');
 const marketScope={day,session,cutoff_at:cutoffAt,deadline_at:deadlineAt,sessions:[session],
  listings:[{market:'US',symbol:'WDAY'},{market:'TW',symbol:'2330'}],
  quotes:[{symbol:'WDAY',session_date:session,close:177.6}],sources:{}};
 const response=await collectPortfolioValuationRows({now,call:async (name,args)=>{
  if (name==='portfolio_valuation_scope') return marketScope;
  assert.equal(name,'portfolio_valuation_collect');
  assert.equal(args.p_rows.length,2);
  assert.deepEqual(args.p_rows.map(row=>[row.symbol,row.status]),[['WDAY','ready'],['2330','insufficient']]);
  return {day,session,saved:2,ready:1,insufficient:1,withCurrentQuotes:1,...receiptTiming};
 },fetcher:async url=>{calls.push(url); return secResponse(url);},pause:async()=>{}});
 assert.equal(response.status,'partial');
 assert.equal(response.written,2);
 assert.equal(response.session,session);
 assert.deepEqual(calls.filter(url=>url.includes('sec.gov')),['https://www.sec.gov/files/company_tickers.json','https://data.sec.gov/api/xbrl/companyfacts/CIK0001327811.json',
  'https://data.sec.gov/submissions/CIK0001327811.json']);
 assert.equal(calls.filter(url=>url.includes('twse.com.tw')).length,1);
});

test('daily collection keeps unadjusted quote authority separate from adjusted ETF history',async()=>{
 const sessions=Array.from({length:20},(_,index)=>`2026-11-${30-index}`);
 const now=new Date('2026-12-01T09:05:00Z');
 const requests=[];
 const result=await collectPortfolioValuationRows({
  now,fetcher:async url=>secResponse(url),
  call:async (name,args)=>{
   if(name==='portfolio_valuation_scope') return {day,session,cutoff_at:cutoffAt,deadline_at:deadlineAt,sessions,
    listings:[{market:'US',symbol:'WDAY'},{market:'US',symbol:'XLE'}],
    quotes:[{symbol:'WDAY',session_date:session,close:177.6}],sources:{}};
   assert.equal(name,'portfolio_valuation_collect');
   const [wday,xle]=args.p_rows;
   assert.equal(wday.quote,null);
   assert.equal(wday.signal,'pending');
   assert.ok(wday.missing.includes('close-conflict'));
   assert.deepEqual(xle.quote,{price:105,sessionDate:session});
   assert.equal(xle.signal,'pending');
   assert.ok(xle.missing.includes('fund-price-basis'));
   return {day,session,saved:2,ready:1,withCurrentQuotes:1,insufficient:1,...receiptTiming};
  },
  loadCloses:async (sessionDate,symbols,adjustSplits)=>{
   requests.push({sessionDate,symbols,adjustSplits});
   if(adjustSplits) return [{symbol:'XLE',session_date:sessionDate,close:100-sessions.indexOf(sessionDate)}];
   return [{symbol:'WDAY',session_date:session,close:179},{symbol:'XLE',session_date:session,close:105}];
  }
 });
 assert.equal(result.status,'partial');
 assert.equal(result.closeConflicts,1);
 assert.equal(requests.filter(row=>row.adjustSplits).length,20);
 assert.deepEqual(requests.filter(row=>!row.adjustSplits),[{sessionDate:session,symbols:['WDAY','XLE'],adjustSplits:false}]);
});

test('readback must prove scoped persistence for the scheduled day and completed trading session',async()=>{
 const now=new Date('2026-12-01T09:05:00Z');
 const scope={day,session,cutoff_at:cutoffAt,deadline_at:deadlineAt,sessions:[session],listings:[{market:'US',symbol:'WDAY'}],
  quotes:[{symbol:'WDAY',session_date:session,close:177.6}],sources:{}};
 const valid={day,session,saved:0,ready:1,withCurrentQuotes:1,insufficient:0,...receiptTiming};
 const run=(receipt,schedule=now)=>collectPortfolioValuationRows({now:schedule,fetcher:async url=>secResponse(url),
  call:async name=>name==='portfolio_valuation_scope'?scope:receipt});
 const onTime=await run(valid);
 assert.equal(onTime.status,'complete'); // zero writes is a verified replay because the requested listing already exists
 assert.equal(onTime.onTime,true);
 const late=await run({...valid,savedAt:'2026-12-01T10:31:00Z',onTime:false});
 assert.equal(late.status,'complete');
 assert.equal(late.onTime,false);
 for(const receipt of [
  {...valid,day:'2026-11-30'},{...valid,session:'2026-11-27'},{...valid,ready:0},
  {...valid,deadlineAt:'2026-12-01T11:30:00Z'},{...valid,savedAt:'2026-12-01T10:31:00Z'},null
 ]){
  await assert.rejects(run(receipt),/valuation-receipt/);
 }
 await assert.rejects(run(valid,new Date('2026-12-02T09:05:00Z')),/valuation-day/);
 assert.deepEqual(await run(valid,new Date('2026-12-01T08:59:00Z')),{status:'before-cutoff',day,session});
 assert.deepEqual(await collectPortfolioValuations({}),{
  status:'awaiting-configuration',missing:['database-url','database-writer','licensed-market-data']
 });
});

test('scheduled valuation resumes bounded batches and verifies all identities were stored',async()=>{
 const now=new Date('2026-12-01T09:05:00Z');
 const listings=Array.from({length:19},(_,i)=>({market:'TW',symbol:String(2300+i)}));
 const scope={day,session,cutoff_at:cutoffAt,deadline_at:deadlineAt,sessions:[session],listings,quotes:[],sources:{}};
 const stored=new Set();
 let discardLastWrite=false;
 const expectedBatchSizes=[];
 const call=async(name,args)=>{
  if(name==='portfolio_valuation_scope')return scope;
  if(name==='portfolio_valuation_readback') {
   assert.deepEqual(args.p_listings,listings);
   return {day,session,stored:stored.size,ready:0,withCurrentQuotes:0,insufficient:stored.size,usable:0,
    onTime:stored.size,usableOnTime:0,deadlineAt,savedAt:stored.size?receiptTiming.savedAt:null,retryListings:[],
    missingListings:listings.filter(item=>!stored.has(item.symbol))};
  }
  assert.equal(name,'portfolio_valuation_collect');
  expectedBatchSizes.push(args.p_rows.length);
  if(!discardLastWrite)for(const item of args.p_rows)stored.add(item.symbol);
  return {day,session,saved:args.p_rows.length,ready:0,withCurrentQuotes:0,insufficient:args.p_rows.length,...receiptTiming};
 };
 const run=()=>collectPortfolioValuationRows({call,now,batchSize:18,fetcher:async()=>Response.json({}),pause:async()=>{}});
 const first=await run();
 assert.equal(first.readBack,true);
 assert.equal(first.written,18);
 assert.equal(first.remaining,1);
 assert.equal(first.status,'partial');
 discardLastWrite=true;
 await assert.rejects(run(),/valuation-readback/);
 discardLastWrite=false;
 const next=await run();
 assert.equal(next.written,1);
 assert.equal(next.remaining,0);
 assert.equal(next.onTimeListings,19);
 assert.equal(next.usableOnTimeListings,0);
 assert.equal(next.onTime,false);
 const noMore=await run();
 assert.equal(noMore.written,0);
 assert.equal(noMore.usable,0);
 assert.deepEqual(expectedBatchSizes,[18,1,1]);
});

const localCloses=[
 {Date:'1151204',Code:'0050',ClosingPrice:'96.40'},
 {Date:'1151204',Code:'006208',ClosingPrice:'217.30'},
 {Date:'1151204',Code:'2330',ClosingPrice:'1,490.00'},
];
const localNavs='\uFEFF日期,基金名稱,基金淨值,幣別,受益憑證代號\r\n'+
 '20261203,元大台灣卓越50基金,97.12,TWD,0050\r\n20261204,"基金,名稱",96.44,TWD,0050\r\n'+
 '20261204,富邦台灣釆吉50基金,216.99,TWD,006208\r\n20261204,異幣別,500,USD,0050';
const taiwanCalendar={stat:'ok',queryYear:2026,title:'115 年市場開休市日期',data:[
 ['2026-01-01','中華民國開國紀念日','依規定放假1日。'],['2026-12-25','行憲紀念日','依規定放假1日。']
]};
const taiwanFetcher=(closes=localCloses,navs=localNavs)=>async url=>{
 if(url===twseCloseUrl)return Response.json(closes);
 if(url===sitcaNavUrl)return new Response(navs);
 assert.match(url,/twse\.com\.tw\/rwd\/zh\/holidaySchedule\/holidaySchedule/);
 return Response.json(taiwanCalendar);
};

test('Taiwan close and NAV sources reject stale data and conflicting duplicate values',()=>{
 const funds=new Set(['0050','006208']);
 assert.deepEqual([...readTaiwanCloses(localCloses,funds,'2026-12-04')],[['0050',96.4],['006208',217.3]]);
 assert.equal(readTaiwanCloses([...localCloses,{...localCloses[0],ClosingPrice:'96.41'}],funds,'2026-12-04').get('0050'),null);
 assert.equal(readTaiwanCloses(localCloses,funds,'2026-12-07').size,0);
 assert.deepEqual([...readTaiwanNavs(localNavs,funds,'2026-12-04')],[['0050',96.44],['006208',216.99]]);
 assert.equal(readTaiwanNavs(localNavs+'\n20261204,有衝突,217,TWD,006208',funds,'2026-12-04').get('006208'),null);
 assert.equal(readTaiwanNavs(localNavs,funds,'2026-12-07').size,0);
});

test('Taiwan uses the latest completed official trading day including weekends and holidays',async()=>{
 const listings=[{market:'TW',symbol:'0050'}];
 for (const [at,localDay] of [['2026-12-04T04:00:00Z','2026-12-03'],['2026-12-04T08:00:00Z','2026-12-04'],
  ['2026-12-05T09:05:00Z','2026-12-04'],['2026-12-25T09:05:00Z','2026-12-24']]) {
  const evidence=await loadTaiwanValuationEvidence(taiwanFetcher(),new Date(at),listings);
  assert.equal(evidence.session,localDay);
  assert.equal(evidence.closes.has('0050'),localDay==='2026-12-04');
 }
 const noCalendar=await loadTaiwanValuationEvidence(async()=>new Response('',{status:503}),new Date('2026-12-04T09:05:00Z'),listings);
 assert.equal(noCalendar.session,null);
 assert.equal(noCalendar.closes.size,0);
});

test('Taiwan ETF NAV evidence becomes readable without generating a price target or forwarding US dates',async()=>{
 const day='2026-12-04',session='2026-12-03';
 const now=new Date(day+'T09:05:00Z'),cutoff_at=day+'T09:00:00Z',deadline_at=day+'T10:30:00Z';
 const listings=['0050','006208'].map(symbol=>({market:'TW',symbol}));
 const probe=async fetcher=>{
  let records;
  const result=await collectPortfolioValuationRows({now,fetcher,call:async(name,args)=>{
   if(name==='portfolio_valuation_scope')return {day,session,sessions:[session],listings,cutoff_at,deadline_at};
   records=args.p_rows;
   const ready=records.filter(row=>row.status==='ready').length;
   return {day,session,saved:2,ready,insufficient:2-ready,withCurrentQuotes:2,savedAt:now.toISOString(),deadlineAt:deadline_at,onTime:true};
  }});
  return {result,records};
 };
 const {result,records}=await probe(taiwanFetcher());
 assert.equal(result.status,'complete');
 assert.deepEqual(records.map(row=>[row.marketSession,row.quote.price,row.inputs.map(input=>input.value),row.levels,row.signal]),[
  [day,96.4,[96.44,-.04],null,'pending'],[day,217.3,[216.99,.14],null,'pending'],
 ]);
 const unavailable=await probe(taiwanFetcher(localCloses,'日期,基金淨值,幣別,受益憑證代號\n20261203,217,TWD,006208'));
 assert.equal(unavailable.result.onTime,false);
 assert.deepEqual(unavailable.records.map(row=>[row.quote.price,row.missing]),[[96.4,['tw-fund-nav']],[217.3,['tw-fund-nav']]]);
 const valuation=records[0];
 assert.equal(resolvedDailyClose({market:'TW',symbol:'0050',day,session,valuation}),null);
 assert.deepEqual(resolvedDailyClose({market:'TW',symbol:'0050',day,session:day,valuation}),{
  value:96.4,session_date:day,currency:'TWD',source:'valuation-research',
 });
 assert.equal(referencePriceState({date:day,source:'manual'},{market:'TW',today:day,expectedSession:day}),'saved');
});

test('valuation batches retry recoverable rows, reserve capacity for new holdings, and stop at the deadline',async()=>{
 const day='2026-12-04',session='2026-12-03',cutoff_at=day+'T09:00:00Z',deadline_at=day+'T10:30:00Z';
 const listings=[{market:'TW',symbol:'2330',priority:2},{market:'TW',symbol:'0050',priority:0},
  {market:'TW',symbol:'006208',priority:0},{market:'TW',symbol:'2317',priority:1}];
 const states=new Map([['0050','insufficient']]);
 const picked=[];
 const run=at=>collectPortfolioValuationRows({now:new Date(day+'T'+at+'Z'),fetcher:taiwanFetcher(),batchSize:2,
  call:async(name,args)=>{
   if(name==='portfolio_valuation_scope')return {day,session,sessions:[session],cutoff_at,deadline_at,listings};
   const ready=()=>[...states.values()].filter(value=>value==='ready').length;
   if(name==='portfolio_valuation_readback')return {day,session,deadlineAt:deadline_at,savedAt:cutoff_at,
    stored:states.size,ready:ready(),withCurrentQuotes:ready(),usable:ready(),onTime:states.size,usableOnTime:ready(),
    insufficient:states.size-ready(),missingListings:listings.filter(row=>!states.has(row.symbol)),
    retryListings:states.get('0050')==='insufficient'?[{market:'TW',symbol:'0050',attempts:1,reasons:['tw-fund-nav']}]:[]};
   picked.push(args.p_rows.map(row=>row.symbol));
   for(const row of args.p_rows)states.set(row.symbol,row.status);
   return {day,session,saved:args.p_rows.length,ready:ready(),withCurrentQuotes:ready(),insufficient:0,
    savedAt:cutoff_at,deadlineAt:deadline_at,onTime:true};
  }});
 const first=await run('09:15:00');
 assert.deepEqual(picked,[['0050','006208']]);
 assert.equal(first.usableOnTimeListings,2);
 assert.equal(first.remaining,2);
 assert.equal(first.onTime,false);
 const after=await run('10:30:05');
 assert.equal(after.expired,true);
 assert.equal(after.remaining,2);
 assert.equal(picked.length,1);
});

test('owner valuation prepares exact-session sourced closes separately from shared collection',async()=>{
 const now=new Date('2026-12-01T09:05:00Z');
 const source=(url,date=session)=>({kind:'market',date,title:'Saved research close',url});
 const evidence=[
  source('https://first.example/WDAY/history'),
  source('https://second.example/WDAY/history')
 ];
 const observation=(symbol,close,sources=evidence,date=session)=>({symbol,price:{session_date:date,close},sources});
 const scope={day,session,sessions:[session],listings:[{market:'US',symbol:'WDAY'},{market:'US',symbol:'XLE'}],
  quoteObservations:[observation('WDAY',155),observation('XLE',105),observation('XLE',101,[...evidence],'2026-11-27'),
   observation('UNLISTED',7)]};
 const providers=[];
 const result=await prepareMemberPortfolioValuationRows({scope,now,fetcher:async url=>{
  providers.push(new URL(url).hostname);
  return secResponse(url);
 }});
 const [stock,fund]=result.rows;
 assert.deepEqual({status:result.status,listings:result.listings,ready:result.ready,insufficient:result.insufficient,
  withCurrentQuotes:result.withCurrentQuotes,closeConflicts:result.closeConflicts,secFactsFailed:result.secFactsFailed,
  secSubmissionsFailed:result.secSubmissionsFailed},
 {status:'partial',listings:2,ready:1,insufficient:1,withCurrentQuotes:2,closeConflicts:0,secFactsFailed:0,secSubmissionsFailed:0});
 assert.deepEqual(stock.quote,{price:155,sessionDate:session});
 assert.equal(stock.signal,'add');
 assert.deepEqual(stock.evidence.filter(row=>row.kind==='market'),evidence);
 assert.deepEqual(fund.quote,{price:105,sessionDate:session});
 assert.equal(fund.signal,'pending');
 assert.deepEqual(fund.missing,['fund-history']);
 assert.deepEqual([...new Set(providers)],['www.sec.gov','data.sec.gov']);
});

test('owner valuation never promotes stale, uncorroborated or conflicting prices into a signal',async()=>{
 const now=new Date('2026-12-01T09:05:00Z');
 const source=(url,date=session)=>({kind:'market',date,title:'Saved research close',url});
 const first=source('https://first.example/WDAY/history');
 const second=source('https://second.example/WDAY/history');
 const observation=(close,sources,date=session)=>({symbol:'WDAY',price:{session_date:date,close},sources});
 const scope={day,session,sessions:[session],listings:[{market:'US',symbol:'WDAY'}]};
 const run=quoteObservations=>prepareMemberPortfolioValuationRows({scope:{...scope,quoteObservations},now,
  fetcher:async url=>secResponse(url)});
 for (const quoteObservations of [
  [observation(155,[first])],
  [observation(155,[first,source('https://www.first.example/WDAY/other')])],
  [observation(155,[first,source(second.url,'2026-11-27')])],
  [observation(155,[first,source('http://second.example/WDAY/history')])],
  [observation(155,[first,source('https://untrusted@second.example/WDAY/history')])],
  [observation(155,[first,second],'2026-11-27')]
 ]) {
  const result=await run(quoteObservations);
  assert.equal(result.withCurrentQuotes,0);
  assert.equal(result.closeConflicts,0);
  assert.deepEqual(result.rows[0].missing,['latest-close']);
  assert.equal(result.rows[0].signal,'pending');
  assert.ok(result.rows[0].levels);
 }
 const result=await run([observation(155,[first,second]),observation(154.99,[first,second])]);
 assert.equal(result.closeConflicts,1);
 assert.equal(result.withCurrentQuotes,0);
 assert.deepEqual(result.rows[0].missing,['close-conflict']);
 assert.equal(result.rows[0].signal,'pending');
});

test('verified SEC earnings accepted before cutoff supersede older inputs and merge with the existing archive',async()=>{
 const now=new Date('2026-12-01T09:05:00Z');
 const beforeUrl='https://www.sec.gov/Archives/edgar/data/1327811/000132781126000070/0001327811-26-000070-index.htm';
 const lateUrl='https://www.sec.gov/Archives/edgar/data/1327811/000132781126000071/0001327811-26-000071-index.htm';
 const archiveUrl='https://www.sec.gov/Archives/edgar/data/1327811/000132781126000061/0001327811-26-000061-index.html';
 const scope={day,session,cutoff_at:cutoffAt,deadline_at:deadlineAt,sessions:[session],listings:[{market:'US',symbol:'WDAY'}],
  quotes:[{symbol:'WDAY',session_date:session,close:173.2}],sources:{'US:WDAY':[
   {url:beforeUrl+'l',date:'2026-11-30',title:'Archived copy',kind:'filing',earnings:true},
   {url:archiveUrl,date:'2026-11-28',title:'Existing archived notice',kind:'filing'}
  ]}};
 const submissions=structuredClone(emptySubmissions);
 submissions.filings.recent={
  accessionNumber:['0001327811-26-000071','0001327811-26-000070'],form:['8-K','8-K/A'],
  filingDate:['2026-12-01','2026-11-30'],acceptanceDateTime:['2026-12-01T11:00:00.000Z','2026-11-30T21:05:00.000Z'],
  reportDate:['2026-11-30','2026-10-31'],items:['2.02,9.01','2.02,9.01']
 };
 let row;
 const run=fetcher=>collectPortfolioValuationRows({now,fetcher,call:async (name,args)=>{
  if(name==='portfolio_valuation_scope') return scope;
  [row]=args.p_rows;
  return {day,session,saved:1,ready:0,withCurrentQuotes:1,insufficient:1,...receiptTiming};
 }});
 const receipt=await run(async url=>url.includes('/submissions/')?Response.json(submissions):secResponse(url));
 assert.equal(receipt.secSubmissionsFailed,0);
 assert.equal(row.signal,'pending');
 assert.equal(row.status,'insufficient');
 assert.ok(row.missing.includes('new-results'));
 assert.deepEqual(row.evidence.filter(source=>source.url===beforeUrl),[{kind:'filing',earnings:true,url:beforeUrl,date:'2026-11-30',
  title:'Workday disclosed results of operations (SEC Form 8-K/A)',acceptedAt:'2026-11-30T21:05:00.000Z'}]);
 assert.ok(row.evidence.some(source=>source.url===archiveUrl));
 assert.ok(!row.evidence.some(source=>source.url===beforeUrl+'l'));
 assert.ok(!row.evidence.some(source=>source.url===lateUrl));
 const unavailable=await run(async url=>url.includes('/submissions/')?new Response('',{status:503}):secResponse(url));
 assert.equal(unavailable.secSubmissionsFailed,1);
 assert.equal(row.signal,'pending');
 assert.ok(row.missingDetails.some(gap=>gap.key==='earnings-source'));
 assert.equal(row.quote.price,173.2);
});
