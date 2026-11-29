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
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio',{method:'POST',headers:{Origin:'https://unrelated.example'},body:'{}'}),env);assert.equal(r.status,403);
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio-ai',{method:'POST',headers:{Origin:'https://quantpathlabs.com'},body:'{}'}),env);assert.equal(r.status,401);
assert.equal(calls,0);
globalThis.fetch=async(url)=>{calls++;if(String(url).endsWith('/auth/v1/user'))return Response.json({id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email:'member@example.com',email_confirmed_at:'2026-09-20'});if(String(url).includes('/profiles?'))return Response.json([{role:'member',monthly_budget:1000}]);throw new Error('Forbidden outbound call');};
r=await handleApi(new Request('https://quantpathlabs.com/api/workspace/publish-run',{method:'POST',headers:{Origin:'https://quantpathlabs.com',Cookie:'__Host-qpl_session=test'},body:JSON.stringify({id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'})}),env);assert.equal(r.status,403);assert.equal(calls,2);
globalThis.fetch=async(url,options)=>{
 if(String(url).endsWith('/auth/v1/user'))return Response.json({id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email_confirmed_at:'2026-09-20'});
 if(String(url).includes('/profiles?'))return Response.json([{role:'member',monthly_budget:0}]);
 if(String(url).endsWith('/rpc/member_portfolio')){assert.equal(options.headers.Authorization,'Bearer test');return Response.json([]);}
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
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio',{headers:portfolioHeaders}),env);
assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.deepEqual((await r.json()).positions,[]);
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio-ai',{method:'POST',headers:portfolioHeaders,body:'{}'}),env);
assert.equal(r.status,503);assert.deepEqual(await r.json(),{status:'not-configured'});
r=await handleApi(new Request('https://quantpathlabs.com/api/portfolio',{method:'POST',headers:portfolioHeaders,body:JSON.stringify({operation:'save',changes:[{account:'Test',market:'TW',symbol:'0050.TW',quantity:'10',unit_cost:'50',user_id:'other'}]})}),env);
assert.equal(r.status,409);assert.equal((await r.json()).status,'conflict');
globalThis.fetch=originalFetch;
console.log('PASS: public snapshot health, unconfigured fail closed, CSRF origin rejection, unauthenticated denial, member/admin isolation.');
