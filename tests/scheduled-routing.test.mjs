import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {OPERATIONS_CRON, scheduledOperation} from '../cloudflare/scheduled-routing.mjs';
import {OFFICIAL_COMPANY_NEWS_CRON} from '../cloudflare/official-company-news.mjs';

test('production config fits the two allocated Cron Trigger slots', () => {
 const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
 assert.deepEqual(config.triggers.crons, [OPERATIONS_CRON, OFFICIAL_COMPANY_NEWS_CRON]);
});

test('one operations trigger preserves previous operating times', () => {
 const runs = [];
 for (const day of [4, 5]) {
  for (const hour of [8, 9, 23]) {
   for (const minute of [5, 20, 35]) {
    const at = new Date(Date.UTC(2026, 11, day, hour, minute));
    const operation = scheduledOperation(OPERATIONS_CRON, at);
    if (operation) runs.push([day, hour, minute, operation]);
   }
  }
 }
 assert.deepEqual(runs, [
  [4, 8, 5, 'valuation'], [4, 9, 5, 'valuation'], [4, 9, 35, 'daily-collection'], [4, 23, 20, 'action-learning'],
  [5, 8, 5, 'valuation'], [5, 9, 5, 'valuation'], [5, 9, 35, 'daily-collection'],
 ]);
});

test('old trigger names keep in-flight events working during rollout', () => {
 const at = new Date('2026-12-04T23:20:00Z');
 assert.equal(scheduledOperation('20 23 * * 1-5', at), 'action-learning');
 assert.equal(scheduledOperation('35 9 * * *', at), 'daily-collection');
 assert.equal(scheduledOperation('5 8,9 * * *', at), 'valuation');
 assert.equal(scheduledOperation(OFFICIAL_COMPANY_NEWS_CRON, at), null);
});
