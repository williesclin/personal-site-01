import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withPublishedPortfolioResearch} from '../cloudflare/portfolio-valuation.mjs';
import {discountCeiling,resumeScreen,screenRows,matchListing,trialDiscount,screenKind,screenIntent,screenParams} from '../app/value-screen.mjs';
import {filterActionLists,matchesHoldingDataFilter} from '../app/portfolio-action-view.mjs';
import {searchCatalog} from '../app/site-search.mjs';
const day='2026-12-25', usSession='2026-12-24';
const stock=(symbol,price,market='US')=>({market,symbol,status:'ready',asOf:day,currency:market==='US'?'USD':'TWD',persisted:true,quote:{price,sessionDate:usSession},
 levels:{firstBuy:80,add:70,deepBuy:60,trim:108,trimUpper:112,reentry:85},scenarios:{bear:90,base:100,bull:125}});
const defaults=[stock('NVDA',60),stock('MU',70),stock('2330',51,'TW'),stock('TSM',130),stock('GOOGL',83)];
const key=v=>v.market+':'+v.symbol;
function screen(options={},listings=defaults){
 const batch={day,run:{savedAt:day+'T01:00Z'},listings,marketSessions:{TW:usSession,US:usSession}};
 return screenRows({batch,day,usSession,values:new Map(listings.map(v=>[key(v),v])),catalogue:[],
  held:new Set(['US:NVDA','US:GOOG']),watch:new Set(['US:MU']),...options});
}
const ids=s=>s.results.map(r=>r.id);
test('discount, bear, premium and explicit 30% boundary yield independent sorted matches',()=>{
 assert.deepEqual(ids(screen()),['TW:2330','US:NVDA','US:MU']);
 assert.deepEqual(ids(screen({kind:'bear'})),['TW:2330','US:NVDA']);
 assert.deepEqual(ids(screen({kind:'premium'})),['US:TSM']);
 assert.equal(screen({threshold:41}).results.length,1);
 assert.equal(screen({threshold:51}).results.length,0);
});
test('ownership filters apply to share classes without mixing quotes or currencies',()=>{
 assert.deepEqual(ids(screen({scope:'held',kind:'all'})),['US:NVDA']);
 assert.equal(screen({scope:'outside',kind:'all'}).results.some(x=>x.symbol==='GOOGL'),false);
 assert.deepEqual(ids(screen({scope:'outside',market:'US'})),['US:MU']);
 assert.deepEqual(ids(screen({scope:'watch'})),['US:MU']);
 assert.equal(screen({held:new Set(['US:TSM']),scope:'outside'}).total,3);
 assert.equal(screen({market:'TW',scope:'held'}).total,0);
});
test('conflicts, stale data, wrong currency, incomplete, duplicate and future evidence never rank',()=>{
 for(const patch of [{asOf:usSession},{quote:null},{levels:null},{persisted:false},{publishedResearch:true},
  {quote:{sessionDate:usSession,price:NaN}},{quote:{sessionDate:day,price:1}},
  {scenarios:{base:50,bear:70,bull:100}},{currency:'TWD'},{latestCheck:{day}},{filingDate:'2026-12-26'}]){
   const s=screen({held:new Set(),watch:new Set()},[{...defaults[0],...patch}]);assert.equal(s.pending,1);assert.equal(s.results.length,0);
 }
 assert.equal(screen({usSession:'2026-12-22'}).comparable,1);
 assert.equal(screen({held:new Set(),watch:new Set()},[defaults[0],defaults[0]]).pending,1);
 assert.equal(screen({batch:{day,listings:defaults},held:new Set()}).pending,5);
 assert.equal(screen({held:new Set(),catalogue:[stock('XYZ',1)],kind:'pending'}).results.length,1);
 assert.equal(screen({held:new Set(),watch:new Set()},[stock('0050',11,'TW'),stock('IVV',1)]).total,0);
});
test('five-session drawdown never uses estimated value and rejects stale or conflicting ranges',()=>{
 const range={session_date:usSession,observation_count:5,previous_close:73,close:70,range_high:80,range_low:65};
 for(const [patch,n] of [[{},1],[{close:69},0],[{session_date:day},0],[{observation_count:4},0]]){
  const ranges=new Map([['US:MU',{...range,...patch}]]);
  assert.equal(screen({ranges,kind:'pullback',threshold:10}).results.length,n);
 }
});
test('global search routes only screen intent and normalizes Taiwan suffix',()=>{
 for(const [q,k] of [['低估股','discount'],['嚴重低估','discount'],['選股','discount'],['超跌','pullback'],['高估','premium'],['undervalued stocks','discount']]){
  const [row]=searchCatalog(q,'all','zh-hant');
  assert.equal(row.status,'member');assert.equal(row.href,'/zh-hant/?portfolioView=market&valueScreen='+k+'#daily-action');
  assert.ok(!searchCatalog(q,'article','zh-hant').some(r=>r.id==='member-value-screen'));
 }
 assert.equal(searchCatalog('2330.TW','all','zh-hant')[0].id,'2330');
 assert.equal(matchListing(defaults[3],'2330.TW'),false);
 assert.equal(matchListing(defaults[2],'2330.TW'),true);
 for(const q of ['NVIDIA','輝達','nvda'])assert.deepEqual(ids(screen({query:q})),['US:NVDA']);
});
test('filter order gives the same 0 intersection with 5 pending of 25 and 2 completed in sell',()=>{
 const held=Array.from({length:25},(_,i)=>({market:'US',symbol:'QA'+i})),sell=held.slice(6,8);
 const {matches}=filterActionLists({held,sell},'held','');
 const pending=x=>matchesHoldingDataFilter({levels:held.indexOf(x)<5?'missing':'current'},'valuation');
 assert.equal(matches.held.filter(pending).length,5);
 assert.equal(matches.sell.length,2);
 assert.equal(matches.sell.filter(pending).length,0);
 assert.equal(matches.held.filter(pending).filter(v=>sell.includes(v)).length,0);
 const journal=readFileSync(new URL('../app/portfolio-daily-journal.tsx',import.meta.url),'utf8');
 for(const fn of ['showGroup','search'])assert.doesNotMatch(journal.split('function '+fn+'(')[1].split('\n }')[0],/setDataFilter/);
 assert.match(journal,/共 \$\{filteredRows.length\} 檔/);
});

