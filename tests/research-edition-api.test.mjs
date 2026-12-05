import assert from 'node:assert/strict';
import test from 'node:test';
import {portfolioDate} from '../app/portfolio.mjs';
import {memberReportShortfall,memberReportType} from '../app/member-report-availability.mjs';
import {handleApi} from '../cloudflare-dist/server/worker.js';

const site = 'https://quantpathlabs.com';
const env = {SITE_URL:site, SUPABASE_URL:'https://preview.supabase.co', SUPABASE_ANON_KEY:'fixture'};
const profileId = '1f5ca20a-e995-45f6-aa56-fecc95d6de5f';
const today = portfolioDate();
const yesterday = portfolioDate(new Date(Date.now()-86400000));

function request(path,{method='GET',data,origin=site,signedIn=true}={}) {
 const headers = {Origin:origin};
 if (signedIn) headers.Cookie='__Host-qpl_session=fixture-token';
 if (data!==undefined) headers['Content-Type']='application/json';
 return handleApi(new Request(site+'/api/'+path,{
  method,headers,body:data===undefined?undefined:JSON.stringify(data),
 }),env);
}

function stubDatabase(t,{role='member',plan='research',missingEdition=false}={}) {
 const calls=[];
 t.mock.method(globalThis,'fetch',async (input,init)=>{
  const url=new URL(input);
  assert.equal(url.origin,env.SUPABASE_URL);
  assert.equal(init.headers.Authorization,'Bearer fixture-token');
  if(url.pathname==='/auth/v1/user')return Response.json({id:profileId,email_confirmed_at:'2025-01-01'});
  if(url.pathname==='/rest/v1/profiles')return Response.json([{id:profileId,role}]);
  if(url.pathname==='/rest/v1/memberships')return Response.json([{
   plan,status:'active',period_start:'2020-01-01T00:00:00Z',period_end:'2099-01-01T00:00:00Z',
  }]);
  const args=JSON.parse(init.body);
  calls.push({path:url.pathname,args});
  if(url.pathname==='/rest/v1/rpc/portfolio_research_edition_with_availability') {
   if(missingEdition)return Response.json({code:'PGRST202'},{status:404});
   return Response.json(args.p_prepare?{day:args.p_day,status:'ready',availability:{
    stock:{published:4,excludedHoldings:1},fund:{published:3,excludedHoldings:0},market:{published:2,excludedHoldings:0},
   }}:{day:args.p_day,status:'not-created'});
  }
  if(url.pathname==='/rest/v1/rpc/admin_publish_portfolio_research_edition_reports')
   return Response.json({received:args.p_reports.length,inserted:args.p_reports.length});
  assert.fail('Unexpected RPC '+url.pathname);
 });
 return calls;
}

test('reading a historical member edition is private and never prepares it',async t=>{
 const calls=stubDatabase(t);
 const response=await request(`portfolio-research-edition?day=${yesterday}&locale=ko`);
 assert.equal(response.status,200);
 assert.equal(response.headers.get('Cache-Control'),'private, no-store');
 assert.equal(response.headers.get('X-Robots-Tag'),'noindex');
 assert.deepEqual(await response.json(),{day:yesterday,status:'not-created'});
 assert.deepEqual(calls,[{path:'/rest/v1/rpc/portfolio_research_edition_with_availability',args:{
  p_day:yesterday,p_prepare:false,p_locale:'ko',
 }}]);
});

test('preparation requires a same-origin request and the current Taipei day',async t=>{
 const calls=stubDatabase(t);
 assert.equal((await request('portfolio-research-edition',{method:'POST',origin:'https://example.com'})).status,403);
 assert.equal((await request(`portfolio-research-edition?day=${yesterday}`,{method:'POST'})).status,400);
 assert.equal((await request('portfolio-research-edition?locale=jp')).status,400);
 assert.equal(calls.length,0);
 const response=await request('portfolio-research-edition?locale=es',{method:'POST'});
 assert.deepEqual(await response.json(),{day:today,status:'ready',availability:{
  stock:{published:4,excludedHoldings:1},fund:{published:3,excludedHoldings:0},market:{published:2,excludedHoldings:0},
 }});
 assert.deepEqual(calls[0].args,{p_day:today,p_prepare:true,p_locale:'es'});
});

test('an unavailable database is distinguishable from a missing daily edition',async t=>{
 stubDatabase(t,{missingEdition:true});
 const response=await request('portfolio-research-edition');
 assert.equal(response.status,503);
 assert.deepEqual(await response.json(),{status:'unavailable',available:false});
});

test('free members and anonymous users cannot read a private edition',async t=>{
 const calls=stubDatabase(t,{plan:'free'});
 assert.equal((await request('portfolio-research-edition',{signedIn:false})).status,401);
 assert.equal((await request('portfolio-research-edition')).status,403);
 assert.equal(calls.length,0);
});

test('ordinary members cannot publish the approved research pool',async t=>{
 const calls=stubDatabase(t);
 const response=await request('admin-portfolio-research-edition',{method:'POST',data:{reports:[{id:'example'}]}});
 assert.equal(response.status,403);
 assert.equal(calls.length,0);
});

test('administrator publishes a non-empty batch through the guarded RPC',async t=>{
 const calls=stubDatabase(t,{role:'admin'});
 const reports=[{id:'example'}];
 assert.equal((await request('admin-portfolio-research-edition',{method:'POST',data:null})).status,400);
 const response=await request('admin-portfolio-research-edition',{method:'POST',data:{reports}});
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{received:1,inserted:1});
 assert.deepEqual(calls,[{path:'/rest/v1/rpc/admin_publish_portfolio_research_edition_reports',args:{p_reports:reports}}]);
});

test('report shortfalls use approved availability and do not count exclusions twice',()=>{
 assert.deepEqual(memberReportShortfall(2,5,{published:4,excludedHoldings:1}),{
  unfilledByPool:1,unfilledByHoldings:1,awaitingSelection:1,
 });
 assert.deepEqual(memberReportShortfall(4,5,{published:7,excludedHoldings:3}),{
  unfilledByPool:0,unfilledByHoldings:1,awaitingSelection:0,
 });
 assert.deepEqual(memberReportShortfall(0,3,{published:0,excludedHoldings:0}),{
  unfilledByPool:3,unfilledByHoldings:0,awaitingSelection:0,
 });
 assert.equal(memberReportShortfall(4,5,{published:3,excludedHoldings:0}),null);
 assert.equal(memberReportShortfall(2,2,{published:5,excludedHoldings:1}),null);
 assert.equal(memberReportShortfall(0,3,undefined),null);
 assert.equal(memberReportType('?editionDay=2026-12-05&reportType=fund'),'fund');
 assert.equal(memberReportType('?reportType=other'),'all');
});
