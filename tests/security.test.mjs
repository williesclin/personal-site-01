import assert from 'node:assert/strict';
import {handleApi} from '../cloudflare-dist/server/worker.js';
const env={SUPABASE_URL:'https://example.supabase.co',SUPABASE_ANON_KEY:'not-a-real-key',SITE_URL:'https://quantpathlabs.com'};
let calls=0;
const originalFetch=globalThis.fetch;
globalThis.fetch=async()=>{calls++;throw new Error('Unexpected outbound request');};
let r=await handleApi(new Request('https://quantpathlabs.com/api/session'),{});
assert.deepEqual(await r.json(),{configured:false,user:null});
r=await handleApi(new Request('https://quantpathlabs.com/api/data-status'),{});
const status=await r.json();
assert.deepEqual(status.usLottery.map(x=>x.game),['powerball','megamillions']);
assert.ok(status.usLottery.every(x=>x.count>0&&/^\d{4}-\d{2}-\d{2}T/.test(x.retrievedAt)&&/^\d{4}-\d{2}-\d{2}$/.test(x.coverageEnd)));
assert.equal(status.recoveryReadiness.ready,false);
assert.equal(status.recoveryReadiness.passed,1);
assert.equal(status.recoveryReadiness.total,6);
assert.doesNotMatch(JSON.stringify(status.recoveryReadiness),/supabase\.co|service[_-]?key/i);
r=await handleApi(new Request('https://quantpathlabs.com/api/workspace/record',{method:'POST',headers:{Origin:'https://evil.example'},body:'{}'}),env);assert.equal(r.status,403);
for(const path of ['members','workspace/run','workspace/publish-run','workspace/record']){
 r=await handleApi(new Request('https://quantpathlabs.com/api/'+path,{method:path==='members'?'GET':'POST',headers:{Origin:'https://quantpathlabs.com'},...(path==='members'?{}:{body:'{}'})}),env);assert.equal(r.status,401);
}
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio'),env);assert.equal(r.status,401);
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio-outlook'),env);assert.equal(r.status,401);
r=await handleApi(new Request('https://quantpathlabs.com/api/official-portfolio-outlook-feed?source=https://example.com/'),env);assert.equal(r.status,400);
r=await handleApi(new Request('https://quantpathlabs.com/api/official-portfolio-outlook-feed',{method:'POST',headers:{Origin:'https://quantpathlabs.com'},body:'{}'}),env);assert.equal(r.status,405);
for(const query of ['timeline=2026-10','market=US&symbol=AAPL&period=1M']){
 r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio-journal?'+query),env);assert.equal(r.status,401);
}
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio',{method:'POST',headers:{Origin:'https://unrelated.example'},body:'{}'}),env);assert.equal(r.status,403);
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio-ai',{method:'POST',headers:{Origin:'https://quantpathlabs.com'},body:'{}'}),env);assert.equal(r.status,401);
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio-openai'),env);assert.equal(r.status,401);
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio-openai',{method:'POST',headers:{Origin:'https://unrelated.example'},body:'{}'}),env);assert.equal(r.status,403);
r=await handleApi(new Request('https://quantpathlabs.com/api/news-follows'),env);assert.equal(r.status,401);
r=await handleApi(new Request('https://quantpathlabs.com/api/member-news-scope'),env);assert.equal(r.status,401);
r=await handleApi(new Request('https://quantpathlabs.com/api/member-news-evidence'),env);assert.equal(r.status,401);
r=await handleApi(new Request('https://quantpathlabs.com/api/admin-news-desk'),env);assert.equal(r.status,401);
r=await handleApi(new Request('https://quantpathlabs.com/api/news-follows',{method:'POST',headers:{Origin:'https://unrelated.example'},body:'{}'}),env);assert.equal(r.status,403);
assert.equal(calls,0);
globalThis.fetch=async(url)=>{calls++;if(String(url).endsWith('/auth/v1/user'))return Response.json({id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email:'member@example.com',email_confirmed_at:'2026-09-20'});if(String(url).includes('/profiles?'))return Response.json([{role:'member',monthly_budget:1000}]);throw new Error('Forbidden outbound call');};
r=await handleApi(new Request('https://quantpathlabs.com/api/workspace/publish-run',{method:'POST',headers:{Origin:'https://quantpathlabs.com',Cookie:'__Host-qpl_session=test'},body:JSON.stringify({id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'})}),env);assert.equal(r.status,403);assert.equal(calls,2);
r=await handleApi(new Request('https://quantpathlabs.com/api/admin-news-desk',{headers:{Cookie:'__Host-qpl_session=test'}}),env);
assert.equal(r.status,403);assert.equal(calls,4);
globalThis.fetch=async(url,options)=>{
 if(String(url).endsWith('/auth/v1/user'))return Response.json({id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email_confirmed_at:'2026-09-20'});
 if(String(url).includes('/profiles?'))return Response.json([{role:'member',monthly_budget:0}]);
 if(String(url).includes('/memberships?'))return Response.json([]);
 if(String(url).endsWith('/rpc/member_portfolio')){assert.equal(options.headers.Authorization,'Bearer test');return Response.json([]);}
 if(String(url).endsWith('/rpc/member_official_news_follows')){assert.equal(options.headers.Authorization,'Bearer test');return Response.json({symbols:['0050']});}
 if(String(url).endsWith('/rpc/change_member_portfolio')){
  assert.equal(options.headers.Authorization,'Bearer test');
  const data=JSON.parse(options.body);
  assert.equal(data.p_changes[0].symbol,'0050');
  assert.equal(data.p_changes[0].currency,'TWD');
  assert.equal(data.p_changes[0].user_id,undefined);
  return Response.json({status:'conflict',positions:[]});
 }
 throw new Error('Unexpected outbound request');
};
const portfolioHeaders={Origin:'https://quantpathlabs.com',Cookie:'__Host-qpl_session=test'};
r=await handleApi(new Request('https://quantpathlabs.com/api/member-news-scope?symbol=ignore&user_id=another',{headers:portfolioHeaders}),env);
assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('X-Robots-Tag'),'noindex');
assert.deepEqual(await r.json(),{listings:[{market:'TW',symbol:'0050',groups:['following']}],sources:{holdings:'available',following:'available',watch:'restricted',saved:'restricted',sold:'restricted'},researchAvailability:{savedReviews:'restricted',cachedJournal:'restricted'}});
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio',{headers:portfolioHeaders}),env);
assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.deepEqual((await r.json()).positions,[]);
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio-ai',{method:'POST',headers:portfolioHeaders,body:'{}'}),env);
assert.equal(r.status,403);assert.deepEqual(await r.json(),{status:'restricted',model:null});
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio',{method:'POST',headers:portfolioHeaders,body:JSON.stringify({operation:'save',changes:[{account:'Test',market:'TW',symbol:'0050.TW',quantity:'10',unit_cost:'50',user_id:'other'}]})}),env);
assert.equal(r.status,409);assert.equal((await r.json()).status,'conflict');
const credentialEnv={...env,PORTFOLIO_OPENAI_ENCRYPTION:'da'.repeat(32)};
const exampleKey='sk-proj-'+'synthetic_'.repeat(4);
const dateAroundNow=offset=>new Date(Date.now()+offset).toISOString();
const researchPlan={plan:'research',status:'active',period_start:dateAroundNow(-86400000),period_end:dateAroundNow(86400000)};
let memberPlan=null, memberRole='member', savedCiphertext='previous credential', memberReviewCalls=0, credentialRequests=0;
globalThis.fetch=async(url,options)=>{
 if(String(url).endsWith('/auth/v1/user'))return Response.json({id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email_confirmed_at:'2026-09-20'});
 if(String(url).includes('/profiles?'))return Response.json([{role:memberRole,monthly_budget:0}]);
 if(String(url).includes('/memberships?'))return memberPlan==='unavailable'?new Response(null,{status:503}):Response.json(memberPlan?[memberPlan]:[]);
 if(String(url).endsWith('/rpc/portfolio_outlook')){
  assert.equal(options.headers.Authorization,'Bearer test');
  assert.deepEqual(JSON.parse(options.body),{p_day:'2026-10-15'});
  return Response.json({day:'2026-10-15',events:[],sources:[],availableDays:[]});
 }
 if(String(url).endsWith('/rpc/portfolio_month_timeline')){
  assert.equal(options.headers.Authorization,'Bearer test');
  assert.deepEqual(JSON.parse(options.body),{p_month:'2026-10-01'});
  return Response.json({month:'2026-10',days:[]});
 }
 if(String(url).endsWith('/rpc/portfolio_instrument_timeline')){
  assert.equal(options.headers.Authorization,'Bearer test');
  assert.deepEqual(JSON.parse(options.body),{p_market:'US',p_symbol:'AAPL',p_period:'1M',p_through:'2026-10-15'});
  return Response.json({bars:[],references:[],trades:[],currency:'USD',through:'2026-10-15',from:'2026-09-15',sessions:[]});
 }
 if(String(url).endsWith('/rpc/member_portfolio'))return Response.json([{symbol:'AAPL',market:'US',account:'private-broker',quantity:77}]);
 if(String(url).includes('/research_state?')){assert.equal(options.headers.Authorization,'Bearer test');return Response.json([{payload:{watchlist:['MSFT']}}]);}
 if(String(url).endsWith('/rpc/portfolio_openai_connection')){
  credentialRequests++;
  assert.equal(options.headers.Authorization,'Bearer test');
  const change=JSON.parse(options.body);
  if(change.p_action==='save'){
   assert.deepEqual(Object.keys(change).sort(),['p_action','p_ciphertext']);
   assert.match(change.p_ciphertext,/^v1:/);assert.ok(!change.p_ciphertext.includes(exampleKey));savedCiphertext=change.p_ciphertext;
  }
  if(change.p_action==='remove')savedCiphertext='';
  if(change.p_action==='claim')return Response.json({status:'ready',envelope:savedCiphertext});
  return Response.json({status:savedCiphertext?'connected':'disconnected'});
 }
 if(String(url)==='https://api.openai.com/v1/responses'){
  memberReviewCalls++;
  assert.equal(options.headers.Authorization,`Bearer ${exampleKey}`);
  const input=JSON.parse(JSON.parse(options.body).input);
  assert.deepEqual(Object.keys(input).sort(),['asOf','market','symbol']);
  assert.ok(['AAPL','MSFT'].includes(input.symbol));
  return new Response(null,{status:429});
 }
 throw new Error('Unexpected outbound request');
};
const memberAction=(path,body)=>handleApi(new Request('https://quantpathlabs.com/api/'+path,{headers:portfolioHeaders,...(body?{method:'POST',body:JSON.stringify(body)}:{})}),credentialEnv);
let valuationProviderAvailable=true;
let tradeProviderAvailable=true,tradeReads=0;
const journalFixture={day:'2026-10-15',positions:[{symbol:'AAPL',quantity:1}],events:[]};
const savedValuations={day:journalFixture.day,run:null,listings:[]};
const tradeFills=[{event_id:'fixture-fill',account:'Test',symbol:'AAPL',action:'buy',note:'',
 execution_date:journalFixture.day,recorded_at:'2026-10-17T02:00:00Z',execution_quantity:1,execution_price:100}];

for(const plan of [null,{...researchPlan,period_end:dateAroundNow(-3600000)},{...researchPlan,status:'pending'}]){
 memberPlan=plan;
 r=await memberAction('portfolio');
 assert.equal(r.status,200);
 const data=await r.json();
 assert.deepEqual(data.ai,{status:'restricted',model:null});
 assert.equal(data.positions[0].quantity,77);
 assert.deepEqual(data.evidence,[]);
 assert.equal(data.officialNews,undefined);
 for(const [path,body] of [['portfolio-openai'],['portfolio-openai',{p_action:'save',key:exampleKey}],['portfolio-openai',{p_action:'remove'}],['portfolio-ai',{market:'US',symbol:'AAPL'}],['portfolio-journal?timeline=2026-10'],['portfolio-journal?market=US&symbol=AAPL&period=1M'],['portfolio-outlook']]){
  r=await memberAction(path,body);
  assert.equal(r.status,403);
  assert.deepEqual(await r.json(),{status:'restricted',model:null});
 }
}
memberPlan='unavailable';
r=await memberAction('portfolio');
assert.equal(r.status,200);
const unavailableMembership=await r.json();
assert.deepEqual(unavailableMembership.ai,{status:'membership-unavailable',model:null});
assert.equal(unavailableMembership.positions[0].quantity,77);
assert.deepEqual(unavailableMembership.evidence,[]);
assert.equal(unavailableMembership.officialNews,undefined);
for(const [path,body] of [['portfolio-openai'],['portfolio-ai',{market:'US',symbol:'AAPL'}],['portfolio-journal?timeline=2026-10'],
 ['portfolio-outlook'],['portfolio-research-edition']]){
 r=await memberAction(path,body);
 assert.equal(r.status,503);
 assert.match((await r.json()).error,/Membership access could not be checked/);
}
memberRole='admin';memberPlan=null;
r=await memberAction('portfolio-openai');assert.equal(r.status,403);
memberRole='member';
assert.equal(credentialRequests,0);assert.equal(memberReviewCalls,0);
assert.equal(savedCiphertext,'previous credential');

memberPlan=researchPlan;
const fetchMemberFixture=globalThis.fetch;
globalThis.fetch=async (url,options)=>{
 const path=new URL(url).pathname;
 if (path==='/rest/v1/rpc/portfolio_daily_board'||path==='/rest/v1/rpc/portfolio_daily_valuations') {
  assert.equal(options.headers.Authorization,'Bearer test');
  assert.ok([journalFixture.day,null].includes(JSON.parse(options.body).p_day));
  if (path.endsWith('portfolio_daily_board')) return Response.json(journalFixture);
  return valuationProviderAvailable?Response.json(savedValuations):new Response(null,{status:404});
 }
 if(path==='/rest/v1/rpc/portfolio_day_trade_fills'){
  tradeReads++;
  assert.equal(options.headers.Authorization,'Bearer test');
  assert.deepEqual(JSON.parse(options.body),{p_day:journalFixture.day});
  return tradeProviderAvailable?Response.json(tradeFills):new Response(null,{status:503});
 }
 return fetchMemberFixture(url,options);
};
r=await memberAction('portfolio-journal?day=2026-10-15&user_id=other');
assert.equal(r.status,200);
assert.deepEqual(await r.json(),{...journalFixture,valuations:savedValuations,valuationStatus:'available',tradeFills,tradeStatus:'available'});
valuationProviderAvailable=false;
r=await memberAction('portfolio-journal?day=2026-10-15');
assert.equal(r.status,200);
assert.deepEqual(await r.json(),{...journalFixture,valuations:null,valuationStatus:'unavailable',tradeFills,tradeStatus:'available'});
valuationProviderAvailable=true;
tradeProviderAvailable=false;
r=await memberAction('portfolio-journal?day=2026-10-15');
assert.equal(r.status,200);
assert.deepEqual(await r.json(),{...journalFixture,valuations:savedValuations,valuationStatus:'available',tradeFills:[],tradeStatus:'unavailable'});
r=await memberAction('portfolio-journal');
assert.equal(r.status,200);
assert.equal('tradeStatus' in await r.json(),false);
assert.equal(tradeReads,3);
globalThis.fetch=fetchMemberFixture;
r=await memberAction('portfolio-outlook?date=2026-10-15&user_id=other');
assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
assert.deepEqual(await r.json(),{day:'2026-10-15',events:[],sources:[],availableDays:[]});
for(const date of ['2026-02-31','2999-01-01','now']){
 r=await memberAction(`portfolio-outlook?date=${date}`);assert.equal(r.status,400);
}
r=await memberAction('portfolio-outlook',{sources:[]});assert.equal(r.status,405);
r=await memberAction('portfolio-journal?timeline=2026-10&user_id=other');
assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
assert.deepEqual(await r.json(),{month:'2026-10',days:[]});
r=await memberAction('portfolio-journal?market=US&symbol=AAPL&period=1M&through=2026-10-15&user_id=other');
assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
assert.deepEqual((await r.json()).references,[]);
for(const query of ['timeline=2026-13','market=UK&symbol=AAPL','market=US&symbol=AAPL&period=20Y','market=US&symbol=AAPL&through=2999-01-01']){
 r=await memberAction('portfolio-journal?'+query);assert.equal(r.status,400);
}
r=await memberAction('portfolio-openai',{p_action:'save',key:exampleKey,user_id:'different-user'});
assert.deepEqual(await r.json(),{status:'available',model:'gpt-6.2-astra',personal:'connected'});
assert.equal(memberReviewCalls,0);
r=await memberAction('portfolio-ai',{market:'US',symbol:'SOMETHING'});
assert.equal(r.status,404);assert.equal(memberReviewCalls,0);
r=await memberAction('portfolio-ai',{market:'US',symbol:'AAPL'});
assert.deepEqual(await r.json(),{status:'provider-limit'});assert.equal(memberReviewCalls,1);
r=await memberAction('portfolio-ai',{market:'US',symbol:'MSFT'});
assert.deepEqual(await r.json(),{status:'provider-limit'});assert.equal(memberReviewCalls,2);
r=await memberAction('portfolio-ai',{market:'TW',symbol:'MSFT'});
assert.equal(r.status,404);assert.equal(memberReviewCalls,2);
memberPlan={...researchPlan,plan:'pro',status:'canceling'};
r=await memberAction('portfolio-openai');
assert.deepEqual(await r.json(),{status:'available',model:'gpt-6.2-astra',personal:'connected'});
r=await memberAction('portfolio-openai',{p_action:'remove'});
assert.deepEqual(await r.json(),{status:'not-configured',model:null,personal:'disconnected'});
globalThis.fetch=async input=>{
 const source=new URL(input);
 assert.ok(['www.bls.gov','www.federalreserve.gov','eng.stat.gov.tw','www.cbc.gov.tw'].includes(source.hostname));
 return new Response(null,{status:503});
};
r=await handleApi(new Request('https://quantpathlabs.com/api/official-portfolio-outlook-feed'),{});
assert.equal(r.status,200);
assert.equal(r.headers.get('Cache-Control'),'public, max-age=60');
const officialFeed=await r.json();
assert.deepEqual(officialFeed.sources.map(({id,status,events})=>[id,status,events]),[
 ['us-bls','unavailable',[]],['us-fed','unavailable',[]],['tw-dgbas','unavailable',[]],['tw-cbc','unavailable',[]]
]);

const followsBySession=new Map([['first', new Set()], ['second', new Set()]]);
globalThis.fetch=async (input, options)=>{
 const path=new URL(input).pathname;
 const session=options.headers.Authorization.replace('Bearer ','');
 if(path==='/auth/v1/user')return Response.json({
  id:session==='second'?'bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb':'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',
  email:session+'@example.test',email_confirmed_at:session==='unverified'?null:'2026-09-20'
 });
 if(path==='/rest/v1/profiles')return Response.json([{role:'member',monthly_budget:0}]);
 assert.equal(path,'/rest/v1/rpc/member_official_news_follows');
 const data=JSON.parse(options.body), symbols=followsBySession.get(session);
 assert.ok(symbols);
 if(data.p_symbol){
  assert.deepEqual(Object.keys(data).sort(),['p_following','p_symbol']);
  assert.equal(data.p_symbol,'TSM');
  if(data.p_following)symbols.add(data.p_symbol);else symbols.delete(data.p_symbol);
 }
 return Response.json({symbols:[...symbols]});
};
const newsFollow=(session, payload)=>handleApi(new Request('https://quantpathlabs.com/api/news-follows',{
 headers:{Origin:'https://quantpathlabs.com',Cookie:`__Host-qpl_session=${session}`},
 ...(payload?{method:'POST',body:JSON.stringify(payload)}:{})
}),env);
assert.equal((await newsFollow('unverified')).status,403);
assert.equal((await newsFollow('first',{symbol:'AAPL',following:true})).status,400);
assert.equal((await newsFollow('first',{symbol:'TSM',following:'true'})).status,400);
assert.equal((await newsFollow('second',{symbol:'2330',following:true,expectedAccount:'first@example.test'})).status,409);
assert.deepEqual(await (await newsFollow('second')).json(),{symbols:[]});
r=await newsFollow('first',{symbol:'2330',following:true,expectedAccount:'first@example.test',user_id:'second'});
assert.equal(r.status,200);
assert.equal(r.headers.get('Cache-Control'),'no-store');
assert.deepEqual(await r.json(),{symbols:['TSM']});
assert.deepEqual(await (await newsFollow('second')).json(),{symbols:[]});
assert.deepEqual(await (await newsFollow('first')).json(),{symbols:['TSM']});
assert.deepEqual(await (await newsFollow('first',{symbol:'TSM',following:false})).json(),{symbols:[]});
globalThis.fetch=originalFetch;
console.log('PASS: worker access controls, Free and expired AI denial, active Research/Pro key handling, portfolio isolation, and private news follows.');
