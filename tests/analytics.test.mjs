import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker,{periods,collect,shift} from '../cloudflare/analytics-collector.mjs';
import {safeAttribution,safeView,installAnalytics} from '../cloudflare/analytics-browser.mjs';
import {calendarAnalyticsEvent,calendarEventNames,calendarInteractionName} from '../app/calendar-analytics.mjs';
test('Taipei yesterday and disjoint weeks across month boundary',()=>{
 assert.deepEqual(periods(new Date('2026-09-30T23:15:00Z'),'Asia/Taipei'),{yesterday:['2026-09-30','2026-09-30'],last7:['2026-09-24','2026-09-30'],previous7:['2026-09-17','2026-09-23']});
 assert.equal(shift('2024-03-01',-1),'2024-02-29');
});
test('private and arbitrary fragments never become analytics names',()=>{
 for(const value of ['#access_token=secret','#login','#admin','#lab','#records?email=a@b.com'])assert.equal(safeView(value),null);
 assert.equal(safeView('#analysis'),'analysis');assert.equal(safeView(''),'home');
 assert.equal(safeView('#stock-articles','/zh-hant/news/'),'public/zh-hant/news');
 assert.equal(safeView('#event-sec-2026','/en/news/'),'public/en/news');
 assert.equal(safeView('#asset-updates','/zh-hant/assets/006208/'),'public/zh-hant/asset-profile');
 assert.equal(safeView('#analytics-preferences','/zh-hant/about/'),'public/zh-hant/about');
 assert.equal(safeView('#access_token=secret','/en/news/'),null);
});
test('supported calendar anchors normalize to a public page name only on their matching page',()=>{
 const anchors=[
  ['#calendar','/zh-hant/macro/','public/zh-hant/macro'],
  ['#issuer-calendar','/zh-hant/macro/','public/zh-hant/macro'],
  ['#market-event-tw-006208-2026-11-payment','/zh-hant/macro/','public/zh-hant/macro'],
  ['#distribution-kr-005930-2026-11','/en/macro/','public/en/macro'],
  ['#asset-dividends','/zh-hant/assets/006208/','public/zh-hant/asset-profile'],
  ['#asset-calendar','/zh-hant/assets/006208/','public/zh-hant/asset-profile'],
  ['#article-calendar','/en/news/0050-006208-entry-watch-december-2026/','public/en/news/0050-006208-entry-watch-december-2026'],
 ];
 for(const [hash,path,routed] of anchors)assert.equal(safeView(hash,path),routed);
 for(const [hash,path] of [
  ['#market-event-tw-006208-2026-11-payment','/zh-hant/'],
  ['#distribution-kr-005930-2026-11','/en/assets/005930/'],
  ['#market-event-tw-payment?account=private','/zh-hant/macro/'],
  ['#market-event-%20secret','/zh-hant/macro/'],
  ['#asset-dividends','/zh-hant/macro/'],
  ['#article-calendar','/en/news/articles/'],
 ])assert.equal(safeView(hash,path),null);
});
test('calendar interaction fields keep bounded values and ignore extraneous data',()=>{
 const action={action:'filter',surface:'calendar',field:'market',market:'US',type:'dividend',range:10,symbol:'006208',url:'https://example.com/private',scope:'mine'};
 assert.deepEqual(calendarAnalyticsEvent(action),{name:'qpl_calendar_filter',fields:{
  calendar_surface:'calendar',calendar_filter:'market',calendar_market:'US',calendar_type:'dividend',calendar_range:10,
 }});
 assert.deepEqual(calendarAnalyticsEvent({...action,type:'symbol',market:'MY_ACCOUNT',range:'30'}),{name:'qpl_calendar_filter',fields:{
  calendar_surface:'calendar',calendar_filter:'market',
 }});
 assert.equal(calendarAnalyticsEvent({...action,action:'__proto__'}),null);
 assert.equal(calendarAnalyticsEvent({...action,field:'account-id'}),null);
 assert.equal(calendarAnalyticsEvent({...action,surface:'private'}),null);
});
test('attribution keeps only approved campaigns and public referrer origins',()=>{
 const query='?q=private@example.com&utm_source=threads&utm_medium=social&utm_campaign=qpl-daily-20261205&utm_content=private';
 assert.deepEqual(safeAttribution(query,'https://www.google.com.tw/search?q=private'),{
  campaign:'utm_source=threads&utm_medium=social&utm_campaign=qpl-daily-20261205',pageReferrer:'https://www.google.com.tw/',
 });
 assert.deepEqual(safeAttribution('?utm_source=threads&utm_medium=social&utm_campaign=private','https://google.com.private.example.net/path'),{
  campaign:'',pageReferrer:'',
 });
});
test('missing measurement ID does not access browser or load analytics',()=>{installAnalytics(undefined);});
test('collector disabled by default; missing config never returns fake zeros',async()=>{
 assert.deepEqual(await collect({}),{status:'disabled'});
 await assert.rejects(collect({ANALYTICS_ENABLED:'true'}),/configuration_required/);
});
test('report endpoint denies anonymous, short secrets and other methods',async()=>{
 assert.equal((await worker.fetch(new Request('https://x/reports/latest'),{})).status,401);
 const token='a'.repeat(40),env={REPORT_READ_TOKEN:token};
 assert.equal((await worker.fetch(new Request('https://x/reports/latest',{headers:{Authorization:'Bearer wrong'}}),env)).status,401);
 assert.equal((await worker.fetch(new Request('https://x/reports/latest',{method:'POST',headers:{Authorization:'Bearer '+token}}),env)).status,405);
 assert.equal((await worker.fetch(new Request('https://x/reports/latest',{headers:{Authorization:'Bearer '+token}}),env)).status,503);
});
test('partial API failure is null, not zero; totals queried separately; GSC timezone preserved',async()=>{
 const calls=[],saved=new Map();
 const env={ANALYTICS_ENABLED:'true',GA4_PROPERTY_ID:'123',GA4_TIMEZONE:'Asia/Taipei',GSC_SITE_URL:'sc-domain:quantpathlabs.com',GOOGLE_SERVICE_ACCOUNT_JSON:'{}',REPORTS:{put:async(k,v)=>saved.set(k,v)}};
 const send=async(url,options)=>{const body=JSON.parse(options.body);calls.push({url,body});return url.includes('searchAnalytics')?new Response('{}',{status:403}):Response.json({rows:[],rowCount:0});};
 const result=await collect(env,new Date('2026-09-30T23:15:00Z'),send,async()=> 'test-token');
 assert.equal(result.status,'partial');assert.equal(calls.length,11);
 assert.deepEqual(calls[0].body.dimensions,[]);assert.deepEqual(calls[1].body.dimensions,[]);
 const report=JSON.parse(saved.get('latest.json'));
 assert.equal(report.sections.gsc_date.data,null);assert.equal(report.sections.ga4_yesterday.status,'ok');
 assert.deepEqual(report.gsc_requested_period,['2026-09-14','2026-09-27']);
 assert.equal(calls[4].body.dimensions[0].name,'pagePath');
 assert.equal(calls[0].body.dimensionFilter.filter.fieldName,'hostName');
 const calendar=calls.find(({body})=>body.metrics?.[0]?.name==='eventCount').body;
 assert.deepEqual(calendar.dimensions,[{name:'date'},{name:'eventName'}]);
 assert.deepEqual(calendar.dateRanges,[{startDate:'2026-09-17',endDate:'2026-09-30'}]);
 assert.deepEqual(calendar.dimensionFilter.andGroup.expressions,[
  calls[0].body.dimensionFilter,
  {filter:{fieldName:'eventName',inListFilter:{values:calendarEventNames}}},
 ]);
 assert.equal(report.sections.ga4_calendar_events_14d.status,'ok');
});
test('auth failure never leaves yesterday success as latest',async()=>{
 let pending;const saved=new Map();const env={ANALYTICS_ENABLED:'true',REPORTS:{put:async(k,v)=>saved.set(k,v)}};
 await worker.scheduled({},env,{waitUntil:p=>pending=p});
 await assert.rejects(pending,/Analytics collection failed/);
 assert.equal(JSON.parse(saved.get('latest.json')).status,'failed');
});
test('analytics preferences follow the public page language and can close without changing consent',()=>{
 const original=Object.fromEntries(['window','document','location','localStorage'].map(k=>[k,globalThis[k]]));
 try {
  for(const [locale,title,close] of [
   ['en','Analytics preferences','Close'],['ja','アクセス解析の設定','閉じる'],
   ['ko','사이트 분석 설정','닫기'],['es','Preferencias de analítica','Cerrar'],['zh-hant','網站分析偏好','關閉'],
  ]){
   const nodes=[];
   const element=()=>({style:{},children:[],append(...items){this.children.push(...items);},showModal(){this.open=true;},close(){this.open=false;}});
   globalThis.window={addEventListener(){}};
   globalThis.location={hostname:'quantpathlabs.com',pathname:`/${locale}/methodology/`,search:'',hash:''};
   globalThis.localStorage={getItem:()=>null,setItem:()=>assert.fail('Closing modified consent')};
   globalThis.document={referrer:'',createElement:element,head:{appendChild:()=>assert.fail('Google Analytics loaded without consent')},body:{append:(...items)=>nodes.push(...items)}};
   installAnalytics('G-TEST');
   const [footer,dialog]=nodes;
   assert.equal(footer.children[0].textContent,title);
   assert.equal(dialog.ariaLabel,title);
   footer.children[0].onclick();
   dialog.children.find(node=>node.textContent===close).onclick();
   assert.equal(dialog.open,false);
  }
 } finally {Object.assign(globalThis,original);}
});

