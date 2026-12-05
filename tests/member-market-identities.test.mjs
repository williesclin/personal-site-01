import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveMemberMarketIdentities} from '../cloudflare/member-market-identities.mjs';

const now=Date.parse('2026-12-01T10:00:00Z');
const companyUrl='https://www.sec.gov/files/company_tickers_exchange.json';
const fundUrl='https://www.sec.gov/files/company_tickers_mf.json';
const taiwanUrl='https://openapi.twse.com.tw/v1/opendata/t187ap03_L';
const taiwanOtcUrl='https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap03_O';
const tests={
 [companyUrl]:{fields:['ticker','cik','name','exchange'],data:[['AAPL',320193,'Apple Inc.','Nasdaq'],['IVV',1100663,'iShares Trust','NYSE Arca']]},
 [fundUrl]:{fields:['symbol','classId','cik','seriesId'],data:[['IVV','C000011141',1100663,'S000004310']]},
 [taiwanUrl]:[{'公司代號':'2330','公司名稱':'台灣積體電路製造股份有限公司','英文簡稱':'TSMC'}],
 [taiwanOtcUrl]:[{SecuritiesCompanyCode:'3333',CompanyName:'OTC test issuer',Symbol:'OTC'}],
};

test('bulk official identity lookup resolves exact CIK, series and venue without transmitting tickers',async()=>{
 const calls=[];
 const fetcher=async url=>{
  calls.push(url);
  assert.ok(Object.hasOwn(tests,url));
  return Response.json(tests[url]);
 };
 const listings=[
  {market:'US',symbol:'AAPL'},
  {market:'US',symbol:'IVV'},
  {market:'TW',symbol:'2330'},
  {market:'TW',symbol:'3333'},
  {market:'TW',symbol:'0050'},
 ];
 const [issuer,fund,taiwan,taiwanOtc,unrecognized]=await resolveMemberMarketIdentities(listings,{fetcher,now});
 assert.equal(issuer.cik,'0000320193');
 assert.equal(issuer.instrumentType,'issuer');
 assert.match(issuer.sourceUrl,/CIK=0000320193/);
 assert.equal(fund.instrumentType,'fund');
 assert.equal(fund.series,'S000004310');
 assert.match(fund.sourceUrl,/CIK=S000004310/);
 assert.equal(taiwan.taiwanBoard,'TWSE');
 assert.equal(taiwan.name,'台灣積體電路製造股份有限公司');
 assert.equal(taiwanOtc.taiwanBoard,'TPEx');
 assert.equal(unrecognized.symbol,'0050');
 assert.equal(unrecognized.status,'unlisted');
 assert.equal(unrecognized.sourceUrl,'https://mops.twse.com.tw/');
 await resolveMemberMarketIdentities(listings.slice(0,2),{fetcher,now:now+60_000});
 assert.deepEqual(calls,[companyUrl,fundUrl,taiwanUrl,taiwanOtcUrl]);
});

test('bad payload and failed refresh label missing or stale identity without claiming live coverage',async()=>{
 let failed=false;
 const fetcher=async url=>failed ? new Response('Unavailable',{status:503}) : Response.json(tests[url]);
 const listings=[{market:'US',symbol:'AAPL'},{market:'US',symbol:'EXAMPLE'}];
 const original=await resolveMemberMarketIdentities(listings,{fetcher,now});
 assert.equal(original[0].checkedAt,'2026-12-01T10:00:00.000Z');
 failed=true;
 const retained=await resolveMemberMarketIdentities(listings,{fetcher,now:now+7*60*60*1000});
 assert.equal(retained[0].status,'resolved');
 assert.equal(retained[0].stale,true);
 assert.equal(retained[0].checkedAt,original[0].checkedAt);
 assert.equal(retained[1].status,'source-unavailable');
 const brokenFetcher=async ()=>Response.json({fields:['wrong'],data:[]});
 const unavailable=await resolveMemberMarketIdentities(listings,{fetcher:brokenFetcher,now});
 assert.deepEqual(unavailable.map(item=>item.status),['source-unavailable','source-unavailable']);
});

test('verified global SEC directories resolve checked identity scopes without a per-member upstream request',async()=>{
 const retrievedAt='2026-12-01T03:00:00.000Z';
 const snapshot={schemaVersion:1,retrievedAt,companies:tests[companyUrl],funds:tests[fundUrl]};
 const listings=[{market:'US',symbol:'AAPL'},{market:'US',symbol:'IVV'}];
 const fetcher=()=>assert.fail('fresh verified snapshot needs no SEC fetch');
 const rows=await resolveMemberMarketIdentities(listings,{snapshot,fetcher,now});
 assert.deepEqual(rows.map(row=>[row.status,row.instrumentType,row.checkedAt]),[
  ['resolved','issuer',retrievedAt],['resolved','fund',retrievedAt],
 ]);
 const expired=await resolveMemberMarketIdentities(listings,{snapshot,now:now+8*86400_000,
  fetcher:async(_url,options)=>{
   assert.match(options.headers['User-Agent'],/QuantPath Labs.*contact@quantpathlabs\.com/);
   return new Response('Unavailable',{status:503});
  }});
 assert.deepEqual(expired.map(row=>row.status),['source-unavailable','source-unavailable']);
});
