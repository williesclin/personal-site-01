import test from 'node:test';
import assert from 'node:assert/strict';
import {deskSnapshot} from '../cloudflare/member-desk.mjs';
import {memberDeskRoute} from '../app/member-access.mjs';
import {computeResearch} from '../app/member-desk/research.mjs';
import {memberOverview,marketLinks,pageSlice} from '../app/member-desk/member-start.mjs';

const today='2026-12-31',prior='2026-12-30';
function equity(symbol,price,options={}){
 return {symbol,market:'US',currency:'USD',method:'equity-forward-eps',status:'ready',
  persisted:true,asOf:today,quote:{price,sessionDate:prior},scenarios:{bear:80,base:100,bull:130},
  levels:{deepBuy:50,add:65,firstBuy:78,trim:112,trimUpper:130,reentry:78},missingDetails:[],...options};
}
const batch=listings=>({day:today,marketSessions:{US:prior,TW:today},run:{savedAt:today+'T01:00:00Z'},listings});
const holding=symbol=>({market:'US',symbol,quantity:1,unitCost:null});
function view(positions,listings){
 const source={positions,batches:[batch(listings)]};
 const [report]=computeResearch(source);
 return memberOverview({source,report,day:today,today});
}

test('No holdings, no research and no editions still produce a usable Pro state',()=>{
 const data=deskSnapshot({today,asOf:today,fetched:today+'T01:00:00Z',history:[],positions:[],days:[],batches:[],events:[],coverage:[],watchlist:[]});
 const v=memberOverview({source:data.research,report:undefined,day:data.days[0].day,today});
 assert.equal(v.holdings,0);assert.equal(v.showBriefing,false);assert.equal(v.noCoverage,false);
 assert.deepEqual(v.market.map(m=>[m.comparable,m.summary]),[[0,''],[0,'']]);
 assert.equal(v.showPrivate,false);assert.equal(v.current,false);
 assert.match(v.detail,/直接選股、閱讀報告/);
 assert.deepEqual(v.market.map(m=>m.code),['TW','US']);
});
test('Four destinations bypass the private holdings screen and preserve the chosen market, direction and threshold',()=>{
 for(const market of ['US','TW']){
  const entries=marketLinks(market,20);
  for(const [key,intent] of [['low','discount'],['high','premium']]){
   const url=new URL(entries[key],'https://example.test');
   assert.equal(url.hash,'#daily-action');
   assert.equal(memberDeskRoute('daily-action','zh-hant',url.search),false);
   assert.equal(url.searchParams.get('screenMarket'),market);
   assert.equal(url.searchParams.get('valueScreen'),intent);
   assert.equal(url.searchParams.get('screenThreshold'),'20');
   assert.equal(url.searchParams.has('screenScope'),false);
  }
 }
 assert.throws(()=>marketLinks('other',20),RangeError);
});
test('No holdings does not suppress a comparable report',()=>{
 const v=view([],[equity('AAA',69)]);
 assert.equal(v.noCoverage,false);assert.equal(v.market[1].comparable,1);assert.equal(v.showBriefing,false);
});
test('Holdings without a current quote or valid valuation do not generate an action summary',()=>{
 const v=view([holding('AAA'),holding('BBB'),holding('CCC')],[
  equity('AAA',55,{quote:{price:55,sessionDate:'2026-12-28'}}),
  equity('BBB',62,{scenarios:null}),
  equity('CCC',50,{missingDetails:[{key:'close-conflict'}]})]);
 assert.equal(v.showBriefing,false);assert.match(v.title,/3 檔持倉待核對/);
 assert.match(v.detail,/缺當期收盤 2 檔/);assert.match(v.detail,/估值待補 1 檔/);
 assert.doesNotMatch(v.title+v.detail,/加碼|減碼|升級/);
});
test('Current holdings can show an eligible change summary',()=>{
 const v=view([holding('AAA')],[equity('AAA',55)]);
 assert.equal(v.showBriefing,true);assert.match(v.detail,/可比較 1 檔/);
});
test('A previous edition cannot be used as a current recommendation',()=>{
 const source={positions:[holding('AAA')],batches:[batch([equity('AAA',65)])]};
 const report=computeResearch(source)[0];
 const v=memberOverview({source,report,day:today,today:'2027-01-01'});
 assert.equal(v.showBriefing,false);assert.equal(v.market[1].comparable,0);
 assert.match(v.title,/等待/);
});
test('Incomplete inventory cannot be confused with an empty account',()=>{
 const v=memberOverview({source:{},report:undefined,day:today,today});
 assert.equal(v.holdings,null);assert.match(v.title,/待確認/);
});
test('Sorting groups markets first; a discount in one market does not outrank the other market',()=>{
 const report=computeResearch({positions:[],batches:[batch([
  equity('AAA',48),equity('2330',68,{market:'TW',currency:'TWD',quote:{sessionDate:today,price:68}}),
  equity('BBB',66)])]})[0];
 assert.deepEqual(report.picks.map(x=>x.id),['TW:2330','US:AAA','US:BBB']);
});
for(const size of [100,1000,5000]){
 test(size+' synthetic stocks: ordered, unique, paginated and stable on page return',()=>{
  const listings=Array.from({length:size},(_,i)=>equity('S'+String(i).padStart(5,'0'),50+(i%20)));
  const [report]=computeResearch({positions:[],batches:[batch(listings)]});
  assert.equal(report.picks.length,size);
  const pages=pageSlice(report.picks,1).pages;
  assert.equal(pages,size/25);
  const sequence=Array.from({length:pages},(_,i)=>pageSlice(report.picks,i+1).rows).flat();
  assert.equal(new Set(sequence.map(x=>x.id)).size,size);
  assert.equal(pageSlice(report.picks,pages+1).page,pages);
  assert.deepEqual(pageSlice(report.picks,2).rows,sequence.slice(25,50));
  assert.ok(sequence.every((x,i)=>i===0||x.c.discount<=sequence[i-1].c.discount));
 });
}
