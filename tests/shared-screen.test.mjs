import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyMultiples,officialCsv,taiwanRows,screenCoverage,collectSharedCloses} from '../cloudflare/shared-screen.mjs';
import {sharedScreen,verifiedReview} from '../app/shared-screen.mjs';
import {screenRows} from '../app/value-screen.mjs';
const day='2026-12-26', session='2026-12-24', sessions={TW:session,US:session};
const tw=(Code='2330')=>({Date:'1151224',Code,Name:'試算公司',TradeVolume:'2,000',ClosingPrice:'1,205',HighestPrice:'1,208',LowestPrice:'1198'});
const otc={Date:'1151224',SecuritiesCompanyCode:'5483',CompanyName:'測試',Close:'45.3',High:'45.5',Low:'45.25',TradingShares:'15570'};
const US={market:'US',symbol:'AMZN',venue:'market-data-commercial',name:'AMZN',session,close:70};
const TW={market:'TW',symbol:'2330',venue:'TWSE',name:'試算公司',session,close:1205};
const v={market:'US',symbol:'AMZN',asOf:day,status:'ready',persisted:true,currency:'USD',marketSession:session,
 levels:{firstBuy:75,deepBuy:60,add:70,trim:110,trimUpper:120,reentry:78},scenarios:{base:100,bear:80,bull:115}};
function view(rows,options={},item=v,archived=true){
 const batch={day,marketSessions:sessions,listings:[item],run:{savedAt:day+'T00:00Z'}};
 const original=new Map([['US:AMZN',item]]);
 const result=sharedScreen({day,sessions,rows,archived},day,batch,original,session);
 const screen=screenRows({batch,day,usSession:session,values:result.resolved,shared:result.shared,held:new Set(),watch:new Set(),...options});
 return {...screen,...result};
}
test('TWSE and TPEx use their own native price, date and volume fields',()=>{
 assert.deepEqual(taiwanRows([tw(),tw('0050'),tw('006208'),tw('123456'),otc],session,'TWSE'),[{symbol:'2330',name:'試算公司',close:1205}]);
 assert.equal(taiwanRows([otc,tw()],session,'TPEx')[0].close,45.3);
 for(const change of [{ClosingPrice:'--'},{TradeVolume:'0'},{Date:'1151223'},{ClosingPrice:'999'},{HighestPrice:'1,000'},{Name:null}]){
  assert.equal(taiwanRows([{...tw(),...change}],session,'TWSE').length,0);
 }
 assert.equal(taiwanRows([tw(),tw(),{...tw(),ClosingPrice:'1206'}],session,'TWSE').length,0);
});
test('no positions, no watchlist, shared current close can match a persisted model only',()=>{
 const s=view([US,TW]);
 assert.equal(s.total,1);assert.equal(s.results.length,1);assert.equal(s.results[0].comparison.discount,30);
 assert.equal(v.quote,undefined);assert.equal(view([US],{kind:'bear'}).results.length,0);
 assert.equal(view([US],{scope:'outside'}).results.length,1);
 assert.equal(view([US],{scope:'held'}).results.length,0);
 assert.equal(view([US],{scope:'watch'}).results.length,0);
 assert.equal(view([US],{threshold:15}).results.length,1);
 assert.equal(view([{...US,close:86}],{threshold:15}).results.length,0);
});
test('bad basis, stale estimates, incorrect permissions or wrong currency cannot rank',()=>{
 for(const update of [{asOf:session},{persisted:false},{publishedResearch:true},{currency:'TWD'},{latestCheck:{day}},{missingDetails:[{key:'split-basis'}]},{status:'insufficient'},{quote:{price:64,sessionDate:'2026-12-23'}}]){
  assert.equal(view([US],{},{...v,...update}).results.length,0);
 }
 for(const update of [{close:0},{session:day},{venue:'manual'},{venue:'TWSE'},{lookupOnly:true},{close:Infinity}]){
  assert.equal(view([{...US,...update}]).results.length,0);
 }
 assert.equal(view([US],{},v,false).results.length,0);
});
test('duplicate and conflicting quotes never replace the member price',()=>{
 const personal={...v,quote:{price:62,sessionDate:session}};
 assert.equal(view([],{},personal).results.length,1);
 for(const source of [[US],[US,US]]){
  const s=view(source,{},personal);
  assert.equal(s.conflicts.size,1);assert.equal(s.results.length,0);
  assert.equal(personal.quote.price,62);
 }
});
test('lookup-only rows have independent coverage and are searchable by symbol and name',()=>{
 const r={...TW,lookupOnly:true};
 assert.equal(view([r],{kind:'closes',market:'TW'}).results.length,1);
 assert.equal(view([r],{query:'試算'}).priceOnly.length,1);
 assert.equal(view([r],{query:'2330.TW'}).results.length,0);
 assert.equal(view([r],{query:'2330.TW'}).priceOnly.length,1);
 assert.equal(view([r],{kind:'closes',market:'US'}).total,0);
});
test('AI lane requires a released rank, corresponding quote and horizon and no review warning',()=>{
 const review={version:'model-1',rank:1,horizon:60,risk:'clear'};
 const lane=review=>view([{...US,review}],{kind:'ai'}).results.length;
 assert.equal(lane(review),1);
 for(const r of [null,{...review,risk:'review'},{...review,rank:0},{...review,horizon:20},{...review,version:'!'}])assert.equal(lane(r),0);
 assert.equal(verifiedReview({...US,review},{price:79,session}),null);
});
test('verified cache preferred, one exchange failure does not erase the other',async()=>{
 const prices=Array.from({length:105},(_,i)=>tw(String(2100+i)));
 const saved={day,sessions,rows:[US]};
 let requests=0;
 const fetcher=async url=>{requests++;return url.includes('tpex')?new Response('',{status:503}):Response.json(prices)};
 const read=await screenCoverage(saved,day,sessions,fetcher);
 assert.equal(read.rows.length,106);assert.equal(requests,4);assert.equal(read.rows[2].lookupOnly,true);
 const again=await screenCoverage({...read,rows:read.rows.map(r=>({...r,lookupOnly:false}))},day,sessions,fetcher);
 assert.equal(requests,7);assert.equal(again.rows.length,106);
});
test('missing collector configuration results in no requests',async()=>{
 assert.equal((await collectSharedCloses({},new Date(),()=>{throw Error('unexpected')})).status,'disabled');
});
test('storage is isolated, scoped, immutable, member gated and starts in shadow',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/20261226123324_qpl_shared_screen.sql',import.meta.url),'utf8');
 assert.match(sql,/private\.verified_member\(\) is not true/);
 assert.match(sql,/private\.has_portfolio_research_access\(\) is not true/);
 assert.match(sql,/collector_internal\.dispatch\('portfolio_valuation_scope'/);
 assert.match(sql,/on conflict do nothing/);
 assert.match(sql,/a.approved_at<=now\(\)/);
 assert.doesNotMatch(sql,/from private\.portfolio_member_valuations|update private\.portfolio_|insert into private\.portfolio_/i);
});
test('TWSE multiples must match the close and session. They cannot establish an intrinsic discount',()=>{
 const header='日期,證券代號,收盤價,本益比,股價淨值比\n',line='20261224,2330,"1,205",12,1.50';
 const apply=csv=>{
  const seen=new Map([['TW:2330',{...TW,lookupOnly:true}]]);
  applyMultiples(header+csv,session,seen);
  return [...seen.values()];
 };
 assert.equal(view(apply(line),{kind:'multiples'}).results.length,1);
 assert.equal(view(apply(line)).results.length,0);
 for(const bad of [line.replace('12,1.','13,1.'),line.replace('1.50','1.51'),line.replace('205','206'),line.replace('1224','1223'),line+'\n'+line,line.replace('1.50','0')]){
  assert.equal(view(apply(bad),{kind:'multiples'}).results.length,0);
 }
});
test('official fallback CSV maps the named columns and normalizes the ROC date',()=>{
 const rows=officialCsv('資料日期,代號,名稱,收盤,最高,最低,成交股數\n115/12/24,5483,測試,45.3,45.5,45.25,"15,570"','TPEx');
 assert.deepEqual(taiwanRows(rows,session,'TPEx'),[{symbol:'5483',name:'測試',close:45.3}]);
 assert.deepEqual(officialCsv('代號,收盤\n2330,12','TWSE'),[]);
});

