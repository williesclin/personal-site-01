import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateSnapshot,validateMarketImport,summarizeEvaluations} from '../app/action-outcome.mjs';
import {usSessionClose} from '../app/action-sessions.mjs';
const snapshot=(decision_date='2026-09-29',horizonsDays=[7])=>({symbol:'SIMA',decision_date,generated_at:decision_date+'T21:00:00Z',evidence:{
 evaluation:{horizonsDays,benchmarkSymbol:'SIMX'},signals:[{id:'fund',available:true,status:'shadow',score:88}]}});
const quote=(symbol,day,price)=>({symbol,session_date:day,adjusted_close:price,currency:'USD',source:'SIMULATION_ONLY',
 quality_status:'verified',rights_status:'approved',retrieved_at:day+'T21:01:00Z',imported_at:day+'T21:02:00Z'});
const pair=(day,p=50,b=50)=>[quote('SIMA',day,p),quote('SIMX',day,b)];
const entry=pair('2026-09-30'),end=pair('2026-10-06',55,51),set=[...entry,...end];
const evaluate=(rows,opts={})=>evaluateSnapshot(snapshot(),rows,'2026-10-06',opts);
function pending(r){
 assert.equal(r.evaluated,0);assert.equal(r.complete,false);assert.ok(r.nextEvaluationDate);
 assert.deepEqual(r.outcome.horizons,{});
}
const future=[...pair('2030-01-02'),...pair('2030-01-09',55,51)];
const prior=snapshot('2030-01-01');
// v1 supplied only the 2nd and 9th. A fixture session calendar is explicit,
// not a real 2030 holiday assertion. Production cannot infer missing days.
const fixtureOptions={closeFor:day=>['2030-01-02','2030-01-09'].includes(day)?Date.parse(day+'T21:00:00Z'):null};
test('P0-01 v1 pending on the 8th, even with a calendar returning the 9th',()=>{
 pending(evaluateSnapshot(prior,future,'2030-01-08',fixtureOptions));
 pending(evaluateSnapshot(prior,future,'2030-01-09')); // no production 2030 calendar
});
test('P0-02 v1 matures on the 9th only with explicit fixture sessions and known times',()=>{
 const r=evaluateSnapshot(prior,future,'2030-01-09',fixtureOptions);
 assert.equal(r.evaluated,1);assert.equal(r.outcome.horizons['7'].excessReturn,.08);
 const regular={closeFor:day=>Date.parse(day+'T21:00:00Z')};
 pending(evaluateSnapshot(prior,future,'2030-01-09',regular)); // both missing on an open 8th
});
test('P0-03 v1 late revision remains unavailable, including after a replay',()=>{
 const bad=[...entry,{...end[0],retrieved_at:'2026-10-07T00:00:00Z',imported_at:'2026-10-07T00:01:00Z'},end[1]];
 pending(evaluate(bad));pending(evaluateSnapshot(snapshot(),bad,'2026-11-01'));
 const delayed=pair('2030-01-08',60,55).map(r=>({...r,imported_at:'2030-01-10T00:00:00Z'}));
 pending(evaluateSnapshot(prior,[...future.slice(0,2),...delayed],'2030-01-08',{closeFor:d=>Date.parse(d+'T21:00Z')}));
});
for(const [id,field,val] of [['04','rights_status','blocked'],['05','quality_status','pending']]){
 test('P0-'+id+' v1 '+field+' on any of four legs',()=>{
  for(const i of [0,1,2,3])pending(evaluate(set.map((r,k)=>k===i?{...r,[field]:val}:r)));
  pending(evaluateSnapshot(prior,[future[0],future[1],{...future[2],[field]:val},future[3]],'2030-01-09',fixtureOptions));
 });
}
test('P0-06 absent, malformed, inverted, impossible and ambiguous times fail closed',()=>{
 for(const key of ['retrieved_at','imported_at'])for(const value of [null,undefined,'','2026-10-06','2026-02-31T00:00:00Z','2026-10-06T21:00:00','bad',0]){
  pending(evaluate([...entry,end[0],{...end[1],[key]:value}]));
 }
 pending(evaluate([...entry,end[0],{...end[1],imported_at:'2026-10-06T20:45:00Z'}]));
 pending(evaluate([...entry,end[0],{...end[1],retrieved_at:'2026-10-06T19:59:59Z'}]));
});
test('P0-07 inclusive exact UTC boundary, offset normalization and microsecond precision',()=>{
 const asOf='2026-10-06T21:02:00.000Z';
 assert.equal(evaluate(set,{asOf}).evaluated,1);
 assert.equal(evaluate([...entry,end[0],{...end[1],imported_at:'2026-10-07T05:02:00+08:00'}],{asOf}).evaluated,1);
 pending(evaluate([...entry,end[0],{...end[1],imported_at:'2026-10-06T21:02:00.000001Z'}],{asOf}));
 pending(evaluate(set,{asOf:'2026-10-06T20:59:00Z'}));
 assert.throws(()=>evaluate(set,{asOf:'2026-10-07T00:00:00Z'}),/cutoff/);
});
test('P0-08 a missing entry or exit never shifts to an unrelated later price',()=>{
 for(const omit of [[0],[1],[2],[3],[0,1],[2,3]]){
  const rows=[...set.filter((r,i)=>!omit.includes(i)),...pair('2026-10-01'),...pair('2026-10-07')];
  pending(evaluateSnapshot(snapshot(),rows,'2026-10-07'));
 }
});
test('P0-09 stable across order, duplicate agreement and conflicting sources',()=>{
 const copy={...entry[0],source:'SECOND'};
 const a=evaluate([...set,copy]),b=evaluate([copy,...set].reverse());
 assert.deepEqual(a,b);assert.equal(a.evaluated,1);
 pending(evaluate([...set,{...copy,adjusted_close:51}]));
 for(const adjusted_close of [null,0,'NaN',true,Infinity,'1e20'])pending(evaluate([...entry,end[0],{...end[1],adjusted_close}]));
});
test('P0-10 US session calendar and SQL stay aligned, including DST and closures',()=>{
 const sql=readFileSync(new URL('../supabase/migrations/20261220022400_stock_close_audit.sql',import.meta.url),'utf8');
 const holidayDates=sql.split('and p_day-n <> all(array[')[1].split(']::date[]')[0].match(/20\d\d-\d\d-\d\d/g);
 assert.ok(holidayDates.length>=60);
 for(const day of holidayDates)assert.equal(usSessionClose(day),null);
 assert.equal(usSessionClose('2026-12-24'),Date.parse('2026-12-24T18:00Z'));
 assert.equal(usSessionClose('2026-09-30'),Date.parse('2026-09-30T20:00Z'));
 assert.equal(usSessionClose('2026-12-28'),Date.parse('2026-12-28T21:00Z'));
 const x=snapshot('2026-12-18');
 const r=[...pair('2026-12-19'),...pair('2026-12-21'),...pair('2026-12-25'),...pair('2026-12-28')];
 pending(evaluateSnapshot(x,r,'2026-12-27'));
 const ready=evaluateSnapshot(x,r,'2026-12-28');
 assert.equal(ready.outcome.entryDate,'2026-12-21');assert.equal(ready.outcome.horizons['7'].endDate,'2026-12-28');
});
test('P0-11 no unsupported market, cross-currency or same-day substitution',()=>{
 for(const wrong of [{market:'TW'},{currency:'EUR'},{currency:undefined}])pending(evaluate([...entry,end[0],{...end[1],...wrong}]));
 const x=snapshot();x.evidence.evaluation.benchmarkMarket='JP';pending(evaluateSnapshot(x,set,'2026-10-06'));
 pending(evaluateSnapshot(snapshot('2026-09-29',[1]),set,'2026-10-06'));
 const self=snapshot();self.evidence.evaluation.benchmarkSymbol='SIMA';
 assert.equal(evaluateSnapshot(self,[entry[0],end[0]],'2026-10-06').outcome.horizons['7'].excessReturn,0);
});
test('P0-12 historical results immutable, new horizons require identical entry evidence',()=>{
 const x=snapshot('2026-09-29',[30,7]);
 const first=evaluateSnapshot(x,set,'2026-10-06');
 assert.equal(first.evaluated,1);assert.equal(first.complete,false);
 const stored=structuredClone(first.outcome);
 const rows=[...set,...pair('2026-10-29',65,60)];
 const next=evaluateSnapshot({...x,outcome:stored},rows,'2026-10-29');
 assert.equal(next.evaluated,1);assert.equal(next.complete,true);assert.deepEqual(stored,first.outcome);
 const changed=rows.map((r,i)=>i===1?{...r,adjusted_close:88}:r);
 assert.equal(evaluateSnapshot({...x,outcome:stored},changed,'2026-10-29').evaluated,0);
 const replaced=rows.map((r,i)=>i===1?{...r,source:'replacement'}:r);
 assert.equal(evaluateSnapshot({...x,outcome:stored},replaced,'2026-10-29').evaluated,0);
 const old={horizons:{7:{return:.5,excessReturn:null}}};
 assert.equal(evaluateSnapshot({...x,outcome:old},rows,'2026-10-29').evaluated,0);
 assert.deepEqual(summarizeEvaluations([{...x,outcome:old}],['fund'],[7]),[]);
});
test('P0-13 import stamps actual server time and never upgrades bad or missing quality',()=>{
 const now=new Date('2026-10-06T22:00Z');
 const raw={symbol:'SIMA',sessionDate:'2026-10-06',adjustedClose:50,currency:'USD',retrievedAt:'2026-10-06T21:00:00Z'};
 const input={source:'sim',records:[raw],rightsStatus:'approved'};
 for(const qualityStatus of [undefined,'rejected','pending']){
  const r=validateMarketImport({...input,qualityStatus},{now}).records[0];
  assert.equal(r.quality_status,'pending');assert.equal(r.imported_at,now.toISOString());
 }
 const blocked=validateMarketImport({...input,qualityStatus:'verified',records:[{...raw,quality_status:'rejected',rightsStatus:'blocked'}]},{now});
 assert.equal(blocked.qualityStatus,'pending');assert.equal(blocked.rightsStatus,'review_required');
 for(const missing of [{retrievedAt:null},{retrievedAt:'2026-10-07T00:00:00Z'},{market:'KR'}])
  assert.throws(()=>validateMarketImport({...input,records:[{...raw,...missing}]},{now}));
});
test('P0-14 missing or mismatched snapshot times do not mature',()=>{
 for(const generated_at of [undefined,null,'2026-09-28T21:00:00Z','2026-09-30T00:00:00Z']){
  pending(evaluateSnapshot({...snapshot(),generated_at},set,'2026-10-06'));
 }
});
