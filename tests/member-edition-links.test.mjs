import assert from 'node:assert/strict';
import test from 'node:test';
import {editionSections,isSameDayReviewSave,memberEditionHref,memberHoldingReviewHref,memberReviewReturnHref,nextPendingHolding,readMemberEditionRoute,readMemberHistoryRoute} from '../app/member-edition-links.mjs';
import {memberReportHref,memberReportResumeParams,memberReportReturnHref,readMemberReportRoute} from '../app/member-report-route.mjs';
import {workspaceLocaleHref} from '../app/workspace-locale.mjs';

const today='2026-12-05';

test('daily summary links reach distinct sections in Daily Actions',()=>{
 for(const section of editionSections){
  const url=new URL(memberEditionHref('zh-hant',section),'https://quantpathlabs.com');
  assert.equal(url.pathname,'/zh-hant/');
  assert.equal(url.hash,'#daily-action');
  assert.deepEqual(readMemberEditionRoute(url.search,today,'daily'),{section,day:''});
 }
});

test('edition history links retain the selected date and use the history view',()=>{
 const day='2026-12-02';
 const url=new URL(memberEditionHref('en','completed',day),'https://quantpathlabs.com');
 assert.equal(url.pathname,'/en/');
 assert.equal(url.hash,'#portfolio-history');
 assert.deepEqual(readMemberEditionRoute(url.search,today,'history'),{section:'completed',day});
 assert.deepEqual(readMemberEditionRoute(url.search,today,'daily'),{section:'completed',day:''});
});

test('history date and timeline filters are restored from the same URL',()=>{
 assert.deepEqual(readMemberHistoryRoute('?editionDay=2026-11-30&historyMonth=2026-11&historyKind=trades',today),{
  day:'2026-11-30',section:null,month:'2026-11',kind:'trades',
 });
 assert.deepEqual(readMemberHistoryRoute('?editionDay=2026-11-30&editionSection=completed',today),{
  day:'2026-11-30',section:'completed',month:'2026-11',kind:'all',
 });
 assert.deepEqual(readMemberHistoryRoute('?editionDay=2026-12-06&historyMonth=2027-01&historyKind=unknown',today),{
  day:'',section:null,month:'2026-12',kind:'all',
 });
});

test('unknown sections and future, nonexistent or out-of-range days are ignored',()=>{
 for(const day of ['2026-12-06','2026-02-30','1999-12-31','not-a-date']){
  const query=`?editionSection=unexpected&editionDay=${day}`;
  assert.deepEqual(readMemberEditionRoute(query,today,'history'),{section:null,day:''});
 }
 assert.deepEqual(readMemberEditionRoute('?editionSection=reports',today,'summary'),{section:null,day:''});
});

test('holding review links open the dedicated flow and pending worklist',()=>{
 const holding=new URL(memberHoldingReviewHref('zh-hant',{market:'US',symbol:'BRK.B'}),'https://quantpathlabs.com');
 assert.equal(holding.hash,'#daily-action');
 assert.equal(holding.searchParams.get('actionMarket'),'US');
 assert.equal(holding.searchParams.get('actionSymbol'),'BRK.B');
 assert.equal(holding.searchParams.get('holdingReview'),'1');
 const worklist=new URL(memberEditionHref('zh-hant','pending'),'https://quantpathlabs.com');
 assert.equal(worklist.searchParams.has('holdingReview'),false);
 assert.deepEqual(readMemberEditionRoute(worklist.search,today,'daily'),{section:'pending',day:''});
});

test('report links and holding review returns retain supported filters and workspace language',()=>{
 const base='https://quantpathlabs.com';
 const filters='?historyMonth=2025-10&historyKind=trades&reportType=fund&external=unrelated';
 const report=new URL(memberEditionHref('es','reports','2025-10-17',filters),base);
 assert.equal(report.pathname,'/en/');
 assert.equal(report.searchParams.get('memberLang'),'es');
 assert.equal(report.searchParams.get('reportType'),'fund');
 assert.equal(report.searchParams.has('external'),false);
 assert.deepEqual(readMemberHistoryRoute(report.search,today),{day:'2025-10-17',section:'reports',month:'2025-10',kind:'trades'});
 const holding=new URL(memberHoldingReviewHref('ko',{market:'US',symbol:'AAPL'},{search:filters,returnSection:'holdings',returnDay:'2025-10-17'}),base);
 const next=new URL(memberHoldingReviewHref('ko',{market:'US',symbol:'MSFT'},{search:holding.search}),base);
 const returned=new URL(memberReviewReturnHref('ko',next.search),base);
 assert.equal(returned.hash,'#portfolio-history');
 assert.equal(returned.searchParams.get('memberLang'),'ko');
 assert.deepEqual(readMemberHistoryRoute(returned.search,today),{day:'2025-10-17',section:'holdings',month:'2025-10',kind:'trades'});
 assert.equal(returned.searchParams.has('actionSymbol'),false);
 assert.equal(memberReviewReturnHref('en','?reviewSection=reports&reviewDay=2025-02-30'),'/en/?editionSection=pending#daily-action');
});

