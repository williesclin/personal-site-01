import React from 'react';
import {isWorkspaceHash} from '../app/member-access.mjs';
import {createRoot} from 'react-dom/client';
import {publicRoute} from '../app/public-content.mjs';
import {researchLocaleTags} from '../app/research-edition-public.mjs';
import '../app/public-site.css';
import '../app/globals.css';
const WorkspaceApp=React.lazy(()=>import('../app/page'));
const PublicSite=React.lazy(()=>import('../app/public-site').then(module=>({default:module.PublicSite})));
const Loading=()=> <main className="route-loading" aria-busy="true" aria-live="polite">Loading… / 載入中…</main>;
function Entry(){const [hash,setHash]=React.useState(location.hash);React.useEffect(()=>{const change=()=>setHash(location.hash);window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change)},[]);const route=publicRoute(location.pathname);const workspace=isWorkspaceHash(hash);React.useEffect(()=>{if(!workspace)document.documentElement.lang=route?researchLocaleTags[route.locale]:'en';},[workspace,route?.locale]);if(!workspace&&!route)return <main style={{padding:40}}><h1>Page not found / 找不到頁面</h1><a href='/en/'>Home / 首頁</a></main>;return <React.Suspense fallback={<Loading/>}>{workspace?<WorkspaceApp initialLocale={route?.locale==='zh-hant'?'zh-hant':'en'}/>:<PublicSite path={location.pathname}/>}</React.Suspense>;}
createRoot(document.getElementById('root')!).render(<Entry/>);

import {installAnalytics} from './analytics-browser.mjs';
installAnalytics(import.meta.env.VITE_GA4_MEASUREMENT_ID);
