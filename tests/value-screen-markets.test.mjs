import test from 'node:test';
import assert from 'node:assert/strict';
import {screenRows,screenSearch,screenParams,screenState,resumeScreen,trialDiscount,valueBand} from '../app/value-screen.mjs';
import {searchCatalog} from '../app/site-search.mjs';

const day='2026-12-30', sessions={TW:day,US:'2026-12-29'};
const stock=(symbol,price,market='US',patch={})=>({
 symbol,market,currency:market==='TW'?'TWD':'USD',asOf:day,status:'ready',persisted:true,
 scenarios:{bear:90,base:100,bull:125},quote:price===null?null:{sessionDate:sessions[market],price},
 levels:{firstBuy:80,add:70,deepBuy:60,trim:108,trimUpper:112,reentry:85},...patch
});
function exercise(listings,options={}){
 const batch={day,marketSessions:sessions,listings,run:{savedAt:'2026-12-30T08:00:00Z'}};
 return screenRows({day,usSession:sessions.US,batch,threshold:20,
  values:new Map(listings.map(v=>[v.market+':'+v.symbol,v])),...options});
}
const symbols=result=>result.results.map(row=>row.symbol);

test('five exclusive base bands include exact 20 and 30 percent boundaries',()=>{
 const rows=[70,80,100,120,130,null].map((p,i)=>stock('X'+i,p));
 const all=exercise(rows,{market:'US',kind:'all'});
 assert.deepEqual(all.results.map(r=>r.band),['deep','discount','within','premium','extreme']);
 assert.deepEqual([all.total,all.comparable,all.low,all.within,all.high,all.pending],[6,5,2,1,2,1]);
 assert.deepEqual(symbols(exercise(rows,{kind:'premium'})),['X4','X3']);
 assert.equal(all.low+all.high+all.within,all.comparable);
 assert.equal(valueBand(null),'pending');
});

test('no rounding into selection, including prices a fraction above or below a cutoff',()=>{
 const rows=[80.00000000001,119.99999999999].map((p,i)=>stock('E'+i,p));
 const s=exercise(rows);
 assert.deepEqual([s.low,s.high,s.within],[0,0,2]);
 assert.equal(trialDiscount(.24,{base:.3,bear:.25}).discount,20);
});

test('exchange summaries cannot mix ranks and 30 new incomplete stocks change only coverage',()=>{
 const holdings=[stock('2330',80,'TW'),stock('2454',120,'TW'),stock('TSM',50),stock('0050',60,'TW')];
 const initial=exercise(holdings,{market:'TW'});
 const more=Array.from({length:30},(_,i)=>({market:'TW',symbol:String(4900+i)}));
 const after=exercise(holdings,{market:'TW',catalogue:more});
 assert.deepEqual([after.total,after.pending,after.comparable,after.low,after.high,after.excludedFunds],[32,30,2,1,1,1]);
 assert.deepEqual(symbols(initial),symbols(after));
 assert.deepEqual(symbols(after),['2330']);
 assert.deepEqual(symbols(exercise(holdings,{market:'US'})),['TSM']);
 assert.deepEqual(symbols(exercise(holdings)),['2330','TSM']);
});

test('bear and bull use their own positive denominator, changing threshold updates actual hits',()=>{
 const rows=[stock('A',72),stock('B',73),stock('C',149),stock('D',150),stock('F',100,'US',{scenarios:{bear:90,base:100,bull:90}})];
 assert.deepEqual(symbols(exercise(rows,{kind:'bear'})),['A']);
 assert.deepEqual(symbols(exercise(rows,{kind:'bull'})),['D']);
 assert.deepEqual(symbols(exercise(rows,{kind:'bull',threshold:15})),['D','C']);
 assert.deepEqual(symbols(exercise(rows,{kind:'pending'})),['F']);
});

