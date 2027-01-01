import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {computeResearch,researchLines,source,planningLine} from '../app/member-desk/research.mjs';
import {importResearch,readResearch} from '../scripts/member-research-store.mjs';
import {mapDay} from '../cloudflare/member-desk.mjs';
import {priceGuide,scenarioEvidence,thesis} from '../app/member-desk/valuation-guide.mjs';

const today='2026-12-27',yesterday='2026-12-26',before='2026-12-25',close='2026-12-24';
const equity=(symbol,price,options={})=>({symbol,market:'US',currency:'USD',method:'equity-forward-eps',status:'ready',
 persisted:true,quote:{price,sessionDate:close},scenarios:{bear:80,base:100,bull:130},
 levels:{deepBuy:50,add:65,firstBuy:78,trim:112,trimUpper:130,reentry:78},missingDetails:[],...options});
const batch=(day,...listings)=>({day,marketSessions:{US:close},run:{savedAt:day+'T00:00:00Z'},listings:listings.map(row=>({...row,asOf:day}))});
const held=symbol=>({market:'US',symbol});

const valuation=(price=72,inputs={},symbol='AAA')=>mapDay({
 day:today,us:close,tw:null,saved:today+'T05:00:00Z',n:1,items:[
 ['US',symbol,'equity-forward-eps','ready','USD',today,close,close,price,80,100,130,
  84,79,74,110,130,84,'2026-11-14',[],20,.25,'2026-09-30',null,4,
  {eps:4,growth:17.2,cashFlow:1200000000,...inputs},0,20]]
});
test('a conservative price keeps the current tier and can change the outcome without changing the signal',()=>{
 const [r]=computeResearch({positions:[held('AAA')],batches:[valuation()]});
 const x=r.holdings[0],p=priceGuide(x);
 assert.equal(p.entry,'$74.00 以下');
 assert.equal(p.stress,59.2);
 assert.match(p.alternative,/59\.20 以下，尚未到價/);
 assert.equal(p.margin,26);
 assert.equal(scenarioEvidence(x).profit,5);
 assert.equal(scenarioEvidence(x,true).profit,4);
 assert.match(thesis(x).comparison,/成長 25%.*14.4 倍/);
 assert.match(thesis(x,true).comparison,/持平.*18 倍/);
 assert.match(thesis(x,true).underStress,/未達/);
 const cheaper=computeResearch({positions:[held('AAA')],batches:[valuation(59.2)]})[0].holdings[0];
 assert.match(priceGuide(cheaper).alternative,/也已到價/);
 assert.match(thesis(x).support,/營收年增 17.2%.*12 億美元/);
 assert.equal(x.gate.stage,'deepBuy');
 assert.equal(r.groups.add.length,1);
 assert.equal(x.model.scenarios.base,100);
 assert.doesNotMatch(researchLines(r).join(' '),/試算 1 股|單股試算|多 1 股/);
});
test('unowned candidates and exact price boundaries use the published tiers',()=>{
 for(const [price,stage,value] of [[74,'deepBuy',74],[74.01,'add',79],[79,'add',79],[84,'firstBuy',84],[85,'firstBuy',84]]){
  const [r]=computeResearch({positions:[],batches:[valuation(price)]},10);
  const x=r.picks[0],p=priceGuide(x);
  assert.equal(p.title,'買入觀察價');
  assert.equal(p.stage,stage);
  assert.equal(p.limit,value);
  assert.equal(p.reached,price<=value);
  assert.equal(x.gate,null);
 }
});
test('negative cash, capex pressure and adjusted earnings have distinct evidence',()=>{
 const pick=inputs=>computeResearch({positions:[],batches:[valuation(50,inputs)]})[0].picks[0];
 assert.match(thesis(pick({cashFlow:-200000000})).brief,/現金流為負/);
 assert.match(thesis(pick({operatingCashFlow:100,capitalExpenditure:82})).brief,/82%/);
 assert.equal(thesis(pick({operatingCashFlow:0,capitalExpenditure:82})).warning,false);
 const [r]=computeResearch({positions:[held('QCOM')],batches:[valuation(145,{eps:5,normalizedEps:4},'QCOM')]});
 const x=r.holdings[0];
 assert.equal(priceGuide(x).value,'$110.00 以上');
 assert.match(thesis(x).basis,/一次性稅務利益/);
 assert.equal(scenarioEvidence(x).profit,5);
 assert.match(planningLine(x),/回落至 \$84.00/);
});
test('old, mismatched, incomplete and fund data never manufacture earnings or entry signals',()=>{
 const [r]=computeResearch({positions:['AAA','BBB','ETF'].map(held),batches:[
  batch(today,equity('AAA',66),equity('BBB',16,{status:'pending'}),equity('ETF',20,{method:'fund-market-range'}))]});
 const x=r.groups.add[0];
 assert.equal(scenarioEvidence(x),null);
 assert.equal(thesis(x).support,'');
 assert.doesNotMatch(thesis(x).comparison,/預估每股盈餘/);
 x.model.evidence={baseEps:1};
 x.model.growth=.1;
 x.model.multiple=16;
 assert.equal(scenarioEvidence(x),null);
 for(const row of [...r.groups.fund,...r.groups.pending]){
  assert.equal(priceGuide(row),null);
  assert.doesNotMatch(planningLine(row),/加碼觀察價|買入觀察價/);
 }
});

