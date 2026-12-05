import assert from 'node:assert/strict';
import test from 'node:test';
import {holdingDataHref, matchesHoldingDataFilter, readHoldingDataFilter} from '../app/portfolio-action-view.mjs';

test('dashboard coverage links keep the locale and open the selected holdings data filter', () => {
 for (const [locale, filter] of [['zh-hant','close'],['en','valuation']]) {
  const target = new URL(holdingDataHref(locale,filter),'https://quantpathlabs.com');
  assert.equal(target.pathname,`/${locale}/`);
  assert.equal(target.hash,'#daily-action');
  assert.equal(target.searchParams.get('portfolioView'),'held');
  assert.equal(readHoldingDataFilter(target.search,target.hash),filter);
 }
});

test('the coverage filter only seeds the current holdings route', () => {
 assert.equal(readHoldingDataFilter('?portfolioView=held&portfolioData=close','#portfolio-history'),'all');
 assert.equal(readHoldingDataFilter('?portfolioView=watch&portfolioData=valuation','#daily-action'),'all');
 assert.equal(readHoldingDataFilter('?portfolioView=held&portfolioData=all','#daily-action'),'all');
 assert.equal(readHoldingDataFilter('?portfolioView=held&portfolioData=valuation&actionSymbol=MSFT&actionMarket=US','#daily-action'),'all');
});

test('coverage filters include only matching U.S. listings and preserve the all-listings reset', () => {
 const checked={close:'current',levels:'saved'};
 assert.equal(matchesHoldingDataFilter(checked,'close'),false);
 assert.equal(matchesHoldingDataFilter(checked,'valuation'),true);
 assert.equal(matchesHoldingDataFilter({close:'missing',levels:'current'},'valuation'),false);
 assert.equal(matchesHoldingDataFilter({close:'missing',levels:'current'},'close'),true);
 assert.equal(matchesHoldingDataFilter(undefined,'close'),false);
 assert.equal(matchesHoldingDataFilter(undefined,'valuation'),false);
 assert.equal(matchesHoldingDataFilter(undefined,'all'),true);
});
