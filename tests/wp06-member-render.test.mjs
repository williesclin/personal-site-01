import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {deskSnapshot} from '../cloudflare/member-desk.mjs';

// Render the member page offline. All browser state and rows are synthetic.
const hooks=registerHooks({
 resolve(name,context,next) {
  if(context.parentURL?.includes('/app/')&&/^\.\.?\/[\w-]+$/.test(name))
   return next(name+'.tsx',context);
  return next(name,context);
 },
 load(url,context,next) {
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  if(url.endsWith('.tsx')&&url.includes('/app/')){
   const out=ts.transpileModule(readFileSync(new URL(url),'utf8'),
    {compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
   return {format:'module',source:out.outputText,shortCircuit:true};
  }
  return next(url,context);
 }
});
const {MemberDesk}=await import('../app/member-desk/member-desk.tsx');
hooks.deregister();

const today=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeZone:'Asia/Taipei'}).format(new Date());
const batch=(symbol='AAA',price=null)=>({day:today,us:today,tw:null,saved:today+'T00:00:00Z',n:1,items:[
 ['US',symbol,'equity-forward-eps','ready','USD',today,today,today,price,80,100,130,78,65,50,112,130,78,null,[],20,.12]
]});
const holding={symbol:'AAA',market:'US',quantity:1,unitCost:null};
function render(overrides={},hash='#dashboard',search=''){
 const data={...deskSnapshot({today,asOf:today,fetched:today+'T01:00:00Z',history:[],positions:[],days:[],batches:[],events:[],coverage:[],watchlist:[],...overrides}),
   online:true,enabled:true,plan:'pro',namespace:'synthetic-only',label:'DEMO'};
 const previous=globalThis.location,priorWindow=globalThis.window;
 try{
  globalThis.window={history:{state:null}};
  globalThis.location=new URL('https://example.invalid/zh-hant/'+search+hash);
  return renderToStaticMarkup(React.createElement(MemberDesk,{data,reload:async()=>false,logout:()=>{}}));
 }finally{if(priorWindow)globalThis.window=priorWindow;else delete globalThis.window;
 if(previous)globalThis.location=previous;else delete globalThis.location;}
}
function assertOnlineMenus(html){
 for(const label of ['主要導覽','會員工作台']){
  const nav=html.split('aria-label="'+label+'"')[1]?.split('</nav>')[0];
  assert.ok(nav,label);assert.equal(nav.match(/<a /g)?.length,5);
 }
}
test('Zero-holdings Pro sees four market screens, articles and a watchlist on the real member home',()=>{
 const html=render();
 for(const label of ['台股低估','台股高估','美股低估','美股高估'])assert.ok(html.includes('aria-label="'+label+'"'));
 assert.match(html,/href="\/zh-hant\/reports\/"/);
 assert.match(html,/建立自選清單/);
 assert.match(html,/尚無估值批次/);
 assert.doesNotMatch(html,/缺少可比較的收盤|個股持倉可比|持倉暫時無法判斷/);
 assert.doesNotMatch(html,/請登入|升級|評估加碼|評估減碼|無權限/);
});
test('A partial batch shows missing-price counts and suppresses false portfolio cues',()=>{
 const html=render({positions:[holding],batches:[batch()]});
 assert.match(html,/收盤待核對 1 \/ 1 檔/);
 assert.match(html,/個股可判斷 0 \/ 1 檔/);
 assert.match(html,/持倉暫時無法判斷/);assert.match(html,/查看持倉 1 檔/);
 assert.doesNotMatch(html,/沒有持倉觸及|評估加碼|評估減碼|升級/);
});
test('A populated portfolio keeps its drill-down and watchlist without inserting optional menus',()=>{
 const html=render({positions:[holding],batches:[batch('AAA',59)],watchlist:['AAA']});
 assert.match(html,/優先查看持倉變化/);assert.match(html,/自選 1 檔/);
 assertOnlineMenus(html);
});
test('A user with positions but no valuation batch gets a portfolio route and clear status',()=>{
 const html=render({positions:[holding]});
 assert.match(html,/等待本期估值/);assert.match(html,/href="\/zh-hant\/#portfolio"/);
 assert.doesNotMatch(html,/尚無持倉|無權限/);
});
test('A long discount list renders 25 rows with paging and five primary links',()=>{
 const multi=batch('S0000',65);
 multi.items=Array.from({length:100},(_,n)=>{const row=[...multi.items[0]];row[1]='S'+String(n).padStart(4,'0');return row;});
 multi.n=multi.items.length;
 const html=render({batches:[multi]},'#discount');
 assert.equal(html.match(/class="rv-entry"/g).length,25);
 assert.match(html,/1 \/ 4/);
 assertOnlineMenus(html);
});

