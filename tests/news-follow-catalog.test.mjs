import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {publicInstruments} from '../app/instrument-catalog.mjs';
import {NEWS_FOLLOW_SYMBOLS,normalizeNewsFollowSymbol} from '../app/public-news-follows.mjs';

test('every configured stock and ETF has a stable canonical follow key', () => {
 assert.equal(publicInstruments.length,73);
 assert.equal(NEWS_FOLLOW_SYMBOLS.length,72);
 for(const {symbol} of publicInstruments) {
  assert.equal(normalizeNewsFollowSymbol(symbol),symbol === '2330' ? 'TSM' : symbol);
 }
 assert.equal(normalizeNewsFollowSymbol('  adbe '),'ADBE');
 assert.equal(normalizeNewsFollowSymbol('006208'),'006208');
 assert.equal(normalizeNewsFollowSymbol('2330'),normalizeNewsFollowSymbol('tsm'));
 for(const value of ['AAPL','SPY','unknown','006208.TW','',null,2330]) {
  assert.equal(normalizeNewsFollowSymbol(value),null);
 }
});

test('database follow catalog matches the public allowlist and enforces the finite key bound', () => {
 const migration = new URL('../supabase/migrations/20261202004700_expand_member_official_news_follows.sql',import.meta.url);
 const sql = readFileSync(migration,'utf8');
 const catalog = sql.match(/select array\[([\s\S]+?)\]::text\[\]/)?.[1];
 assert.ok(catalog);
 const databaseKeys = [...catalog.matchAll(/'([A-Z0-9.-]+)'/g)].map(([,symbol])=>symbol);
 assert.deepEqual(databaseKeys,NEWS_FOLLOW_SYMBOLS);
 assert.match(sql,/check \(symbol = any \(private\.official_news_follow_symbols\(\)\)\)/);
 assert.match(sql,/case when p_symbol = '2330' then 'TSM' else p_symbol end/);
});
