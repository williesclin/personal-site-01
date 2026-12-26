import React from 'react';
import {isWorkspaceHash} from '../app/member-access.mjs';
import {createRoot} from 'react-dom/client';
import App from '../app/page';
import {PublicSite} from '../app/public-site';
import {publicRoute} from '../app/public-content.mjs';
import {researchLocaleTags} from '../app/research-edition-public.mjs';
import '../app/public-site.css';
import '../app/globals.css';
function Entry(){const [hash,setHash]=React.useState(location.hash);React.useEffect(()=>{const change=()=>setHash(location.hash);window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);const route=publicRoute(location.pathname);const workspace=isWorkspaceHash(hash);React.useEffect(()=>{if(!workspace)document.documentElement.lang=route?researchLocaleTags[route.locale]:'en';},[workspace,route?.locale]);return workspace?<App initialLocale={route?.locale==='zh-hant'?'zh-hant':'en'}/>:route?<PublicSite path={location.pathname} search={location.search}/>:<main style={{padding:40}}><h1>Page not found / 找不到頁面</h1><a href='/en/'>Home / 首頁</a></main>;}
// This preview-only commit is excluded from the release.
// Exercise real CSS media queries and matchMedia on the same authenticated origin.
function previewViewport(){
 if (window.top!==window.self || !location.hostname.endsWith('.workers.dev'))return false;
 const current=new URL(location.href);
 const width=Number(current.searchParams.get('previewWidth'));
 const menu=document.createElement('nav');
 menu.setAttribute('aria-label','Preview viewport');
 menu.style.cssText='display:flex;gap:12px;flex-wrap:wrap;align-items:center;background:#152d39;color:white;padding:6px 14px;font:14px system-ui';
 menu.append('預覽');
 for(const size of [0,1366,390,320]){
  const a=document.createElement('a'),url=new URL(current);
  if(size)url.searchParams.set('previewWidth',String(size));else url.searchParams.delete('previewWidth');
  a.href=url.href;a.style.cssText='color:white;text-decoration:underline;padding:4px 8px';
  a.textContent=size?size+' px':'原始寬度';menu.append(a);
 }
 if(current.searchParams.get('valueScreen')){
  const a=document.createElement('a'),url=new URL(current);
  const demo=url.searchParams.has('emptyView');
  if(demo)url.searchParams.delete('emptyView');else url.searchParams.set('emptyView','1');
  a.href=url.href;a.style.color='white';a.textContent=demo?'空持倉模擬中 · 返回本人資料':'模擬空持倉';menu.append(a);
 }
 document.body.prepend(menu);
 if(![320,390,1366].includes(width))return false;
 const root=document.getElementById('root')!;
 const frame=document.createElement('iframe');
 frame.width=String(width);frame.height=width===320?'760':width===390?'844':'900';
 frame.title='QuantPath '+width+' px';
 frame.style.cssText='display:block;border:0;max-width:none;margin:8px auto;background:white';
 root.replaceChildren(frame);
 const win=frame.contentWindow!,doc=win.document;
 doc.open();doc.close();
 win.history.replaceState(null,'',current.href);
 doc.documentElement.lang=document.documentElement.lang;
 const base=doc.createElement('base');base.target='_top';doc.head.append(base);
 for(const sheet of document.querySelectorAll('link[rel=stylesheet],style'))doc.head.append(sheet.cloneNode(true));
 const mount=doc.createElement('div');mount.id='root';doc.body.append(mount);
 const script=doc.createElement('script');script.type='module';script.src=import.meta.url;doc.body.append(script);
 return true;
}
if(!previewViewport())createRoot(document.getElementById('root')!).render(<Entry/>);

import {installAnalytics} from './analytics-browser.mjs';
if(!location.hostname.endsWith('.workers.dev'))installAnalytics(import.meta.env.VITE_GA4_MEASUREMENT_ID);
