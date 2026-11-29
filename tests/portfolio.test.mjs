import assert from 'node:assert/strict';
import test from 'node:test';
import {attachPortfolioQuotes, parsePositionCsv, portfolioDate, positionResearchLinks, positionStudyHref, reviewPortfolio, reviewPosition, validatePosition} from '../app/portfolio.mjs';

const today = '2026-11-29';
const base = {account: '券商A', market: 'US', symbol: 'IVV', quantity: '1.25', unit_cost: '500', reference_price: '540', price_date: '2026-11-27', buy_at_or_below: '540', sell_at_or_above: '600'};
const lastClose = {symbol: 'IVV', currency: 'USD', session_date: '2026-11-28', price_type: 'close', value: '600', source_key: 'source', rights_status: 'approved', quality_status: 'verified'};

test('portfolio CSV keeps account and market identity, ticker leading zeros, and omitted optional values', () => {
 const existing = validatePosition(base, today);
 const csv = '\uFEFF券商別名,市場,股票代號,股數,每股成本\r\n"券商A",US,ivv,3,500\r\n"券商 A",TW,0050.TW,200,40\r\n';
 const [us, tw] = parsePositionCsv(csv, [existing], today);
 assert.equal(us.buy_at_or_below, existing.buy_at_or_below);
 assert.equal(us.quantity, '3');
 assert.equal(tw.symbol, '0050');
 assert.equal(tw.currency, 'TWD');
 assert.throws(() => parsePositionCsv(csv + '券商A,US,IVV,1,500', [], today), /row:3:duplicate/);
 assert.throws(() => parsePositionCsv(csv + ',US,IVV,1,500', [], today), /row:3:account/);
 assert.throws(() => validatePosition({...base, price_date: '2026-11-30'}, today), /price_date/);
 assert.throws(() => validatePosition({...base, buy_at_or_below: '600'}, today), /threshold_order/);
});

test('daily review uses Taiwan date, actual closing prices with evidence, and pauses on stale inputs', () => {
 assert.equal(portfolioDate(new Date('2026-11-28T17:00:00Z')), today);
 const position = validatePosition(base, today);
 assert.deepEqual(reviewPosition(position, today), {cost: 625, value: 675, change: 50, price: 540, date: '2026-11-27', priceSource: null, stale: false, state: 'buy-threshold'});
 const [enriched] = attachPortfolioQuotes([position], [{...lastClose, price_type: 'adjusted_close'}, {...lastClose, rights_status: 'review_required'}, {...lastClose, currency: 'TWD'}, lastClose], today);
 assert.equal(reviewPosition(enriched, today).state, 'sell-threshold');
 assert.equal(reviewPosition(enriched, today).priceSource, 'source');
 assert.deepEqual(attachPortfolioQuotes([position], [{...lastClose, session_date: '2026-11-26'}], today), [position]);
 assert.equal(reviewPosition(position, '2026-12-02').state, 'stale-price');
 assert.equal(reviewPosition(position, '2026-12-01').state, 'buy-threshold');
 assert.equal(reviewPortfolio([position, enriched], today)[0].state, 'sell-threshold');
});

test('research links respect the listing market and exclude account details', () => {
 const us = validatePosition(base, today);
 const sameCodeDifferentMarket = validatePosition({...base, market: 'TW'}, today);
 assert.equal(positionResearchLinks('en', sameCodeDifferentMarket), null);
 assert.equal(positionResearchLinks('zh-hant', us).profile, '/zh-hant/assets/IVV/');
 assert.equal(positionStudyHref('zh-hant', [us, sameCodeDifferentMarket, us]), '/zh-hant/study/?symbols=IVV');
 assert.equal(positionResearchLinks('en', {...us, symbol: 'NVDA'}).news, '/en/news/?symbol=NVDA#events-heading');
});
