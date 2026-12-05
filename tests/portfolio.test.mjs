import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import test from 'node:test';
import {attachPortfolioQuotes, nextPortfolioDayDelay, parsePositionCsv, parsePositionPaste, portfolioDate, positionResearchLinks, positionStudyHref, reviewPortfolio, reviewPosition, summarizePortfolioReview, validatePosition} from '../app/portfolio.mjs';
import {buildDailyPortfolioReview, portfolioEvidence, portfolioEvidenceHref, portfolioResearchDirection, portfolioResearchPrompt, publicModelEvidence} from '../app/portfolio-evidence.mjs';
import {referencePriceState} from '../app/portfolio-action-view.mjs';
import {configuredPortfolioModel, requestMemberPortfolioReview, requestPortfolioModel} from '../cloudflare/portfolio-ai.mjs';
import {openPortfolioApiKey, sealPortfolioApiKey} from '../cloudflare/portfolio-credentials.mjs';
import {findPhotoColumns, photoImportRow} from '../app/portfolio-photo.mjs';

const today = '2026-11-29';
const collectionKeyFixture = ['sb','secret',randomUUID()].join('_');
const base = {account: '券商A', market: 'US', symbol: 'IVV', quantity: '1.25', unit_cost: '500', reference_price: '540', price_date: '2026-11-27', buy_at_or_below: '540', sell_at_or_above: '600'};
const lastClose = {symbol: 'IVV', currency: 'USD', session_date: '2026-11-28', price_type: 'close', value: '600', source_key: 'source', rights_status: 'approved', quality_status: 'verified'};

test('evidence links only expose absolute HTTPS links without URL credentials',()=>{
 assert.equal(portfolioEvidenceHref('https://www.sec.gov/Archives/sample.htm#earnings'),'https://www.sec.gov/Archives/sample.htm#earnings');
 for(const value of ['http://example.com','//example.com','javascript:alert(1)','https://user:pass@example.com/','https:///','/local',undefined])
  assert.equal(portfolioEvidenceHref(value),null);
});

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

