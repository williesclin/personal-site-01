import assert from 'node:assert/strict';
import test from 'node:test';
import {collectAsiaMarketCalendar, parseBankOfJapanSchedule, parseBankOfKoreaSchedule, parseJapanGdpSchedule} from '../cloudflare/public-market-calendar-feed.mjs';

const cabinet = `<table><tr><th>Reporting period</th><th>Release Date</th><th>Time</th></tr>
 <tr><td>Jul.-Sep. 2026 (The Second Preliminary)</td><td>Tuesday, December 8, 2026</td><td>8:50 a.m. (JST)</td></tr></table>`;

const japanBank = `<p>Last update: December 4, 2026</p><table><caption>Table : Release Schedule</caption>
 <tr><th>Date</th><th>Time</th><th>Title</th></tr>
 <tr><td>Dec. 18</td><td>undecided</td><td>Statement on Monetary Policy</td></tr>
 <tr><td></td><td>14:00</td><td>Indicators for Core CPI</td></tr>
 <tr><td>Jan. 8</td><td>8:50</td><td>Corporate Goods Price Index (December)</td></tr></table>`;

const koreanCalendar = rows => `<table><tr><th>Date</th><th>Time</th><th>Names of Statistics</th><th>Note</th></tr>${rows}</table>`;
const koreaBank = koreanCalendar(`<tr><td>2026-12-08</td><td>8:00</td><td>
 <p>Balance of Payments in October 2026 (preliminary)</p>
 <p>Gross National Income: Q3 of 2026 (preliminary)</p></td><td></td></tr>`);
const nextYear = koreanCalendar(`<tr><td>2027-01-08</td><td>8:00</td>
 <td><p>Balance of Payments in November 2026 (preliminary)</p></td><td></td></tr>`);

test('Japanese official releases distinguish confirmed time from date-only events', () => {
 const [gdp] = parseJapanGdpSchedule(cabinet);
 assert.equal(gdp.id,'jp-cao-gdp-2026-q3-second');
 assert.equal(gdp.localDate,'2026-12-08');
 assert.equal(gdp.startsAt,'2026-12-07T23:50:00.000Z');
 assert.equal(gdp.period,'2026-Q3');
 const {events,updatedOn} = parseBankOfJapanSchedule(japanBank);
 assert.equal(updatedOn,'2026-12-04');
 assert.deepEqual(events.map(({localDate,status,startsAt})=>[localDate,status,startsAt]),[
  ['2026-12-18','time-tbd',null],['2026-12-18','scheduled','2026-12-18T05:00:00.000Z'],
  ['2027-01-08','scheduled','2027-01-07T23:50:00.000Z'],
 ]);
});

test('Korean annual calendar reads all series in a row and keeps the local publication day', () => {
 const {events,years}=parseBankOfKoreaSchedule(koreaBank);
 assert.deepEqual([...years],['2026']);
 assert.deepEqual(events.map(({id,localDate,startsAt,period})=>[id,localDate,startsAt,period]),[
  ['kr-bok-2026-12-08-balance-of-payments','2026-12-08','2026-12-07T23:00:00.000Z','2026-10'],
  ['kr-bok-2026-12-08-gni','2026-12-08','2026-12-07T23:00:00.000Z','2026-Q3'],
 ]);
});

test('Asian official feed returns a useful partial result when an issuer or next year is unavailable', async () => {
 const now=new Date('2026-12-04T18:00:00Z');
 const fetcher=async url=>{
  const host=new URL(url).hostname;
  if(host==='www.boj.or.jp')return new Response(null,{status:503});
  return new Response(host==='www.esri.cao.go.jp'?cabinet:koreaBank);
 };
 const [gdp,money,korea]=await collectAsiaMarketCalendar({now,fetcher});
 assert.deepEqual([gdp.status,money.status,korea.status],['ok','unavailable','partial']);
 assert.equal(gdp.checkedOn,'2026-12-05');
 assert.equal(korea.events.length,2);
 assert.equal(money.events.length,0);
 const full=await collectAsiaMarketCalendar({now,fetcher:async url=>
  url.includes('date=2027-01')?new Response(nextYear):fetcher(url)});
 assert.equal(full[2].status,'ok');
 assert.equal(full[2].events.at(-1).localDate,'2027-01-08');
});
