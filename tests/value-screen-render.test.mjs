import {test} from 'node:test';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import ts from 'typescript';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const hooks=registerHooks({
 resolve(specifier,context,next){
  if(['./valuation-reasons','./selection-navigation'].includes(specifier))return next(specifier+'.tsx',context);
  return next(specifier,context);
 },
 load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  if(/\/(portfolio-value-screen|selection-navigation|valuation-reasons)\.tsx$/.test(url)){
   const result=ts.transpileModule(readFileSync(new URL(url),'utf8'),{
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}
   });
   return {format:'module',source:result.outputText,shortCircuit:true};
  }
  return next(url,context);
 }
});
const {PortfolioValueScreen}=await import('../app/portfolio-value-screen.tsx');
hooks.deregister();

const day='2026-12-30',sessions={TW:day,US:'2026-12-29'};
function stock(market,symbol,price){
 return {symbol,market,currency:market==='TW'?'TWD':'USD',asOf:day,status:'ready',persisted:true,
  scenarios:{bear:90,base:100,bull:125},quote:price===null?null:{sessionDate:sessions[market],price},
  levels:{firstBuy:80,add:70,deepBuy:60,trim:108,trimUpper:112,reentry:85}};
}
const sample=[stock('TW','2330',80),stock('US','TSM',150),stock('US','AAPL',null)];
function render(initial,market,locale='zh-hant',listings=sample,extra='',feed=null){
 const props={feed,locale,day,usSession:sessions.US,batch:{day,marketSessions:sessions,listings,run:{savedAt:'2026-12-30T08:00Z'}},
  values:new Map(listings.map(x=>[x.market+':'+x.symbol,x])),catalogue:[],ranges:new Map(),held:new Set(),watch:new Set(),initial,fallback:false};
 const prior=globalThis.window;
 try{
  globalThis.window={location:{search:'?valueScreen='+initial+'&screenMarket='+market+extra}};
  return renderToStaticMarkup(React.createElement(PortfolioValueScreen,props));
 }finally{
  if(prior===undefined)delete globalThis.window;else globalThis.window=prior;
 }
}

for(const locale of ['zh-hant','en','ja','ko','es']){
 test('separate overview and four destination lists for '+locale,()=>{
  const home=render('discount','',locale);
  assert.doesNotMatch(home,/class="value-card"/);
  assert.equal((home.match(/class="value-totals"/g)||[]).length,2);
  for(const [kind,market,expect] of [['discount','TW','2330'],['bull','US','TSM'],['pending','US','AAPL'],['premium','US','TSM']]){
   const html=render(kind,market,locale);
   assert.ok(html.includes(expect),locale+' '+kind);
   assert.equal((html.match(/class="value-card"/g)||[]).length,1);
  }
 });
}
test('missing quotes show the limitation, not a confirmed zero or a ranked candidate',()=>{
 const html=render('discount','US','zh-hant',[stock('US','NVDA',null)]);
 assert.match(html,/低估股 ≥ 20% · 待確認/);
 assert.match(html,/待補收盤價 1/);
 assert.match(html,/尚未確認低估/);
 assert.doesNotMatch(html,/class="value-badge"/);
});
test('25 results per page, route can return to the second page',()=>{
 const list=Array.from({length:33},(_,i)=>stock('US','X'+i,75));
 for(const [extra,n] of [['',25],['&screenLimit=50',33],['&screenThreshold=30',0]]){
  const html=render('discount','US','zh-hant',list,extra);
  assert.equal((html.match(/class="value-card"/g)||[]).length,n);
 }
});

test('custom discount survives a market switch and filters exact borders without holdings',()=>{
 for(const locale of ['zh-hant','en','ja','ko','es']){
  const overview=render('all','',locale);
  assert.equal((overview.match(/class="value-totals"/g)||[]).length,2);
  for(const market of ['TW','US']){
   const stocks=[stock(market,'AAA',69),stock(market,'BBB',69.01),stock(market,'CCC',null)];
   const html=render('discount',market,locale,stocks,'&screenThreshold=31');
   assert.match(html,/value="31" selected=""/);
   assert.match(html,/AAA/);assert.doesNotMatch(html,/BBB|CCC/);
   assert.equal((html.match(/class="value-card"/g)||[]).length,1);
  }
 }
});
test('strict scenarios and an incomplete market stay separate under a custom threshold',()=>{
 const stocks=[stock('TW','AAA',62.10),stock('TW','BBB',62.11),stock('US','CCC',163.75),stock('US','DDD',163.74)];
 for(const [mode,market,symbol] of [['bear','TW','AAA'],['bull','US','CCC']]){
  const html=render(mode,market,'zh-hant',stocks,'&screenThreshold=31');
  assert.ok(html.includes(symbol));
  assert.equal((html.match(/class="value-card"/g)||[]).length,1);
 }
 const waiting=render('discount','TW','zh-hant',[stock('TW','XYZ',null)],'&screenThreshold=31');
 assert.match(waiting,/低估股 ≥ 31% · 待確認/);assert.doesNotMatch(waiting,/class="value-badge"/);
});

