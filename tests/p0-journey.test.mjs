import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialJourney,validateJourney} from '../app/research-journey.mjs';
import {studyListing,addToStudy,listingStudyHref} from '../app/study-listing.mjs';
import {safeReturnPath} from '../app/return-path.mjs';
import {readResearchReportFilters,researchReportQuery,publicResearchReports} from '../app/research-edition-public.mjs';
import {searchCatalog} from '../app/site-search.mjs';

test('P0 comparison preserves issuing market, rejects a mismatch and keeps unsupported listings out of the model',()=>{
 for(const [market,symbol,valid,ready] of [['TW','2330',true,false],['US','2330',false,false],['US','AVGO',true,true],['TW','0050',true,true]]){
  const link=listingStudyHref('zh-hant',market,symbol);
  const url=new URL(safeReturnPath(link,'zh-hant'),'https://example.invalid');
  const {item,supported}=studyListing(url.searchParams);
  assert.equal(!!item,valid);
  assert.equal(supported,ready);
  if(item)assert.equal(item.key,market+'-'+symbol);
 }
 assert.equal(studyListing(new URLSearchParams('saved=test&listingSymbol=2330&listingMarket=TW')),null);
});
test('P0 proposals never overwrite a full draft or duplicate symbols',()=>{
 const full={...initialJourney(),notes:'unchanged'};
 const original=structuredClone(full);
 assert.deepEqual(addToStudy(full,'AVGO'),{journey:original,replace:'AVGO'});
 assert.deepEqual(full,original);
 const small={...full,symbols:['NVDA']};
 assert.deepEqual(addToStudy(small,'NVDA').journey,small);
 const next=validateJourney(addToStudy(small,'AVGO').journey);
 assert.deepEqual(next.symbols,['NVDA','AVGO']);assert.equal(next.notes,'unchanged');
});
test('P0 latest, disclosure, search and navigation are present in the public build',async()=>{
 const html=await readFile('cloudflare-dist/client/zh-hant/index.html','utf8');
 for(const token of ['latest-official','daily-value-latest','latest-editorial','免費帳號不含此工具','>選股<','研究案例'])assert.ok(html.includes(token),token);
 assert.doesNotMatch(html,/AI 選股/);
 assert.ok(html.indexOf('latest-official')<html.indexOf('home-news-story--lead'));
 for(const q of ['台股低估','美股低估']){
  const hit=searchCatalog(q,'all','zh-hant').find(x=>x.id==='member-value-screen');
  assert.match(hit.summary,/暫不開放申購/);assert.match(hit.href,/screenMarket=(TW|US)/);
 }
});
test('P0 static cases retain canonical pages and use the same validated report filters as the React index',async()=>{
 const query=researchReportQuery(readResearchReportFilters('?topic=valuation&market=TW&day=2026-02-31&format=deep&page=2&extra=bad'));
 assert.equal(query,'?topic=valuation&format=deep&market=TW&page=2');
 assert.equal(await readFile('cloudflare-dist/client/report-filters.js','utf8'),await readFile('app/report-filters.mjs','utf8'));
 for(const locale of ['zh-hant','en']){
  const cases=publicResearchReports(locale).filter(r=>r.topic==='valuation');
  assert.ok(cases.length);
  for(const item of cases){
   const path='/'+locale+'/reports/'+item.id+'/';
   const html=await readFile('cloudflare-dist/client'+path+'index.html','utf8');
   assert.ok(html.includes('https://quantpathlabs.com'+path));
   const source=await readFile('public'+path+'index.html','utf8');
   const articles=text=>text.match(/<article\b[\s\S]*?<\/article>/g)??[];
   assert.equal(articles(source).length,1);
   assert.deepEqual(articles(html),articles(source));
   assert.ok(html.includes('class="edition-back-all"'));
   assert.ok(html.includes('src="/report-back.js"'));
   assert.ok(html.includes(locale==='zh-hant'?'研究案例':'Case study'));
  }
 }
});