test('two-market nightly collection checks the prior open day, validates receipts and tolerates a retry',async()=>{
 const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_ANON_KEY:'stub',QPL_SHARED_VALUATION_COLLECTOR_TOKEN:'a'.repeat(64)};
 const prices=new Map(),requests=[];
 const http=async(url,init)=>{
  if(url.includes('holidaySchedule'))return Response.json({stat:'ok',title:'115 年市場開休市',queryYear:115,data:[['2026-12-25','紀念日','休市']]});
  if(url.startsWith(env.SUPABASE_URL+'/')){
   const {p_session,p_venue,p_rows}=JSON.parse(init.body);
   requests.push([p_session,p_venue,init.method,p_rows.length]);
   const before=prices.size;
   for(const p of p_rows)prices.set(p.symbol,p.close);
   return Response.json({session:p_session,venue:p_venue,added:prices.size-before,matched:p_rows.length});
  }
  assert.equal(init.headers['X-QPL-Collection-Token'],undefined);
  return Response.json(Array.from({length:150},(_,i)=>url.includes('tpex')?{...otc,SecuritiesCompanyCode:String(i+6000)}:tw(String(i+2000))));
 };
 for(const added of [150,0]){
  const run=await collectSharedCloses(env,new Date(day+'T09:35:00Z'),http);
  assert.equal(run.status,'verified');
  assert.deepEqual(run.receipts,['TWSE','TPEx'].map(venue=>({venue,added,matched:150})));
 }
 assert.equal(prices.size,300);
 assert.deepEqual(requests,['TWSE','TPEx','TWSE','TPEx'].map(v=>[session,v,'POST',150]));
});
