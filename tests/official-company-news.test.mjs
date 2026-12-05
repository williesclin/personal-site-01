import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {collectOfficialCompanyNews,companyNewsQuery,OFFICIAL_COMPANY_NEWS_CRON,OFFICIAL_COMPANY_NEWS_SYMBOLS,OFFICIAL_NEWS_SOURCES,PENDING_OFFICIAL_NEWS_SYMBOLS,parseSecCompanyNews,parseSecFundNews,parseTwseCompanyNews,parseTwseFundCalendar,readOfficialCompanyNews,readOfficialCompanyNewsAdminMetrics} from '../cloudflare/official-company-news.mjs';
import {loadTwseFundAnnouncements} from '../cloudflare/taiwan-fund-announcements.mjs';
import {publicInstruments} from '../app/instrument-catalog.mjs';
import {enrichOfficialNewsEvent,localizeOfficialNewsEvent} from '../app/official-news-language.mjs';

const now = new Date('2026-12-01T10:00:00Z');
const issuer = {cik:'0001046179',name:'TSMC',symbols:['2330','TSM']};
const filing = {
 cik:1046179,
 filings:{recent:{accessionNumber:['0001046179-26-000023','0001046179-26-000022','0001046179-26-000019'],
  form:['6-K/A','F-3','6-K'],filingDate:['2026-12-01','2026-11-30','2026-08-10'],
  acceptanceDateTime:['2026-12-01T08:03:00.000Z','2026-11-30T21:24:02.000Z','2026-08-10T12:00:00.000Z'],
  reportDate:['2026-11-30','','2026-08-10']}},
};
const announcement = {
 '公司代號':'2330','發言日期':'1151201','發言時間':'90307','事實發生日':'1151203',
 '主旨 ':' 台積電公告\r\n重大訊息 ', '說明':'資料來源說明全文',
};
// The mocked fetch never sends these generated key-shaped fixture values.
const env = {SUPABASE_URL:'https://test-db.supabase.co',SUPABASE_ANON_KEY:['sb','publishable',randomUUID()].join('_'),
 PORTFOLIO_COLLECTION_DB_KEY:['sb','secret',randomUUID()].join('_')};
const scheduledFund = {Date:'1151207',Code:'0050',Name:'元大台灣50',Exdividend:'息',CashDividend:'0.60'};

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
 const results=structuredClone(filing);
 results.filings.recent.form[0]='8-K';
 results.filings.recent.items=['2.02,9.01'];
 assert.match(parseSecCompanyNews(results,issuer,now)[0].titles.en,/results of operations/);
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

test('a Chinese announcement without a reviewed English title shows the original and review status',async()=>{
 const [event]=await parseTwseCompanyNews([announcement],now);
 const zh=localizeOfficialNewsEvent(event,'zh-hant');
 const en=localizeOfficialNewsEvent(event,'en');
 assert.deepEqual(zh,{
  title:event.titles.zh,summary:null,originalLanguage:'zh-Hant',originalUrl:event.url,
  status:'original',displayedTitleLanguage:'zh-Hant',
 });
 assert.deepEqual(en,{...zh,status:'pending'});
 for (const title of ['0050 issuer disclosure','0050 issuer disclosure · 元大基金公告']) {
  const etf={...event,source:'TWSE ETF announcement',titles:{en:title,zh:'元大基金公告'}};
  assert.equal(localizeOfficialNewsEvent(etf,'en').title,'元大基金公告');
  assert.equal(localizeOfficialNewsEvent(etf,'en').status,'pending');
 }
});

test('generic filing labels keep both reading languages without claiming article review',()=>{
 const [event]=parseSecCompanyNews(filing,issuer,now);
 const en=localizeOfficialNewsEvent(event,'en');
 const zh=localizeOfficialNewsEvent(event,'zh-hant');
 assert.equal(en.title,event.titles.en);
 assert.equal(zh.title,event.titles.zh);
 assert.equal(zh.originalLanguage,'en');
 assert.equal(zh.originalUrl,event.url);
 assert.deepEqual(enrichOfficialNewsEvent(event).titleStatus,{en:null,zh:null});
 const unknown=localizeOfficialNewsEvent({...event,source:'Legacy archive'},'en');
 assert.equal(unknown.title,event.titles.en);
 assert.equal(unknown.originalLanguage,null);
 assert.equal(unknown.status,null);
});

