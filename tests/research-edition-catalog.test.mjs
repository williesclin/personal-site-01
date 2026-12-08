import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {researchEditionCatalog, researchEditionLocales} from '../app/research-edition-catalog.mjs';
import {decemberResearchEditions} from '../app/research-edition-december-2026.mjs';
import {reportAnnouncementVisual,researchReportShare} from '../app/research-report-visuals.mjs';
import {publicResearchWeekCounts, researchPublicationWeek, reportFormats, reportTopics} from '../app/research-edition-public.mjs';

const releaseDay = '2026-12-05';
const reviewedPilotIds = [
 'nvda-ai-revenue-fy2027-q3','samsung-device-solutions-q3-2026',
 'xbi-ibb-biotech-expense-ratios','tether-reserve-coverage-september-2026',
];
const pilotIds = [...reviewedPilotIds,'006208-taiwan-semiconductor-concentration','fda-cder-novel-approval-counts'];
const deepReports = researchEditionCatalog.filter(report => pilotIds.includes(report.id));
const firstReleaseIds = new Set([...decemberResearchEditions.map(report=>report.id),...reviewedPilotIds]);
const publishedReports = researchEditionCatalog.filter(report=>firstReleaseIds.has(report.id)
 && report.status==='published' && report.publishedOn===releaseDay);

test('the six original deep questions preserve their market-qualified listing identities', () => {
 assert.equal(new Set(researchEditionCatalog.map(report => report.id)).size, researchEditionCatalog.length);
 assert.deepEqual(
  Object.fromEntries(['stock','etf','market'].map(focus => [focus,deepReports.filter(report => report.focus === focus).length])),
  {stock:2,etf:2,market:2},
 );
 assert.deepEqual(new Set(deepReports.map(report => report.topic)), new Set(reportTopics));
 assert.ok(deepReports.every(report => report.format === 'deep'));
 assert.deepEqual(deepReports.find(report => report.id.startsWith('006208-')).primary,{market:'TW',symbol:'006208'});
 assert.deepEqual(deepReports.find(report => report.id.startsWith('samsung-')).primary,{market:'KR',symbol:'005930'});
 assert.ok(deepReports.filter(report => report.focus === 'market').every(report => report.primary === null));
});

test('each report references dated evidence and all five translations share its numerical series', () => {
 assert.deepEqual(researchEditionLocales,['zh-hant','en','ja','ko','es']);
 for (const report of researchEditionCatalog) {
  assert.ok(report.asOf <= report.publishedOn, report.id);
  assert.deepEqual(Object.keys(report.translations).sort(),[...researchEditionLocales].sort(),report.id);
  const evidenceIds = new Set(report.sources.map(source => source.id));
  assert.equal(evidenceIds.size,report.sources.length,report.id);
  for (const source of report.sources) {
   assert.equal(new URL(source.url).protocol,'https:',source.id);
   assert.ok(source.asOf <= report.asOf,source.id);
   if (source.publishedOn) assert.ok(source.asOf <= source.publishedOn && source.publishedOn <= report.publishedOn,source.id);
  }
  if (report.format !== 'flash') {
   assert.equal(report.chart.min,0,report.id);
   assert.ok(report.chart.points.length >= 2,report.id);
   for (const point of report.chart.points) {
    assert.ok(evidenceIds.has(point.sourceId) && Number.isFinite(point.value),point.label);
   }
  }
  for (const locale of researchEditionLocales) {
   const translation = report.translations[locale];
   const required = report.chart ? ['title','summary','chartTitle','chartCaption','unitLabel','nextCheck'] : ['title','summary','nextCheck'];
   for (const field of required) {
    assert.ok(translation[field]?.trim(),report.id+' '+locale+' '+field);
   }
   assert.ok(translation.sections.length >= 2 && translation.sections.every(section => section.title.trim() && section.body.trim()),report.id+' '+locale);
   if (translation.pointLabels) {
    assert.equal(translation.pointLabels.length,report.chart.points.length,report.id+' '+locale);
   }
  }
 }
});

