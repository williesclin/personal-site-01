import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {priorScreen,screenParams} from '../app/value-screen.mjs';
import {readingLinks} from '../app/reading-links.mjs';
import {caseId} from '../app/value-case.mjs';
import {positionBook} from '../app/member-desk/inventory.mjs';

test('P1 the market return link keeps the precise screen and discards foreign options',()=>{
 const original=screenParams('bear',{market:'TW',venue:'TPEx',threshold:31,scope:'outside'});
 const query=new URLSearchParams({fromScreen:original+'&return=evil&email=private'});
 assert.equal(priorScreen(query).toString(),original.toString());
 assert.equal(priorScreen('?fromScreen=https://example.org'),null);
});
test('P1 related links preserve a report-only ticker and single date',()=>{
 const [news,articles,reports]=readingLinks('zh-hant','/zh-hant/reports/','?symbol=4560&market=TW&day=2026-12-31');
 for(const url of [news,articles])assert.match(url,/q=4560.*market=TW.*from=2026-12-31.*to=2026-12-31/);
 assert.match(reports,/symbol=4560/);
});
test('P1 public case includes an anchored source trail in both locales',()=>{
 for(const locale of ['zh-hant','en']){
  const html=readFileSync('cloudflare-dist/client/'+locale+'/reports/'+caseId+'/index.html','utf8');
  for(const token of ['class="case-panel"','37.50%','4.31%','data-return','46.40','30.31','20','2026-12-31'])assert.ok(html.includes(token),token);
  for(const id of ['edition-sources','edition-chart-title','edition-chart-title-3']){
   assert.ok(html.includes('href="#'+id+'"'));assert.ok(html.includes('id="'+id+'"'));
  }
 }
});
test('P1 missing quotes invalidate only the affected currency, missing costs only the gain',()=>{
 const rows=new Map([['US:AMD',20],['US:NVDA',null],['TW:2330',30]].map(([id,close])=>[id,{id,market:id.split(':')[0],owned:true,close}]));
 const lots=[...rows.values()].map(x=>({market:x.market,symbol:x.id.split(':')[1],quantity:2,unitCost:null}));
 positionBook(rows,lots,{},'2026-12-31');
 assert.equal(rows.get('US:AMD').weight,null);
 assert.equal(rows.get('TW:2330').weight,100);
 assert.equal(rows.get('TW:2330').value,60);
 assert.equal(rows.get('TW:2330').pnl,null);
});
