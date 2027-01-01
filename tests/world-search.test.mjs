import {test} from 'node:test';
import assert from 'node:assert/strict';
import {searchCatalog} from '../app/site-search.mjs';
import {markets,marketDirectory,marketName,listings,listingLink} from '../app/world-listings.mjs';
import {publicLanguages} from '../app/public-locales.mjs';
test('all markets can be found in each interface language',()=>{
 for(const l of publicLanguages)for(const m of markets){
  const q=marketName(l,m);
  assert.equal(searchCatalog(q,'all',l)[0]?.href,marketDirectory(l,m),l+' '+q);
  assert.equal(searchCatalog(q,'stock',l).length,listings.filter(x=>x.market===m&&x.type==='stock').length);
 }
});
test('all added tickers open their local listing and keep existing ASML paths',()=>{
 for(const l of publicLanguages){
  for(const row of listings.filter(x=>!x.native)){
   const items=searchCatalog(row.symbol,'stock',l);
   assert.ok(items.some(x=>x.href===listingLink(l,row)),row.key+' '+l);
  }
  assert.equal(searchCatalog('ASML','stock',l)[0].href,'/'+l+'/assets/ASML/');
  assert.equal(searchCatalog('ASML.AS','stock',l)[0].id,'EU-ASML');
  assert.equal(searchCatalog('005380.KS','stock',l)[0].id,'KR-005380');
 }
});
