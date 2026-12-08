import assert from 'node:assert/strict';
import test from 'node:test';
import {articleDirectoryHref,newsReaderHref,readNewsReaderFilters} from '../app/news-reader-state.mjs';
import {localizeOfficialNewsEvent,matchesOfficialSourceLanguage} from '../app/official-news-language.mjs';
import {companyNewsQuery,readOfficialCompanyNews} from '../cloudflare/official-company-news.mjs';

test('original language shares valid public filters across interface languages',()=>{
 const search='?group=official&market=TW&q=2330&from=2026-12-01&sourceLanguage=zh-Hant&offset=18';
 const filters=readNewsReaderFilters(search);
 assert.equal(filters.sourceLanguage,'zh-hant');
 for(const locale of ['en','ja','ko','es','zh-hant']){
  const parsed=new URL(newsReaderHref(locale,filters),'https://quantpathlabs.com');
  assert.equal(parsed.pathname,`/${locale}/news/`);
  assert.equal(parsed.hash,'#news-search');
  assert.equal(parsed.searchParams.get('sourceLanguage'),'zh-hant');
  assert.deepEqual(readNewsReaderFilters(parsed.search),filters);
 }
 assert.equal(readNewsReaderFilters('?group=official').sourceLanguage,'');
 assert.equal(readNewsReaderFilters('?group=official&sourceLanguage=ja').sourceLanguage,'');
 assert.equal(readNewsReaderFilters('?group=mine&sourceLanguage=en').sourceLanguage,'');
 assert.equal(readNewsReaderFilters(search,{articleIndex:true}).sourceLanguage,'');
 assert.ok(!articleDirectoryHref('en',filters).includes('sourceLanguage='));
 assert.equal(readNewsReaderFilters('?sourceLanguage=en').sourceLanguage,'en');
});

test('original language is independent of translated headlines and unknown sources stay in All',()=>{
 const item={id:'legacy',source:'TWSE / MOPS',titles:{zh:'台積電公告',en:'2330 material announcement'}};
 const title=localizeOfficialNewsEvent(item,'en');
 assert.equal(title.status,'pending');
 assert.ok(matchesOfficialSourceLanguage(title.originalLanguage,'zh-hant'));
 assert.ok(!matchesOfficialSourceLanguage(title.originalLanguage,'en'));
 for(const original of ['ja','ko',null]){
  assert.ok(matchesOfficialSourceLanguage(original,''));
  assert.ok(!matchesOfficialSourceLanguage(original,'en'));
  assert.ok(!matchesOfficialSourceLanguage(original,'zh-hant'));
 }
});

test('archive filters tracked dual-listing announcements by source before pagination',async()=>{
 const zh={id:'twse-notice',source:'TWSE / MOPS',titles:{zh:'台積電公告',en:'2330 material announcement'}};
 const en={id:'sec-filing',source:'SEC EDGAR',titles:{zh:'台積電申報',en:'TSMC filing'}};
 const nonMatching={id:'test-ja',source:'Legacy archive',originalLanguage:'ja',titles:{en:'Translated headline',zh:'標題譯文'}};
 const env={SUPABASE_URL:'https://test-db.supabase.co',SUPABASE_ANON_KEY:'test-placeholder'};
 for(const [language,market,event] of [['zh-hant','TW',zh],['en','US',en]]){
  const query=companyNewsQuery(new URLSearchParams({symbol:'2330',sourceLanguage:language,limit:'1',offset:'1'}));
  assert.equal(query.sourceLanguage,language);
  const result=await readOfficialCompanyNews(env,query,async (url,options)=>{
   assert.match(url,/\/rpc\/search_official_company_news$/);
   const request=JSON.parse(options.body);
   assert.equal(request.p_symbol,'2330');
   assert.equal(request.p_market,market);
   assert.equal(request.p_offset,1);
   assert.equal(request.p_limit,1);
   return Response.json({events:[event,nonMatching],status:'ready',hasMore:true,nextOffset:2});
  });
  assert.deepEqual(result.events.map(({id})=>id),[event.id]);
  assert.equal(result.nextOffset,2);
 }
 const unsupported=companyNewsQuery(new URLSearchParams('market=TW&sourceLanguage=en'));
 const mismatch=await readOfficialCompanyNews(env,unsupported,()=>assert.fail('Mismatched market should not query another market'));
 assert.equal(mismatch.reason,'source-language-mismatch');
 assert.deepEqual(mismatch.events,[]);
 assert.equal(companyNewsQuery(new URLSearchParams('sourceLanguage=ja')),null);
});