test('direct entry selects the right currency and never renders a different market when holdings are empty',()=>{
 for(const [kind,market,present,absent,currency] of [['premium','US','TSM','2330','USD'],['discount','TW','2330','TSM','TWD']]){
  const html=render(kind,market,'zh-hant',sample,'&screenThreshold=19&screenScope=outside');
  const card=html.split('<article class="value-card">')[1]?.split('</article>')[0];
  assert.ok(card?.includes(present),market);
  assert.ok(!card.includes('>'+absent+' ↗')&&!card.includes('>'+absent+'</b>'));
  assert.ok(card.includes(currency),currency);
  assert.match(html,/value="19" selected=""/);
 }
});
test('empty overview shows both currencies and a pending indicator before a verified close is available',()=>{
 const html=render('all','','zh-hant',[stock('TW','2330',null),stock('US','TSM',null)]);
 assert.equal((html.match(/class="value-totals"/g)||[]).length,2);
 assert.match(html,/TWD/);assert.match(html,/USD/);
 assert.equal((html.match(/<b>待確認<\/b>/g)||[]).length,4);
 assert.doesNotMatch(html,/class="value-badge"/);
});
test('no data for the selected exchange is distinguished from an empty stock search',()=>{
 const html=render('bear','TW','zh-hant',sample,'&screenVenue=TPEx&screenThreshold=31',{day,sessions,archived:true,rows:[]});
 assert.match(html,/TPEx · 此範圍無已核對交易所資料/);
 assert.doesNotMatch(html,/此搜尋範圍沒有股票/);
 assert.match(html,/31%<\/option>/);
 assert.match(html,/自訂百分比/);
 assert.ok((html.match(/<option /g)||[]).length<45);
});
test('unavailable shared closes are pending, true zero search matches are separate',()=>{
 const feed={day,sessions,archived:true,rows:[{market:'TW',venue:'TWSE',symbol:'2330',name:'Test',session:day,close:80}]};
 const html=render('closes','US','zh-hant',sample,'',feed);
 assert.match(html,/共用收盤價 待確認/);
 assert.match(html,/尚無核對完成的共用收盤價/);
 assert.match(html,/TW 1 \/ US 待確認/);
 const positive=render('closes','TW','zh-hant',sample,'',feed);
 assert.match(positive,/共用收盤價 1/);
 assert.doesNotMatch(positive,/尚無核對完成的共用收盤價/);
});

test('review coverage is local to a market and never presented as predictive accuracy',()=>{
 const stockSet=[stock('TW','2330',70),stock('US','AAA',70),stock('US','BBB',70)];
 const row=(symbol,risk)=>({market:'US',symbol,session:sessions.US,venue:'market-data-commercial',name:symbol,close:70,review:{horizon:60,rank:1,risk,version:'test-model'}});
 const feed={day,sessions,archived:true,rows:[row('AAA','clear'),row('BBB','review')]};
 const overview=render('ai','','zh-hant',stockSet,'',feed);
 assert.match(overview,/已複核／可比較　0 \/ 1/);
 assert.match(overview,/已複核／可比較　2 \/ 2/);
 const us=render('ai','US','zh-hant',stockSet,'',feed);
 assert.match(us,/風險待查　1/);assert.match(us,/模型版本　test-model/);
 assert.match(us,/預測正確率待確認/);
 assert.equal((us.match(/class="value-card"/g)||[]).length,1);
 const tw=render('ai','TW','zh-hant',stockSet,'',feed);
 assert.match(tw,/AI 複核 ≥ 20% · 待確認/);assert.doesNotMatch(tw,/test-model/);
});
test('bad review metadata cannot activate a market or show a fake zero success rate',()=>{
 const feed={day,sessions,archived:true,rows:[{market:'US',symbol:'TSM',session:sessions.US,venue:'market-data-commercial',name:'TSM',close:150,review:{horizon:1,rank:1,risk:'clear',version:'bad-review'}}]};
 const html=render('ai','US','zh-hant',sample,'',feed);
 assert.match(html,/AI · 待驗證/);assert.doesNotMatch(html,/bad-review|正確率 0%/);
});

