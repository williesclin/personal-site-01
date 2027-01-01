import assert from 'node:assert/strict';
import test from 'node:test';
import {loadMemberEntry} from '../app/member-entry-load.mjs';
const stale=async()=>{throw new TypeError('Failed to fetch dynamically imported module')};
function device(){
 const guard=new Map();
 let reloads=0;
 return {navigator:{onLine:true},get reloads(){return reloads},location:{reload(){reloads++}},
  sessionStorage:{getItem:k=>guard.get(k),setItem:(k,v)=>guard.set(k,v),removeItem:k=>guard.delete(k)}};
}
test('a retired asset can refresh once until the module loads',async()=>{
 const tab=device();
 assert.equal(await loadMemberEntry(stale,tab),null);
 assert.equal(tab.reloads,1);
 assert.equal(await loadMemberEntry(stale,tab),null);
 assert.equal(tab.reloads,1);
 const module={default:()=>null};
 assert.equal(await loadMemberEntry(async()=>module,tab),module);
 await loadMemberEntry(stale,tab);
 assert.equal(tab.reloads,2);
});
test('offline, blocked storage and unexpected errors offer manual recovery',async()=>{
 const tab=device();
 assert.equal(await loadMemberEntry(async()=>{throw Error('other')},tab),null);
 tab.navigator.onLine=false;
 assert.equal(await loadMemberEntry(stale,tab),null);
 tab.navigator.onLine=true;
 Object.defineProperty(tab,'sessionStorage',{get(){throw Error('unavailable')}});
 assert.equal(await loadMemberEntry(stale,tab),null);
 assert.equal(tab.reloads,0);
});