test('consent defers Google script and sanitized pageview until allowed route',()=>{
 const original=Object.fromEntries(['window','document','location','localStorage'].map(k=>[k,globalThis[k]]));
 try {
  const listeners={},scripts=[],nodes=[],storage=new Map(),reloads=[];
  const element=tag=>({tag,style:{},children:[],append(...items){this.children.push(...items);},showModal(){this.open=true;},close(){this.open=false;}});
  globalThis.window={addEventListener:(k,fn)=>listeners[k]=fn};
  globalThis.location={hostname:'quantpathlabs.com',origin:'https://quantpathlabs.com',pathname:'/en/search/',search:'?q=private@example.com',hash:'#login',reload(){reloads.push(true);}};
  globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
  globalThis.document={referrer:'https://www.google.com/search?q=private',createElement:element,head:{appendChild:x=>scripts.push(x)},body:{append:(...items)=>nodes.push(...items)}};
  installAnalytics('G-TEST');assert.equal(scripts.length,0);
  const [footer,preferences]=nodes;
  assert.equal(footer.tag,'footer');
  assert.equal(footer.children[0].id,'analytics-preferences');
  footer.children[0].onclick();assert.equal(preferences.open,true);
  listeners['qpl-analytics-follow-succeeded']();
  nodes[1].children.find(x=>x.textContent==='Allow').onclick(); // explicit opt-in while on login
  assert.equal(scripts.length,0);
  assert.equal(window.dataLayer.filter(x=>x[1]==='page_view').length,0);
  location.hash='';listeners.hashchange();
  assert.equal(scripts.length,1);
  const views=window.dataLayer.filter(x=>x[1]==='page_view');assert.equal(views.length,1);
  assert.equal(views[0][2].page_location,'https://quantpathlabs.com/analytics-view/public/en/search');
  assert.equal(views[0][2].page_referrer,'https://www.google.com/');
  listeners.hashchange();assert.equal(window.dataLayer.filter(x=>x[1]==='page_view').length,1);
  location.pathname='/zh-hant/news/';location.hash='#news-search';location.search='';listeners.hashchange();
  listeners['qpl-analytics-news-search']();
  location.pathname='/zh-hant/news/0050-006208-entry-watch-december-2026/';
  location.hash='#news-article-sources';listeners.hashchange();
  location.pathname='/zh-hant/assets/006208/';location.hash='#asset-updates';listeners.hashchange();
  listeners['qpl-analytics-follow-succeeded']();
  const funnel=()=>window.dataLayer.filter(x=>x[0]==='event' && x[1]!=='page_view');
  assert.deepEqual(funnel().map(x=>x[1]),['qpl_search','qpl_search','qpl_article_view','qpl_asset_view','qpl_follow_success']);
  assert.equal(funnel()[0][2].search_scope,'site');
  assert.equal(funnel()[1][2].search_scope,'news');
  assert.equal(funnel()[4][2].site_locale,'zh-hant');
  assert.equal(funnel()[4][2].page_location,'https://quantpathlabs.com/analytics-view/public/zh-hant/asset-profile');
  location.pathname='/zh-hant/macro/';
  location.hash='#market-event-tw-006208-2026-11-payment';
  location.search='?market=TW&type=dividend&days=10&symbol=006208';
  listeners.hashchange();
  listeners[calendarInteractionName]({detail:{action:'source',surface:'calendar',market:'TW',type:'payment',range:10,symbol:'006208',url:'https://example.com/private'}});
  assert.deepEqual(funnel().slice(5).map(x=>x[1]),['qpl_calendar_view','qpl_calendar_official_source']);
  assert.equal(funnel()[6][2].page_location,'https://quantpathlabs.com/analytics-view/public/zh-hant/macro');
  assert.equal(funnel()[6][2].calendar_market,'TW');
  assert.equal(funnel()[6][2].calendar_type,'payment');
  location.hash='#calendar';listeners['qpl-search-change']();
  assert.equal(funnel().length,7);
  location.search='?scope=mine';
  listeners[calendarInteractionName]({detail:{action:'filter',surface:'calendar',field:'market',market:'US'}});
  assert.equal(funnel().length,7);
  assert.doesNotMatch(JSON.stringify(window.dataLayer),/private|[?&]q=/);
  assert.doesNotMatch(JSON.stringify(funnel().slice(5)),/006208|[?&](?:market|type|scope|days|symbol)=/);
  listeners.storage({key:'qpl-analytics-consent-v1',newValue:'no'});
  assert.equal(window['ga-disable-G-TEST'],true);
  assert.equal(reloads.length,1);
  listeners['qpl-analytics-follow-succeeded']();
  assert.equal(funnel().length,7);
 } finally {for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
});