test('missing, old, disputed, duplicate and unverified model inputs are never represented as cheap',()=>{
 const rows=[stock('A',null),stock('B',null,'US',{quote:{price:55,sessionDate:'2026-12-28'}}),
 stock('C',66,'US',{missingDetails:[{key:'close-conflict'}]}),stock('D',70),stock('D',70),stock('E',30,'US',{latestCheck:{day}}),
 stock('F',70,'US',{missingDetails:[{key:'split-basis'}]}),stock('G',80,'US',{status:'insufficient'})];
 const s=exercise(rows);
 assert.deepEqual([s.total,s.comparable,s.results.length,s.pending,s.waiting.length],[7,0,0,7,2]);
 assert.deepEqual(s.reasons,{price:1,stale:1,conflict:1,duplicate:1,basis:1,model:2});
 assert.equal(exercise(rows,{kind:'pending'}).results.length,7);
});

test('one venue and sector use the exact filtered scope and a stable listing tiebreak',()=>{
 const rows=[stock('6462',75,'TW',{venue:'TPEx',sector:'chips'}),stock('1234',75,'TW',{venue:'TWSE',sector:'chips'}),
  stock('3210',75,'TW',{venue:'TPEx',sector:'chips'}),stock('7987',65,'TW',{venue:'TPEx',sector:'other'})];
 const params={market:'TW',venue:'TPEx',sector:'chips'};
 const s=exercise(rows,params);
 assert.equal(s.total,2);assert.deepEqual(symbols(s),['3210','6462']);
 assert.equal(exercise(rows,{...params,scope:'watch',watch:new Set()}).total,0);
});

test('complete search intents survive the global search and login return path',()=>{
 for(const [q,kind,market,venue] of [['台股上櫃低估','discount','TW','TPEx'],['美股高估','premium','US',''],
  ['台股低估','discount','TW',''],['保守估值','bear','',''],['樂觀仍高估','bull','','']]){
  assert.deepEqual(screenSearch(q),{kind,market,venue,threshold:undefined});
  const route=new URL(searchCatalog(q,'all','zh-hant')[0].href,'https://example.invalid');
  const back=screenState(resumeScreen('daily-action',route.search));
  assert.deepEqual([back.kind,back.market,back.venue,back.threshold],[kind,market,venue,20]);
 }
 assert.equal(screenSearch('台積電財報'),null);
 assert.equal(screenSearch('美股上櫃低估'),null);
});

test('non-default thresholds, pagination and scope are preserved, arbitrary fields are discarded',()=>{
 const options={market:'TW',venue:'TPEx',threshold:15,scope:'watch',limit:75,sector:'chips'};
 const p=screenParams('bear',options);p.set('password','test');p.set('actionSymbol','XYZ');
 const restored=resumeScreen('daily-action',p);
 assert.deepEqual(screenState(restored),{kind:'bear',...options});
 assert.equal(restored.has('password')||restored.has('actionSymbol'),false);
 assert.equal(screenState(new URLSearchParams('screenMarket=US&screenVenue=TWSE&screenThreshold=31')).venue,'');
 assert.equal(screenState(new URLSearchParams('screenThreshold=91&screenLimit=200000')).threshold,20);
});

test('the existing low-price warning is advisory when a valid same-day pair passes data gates',()=>{
 const s=exercise([stock('CCC',34)],{market:'US',kind:'discount'});
 assert.deepEqual(symbols(s),['CCC']);
 assert.equal(s.results[0].band,'deep');
 assert.equal(s.results[0].reason,null);
});

test('market, venue, strict case and custom percent match across search, sign-in and workspace',async()=>{
 const {screenCaption}=await import('../app/value-screen.mjs');
 for(const [entry,label] of [['台股上櫃保守仍低估31%','台股 · TPEx · 保守估值仍低估 · ≥ 31%'],['美股樂觀仍高估27%','美股 · 樂觀估值仍高估 · ≥ 27%'],['Taiwan undervalued','台股 · 找低估股']]){
  const result=searchCatalog(entry,'all','zh-hant')[0];
  assert.equal(result.title,label);
  const url=new URL(result.href,'https://example.invalid');
  const resumed=resumeScreen('daily-action',url.search);
  assert.equal(screenCaption('zh-hant',{...screenState(resumed),threshold:resumed.get('screenThreshold')}),label);
 }
 for(const value of ['0','91','-10','4.5','Infinity','01','1e1'])assert.equal(screenSearch('美股低估'+value+'%'),null);
});
