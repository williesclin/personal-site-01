import test from 'node:test';
import assert from 'node:assert/strict';
import {deskSnapshot} from '../cloudflare/member-desk.mjs';
import {memberDeskRoute,isWorkspaceHash} from '../app/member-access.mjs';
import {computeResearch} from '../app/member-desk/research.mjs';
import {makeDraft,researchLocation} from '../app/member-desk/model.mjs';

test('returning to the latest positions clears stale historical filters but keeps locale',()=>{
 const href='https://example.org/zh-hant/?memberLang=zh-hant&group=updated&asOf=2026-12-26#positions';
 assert.equal(researchLocation(href,'','all'),'/zh-hant/?memberLang=zh-hant#positions');
 assert.equal(researchLocation(href,'2026-12-25','changes'),'/zh-hant/?memberLang=zh-hant&group=changes&asOf=2026-12-25#positions');
});
const today='2026-12-27',prior='2026-12-26',session='2026-12-24';
const batch=day=>({day,us:session,tw:null,saved:day+'T05:00:00Z',n:1,items:[
 ['US','AAA','equity-forward-eps','ready','USD',day,session,session,60,80,100,120,78,65,50,112,130,78,null,[],20,.12]
]});
const sample=()=>({today,fetched:today+'T07:00:00Z',asOf:today+' 15:00',watchlist:['AAA'],events:[],coverage:[],
 positions:[{market:'US',symbol:'AAA',quantity:5,account:'ignored'}],history:[{day:prior,market:'US',symbol:'AAA',quantity:5}],
 days:[],batches:[batch(today),batch(prior)]});
test('new member views preserve existing journal, language and report destinations',()=>{
 for(const view of ['dashboard','positions','watchlist','daily-action','discount']){
  assert.ok(isWorkspaceHash('#'+view));assert.ok(memberDeskRoute(view,'zh-hant',''));
  assert.ok(!memberDeskRoute(view,'en',''));
  assert.ok(!memberDeskRoute(view,'zh-hant','?classic=1'));
 }
 for(const param of ['valueScreen','actionSymbol','portfolioView','editionSection','reportId']){
  assert.ok(!memberDeskRoute('daily-action','zh-hant','?'+param+'=test'));
 }
 assert.ok(memberDeskRoute('positions','zh-hant','?group=changes&asOf='+prior));
});
test('scoped daily projection matches the preview model without copying account labels or inventing editions',()=>{
 const src=sample();
 const d=deskSnapshot(src);
 assert.equal(d.days[0].captured,null);
 assert.ok(!JSON.stringify(d).includes('ignored'));
 const [r]=computeResearch(d.research);
 assert.equal(r.holdings.length,1);assert.equal(r.holdings[0].gate.limit,65);
 assert.equal(r.updates.length,0);assert.equal(r.holdings[0].unitCost,null);
 src.batches[0].n=2;
 assert.throws(()=>deskSnapshot(src),/Incomplete/);
});
test('a missing daily snapshot never assigns current quantities to a historical date',()=>{
 const src=sample();
 src.batches.shift();src.positions[0].quantity=18;
 const [r]=computeResearch(deskSnapshot(src).research);
 assert.equal(r.holdings[0].quantity,5);
 src.history=[];
 const [unknown]=computeResearch(deskSnapshot(src).research);
 assert.equal(unknown.knownInventory,false);
});
test('a US-only journal does not turn TW holdings into new purchases',()=>{
 const src=sample();
 src.positions.push({market:'TW',symbol:'2330',quantity:1});
 const [r]=computeResearch(deskSnapshot(src).research);
 assert.equal(r.holdings.find(x=>x.market==='TW').diff.state,'unknown');
});
test('browser edits coexist with newly synced watchlist entries, with no server writes',()=>{
 const data={...deskSnapshot(sample()),online:true,plan:'pro',watchlist:['NVDA','IVV']};
 const draft=makeDraft(data,null);draft.list=['IVV','AMD'];
 const next=makeDraft({...data,watchlist:['NVDA','QCOM']},draft);
 assert.deepEqual(next.list,['AMD','QCOM']);
 assert.deepEqual(data.watchlist,['NVDA','IVV']);
});