test('reviewed bilingual summaries stay attached to the same source event in the public archive',async()=>{
 const cases = [
  ['sec-0001046179-26-000796','SEC EDGAR',['2330','TSM'],'2026-11-10','14.7%','59.7%','www.sec.gov','en'],
  ['sec-0001045810-26-000088','SEC EDGAR',['NVDA'],'2026-11-17','US$115.8','1,158 億','www.sec.gov','en'],
  ['sec-0001327811-26-000057','SEC EDGAR',['WDAY'],'2026-11-24','US$2.705','27.05 億','www.sec.gov','en'],
  ['twse-etf-notice-0050-20261014-expired-distributions','TWSE ETF announcement',['0050'],'2026-10-14','2021','請求權','www.twse.com.tw','zh-Hant'],
  ['twse-etf-disclosure-0050-20261014-1','TWSE ETF announcement',['0050'],'2026-10-14','2021','請求權','www.twse.com.tw','zh-Hant'],
  ['twse-etf-disclosure-006208-20261113-1','TWSE ETF announcement',['006208'],'2026-11-13','November 23','12 月 10 日','www.twse.com.tw','zh-Hant'],
  ['twse-etf-disclosure-006208-20261022-1','TWSE ETF announcement',['006208'],'2026-10-22','December 18','書面','www.twse.com.tw','zh-Hant'],
  ['fubon-etf-notice-006208-20261126-split-voting','Fubon Financial',['006208'],'2026-11-26','December 15','11 月 27 日','www.fubon.com','zh-Hant'],
 ];
 const archived=cases.map(([id,source,symbols,publishedOn])=>({
  id,source,symbols,publishedOn,publishedAt:null,eventOn:null,kind:'filing',
  titles:{en:'Archived filing title',zh:'原入庫標題'},url:'https://www.sec.gov/',
 }));
 const result=await readOfficialCompanyNews(env,{symbol:null,limit:10},
  async()=>Response.json({events:archived,status:'ready'}));
 assert.equal(result.events.length,archived.length);
 for (const [index,event] of archived.entries()) {
  const enriched=result.events[index];
  const en=localizeOfficialNewsEvent(enriched,'en');
  const zh=localizeOfficialNewsEvent(enriched,'zh-hant');
  const [,,,,englishFact,chineseFact,host,language]=cases[index];
  const {titles:archivedTitles,...identity}=event;
  for (const [key,value] of Object.entries(identity)) assert.deepEqual(enriched[key],value,`${event.id} ${key}`);
  assert.notEqual(en.title,archivedTitles.en);
  assert.equal(enriched.originalLanguage,language);
  assert.deepEqual(enriched.titleStatus,{en:'verified',zh:'verified'});
  assert.ok(en.summary.includes(englishFact),event.id);
  assert.ok(zh.summary.includes(chineseFact),event.id);
  assert.match(zh.title,/\p{Script=Han}/u);
  assert.doesNotMatch(en.title,/\p{Script=Han}/u);
  assert.equal(new URL(enriched.officialOriginUrl).hostname,host);
  assert.equal(en.originalUrl,zh.originalUrl);
  assert.equal(en.originalUrl,enriched.officialOriginUrl);
 }
 assert.equal(enrichOfficialNewsEvent({...archived[0],publishedOn:'2026-11-11'}).summaries,undefined);
});