test('next pending holding follows the saved order, wraps, and skips the current and completed rows',()=>{
 const [first,second,third,fourth]=[
  {market:'US',symbol:'TEST',status:'pending'},
  {market:'US',symbol:'FIRST',status:'complete'},
  {market:'TW',symbol:'TEST',status:'pending'},
  {market:'US',symbol:'LAST',status:'complete'},
 ];
 const reviews=[first,second,third,fourth];
 assert.equal(nextPendingHolding(reviews,first),third);
 assert.equal(nextPendingHolding(reviews,third),first);
 assert.equal(nextPendingHolding([second,third],third),undefined);
 assert.equal(nextPendingHolding(reviews,{market:'TW',symbol:'LAST'}),undefined);
});

test('direct report URLs preserve the selected day, report filter, language and safe return',()=>{
 const base='https://quantpathlabs.com';
 const href=memberReportHref('ja',today,'taiwan-etf-25','daily','?reportType=fund&historyMonth=2026-12&account=hidden');
 const report=new URL(href,base);
 assert.equal(report.hash,'#portfolio-history');
 assert.equal(report.searchParams.get('memberLang'),'ja');
 assert.equal(report.searchParams.get('reportType'),'fund');
 assert.equal(report.searchParams.has('account'),false);
 assert.equal(readMemberReportRoute(report.search),'taiwan-etf-25');
 assert.equal(readMemberHistoryRoute(report.search,today).day,today);
 const localized=new URL(workspaceLocaleHref(report.href,'es'),base);
 assert.equal(localized.searchParams.get('memberLang'),'es');
 assert.equal(localized.searchParams.get('editionDay'),today);
 assert.equal(localized.searchParams.get('reportId'),'taiwan-etf-25');
 assert.equal(localized.searchParams.get('reportType'),'fund');
 const daily=new URL(memberReportReturnHref('ja',today,today,report.search),base);
 assert.equal(daily.hash,'#daily-action');
 assert.equal(daily.searchParams.get('reportType'),'fund');
 assert.equal(daily.searchParams.has('reportId'),false);
 const afterMidnight=new URL(memberReportReturnHref('ja',today,'2026-12-06',report.search),base);
 assert.equal(afterMidnight.hash,'#portfolio-history');
 assert.equal(afterMidnight.searchParams.get('editionDay'),today);
 assert.equal(afterMidnight.searchParams.get('historyMonth'),'2026-12');
 assert.equal(readMemberReportRoute('?reportId=https%3A%2F%2Fexample.com'),null);
 assert.equal(memberReportReturnHref('ko',today,today,'?reportFrom=summary'),'/en/?memberLang=ko#dashboard');
 const resumed=memberReportResumeParams(report.search+'&account=hidden',today);
 assert.equal(resumed.get('editionDay'),today);
 assert.equal(resumed.get('reportId'),'taiwan-etf-25');
 assert.equal(resumed.get('reportType'),'fund');
 assert.equal(resumed.has('account'),false);
 assert.equal(memberReportResumeParams('?editionDay=2026-12-06&editionSection=reports&reportId=legitimate',today),undefined);
});

test('only a confirmed save within the active Taipei calendar day requests a readback',()=>{
 assert.equal(isSameDayReviewSave('2026-12-04T15:59:59.999Z',today),false);
 assert.equal(isSameDayReviewSave('2026-12-04T16:00:00.000Z',today),true);
 assert.equal(isSameDayReviewSave('2026-12-05T15:59:59.999Z',today),true);
 assert.equal(isSameDayReviewSave('2026-12-05T16:00:00.000Z',today),false);
 for(const invalid of [undefined,null,'malformed'])assert.equal(isSameDayReviewSave(invalid,today),false);
});
