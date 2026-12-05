import assert from 'node:assert/strict';
import test from 'node:test';
import {editionSections,memberEditionHref,readMemberEditionRoute} from '../app/member-edition-links.mjs';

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

test('unknown sections and future, nonexistent or out-of-range days are ignored',()=>{
 for(const day of ['2026-12-06','2026-02-30','1999-12-31','not-a-date']){
  const query=`?editionSection=unexpected&editionDay=${day}`;
  assert.deepEqual(readMemberEditionRoute(query,today,'history'),{section:null,day:''});
 }
 assert.deepEqual(readMemberEditionRoute('?editionSection=reports',today,'summary'),{section:null,day:''});
});