test('both delayed scheduled shards use the exact UTC slot and cover the registry within the Worker subrequest limit',async()=>{
 const funds={S000004310:'0001100663',S000002848:'0000036405',S000101292:'0001067839',S000050385:'0001364608',
  S000004317:'0001100663',S000038931:'0001100663',S000068768:'0001100663',S000069448:'0001378872',
  S000034411:'0001137360',S000004249:'0000930667',S000004268:'0000930667',S000002564:'0000794105'};
 async function run(shard, minute) {
  const scheduledAt=new Date(`2026-12-01T10:${minute}:27.591Z`);
  const slotTime=`2026-12-01T10:${minute}:00.000Z`;
  let written,requestCount=0;
  let tsmAttempts=0;
  const fetcher = async (url,options)=>{
   requestCount++;
   if(url.includes('collect_official_company_news_shard')){
    assert.equal(options.headers.apikey,env.PORTFOLIO_COLLECTION_DB_KEY);
    assert.equal(options.headers.Authorization,undefined);
    written=JSON.parse(options.body);
    const sourcesSucceeded=written.p_reports.filter(source=>source.status==='ok').length;
    return Response.json({status:sourcesSucceeded===written.p_reports.length?'ready':'partial',sourcesWritten:written.p_reports.length,
     sourcesSucceeded,scheduledAt:written.p_scheduled_at,shard:written.p_shard,dailyChecks:{listingsAttempted:38}});
   }
   if(url.includes('read_official_news_collection_receipt')){
    assert.deepEqual(JSON.parse(options.body),{p_scheduled_at:slotTime,p_shard:shard});
    return Response.json({scheduledAt:slotTime,shard,sourcesExpected:written.p_reports.length,
     sourcesStored:written.p_reports.length,sourcesSucceeded:written.p_reports.filter(row=>row.status==='ok').length});
   }
   if(url.includes('read_official_news_daily_checks')){
    assert.deepEqual(JSON.parse(options.body),{p_day:'2026-12-01'});
    return Response.json({day:'2026-12-01',listingsTotal:73,listingsAttempted:38,checks:publicInstruments.map(({symbol,market})=>({symbol,market:market==='TW-listed'?'TW':'US'}))});
   }
   assert.match(options.headers['User-Agent'],/@quantpathlabs\.com/);
   if(url.includes('TWT48U_ALL'))return Response.json([scheduledFund]);
   if(url.includes('openapi.twse'))return Response.json([announcement]);
   if(url.includes('browse-edgar'))return new Response(emptyFund(funds[new URL(url).searchParams.get('CIK')]));
   const cik=Number(url.match(/CIK(\d{10})/)[1]);
   return cik===1046179? (++tsmAttempts===1?new Response('',{status:429}):Response.json(filing))
    : cik===1045810? new Response('',{status:503})
    : Response.json({cik,filings:{recent:Object.fromEntries(Object.keys(filing.filings.recent).map(key=>[key,[]]))}});
  };
  const receipt=await collectOfficialCompanyNews(env,fetcher,scheduledAt,now);
  assert.ok(requestCount<=50);
  assert.equal(requestCount,receipt.sourcesWritten+4);
  assert.equal(receipt.slotReadBack,true);
  assert.equal(receipt.dailyChecks.readBack,true);
  assert.equal(written.p_scheduled_at,slotTime);
  assert.equal(receipt.scheduledAt,slotTime);
  assert.equal(scheduledAt.getUTCSeconds(),27);
  assert.equal(written.p_shard,shard);
  assert.deepEqual(written.p_reports.map(row=>row.source),OFFICIAL_NEWS_SOURCES.filter(source=>source.shard===shard).map(source=>source.id));
  return written.p_reports;
 }
 const reports=(await Promise.all([run(0,'07'),run(1,'37')])).flat();
 assert.deepEqual(reports.find(row=>row.source==='sec-0001045810'),{source:'sec-0001045810',status:'unavailable',events:[]});
 assert.deepEqual(reports.find(row=>row.source==='sec-0000789019'),{source:'sec-0000789019',status:'ok',events:[]});
 assert.equal(reports.find(row=>row.source==='twse').events.length,1);
 assert.equal(reports.find(row=>row.source==='twse-etf-calendar').events[0].id,'twse-etf-exdiv-0050-2026-12-07');
 assert.equal(reports.find(row=>row.source==='sec-0001046179').status,'ok');
 assert.equal(reports.filter(row=>row.status==='unavailable').length,1);
 assert.deepEqual(await collectOfficialCompanyNews({},()=>assert.fail('Network should stay idle')),{status:'awaiting-configuration'});
 await assert.rejects(collectOfficialCompanyNews(env,()=>assert.fail('Unscheduled runs should stay idle'),
  new Date('2026-12-01T10:23:27.591Z'),now),/invalid-collection-slot/);
 assert.equal(OFFICIAL_COMPANY_NEWS_CRON,'7,22,37 * * * *');
});

