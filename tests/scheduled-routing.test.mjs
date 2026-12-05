import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {COLLECTION_AND_LEARNING_CRON,OPERATIONS_CRON, scheduledOperation} from '../cloudflare/scheduled-routing.mjs';
import {isPortfolioValuationBatchSchedule} from '../cloudflare/portfolio-valuation-collection.mjs';
import {collectionDatabase,hasCollectorAccess} from '../cloudflare/collection-database.mjs';
import {OFFICIAL_COMPANY_NEWS_CRON} from '../cloudflare/official-company-news.mjs';

test('application deployment leaves existing Cloudflare cron schedules in place', () => {
 const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
 assert.equal(config.triggers?.crons, undefined);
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

test('the combined trigger preserves quota, deadline, window and hourly news slots across DST', () => {
 const cron=COLLECTION_AND_LEARNING_CRON;
 const minutes=cron.split(' ')[0].split(',').map(Number);
 for (const [date,start,end,learning] of [
  ['2026-12-04','08:00','09:05',true],['2026-07-11','07:00','08:05',false],
 ]) {
  const news=[],valuations=[],learningSlots=[];
  for(let hour=0;hour<24;hour++){
   for(const minute of minutes) {
    const time=[hour,minute].map(value=>String(value).padStart(2,'0')).join(':');
    const at=new Date(`${date}T${time}:00Z`);
    const operation=scheduledOperation(cron,at);
    if(operation==='official-news')news.push(minute);
    if(operation==='valuation-batch'&&isPortfolioValuationBatchSchedule(at))valuations.push(time);
    if(operation==='action-learning')learningSlots.push(time);
   }
  }
  assert.equal(news.length,72);
  assert.deepEqual([...new Set(news)],[7,22,37]);
  assert.equal(valuations.length,17);
  assert.equal(valuations[0],end);
  assert.ok(valuations.every(time=>time>start));
  assert.ok(valuations.at(-1).endsWith(':25'));
  assert.deepEqual(learningSlots,learning?['23:20']:[]);
  assert.equal(scheduledOperation('35 9 * * *',new Date(`${date}T09:35:00Z`)),'daily-collection');
 }
});

test('each collector capability routes only its operations and cannot fall back after authorization fails',async()=>{
 const token=randomBytes(32).toString('hex');
 const env={SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_ANON_KEY:['sb','publishable',randomUUID()].join('_'),
  QPL_OFFICIAL_NEWS_COLLECTOR_TOKEN:token,PORTFOLIO_COLLECTION_DB_KEY:['sb','secret',randomUUID()].join('_')};
 const requests=[];
 const call=collectionDatabase(env,'official-news',async(url,options)=>{
  requests.push({url,options});
  return new Response(null,{status:403});
 });
 await assert.rejects(call('portfolio_valuation_scope',{}),/database-rpc-unavailable/);
 assert.equal(requests.length,0);
 await assert.rejects(call('read_official_news_daily_checks',{p_day:'2026-12-05'}),/collector-authorization-failed/);
 assert.equal(requests.length,1);
 const [{url,options}]=requests;
 assert.match(url,/\/qpl_collection_rpc$/);
 assert.ok(options.headers['X-QPL-Collection-Token']===token);
 assert.equal(options.headers.apikey,env.SUPABASE_ANON_KEY);
 assert.equal(options.redirect,'manual');
 assert.deepEqual(JSON.parse(options.body),{p_operation:'read_official_news_daily_checks',p_arguments:{p_day:'2026-12-05'}});
 assert.equal(hasCollectorAccess({...env,QPL_OFFICIAL_NEWS_COLLECTOR_TOKEN:'invalid'},'official-news'),false);
 assert.equal(hasCollectorAccess({...env,PORTFOLIO_COLLECTION_DB_KEY:undefined},'shared-valuation'),false);
 assert.equal(hasCollectorAccess(env,'shared-valuation'),true);
});

test('collector transport rejects redirects and can repeat only one identical news request',async()=>{
 const env={SUPABASE_URL:'https://synthetic.supabase.co',SUPABASE_ANON_KEY:randomUUID(),
  QPL_OFFICIAL_NEWS_COLLECTOR_TOKEN:randomBytes(32).toString('hex')};
 const attempts=[];
 const write='collect_twse_etf_announcements';
 const read='read_official_news_daily_checks';
 const args={p_scheduled_at:'2026-12-05T06:22:00.000Z',p_reports:[]};
 const call=collectionDatabase(env,'official-news',async(url,options)=>{
  attempts.push({url,body:options.body});
  assert.equal(options.redirect,'manual');
  if(attempts.length===2)return Response.json({accepted:true});
  throw new TypeError('Network connection lost');
 });
 assert.deepEqual(await call(write,args),{accepted:true});
 assert.deepEqual(attempts[0],attempts[1]);
 await assert.rejects(call(read,{p_day:'2026-12-05'}),{
  message:'database-transport',operation:read,kind:'network',
 });
 assert.equal(attempts.length,3);
 let redirects=0;
 const noRedirect=collectionDatabase(env,'official-news',async()=>{
  redirects++;
  return new Response(null,{status:307,headers:{Location:'https://other.example/'}});
 });
 await assert.rejects(noRedirect(write,args),{message:'database-redirect',operation:write,status:307});
 assert.equal(redirects,1);
});