test('Bookmarked add filter with no holdings keeps both markets and history, no cost prompt',()=>{
 const html=render({batches:[batch()]},'#positions','?group=add');
 assert.match(html,/尚無持倉/);
 for(const label of ['台股低估','台股高估','美股低估','美股高估','研究日'])assert.ok(html.includes('aria-label="'+label+'"'));
 assert.doesNotMatch(html,/批次貼上成本|沒有符合條件|評估加碼 0 檔/);
});
test('A fund-only action bookmark leads to allocation, not an equity result',()=>{
 const f=batch();f.items[0][2]='fund-market-range';
 const html=render({positions:[holding],batches:[f]},'#positions','?group=add');
 assert.match(html,/僅持有 ETF/);assert.match(html,/查看基金配置/);
 assert.doesNotMatch(html,/沒有符合條件的標的/);
});
test('member start keeps the released screener URL contract and does not show actions on an incomplete snapshot',()=>{
 for(const [input,basis] of [[{},'尚無持倉'],[{positions:[holding],batches:[batch()]},'待核對'],[{positions:[holding],batches:[batch('AAA',64)]},'查看持倉']]){
  const html=render(input);
  assertOnlineMenus(html);assert.ok(html.includes(basis),basis);
  const starts=html.split('aria-label="本期研究重點"')[1];
  assert.ok(starts);
  for(const [name,key] of [['台股','TW'],['美股','US']])for(const [dir,mode] of [['低估','discount'],['高估','premium']]){
   const dest=starts.split('aria-label="'+name+dir+'" href="')[1].split('"')[0].replaceAll('&amp;','&');
   const url=new URL(dest,'https://example.invalid');
   assert.equal(url.hash,'#daily-action');
   assert.deepEqual(['screenMarket','valueScreen','screenThreshold'].map(k=>url.searchParams.get(k)),[key,mode,'20']);
  }
  assert.ok(html.includes('valueScreen=all'));
  if(basis==='待核對')assert.doesNotMatch(html,/檔持倉的行動有變|評估減碼|評估加碼/);
 }
});
test('member watchlist remains independent from home and does not solicit a paid upgrade',()=>{
 const html=render({positions:[holding],batches:[batch()],watchlist:['AAA']},'#watchlist');
 assert.match(html,/我的自選清單/);assert.doesNotMatch(html,/本期研究重點|升級方案/);
 assertOnlineMenus(html);
});

test('UI-16 ETF profile without a valuation has a filing timestamp and no stock price label',()=>{
 const html=render({watchlist:['IVV'],coverage:[{symbol:'IVV',market:'US',dates:[today],last:today+' 09:35'}]},'#watchlist');
 assert.match(html,/ETF · 查看基金資料/);
 assert.match(html,/申報已查核 <em>09:35/);
 assert.match(html,/申報紀錄不完整/);
 assert.doesNotMatch(html,/觀察價 |暫無估值|近 7 日無申報/);
});
test('UI-16 an unverified day cannot be represented as no new filings',()=>{
 const html=render({watchlist:['IVV']},'#watchlist');
 assert.match(html,/md-missing">申報待查/);
 assert.doesNotMatch(html,/申報已查核|近 7 日無申報/);
});
test('UI-17 conflicting classification is a separate pending holding in the member view',()=>{
 const older=batch('AAA',55);
 older.day=new Date(Date.parse(today)-86400000).toISOString().slice(0,10);
 older.saved=older.day+'T00:00:00Z';
 older.us=older.items[0][5]=older.items[0][6]=older.items[0][7]=older.day;
 older.items[0][2]='fund-market-range';
 const data={positions:[holding],batches:[batch('AAA',57),older]};
 const html=render(data,'#positions');
 assert.match(html,/分類待核對 1 檔/);
 assert.doesNotMatch(html,/個股可判斷 1|ETF 1 檔|僅持有 ETF/);
 assert.match(render(data),/分類待核對 1 檔/);
});

test('P0 empty watchlists have a single action and no incomplete coverage warnings',()=>{
 for(const page of ['dashboard','daily-action','watchlist']){
  const html=render({},'#'+page);
  assert.equal(html.split('加入第一檔').length-1,1);
  assert.doesNotMatch(html,/0\s*\/\s*0|未完成查核|沒有完整查核|重新讀取申報/);
 }
});
test('P0 a real gap can be retried, while missing holdings and missing valuations have different exits',()=>{
 const partial=render({watchlist:['IVV','NVDA'],coverage:[{symbol:'IVV',market:'US',dates:[today],last:today+' 09:35'}]},'#daily-action');
 assert.match(partial,/本日尚有 1 檔未完成查核/);
 assert.match(partial,/重新讀取申報/);
 assert.match(render({},'#positions'),/新增／匯入持倉/);
 assert.doesNotMatch(render({positions:[holding]},'#positions'),/尚無持倉/);
 assert.match(render({},'#discount'),/查看官方公告/);
 assert.doesNotMatch(render({},'#discount'),/查看上期|新增／匯入持倉/);
});
