import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listings,listingRows,marketName,markets,listingName,listingLink,assetLink} from '../app/world-listings.mjs';
import {publicRoute} from '../app/public-content.mjs';
import {publicLanguages} from '../app/public-locales.mjs';
test('all five locales resolve the same market and symbol for each security',()=>{
 assert.equal(new Set(listings.map(x=>x.key)).size,listings.length);
 assert.equal(markets.length,5);
 assert.equal(publicLanguages.length,5);
 for(const locale of publicLanguages){
  for(const market of markets){
   const rows=listingRows({market,type:'stock'});
   assert.ok(marketName(locale,market)&&rows.some(x=>x.sales));
   for(const item of rows){
    assert.ok(listingName(locale,item));
    const href=new URL(listingLink(locale,item),'https://quantpathlabs.com');
    assert.equal(publicRoute(href.pathname).locale,locale);
    assert.equal(href.searchParams.get('market'),market);
    assert.equal(href.searchParams.get('symbol'),item.symbol);
    if(item.native)assert.ok(publicRoute(assetLink(locale,item)));
    else assert.equal(assetLink(locale,item),null);
    assert.ok(listingRows({market,query:listingName(locale,item)}).some(x=>x.key===item.key));
   }
  }
 }
});
test('no implied currency conversion, price, rank or valuation',()=>{
 for(const item of listings){
  assert.ok(!('price' in item||'close' in item||'valuation' in item));
  if(!item.native)assert.ok(new URL(item.source).protocol==='https:');
  if(item.sales){
   assert.equal(item.type,'stock');
   assert.ok(item.sales.amount>0);
   assert.match(item.sales.period,/^20\d\d-(0[1-9]|1[0-2])$/);
   assert.ok(new URL(item.sales.source).protocol==='https:');
  }
 }
 const pair=listingRows({query:'ASML'});
 assert.deepEqual(pair.map(x=>x.currency),['USD','EUR']);
 assert.equal(pair[0].sales.currency,'EUR');
 assert.equal(pair[0].sales.source,pair[1].sales.source);
 assert.deepEqual(listingRows({query:'ASML.AS'}).map(x=>x.key),['EU-ASML']);
 assert.equal(listingRows({market:'EU',type:'etf'}).length,0);
});
test('matching symbols in their own markets preserves zeros and local names',()=>{
 for(const [query,key] of [['삼성전자','KR-005930'],['000660','KR-000660'],['ソニー','JP-6758'],['任天堂','JP-7974'],['005380.KS','KR-005380'],['台積電','TW-2330'],['西門子','EU-SIE']]){
  assert.ok(listingRows({query}).some(x=>x.key===key),query);
 }
});
