import test from 'node:test';
import assert from 'node:assert/strict';
import {
 MARKET_CODES, calendarLocalDate, selectDistributionYields, selectDividendDistributions,
 selectFourMarketCalendarEvents, selectFourMarketCalendarSummary,
} from '../app/public-market-calendar.mjs';

const anchor = Date.parse('2026-12-05T05:00:00Z');
const officialUrl = 'https://www.esri.cao.go.jp/en/sna/kouhyou/kouhyou_top.html';
const gdp = {
 id: 'jp-cao-gdp-2026-q3-second',
 market: 'JP',
 kind: 'growth',
 title: {en: 'Official Japan GDP', zh: '日本 GDP'},
 period: '2026-Q3',
 status: 'rescheduled',
 localDate: '2026-12-09',
 startsAt: '2026-12-08T23:50:00Z',
 timeZone: 'Asia/Tokyo',
 source: {id: 'jp-cao-gdp', name: 'Cabinet Office, Japan', url: officialUrl},
};

test('the 10-day calendar gives each market one upcoming row even when Taiwan has more releases', () => {
 const rows = selectFourMarketCalendarSummary({now: anchor});
 assert.deepEqual(rows.map(({market}) => market), MARKET_CODES);
 assert.ok(rows.every(({events, status}) => events.length === 1 && status === 'ready'));
 assert.equal(rows[0].events[0].id, 'tw-dgbas-cpi-2026-11');
 assert.equal(rows[2].events[0].id, gdp.id);
 const result = selectFourMarketCalendarSummary({market: 'JP', now: anchor});
 assert.deepEqual(result.map(({market}) => market), ['JP']);
});

test('a successful provider replaces its snapshot, including official cancellations or authoritative empty results', () => {
 const source = {id: 'jp-cao-gdp', market: 'JP', status: 'ok', checkedOn: '2026-12-06', events: [gdp]};
 const query = {market: 'JP', kind: 'macro', days: 10, now: anchor};
 const live = selectFourMarketCalendarEvents({...query, sources: [source]});
 assert.equal(live.length, 1);
 assert.equal(live[0].localDate, '2026-12-09');
 assert.equal(live[0].title['zh-hant'], '日本 GDP');
 assert.equal(live[0].checkedOn, '2026-12-06');
 assert.deepEqual(selectFourMarketCalendarEvents({
  ...query, sources: [{...source, events: [{...gdp, status: 'cancelled'}]}],
 }), []);
 assert.deepEqual(selectFourMarketCalendarEvents({...query, sources: [{...source, events: []}]}), []);
 assert.equal(selectFourMarketCalendarEvents({
  ...query, sources: [{...source, events: [], status: 'unavailable'}],
 })[0].localDate, '2026-12-08');
});

test('timed events use Taipei dates even across midnight, and date-only events expire at local midnight', () => {
 const {at, displayDate, localDate} = selectFourMarketCalendarEvents({kind: 'earnings', now: anchor})[0];
 assert.equal(at, '2026-12-09T22:00:00Z');
 assert.equal(localDate, '2026-12-09');
 assert.equal(displayDate, '2026-12-10');
 const japanDecision = now => selectFourMarketCalendarEvents({market: 'JP', kind: 'policy', now});
 assert.equal(japanDecision('2026-12-18T14:59:59Z')[0].at, null);
 assert.equal(japanDecision('2026-12-18T14:59:59Z')[0].localDate, '2026-12-18');
 assert.deepEqual(japanDecision('2026-12-18T15:00:00Z'), []);
 assert.equal(calendarLocalDate('2026-11-01T03:59:00Z', 'America/New_York'), '2026-10-31');
 assert.equal(calendarLocalDate('2026-11-02T04:59:00Z', 'America/New_York'), '2026-11-01');
});

