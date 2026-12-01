import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {collectOfficialCompanyNews,companyNewsQuery,OFFICIAL_COMPANY_NEWS_CRON,parseSecCompanyNews,parseSecFundNews,parseTwseCompanyNews,readOfficialCompanyNews} from '../cloudflare/official-company-news.mjs';

const now = new Date('2026-12-01T10:00:00Z');
const issuer = {cik:'0001046179',name:'TSMC',symbols:['2330','TSM']};
const filing = {
 cik:1046179,
 filings:{recent:{accessionNumber:['0001046179-26-000023','0001046179-26-000022','0001046179-26-000019'],
  form:['6-K/A','F-3','6-K'],filingDate:['2026-12-01','2026-11-30','2026-10-10'],
  acceptanceDateTime:['2026-12-01T08:03:00.000Z','2026-11-30T21:24:02.000Z','2026-10-10T12:00:00.000Z'],
  reportDate:['2026-11-30','','2026-10-10']}},
};
const announcement = {
 '公司代號':'2330','發言日期':'1151201','發言時間':'90307','事實發生日':'1151203',
 '主旨 ':' 台積電公告\r\n重大訊息 ', '說明':'資料來源說明全文',
};
const env = {SUPABASE_URL:'https://test-db.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_test',PORTFOLIO_COLLECTION_DB_KEY:'sb_secret_test'};

test('EDGAR normalizes recent approved forms, preserves source dates and links Taiwan and U.S. aliases',()=>{
 const records = parseSecCompanyNews(filing,issuer,now);
 assert.deepEqual(records,[{
  id:'sec-0001046179-26-000023',symbols:['2330','TSM'],kind:'filing',
  titles:{en:'TSMC filed SEC Form 6-K/A',zh:'TSMC 提交 SEC 6-K/A 申報'},
  publishedOn:'2026-12-01',publishedAt:'2026-12-01T08:03:00.000Z',eventOn:'2026-11-30',
  url:'https://www.sec.gov/Archives/edgar/data/1046179/000104617926000023/0001046179-26-000023-index.html',source:'SEC EDGAR',
 }]);
 assert.throws(()=>parseSecCompanyNews({...filing,cik:123},issuer,now),/sec-cik-mismatch/);
 assert.throws(()=>parseSecCompanyNews({cik:1046179,filings:{recent:{accessionNumber:[]}}},issuer,now),/sec-payload/);
 const monthly = structuredClone(filing);
 monthly.filings.recent.form[0]='6-K';
 monthly.filings.recent.primaryDocument=['tsm-revenue20261201.htm'];
 assert.equal(parseSecCompanyNews(monthly,issuer,now)[0].kind,'monthly-revenue');
});

const emptyFund = cik => `<feed xmlns="http://www.w3.org/2005/Atom"><company-info><cik>${cik}</cik></company-info></feed>`;
test('EDGAR fund series reports preserve the trust identity and only safe original filing links',()=>{
 const fund={symbol:'IVV',cik:'0001100663',series:'S000004310'};
 const record=`<entry><filing-type>NPORT-P</filing-type><filing-date>2026-11-27</filing-date><accession-number>0002071691-26-029094</accession-number><updated>2026-11-27T13:43:13-05:00</updated><filing-href>https://www.sec.gov/Archives/edgar/data/1100663/000207169126029094/0002071691-26-029094-index.htm</filing-href></entry>`;
 const feed=emptyFund(fund.cik).replace('</feed>',`${record}${record}</feed>`);
 const rows=parseSecFundNews(feed,fund,now);
 assert.equal(rows.length,1);
 assert.deepEqual(rows[0].symbols,['IVV']);
 assert.equal(rows[0].kind,'fund-filing');
 assert.equal(rows[0].publishedAt,'2026-11-27T18:43:13.000Z');
 assert.throws(()=>parseSecFundNews(feed,{...fund,cik:'0000000240'},now),/fund-feed-identity/);
 assert.throws(()=>parseSecFundNews(feed.replace('www.sec.gov','example.com'),fund,now),/fund-filing/);
});

