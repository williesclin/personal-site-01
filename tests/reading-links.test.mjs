import assert from 'node:assert/strict';
import test from 'node:test';
import {reportDestination,readingLinks,reportResume} from '../app/reading-links.mjs';
import {searchCatalog} from '../app/site-search.mjs';
test('filings and articles follow the active listing without copying personal options',()=>{
 for(const loc of ['zh-hant','en','ja','es','ko']){
  const [official,articles,reports,member]=readingLinks(loc,'/'+loc+'/reports/','?symbol=2330&market=TW&scope=held');
  for(const url of [official,articles]){assert.match(url,/q=2330/);assert.match(url,/market=TW/);assert.doesNotMatch(url,/held/)}
  assert.match(official,/group=official/);assert.match(reports,/symbol=2330/);assert.match(member,/editionSection=reports/);
  assert.doesNotMatch(reportDestination(loc,'2330','US'),/symbol=/);
 }
});
test('symbol on the current report takes priority over the incoming filter',()=>{
 const links=readingLinks('zh-hant','/zh-hant/reports/tsmc-advanced-node-mix-q3-2026/','?symbol=ADBE&market=US');
 assert.match(links[0],/q=2330/);assert.match(links[1],/market=TW/);
});
test('member report search and sign-in keep a narrow destination',()=>{
 const first=searchCatalog('Pro 報告','all','zh-hant')[0];
 assert.match(first.href,/editionSection=reports#daily-action/);
 assert.equal(reportResume('daily-action','?editionSection=reports&reportType=stock&scope=private').toString(),'editionSection=reports&reportType=stock');
 assert.equal(reportResume('daily-action','?editionSection=reports&valueScreen=bear'),undefined);
});
