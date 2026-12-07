import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {loadMemberNewsScope,readMemberNewsArchive,readMemberNewsSupplement} from '../cloudflare/member-news-scope.mjs';
import {memberNewsArchiveGaps} from '../app/news-search.mjs';
import {newsReaderHref,readNewsReaderFilters} from '../app/news-reader-state.mjs';
import {loginHref} from '../app/return-path.mjs';

const userId = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
const holdingsPath = '/rest/v1/rpc/member_portfolio';
const followsPath = '/rest/v1/rpc/member_official_news_follows';
const journalPath = '/rest/v1/rpc/portfolio_daily_board';
const reviewPath = '/rest/v1/rpc/member_news_review_days';
const researchPath = `/rest/v1/research_state?user_id=eq.${userId}&select=payload`;

test('guest holdings and watchlist news require sign-in and retain the selection in the return link',async()=>{
 const source=await readFile(new URL('../app/member-news-feed.tsx',import.meta.url),'utf8');
 assert.match(source,/const requiresSignIn=follows\.mode==='device'&&\(scope==='held'\|\|scope==='watch'\)/);
 assert.match(source,/if\(follows\.mode==='loading'\|\|requiresSignIn\) return;[\s\S]*?readDeviceNews\(/);
 assert.match(source,/\{requiresSignIn\?[\s\S]*?href=\{loginHref\(locale,allNewsHref\)\}/);

 const origin='https://quantpathlabs.com';
 for(const [locale,scope,selection] of [
  ['en','held','&market=US&days=7&q=NVDA'],
  ['zh-hant','watch','&market=TW&from=2026-11-12&to=2026-12-01&q=006208'],
 ]) {
  const filters=readNewsReaderFilters(`?group=mine&scope=${scope}${selection}`);
  const destination=newsReaderHref(locale,filters,'');
  const login=new URL(loginHref(locale,destination),origin);
  const returnUrl=new URL(login.searchParams.get('return'),origin);
  assert.equal(login.hash,'#login');
  assert.equal(returnUrl.pathname,`/${locale}/news/`);
  assert.deepEqual(readNewsReaderFilters(returnUrl.search),filters);
 }
});

test('archive gap count uses the requested symbol and separates otherwise-identical market keys',()=>{
 const rows=[{market:'US',symbol:'NVDA'},{market:'TW',symbol:'NVDA'},{market:'US',symbol:'AAPL'},{market:'US',symbol:'JPM'}];
 assert.deepEqual(memberNewsArchiveGaps(rows,['NVDA'],'ＡＡＰＬ').listings,[rows[2]]);
 assert.deepEqual(memberNewsArchiveGaps(rows,['NVDA'],'NVIDIA').listings,[rows[1]]);
 assert.deepEqual(memberNewsArchiveGaps(rows,['NVDA'],'MSFT').listings,[]);
 assert.deepEqual(memberNewsArchiveGaps(rows,['NVDA'],'').listings,rows.slice(1));
});

test('supplemental scans only archive gaps and keeps a checked empty index separate from failures',async()=>{
 const listings=[
  {market:'TW',symbol:'0050',groups:['held']},
  {market:'US',symbol:'AAPL',groups:['held'],quantity:100},
  {market:'US',symbol:'JPM',groups:['watch']},
  {market:'TW',symbol:'NVDA',groups:['held']},
 ];
 const sourceUrl='https://www.sec.gov/Archives/edgar/daily-index/';
 const filing=(publishedOn)=>({publishedOn,title:{en:'SEC Form 8-K',zh:'SEC 8-K 申報'},url:sourceUrl,source:'SEC EDGAR'});
 const query={from:'2026-12-02',to:'2026-12-04',q:null};
 const result=await readMemberNewsSupplement({listings,archive:{coverage:['0050','NVDA']},query,
  resolveIdentities:async(keys)=>{
   assert.deepEqual(keys,[{market:'US',symbol:'AAPL'},{market:'US',symbol:'JPM'},{market:'TW',symbol:'NVDA'}]);
   return keys;
  },
  readAnnouncements:async(keys)=>[
   {...keys[0],status:'ready',from:'2026-12-01',through:'2026-12-03',sourceUrl,events:['2026-11-13','2026-12-01','2026-12-02','2026-12-04'].map(filing)},
   {...keys[1],status:'ready',from:'2026-12-01',through:'2026-12-03',sourceUrl,events:[]},
   {...keys[2],status:'ready',from:'2026-12-05',through:'2026-12-03',events:[filing('2026-12-03')]},
   {market:'US',symbol:'NVDA',status:'ready',from:'2026-12-01',through:'2026-12-03',events:[filing('2026-12-03')]},
  ],
 });
 assert.equal(result.status,'available');
 assert.deepEqual(result.listings.map(row=>[row.symbol,row.status,row.overlapsSelection,row.events.map(event=>event.publishedOn)]),[
  ['AAPL','ready',true,['2026-12-02']],['JPM','ready',true,[]],['NVDA','source-unavailable',false,[]],
 ]);
 assert.doesNotMatch(JSON.stringify(result),/quantity|groups/);
});

test('supplemental scans never substitute a recent empty index for dates outside the checked window',async()=>{
 const rows=[{market:'US',symbol:'AAPL'},{market:'US',symbol:'JPM'}];
 const gaps=await readMemberNewsSupplement({listings:rows,archive:{coverage:[]},query:{q:'aapl',from:'2026-11-05',to:'2026-11-20'},
  resolveIdentities:async(keys)=>keys,
  readAnnouncements:async(keys)=>keys.map(row=>({...row,status:'ready',from:'2026-12-01',through:'2026-12-03',events:[]})),
 });
 assert.deepEqual(gaps.listings.map(row=>[row.symbol,row.overlapsSelection]),[['AAPL',false]]);
 const unavailable=()=>assert.fail('must not call a public source before the archive identifies a gap');
 assert.deepEqual(await readMemberNewsSupplement({listings:rows,archive:{coverage:null},query:{},resolveIdentities:unavailable,readAnnouncements:unavailable}),
  {status:'unavailable',listings:[]});
});

test('member archive uses the batch RPC and limits preview fallback to the missing RPC condition', async () => {
 const listings=[{symbol:'006208',market:'TW'},{symbol:'NVDA',market:'TW'}];
 const query={q:null,from:'2026-11-01',to:null,limit:1,offset:0};
 const one={id:'ours',symbols:['006208']}, two={id:'ours-second',symbols:['006208']};
 const other={id:'unrelated',symbols:['NVDA']};
 const archived={events:[one],coverage:['006208'],status:'ready'};
 const unavailable=()=>assert.fail('the public archive must not be read');
 assert.equal(await readMemberNewsArchive({listings,query,readBatch:async()=>archived,readPublic:unavailable}),archived);
 assert.equal((await readMemberNewsArchive({listings,query,readBatch:async()=>{throw Error('permission');},readPublic:unavailable})).status,'unavailable');
 const offsets=[];
 const preview=await readMemberNewsArchive({listings,query,
  readBatch:async()=>{throw Object.assign(Error('missing'),{code:'PGRST202'});},
  readPublic:async filter=>{
   assert.deepEqual({...filter,offset:0},{symbol:null,market:null,theme:null,q:null,from:query.from,to:null,limit:30,offset:0});
   offsets.push(filter.offset);
   return {events:filter.offset?[one,two]:[other,one],status:'partial',coverage:['NVDA','006208'],hasMore:!filter.offset,nextOffset:30,
    sourceStates:[{symbols:['NVDA'],status:'ready'},{symbols:['006208'],status:'stale',lastSuccessfulAt:'2026-12-02T06:00:00Z'}]};
  },
 });
 assert.deepEqual(offsets,[0,30]);
 assert.deepEqual(preview,{events:[one],coverage:['006208'],status:'partial',hasMore:true,nextOffset:1,
  checkedAt:null,lastSuccessfulAt:'2026-12-02T06:00:00Z'});
});

test('personal news reads only the holding, watchlist and follow scope', async () => {
 const read=async path=>{
  if(path===holdingsPath) return [{market:'US',symbol:'NVDA',account:'private',quantity:99},{market:'TW',symbol:'006208'}];
  if(path===followsPath) return {symbols:['TSM']};
  if(path===researchPath) return [{payload:{watchlist:['NVDA','0050'],saved:[{query:'AMD',notes:'private'}]}}];
  assert.fail(`Personal feed must not read saved reviews or journal: ${path}`);
 };
 const feed=await loadMemberNewsScope({userId,research:'available',feedOnly:true,read});
 assert.deepEqual(feed,{sources:{holdings:'available',watch:'available',following:'available'},listings:[
  {market:'US',symbol:'NVDA',groups:['held','watch']},
  {market:'TW',symbol:'006208',groups:['held']},
  {market:'TW',symbol:'0050',groups:['watch']},
  {market:'US',symbol:'TSM',groups:['following']},
  {market:'TW',symbol:'2330',groups:['following']},
 ]});
});

test('member news scope returns listing identity and independent membership flags only', async () => {
 const calls = [];
 const data = {
  [holdingsPath]:[
   {market:'US',symbol:'NVDA',quantity:1234,account:'PRIVATE ACCOUNT',reference_price:999},
   {market:'US',symbol:'NVDA',unit_cost:321,account:'SECOND PRIVATE ACCOUNT'},
   {market:'TW',symbol:'2330.TW',account:'OTHER ACCOUNT'},
  ],
  [followsPath]:{symbols:['TSM','NVDA','BAD-INPUT','.TOKEN']},
  [researchPath]:[{payload:{watchlist:['NVDA','0050','AAPL'],saved:[
   {query:'CRM',name:'PRIVATE SAVE',layout:{chart:{selected:['NVDA','AMD']},selectedFunds:['0050'],benchmark:'SGOV'}},
   {query:'private search text',journey:{symbols:['AAPL'],benchmark:'BND',notes:'PRIVATE NOTE'}},
  ]}}],
  [journalPath]:{
   focus:{universe:[{symbol:'MSFT',sold_on:'2026-11-18',sold_price:222},{symbol:'CIBR',sold_on:'2026-11-20'}]},
   events:[
    {symbol:'MSFT',action:'buy',execution_date:'2026-11-29'},
    {symbol:'CIBR',action:'sell',execution_date:'2026-11-29'},
    {symbol:'NVDA',action:'sell',execution_date:'2026-11-30'},
    {symbol:'TSM',action:'sell',execution_date:'2026-12-01',execution_price:123},
   ],
  },
  [reviewPath]:[],
 };
 const response = await loadMemberNewsScope({userId,research:'available',read:async (path,method,body) => {
  calls.push([path,method,body]);
  assert.ok(Object.hasOwn(data,path));
  return data[path];
 }});
 assert.deepEqual(calls.slice(0,4),[[holdingsPath,'POST',{}],[followsPath,'POST',{}],[researchPath,'GET',undefined],[journalPath,'POST',{p_day:null}]]);
 assert.deepEqual(calls[4],[reviewPath,'POST',{p_listings:[
  {market:'US',symbol:'NVDA'},{market:'TW',symbol:'2330'},{market:'TW',symbol:'0050'},{market:'US',symbol:'AAPL'},
  {market:'US',symbol:'TSM'},{market:'US',symbol:'CRM'},{market:'US',symbol:'AMD'},{market:'US',symbol:'CIBR'},
 ]}]);
 assert.deepEqual(response,{
  sources:{holdings:'available',following:'available',watch:'available',saved:'available',sold:'available'},
  researchAvailability:{savedReviews:'available',cachedJournal:'available'},
  listings:[
   {market:'TW',symbol:'0050',groups:['watch','saved']},
   {market:'TW',symbol:'2330',groups:['held','following']},
   {market:'US',symbol:'AAPL',groups:['watch','saved']},
   {market:'US',symbol:'AMD',groups:['saved']},
   {market:'US',symbol:'CIBR',groups:['sold']},
   {market:'US',symbol:'CRM',groups:['saved']},
   {market:'US',symbol:'NVDA',groups:['held','watch','following','saved']},
   {market:'US',symbol:'TSM',groups:['following','sold']},
  ],
 });
 assert.doesNotMatch(JSON.stringify(response),/PRIVATE|1234|999|2026-/);
});

test('restricted or unavailable research scope never reads paid research state', async () => {
 for (const research of ['restricted','unavailable']) {
  const result = await loadMemberNewsScope({userId,research,read:async path => {
   if (path === holdingsPath) return [];
   if (path === followsPath) return {symbols:['VTI']};
   assert.fail(`unexpected ${path}`);
  }});
  assert.deepEqual(result.sources,{holdings:'available',following:'available',watch:research,saved:research,sold:research});
  assert.deepEqual(result.researchAvailability,{savedReviews:research,cachedJournal:research});
  assert.deepEqual(result.listings,[{market:'US',symbol:'VTI',groups:['following']}]);
 }
});

test('a failed source preserves other memberships and does not infer a sale without current holdings', async () => {
 const result = await loadMemberNewsScope({userId,research:'available',read:async path => {
  if (path === holdingsPath || path === followsPath) throw Error('private upstream error');
  if (path === researchPath) return [{payload:{watchlist:['PLTR'],saved:null}}];
  if (path === reviewPath) throw Error('review read unavailable');
  return {events:[{symbol:'PLTR',action:'sell',execution_date:'2026-12-01'}]};
 }});
 assert.deepEqual(result.sources,{holdings:'unavailable',following:'unavailable',watch:'available',saved:'unavailable',sold:'unavailable'});
 assert.deepEqual(result.researchAvailability,{savedReviews:'unavailable',cachedJournal:'available'});
 assert.deepEqual(result.listings,[{market:'US',symbol:'PLTR',groups:['watch']}]);
});

test('only source-backed evidence dates surface on owner-scope listings', async () => {
 const links = [{url:'https://issuer.example/filing'},{url:'https://exchange.example/session'}];
 const response = await loadMemberNewsScope({userId,research:'available',read:async path => {
  if (path === holdingsPath) return ['GOOGL','AAPL','SPY','CRM'].map(symbol=>({market:'US',symbol,quantity:232.22}));
  if (path === followsPath) return {symbols:[]};
  if (path === researchPath) return [];
  if (path === reviewPath) return [
   {market:'US',symbol:'AAPL',saved_review_day:'2026-11-30',daily_research_day:'2026-10-15',saved_price_research_day:'2026-11-27',notes:'private note'},
   {market:'US',symbol:'GOOGL',saved_price_research_day:'2026-11-25'},
   {market:'US',symbol:'NOTHELD',saved_review_day:'2026-11-30'},
  ];
  return {
   day:'2026-12-01',events:[],
   focus:{day:'2026-12-01',research:[{symbol:'CRM',action:'watch',sources:links}]},
   previous_focus:{day:'2026-11-30',research:[
    {symbol:'AAPL',action:'watch',sources:links,condition:'private assessment'},
    {symbol:'SPY',action:'data_gap',sources:links},
    {symbol:'CRM',status:'draft',sources:links},
   ]},
   brief:{research:[{symbol:'CRM',action:'watch',sources:[{url:'not-an-https-url'}]}]},
   daily_evidence:{day:'2026-12-01',listings:[
    {market:'US',symbol:'GOOGL',close:{value:22.33,session_date:'2026-11-30'}},
    {market:'US',symbol:'CRM',filings:[],close:null},
    {market:'US',symbol:'SPY',filings:[],ai:{risk:'private risk'}},
   ]},
   ai_history:{listings:[{symbol:'CRM',reference:{date:'2026-12-01',value:0}}]},
   ai_chatgpt_prices:[
    {symbol:'AAPL',price:{close:12.34,session_date:'2026-11-29'},sources:links},
    {symbol:'CRM',price:{close:123.45,session_date:'2026-11-30'},sources:[]},
   ],
  };
 }});
 assert.deepEqual(response.researchAvailability,{savedReviews:'available',cachedJournal:'available'});
 assert.deepEqual(response.listings,[
  {market:'US',symbol:'AAPL',groups:['held'],evidence:{savedReviewDay:'2026-11-30',dailyResearchDay:'2026-11-30',cachedEvidenceDay:'2026-11-29',cachedEvidenceKind:'saved-price-research',savedPriceResearchDay:'2026-11-29'}},
  {market:'US',symbol:'CRM',groups:['held']},
  {market:'US',symbol:'GOOGL',groups:['held'],evidence:{savedReviewDay:null,dailyResearchDay:null,cachedEvidenceDay:'2026-11-30',cachedEvidenceKind:'market-close',savedPriceResearchDay:'2026-11-25'}},
  {market:'US',symbol:'SPY',groups:['held']},
 ]);
 assert.doesNotMatch(JSON.stringify(response),/private |12\.34|22\.33|232\.22|https:\/\//);
});

test('existing reports keep cited regulators and price sessions visible if the new RPC is unavailable',async()=>{
 const priceSources=['one.example','two.example'].map(host=>({kind:'market',date:'2026-11-30',url:`https://${host}/quote`}));
 const source={kind:'filing',date:'2026-11-25',url:'https://www.sec.gov/Archives/edgar/reference.htm'};
 const result=await loadMemberNewsScope({userId,research:'available',read:async path=>{
  if(path===holdingsPath)return [{market:'US',symbol:'AAPL'}];
  if(path===followsPath)return {symbols:[]};
  if(path===researchPath)return [];
  if(path===reviewPath)throw Error('unavailable');
  return {events:[],previous_focus:{day:'2026-11-30',research:[{
   symbol:'AAPL',action:'hold',price:{close:268,session_date:'2026-11-30'},
   sources:[...priceSources,source,{...source,url:'https://www.sec.gov.example/unauthorized'},
    {...source,url:'https://www.sec.gov/report?private=123'}],
  }]}};
 }});
 const evidence=result.listings[0].evidence;
 assert.equal(evidence.savedPriceResearchDay,'2026-11-30');
 assert.deepEqual(evidence.officialLinks,[{day:source.date,label:'SEC EDGAR',url:source.url}]);
 assert.doesNotMatch(JSON.stringify(evidence),/268|private=|example/);
});
