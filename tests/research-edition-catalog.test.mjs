import assert from 'node:assert/strict';
import {test} from 'node:test';
import {researchEditionCatalog, researchEditionLocales} from '../app/research-edition-catalog.mjs';

const pilotDay = '2026-12-05';
const pilotReports = researchEditionCatalog.filter(report => report.status === 'pilot' && report.publishedOn === pilotDay);

test('the public pilot covers six research questions and preserves market-qualified listing identities', () => {
 assert.equal(new Set(researchEditionCatalog.map(report => report.id)).size, researchEditionCatalog.length);
 assert.deepEqual(
  Object.fromEntries(['stock','etf','market'].map(focus => [focus,pilotReports.filter(report => report.focus === focus).length])),
  {stock:2,etf:2,market:2},
 );
 assert.deepEqual(new Set(pilotReports.map(report => report.topic)), new Set(['ai','semiconductors','biotech','crypto']));
 assert.ok(pilotReports.every(report => report.format === 'deep'));
 assert.deepEqual(pilotReports.find(report => report.id.startsWith('006208-')).primary,{market:'TW',symbol:'006208'});
 assert.deepEqual(pilotReports.find(report => report.id.startsWith('samsung-')).primary,{market:'KR',symbol:'005930'});
 assert.ok(pilotReports.filter(report => report.focus === 'market').every(report => report.primary === null));
});

test('each public pilot chart references dated evidence and all five translations share its numerical series', () => {
 assert.deepEqual(researchEditionLocales,['zh-hant','en','ja','ko','es']);
 for (const report of pilotReports) {
  assert.ok(report.asOf <= report.publishedOn, report.id);
  assert.deepEqual(Object.keys(report.translations).sort(),[...researchEditionLocales].sort(),report.id);
  const evidenceIds = new Set(report.sources.map(source => source.id));
  assert.equal(evidenceIds.size,report.sources.length,report.id);
  for (const source of report.sources) {
   assert.equal(new URL(source.url).protocol,'https:',source.id);
   assert.ok(source.asOf <= report.asOf,source.id);
   if (source.publishedOn) assert.ok(source.asOf <= source.publishedOn && source.publishedOn <= report.publishedOn,source.id);
  }
  assert.equal(report.chart.min,0,report.id);
  assert.ok(report.chart.points.length >= 2,report.id);
  for (const point of report.chart.points) {
   assert.ok(evidenceIds.has(point.sourceId) && Number.isFinite(point.value),point.label);
  }
  for (const locale of researchEditionLocales) {
   const translation = report.translations[locale];
   for (const field of ['title','summary','chartTitle','chartCaption','unitLabel','nextCheck']) {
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
 const holdings = pilotReports.find(report => report.id.startsWith('006208-')).chart.points;
 const expenses = pilotReports.find(report => report.id.startsWith('xbi-ibb-')).chart.points;
 assert.equal(Math.round(holdings.reduce((total,point) => total+point.value,0)*100),6546);
 assert.equal(Math.round((expenses[1].value-expenses[0].value)*100),9);
});