test('same session is a repeat, a missing comparison is not a new pick, cutoff is inclusive',()=>{
 const data={positions:[],batches:[
  batch(today,equity('AAA',70),equity('BBB',55),equity('CCC',34),equity('DDD',75)),
  batch(yesterday,equity('AAA',70),equity('BBB',75),equity('DDD',58)),
  batch(before,equity('AAA',70),equity('CCC',33))]};
 const [r]=computeResearch(data);
 assert.equal(r.sameSession,true);
 assert.deepEqual(r.picks.map(x=>[x.symbol,x.change,x.streak,x.sessions]),[
  ['CCC','無前日比較',1,1],['BBB','沿用收盤日',1,1],['AAA','沿用收盤日',1,1]]);
 assert.equal(r.added,0);
 assert.equal(r.continued,0);
 assert.equal(r.picks.at(-1).sameClose,true);
 assert.deepEqual(r.dropped,[]);
 assert.deepEqual(r.revised,['DDD']);
 assert.equal(computeResearch(data,20)[0].continued,0);
 const moved=structuredClone(data);
 for(const [i,b] of moved.batches.entries()){
  b.marketSessions.US=['2026-12-24','2026-12-23','2026-12-22'][i];
  for(const x of b.listings)x.quote.sessionDate=b.marketSessions.US;
 }
 const [next]=computeResearch(moved);
 assert.deepEqual(next.picks.map(x=>[x.symbol,x.change,x.streak,x.sessions]),[
  ['CCC','無前日比較',1,1],['BBB','新入選',1,1],['AAA','持續',3,3]]);
 assert.equal(next.added,1);
 assert.equal(next.continued,1);
 assert.deepEqual(next.dropped.map(x=>[x.symbol,x.comparable]),[['DDD',true]]);
 assert.equal(computeResearch(moved,20)[0].continued,3);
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
 const earlier=data.batches[1];
 earlier.marketSessions.US='2026-12-23';
 for(const item of earlier.listings)item.quote.sessionDate=earlier.marketSessions.US;
 const [r,prior]=computeResearch(data,30,['US:AAA','US:DDD']);
 assert.deepEqual(r.tracked.map(x=>[x.symbol,x.change]),[['AAA','退出名單'],['DDD','資料待補']]);
 assert.equal(r.tracked[1].history[1].discount,60);
 assert.deepEqual(r.dropped.map(x=>[x.symbol,x.comparable]),[['AAA',true]]);
 assert.deepEqual(r.unverified,['DDD']);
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

test('UI-17 cross-batch fund and equity disagreement keeps the holding but suspends comparisons in either direction',()=>{
 for(const reverse of [false,true]){
  const fund=equity('AAA',62,{method:'fund-market-range'}),stock=equity('AAA',60);
  const data={positions:[held('AAA'),held('BBB')],batches:[
   batch(today,reverse?fund:stock,equity('BBB',60)),batch(yesterday,reverse?stock:fund)]};
  const saved=JSON.stringify(data);
  const [now,past]=computeResearch(data,30,['US:AAA']);
  assert.equal(now.holdings.length,2);
  assert.deepEqual(now.picks.map(x=>x.symbol),['BBB']);
  assert.equal(now.screened.total,1);
  assert.equal(now.screened.comparable,1);
  assert.equal(now.groups.pending.length,1);
  assert.equal(now.groups.fund.length,0);
  for(const x of [now.groups.pending[0],now.tracked[0]]){
   assert.equal(x.classPending,true);
   assert.equal(x.gate,null);assert.equal(x.c,null);
   assert.equal(priceGuide(x),null);assert.match(x.why,/分類待核對/);
  }
  assert.equal(past.holdings.find(x=>x.symbol==='AAA').classPending,false);
  assert.equal(past.picks.length,reverse?1:0);
  assert.equal(JSON.stringify(data),saved);
 }
});
test('UI-17 model revisions within equities and different markets are separate from fund conflicts',()=>{
 const data={positions:[held('AAA')],batches:[batch(before,equity('AAA',60,{market:'TW',method:'tw-etf-nav-reference'})),
  batch(yesterday,equity('AAA',59,{method:'workday-forward-eps'})),batch(today,equity('AAA',61))]};
 const last=computeResearch(data).at(-1);
 assert.equal(last.holdings[0].classPending,false);
 assert.equal(last.picks.length,1);
});
