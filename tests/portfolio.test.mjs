import assert from 'node:assert/strict';
import test from 'node:test';
import {attachPortfolioQuotes, parsePositionCsv, parsePositionPaste, portfolioDate, positionResearchLinks, positionStudyHref, reviewPortfolio, reviewPosition, summarizePortfolioReview, validatePosition} from '../app/portfolio.mjs';
import {portfolioEvidence, portfolioResearchDirection, portfolioResearchPrompt, publicModelEvidence} from '../app/portfolio-evidence.mjs';
import {configuredPortfolioModel, requestPortfolioModel} from '../cloudflare/portfolio-ai.mjs';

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

test('review coverage distinguishes missing prices from checks that did not reach a threshold', () => {
 const missing = validatePosition({account: base.account, market: 'US', symbol: 'AAPL', quantity: '4'}, today);
 const rows = positions => reviewPortfolio(positions, today);
 assert.deepEqual(summarizePortfolioReview(rows([missing])), {checked: 0, triggered: 0, needsPrice: 1, needsRule: 1});

 const checked = validatePosition({...base, reference_price: '560'}, today);
 assert.deepEqual(summarizePortfolioReview(rows([checked])), {checked: 1, triggered: 0, needsPrice: 0, needsRule: 0});
 const triggered = validatePosition({...base, symbol: 'SPY'}, today);
 const stale = validatePosition({...base, symbol: 'VTI', price_date: '2026-11-22'}, today);
 const noRule = validatePosition({...missing, symbol: 'MSFT', reference_price: '99', price_date: today}, today);
 assert.deepEqual(summarizePortfolioReview(rows([checked, triggered, stale, noRule, missing])), {checked: 2, triggered: 1, needsPrice: 2, needsRule: 2});
});

test('the external ChatGPT prompt contains only the public listing identity and research instructions', () => {
 const position = validatePosition({...base, market: 'TW', symbol: '0050.TW', quantity: '9876.1234'}, today);
 const publicListing = {market: position.market, symbol: position.symbol};
 for (const locale of ['en', 'zh-hant']) {
  const prompt = portfolioResearchPrompt(position, locale);
  assert.equal(prompt, portfolioResearchPrompt(publicListing, locale));
  assert.match(prompt, /0050.*(?:Taiwan market|台灣市場)/);
  assert.match(prompt, /7.*30/);
  assert.doesNotMatch(prompt, /9876\.1234|券商A|540|600/);
 }
});

test('quick import keeps missing costs unknown, preserves an existing cost, and flags duplicate tickers', () => {
 const position = validatePosition(base, today);
 const [updated, unknown] = parsePositionPaste('IVV +9\nMSFT, 2', base.account, 'US', [position], today);
 assert.equal(updated.quantity, '9');
 assert.equal(updated.unit_cost, base.unit_cost);
 assert.equal(updated.sell_at_or_above, base.sell_at_or_above);
 assert.equal(unknown.unit_cost, null);
 assert.equal(reviewPosition({...unknown, reference_price: '100', price_date: today}, today).change, null);
 assert.equal(parsePositionCsv('account,market,symbol,quantity\nBroker,TW,0050,200', [], today)[0].symbol, '0050');
 assert.throws(() => parsePositionPaste('0050 100\n\n0050.TW +200', base.account, 'TW', [], today), /row:3:duplicate/);
 assert.throws(() => parsePositionPaste('IVV -1', base.account, 'US', [], today), /row:1:quantity/);
});

const now = new Date('2026-11-29T08:00:00Z');
const accession = '0001045810-26-000088';
const filing = {kind: 'filing', sourceId: 'sec-edgar', accession, publishedOn: '2026-11-24', acceptedAt: '2026-11-24T15:00:00Z', url: 'https://www.sec.gov/Archives/edgar/data/1/index.htm', form: '8-K', items: '2.02,9.01', symbols: ['NVDA']};
const quarter = {start: '2026-04-27', end: '2026-07-26', revenue: {value: 10, filed: '2026-08-26', accession: '0001045810-26-000075'}};
const snapshots = {quarterly: {companies: [{symbol: 'NVDA', quarters: [quarter]}]}, equities: {companies: [{symbol: 'NVDA', years: []}]}};