for(const locale of ['zh-hant','en','ja','ko','es']){
 test('ETF guide '+locale+' separates stock ranking, ETF directory and mixed results',()=>{
  const funds=[stock('TW','0050',80),stock('US','IVV',75),
   {...stock('US','SYNTHETIC',70),method:'fund-market-range'}];
  const link=market=>'/'+locale+'/research/?type=etf&amp;market='+market+'#instrument-directory';
  const overview=render('discount','',locale,funds);
  assert.equal(overview.match(/class="fund-guide"/g)?.length,2);
  assert.doesNotMatch(overview,/class="value-totals"|0 \/ 0|SYNTHETIC/);
  for(const market of ['TW','US']){
   assert.ok(overview.includes(link(market)));
   for(const mode of ['discount','bear','premium','bull','pending','closes','ai']){
    const html=render(mode,market,locale,funds);
    assert.ok(html.includes('class="fund-guide"')&&html.includes(link(market)),mode);
    assert.doesNotMatch(html,/class="value-card"|0 \/ 0|class="value-count"|class="qp-ai-evidence"|SYNTHETIC/);
   }
  }
  const mixed=render('discount','TW',locale,[...funds,...sample]);
  assert.match(mixed,/2330/);
  assert.doesNotMatch(mixed,/class="fund-guide"|0050/);
  assert.doesNotMatch(render('discount','TW',locale,[]),/class="fund-guide"/);
 });
}
test('ETF action preserves listing market, hides irrelevant ratios, and never suggests an empty selection',()=>{
 const etf=stock('TW','0050',70);
 const html=render('bear','TW','zh-hant',[etf],'&screenThreshold=31');
 assert.match(html,/目前篩選結果只有 ETF/);
 assert.doesNotMatch(html,/改看此市場的個股|折價率＝|尚未確認低估|待補收盤價|已比較 0|本期尚未配對|上市低倍數[^<]*→|class="value-coverage"|class="value-dates"/);
 const mixed=render('discount','TW','zh-hant',[stock('TW','2330',null),etf]);
 assert.match(mixed,/待補收盤價/);
 assert.doesNotMatch(mixed,/class="fund-guide"/);
});
test('ETF watchlist offers stocks only where available, with no private query in the directory link',()=>{
 const listings=[stock('TW','0050',77),stock('TW','2330',75)];
 const prior=globalThis.window;
 try{
  globalThis.window={location:{search:'?valueScreen=bear&screenMarket=TW&screenScope=watch&screenThreshold=31'}};
  const props={feed:null,locale:'zh-hant',day,usSession:sessions.US,batch:{day,marketSessions:sessions,listings,run:{savedAt:'2026-12-30T08:00Z'}},
   values:new Map(listings.map(x=>[x.market+':'+x.symbol,x])),catalogue:[],ranges:new Map(),held:new Set(),watch:new Set(['TW:0050']),initial:'bear',fallback:false};
  const html=renderToStaticMarkup(React.createElement(PortfolioValueScreen,props));
  assert.match(html,/改看此市場的個股/);
  assert.match(html,/href="\/zh-hant\/research\/\?type=etf&amp;market=TW#instrument-directory"/);
  assert.doesNotMatch(html,/0050|screenScope|class="value-card"|href="[^"]*2330/);
  assert.match(html,/>31%<\/option>/);
 }finally{
  if(prior===undefined)delete globalThis.window;else globalThis.window=prior;
 }
});

for(const lang of ['zh-hant','en','ja','ko','es']){
 test('UI-15 '+lang+' mixed coverage survives missing prices, ratios and an empty market',()=>{
  const feed={day,sessions,archived:true,rows:[]};
  const listings=[...sample,stock('TW','0050',null),stock('US','IVV',null)];
  for(const [mode,market] of [['closes','TW'],['closes','US'],['closes',''],['multiples','TW']]){
   const html=render(mode,market,lang,listings,'',feed);
   assert.doesNotMatch(html,/class="fund-guide"|0 \/ 0/);
   assert.match(html,/class="value-dates"/);
   if(lang==='zh-hant')assert.match(html,mode==='closes'?/尚無核對完成的共用收盤價/:/目前沒有同日且兩項比率齊全的資料/);
  }
  const empty=render('all','',lang,[stock('US','IVV',null)],'',feed);
  assert.equal(empty.match(/class="fund-guide"/g)?.length,1);
  assert.match(empty,/class="scope-empty"/);
  assert.doesNotMatch(empty,/0 \/ 0/);
 });
}
test('UI-15 empty exchange has one notice and a targeted recovery',()=>{
 const html=render('bear','TW','zh-hant',sample,'&screenVenue=TPEx&screenThreshold=31',{day,sessions,archived:true,rows:[]});
 assert.equal(html.match(/TPEx · 此範圍無已核對交易所資料/g)?.length,1);
 assert.match(html,/查看台股全部交易所/);
 assert.match(html,/研究日期 2026-12-30/);
 assert.match(html,/目標交易日/);
 assert.doesNotMatch(html,/0 \/ 0|資料不足 0|查看全部涵蓋股票/);
});

test('P1 discount cards show the stress outcome and exact threshold sensitivity',()=>{
 const html=render('discount','TW','zh-hant',[stock('TW','2330',62.5)],'&screenThreshold=31');
 for(const token of ['為何入選','37.50%','保守情境未達門檻','90.58','未附可逐項核對','價格試算'])assert.ok(html.includes(token),token);
 assert.equal((html.match(/class="qp-track"/g)||[]).length,3);
 const none=render('discount','TW','zh-hant',[stock('TW','2330',null)]);
 assert.doesNotMatch(none,/為何入選|class="qp-rationale"/);
});
test('P1 conservative, premium and bullish screens use the selected estimate',()=>{
 const low=render('bear','TW','zh-hant',[stock('TW','2330',62.5)],'&screenThreshold=30');
 assert.match(low,/保守 · 折價 30.56%/);
 const high=render('bull','TW','zh-hant',[stock('TW','2330',150)],'&screenThreshold=20');
 assert.match(high,/樂觀 · 溢價 20.00%/);
 assert.match(high,/高於約 TWD 125.00/);
});