test('an empty portfolio can find covered companies and leave the holdings tab',()=>{
 const empty={held:new Set(),watch:new Set()};
 assert.deepEqual(ids(screen(empty)),['TW:2330','US:NVDA','US:MU']);
 assert.deepEqual(ids(screen({...empty,scope:'outside'})),ids(screen(empty)));
 for(const scope of ['held','watch']) assert.equal(screen({...empty,scope}).total,0);
 assert.equal(screen({...empty,query:'美光'}).results[0].symbol,'MU');
});
test('valid models without a matched close can be inspected but never rank as cheap',()=>{
 const missing={...stock('NVDA',10),quote:null};
 const list=[missing,{...stock('MU',30),quote:{sessionDate:'2026-12-23',price:30}}];
 const s=screen({held:new Set(),watch:new Set()},list);
 assert.equal(s.total,2);assert.equal(s.comparable,0);assert.equal(s.results.length,0);
 assert.equal(s.waiting.length,2);assert.equal(s.pending,2);
 assert.deepEqual(ids(screen({kind:'waiting'},list)),['US:MU','US:NVDA']);
 const model=s.waiting[0].model;
 assert.equal(trialDiscount(70,model).discount,30);
 assert.equal(trialDiscount(130,model).discount,-30);
 for(const n of [0,-1,NaN,Infinity])assert.equal(trialDiscount(n,model),null);
 assert.equal(s.comparable,0);assert.equal(missing.quote,null);
 for(const patch of [{asOf:usSession},{persisted:false},{levels:null},{missingDetails:[{key:'close-conflict'}]},{currency:'TWD'}])
  assert.equal(screen({},[{...missing,...patch}]).waiting.length,0);
});
test('funds outside the public profile list are excluded by valuation method',()=>{
 const s=screen({held:new Set(),watch:new Set(),catalogue:[stock('EXAMPLE',10)]},[{...stock('EXAMPLE',10),method:'fund-market-range'}]);
 assert.equal(s.total,0);
});
test('direct member routes preserve intention, avoid ownership gates and handle failed data',()=>{
 for(const locale of ['zh-hant','en','ja','ko','es']){
  const hit=searchCatalog('超低估股','all',locale)[0];
  const url=new URL(hit.href,'https://example.invalid');
  assert.equal(url.hash,'#daily-action');assert.equal(screenIntent(url.searchParams),'discount');
  if(!['zh-hant','en'].includes(locale))assert.equal(url.searchParams.get('memberLang'),locale);
 }
 assert.equal(screenKind('找超低估股'),'discount');
 assert.equal(screenIntent(screenParams('unknown')),'');
 const source=file=>readFileSync(new URL('../app/'+file,import.meta.url),'utf8');
 for(const market of ['TW','US']){
  assert.ok(source('research-navigation.tsx').includes("screenParams('discount',{market:'"+market+"'})"));
  const result=searchCatalog(market==='TW'?'台股低估':'美股低估','all','zh-hant')[0];
  const url=new URL(result.href,'https://example.invalid');
  assert.equal(url.hash,'#daily-action');
  assert.equal(resumeScreen('daily-action',url.search).get('screenMarket'),market);
  assert.equal(screenIntent(url.searchParams),'discount');
 }
 assert.match(source('portfolio-workspace.tsx'),/<HomePaths [^>]*positions=/);
 for(const file of ['portfolio-daily-actions.tsx'])
  assert.match(source(file),/screenParams\('discount'\)/);
 const journal=source('portfolio-daily-journal.tsx').split('if(screen){')[1].split('return <section ref=')[0];
 assert.match(journal,/valuationStatus==='unavailable'/);
 assert.match(journal,/return <PortfolioValueScreen/);
 assert.doesNotMatch(journal,/positions\.length|viewPositions\.length/);
 assert.match(source('portfolio-daily-actions.tsx'),/!allowed\?<LockedPortfolioResearch/);
 assert.doesNotMatch(source('portfolio-value-screen.tsx'),/fetch\(|sessionStorage|localStorage/);
});

test('guest sign-in keeps only the requested screen and returns to the intended workspace',()=>{
 for(const kind of ['discount','premium','pullback']){
  const params=resumeScreen('daily-action','?portfolioView=market&valueScreen='+kind+'&actionSymbol=ABC');
  assert.equal(params.toString(),'portfolioView=market&valueScreen='+kind);
 }
 assert.equal(resumeScreen('dashboard','?valueScreen=discount'),undefined);
 assert.equal(resumeScreen('daily-action','?valueScreen=bogus'),undefined);
 const page=readFileSync(new URL('../app/page.tsx',import.meta.url),'utf8');
 assert.match(page,/resumeScreen\(returnView.current,search\)\?\?reportResume\(returnView.current,search\);\s*go\(returnView.current,resume\)/);
});

test('a split spanning the EPS bridge blocks ranking and trials without modifying the saved report',()=>{
 const affected={...stock('BKNG',15),method:'equity-forward-eps',financialPeriod:'2026-09-30'};
 const receipt={day,listings:[affected,defaults[0]]};
 const result=withPublishedPortfolioResearch(receipt,day);
 const row=result.listings[0];
 assert.equal(row.status,'insufficient');assert.equal(row.signal,'pending');
 assert.equal(row.missingDetails[0].key,'split-basis');
 assert.equal(row.quote.price,15);assert.equal(row.levels,null);
 assert.equal(affected.status,'ready');assert.equal(affected.scenarios.base,100);
 assert.equal(result.listings[1],defaults[0]);
 assert.deepEqual(ids(screen({},result.listings)),['US:NVDA']);
 assert.equal(screen({},result.listings).waiting.length,0);
 assert.equal(withPublishedPortfolioResearch(receipt,'2026-04-02'),receipt);
 const updated={listings:[{...affected,financialPeriod:'2026-12-31'}]};
 assert.equal(withPublishedPortfolioResearch(updated,'2027-03-01'),updated);
});

test('the displayed price ceiling satisfies the filter at whole-cent precision',()=>{
 assert.equal(discountCeiling(26.24,30),18.36);
 assert.equal(discountCeiling(143.72,30),100.60);
 assert.equal(discountCeiling(0.01,30),null);
 for(const cut of [10,20,30,40,50])for(const base of [0.11,0.20,1.50,7.10,26.24,143.72,424.3,1010.6]){
  const top=discountCeiling(base,cut);
  const model={base,bear:base*.75};
  assert.ok(trialDiscount(top,model).discount>=cut);
  assert.ok(trialDiscount(top+.01,model).discount<cut);
 }
});

test('ETF-only watchlists are distinguished from empty lists without entering stock counts',()=>{
 const held=new Set(),watch=new Set(['US:VTI','US:CIBR']);
 const list=[...defaults,stock('VTI',1),stock('CIBR',1)];
 const view=screen({scope:'watch',watch,held},list);
 assert.equal(view.total,0);assert.equal(view.excludedFunds,2);assert.equal(view.pending,0);
 assert.equal(screen({scope:'watch',watch:new Set(),held},list).excludedFunds,0);
 assert.equal(screen({scope:'watch',watch,held,market:'TW'},list).excludedFunds,0);
 assert.equal(screen({scope:'watch',watch,held,query:'CIBR'},list).excludedFunds,1);
 assert.equal(screen({scope:'watch',watch,held,query:'MU'},list).excludedFunds,0);
 assert.deepEqual(ids(screen({scope:'all',watch,held},list)),ids(screen()));
});
test('mixed portfolios count each excluded ETF once and only within the selected scope',()=>{
 const held=new Set(['US:NVDA','TW:0050','US:VTI']);
 const catalogue=[stock('VTI',40),stock('0050',50,'TW'),{...stock('OTHER',1),type:'etf'}];
 const mixed=screen({scope:'held',held,catalogue});
 assert.equal(mixed.total,1);assert.equal(mixed.excludedFunds,2);
 assert.deepEqual(ids(mixed),['US:NVDA']);
 assert.equal(screen({scope:'held',held,catalogue,market:'US'}).excludedFunds,1);
 assert.equal(screen({scope:'held',held,catalogue,query:'0050.TW'}).excludedFunds,1);
 assert.equal(screen({scope:'held',held:new Set(),catalogue}).excludedFunds,0);
});
