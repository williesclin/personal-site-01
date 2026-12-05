import test from 'node:test';import assert from 'node:assert/strict';
import {workspaceCopy,workspaceText,workspaceTitle,filteredRecords,recordsCSV} from '../app/workspace-i18n.mjs';
import {memberPublicHref,memberPublicLink,memberSecurityNewsLink,readWorkspaceLocale,workspaceHref,workspaceLanguages,workspaceLanguageTag,workspaceLocaleHref} from '../app/workspace-locale.mjs';
import {publicRoute} from '../app/public-content.mjs';

test('workspace language keys are equivalent and records remain unchanged',()=>{assert.deepEqual(Object.keys(workspaceCopy.en).sort(),Object.keys(workspaceCopy['zh-hant']).sort());const rows=[{date:'2026-09-21',game:'lotto',cost:100,prize:0,note:'=SUM(1,2)'},{date:'2026-08-21',game:'power',cost:200,prize:400,note:'my original text'}];const frozen=JSON.stringify(rows);assert.equal(filteredRecords(rows,'2026-09','lotto').length,1);assert.equal(filteredRecords(rows,'2026-07','all').length,0);assert.equal(filteredRecords(rows,'all','all').length,2);const csv=recordsCSV(filteredRecords(rows,'2026-09','lotto'),'en');assert.ok(csv.includes("'=SUM(1,2)"));assert.ok(csv.includes('"100","0","-100"'));assert.equal(JSON.stringify(rows),frozen);assert.equal(workspaceText('en','records.title'),'Lottery spending & prizes');});

test('workspace language order and localized navigation are stable',()=>{
 assert.deepEqual(workspaceLanguages.map(({code})=>code),['en','ja','ko','es','zh-hant']);
 assert.equal(workspaceTitle('ja','portfolio-history'),'履歴');
 assert.equal(workspaceTitle('ko','watchlist'),'관심 종목');
 assert.equal(workspaceTitle('es','dashboard'),'Panel de inversiones');
 assert.equal(workspaceLanguageTag('zh-hant'),'zh-Hant');
 assert.equal(workspaceText('es','records.date'),'Date');
});

test('member language changes retain the view, report date and filters',()=>{
 const source='https://quantpathlabs.com/zh-hant/?editionDay=2026-12-03&historyKind=trades#portfolio-history';
 const japanese=workspaceLocaleHref(source,'ja');
 assert.equal(japanese,'/en/?editionDay=2026-12-03&historyKind=trades&memberLang=ja#portfolio-history');
 const url=new URL(japanese,source);
 assert.equal(readWorkspaceLocale(url.pathname,url.search),'ja');
 assert.equal(workspaceLocaleHref(url.href,'zh-hant'),new URL(source).pathname+new URL(source).search+new URL(source).hash);
 assert.equal(readWorkspaceLocale('/zh-hant/','?memberLang=unknown'),'zh-hant');
});

test('member deep links use a deployed host path and keep the language on refresh',()=>{
 assert.equal(workspaceHref('ko','daily-action',new URLSearchParams({actionSymbol:'AMD',editionSection:'pending'})),
  '/en/?actionSymbol=AMD&editionSection=pending&memberLang=ko#daily-action');
 assert.equal(workspaceHref('zh-hant','dashboard'),'/zh-hant/#dashboard');
 assert.equal(memberPublicHref('es','/reports/'),'/es/reports/');
 assert.equal(memberPublicHref('ja','/search/?q=NVDA'),'/ja/search/?q=NVDA');
 assert.equal(workspaceLocaleHref('https://quantpathlabs.com/ja/reports/?return=%2Fja%2Freports%2F#login','ko'),
  '/ko/reports/?return=%2Fja%2Freports%2F#login');
});

test('member public links preserve listing filters and preserve the scope across translated routes',()=>{
 const base='https://quantpathlabs.com';
 for(const {code,tag} of workspaceLanguages) {
  for(const group of ['official','research']) {
   const news=memberSecurityNewsLink(code,'TW','006208',group);
   const target=new URL(news.href,base);
   assert.deepEqual(publicRoute(target.pathname),{locale:code,page:'news'});
   assert.equal(news.hrefLang,tag);
   assert.deepEqual(Object.fromEntries(target.searchParams),{reader:'1',q:'006208',market:'TW',group});
   assert.equal(target.hash,group==='official'?'#official-company-updates':'#stock-articles');
  }
  const profile=memberPublicLink(code,'/assets/006208/?days=90#asset-updates');
  assert.equal(profile.href,`/${code}/assets/006208/?days=90#asset-updates`);
  assert.equal(profile.hrefLang,tag);
 }
 assert.deepEqual(memberPublicLink('ja','/assets/IVV/#asset-updates'),{href:'/ja/assets/IVV/#asset-updates',hrefLang:'ja'});
 assert.deepEqual(memberPublicLink('ja','/assets/MSFT/#asset-updates'),{href:'/ja/assets/MSFT/#asset-updates',hrefLang:'ja'});
 assert.deepEqual(memberPublicLink('ja','/assets/AMD/#asset-updates'),{href:'/ja/assets/AMD/#asset-updates',hrefLang:'ja'});
 assert.deepEqual(memberPublicLink('ko','/assets/ASML/#asset-updates'),{href:'/ko/assets/ASML/#asset-updates',hrefLang:'ko'});
 assert.deepEqual(memberPublicLink('ja','/assets/AVGO/#asset-updates'),{href:'/en/assets/AVGO/#asset-updates',hrefLang:'en'});
 assert.deepEqual(memberPublicLink('es','/news/wday-stock-research/'),{href:'/en/news/wday-stock-research/',hrefLang:'en'});
 assert.equal(workspaceLocaleHref(`${base}/en/#dashboard`,'es'),'/en/?memberLang=es#dashboard');
});
