import test from 'node:test';
import assert from 'node:assert/strict';
import {
 MARKET_CODES, calendarEventMatchesInstruments, calendarEventMatchesListing, calendarLocalDate,
 findFourMarketCalendarEvent, normalizeCalendarSymbol, selectDistributionYields, selectDividendDistributions,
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
 assert.deepEqual(rows.map(({market}) => market), ['US','JP','KR','TW']);
 assert.ok(rows.every(({events, status}) => events.length === 1 && status === 'ready'));
 assert.equal(rows.at(-1).events[0].id, 'tw-dgbas-cpi-2026-11');
 assert.equal(rows[1].events[0].id, gdp.id);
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

test('timed events use the selected date basis and date-only events retain their official dates', () => {
 const {at, displayDate, localDate} = selectFourMarketCalendarEvents({kind: 'earnings', now: anchor})[0];
 assert.equal(at, '2026-12-09T22:00:00Z');
 assert.equal(localDate, '2026-12-09');
 assert.equal(displayDate, '2026-12-10');
 const now = '2026-12-10T00:05:00+08:00';
 assert.equal(selectFourMarketCalendarEvents({kind:'earnings', days:1, now})[0].displayDate, '2026-12-10');
 const local = selectFourMarketCalendarEvents({kind:'earnings', days:1, now, zone:'local'})[0];
 assert.equal(local.displayDate, '2026-12-09');
 assert.equal(local.isToday, true);
 const past = selectFourMarketCalendarEvents({market:'US', kind:'payment', days:10, now:'2026-12-05T07:00:00+08:00'});
 assert.deepEqual(past.map(event => event.localDate), ['2026-12-10']);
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
 assert.equal(rows.at(-1).events[0].title['zh-hant'], '006208 發放');
 assert.equal(rows.at(-1).events[0].amount, 3.88);
 assert.equal(rows.at(-1).events[0].at, null);
 assert.equal(rows[0].events[0].symbols[0], 'MSFT');
 assert.equal(rows[0].events[0].dates.ex, '2026-11-19');
 assert.ok(rows.slice(1,3).every(row => row.events.length === 0 && row.status === 'no-events' && row.coverage === 'tracked'));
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
 assert.equal(early.displayDate, '2026-12-24');
 assert.equal(early.at, '2026-12-24T18:00:00Z');
 const christmas = holidays.find(event => event.id === 'us-exchange-holiday-2026-12-25');
 assert.equal(christmas.displayDate, '2026-12-25');
 assert.ok(holidays.indexOf(early) < holidays.indexOf(christmas));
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

test('coverage remains partial beside visible rows when the feed cannot cover the requested range', () => {
 const now = '2026-12-05T03:00:00Z';
 const source = {id:'kr-bok', name:'Bank of Korea', market:'KR', status:'partial', checkedOn:'2026-12-05',
  coverageFrom:'2026-12-01', coverageThrough:'2026-12-31', events:[{
   ...gdp, id:'kr-bok-november-bop', market:'KR', timeZone:'Asia/Seoul',
   source:{id:'kr-bok', name:'Bank of Korea', url:'https://www.bok.or.kr/'},
  }]};
 const [row] = selectFourMarketCalendarSummary({market:'KR', kind:'macro', days:30, now, sources:[source]});
 assert.equal(row.events.length, 1);
 assert.equal(row.status, 'ready');
 assert.equal(row.coverage, 'partial');
 assert.equal(row.sources[0].coverageThrough, '2026-12-31');
 assert.equal(row.sources[0].coversWindow, false);
 assert.equal(row.sources[0].status, 'partial');
 const [short] = selectFourMarketCalendarSummary({market:'KR', kind:'macro', days:10, now,
  sources:[{...source, status:'ok'}]});
 assert.equal(short.coverage, 'official');
 assert.equal(short.sources[0].coversWindow, true);
 assert.deepEqual(selectFourMarketCalendarSummary({market:'KR', kind:'policy', now, sources:[source]})[0].sources, []);
});

test('an official trading calendar replaces snapshots only inside its verified year range', () => {
 const now = '2026-12-05T03:00:00Z';
 const base = {id:'us-nyse', market:'US', calendarType:'exchange', status:'ok', events:[]};
 const olderCoverage = {...base, coverageFrom:'2025-01-01',coverageThrough:'2025-12-31'};
 const holidayQuery = {market:'US', kind:'holiday', days:30, now};
 assert.ok(selectFourMarketCalendarEvents({...holidayQuery,sources:[olderCoverage]})
  .some(event => event.id === 'us-exchange-holiday-2026-12-24'));
 const currentCoverage = {...base, coverageFrom:'2026-01-01',coverageThrough:'2026-12-31'};
 assert.ok(selectFourMarketCalendarEvents({...holidayQuery,sources:[currentCoverage]})
  .every(event => event.localDate >= '2027-01-01'));
});

test('shared TSMC issuer events match either listing without broadening distribution matches', () => {
 const shared = findFourMarketCalendarEvent('tsmc-revenue-2026-11', {now:anchor});
 assert.ok(calendarEventMatchesInstruments(shared, new Set(['TW:2330'])));
 assert.ok(calendarEventMatchesInstruments(shared, new Set(['US:TSM'])));
 assert.ok(!calendarEventMatchesInstruments(shared, new Set(['TW:TSM'])));
 const whose = {market:'US', kind:'issuer', days:10, now:anchor};
 assert.ok(selectFourMarketCalendarEvents({...whose, instruments:new Set(['US:TSM'])}).some(event => event.id === shared.id));
 assert.ok(selectFourMarketCalendarEvents({...whose, symbol:' tsm '}).some(event => event.id === shared.id));
 assert.ok(selectFourMarketCalendarEvents(whose).every(event => event.market === 'US'));
 const payout = findFourMarketCalendarEvent('tw-006208-2026-11-payment', {now:anchor});
 assert.ok(calendarEventMatchesListing(payout, {market:'TW', symbol:'006208.tw'}));
 assert.ok(!calendarEventMatchesListing(payout, {market:'US', symbol:'006208'}));
 assert.ok(!calendarEventMatchesInstruments(payout, new Set(['US:006208'])));
 assert.equal(normalizeCalendarSymbol('005930.ks','KR'),'005930');
 assert.equal(normalizeCalendarSymbol('7203.t','JP'),'7203');
 assert.equal(normalizeCalendarSymbol('7203.t','US'),'');
});

test('bookmarked tracked events remain available beyond the selected range with original dates', () => {
 const event = findFourMarketCalendarEvent('tw-006208-2026-11-payment', {now:'2027-01-20T01:00:00Z'});
 assert.equal(event.displayDate, '2026-12-10');
 assert.equal(event.upcoming, false);
 assert.equal(findFourMarketCalendarEvent('missing-event', {now:anchor}), null);
 const liveCpi = {...gdp, id:'us-bls-cpi-2026-11', market:'US', localDate:'2026-12-11', period:'2026-11',
  source:{id:'us-bls',name:'BLS',url:'https://www.bls.gov/'}};
 const sources = [{id:'us-bls',market:'US',status:'ok',events:[liveCpi]}];
 assert.equal(findFourMarketCalendarEvent('cpi-dec',{sources,now:anchor}).id, liveCpi.id);
 assert.equal(findFourMarketCalendarEvent('cpi-dec',{now:anchor,
  sources:[{...sources[0],events:[{...liveCpi,status:'cancelled'}]}]}), null);
});
