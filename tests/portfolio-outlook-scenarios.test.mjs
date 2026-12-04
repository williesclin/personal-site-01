import assert from 'node:assert/strict';
import test from 'node:test';
import {enrichOfficialEvent, portfolioOutlookScenarioVersion} from '../app/portfolio-outlook-scenarios.mjs';
import {outlookPeriod} from '../app/portfolio-outlook-period.mjs';
import {outlookSelectionHref, readOutlookSelection} from '../app/portfolio-outlook-query.mjs';

test('member outlook selection round-trips through URLs without replacing the workspace hash or other parameters', () => {
 assert.deepEqual(readOutlookSelection('?outlook=ten'), {horizon:'ten', scope:'mine'});
 assert.deepEqual(readOutlookSelection('?outlook=year&outlookScope=KR'), {horizon:'today', scope:'mine'});
 const current = new URL('https://quantpathlabs.com/zh-hant/?workspace=dashboard&outlook=ten#dashboard');
 const share = outlookSelectionHref(current, {horizon:'month', scope:'TW'});
 assert.equal(share, '/zh-hant/?workspace=dashboard&outlook=month&outlookScope=TW#dashboard');
 const shared = new URL(share, current.origin);
 assert.deepEqual(readOutlookSelection(shared.search), {horizon:'month', scope:'TW'});
 assert.equal(outlookSelectionHref(shared, {horizon:'today', scope:'mine'}), '/zh-hant/?workspace=dashboard#dashboard');
});

test('calendar periods use Taipei date strings and include their final calendar date', () => {
 assert.deepEqual(outlookPeriod('2026-12-01', 'today'), {start:'2026-12-01', end:'2026-12-01'});
 assert.deepEqual(outlookPeriod('2026-12-01', 'ten'), {start:'2026-12-02', end:'2026-12-11'});
 assert.deepEqual(outlookPeriod('2026-12-01', 'month'), {start:'2026-12-02', end:'2027-01-01'});
 assert.deepEqual(outlookPeriod('2028-01-31', 'month'), {start:'2028-02-01', end:'2028-02-29'});
});

const event = {
 id: 'scenario-fixture',
 market: 'US',
 kind: 'inflation',
 title: {en: 'Consumer Price Index', zh: '消費者物價指數'},
 period: '2026-11',
 localDate: '2026-12-10',
 startsAt: '2026-12-10T13:30:00Z',
 timeZone: 'America/New_York',
 status: 'scheduled',
 source: {id: 'us-bls', name: 'U.S. Bureau of Labor Statistics', url: 'https://www.bls.gov/schedule/'}
};

test('outlook keeps the official event intact while adding bounded and versioned bilingual scenarios', () => {
 const distinctCases = new Set();
 for (const market of ['US', 'TW']) {
  for (const kind of ['inflation', 'labor', 'policy', 'growth', 'trade']) {
   const original = Object.freeze({...event, market, kind});
   const {scenario, ...official} = enrichOfficialEvent(original);
   assert.deepEqual(official, original);
   assert.equal(scenario.version, portfolioOutlookScenarioVersion);
   assert.ok(Buffer.byteLength(JSON.stringify(scenario)) < 2600);
   for (const field of ['base', 'upside', 'downside', 'watch', 'invalidation', 'followThrough']) {
    assert.ok(scenario[field].en.length > 10);
    assert.match(scenario[field].zh, /\p{Script=Han}/u);
   }
   assert.match(scenario.upside.en, /^If /);
   assert.match(scenario.downside.en, /^If /);
   assert.notEqual(scenario.watch.en, scenario.followThrough.en);
   distinctCases.add(scenario.watch.en);
  }
 }
 assert.equal(distinctCases.size, 10);
});

test('outlook does not invent data on time-undecided releases or analyze cancellations and unsupported events', () => {
 const dateOnly = {...event, startsAt: null, status: 'time-tbd'};
 const analysis = enrichOfficialEvent(dateOnly);
 assert.ok(analysis.scenario);
 assert.equal(analysis.startsAt, null);
 assert.equal(analysis.actual, undefined);
 assert.equal(analysis.consensus, undefined);
 assert.equal(analysis.prior, undefined);
 assert.deepEqual(enrichOfficialEvent({...event, status: 'cancelled'}), {...event, status: 'cancelled'});
 assert.deepEqual(enrichOfficialEvent({...event, market: 'JP'}), {...event, market: 'JP'});
 assert.deepEqual(enrichOfficialEvent({...event, kind: '__proto__'}), {...event, kind: '__proto__'});
});
