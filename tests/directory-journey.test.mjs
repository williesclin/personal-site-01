import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import React from 'react';
import {publicLanguages} from '../app/public-locales.mjs';
import {listingRows} from '../app/world-listings.mjs';

const requireApp=createRequire(new URL('../app/world-directory.tsx',import.meta.url));
const code=ts.transpileModule(readFileSync(new URL('../app/world-directory.tsx',import.meta.url),'utf8'),{
 compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;

// Render actual controls, then replay their handlers against a fresh URL per interaction.
function screen(locale,query){
 const url=new URL('/'+locale+'/research/?'+query+'#instrument-directory','https://example.org');
 const window={location:url,dispatchEvent(){}};
 const history={replaceState(_,title,href){url.href=new URL(href,url).href}};
 const load=name=>name==='react'?{...React,useEffect(){},useState:init=>[init(),()=>{}]}:
  name.endsWith('.css')?{}:name.endsWith('/scope.mjs')?{readingPublicLocale:()=>locale}:requireApp(name);
 const api={};
 new Function('require','exports','window','location','history',code)(load,api,window,url,history);
 const root=api.WorldDirectory({locale});
 const controls=[];
 function walk(child){
  if(!React.isValidElement(child))return;
  if(['button','a','select'].includes(child.type))controls.push(child.props);
  React.Children.forEach(child.props.children,walk);
 }
 walk(root);
 return {html:renderToStaticMarkup(root),controls,url,click(label){
  const button=controls.find(x=>x.onClick&&renderToStaticMarkup(x.children).includes(label));
  assert.ok(button,label);button.onClick();return screen(locale,url.search.slice(1));
 }};
}
for(const locale of publicLanguages){
 test(locale+' distinguishes missing ETF coverage from no match and preserves search',()=>{
  for(const market of ['EU','JP','KR']){
   if(listingRows({market,type:'etf'}).length)continue;
   const empty=screen(locale,'market='+market+'&type=etf');
   assert.match(empty.html,/class="world-empty"/);
   const actions=empty.controls.filter(c=>c.onClick);
   assert.equal(actions.length,2);
   for(const action of actions){
    action.onClick();
    const p=empty.url.searchParams;
    assert.ok(listingRows({market:p.get('market')||'',type:p.get('type')}).length);
   }
  }
  const ivv=screen(locale,'market=JP&type=etf&q=IVV');
  const result=ivv.click('ETF');
  assert.equal(result.url.searchParams.get('q'),'IVV');
  assert.equal(result.url.searchParams.get('type'),'etf');
  assert.equal(result.url.searchParams.has('market'),false);
  assert.match(result.html,/<strong>IVV<\/strong>/);
  assert.doesNotMatch(result.html,/world-available/);
  const skip=screen(locale,'market=TW&type=etf&q=not-a-real-code');
  assert.doesNotMatch(skip.html,/ETF[^<]*<\/p>/);
  const reset=skip.click('(');
  assert.equal(reset.url.searchParams.get('market'),'TW');
  assert.equal(reset.url.searchParams.get('type'),'etf');
  assert.match(reset.html,/>0050</);
 });
 test(locale+' keeps both ASML listings when opening and closing either, respects scoped deep links',()=>{
  const all=screen(locale,'q=ASML&type=stock');
  const pair=all.controls.filter(c=>c.href?.includes('symbol=ASML'));
  assert.equal(pair.length,2);
  for(const link of pair){
   const params=new URL(link.href,all.url).searchParams;
   const detail=screen(locale,params.toString());
   assert.match(detail.html,/class="world-focus"/);
   assert.equal((detail.html.match(/aria-current="true"/g)||[]).length,1);
   assert.equal(detail.html.includes('326.673')||detail.html.includes('32.6673')||detail.html.includes('32,6673'),true);
   assert.equal(detail.html.includes('USD.</p>'),params.get('market')==='US');
   const close=detail.controls.find(c=>c.onClick);
   close.onClick();
   assert.equal(detail.url.searchParams.toString(),'q=ASML&type=stock');
   params.delete('listMarket');
   const direct=screen(locale,params.toString());
   direct.controls.find(c=>c.onClick).onClick();
   assert.equal(direct.url.searchParams.get('market'),params.get('market'));
  }
 });
 test(locale+' preserves the page and flags fallback language',()=>{
  const page=screen(locale,'type=stock&page=7');
  const later=page.controls.find(c=>c.href?.includes('symbol='));
  assert.ok(later);
  const detail=screen(locale,new URL(later.href,page.url).searchParams.toString());
  assert.match(detail.html,/class="world-focus"/);
  detail.controls.find(c=>c.onClick).onClick();
  assert.equal(detail.url.searchParams.get('page'),'7');
  assert.equal(detail.url.searchParams.has('market'),false);
  const profile=screen(locale,'market=TW&q=2317');
  assert.equal(profile.html.includes('world-language'),['ja','ko','es'].includes(locale));
 });
}
test('Taiwan 50 fund names match their destination headings in each language',()=>{
 for(const locale of publicLanguages){
  const funds=screen(locale,'market=TW&type=etf');
  for(const symbol of ['0050','006208']){
   const path='../cloudflare-dist/client/'+locale+'/assets/'+symbol+'/index.html';
   const heading=readFileSync(new URL(path,import.meta.url),'utf8').match(/<h1[^>]*>(.*?)<\/h1>/s)[1].replace(/<[^>]*>/g,'').trim();
   assert.ok(heading.startsWith(symbol+' '));
   assert.ok(funds.html.includes('<span>'+heading.slice(symbol.length+1)+'</span>'),locale+' '+symbol);
  }
 }
 for(const query of ['元大台灣50','Yuanta Taiwan 50','富邦台50','Fubon Taiwan 50']){
  assert.equal(listingRows({market:'TW',type:'etf',query}).length,1);
 }
});