test('the fund concentration and fee difference can be reconstructed from the shared chart values', () => {
 const holdings = deepReports.find(report => report.id.startsWith('006208-')).chart.points;
 const expenses = deepReports.find(report => report.id.startsWith('xbi-ibb-')).chart.points;
 assert.equal(Math.round(holdings.reduce((total,point) => total+point.value,0)*100),6546);
 assert.equal(Math.round((expenses[1].value-expenses[0].value)*100),9);
});

test('the initial December release fills one position in each topic and format without counting translations or pilots', () => {
 assert.equal(publishedReports.length,12);
 const week = researchPublicationWeek(releaseDay);
 const counts = publicResearchWeekCounts(week);
 const releasedThisWeek = researchEditionCatalog.filter(report => report.status==='published'
  && report.publishedOn>=week.start && report.publishedOn<=week.end);
 for (const topic of reportTopics) {
  for (const format of reportFormats) {
   const inCell = report=>report.topic===topic && report.format===format;
   assert.equal(publishedReports.filter(inCell).length,1,`${topic} ${format}`);
   assert.equal(counts[topic][format],releasedThisWeek.filter(inCell).length,`${topic} ${format}`);
  }
 }
 const flash = publishedReports.filter(report=>report.format==='flash');
 assert.ok(flash.every(report=>report.sources.every(source=>source.publishedOn>='2026-11-30')), 'same-week official announcements');
});

test('published reports expose localized share metadata and pilots retain noindex', async () => {
 const socialLocale={en:'en_US','zh-hant':'zh_TW',ja:'ja_JP',ko:'ko_KR',es:'es_ES'};
 const escape=value=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
 for(const locale of researchEditionLocales){
  for(const report of publishedReports){
   const path=`/${locale}/reports/${report.id}/`;
   const html=await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
   const copy=report.translations[locale];
   const share=researchReportShare(report,locale);
   const tags=Object.fromEntries([...html.matchAll(/<meta property="(og:[^"]+)" content="([^"]*)">/g)].map(([,name,value])=>[name,value]));
   assert.equal(tags['og:type'],'article',path);
   assert.equal(tags['og:site_name'],'QuantPath Labs',path);
   assert.equal(tags['og:title'],escape(copy.title),path);
   assert.equal(tags['og:description'],escape(copy.summary),path);
   assert.equal(tags['og:url'],`https://quantpathlabs.com${path}`,path);
   assert.equal(tags['og:locale'],socialLocale[locale],path);
   assert.equal(tags['og:image'],`https://quantpathlabs.com${share.src}`,path);
   assert.equal(tags['og:image:alt'],escape(share.alt),path);
   const image=await readFile(`cloudflare-dist/client${share.src}`);
   assert.equal(image.toString('ascii',0,4),'RIFF',path);
   assert.equal(image.toString('ascii',8,12),'WEBP',path);
   const alternates=[...html.matchAll(/<meta property="og:locale:alternate" content="([^"]+)">/g)].map(match=>match[1]);
   assert.deepEqual(alternates.sort(),researchEditionLocales.filter(other=>other!==locale).map(other=>socialLocale[other]).sort(),path);
   assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'),path);
   if(report.format==='flash'){
    const visual=reportAnnouncementVisual(report,locale);
    assert.ok(html.includes('class="edition-chart edition-announcement"'),path);
    assert.ok(html.includes(escape(visual.title)),path);
    assert.ok(html.includes(`href="#source-${visual.source.id}"`),path);
    for(const [label,value] of visual.items) assert.ok(html.includes(escape(label)) && html.includes(escape(value)),path);
   }
   if(report.id==='aws-bedrock-gateway-preview-december-2026' && ['ja','ko','es'].includes(locale)){
    assert.match(html,/<a href="\/en\/assets\/AMZN\/" hrefLang="en">US AMZN(?:<!-- -->)?<small class="public-link-language" lang="en">English<\/small>/,path);
   }
  }
  const pilot=await readFile(`cloudflare-dist/client/${locale}/reports/006208-taiwan-semiconductor-concentration/index.html`,'utf8');
  assert.ok(pilot.includes('<meta name="robots" content="noindex,follow">'));
  assert.ok(!pilot.includes('property="og:type"'));
 }
});