test('filing windows deduplicate accessions and exclude future/unapproved sources', () => {
 const feed = {retrievedAt: '2026-11-29T07:00:00Z', runs: [{succeeded: 2}], documents: [filing, filing,
  {...filing, accession: '0001045810-26-000077', publishedOn: '2026-11-21', acceptedAt: '2026-11-21T15:00:00Z', items: ''},
  {...filing, accession: '0001045810-26-000099', acceptedAt: '2026-11-29T09:00:00Z'},
  {...filing, accession: '0001045810-26-000098', url: 'https://example.com/article'}]};
 const data = portfolioEvidence([{...base, symbol: 'NVDA'}, {market: 'TW', symbol: '0050'}, {market: 'TW', symbol: 'NVDA'}], {feed, quarterly: snapshots.quarterly, now});
 assert.equal(data[0].count7, 1);
 assert.equal(data[0].count30, 2);
 assert.equal(data[0].newerEarnings.id, accession);
 assert.equal(data[0].latestQuarterEnd, '2026-07-26');
 assert.equal(data[1].count7, null);
 assert.equal(data[2].scope, 'uncovered');
 assert.equal(portfolioEvidence([base], {feed, quarterly: snapshots.quarterly, now})[0].count30, null);
 const facts = publicModelEvidence(data[0], snapshots);
 assert.equal(facts.quarters[0].revenue, 10);
 assert.doesNotMatch(JSON.stringify(facts), /quantity|unit_cost|券商|account|threshold/);
});

test('GPT-6.2 receives public data only, requires real citations, and leaves directions in research review', async () => {
 const evidence = {symbol: 'NVDA', market: 'US', filings: [{id: accession}], quarters: [], years: [], newerEarnings: null};
 const conclusion = {stance: 'supportive', summary: {en: 'Evidence summary', zh: '證據摘要'}, counterpoint: {en: 'Caveat', zh: '反向證據'}, citations: [accession]};
 const fetcher = result => async (url, options) => {
  assert.equal(url, 'https://api.openai.com/v1/responses');
  const request = JSON.parse(options.body);
  assert.equal(request.model, 'gpt-6.2-astra');
  assert.equal(request.store, false);
  assert.equal(request.text.format.strict, true);
  assert.deepEqual(Object.keys(JSON.parse(request.input)), Object.keys(evidence));
  return Response.json({status: 'completed', output: [{type: 'message', content: [{type: 'output_text', text: JSON.stringify(result)}]}]});
 };
 assert.equal(configuredPortfolioModel({OPENAI_API_KEY: 'test'}), 'gpt-6.2-astra');
 assert.equal(configuredPortfolioModel({OPENAI_API_KEY: 'test', OPENAI_PORTFOLIO_MODEL: 'unknown'}), null);
 const args = {model: 'gpt-6.2-astra', key: 'test', evidence, now};
 const review = await requestPortfolioModel({...args, fetcher: fetcher(conclusion)});
 assert.equal(review.mode, 'shadow');
 assert.equal(portfolioResearchDirection({state: 'buy-threshold', priceSource: null}, {scope: 'current'}, review), 'needs-verified-price');
 assert.equal(portfolioResearchDirection({state: 'buy-threshold', priceSource: 'licensed-close'}, {scope: 'current'}, review), 'review-add');
 assert.equal(portfolioResearchDirection({state: 'sell-threshold', priceSource: 'licensed-close'}, {scope: 'current'}, review), 'watch');
 await assert.rejects(requestPortfolioModel({...args, fetcher: fetcher({...conclusion, citations: ['invented']})}), /Invalid model evidence/);
 const superseded = await requestPortfolioModel({...args, evidence: {...evidence, newerEarnings: {id: accession}}, fetcher: fetcher(conclusion)});
 assert.equal(superseded.stance, 'insufficient');
});
