import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {computeResearch} from '../app/member-desk/research.mjs';
import {savePrices,parseCosts,validCost} from '../app/member-desk/inventory.mjs';
import {trial,crossed,priceWords,changeSummary,dayRuns,commonRecovery,rationale} from '../app/member-desk/action-guide.mjs';
import {readResearch} from '../scripts/member-research-store.mjs';
import {applySync} from '../scripts/member-sync.mjs';

const day='2026-12-27',prior='2026-12-26',session='2026-12-24';
const stock=(symbol,quantity,unitCost=null,market='US')=>({market,symbol,quantity,unitCost});
const quote=(symbol,price,market='US')=>({symbol,market,currency:market==='US'?'USD':'TWD',method:'equity-forward-eps',persisted:true,
 status:'ready',quote:{price,sessionDate:session},scenarios:{bear:80,base:100,bull:120},
 levels:{deepBuy:50,add:65,firstBuy:78,trim:112,trimUpper:130,reentry:78},missingDetails:[]});
const batch=(d,...listings)=>({day:d,marketSessions:{US:session,TW:session},run:{savedAt:d+'T05:00:00Z'},listings:listings.map(r=>({...r,asOf:d}))});
const a=stock('AAA',2),b=stock('BBB',1,30),quotes=[quote('AAA',60),quote('BBB',80)];
const twoDays=(positions=[a,b],old=[a,b])=>({inventory:{[day]:positions,[prior]:old},positions,batches:[batch(day,...quotes),batch(prior,...quotes)]});

test('one-share scenarios recalculate book size, reprice only the selected position, and leave basis empty',()=>{
 const [report]=computeResearch(twoDays());
 const x=report.groups.add[0];
 assert.equal(x.bookValue,200);
 const up=trial(x,1),down=trial(x,-1);
 assert.deepEqual([up.shares,up.before,up.after,up.amount],[3,60,18000/260,60]);
 assert.deepEqual([down.shares,down.before,down.after,down.amount],[1,60,6000/140,60]);
 assert.equal(up.points,up.after-up.before);
 const higher=trial(x,1,80);
 assert.deepEqual([higher.before,higher.after,higher.amount],[16000/240,75,80]);
 assert.deepEqual([x.quantity,x.unitCost,x.close,x.weight,x.value],[2,null,60,60,120]);
});
test('one-share scenarios handle last share, insufficient shares, bad input and incomplete valuations',()=>{
 const [r]=computeResearch(twoDays());
 const single=r.groups.hold[0];
 assert.equal(trial(single,-1).exits,true);
 assert.equal(trial(single,-1).after,0);
 assert.equal(trial({...single,bookValue:single.value},-1).after,null);
 assert.equal(trial({...single,quantity:.75},-1),null);
 for(const price of [null,NaN,Infinity,-1,0])assert.equal(trial(single,1,price),null);
 const data=twoDays();
 data.batches[0].listings[0].missingDetails=[{key:'close-conflict'}];
 const [partial]=computeResearch(data);
 assert.equal(trial(partial.groups.pending[0],1),null);
 assert.equal(trial(partial.groups.hold[0],1).after,null);
 assert.equal(trial(partial.groups.hold[0],1).amount,80);
});
test('plain language and the scenario use exactly the same inclusive thresholds as the saved model',()=>{
 const [r]=computeResearch(twoDays());
 const x=r.groups.add[0];
 for(const [price,stage] of [[50,'deepBuy'],[50.01,'add'],[65,'add'],[65.01,'firstBuy'],[78,'firstBuy']]){
  assert.equal(crossed(x,price).stage,stage);
 }
 assert.equal(crossed(x,78.01).action,'hold');
 assert.equal(crossed(x,111.99).action,'hold');
 assert.equal(crossed(x,112).action,'reduce');
 assert.equal(crossed({...x,c:null},112),null);
 assert.equal(priceWords(x,50),'剛好達到 $50.00');
 assert.equal(priceWords(x),'比 $65.00 低 $5.00');
 assert.equal(priceWords(x,115),'比 $112.00 高 $3.00');
 assert.match(rationale(x),/或更低/);
 assert.doesNotMatch(rationale(x),/[≤≥<>]/);
});
test('unchanged sessions collapse, while newly usable models are identified without inventing a move',()=>{
 const data=twoDays();
 const [r]=computeResearch(data);
 assert.deepEqual(r.updates,[]);
 assert.deepEqual(changeSummary(r.holdings[0]),[]);
 assert.equal(dayRuns(r.holdings[0].history).length,1);
 assert.equal(dayRuns(r.holdings[0].history)[0].start,prior);
 for(const row of data.batches[1].listings){
  row.status='pending';
  row.missingDetails=[{key:'cash-flow-cross-check'}];
 }
 const [newData]=computeResearch(data);
 const common=commonRecovery(newData.updates);
 assert.equal(common.rows.length,2);
 assert.match(common.cause,/現金流驗證/);
 assert.equal(dayRuns(newData.holdings[0].history).length,2);
 assert.deepEqual(changeSummary(newData.holdings[0]),[common.cause]);
 assert.equal(newData.holdings[0].sameClose,true);
});
test('action changes take priority over larger price moves and weight-only changes',()=>{
 const data=twoDays();
 data.batches[1]=batch(prior,quote('AAA',51),quote('BBB',78));
 const [r]=computeResearch(data);
 assert.deepEqual(r.changed.map(x=>x.symbol),['BBB']);
 assert.deepEqual(r.updates.map(x=>x.symbol),['BBB','AAA']);
 assert.match(changeSummary(r.updates[0])[0],/評估加碼 → 先觀察/);
 assert.match(changeSummary(r.updates[1])[0],/51.00 → .*60.00/);
 const [changed]=computeResearch(twoDays([stock('AAA',3),b]));
 assert.equal(changed.updates[0].symbol,'AAA');
 assert.equal(changeSummary(changed.updates[0])[0],'股數 2 → 3');
 assert.match(changeSummary(changed.updates[1])[0],/^占比/);
});

