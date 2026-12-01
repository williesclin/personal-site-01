import test from 'node:test';
import assert from 'node:assert/strict';
import {
 collectOfficialEvents, parseBlsAnnualSchedule, parseBlsSubscription, parseBlsRelease, parseFedSchedule, parseFedMonthTime,
 parseFedStatement, parseDgbasSchedule, parseDgbasResults, parseCbcIndex, parseCbcSchedule, parseCbcStatement,
} from '../cloudflare/portfolio-official-events.mjs';

const blsUrl='https://www.bls.gov/schedule/2026/home.htm';
const blsTable=(when,period='November 2026')=>`<title>Schedule of Selected Releases 2026</title>
<tr class="release-list-odd-row"><td>Thursday, ${when}</td><td>08:30 AM</td><td><strong>Consumer Price Index</strong> for ${period}</td></tr>`;
const cbcUrl='https://www.cbc.gov.tw/tw/cp-357-189514-82841-1.html';
const dgbasUrl='https://eng.stat.gov.tw/News_NoticeCalendar_EN.aspx?n=4011&Dept=4527';

test('BLS reports retain their identity when the agency changes a date and convert both US time offsets',()=>{
 const [scheduled]=parseBlsAnnualSchedule(blsTable('Dec. 10, 2026'),2026,blsUrl);
 const [moved]=parseBlsAnnualSchedule(blsTable('Dec. 11, 2026'),2026,blsUrl);
 assert.equal(scheduled.id,moved.id);
 assert.equal(scheduled.period,'2026-11');
 assert.equal(scheduled.startsAt,'2026-12-10T13:30:00.000Z');
 assert.equal(moved.startsAt,'2026-12-11T13:30:00.000Z');
 const [summer]=parseBlsAnnualSchedule(blsTable('Jul. 14, 2026','June 2026'),2026,blsUrl);
 assert.equal(summer.startsAt,'2026-07-14T12:30:00.000Z');
 assert.throws(()=>parseBlsAnnualSchedule(blsTable('Feb. 30, 2026'),2026,blsUrl),/empty/);
});

test('BLS publication must have the official release date and reference period, without inventing a missing actual',()=>{
 const [event]=parseBlsAnnualSchedule(blsTable('Dec. 10, 2026'),2026,blsUrl);
 const press=body=>`<pre>Transmission of material in this release is embargoed until
 8:30 a.m. (ET) Thursday, December 10, 2026
 CONSUMER PRICE INDEX - NOVEMBER 2026
 ${body}</pre>`;
 assert.deepEqual(parseBlsRelease(press('The all items index increased 3.2 percent for the 12 months ended in November.'),event,'cpi'),{actual:'3.2% YoY'});
 assert.deepEqual(parseBlsRelease(press('No year-over-year data available.'),event,'cpi'),{actual:null});
 assert.equal(parseBlsRelease(press('').replace('NOVEMBER 2026','OCTOBER 2026'),event,'cpi'),null);
});

const subscription=`BEGIN:VCALENDAR
PRODID:-//Department of Labor//Bureau of Labor Statistics//EN
BEGIN:VEVENT
UID:cpi-one
DTSTART;TZID=US-Eastern:20261210T083000
SUMMARY:Consumer Price Index
END:VEVENT
BEGIN:VEVENT
UID:payroll-one
DTSTART:20270108T133000Z
SUMMARY:Employment Situation
STATUS:CANCELLED
END:VEVENT
END:VCALENDAR`;

test('BLS subscription is official fallback and does not infer a report period or result',async()=>{
 const [cpi,payroll]=parseBlsSubscription(subscription);
 assert.equal(cpi.id,'us-bls-cpi-ical-cpi-one');
 assert.equal(cpi.period,null);
 assert.equal(cpi.startsAt,'2026-12-10T13:30:00.000Z');
 assert.equal(payroll.status,'cancelled');
 assert.equal(payroll.startsAt,'2027-01-08T13:30:00.000Z');
 const {sources:[bls]}=await collectOfficialEvents({now:new Date('2026-12-01T04:30:00Z'),fetcher:async url=>{
  if(url===blsUrl)return new Response(blsTable('Dec. 10, 2026'));
  if(url.endsWith('/bls.ics'))return new Response(subscription);
  return new Response('unavailable',{status:503});
 }});
 assert.equal(bls.status,'ok');
 assert.deepEqual(bls.events.map(event=>event.id),['us-bls-cpi-2026-11','us-bls-empsit-ical-payroll-one']);
 assert.equal(bls.events[1].actual,null);
});