test('portfolio refresh timer follows the Taipei boundary through a calendar year change', () => {
 const before = new Date('2026-12-31T15:59:59.875Z');
 const after = new Date('2026-12-31T16:00:00.125Z');
 assert.equal(portfolioDate(before),'2026-12-31');
 assert.equal(nextPortfolioDayDelay(before),125);
 assert.equal(portfolioDate(after),'2027-01-01');
 assert.equal(nextPortfolioDayDelay(after),86_399_875);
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

test('holding prices distinguish a pending or failed lookup from a confirmed missing or past reference', () => {
 const context={market:'US',today:'2026-12-04',expectedSession:'2026-12-03',journalStatus:'ready'};
 assert.equal(referencePriceState(null,{...context,journalStatus:'loading'}),'loading');
 assert.equal(referencePriceState(null,{...context,journalStatus:'unavailable'}),'unavailable');
 assert.equal(referencePriceState(null,{...context,valuationStatus:'unavailable'}),'unavailable');
 assert.equal(referencePriceState(null,context),'missing');
 assert.equal(referencePriceState({date:'2026-12-03'},context),'current');
 assert.equal(referencePriceState({date:'2026-12-02'},context),'older');
 assert.equal(referencePriceState({date:'2026-12-02'},{...context,expectedSession:null,journalStatus:'loading'}),'saved');
 assert.equal(referencePriceState({date:'2026-11-25'},{...context,expectedSession:null,journalStatus:'unavailable'}),'older');
 assert.equal(referencePriceState({date:'2026-12-04'},context),'saved');
 assert.equal(referencePriceState({date:'2026-12-04'},{...context,market:'TW'}),'saved');
});

test('research links respect the listing market and exclude account details', () => {
 const us = validatePosition(base, today);
 const sameCodeDifferentMarket = validatePosition({...base, market: 'TW'}, today);
 assert.equal(positionResearchLinks('en', sameCodeDifferentMarket), null);
 assert.equal(positionResearchLinks('zh-hant', us).profile, '/zh-hant/assets/IVV/');
 assert.equal(positionStudyHref('zh-hant', [us, sameCodeDifferentMarket, us]), '/zh-hant/study/?symbols=IVV');
 assert.equal(positionResearchLinks('en', {...us, symbol: 'NVDA'}).news, '/en/news/?reader=1&q=NVDA&market=US&group=official#official-company-updates');
 assert.equal(positionResearchLinks('es', {...us, symbol: 'NVDA'}).news, '/es/news/?reader=1&q=NVDA&market=US&group=official#official-company-updates');
 assert.equal(positionResearchLinks('zh-hant', {...us, market:'TW',symbol:'0050'}).news, '/zh-hant/assets/0050/#asset-updates');
 assert.equal(positionResearchLinks('ja', {...us, market:'TW',symbol:'006208'}).news, '/ja/assets/006208/#asset-updates');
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

test('screenshot recognition pairs the closest populated quantity column and preserves Taiwan ticker zeros', () => {
 const word = (text, x, y, width = text.length * 8, confidence = 93) => ({text, confidence, bbox: {x0: x, x1: x + width, y0: y, y1: y + 16}});
 const words = [word('TICKER', 30, 15), word('SHARES', 150, 15), word('PRICE', 280, 15),
  word('0050', 30, 44), word('+5', 174, 44), word('76.50', 265, 44),
  word('00878', 30, 74), word('+10', 166, 75), word('45.15', 265, 75),
  word('00919', 30, 104, 40, 58), word('+1,250', 142, 104), word('31.65', 265, 104)];
 const photo = findPhotoColumns(words, 'TW');
 const rows = photo.rows.map(({ticker, quantity}) => photoImportRow(ticker, quantity, 'TW'));
 assert.deepEqual(rows.map(({symbol, quantity, include}) => [symbol, quantity, include]), [['0050', '5', true], ['00878', '10', true], ['00919', '1250', false]]);
 assert.equal(findPhotoColumns([word('TITLE', 30, 15)], 'US'), null);
});

test('personal API keys use fresh encryption and cannot be replayed for a different member', async () => {
 const secret = 'bb'.repeat(32), key = 'sk-proj-' + 'synthetic_'.repeat(4);
 const envelope = await sealPortfolioApiKey(secret, 'member-a', key);
 assert.notEqual(envelope, await sealPortfolioApiKey(secret, 'member-a', key));
 assert.ok(!envelope.includes(key));
 assert.equal(await openPortfolioApiKey(secret, 'member-a', envelope), key);
 await assert.rejects(openPortfolioApiKey(secret, 'member-b', envelope));
 await assert.rejects(openPortfolioApiKey('aa'.repeat(32), 'member-a', envelope));
 await assert.rejects(sealPortfolioApiKey(secret, 'member-a', 'not-a-provider-key'));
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

test('member research only sends the public listing and counts dated search results once', async () => {
 const url = 'https://www.sec.gov/public-filing', older = 'https://investor.example.com/older';
 const result = {listing: 'Example fund · NYSE', stance: 'mixed', summary: 'Summary', risk: 'Risk', evidence: [url, 'https://invented.example/report'],
  events: [{title: 'New filing', date: '2026-11-28', url}, {title: 'Repeated filing', date: '2026-11-28', url},
   {title: 'Earlier results', date: '2026-11-10', url: older}, {title: 'Invented', date: '2026-11-27', url: 'https://invented.example/report'},
   {title: 'Future', date: '2026-12-01', url: 'https://news.example.com/future'}]};
 const args = {key: 'test-key', market: 'US', symbol: 'IVV', locale: 'zh-hant', now};
 const review = await requestMemberPortfolioReview({...args, fetcher: async (endpoint, options) => {
  assert.equal(endpoint, 'https://api.openai.com/v1/responses');
  const request = JSON.parse(options.body);
  assert.deepEqual(JSON.parse(request.input), {market: 'US', symbol: 'IVV', asOf: today});
  assert.equal(request.store, false);
  assert.equal(request.model, 'gpt-6.2-astra');
  assert.match(request.instructions, /Traditional Chinese/);
  assert.deepEqual(request.tools, [{type: 'web_search'}]);
  return Response.json({status: 'completed', output: [{type: 'web_search_call', status: 'completed', action: {sources: [url, older, 'https://news.example.com/future'].map(url => ({url}))}},
   {type: 'message', content: [{type: 'output_text', text: JSON.stringify(result)}]}]});
 }});
 assert.equal(review.status, 'web-reviewed');
 assert.equal(review.count7, 1);
 assert.equal(review.count30, 2);
 assert.deepEqual(review.sources.map(source => source.url), [url]);
 assert.deepEqual(await requestMemberPortfolioReview({...args, fetcher: async () => new Response(null, {status: 401})}), {status: 'key-rejected'});
});

test('daily actions prioritize price thresholds and recent SEC filings while preserving missing inputs', () => {
 const position = (symbol, extra = {}) => validatePosition({account: 'Test', market: 'US', symbol, quantity: '8', ...extra}, today);
 const positions = [position('AAPL'), position('MSFT', {reference_price: '510', price_date: '2026-11-28', buy_at_or_below: '500'}),
  position('NVDA'), position('IVV', {reference_price: '543', price_date: '2026-11-27', buy_at_or_below: '544'})];
 const validFiling = {id: accession, form: '8-K', date: '2026-11-26', url: 'https://www.sec.gov/Archives/edgar/data/1045810/index.htm'};
 const evidence = [{market: 'US', symbol: 'AAPL', filings: [{...validFiling, date: '2026-11-17'}]},
  {market: 'US', symbol: 'MSFT', filings: [{...validFiling, url: 'https://external.example/fake'}]},
  {market: 'US', symbol: 'NVDA', newerEarnings: validFiling, filings: [validFiling]}];
 const result = buildDailyPortfolioReview(positions, evidence, today);
 assert.deepEqual(result.actions.map(row => [row.position.symbol, row.priority]), [['IVV', 'threshold'], ['NVDA', 'filing'], ['AAPL', 'data'], ['MSFT', 'monitor']]);
 assert.equal(result.actions[1].filing, validFiling);
 assert.equal(result.actions[1].needsPrice, true);
 assert.equal(result.actions[1].needsRule, true);
 assert.equal(result.checked, 2);
 assert.equal(result.triggered, 1);
 assert.equal(result.needsPrice, 2);
 assert.equal(result.needsRule, 2);
 const pending = buildDailyPortfolioReview([positions[0], positions[2]], evidence, today);
 assert.equal(pending.checked, 0);
 assert.equal(pending.actions[0].priority, 'filing');
});

test('a provider 429 distinguishes credit, spend and temporary limits without returning upstream messages', async () => {
 const args = {key: 'test-key', market: 'US', symbol: 'AAPL', locale: 'zh-hant', now};
 for (const [error, status] of [
  [{type: 'insufficient_quota', code: 'credit_balance_exhausted'}, 'provider-credits'],
  [{type: 'insufficient_quota', code: 'organization_usage_limit_exceeded'}, 'provider-spend-limit'],
  [{code: 'insufficient_quota'}, 'provider-quota'],
  [{type: 'rate_limit_error', code: 'slow_down'}, 'provider-rate-limit'],
  [{}, 'provider-limit']
 ]) {
  const fetcher = async () => Response.json({error: {...error, message: 'External diagnostic'}}, {status: 429});
  assert.deepEqual(await requestMemberPortfolioReview({...args, fetcher}), {status});
 }
});


test('daily actions separate watchlist, sectors and listing markets and retain live holdings before capture', async () => {
 const {memberActionGroups}=await import('../app/portfolio-price-plan.mjs');
 const {boardPositions, listingAction, actionHref}=await import('../app/portfolio-action-view.mjs');
 const at='2026-11-29';
 const positions=[validatePosition({...base,market:'US',symbol:'SAME',reference_price:'700',price_date:at,sell_at_or_above:'650'},at),validatePosition({...base,market:'TW',symbol:'SAME',reference_price:null,price_date:null},at)];
 const live=boardPositions(positions,[],at);
 assert.equal(live.length,2);
 assert.ok(live.every(row=>!row.recordable));
 const research=new Map([['SAME',{action:'review_exit'}]]);
 const result=memberActionGroups(live,[{symbol:'XLK',sector:'technology'}],research,['MSFT','0050']);
 assert.equal(result.held.length,2);
 assert.deepEqual(result.sell.map(row=>row.market),['US']);
 assert.deepEqual(result.watch.map(row=>[row.market,row.symbol]),[['US','MSFT'],['TW','0050']]);
 assert.deepEqual(result.sector.map(row=>row.symbol),['XLK']);
 assert.equal(listingAction({research:research.get('SAME')}),'exit');
 assert.equal(listingAction(),'pending');
 const close={session_date:at,observation_count:5,close:700,previous_close:690,range_low:680,range_high:710};
 const graded=boardPositions([validatePosition({...base,market:'US',symbol:'SAME',reference_price:null,price_date:null,sell_at_or_above:'650'},at)],[],at,new Map([['SAME',{price:close}]]));
 assert.equal(graded[0].state,'sell-threshold');
 assert.equal(graded[0].reference_price,700);
 assert.equal(listingAction({research:{action:'hold'}}),'hold');
 assert.equal(listingAction({group:'watch',held:false,web:{stance:'supportive'}}),'entry');
 assert.equal(actionHref('zh-hant',positions[0]),'/zh-hant/?actionMarket=US&actionSymbol=SAME#daily-action');
});

test('the automatic close is bound to the NYSE session and uses frozen personal price rules', async () => {
 const {validBulkCloses} = await import('../cloudflare/portfolio-daily-collection.mjs');
 const {capturedPriceRow} = await import('../app/portfolio-action-view.mjs');
 const timestamp = Date.parse('2026-11-27T05:00:00Z') / 1000;
 const [price] = validBulkCloses({s:'ok',symbol:['AAPL','NVDA','NVDA','IVV'],c:[100,120,121,140],t:[timestamp,timestamp,timestamp,timestamp-86400]},
  ['AAPL','NVDA','IVV'],'2026-11-27');
 assert.deepEqual(price,{symbol:'AAPL',close:100,session_date:'2026-11-27'});
 const frozen = {market:'US',quantity:2,buy_at_or_below:100,sell_at_or_above:110,state:'missing-price'};
 const evidence = {close:{value:price.close,session_date:price.session_date,source:'market-data-commercial'}};
 assert.equal(capturedPriceRow(frozen,evidence).state,'buy-threshold');
 assert.equal(capturedPriceRow({...frozen,buy_at_or_below:90},evidence).state,'within-range');
 assert.equal(capturedPriceRow(frozen,{close:null}),frozen);
 const prior = {...frozen,reference_price:120,price_date:'2026-11-27',state:'sell-threshold'};
 assert.deepEqual(capturedPriceRow(prior,{close:null,session:'2026-11-30'}),{...prior,state:'stale-price'});
 assert.deepEqual(capturedPriceRow(prior,{...evidence,session:'2026-11-30'}),{...prior,state:'stale-price'});
 assert.equal(capturedPriceRow(prior,{close:null,session:prior.price_date}),prior);
 assert.equal(capturedPriceRow(prior,{close:{...evidence.close,session_date:'2026-11-30'},session:'2026-11-30'}).state,'buy-threshold');
 const taiwan = {...frozen,market:'TW'};
 assert.equal(capturedPriceRow(taiwan,evidence),taiwan);
});

test('daily collection skips unapproved providers and persists market data when the AI provider fails', async () => {
 const {collectPortfolioDaily} = await import('../cloudflare/portfolio-daily-collection.mjs');
 const env = {SUPABASE_URL:'https://db.example',PORTFOLIO_COLLECTION_DB_KEY:'synthetic-service',
  PORTFOLIO_MARKET_DATA_TOKEN:'synthetic-market',OPENAI_API_KEY:'synthetic-openai'};
 const scope = {day:'2026-11-30',session:'2026-11-27',cutoff_at:'2026-11-30T10:00:00Z',symbols:['AAPL'],
  filings:{AAPL:[{id:'test',title:'SEC test document'}]}};
 const calls=[];
 const fetcher=async (input,options) => {
  const url=new URL(input);
  calls.push(url.hostname);
  if (url.pathname.endsWith('/portfolio_daily_collection_scope')) return Response.json(scope);
  if (url.hostname==='api.openai.com') {
   const request=JSON.parse(options.body);
   assert.equal(request.store,false);
   assert.deepEqual(JSON.parse(request.input),scope.filings);
   return new Response(null,{status:429});
  }
  if (url.hostname==='api.marketdata.app') {
   assert.equal(url.searchParams.get('adjustsplits'),'false');
   return Response.json({s:'ok',symbol:['AAPL'],c:[100],t:[Date.parse('2026-11-27T05:00:00Z')/1000]});
  }
  assert.deepEqual(JSON.parse(options.body),{p_day:scope.day,p_closes:[{symbol:'AAPL',close:100,session_date:'2026-11-27'}],p_ai:[]});
  return Response.json({closes:1,summaries:0});
 };
 const now = new Date('2026-11-30T09:35:00Z');
 assert.deepEqual(await collectPortfolioDaily({...env,OPENAI_API_KEY:undefined},fetcher,now),{status:'awaiting-configuration'});
 assert.deepEqual(calls,[]);
 assert.deepEqual(await collectPortfolioDaily({...env,PORTFOLIO_MARKET_DATA_RIGHTS:'commercial-display-storage'},fetcher,now),
  {status:'partial',closes:1,summaries:0,failed:1});
 assert.equal(calls.filter(host=>host==='api.marketdata.app').length,1);
 assert.deepEqual(await collectPortfolioDaily(env,fetcher,new Date(scope.cutoff_at)),{status:'past-cutoff'});
});

test('daily action search finds watch-only tickers, preserves the chosen tab and respects the market in a deep link', async () => {
 const {filterActionLists, savedDailyListings} = await import('../app/portfolio-action-view.mjs');
 const us = {market:'US',symbol:'NVDA'}, tw = {market:'TW',symbol:'NVDA'};
 const lists = {held:[tw],watch:[us],sell:[],sold:[],sector:[us]};
 const located = filterActionLists(lists,'held',' nvda ','US');
 assert.equal(located.group,'watch');
 assert.deepEqual(located.matches.held,[]);
 assert.deepEqual(located.matches.watch,[us]);
 assert.equal(filterActionLists(lists,'sector','nv').group,'sector');
 assert.equal(filterActionLists({...lists,held:[{market:'US',symbol:'NVDA'}],watch:[{market:'US',symbol:'NV'}]},'held','NV','US').group,'watch');
 assert.equal(filterActionLists(lists,'held','no-match').group,'held');
 assert.equal(filterActionLists(lists,'sold','').group,'sold');
 assert.equal(savedDailyListings(undefined,undefined).size,0);
 assert.equal(savedDailyListings({day:'2026-11-30',listings:[us]},'2026-11-29').size,0);
 assert.equal(savedDailyListings({day:'2026-11-30',listings:[us]},'2026-11-30').get('US:NVDA'),us);
});

test('post-sale cards require an actual re-entry basis and show evidence gaps explicitly', async () => {
 const {listingAction} = await import('../app/portfolio-action-view.mjs');
 const scope={group:'sold',held:false};
 assert.equal(listingAction({...scope,research:{action:'data_gap'}}),'pending');
 assert.equal(listingAction({...scope,web:{stance:'insufficient'}}),'pending');
 assert.equal(listingAction({...scope,filing:{date:'2026-11-30'}}),'evidence');
 assert.equal(listingAction({...scope,research:{action:'watch'}}),'watch');
 assert.equal(listingAction({...scope,research:{action:'reentry'}}),'reentry');
});

test('AI Watch returns 50 ranked unheld listings with seven themes and searchable public sources', async () => {
 const {aiResearchCategories,unheldAiCandidates}=await import('../app/ai-research-candidates.mjs');
 const {findInstrument}=await import('../app/instrument-catalog.mjs');
 const {filterActionLists}=await import('../app/portfolio-action-view.mjs');
 const held=['AMD','NVDA','AMZN','AVGO','MSFT','PLTR','PANW','GOOG'].map(symbol=>({market:'US',symbol}));
 const candidates=unheldAiCandidates([...held,{market:'TW',symbol:'2330'},{market:'TW',symbol:'MU'}]);
 assert.equal(candidates.length,50);
 assert.equal(new Set(candidates.map(row=>row.symbol)).size,50);
 assert.equal(new Set(candidates.map(row=>row.category)).size,7);
 for (const [index,row] of candidates.entries()) {
  assert.equal(row.rank,index+1);
  assert.ok(row.profile ? findInstrument(row.symbol) : row.filings?.startsWith('https://www.sec.gov/'));
  assert.ok(aiResearchCategories.some(category=>category.id===row.category));
  assert.match(row.url,/^https:\/\//);
  assert.equal(row.check.length,2);
  assert.ok(!held.some(position=>position.symbol===row.symbol));
 }
 assert.ok(!candidates.some(row=>['GOOGL','TSM'].includes(row.symbol)));
 assert.ok(candidates.some(row=>row.symbol==='MU'));
 const result=filterActionLists({held:[],watch:[],sell:[],sold:[],sector:[],ai:candidates},'held','ANET');
 assert.equal(result.group,'ai');
 assert.equal(result.matches.ai[0].symbol,'ANET');
});

test('directional observations prioritize personal thresholds and require a matching five-session range', async () => {
 const {directionalObservationLevel}=await import('../app/portfolio-price-plan.mjs');
 const session='2026-11-27';
 const price={session_date:session,observation_count:5,close:120,previous_close:125,range_low:100,range_high:140};
 assert.deepEqual(directionalObservationLevel('add',[],price,session),{kind:'buy',source:'research',low:100,high:110,session});
 assert.deepEqual(directionalObservationLevel('reduce',[],price,session),{kind:'sell',source:'research',low:130,high:140,session});
 assert.deepEqual(directionalObservationLevel('reduce',[{sell_at_or_above:135}],price,session),{kind:'sell',source:'personal',value:135});
 assert.deepEqual(directionalObservationLevel('reduce',[{sell_at_or_above:135},{sell_at_or_above:null}],price,session),{kind:'sell',source:'accounts'});
 assert.deepEqual(directionalObservationLevel('exit',[{sell_at_or_above:135}],price,session),{kind:'exit',source:'research',value:100,session});
 assert.deepEqual(directionalObservationLevel('add',[],price,'2026-11-30'),{kind:'buy',source:'missing'});
 assert.deepEqual(directionalObservationLevel('reduce',[],{...price,observation_count:1},session),{kind:'sell',source:'missing'});
 assert.deepEqual(directionalObservationLevel('reduce',[],price,null),{kind:'sell',source:'missing'});
 assert.equal(directionalObservationLevel('evidence',[],price,session),null);
});

test('personal watch rows show the next review condition available for each instrument', async () => {
 const {watchReviewCondition}=await import('../app/portfolio-action-view.mjs');
 const holding={market:'US',symbol:'VTI',positions:[{}]};
 const watched={market:'US',symbol:'CIBR',positions:[]};
 assert.match(watchReviewCondition('zh-hant',holding,'hold'),/配置目標/);
 assert.match(watchReviewCondition('zh-hant',watched,'watch'),/資安股的重疊/);
 assert.match(watchReviewCondition('en',{...watched,market:'TW'},'watch'),/next official release/);
 const candidate={check:['Check the next report','核對下次財報']};
 const ticker={...watched,symbol:'AMD',research:{action:'data_gap', condition:'Outdated condition'}};
 assert.equal(watchReviewCondition('en',ticker,'pending',candidate),'Check the next report');
 const research={action:'review_reduce',reduce_condition:'Confirm margin deterioration',entry_condition:'Irrelevant buy condition'};
 assert.equal(watchReviewCondition('en',{...holding,research},'reduce'),'Confirm margin deterioration');
 assert.match(watchReviewCondition('en',{...holding,research},'add'),/buy threshold/);
});

test('market coverage counts same-session research prices backed by distinct secure source hosts',async()=>{
 const {hasCheckedResearchClose}=await import('../app/portfolio-action-view.mjs');
 const session='2026-12-03';
 const price={session_date:session,observation_count:5,close:100,previous_close:98,range_low:90,range_high:110};
 const first={url:'https://www.nasdaq.com/prices'};
 const second={url:'https://research.example.com/prices'};
 assert.equal(hasCheckedResearchClose(price,session,[first,second]),true);
 assert.equal(hasCheckedResearchClose(price,'2026-12-04',[first,second]),false);
 assert.equal(hasCheckedResearchClose(price,session,[first,{url:'https://nasdaq.com/another-path'}]),false);
 assert.equal(hasCheckedResearchClose(price,session,[first,{url:'http://research.example.com/prices'}]),false);
 assert.equal(hasCheckedResearchClose({...price,close:125},session,[first,second]),false);
});

test('add, reduce and hold rows explain their basis and keep the matching follow-up', async () => {
 const {positionReviewReason}=await import('../app/portfolio-action-view.mjs');
 const research={action:'review_reduce',reason:'11/27 正式收盤日變動 +1.79%。第三季營收年減 5.1%，自由現金流也下滑。',reduce_condition:'看下一季現金流。',entry_condition:'另一個方向的條件。'};
 assert.deepEqual(positionReviewReason('reduce',research),{kind:'research',text:'第三季營收年減 5.1%，自由現金流也下滑。',next:'看下一季現金流。'});
 assert.deepEqual(positionReviewReason('reduce',{...research,main_reason:'  自由現金流下滑。  '}),{kind:'research',text:'自由現金流下滑。',next:'看下一季現金流。'});
 assert.deepEqual(positionReviewReason('add',research),{kind:'pending',next:''});
 assert.deepEqual(positionReviewReason('reduce',{...research,reason:'11/27 正式收盤日變動 +1.79%。'}),{kind:'pending',next:'看下一季現金流。'});
 assert.deepEqual(positionReviewReason('hold',{action:'hold',main_reason:'現金流保持穩定。',evidence_next:'看下一季毛利率。'}),{kind:'research',text:'現金流保持穩定。',next:'看下一季毛利率。'});
 assert.deepEqual(positionReviewReason('hold',{action:'hold',reason:'營收成長。',condition:'看訂閱收入。'}),{kind:'research',text:'營收成長。',next:'看訂閱收入。'});
 assert.deepEqual(positionReviewReason('hold',{action:'hold'}),{kind:'pending',next:''});
 for (const action of ['watch','entry','reentry','exit','evidence']) assert.equal(positionReviewReason(action,research),null);
});

test('evidence rows distinguish a holding with an update, a review, and an adverse report', async () => {
 const {evidenceReview,listingAction}=await import('../app/portfolio-action-view.mjs');
 const filing={title:'Quarterly update',url:'https://www.sec.gov/Archives/quarterly'};
 const research={action:'hold',reason:'11/27 正式收盤日變動 +0.80%。新一季資料中心營收成長。',condition:'留意出口限制和毛利率。'};
 const action=listingAction({held:true,research,filing});
 const context={action,held:true,research,filing};
 const hold=evidenceReview('zh-hant',context);
 assert.equal(hold.label,'持有觀察 · 有新資料');
 assert.equal(hold.why,'新一季資料中心營收成長。');
 assert.equal(hold.next,'留意出口限制和毛利率。');
 const conciseHold=evidenceReview('zh-hant',{...context,research:{...research,main_reason:'資料中心營收增長，繼續觀察。',evidence_next:'核對毛利率。'}});
 assert.equal(conciseHold.why,'資料中心營收增長，繼續觀察。');
 assert.equal(conciseHold.next,'核對毛利率。');
 const check=evidenceReview('zh-hant',{...context,research:{action:'investigate',evidence_reason:'財報將發布。',evidence_next:'核對訂閱收入。'}});
 assert.deepEqual(check,{label:'暫緩交易，待覆核',why:'財報將發布。',next:'核對訂閱收入。',source:null});
 const adverse=evidenceReview('en',{...context,web:{status:'web-reviewed',stance:'adverse',findings:'New operating risk.',risk:'Review the impact.'}});
 assert.equal(adverse.label,'Pause trading for review');
 assert.equal(adverse.why,'New operating risk.');
 assert.equal(adverse.next,'Review the impact.');
 const filingOnly=evidenceReview('en',{action:'evidence',held:true,filing});
 assert.equal(filingOnly.why,filing.title);
 assert.deepEqual(filingOnly.source,filing);
 assert.equal(evidenceReview('en',{...context,action:'add'}),null);
});

test('AI watch card separates verified closes, saved quotes and evidence-based entry ranges', async () => {
 const {aiCandidateObservation}=await import('../app/portfolio-price-plan.mjs');
 const session='2026-11-27';
 const price={session_date:session,observation_count:5,close:120,previous_close:125,range_low:100,range_high:140};
 const close={session_date:session,value:120.01,currency:'USD'};
 const approved={price,action:'review_add',entry_condition:'Check the next financial release.'};
 const result=aiCandidateObservation({close,approved,savedPrice:price,expectedSession:session});
 assert.deepEqual(result.reference,{value:120.01,date:session,verified:true});
 assert.equal(result.displayRange,undefined);
 assert.deepEqual(result.entry,{kind:'buy',source:'research',low:100,high:110,session});
 assert.equal(result.condition,'Check the next financial release.');
 const legacy=aiCandidateObservation({savedPrice:price,expectedSession:session});
 assert.deepEqual(legacy.reference,{value:120,date:session,verified:false});
 assert.equal(legacy.entry,null);
 assert.deepEqual(legacy.displayRange,price);
 const stale=aiCandidateObservation({close,approved,savedPrice:price,expectedSession:'2026-11-30'});
 assert.equal(stale.reference.verified,false);
 assert.equal(stale.entry,null);
 assert.deepEqual(stale.displayRange,price);
 const risk=aiCandidateObservation({close,approved:{...approved,action:'review_exit',condition:'Check the filing.'},expectedSession:session});
 assert.equal(risk.pause,true);
 assert.equal(risk.entry,null);
 assert.equal(risk.condition,'Check the filing.');
 assert.equal(aiCandidateObservation({close:{...close,value:-5},expectedSession:session}).reference,null);
 const history={reference:{value:120,date:session},price,stored_sessions:10,observation_count:5};
 const backfilled=aiCandidateObservation({history,expectedSession:session});
 assert.deepEqual(backfilled.reference,{value:120,date:session,verified:false,historical:true});
 assert.equal(backfilled.entryFromHistory,true);
 assert.equal(backfilled.entry.high,110);
 const missingSession=aiCandidateObservation({history:{...history,price:null,observation_count:4},expectedSession:session});
 assert.equal(missingSession.entry,null);
 assert.equal(missingSession.observations,4);
 assert.equal(aiCandidateObservation({history,expectedSession:'2026-11-30'}).entry,null);
 assert.equal(aiCandidateObservation({history,approved:{action:'investigate'},expectedSession:session}).entry,null);
 const chatGpt={price,sources:[{title:'Source A',url:'https://one.example/amd'},{title:'Source B',url:'https://two.example/amd'}]};
 const searched=aiCandidateObservation({chatGpt,expectedSession:session});
 assert.deepEqual(searched.reference,{value:120,date:session,verified:false,chatGpt:true});
 assert.equal(searched.entryFromChatGpt,true);
 assert.deepEqual(searched.checkedSources,chatGpt.sources);
 assert.equal(aiCandidateObservation({chatGpt,expectedSession:'2026-11-30'}).entry,null);
 assert.equal(aiCandidateObservation({chatGpt,approved:{action:'investigate'},expectedSession:session}).entry,null);
});

test('AI Watch backfill collects only approved catalogue bars and saves intact sessions after a partial failure', async () => {
 const {collectPortfolioAiHistory}=await import('../cloudflare/portfolio-daily-collection.mjs');
 const env={SUPABASE_URL:'https://db.example',PORTFOLIO_COLLECTION_DB_KEY:collectionKeyFixture,PORTFOLIO_MARKET_DATA_TOKEN:'fixture'};
 const anchor='2026-11-27';
 const calls=[];
 const fetcher=async (input,options)=>{
  const url=new URL(input);
  calls.push(url.hostname);
  if (url.hostname==='db.example') {
   assert.equal(options.headers.apikey,env.PORTFOLIO_COLLECTION_DB_KEY);
   assert.equal(options.headers.Authorization,undefined);
  }
  if (url.pathname.endsWith('/portfolio_ai_history_scope')) {
   assert.ok(JSON.parse(options.body).p_symbols.includes('AMD'));
   return Response.json({anchor,targets:[{session_date:anchor,symbols:['AMD','MU','NXPI','UNKNOWN']},
    {session_date:'2026-11-25',symbols:['AMD']}]});
  }
  if (url.hostname==='api.marketdata.app') {
   assert.equal(url.searchParams.get('adjustsplits'),'true');
   if (url.searchParams.get('date')==='2026-11-25') return new Response(null,{status:429});
   assert.equal(url.searchParams.get('symbols'),'AMD,MU,NXPI');
   const t=Date.parse(anchor+'T05:00:00Z')/1000;
   return Response.json({s:'ok',symbol:['AMD','MU','MU','NXPI'],t:[t,t,t,t-86_400],
    c:[120,100,100,90],h:[125,110,111,100],l:[115,98,98,85]});
  }
  assert.deepEqual(JSON.parse(options.body),{p_anchor:anchor,p_bars:[{symbol:'AMD',session_date:anchor,close:120,low:115,high:125}]});
  return Response.json(1);
 };
 assert.deepEqual(await collectPortfolioAiHistory(env,fetcher),{status:'awaiting-configuration'});
 assert.deepEqual(calls,[]);
 assert.deepEqual(await collectPortfolioAiHistory({...env,PORTFOLIO_MARKET_DATA_RIGHTS:'commercial-display-storage'},fetcher),
  {status:'partial',requested:4,saved:1,missing:3,failed:1});
});

test('licensed history preserves complete candles and accepts earlier HLC-only responses', async () => {
 const {collectPortfolioAiHistory}=await import('../cloudflare/portfolio-daily-collection.mjs');
 const session='2026-11-27';
 const timestamp=Date.parse(session+'T05:00:00Z')/1000;
 const env={SUPABASE_URL:'https://db.example',PORTFOLIO_COLLECTION_DB_KEY:collectionKeyFixture,
  PORTFOLIO_MARKET_DATA_TOKEN:'fixture',PORTFOLIO_MARKET_DATA_RIGHTS:'commercial-display-storage'};
 let saved;
 const fetcher=async (input,options)=>{
  const url=new URL(input);
  if(url.pathname.endsWith('/portfolio_ai_history_scope')) return Response.json({anchor:session,
   targets:[{session_date:session,symbols:['AMD','MU','NXPI']}]});
  if(url.hostname==='api.marketdata.app') return Response.json({s:'ok',symbol:['AMD','MU','NXPI','NXPI'],
   t:[timestamp,timestamp,timestamp,timestamp],l:[115,98,85,85],h:[125,111,100,100],c:[120,100,90,90],
   o:[118,60,89,87],v:[73000,-1,54,54]});
  saved=JSON.parse(options.body).p_bars;
  return Response.json(saved.length);
 };
 assert.deepEqual(await collectPortfolioAiHistory(env,fetcher),{status:'partial',requested:3,saved:2,missing:1,failed:0});
 assert.deepEqual(saved,[{symbol:'AMD',session_date:session,close:120,low:115,high:125,open:118,volume:73000},
  {symbol:'MU',session_date:session,close:100,low:98,high:111}]);
});

test('market watch coverage has a single valid listing per theme and supports all-list search', async () => {
 const {marketWatchGroups,sp500WatchCandidates,spaceWatchCandidates}=await import('../app/market-watch-candidates.mjs');
 const {filterActionLists}=await import('../app/portfolio-action-view.mjs');
 for (const [key,candidates] of Object.entries({sp500:sp500WatchCandidates,space:spaceWatchCandidates})) {
  assert.equal(new Set(candidates.map(item=>item.symbol)).size,candidates.length);
  assert.deepEqual(new Set(candidates.map(item=>item.category)),new Set(marketWatchGroups[key].categories.map(item=>item.id)));
  for (const item of candidates) {
   assert.match(item.symbol,/^[A-Z][A-Z0-9.-]{0,11}$/);
   assert.equal(item.market,'US');
   assert.match(item.filings,/^https:\/\/www\.sec\.gov\//);
   for (const field of ['thesis','check','risk']) assert.ok(item[field].every(message=>message.length>0));
  }
 }
 const held=sp500WatchCandidates.find(item=>item.symbol==='MSFT');
 const lists={held:[held],watch:[],sell:[],sold:[],sector:[],ai:[],sp500:sp500WatchCandidates,space:spaceWatchCandidates};
 assert.equal(filterActionLists(lists,'watch','SPCX').group,'space');
 assert.equal(filterActionLists(lists,'watch','BRK.B').group,'sp500');
 assert.equal(filterActionLists(lists,'sp500','MSFT').group,'sp500');
 assert.equal(filterActionLists(lists,'watch','MSFT').group,'held');
});

test('saved market observations survive a new session until each ticker is refreshed', async () => {
 const {aiCandidateObservation}=await import('../app/portfolio-price-plan.mjs');
 const session='2026-11-30',prior='2026-11-27';
 const old={session_date:prior,start_date:'2026-11-20',observation_count:5,close:120,previous_close:122,range_low:100,range_high:140};
 const chatGpt={price:old,sources:[{title:'First',url:'https://one.example'},{title:'Second',url:'https://two.example'}]};
 const pending=aiCandidateObservation({chatGpt,expectedSession:session});
 assert.equal(pending.reference.date,prior);
 assert.equal(pending.entry,null);
 assert.equal(pending.priorEntry.session,prior);
 assert.deepEqual(pending.checkedSources,chatGpt.sources);
 const legacy=aiCandidateObservation({savedPrice:old,expectedSession:session});
 assert.equal(legacy.reference.value,120);
 assert.equal(legacy.priorEntry,null);
 const archived=aiCandidateObservation({savedPrice:old,savedRange:old,expectedSession:session});
 assert.equal(archived.priorEntry.high,110);
 const latest={...old,session_date:session,close:125};
 const updated=aiCandidateObservation({expectedSession:session,chatGpt,approved:{price:latest},savedPrice:latest});
 assert.equal(updated.reference.date,session);
 assert.equal(updated.entry.session,session);
 assert.equal(updated.priorEntry,null);
 const paused=aiCandidateObservation({chatGpt,expectedSession:session,approved:{action:'investigate'}});
 assert.equal(paused.priorEntry,null);
 assert.equal(paused.reference.date,prior);
 assert.deepEqual(paused.displayRange,old);
 assert.equal(aiCandidateObservation({chatGpt:{...chatGpt,price:latest},expectedSession:prior}).reference,null);
 assert.equal(aiCandidateObservation({chatGpt:{...chatGpt,price:latest},expectedSession:prior}).displayRange,undefined);
});

test('daily changes distinguish old reviews, new assessments, dated evidence and corroborated price moves', async () => {
 const {dailyListingChanges}=await import('../app/portfolio-action-view.mjs');
 const session='2026-11-30', prior='2026-11-27', previousCutoff='2026-11-30T18:00:00+08:00';
 const oldPrice={session_date:prior,start_date:'2026-11-20',observation_count:5,close:120,previous_close:121,range_low:100,range_high:140};
 const previous={action:'review_reduce',price:oldPrice,sources:[{kind:'issuer',url:'https://example.test/last',date:'2026-11-20'}]};
 const base={previous,previousCutoff,positions:[],session};
 assert.equal(dailyListingChanges(base).prior,true);
 assert.equal(dailyListingChanges({...base,current:{action:'data_gap'}}).fresh,false);
 assert.equal(dailyListingChanges({...base,current:{action:'data_gap'}}).prior,true);
 const same={...previous,reason:'Text rewritten',sources:[...previous.sources,{kind:'news',url:'https://example.test/archive',date:'2026-11-24'}]};
 assert.equal(dailyListingChanges({...base,current:same}).fresh,false);
 const improved=dailyListingChanges({...base,current:{action:'hold'}});
 assert.equal(improved.changedAction,true);
 assert.equal(improved.prior,false);
 const release={kind:'issuer',url:'https://example.test/new',date:'2026-11-30'};
 assert.equal(dailyListingChanges({...base,current:{...same,sources:[release]}}).update,release);
 const filings=[{...release,available_at:'2026-11-30T15:00:00Z'}];
 assert.equal(dailyListingChanges({...base,filings}).fresh,true);
 assert.equal(dailyListingChanges({...base,filings:[{...filings[0],available_at:'2026-11-30T09:00:00Z'}]}).fresh,false);
 assert.equal(dailyListingChanges({...base,filings:[{...filings[0],url:previous.sources[0].url}]}).fresh,false);
 const currentPrice={...oldPrice,session_date:session,previous_close:120,close:121};
 assert.equal(dailyListingChanges({...base,price:currentPrice}).fresh,false);
 assert.equal(dailyListingChanges({...base,price:{...currentPrice,close:125}}).fresh,true);
 assert.deepEqual(dailyListingChanges({...base,positions:[{sell_at_or_above:121}],price:currentPrice}).threshold,{kind:'sell',level:121});
 assert.equal(dailyListingChanges({...base,positions:[{sell_at_or_above:119}],price:currentPrice}).threshold,null);
 assert.equal(dailyListingChanges({...base,price:{...currentPrice,close:131}}).zone,'reduce');
 assert.equal(dailyListingChanges({...base,price:{...currentPrice,close:131},session:prior}).fresh,false);
 assert.equal(dailyListingChanges({...base,price:{...currentPrice,close:131},previous:{...previous,price:currentPrice}}).fresh,false);
});

test('market research uses the complete persisted catalogue and rotates the unheld AI themes', async () => {
 const {unheldAiCandidates}=await import('../app/ai-research-candidates.mjs');
 const {bundledMarketCatalogue,validMarketCatalogue}=await import('../app/market-watch-candidates.mjs');
 assert.equal(validMarketCatalogue(bundledMarketCatalogue),true);
 assert.deepEqual(Object.fromEntries(Object.entries(bundledMarketCatalogue.candidates)
  .map(([group,items])=>[group,items.length])),{ai:72,sp500:15,space:8});
 const catalogue=structuredClone(bundledMarketCatalogue);
 catalogue.candidates.ai.find(item=>item.symbol==='AMD').thesis=['Stored notes','已存說明'];
 assert.deepEqual(unheldAiCandidates([],catalogue.candidates.ai)[0].thesis,['Stored notes','已存說明']);
 const selected=unheldAiCandidates([{market:'US',symbol:'AMD',quantity:1}],catalogue.candidates.ai);
 assert.equal(selected.length,50);
 assert.equal(selected.some(item=>item.symbol==='AMD'),false);
 catalogue.candidates.ai.push(catalogue.candidates.ai[0]);
 assert.equal(validMarketCatalogue(catalogue),false);
});

test('valuation budget distributes the total across lower price stages and rounds to affordable whole shares', async () => {
 const {valuationBudget}=await import('../app/portfolio-valuation-view.mjs');
 const levels={firstBuy:165,add:155,deepBuy:145};
 const estimate=valuationBudget('1000',levels);
 assert.deepEqual(estimate.orders.map(({shares,spent})=>[shares,spent]),[[1,165],[2,310],[2,290]]);
 assert.equal(estimate.remaining,235);
 assert.equal(valuationBudget('0.01',levels).remaining,0.01);
 assert.equal(valuationBudget('1000.006',levels),null);
 assert.equal(valuationBudget('1000',null),null);
 const cents=valuationBudget('500.25',{firstBuy:12.34,add:11.24,deepBuy:10.14});
 const used=cents.orders.reduce((sum,{spent})=>sum+Math.round(spent*100),0);
 assert.equal(used+Math.round(cents.remaining*100),50025);
});
