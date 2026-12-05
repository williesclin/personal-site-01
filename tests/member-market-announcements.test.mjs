import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseSecDailyDirectory, parseSecDailyMaster, parseTaiwanMarketDaily, readMemberMarketAnnouncements} from '../cloudflare/member-market-announcements.mjs';

const now=Date.parse('2026-12-01T12:15:00Z');
const archivedDays=['2026-11-30','2026-11-27','2026-11-25'];
const root='https://www.sec.gov/Archives/edgar/daily-index/2026/QTR4/';
const openTwse='https://openapi.twse.com.tw/v1/opendata/t187ap04_L';
const openTpex='https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O';
const filename=day=>`master.${day.replaceAll('-','')}.idx`;
const directory={directory:{item:[...archivedDays,'2026-12-01'].map(day=>({name:filename(day),href:filename(day),type:'file'}))}};
const secHeader='Description: Daily Index of EDGAR Dissemination Feed\nCIK|Company Name|Form Type|Date Filed|File Name\n-------------------\n';
const master=(day,serial='000001')=>secHeader+`1000177|Example issuer|6-K|${day.replaceAll('-','')}|edgar/data/1000177/0000919574-26-${serial}.txt\n`;
const twse=[{'公司代號':'4977','出表日期':'1151201','發言日期':'1151130','主旨 ':'Fixture TWSE announcement'}];
const tpex=[{SecuritiesCompanyCode:'3489',Date:'1151201','發言日期':'1151130','主旨':'Fixture TPEx announcement'}];
const globalBodies=new Map([
 [`${root}index.json`,JSON.stringify(directory)],
 ...archivedDays.map((day,index)=>[root+filename(day),master(day,`00000${index+1}`)]),
 [openTwse,JSON.stringify(twse)], [openTpex,JSON.stringify(tpex)],
]);
const identities=[
 {market:'US',symbol:'SYNTH-SEC',instrumentType:'issuer',cik:'0001000177',status:'resolved'},
 {market:'US',symbol:'SYNTH-NONE',instrumentType:'issuer',cik:'9999999999',status:'resolved'},
 {market:'TW',symbol:'4977',instrumentType:'issuer',taiwanBoard:'TWSE',status:'resolved'},
 {market:'TW',symbol:'3489',instrumentType:'issuer',taiwanBoard:'TPEx',status:'resolved'},
 {market:'US',symbol:'SYNTH-FUND',instrumentType:'fund',cik:'0001000177',status:'resolved'},
 {market:'US',symbol:'SYNTH-MISSING',status:'source-unavailable'},
];

function mockPublicSources(calls, failures=[]) {
 return async (url,options)=>{
  assert.ok(globalBodies.has(url),url);
  const requestSurface=url+JSON.stringify({...options,signal:undefined});
  for(const {symbol,cik} of identities) {
   assert.ok(!requestSurface.includes(symbol));
   if(cik) assert.ok(!requestSurface.includes(cik));
  }
  assert.equal(options.headers.Authorization,undefined);
  assert.equal(options.headers.Cookie,undefined);
  assert.equal(options.redirect,'manual');
  calls.push(url);
  return failures.includes(url)?new Response('unavailable',{status:503}):new Response(globalBodies.get(url));
 };
}

test('loads the same global SEC, TWSE and TPEx sources independently of private listing identities',async()=>{
 const calls=[];
 const rows=new Map();
 const cache={match:async key=>rows.get(key.url)?.clone(),put:async(key,value)=>rows.set(key.url,value.clone())};
 const result=await readMemberMarketAnnouncements(identities,{fetcher:mockPublicSources(calls),now,cache});
 assert.deepEqual(result.map(x=>x.status),['ready','ready','ready','ready','unsupported','source-unavailable']);
 assert.deepEqual(result.map(x=>x.events.length),[3,0,1,1,0,0]);
 assert.deepEqual(result[0].events.map(x=>x.publishedOn),archivedDays);
 assert.equal(result[0].from,'2026-11-25');
 assert.equal(result[0].through,'2026-11-30');
 assert.equal(result[0].events[0].url,'https://www.sec.gov/Archives/edgar/data/1000177/000091957426000001/0000919574-26-000001-index.html');
 assert.equal(result[3].sourceUrl,'https://data.gov.tw/dataset/18418');
 assert.equal(result[3].events[0].url,'https://mops.twse.com.tw/');
 assert.deepEqual(new Set(calls),new Set(globalBodies.keys()));
 assert.equal(rows.size,6);
 const independentlyRead=await readMemberMarketAnnouncements([identities[3]],{fetcher:mockPublicSources(calls),now,cache});
 assert.deepEqual(independentlyRead,[result[3]]);
 assert.equal(calls.length,6);
});

