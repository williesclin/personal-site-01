import assert from 'node:assert/strict';
import test from 'node:test';
import {searchCatalog} from '../app/site-search.mjs';

const hyundai='hyundai-ulsan-ev-ramp-2026';

test('article search finds issuer subjects in each reader language',()=>{
 for(const locale of ['en','ja','ko','es','zh-hant']){
  for(const query of ['005380','００５３８０','005380.KS','Hyundai Motor']){
   assert.ok(searchCatalog(query,'article',locale).some(result=>result.id===hyundai),`${locale}: ${query}`);
  }
  assert.ok(!searchCatalog('005380.T','article',locale).some(result=>result.id===hyundai));
  assert.ok(searchCatalog('690A.T','article',locale).some(result=>result.id==='jpx-690a-691a-listing-2026'));
 }
});

test('search reports the destination and actual text languages independently',()=>{
 for(const locale of ['ja','ko','es']){
  const [article]=searchCatalog('005380','article',locale);
  assert.equal(article.href,`/en/news/${hyundai}/`);
  assert.equal(article.destinationLocale,'en');
  assert.equal(article.titleLocale,'en');
  assert.equal(article.summaryLocale,'en');
  const fund=searchCatalog('IVV','etf',locale).find(result=>result.id==='IVV');
  assert.equal(fund.destinationLocale,locale);
  assert.equal(fund.summaryLocale,locale);
 }
 const [article]=searchCatalog('005380','article','zh-hant');
 assert.equal(article.href,`/zh-hant/news/${hyundai}/`);
 assert.equal(article.destinationLocale,'zh-hant');
 assert.equal(article.titleLocale,'zh-hant');
 assert.equal(article.summaryLocale,'zh-hant');
});

test('Taiwan exchange-qualified symbols resolve on the same listing in every language',()=>{
 for(const locale of ['en','zh-hant','ja','ko','es']){
  for(const [code,type] of [['0050','etf'],['006208','etf'],['2330','stock']]){
   for(const query of [code+'.TW',code+'.tw']){
    assert.equal(searchCatalog(query,'all',locale)[0]?.symbol,code);
    assert.deepEqual(searchCatalog(query,type,locale).map(row=>row.symbol),[code]);
    assert.ok(searchCatalog(query,'article',locale).some(row=>row.symbols?.includes(code)));
   }
   assert.ok(!searchCatalog(code+'.KS',type,locale).some(row=>row.symbol===code));
  }
 }
});
