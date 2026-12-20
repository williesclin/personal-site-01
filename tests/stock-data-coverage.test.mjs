import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stockDataCoverage} from '../app/stock-data-coverage.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const raw=JSON.parse(read('data/quarterly.json'));
test('issuer counts partition the snapshot and reject a duplicate or missing issuer',()=>{
 const r=stockDataCoverage(raw);
 assert.equal(r.n,50);
 assert.equal(r.comparable+r.alternate+r.unresolved,50);
 assert.ok(r.comparable<=Math.min(...Object.values(r.counts)));
 assert.equal(stockDataCoverage({...raw,companies:raw.companies.slice(0,49)}),null);
 assert.equal(stockDataCoverage({...raw,companies:raw.companies.map(()=>raw.companies[0])}),null);
});
test('a missing quarter fails the eight-quarter test, supplemental values never count as standard',()=>{
 const s=structuredClone(raw);
 const target=s.companies.find(c=>c.quarters.slice(0,8).every(q=>q.revenue&&q.capitalExpenditure&&q.operatingCashFlow&&q.operatingIncome));
 const first=stockDataCoverage(s);
 for(const q of target.quarters){q.productiveAssetPurchases=q.capitalExpenditure;q.capitalExpenditure=null}
 const second=stockDataCoverage(s);
 assert.equal(second.comparable,first.comparable-1);assert.equal(second.alternate,first.alternate+1);
 assert.equal(second.counts.capitalExpenditure,first.counts.capitalExpenditure-1);
 target.quarters.splice(2,1);
 assert.equal(stockDataCoverage(s).counts.revenue,first.counts.revenue-1);
});
test('status is restricted to the existing admin check and contains no price or audit RPC',()=>{
 const worker=read('cloudflare/worker.ts');
 const route=worker.slice(worker.indexOf("if(path==='research-warehouse-status'"),worker.indexOf("if(path==='research-warehouse-sync'"));
 assert.match(route,/profile.role!=='admin'.*403/);
 assert.match(route,/financialCoverage:stockDataCoverage\(quarterly\)/);
 assert.doesNotMatch(route,/rpc\/|stock_quote_checks/);
 const view=read('app/research-warehouse-status.tsx');
 assert.match(view,/<progress aria-label/);assert.match(view,/<details/);
 assert.doesNotMatch(view,/dangerouslySetInnerHTML/);
});
test('calendar audit covers the current core issuers, with raw prices only',()=>{
 const sql=read('supabase/migrations/20261220022400_stock_close_audit.sql');
 for(const c of raw.companies)assert.ok(sql.includes("'"+c.symbol+"'"));
 assert.ok(sql.includes("'2025-01-09'")&&sql.includes('limit 20'));
 assert.ok(sql.includes('enable row level security')&&!sql.includes('adjusted_close'));
});
test('a disconnected warehouse preserves the admin-only chart and never claims zero rows',()=>{
 const worker=read('cloudflare/worker.ts');
 const route=worker.slice(worker.indexOf("if(path==='research-warehouse-status'"),worker.indexOf("if(path==='research-warehouse-sync'"));
 assert.ok(route.indexOf("profile.role!=='admin'")<route.indexOf('stockDataCoverage('));
 assert.ok(route.includes("return offline('unconfigured')")&&route.includes("catch{return offline('unavailable')}"));
 const view=read('app/research-warehouse-status.tsx');
 assert.ok(view.includes("data.warehouseRead!=='available'")&&view.includes("data.warehouseRead==='available'&&<details"));
});