test('today covers the entire date and the 10-day horizon includes only its first ten dates', () => {
 const now = Date.parse('2026-12-08T09:00:00Z');
 const today = selectFourMarketCalendarEvents({market: 'TW', days: 1, now});
 assert.equal(today[0].id, 'tw-dgbas-cpi-2026-11');
 assert.equal(today[0].isToday, true);
 assert.equal(today[0].upcoming, false);
 assert.ok(selectFourMarketCalendarEvents({days: 10, now: anchor}).every(event => event.displayDate <= '2026-12-14'));
 assert.ok(selectFourMarketCalendarEvents({days: 30, now: anchor}).some(event => event.displayDate === '2026-12-31'));
});

test('payouts feature payment first, preserve announced economics and never assume missing dates or amounts', () => {
 const rows = selectFourMarketCalendarSummary({kind: 'dividend', days: 30, now: anchor});
 assert.equal(rows[0].events[0].title['zh-hant'], '006208 發放');
 assert.equal(rows[0].events[0].amount, 3.88);
 assert.equal(rows[0].events[0].at, null);
 assert.equal(rows[1].events[0].symbols[0], 'MSFT');
 assert.equal(rows[1].events[0].dates.ex, '2026-11-19');
 assert.ok(rows.slice(2).every(row => row.events.length === 0 && row.status === 'no-events' && row.coverage === 'tracked'));
 const [ivv] = selectDividendDistributions({symbol: 'ivv', now: anchor});
 assert.equal(ivv.dates.pay, '2026-12-18');
 assert.equal(ivv.amount, null);
 assert.equal(ivv.status, 'scheduled');
 const [hynix] = selectDividendDistributions({market: 'KR', symbol: '000660', now: anchor});
 assert.equal(hynix.amount, 20000);
 assert.equal(hynix.dates.record, '2026-11-30');
 assert.equal(hynix.dates.pay, null);
 assert.equal(hynix.upcoming, false);
 assert.deepEqual(selectDividendDistributions({market: 'US', symbol: '7203', now: anchor}), []);
});

test('dated SEC and trailing yield measures are distinct from dividends and cover only their linked instrument', () => {
 const yields = selectDistributionYields({market: 'US', symbol: 'SGOV'});
 assert.deepEqual(yields.map(({kind, percent, asOf}) => [kind, percent, asOf]), [
  ['sec-30-day', 3.94, '2026-12-03'], ['trailing-12-month', 3.64, '2026-12-03'],
 ]);
 assert.deepEqual(selectDistributionYields({market: 'TW', symbol: 'SGOV'}), []);
});

test('holiday filters include exchange-specific closure dates for all four markets', () => {
 const holidays = selectFourMarketCalendarEvents({kind: 'holiday', days: 30, now: anchor});
 assert.deepEqual([...new Set(holidays.map(event => event.market))].sort(), [...MARKET_CODES].sort());
 const early = holidays.find(event => event.id === 'us-exchange-holiday-2026-12-24');
 assert.equal(early.zone, 'America/New_York');
 assert.equal(early.localDate, '2026-12-24');
 assert.equal(early.displayDate, '2026-12-25');
});


test('Today includes official released rows, while upcoming views omit them', () => {
 const now = Date.parse('2026-12-09T03:00:00Z');
 const source = {id: 'jp-cao-gdp', market: 'JP', status: 'ok', events: [{...gdp, status: 'released'}]};
 const query = {market: 'JP', kind: 'macro', now, sources: [source]};
 const sameDay = selectFourMarketCalendarEvents({...query, days: 1});
 assert.equal(sameDay.length, 1);
 assert.equal(sameDay[0].status, 'released');
 assert.equal(sameDay[0].upcoming, false);
 assert.deepEqual(selectFourMarketCalendarEvents({...query, days: 10}), []);
});

test('coverage distinguishes stale snapshots and uncovered subsets from a checked absence', () => {
 const earnings = selectFourMarketCalendarSummary({market: 'KR', kind: 'earnings', now: anchor})[0];
 assert.equal(earnings.status, 'not-connected');
 assert.equal(earnings.checkedOn, null);
 const dates = {market: 'JP', kind: 'dividend'};
 assert.equal(selectFourMarketCalendarSummary({...dates, now: anchor})[0].status, 'no-events');
 assert.equal(selectFourMarketCalendarSummary({...dates, now: '2026-12-20T10:00:00Z'})[0].status, 'delayed');
});
