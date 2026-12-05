import {publicRoute} from './public-content.mjs';
import {readResearchReportFilters,researchReportQuery} from './research-edition-public.mjs';
// Only same-site known public pages can be post-login destinations.
export function safeReturnPath(value,locale='en'){
 if(typeof value!=='string'||value.length>600||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020]/.test(value))return null;
 const url=new URL(value,'https://quantpathlabs.com');const route=publicRoute(url.pathname);
 if(url.origin!=='https://quantpathlabs.com'||!route||url.hash)return null;
 if(route.page==='reports'||route.page.startsWith('reports/')){
  return `/${route.locale}/${route.page}/${researchReportQuery(readResearchReportFilters(url.search))}`;
 }
 const keys=['q','type','symbol','stock','case','symbols','period','benchmark','saved'];
 if(route.page==='news'||route.page.startsWith('news/'))keys.push('market','theme','from','to','group','scope','days','topic','offset','researchPage','reader');
 if(route.page.startsWith('assets/'))keys.push('days');
 if(route.page==='macro')keys.push('market','days','tz','scope');
 const params=new URLSearchParams();for(const key of keys)if(url.searchParams.has(key))params.set(key,url.searchParams.get(key).slice(0,120));
 return `/${locale==='zh-hant'?'zh-hant':'en'}/${route.page}${route.page?'/':''}${params.size?'?'+params:''}`;
}
export function loginHref(locale,path,search='',view='login'){
 const destination=safeReturnPath(path+search,locale);
 return `/${locale==='zh-hant'?'zh-hant':'en'}/${destination?'?return='+encodeURIComponent(destination):''}#${view==='signup'?'signup':'login'}`;
}