test('day-specific inventory values, fractional shares, missing vs zero basis and separate currencies',()=>{
 const data=twoDays([stock('AAA',2.5),stock('BBB',1,0),stock('2330',9,4,'TW')]);
 data.batches[0].listings.push({...quote('2330',6,'TW'),asOf:day});
 const [t]=computeResearch(data);
 const [us,tw]=t.totals;
 assert.equal(us.value,230);assert.equal(us.basis,null);assert.equal(us.pnl,null);
 assert.equal(tw.value,54);assert.equal(tw.pnl,18);
 const by=id=>t.holdings.find(x=>x.symbol===id);
 assert.equal(by('AAA').pnl,null);
 assert.equal(by('BBB').pnl,80);assert.equal(by('BBB').pnlPct,null);
 assert.equal(by('2330').weight,100);
 assert.equal(by('AAA').weight+by('BBB').weight,100);
 assert.equal(by('AAA').diff.shares,.5);
});
test('no valuation or weight if a close conflicts, no misleading whole-book percentages',()=>{
 const data=twoDays();
 data.batches[0].listings[0].missingDetails=[{key:'close-conflict'}];
 const [r]=computeResearch(data);
 assert.equal(r.totals[0].value,null);
 assert.ok(r.holdings.every(x=>x.weight===null));
 assert.equal(r.groups.pending[0].close,null);
});
test('same close is unchanged, a level transition, new or removed position is identified',()=>{
 const data=twoDays();
 assert.equal(computeResearch(data)[0].changed.length,0);
 data.batches[1]=batch(prior,quote('AAA',45),quote('CCC',80));
 data.inventory[prior]=[stock('AAA',3),stock('CCC',2)];
 const [today,yesterday]=computeResearch(data);
 assert.equal(today.changed.length,2);
 assert.equal(today.groups.add[0].diff.stageChanged,true);
 assert.equal(today.groups.hold[0].diff.state,'new');
 assert.equal(today.removed[0].symbol,'CCC');
 assert.equal(yesterday.hasPriorInventory,false);
 assert.equal(yesterday.changed.length,0);
 delete data.inventory[prior];
 const [now,gap]=computeResearch(data);
 assert.equal(now.hasPriorInventory,false);assert.equal(now.changed.length,0);
 assert.equal(gap.knownInventory,false);assert.equal(gap.holdings.length,0);
});
test('cost entry only affects basis, applies from selected day and is invalidated by a quantity change',()=>{
 const data=twoDays();
 const price={id:'US:AAA',quantity:2,day,unitCost:50};
 const ledger=savePrices({},[price]);
 const [now,before]=computeResearch(data,30,[],ledger);
 assert.equal(now.totals[0].basis,130);assert.equal(now.totals[0].pnl,70);
 assert.equal(now.groups.add[0].pnlPct,20);assert.equal(now.groups.add[0].gate.limit,65);
 assert.equal(before.groups.add[0].unitCost,null);
 const cleared=savePrices(ledger,[{...price,unitCost:null}]);
 assert.equal(computeResearch(data,30,[],cleared)[0].groups.add[0].unitCost,null);
 const [after]=computeResearch(twoDays([stock('AAA',4),b]),30,[],ledger);
 assert.equal(after.groups.add[0].unitCost,null);
 assert.equal(after.groups.add[0].staleCost,true);
});
test('pasted broker prices support CSV, tabs and explicit zero, reject malformed rows and duplicates',()=>{
 const hs=computeResearch(twoDays())[0].holdings;
 const good=parseCosts('代號,均價\n"aaa",12.3456\nBBB\t0',hs);
 assert.equal(good.errors.length,0);assert.deepEqual(good.updates.map(x=>x.unitCost),[12.3456,0]);
 for(const input of ['AAA,','AAA,-12','AAA,1,234','AAA,1\nAAA,2','ZZZ 42','AAA,=1+2','AAA 3.1234567','AAA 1 2','AAA 1e9']){
  assert.ok(parseCosts(input,hs).errors.length>0,input)
 }
 assert.equal(validCost('0'),true);assert.equal(validCost(''),false);
});
test('only complete, scoped, current daily payloads replace the local snapshot and no financial account label is copied',t=>{
 const dir=mkdtempSync(join(tmpdir(),'qp-positions-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const db=join(dir,'db');
 const key={namespace:'member-1',owner:'key'};
 const saved=day+'T07:00:00Z';
 const item=['US','AAA','equity-forward-eps','ready','USD',day,session,session,60,80,100,120,78,65,50,112,130,78,null,[],20,.12];
 const payload={head:{owner:key.owner,today:day,asOf:day+' 15:00',fetched:saved,
  positions:[{...a,account:'ignore-this'}],history:[{...a,day:prior}],batches:[{day,n:1,saved}],
  days:[{day,captured:'00:00',complete:0,reports:0,assigned:1,awaiting:0}],events:[],coverage:[],watchlist:[]},
  batches:[{owner:key.owner,day,n:1,saved,items:[item],us:session,tw:null}]};
 applySync(payload,key,db,day);
 const snapshot=readResearch(key.namespace,db);
 assert.deepEqual(snapshot.inventory[prior],[a]);assert.deepEqual(snapshot.positions,[a]);
 assert.equal(snapshot.member.days[0].day,day);
 assert.ok(!JSON.stringify(snapshot).includes('ignore-this'));
 for(const bad of [{owner:'another'}, {today:prior},{batches:[]},{positions:[{...a,quantity:-1}]},{batches:[{day,n:2,saved}]}]){
  assert.throws(()=>applySync({...payload,head:{...payload.head,...bad}},key,db,day));
  assert.deepEqual(readResearch(key.namespace,db),snapshot);
 }
});
