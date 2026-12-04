import assert from 'node:assert/strict';
import test from 'node:test';
import {collectAsiaMarketCalendar, parseBankOfJapanSchedule, parseBankOfKoreaSchedule, parseJapanGdpSchedule} from '../cloudflare/public-market-calendar-feed.mjs';
import {collectExchangeMarketCalendar, parseNyseHolidays, parseJpxHolidays, parseTwseHolidays} from '../cloudflare/exchange-market-calendar.mjs';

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
 assert.equal(gdp.calendarType,'release');
 assert.equal(korea.coverageThrough,'2026-12-08');
 assert.deepEqual(korea.kinds,['macro']);
 assert.equal(korea.events.length,2);
 assert.equal(money.events.length,0);
 const full=await collectAsiaMarketCalendar({now,fetcher:async url=>
  url.includes('date=2027-01')?new Response(nextYear):fetcher(url)});
 assert.equal(full[2].status,'ok');
 assert.equal(full[2].events.at(-1).localDate,'2027-01-08');
 assert.equal(full[2].coverageThrough,'2027-01-08');
});

const nyseHolidays = `<table><tr><th>Holiday</th><th>2026</th><th>2027</th><th>2028</th></tr>
 <tr><th>New Year’s Day</th><td>Thursday, January 1</td><td>Friday, January 1</td><td>—*</td></tr>
 <tr><th>Christmas Day</th><td>Friday, December 25****</td><td>Friday, December 24 (observed)</td><td>Monday, December 25</td></tr></table>
 <p>**** Each market will close early at 1:00 p.m. (1:15 p.m. for eligible options) on Thursday, December 24, 2026. All times are Eastern Time.</p>`;
const jpxHolidays = `<h2><span>2026</span></h2><table><tr><td>Dec. 31 (Thu.)</td><td>Market Holiday</td></tr></table>
 <h2><span>2027</span></h2><table><tr><td>Jan. 1 (Fri.)</td><td>New Year's Day</td></tr>
 <tr><td>Jan. 2 (Sat.)</td><td>Market Holiday</td></tr></table>`;
const twseHolidays = {stat:'ok',queryYear:2027,title:'116 年市場開休市日期',data:[
 ['2027-01-01','中華民國開國紀念日','依規定放假1日。'],
 ['2027-01-04','國曆新年開始交易日','國曆新年開始交易。'],
 ['2027-02-01','農曆春節前最後交易日','2月2日及2月3日市場無交易，僅辦理結算交割作業。'],
 ['2027-02-02','市場無交易，僅辦理結算交割作業。',''],
]};

test('official exchange parsers retain venue-local closure dates and precise early closes', ()=>{
 const us=parseNyseHolidays(nyseHolidays);
 assert.deepEqual([...us.years],['2026','2027','2028']);
 assert.equal(us.events.find(event=>event.localDate==='2027-01-01').startsAt,null);
 assert.equal(us.events.find(event=>event.localDate==='2026-12-24').startsAt,'2026-12-24T18:00:00.000Z');
 assert(!us.events.some(event=>event.localDate==='2028-01-01'));
 const jp=parseJpxHolidays(jpxHolidays);
 assert.deepEqual(jp.events.map(event=>event.localDate),['2026-12-31','2027-01-01']);
 const tw=parseTwseHolidays(twseHolidays,'2027');
 assert.deepEqual(tw.events.map(event=>event.localDate),['2027-01-01','2027-02-02']);
 assert.throws(()=>parseTwseHolidays(twseHolidays,'2026'),/twse-holiday-calendar-unrecognized/);
});

test('cross-year exchange feed rejects a mismatched year and preserves a verified Korea snapshot',async()=>{
 const sources=await collectExchangeMarketCalendar({now:new Date('2026-12-04T18:00:00Z'),fetcher:async url=>{
  const host=new URL(url).hostname;
  if (host==='www.nyse.com') return new Response(nyseHolidays);
  if (host==='www.jpx.co.jp') return new Response(jpxHolidays);
  return Response.json(twseHolidays);
 }});
 const byId=new Map(sources.map(source=>[source.id,source]));
 assert.equal(byId.get('tw-twse').status,'partial');
 assert.equal(byId.get('tw-twse').coverageFrom,'2027-01-01');
 assert.equal(byId.get('us-nyse').coverageThrough,'2027-12-31');
 assert.equal(byId.get('kr-krx').status,'snapshot');
 assert.match(byId.get('kr-krx').url,/^https:\/\/kind\.krx\.co\.kr/);
 assert.equal(sources.filter(source=>source.events.some(event=>event.localDate==='2027-01-01')).length,4);
});
