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
import {installAnalytics} from './analytics-browser.mjs';
const root = createRoot(document.getElementById('root')!);
// The static local build has its own read-only data adapter and no analytics.
if (import.meta.env.MODE === 'member-preview') {
  void import('../app/member-desk/local-entry').then(({LocalMemberEntry}) => root.render(<LocalMemberEntry/>));
} else {
  root.render(<Entry/>);
  installAnalytics(import.meta.env.VITE_GA4_MEASUREMENT_ID);
}
