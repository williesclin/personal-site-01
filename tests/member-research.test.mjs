import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {computeResearch,researchLines,source,planningLine} from '../app/member-desk/research.mjs';
import {importResearch,readResearch} from '../scripts/member-research-store.mjs';

const today='2026-12-27',yesterday='2026-12-26',before='2026-12-25',close='2026-12-24';
const equity=(symbol,price,options={})=>({symbol,market:'US',currency:'USD',method:'equity-forward-eps',status:'ready',
 persisted:true,quote:{price,sessionDate:close},scenarios:{bear:80,base:100,bull:130},
 levels:{deepBuy:50,add:65,firstBuy:78,trim:112,trimUpper:130,reentry:78},missingDetails:[],...options});
const batch=(day,...listings)=>({day,marketSessions:{US:close},run:{savedAt:day+'T00:00:00Z'},listings:listings.map(row=>({...row,asOf:day}))});
const held=symbol=>({market:'US',symbol});

test('same session is a repeat, a missing comparison is not a new pick, cutoff is inclusive',()=>{
 const data={positions:[],batches:[
  batch(today,equity('AAA',70),equity('BBB',55),equity('CCC',34),equity('DDD',75)),
  batch(yesterday,equity('AAA',70),equity('BBB',75),equity('DDD',58)),
  batch(before,equity('AAA',70),equity('CCC',33))]};
 const [r]=computeResearch(data);
 assert.equal(r.sameSession,true);
 assert.deepEqual(r.picks.map(x=>[x.symbol,x.change,x.streak,x.sessions]),[
  ['CCC','無前日比較',1,1],['BBB','新入選',1,1],['AAA','持續',3,1]]);
 assert.equal(r.added,1);
 assert.equal(r.continued,1);
 assert.equal(r.picks.at(-1).sameClose,true);
 assert.deepEqual(r.dropped.map(x=>[x.symbol,x.comparable]),[['DDD',true]]);
 assert.equal(computeResearch(data,20)[0].continued,3);
});
test('a missing calendar day breaks the streak',()=>{
 const data={positions:[],batches:[batch(today,equity('AAA',56)),batch(before,equity('AAA',56))]};
 const [r]=computeResearch(data);
 assert.equal(r.hasPrevious,false);
 assert.equal(r.picks[0].streak,1);
 assert.equal(r.added,0);
 assert.equal(r.dropped.length,0);
});
test('holdings use model levels independently of discount rank, with funds and invalid quotes isolated',()=>{
 const positions=['AAA','BBB','CCC','DDD','EEE','FFF','SPY'].map(held);
 const data={positions,batches:[batch(today,equity('AAA',78),equity('BBB',112),equity('CCC',80),
  equity('DDD',25,{quote:{price:25,sessionDate:'2026-12-23'}}),
  equity('EEE',25,{missingDetails:[{key:'split-basis'}]}),
  equity('SPY',32,{method:'fund-market-range'}),equity('GGG',65))]};
 const [r]=computeResearch(data);
 assert.deepEqual(r.picks.map(x=>x.symbol),['GGG']);
 assert.deepEqual(Object.values(r.groups).map(xs=>xs.map(x=>x.symbol)),[['AAA'],['BBB'],['CCC'],['DDD','EEE','FFF'],['SPY']]);
 assert.equal(r.groups.pending[0].close,null);
 assert.match(planningLine(r.groups.add[0]),/AAA · 評估加碼 · 2026-12-24 收盤 \$78.00/);
 assert.match(planningLine(r.groups.pending[1]),/拆股/);
 assert.match(r.groups.pending[1].why,/拆股/);
 assert.equal(r.holdings.length,positions.length);
 assert.equal(computeResearch(data,10)[0].groups.add.length,1);
});
test('bookmarks and daily export keep below-cutoff and missing symbols, no future picks on older dates',()=>{
 const data={positions:[held('AAA')],batches:[batch(today,equity('AAA',79),equity('BBB',65)),batch(yesterday,equity('AAA',65),equity('DDD',40))]};
 const [r,prior]=computeResearch(data,30,['US:AAA','US:DDD']);
 assert.deepEqual(r.tracked.map(x=>[x.symbol,x.change]),[['AAA','退出名單'],['DDD','資料待補']]);
 assert.equal(r.tracked[1].history[1].discount,60);
 assert.equal(r.dropped[1].comparable,false);
 const lines=researchLines(r).join(' ');
 assert.match(lines,/低估候選 1 檔/);
 assert.match(lines,/本機追蹤 AAA · 退出名單/);
 assert.match(lines,/先觀察 1 檔/);
 assert.doesNotMatch(researchLines(prior).join(' '),/BBB/);
 assert.match(researchLines(undefined)[0],/沒有匯入/);
});
test('local imports are scoped, retain scoped quantities and unit cost without account identifiers, quarantine split-basis reports, and reject incomplete replacements',t=>{
 const dir=mkdtempSync(join(tmpdir(),'qpl-member-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=join(dir,'local.sqlite');
 const item=['US','BKNG','equity-forward-eps','ready','USD',today,close,close,12,80,100,130,78,65,50,112,130,78,'2026-10-10',[],15,.12];
 const day={day:today,us:close,tw:null,saved:today+'T05:00:00Z',n:1,items:[item]};
 const data={namespace:'local-test',positions:[{...held('BKNG'),quantity:100,unitCost:92,account:'ignore'}],meta:[],batches:[day]};
 assert.equal(readResearch('local-test',path),null);
 assert.throws(()=>importResearch(data,'another',path),/Invalid member/);
 importResearch(data,'local-test',path);
 assert.equal(statSync(path).mode&0o777,0o600);
 assert.equal(readResearch('another',path),null);
 const snapshot=readResearch('local-test',path);
 assert.equal('account' in snapshot.positions[0],false);
 assert.equal(snapshot.positions[0].unitCost,92);
 assert.equal(snapshot.positions[0].quantity,100);
 assert.equal(computeResearch(snapshot)[0].picks.length,0);
 assert.match(computeResearch(snapshot)[0].groups.pending[0].why,/拆股/);
 assert.throws(()=>importResearch({...data,batches:[{...day,n:2}]},'local-test',path),/Incomplete/);
 assert.throws(()=>importResearch({...data,batches:[{...day,saved:yesterday+'T05:00:00Z'}]},'local-test',path),/Older/);
 assert.deepEqual(readResearch('local-test',path),snapshot);
 const later=d=>({...day,day:d,saved:d+'T06:00:00Z',items:[item.map((v,i)=>i===5?d:v)]});
 importResearch({...data,batches:[later('2026-12-28')]},'local-test',path);
 assert.deepEqual(readResearch('local-test',path).batches.map(b=>b.day),['2026-12-28',today]);
 importResearch({...data,batches:[later('2027-01-03')]},'local-test',path);
 assert.deepEqual(readResearch('local-test',path).batches.map(b=>b.day),['2027-01-03','2026-12-28']);
});
test('SEC evidence links require the signed-off host and Archives path',()=>{
 const good='https://www.sec.gov/Archives/edgar/data/123/doc.htm';
 assert.equal(source(good),good);
 assert.equal(source('https://www.sec.gov.example.org/Archives/edgar/'),'');
 assert.equal(source('javascript:alert(0)'),'');
});