test('TWSE keeps one public event for duplicate rows and distinguishes publication time from event day',async()=>{
 const latest = await parseTwseCompanyNews([announcement,{...announcement,'說明':'changed description'},{...announcement,'公司代號':'9999'}],now);
 assert.equal(latest.length,1);
 assert.deepEqual(latest[0].symbols,['2330','TSM']);
 assert.equal(latest[0].publishedOn,'2026-12-01');
 assert.equal(latest[0].publishedAt,'2026-12-01T01:03:07.000Z');
 assert.equal(latest[0].eventOn,'2026-12-03');
 assert.equal(latest[0].titles.zh,'台積電公告 重大訊息');
 assert.equal(latest[0].url,'https://mops.twse.com.tw/');
 assert.match(latest[0].id,/^twse-[a-f0-9]{64}$/);
 assert.doesNotMatch(JSON.stringify(latest),/資料來源說明全文|changed description/);
 assert.deepEqual(await parseTwseCompanyNews([],now),[]);
 await assert.rejects(parseTwseCompanyNews([{...announcement,'發言時間':'240000'}],now),/twse-announcement/);
});

test('scheduled collector persists source failures and successful zero-event checks in one DB RPC',async()=>{
 let written;
 const fetcher = async (url,options)=>{
  if(url.includes('collect_official_company_news')){
   assert.equal(options.headers.apikey,env.PORTFOLIO_COLLECTION_DB_KEY);
   assert.equal(options.headers.Authorization,undefined);
   written=JSON.parse(options.body);
   return Response.json({status:'partial',sourcesWritten:12,sourcesSucceeded:11,eventsWritten:2});
  }
  assert.match(options.headers['User-Agent'],/@quantpathlabs\.com/);
  if(url.includes('openapi.twse'))return Response.json([announcement]);
  if(url.includes('browse-edgar')){
   const funds={S000004310:'0001100663',S000002848:'0000036405',S000101292:'0001067839',S000050385:'0001364608'};
   return new Response(emptyFund(funds[new URL(url).searchParams.get('CIK')]));
  }
  const cik=Number(url.match(/CIK(\d{10})/)[1]);
  return cik===1046179? Response.json(filing)
   : cik===1045810? new Response('',{status:503})
   : Response.json({cik,filings:{recent:Object.fromEntries(Object.keys(filing.filings.recent).map(key=>[key,[]]))}});
 };
 assert.equal((await collectOfficialCompanyNews(env,fetcher,now,now)).status,'partial');
 assert.equal(written.p_scheduled_at,now.toISOString());
 assert.deepEqual(written.p_reports.find(row=>row.source==='sec-0001045810'),{source:'sec-0001045810',status:'unavailable',events:[]});
 assert.deepEqual(written.p_reports.find(row=>row.source==='sec-0000789019'),{source:'sec-0000789019',status:'ok',events:[]});
 assert.equal(written.p_reports.find(row=>row.source==='twse').events.length,1);
 assert.deepEqual(await collectOfficialCompanyNews({},()=>assert.fail('Network should stay idle')),{status:'awaiting-configuration'});
 assert.ok(JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url))).triggers.crons.includes(OFFICIAL_COMPANY_NEWS_CRON));
});

test('public endpoint only queries web-safe symbols and uses a public DB key',async()=>{
 const query = companyNewsQuery(new URLSearchParams('symbol=tsm&limit=2'));
 assert.deepEqual(query,{symbol:'TSM',limit:2});
 assert.equal(companyNewsQuery(new URLSearchParams('symbol=%28a%29&limit=1')),null);
 assert.equal(companyNewsQuery(new URLSearchParams('limit=31')),null);
 const feed = {events:[],status:'ready',checkedAt:now.toISOString()};
 assert.deepEqual(await readOfficialCompanyNews(env,query,async (url,options)=>{
  assert.match(url,/\/rpc\/read_official_company_news$/);
  assert.equal(options.headers.apikey,env.SUPABASE_ANON_KEY);
  assert.deepEqual(JSON.parse(options.body),{p_symbol:'TSM',p_limit:2});
  return Response.json(feed);
 }),feed);
 assert.deepEqual(await readOfficialCompanyNews(env,{symbol:'0050',limit:5},()=>assert.fail('No fixture or network call for untracked symbols')),
  {events:[],status:'unavailable',checkedAt:null,reason:'not-covered'});
 assert.equal((await readOfficialCompanyNews(env,query,()=>new Response('',{status:500}))).status,'unavailable');
});