test('distinguishes a checked empty window from partial records and an unavailable board',async()=>{
 const failures=[`${root}${filename(archivedDays[1])}`,openTpex];
 const result=await readMemberMarketAnnouncements(identities,{fetcher:mockPublicSources([],failures),now});
 assert.deepEqual(result.map(x=>x.status),['partial','partial','ready','source-unavailable','unsupported','source-unavailable']);
 assert.deepEqual(result[0].events.map(x=>x.publishedOn),[archivedDays[0],archivedDays[2]]);
 assert.deepEqual(result[3].events,[]);
});

test('supplemental event selection applies date and keyword predicates before its display limit',async()=>{
 const latestPath=root+filename(archivedDays[0]);
 const latestRows=Array.from({length:6},(_,index)=>master(archivedDays[0],`00001${index}`).slice(secHeader.length)).join('');
 const fetcher=async url=>new Response(url===latestPath?secHeader+latestRows:globalBodies.get(url));
 const [defaultWindow]=await readMemberMarketAnnouncements([identities[0]],{fetcher,now});
 assert.equal(defaultWindow.events.length,5);
 assert.ok(defaultWindow.events.every(event=>event.publishedOn===archivedDays[0]));
 const [filtered]=await readMemberMarketAnnouncements([identities[0]],{fetcher,now,
  filterEvent:(listing,event)=>listing.symbol===identities[0].symbol&&event.publishedOn===archivedDays[1]&&event.title.en.includes('6-K'),
 });
 assert.equal(filtered.status,'ready');
 assert.deepEqual(filtered.events.map(event=>event.publishedOn),[archivedDays[1]]);
});

test('fresh SEC snapshot preserves capture time, and older verified evidence is partial after live failure',async()=>{
 const retrievedAt='2026-12-01T08:00:00.000Z';
 const snapshot={schemaVersion:1,retrievedAt,days:archivedDays,
  records:archivedDays.flatMap((day,index)=>parseSecDailyMaster(master(day,`00001${index}`),day))};
 const predicate=(_listing,event)=>event.publishedOn===archivedDays[1];
 const [fresh]=await readMemberMarketAnnouncements([identities[0]],{now,snapshot,filterEvent:predicate,
  fetcher:()=>assert.fail('fresh captured index should require no Worker fetch')});
 assert.equal(fresh.status,'ready');
 assert.equal(fresh.retrievedAt,retrievedAt);
 assert.equal(fresh.through,archivedDays[0]);
 assert.deepEqual(fresh.events.map(event=>event.publishedOn),[archivedDays[1]]);
 const [old]=await readMemberMarketAnnouncements([identities[0]],{now:now+30*60*60*1000,snapshot,
  fetcher:async()=>new Response('Unavailable',{status:503})});
 assert.equal(old.status,'partial');
 assert.equal(old.retrievedAt,retrievedAt);
 assert.equal(old.from,archivedDays.at(-1));
 const [invalid]=await readMemberMarketAnnouncements([identities[0]],{now,
  snapshot:{...snapshot,days:[...archivedDays].reverse()},fetcher:async()=>new Response('Unavailable',{status:503})});
 assert.equal(invalid.status,'source-unavailable');
 assert.equal(invalid.retrievedAt,undefined);
});

test('rejects invalid archive paths and undated or empty Taiwan snapshots',()=>{
 assert.deepEqual(parseSecDailyDirectory(directory,'2026/QTR4/','2026-12-01'),archivedDays);
 assert.throws(()=>parseSecDailyDirectory({directory:{item:[{name:filename(archivedDays[0]),href:'https://example.test/',type:'file'}]}},'2026/QTR4/','2026-12-01'),/sec-directory/);
 assert.throws(()=>parseSecDailyMaster(master(archivedDays[0]).replace('/1000177/','/1000178/'),archivedDays[0]),/sec-filing/);
 assert.throws(()=>parseTaiwanMarketDaily([],'TWSE','2026-12-01'),/tw-daily-payload/);
 assert.throws(()=>parseTaiwanMarketDaily([{...twse[0],'出表日期':'1151202'}],'TWSE','2026-12-01'),/tw-daily-row/);
});