test('TWSE ETF calendar captures scheduled events as observations and rejects stale or conflicting responses',()=>{
 const [row]=parseTwseFundCalendar([scheduledFund,scheduledFund,{...scheduledFund,Code:'2330'}],now);
 assert.equal(row.publishedAt,now.toISOString());
 assert.equal(row.eventOn,'2026-12-07');
 assert.equal(row.kind,'fund-calendar');
 assert.match(row.titles.zh,/0\.6 元/);
 assert.deepEqual(parseTwseFundCalendar([{...scheduledFund,Code:'9999'}],now),[]);
 assert.throws(()=>parseTwseFundCalendar([],now),/twse-fund-calendar-payload/);
 assert.throws(()=>parseTwseFundCalendar([{...scheduledFund,Date:'1151131'}],now),/twse-fund-calendar-schema/);
 assert.throws(()=>parseTwseFundCalendar([{...scheduledFund,Date:'1151101'}],now),/twse-fund-calendar-stale/);
 assert.throws(()=>parseTwseFundCalendar([scheduledFund,{...scheduledFund,CashDividend:'1.00'}],now),/twse-fund-calendar-conflict/);
});

test('public search combines validated filters, exact symbols and a public DB key',async()=>{
 const query = companyNewsQuery(new URLSearchParams('symbol=tsm&market=tw&theme=chips&from=2026-11-01&to=2026-12-01&q=%E6%9C%88%E7%87%9F%E6%94%B6&limit=2&offset=2'));
 assert.deepEqual(query,{symbol:'TSM',limit:2,market:'TW',theme:'chips',from:'2026-11-01',to:'2026-12-01',q:'月營收',offset:2});
 assert.equal(companyNewsQuery(new URLSearchParams('symbol=%28a%29&limit=1')),null);
 assert.equal(companyNewsQuery(new URLSearchParams('limit=31')),null);
 assert.equal(companyNewsQuery(new URLSearchParams('market=EU')),null);
 assert.equal(companyNewsQuery(new URLSearchParams('from=2026-02-29')),null);
 assert.equal(companyNewsQuery(new URLSearchParams('from=2026-12-01&to=2026-11-01')),null);
 assert.equal(companyNewsQuery(new URLSearchParams('offset=10001')),null);
 const feed = {events:[],status:'ready',checkedAt:now.toISOString()};
 assert.deepEqual(await readOfficialCompanyNews(env,query,async (url,options)=>{
  assert.match(url,/\/rpc\/search_official_company_news$/);
  assert.equal(options.headers.apikey,env.SUPABASE_ANON_KEY);
  assert.deepEqual(JSON.parse(options.body),{p_symbol:'TSM',p_limit:2,p_market:'TW',p_theme:'chips',p_from:'2026-11-01',p_to:'2026-12-01',p_query:'月營收',p_offset:2});
  return Response.json(feed);
 }),feed);
 assert.deepEqual(await readOfficialCompanyNews(env,{symbol:'0050',limit:5},async (url,options)=>{
  assert.equal(JSON.parse(options.body).p_symbol,'0050');
  return Response.json(feed);
 }),feed);
 assert.equal((await readOfficialCompanyNews(env,{symbol:'ZZZ',limit:5},()=>assert.fail('No network call for unsupported issuer'))).coverageStatus,'unsupported');
 await readOfficialCompanyNews(env,companyNewsQuery(new URLSearchParams('q=P')),async (url,options)=>{
  assert.deepEqual(JSON.parse(options.body),{p_symbol:'P',p_limit:10,p_market:null,p_theme:null,p_from:null,p_to:null,p_query:null,p_offset:0});
  return Response.json(feed);
 });
 for (const [q,expectedSymbol,expectedQuery] of [['輝達','NVDA',null],['００６２０８．ＴＷ','006208',null],['台積電',null,'台積電']]) {
  await readOfficialCompanyNews(env,companyNewsQuery(new URLSearchParams({q})),async (url,options)=>{
   const {p_symbol,p_query}=JSON.parse(options.body);
   assert.equal(p_symbol,expectedSymbol,q);
   assert.equal(p_query,expectedQuery,q);
   return Response.json(feed);
  });
 }
 const unavailable=await readOfficialCompanyNews(env,query,()=>new Response('',{status:500}));
 assert.equal(unavailable.status,'unavailable');
 assert.equal(unavailable.coverage,null);
 assert.deepEqual(unavailable.pendingCoverage,PENDING_OFFICIAL_NEWS_SYMBOLS);
});