test('Fed keeps date-only annual entries and associates the exact monthly release time and verified statement',()=>{
 const [row]=parseFedSchedule(`<h4><a id="annual">2026 FOMC Meetings</a></h4>
 <div class="fomc-meeting__month"><strong>December</strong></div>
 <div class="fomc-meeting__date">8-9*</div>
 <a href="/newsevents/pressreleases/monetary20261209a.htm">HTML</a>`,new Set([2026]));
 const event=row.event;
 assert.equal(event.localDate,'2026-12-09');
 assert.equal(event.startsAt,null);
 assert.equal(event.status,'time-tbd');
 assert.match(row.statementUrl,/monetary20261209a.htm$/);
 const monthly=`<title>Federal Reserve Board - Calendar: December 2026</title>
 <div class="col-xs-2"><p>2:00 p.m.</p></div><div class="col-xs-7"><p>FOMC Meeting</p></div>
 <div class="col-xs-3"><p>9</p></div>`;
 assert.equal(parseFedMonthTime(monthly,event.localDate),'14:00');
 assert.equal(parseFedMonthTime(monthly,'2026-12-08'),null);
 const statement=`<h3>Federal Reserve issues FOMC statement</h3><p class="article__time">December 9, 2026</p>
  decided to maintain the target range for the federal funds rate at 3-3/4 to 4 percent`;
 assert.deepEqual(parseFedStatement(statement,event),{actual:'3-3/4 to 4%'});
 assert.equal(parseFedStatement(statement.replace('December 9','December 8'),event),null);
});

test('Taiwan advance-release JSON respects month offset, year rollover and explicit date and time',()=>{
 const timedatas=Array.from({length:12},()=>[]);
 timedatas[0].push({date:'8',time:'16:00',notice:'(Nov 2026)'});
 timedatas[1].push({date:'8',time:'',notice:'(Dec 2026)'},{date:'NLT 31',time:'16:00',notice:'(Jan 2027)'});
 const data={year:2026,month:12,showtype:0,list:[{
  ContentUrl:'https://eng.stat.gov.tw/News_NoticeCalendar_Content_EN_temp.aspx?MetaI_D=166&n=4011',
  timedatas
 }]};
 const events=parseDgbasSchedule(`<script>var VueData = ${JSON.stringify(data)};</script>`,dgbasUrl,['cpi']);
 assert.deepEqual(events.map(({localDate,startsAt,period})=>[localDate,startsAt,period]),[
  ['2026-12-08','2026-12-08T08:00:00.000Z','2026-11'],['2027-01-08',null,'2026-12'],
 ]);
 const values={Title:'CPI Change Rate',Unit:'(yoy, %)',data:[{Date:'2026/10/1',Value:'2.33',Title:'Oct. 2026'},{Date:'2026/12/1',Value:'99',Title:'2026 forecast'}]};
 const json=JSON.stringify([values]).replaceAll('"','&quot;');
 assert.deepEqual(parseDgbasResults(`<input id="ContentPlaceHolder1_hidChartData" value="${json}">`,{series:values.Title,unit:values.Unit,suffix:'% YoY'}),new Map([['2026-10','2.33% YoY']]));
});
test('CBC accepts only its real date-bearing announcements and verifies the published discount rate',()=>{
 const path=new URL(cbcUrl).pathname;
 const title='115年中央銀行理監事聯席會議預定日期';
 const index=`<li><span class="num">1</span><time>2025-12-18</time><a href="${path}">${title}</a></li>`;
 assert.equal(parseCbcIndex(index,new Set([2026])).annual.get(2026),cbcUrl);
 const [date]=parseCbcSchedule(`<h2 class="title">${title}</h2><p>115年12月17日</p>`,cbcUrl,2026);
 assert.equal(date.localDate,'2026-12-17');
 assert.equal(date.status,'time-tbd');
 assert.equal(date.startsAt,null);
 assert.deepEqual(parseCbcStatement(`<div class="publish_time"><time>2026-12-17</time></div>中央銀行理監事聯席會議決議
 <p>本行重貼現率、擔保放款融通利率及短期融通利率，分別維持年息2%、2.375%及4.25%。</p>`,date.localDate),{actual:'2%'});
});

test('a failed source yields a bounded unavailable entry and does not erase another source',async()=>{
 const fetcher=async url=>{
  if(url===cbcUrl)return new Response('<h2 class="title">115年中央銀行理監事聯席會議預定日期</h2><p>115年12月17日</p>');
  if(url.endsWith('lp-357-1-1-60.html'))return new Response(`<li><time>2025-12-18</time><a href="${cbcUrl}">115年中央銀行理監事聯席會議預定日期</a></li>`);
  return new Response('unavailable',{status:503});
 };
 const {sources}=await collectOfficialEvents({fetcher,now:new Date('2026-12-01T04:30:00Z')});
 assert.deepEqual(sources.map(({id,status,events})=>[id,status,events.length]),[
  ['us-bls','unavailable',0],['us-fed','unavailable',0],['tw-dgbas','unavailable',0],['tw-cbc','ok',1],
 ]);
});
