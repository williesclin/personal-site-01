import test from 'node:test';
import assert from 'node:assert/strict';
import {computeResearch,researchLines} from '../app/member-desk/research.mjs';
import {inputCoverage} from '../app/member-desk/input-coverage.mjs';
import {memberOverview} from '../app/member-desk/member-start.mjs';
const day='2026-12-31',session='2026-12-30';
function model(symbol,patch={}){
 return {symbol,market:'US',method:'equity-forward-eps',marketSession:session,quote:{sessionDate:session,price:100},
  persisted:true,currency:'USD',asOf:day,status:'ready',levels:{firstBuy:80,add:75,deepBuy:60,trim:120,trimUpper:130,reentry:85},
  scenarios:{bear:80,base:100,bull:120},...patch};
}
function observe(listings,held=['AAA'],opts={}){
 const positions=held.map(symbol=>({symbol,market:'US',quantity:1,unitCost:90}));
 const source={positions,batches:[{day,marketSessions:{US:session},run:{savedAt:day+'T09:00Z'},listings,...opts}]};
 const [r]=computeResearch(source,20);
 const v=memberOverview({source,report:r,day,today:day});
 return {r,coverage:inputCoverage(r),lines:researchLines(r).join('\n'),tw:v.market[0],us:v.market[1]};
}
for(const [name,patch,opts] of [
 ['not stored',{persisted:false}],['wrong day',{asOf:'2026-12-29'}],['mismatched market session',{marketSession:'2026-12-28'}],
 ['stale close',{quote:{price:99,sessionDate:'2026-12-29'}}],['not priced',{quote:null}],['wrong currency',{currency:'TWD'}],
 ['conflicting sources',{missingDetails:[{key:'close-conflict'}]}],['public article',{publishedResearch:true}],
 ['invalid price',{quote:{sessionDate:session,price:0}}],['no saved run',{}, {run:null}],
 ['invalid date',{marketSession:'2026-11-31',quote:{sessionDate:'2026-11-31',price:10}},{marketSessions:{US:'2026-11-31'}}],
 ['future close',{marketSession:'2027-01-02',quote:{sessionDate:'2027-01-02',price:10}},{marketSessions:{US:'2027-01-02'}}]
])test('unavailable close / '+name,()=>{
 const {r,coverage,lines,us,tw}=observe([model('AAA',patch)],['AAA'],opts);
 assert.equal(coverage.gap,1);assert.equal(r.totals[0].value,null);assert.equal(r.holdings[0].action,'pending');
 assert.doesNotMatch(lines,/(評估[加減]碼|先觀察) 0 檔/);
 for(const action of ['評估加碼','評估減碼','先觀察'])assert.ok(lines.includes(action+' 待核對'));
 assert.match(us.summary,/待核對/);assert.match(tw.summary,/未持有/);
});
test('a valid zero is distinct from missing data',()=>{
 const {r,lines,us}=observe([model('AAA')]);
 assert.equal(r.totals[0].value,100);assert.match(lines,/評估加碼 0 檔/);assert.match(lines,/先觀察 1 檔/);
 assert.match(us.summary,/持倉可比 1 檔/);
});
test('a valid price alone is insufficient for action and all missing reasons survive',()=>{
 const {r,coverage,lines}=observe([model('AAA',{scenarios:null,missingDetails:[{key:'issuer-id'},{key:'recent-period'}]})]);
 assert.equal(coverage.gap,0);assert.equal(r.totals[0].value,100);assert.equal(coverage.ready,0);
 for(const text of [coverage.detail,r.holdings[0].why]){assert.match(text,/掛牌/);assert.match(text,/財報期間/)}
 assert.match(lines,/評估減碼 待核對/);
});
test('market research is independent of holdings',()=>{
 const {us,tw}=observe([model('AAA')],[]);
 assert.equal(us.comparable,1);assert.equal(us.summary,'');assert.equal(tw.summary,'');
});
test('funds do not count as stocks',()=>{
 const {us,coverage}=observe([model('AAA',{method:'fund-market-range'}),model('BBB')]);
 assert.equal(coverage.ready,0);assert.match(us.summary,/ETF/);assert.doesNotMatch(us.summary,/可比/);
});
test('partially covered holdings are not all-market results',()=>{
 const {us,coverage,lines}=observe([model('AAA'),model('BBB',{quote:null}),model('CCC')],['AAA','BBB']);
 assert.equal(us.comparable,2);assert.equal(coverage.ready,1);assert.match(us.summary,/持倉可比 1 檔.*1 檔待核對/);
 assert.match(lines,/可判斷範圍/);assert.match(lines,/先觀察 1 檔/);
});
