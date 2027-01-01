import assert from 'node:assert/strict';
import test from 'node:test';
import {homePaths} from '../app/member-home.mjs';
import {memberOverview,pageSlice} from '../app/member-desk/member-start.mjs';
const holding={symbol:'TEST',market:'TW'};
for(const plan of ['free','research','pro'])for(const n of [null,0,1])test(plan+' '+n,()=>{
 for(const locale of ['en','zh-hant','ja','ko','es']){
  const view=homePaths(locale,plan,n===null?null:n?[holding,holding]:[]);
  assert.equal(view.held,n);
  const urls=view.links.map(x=>x[1]);
  assert.ok(urls.some(s=>s.endsWith('/reports/')));
  assert.ok(urls.some(s=>s.endsWith('#portfolio')));
  if(plan==='free'){assert.equal(urls.length,3);assert.ok(urls.some(s=>s.endsWith('/research/')))}
  else{
   assert.ok(urls[0].includes(n?'#daily-action':'screenMarket=TW'));
   for(const m of ['TW','US'])for(const k of ['discount','premium'])
    assert.ok(urls.some(s=>s.includes('screenMarket='+m)&&s.includes('valueScreen='+k)));
   if(n)assert.ok(view.hint);
  }
 }
});
const day='2026-12-31';
const project=(holdings,extra={})=>memberOverview({source:{positions:holdings},report:{day,knownInventory:true,holdings,screened:{results:[],comparable:0},updates:[],removed:[],hasPriorInventory:true,...extra},day,today:day});
for(const [label,rows,extra] of [
 ['從台股',[],{}],['待確認',[],{knownInventory:false}],['待核對',[holding],{}],['基金',[{...holding,fund:true}],{}],['待核對',[{...holding,close:2}],{}],
 ['檢視本期',[{...holding,close:2,c:{}}],{}],['等待本期',[holding],{day:'2026-12-30'}]
])test('Pro '+label,()=>assert.match(project(rows,extra).title,new RegExp(label)));
test('Pro 101 positions, three prioritized and 25 per page',()=>{
 const many=Array.from({length:101},(_,i)=>({...holding,symbol:'X'+i,close:1,c:{}}));
 const v=project(many,{updates:many});assert.equal(v.changes.length,3);assert.equal(v.changes[0].symbol,'X0');
 assert.equal(pageSlice(many,1).rows.length,25);assert.equal(pageSlice(many,5).rows.length,1);
});
