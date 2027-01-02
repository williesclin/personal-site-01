// Import the actual TS Worker with a synthetic universe. No credentials, IO or network.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks,stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';

const hooks=registerHooks({
 resolve(spec,ctx,next){return next(spec==='../app/domain'?spec+'.ts':spec,ctx)},
 load(url,ctx,next){
  if(url.endsWith('.ts'))return {format:'module',shortCircuit:true,source:stripTypeScriptTypes(readFileSync(new URL(url),'utf8'),{mode:'transform'})};
  if(url.endsWith('/daily-value.json'))return {format:'module',shortCircuit:true,source:'export default []'};
  if(url.endsWith('.json'))return {format:'module',shortCircuit:true,source:'export default {companies:[],retrievedAt:"2026-10-01T00:00:00Z"}'};
  return next(url,ctx);
 }
});
const {runDailyActionLearning}=await import('../cloudflare/worker.ts');
hooks.deregister();

const fixture={id:'fixture',symbol:'SIMA',decision_date:'2026-09-29',generated_at:'2026-09-29T22:00:00Z',
 evidence:{evaluation:{benchmarkSymbol:'SIMX',horizonsDays:[7]}},outcome:{}};
const now=new Date('2026-10-06T21:15:00.000Z');
const fake={LAB_SUPABASE_URL:'https://synthetic-test.supabase.co',LAB_SUPABASE_SERVICE_KEY:'fake-test-only'};
const print=(symbol,day,price)=>({symbol,session_date:day,source:'sim',adjusted_close:price,currency:'USD',
 retrieved_at:day+'T20:10:00Z',imported_at:day+'T20:11:00Z',quality_status:'verified',rights_status:'approved'});

async function run(t,mode){
 const queries=[],patches=[],calls=[];
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  const {origin,pathname,searchParams:q}=new URL(url);
  assert.equal(origin,fake.LAB_SUPABASE_URL);
  const name=pathname.split('/').at(-1);
  calls.push([name,init.method]);
  if(name==='action_market_observations'){
   queries.push(q);
   const s=q.get('symbol').slice(3);
   const end=print(s,'2026-10-06',s==='SIMA'?110:105);
   if(s==='SIMX'&&mode==='late')end.imported_at='2026-10-06T21:15:00.000001Z';
   // Return future rows even though the actual request must exclude them.
   const rows=[print(s,'2026-10-07',999),print(s,'2026-09-30',100)];
   if(mode!=='gap')rows.push(end);
   if(mode==='truncated'&&s==='SIMX')while(rows.length<500)rows.push(rows[1]);
   return Response.json(rows);
  }
  if(name==='action_outcomes'&&init.method==='PATCH')patches.push(JSON.parse(init.body));
  if(name==='action_outcomes'&&q.has('evaluation_complete'))return Response.json([structuredClone(fixture)]);
  if(name==='action_outcomes'&&q.has('evaluated_at')){
   assert.equal(q.get('evaluated_at'),'lte.'+now.toISOString());
   assert.match(q.get('config_version'),/^eq\.\d+$/);
  }
  return Response.json([]);
 });
 const result=await runDailyActionLearning(fake,now);
 assert.deepEqual(queries.map(q=>q.get('symbol')).sort(),['eq.SIMA','eq.SIMX']);
 for(const q of queries){
  assert.deepEqual(q.getAll('session_date'),['gt.2026-09-29','lte.2026-10-06']);
  for(const field of ['retrieved_at','imported_at']){
   assert.equal(q.get(field),'lte.'+now.toISOString());
   assert.ok(q.get('select').split(',').includes(field));
  }
  assert.equal(q.get('rights_status'),'eq.approved');
  assert.equal(q.get('quality_status'),'eq.verified');
 }
 assert.equal(result.candidateCount,0);
 assert.equal(result.evaluatedCount,patches.length);
 assert.ok(!calls.some(([name])=>name==='action_model_candidates'));
 return patches;
}
test('P0-W1 real runDailyActionLearning aligns both GETs and writes only to the mock sink',async t=>{
 const updates=await run(t,'ready');
 assert.equal(updates.length,1);
 assert.equal(updates[0].outcome.horizons['7'].excessReturn,.05);
 assert.equal(updates[0].evaluated_at,now.toISOString());
});
test('P0-W2 missing pair cannot roll into tomorrow even if upstream ignores filters',async t=>{
 assert.deepEqual(await run(t,'gap'),[]);
});
test('P0-W3 late benchmark import cannot leak through the real worker path',async t=>{
 assert.deepEqual(await run(t,'late'),[]);
});
test('P0-W4 full page cannot silently hide conflicting evidence',async t=>{
 assert.deepEqual(await run(t,'truncated'),[]);
});
