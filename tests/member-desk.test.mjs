import test from 'node:test';
import assert from 'node:assert/strict';
import {makeDraft,offsetDay,reporting,sourceURL} from '../app/member-desk/model.mjs';

const day='2027-01-03';
const dates=Array.from({length:14},(_,i)=>offsetDay(day,-i));
const example={plan:'pro',watchlist:['IVV','NVDA'],days:[{day,assigned:5,complete:2}],
  coverage:[{symbol:'IVV',dates},{symbol:'NVDA',dates:dates.slice(1)}],
  events:[
    {id:'a',day:dates[6],seen:dates[6],symbols:['IVV','NVDA']},
    {id:'a',day:dates[6],seen:dates[6],symbols:['IVV','NVDA']},
    {id:'b',day:dates[7],seen:dates[7],symbols:['IVV']},
    {id:'c',day:dates[1],seen:offsetDay(day,1),symbols:['IVV']},
    {id:'d',day,seen:day,symbols:['NVDA']}
  ]};
test('seven dates cross calendar years, first-seen prevents future leaks and shared filings count once',()=>{
 const x=reporting(example,makeDraft(example,null),day);
 assert.equal(x.start,'2026-12-28');
 assert.deepEqual(x.recent.map(e=>e.id),['d','a']);
 assert.equal(x.rows[0].previous,1);
 assert.equal(x.rows[0].inWeek.length,1);
 assert.equal(x.daily.complete,2);
 assert.equal(x.checked,1);
 assert.equal(x.complete,false);
});
test('original member list is untouched after edits, empty watchlist stays empty',()=>{
 const s=makeDraft(example,{list:[],pins:['NVDA']});
 assert.equal(reporting(example,s,day).events.length,0);
 assert.deepEqual(s.pins,[]);
 assert.deepEqual(example.watchlist,['IVV','NVDA']);
});
test('unknown symbols, duplicate pins, unrelated notes and invalid reads do not leak into this snapshot',()=>{
 const d=makeDraft(example,{list:['IVV','NVDA','XXX_UNKNOWN','NVDA','AMD'],pins:['NVDA','NVDA'],read:['d','x'],notes:{[day]:'本機',other:'???'}});
 const x=reporting(example,d,day);
 assert.deepEqual(d.notes,{[day]:'本機'});
 assert.deepEqual(d.read,['d']);
 assert.deepEqual(x.rows.map(r=>r.symbol),['NVDA','IVV','AMD']);
 assert.equal(x.rows[2].source,undefined);
 assert.equal(x.rows[2].checked,0);
 assert.deepEqual(x.unread.map(e=>e.id),['a']);
});
test('only HTTPS SEC filing URLs may be opened',()=>{
 assert.equal(sourceURL('javascript:alert(1)'),'');
 assert.equal(sourceURL('https://www.sec.gov.example.org/Archives/edgar/1'),'');
 const ok='https://www.sec.gov/Archives/edgar/data/1/doc.htm';
 assert.equal(sourceURL(ok),ok);
});
