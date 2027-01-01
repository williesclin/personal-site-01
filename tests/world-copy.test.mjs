import assert from 'node:assert/strict';
import test from 'node:test';
import {marketDirectoryCopy} from '../app/localized-ui/market-directory-copy.mjs';
import {publicText} from '../app/localized-ui/scope.mjs';
test('homepage and research labels resolve to the intended locale',()=>{
 for(const [label,translations] of Object.entries(marketDirectoryCopy)){
  for(const [i,locale] of ['ja','ko','es'].entries()){
   assert.ok(translations[i]&&translations[i]!==label);
   assert.equal(publicText(locale,label),translations[i],label);
  }
  assert.equal(publicText('en',label),label);
 }
});
