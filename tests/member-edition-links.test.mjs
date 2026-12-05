import assert from 'node:assert/strict';
import test from 'node:test';
import {editionSections,isSameDayReviewSave,memberEditionHref,memberHoldingReviewHref,nextPendingHolding,readMemberEditionRoute,readMemberHistoryRoute} from '../app/member-edition-links.mjs';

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

test('only a confirmed save within the active Taipei calendar day requests a readback',()=>{
 assert.equal(isSameDayReviewSave('2026-12-04T15:59:59.999Z',today),false);
 assert.equal(isSameDayReviewSave('2026-12-04T16:00:00.000Z',today),true);
 assert.equal(isSameDayReviewSave('2026-12-05T15:59:59.999Z',today),true);
 assert.equal(isSameDayReviewSave('2026-12-05T16:00:00.000Z',today),false);
 for(const invalid of [undefined,null,'malformed'])assert.equal(isSameDayReviewSave(invalid,today),false);
});