test('a missing search RPC keeps the archived events, configured symbols and receipt dates visible',async()=>{
 const records = parseSecCompanyNews(filing,issuer,now);
 const lastSuccessfulAt = '2026-12-01T06:47:18Z';
 const legacy = {events:records,status:'partial',checkedAt:now.toISOString(),lastSuccessfulAt,coverage:['2330','TSM']};
 const fetcher = async (url,options)=>{
  if (url.endsWith('/search_official_company_news')) return Response.json({code:'PGRST202'},{status:404});
  assert.match(url,/\/rpc\/read_official_company_news$/);
  const {p_symbol,p_limit} = JSON.parse(options.body);
  assert.equal(p_limit,5);
  return Response.json(p_symbol==='TSM' ? legacy : {...legacy,events:[],checkedAt:null,lastSuccessfulAt:null});
 };
 const current = await readOfficialCompanyNews(env,companyNewsQuery(new URLSearchParams('q=TSM&limit=5')),fetcher);
 assert.equal(current.archiveMode,'legacy');
 assert.equal(current.status,'partial');
 assert.equal(current.checkedAt,legacy.checkedAt);
 assert.equal(current.lastSuccessfulAt,lastSuccessfulAt);
 assert.deepEqual(current.coverage,legacy.coverage);
 assert.deepEqual(current.events,records.map(enrichOfficialNewsEvent));
 assert.ok(current.pendingCoverage.includes('WDAY'));
 assert.equal(current.hasMore,false);
 const pending = await readOfficialCompanyNews(env,{symbol:'WDAY',limit:5},fetcher);
 assert.equal(pending.reason,'not-covered');
 assert.equal(pending.coverageStatus,'pending');
 assert.deepEqual(pending.coverage,legacy.coverage);
});

test('legacy news exposes unsupported filters and pagination without substituting unfiltered results',async()=>{
 const checkedAt = now.toISOString();
 const query = companyNewsQuery(new URLSearchParams('q=財報&theme=chips&from=2026-11-25&offset=2'));
 const result = await readOfficialCompanyNews(env,query,async (url,options)=>{
  if (url.endsWith('/search_official_company_news')) return Response.json({code:'PGRST202'},{status:404});
  assert.match(url,/\/rpc\/read_official_company_news$/);
  assert.deepEqual(JSON.parse(options.body),{p_symbol:null,p_limit:1});
  return Response.json({events:parseSecCompanyNews(filing,issuer,now),status:'ready',checkedAt,coverage:['2330','TSM']});
 });
 assert.equal(result.archiveMode,'legacy');
 assert.equal(result.reason,'archive-filter-unavailable');
 assert.equal(result.status,'unavailable');
 assert.equal(result.checkedAt,null);
 assert.deepEqual(result.coverage,['2330','TSM']);
 assert.deepEqual(result.events,[]);
});

test('successful empty searches and archive outages stay distinct without probing the legacy RPC',async()=>{
 const query = companyNewsQuery(new URLSearchParams('symbol=TSM'));
 const empty = {events:[],status:'ready',coverage:['TSM'],checkedAt:now.toISOString()};
 for(const [response,expected] of [[Response.json(empty),'ready'],[Response.json({code:'other'},{status:404}),'unavailable']]) {
  const result = await readOfficialCompanyNews(env,query,async url=>{
   assert.match(url,/\/rpc\/search_official_company_news$/);
   return response;
  });
  assert.equal(result.status,expected);
  assert.equal(result.archiveMode,undefined);
 }
});

test('admin counters use the restricted metrics RPC and do not infer totals on failure',async()=>{
 const receipt={totalEvents:27,totalReceipts:12,latestSlot:now.toISOString(),latestCheckedAt:now.toISOString(),sourcesConfigured:67};
 assert.deepEqual(await readOfficialCompanyNewsAdminMetrics(env,async(url,options)=>{
  assert.match(url,/\/rpc\/official_company_news_admin_metrics$/);
  assert.equal(options.headers.apikey,env.PORTFOLIO_COLLECTION_DB_KEY);
  assert.equal(options.headers.Authorization,undefined);
  return Response.json(receipt);
 }),receipt);
 assert.equal(await readOfficialCompanyNewsAdminMetrics(env,async()=>Response.json({totalEvents:null})),null);
 assert.equal(await readOfficialCompanyNewsAdminMetrics({},()=>assert.fail('No service permission')),null);
});

test('migration and collection registry have matching source coverage for every public listing',()=>{
 const migration=readFileSync(new URL('../supabase/migrations/20261202004500_official_company_news_archive.sql',import.meta.url),'utf8');
 assert.equal(new Set(OFFICIAL_NEWS_SOURCES.map(source=>source.id)).size,OFFICIAL_NEWS_SOURCES.length);
 assert.equal(OFFICIAL_NEWS_SOURCES.filter(source=>source.legacy).length,12);
 assert.deepEqual(PENDING_OFFICIAL_NEWS_SYMBOLS,[]);
 assert.deepEqual([...OFFICIAL_COMPANY_NEWS_SYMBOLS,...PENDING_OFFICIAL_NEWS_SYMBOLS].sort(),publicInstruments.map(instrument=>instrument.symbol).sort());
 for(const {id,market,symbols,legacy,shard,cik,series} of OFFICIAL_NEWS_SOURCES){
  assert.ok(migration.includes(`('${id}', array[${symbols.map(symbol=>`'${symbol}'`).join(',')}], '${market}', ${cik?`'${cik}'`:'null'}, ${legacy}, ${shard})`));
  if(series) assert.ok(migration.includes(`('${id}','${series}')`));
 }
});

test('the delayed issuer disclosure slot uses its Taipei day and independently reads TWSE details and records failures',async()=>{
 const scheduledAt = new Date('2026-12-01T16:22:27.591Z');
 const slotTime='2026-12-01T16:22:00.000Z';
 const link = (date,fund,company)=>`<tr><td><a href="/zh/ETFortune/announcement?company=${company}&amp;date=${date}&amp;seq=1&amp;fund=${fund}&amp;type=all">ETF &amp; 公告</a></td></tr>`;
 const list = `<table class="news-list"><tbody>${link('20261201','006208','A00010')}${link('20261201','0053','A00005')}${link('20261129','0050','A00005')}</tbody></table>`;
 const detail='<td class="t4">2026.12.01</td><td class="t6">16:25:10</td>';
 const checks = publicInstruments.map(({symbol,market})=>({symbol,market:market==='TW-listed'?'TW':'US'}));
 const configured = {...env,PORTFOLIO_COLLECTION_DB_KEY:undefined,OFFICIAL_NEWS_COLLECTION_DB_KEY:env.PORTFOLIO_COLLECTION_DB_KEY};
 for (const [body,expected] of [[list,'ready'],['<html>blocked</html>','unavailable']]) {
  let report;
  const receipt=await collectOfficialCompanyNews(configured,async(url,options)=>{
   if(url.includes('announcementList'))return new Response(body);
   if(url.includes('www.twse.com.tw')){
    assert.match(url,/fund=006208/);
    return new Response(detail);
   }
   assert.equal(options.headers.apikey, configured.OFFICIAL_NEWS_COLLECTION_DB_KEY);
   if(url.includes('collect_twse_etf_announcements')){
    const request=JSON.parse(options.body);
    assert.equal(request.p_scheduled_at,slotTime);
    [report]=request.p_reports;
    return Response.json({status:expected,sourcesWritten:1,scheduledAt:slotTime,shard:2,
     sourcesSucceeded:expected==='ready'?1:0,dailyChecks:{listingsAttempted:73}});
   }
   if(url.includes('read_official_news_collection_receipt')) {
    assert.deepEqual(JSON.parse(options.body),{p_scheduled_at:slotTime,p_shard:2});
    return Response.json({scheduledAt:slotTime,shard:2,sourcesExpected:1,sourcesStored:1,
     sourcesSucceeded:expected==='ready'?1:0});
   }
   assert.match(url,/read_official_news_daily_checks$/);
   assert.deepEqual(JSON.parse(options.body),{p_day:'2026-12-02'});
   return Response.json({day:'2026-12-02',listingsTotal:73,listingsAttempted:73,checks});
  },scheduledAt,scheduledAt);
  assert.equal(report.source,'twse-etf-announcements');
  assert.equal(receipt.status,expected);
  assert.equal(receipt.slotReadBack,true);
  assert.equal(receipt.dailyChecks.readBack,true);
  if(expected==='ready'){
   const [event]=report.events;
   assert.equal(report.events.length,1);
   assert.equal(event.id,'twse-etf-disclosure-006208-20261201-1');
   assert.equal(event.publishedAt,'2026-12-01T08:25:10.000Z');
   assert.equal(event.titles.en,'006208 issuer disclosure');
   assert.equal(event.titles.zh,'ETF & 公告');
  }else assert.deepEqual(report,{source:'twse-etf-announcements',status:'unavailable',events:[]});
 }
});

test('aggregate listing checks cannot substitute for an exact slot receipt',async()=>{
 const scheduledAt=new Date('2026-12-01T10:22:00Z');
 const checks=publicInstruments.map(({symbol,market})=>({symbol,market:market==='TW-listed'?'TW':'US'}));
 await assert.rejects(collectOfficialCompanyNews(env,async url=>{
  if (url.includes('announcementList')) throw Error('source-http');
  if (url.includes('collect_twse_etf_announcements')) return Response.json({status:'unavailable',sourcesWritten:1,sourcesSucceeded:0,
   scheduledAt:scheduledAt.toISOString(),shard:2,dailyChecks:{listingsAttempted:73}});
  if (url.includes('read_official_news_collection_receipt')) return Response.json({scheduledAt:scheduledAt.toISOString(),
   shard:2,sourcesExpected:1,sourcesStored:0,sourcesSucceeded:0});
  return Response.json({day:'2026-12-01',listingsTotal:73,listingsAttempted:73,checks});
 },scheduledAt,scheduledAt),/database-slot-readback/);
});

test('the TWSE issuer feed reserves one subrequest to write and two to verify the receipt',async()=>{
 for (const eventCount of [42,43]) {
  let requests=0;
  const load=loadTwseFundAnnouncements(url=>{
   requests++;
   if (!url.includes('announcementList')) return '<td class="t4">2026.12.01</td><td class="t6">16:25:10</td>';
   const offset=Number(new URL(url).searchParams.get('offset')??0);
   const rows=Array.from({length:Math.min(10,eventCount-offset)},(_,index)=>
    `<tr><td><a href="/zh/ETFortune/announcement?company=A00005&amp;date=20261201&amp;seq=${offset+index+1}&amp;fund=0050">ETF 公告</a></td></tr>`);
   const next=offset+10<eventCount?`<a href="/zh/ETFortune/announcementList?offset=${offset+10}" class="nextLink">Next</a>`:'';
   return `<table class="news-list"><tbody>${rows.join('')}</tbody></table>${next}`;
  },now);
  if (eventCount===42) {
   assert.equal((await load).length,42);
   assert.equal(requests+3,50);
  } else {
   await assert.rejects(load,/twse-etf-list-capacity/);
   assert.equal(requests,5);
  }
 }
});
