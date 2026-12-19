import {publicPageLocales,publicRoute} from './public-content.mjs';
import {readResearchReportFilters,researchReportQuery} from './research-edition-public.mjs';
import {additionalPublicLanguages} from './public-locales.mjs';
import {baselinePublicLocale} from './public-language-coverage.mjs';
import {readOfficialSourceLanguage} from './official-news-language.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import {readFxSelection,writeFxSelection} from './market-fx.mjs';
// Only same-site known public pages can be post-login destinations.
export function safeReturnPath(value,locale='en'){
 if(typeof value!=='string'||value.length>600||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u0020]/.test(value))return null;
 const url=new URL(value,'https://quantpathlabs.com');const route=publicRoute(url.pathname);
 if(url.origin!=='https://quantpathlabs.com'||!route||url.hash)return null;
 if(route.page==='reports'||route.page.startsWith('reports/')){
  return `/${route.locale}/${route.page}/${researchReportQuery(readResearchReportFilters(url.search))}`;
 }
 const keys=['q','type','symbol','stock','case','symbols','period','benchmark','saved'];
 if(route.page==='study')keys.push('metric');
 if(route.page==='research')keys.push('market','page');
 if(route.page==='library')keys.push('topic');
 if(route.page==='news'||route.page.startsWith('news/'))keys.push('market','theme','from','to','group','scope','days','topic','newsTopic','offset','researchPage','reader','readerLocale');
 if(route.page.startsWith('assets/'))keys.push('days');
 if(route.page==='macro')keys.push('market','days','tz','scope');
 const params=new URLSearchParams();for(const key of keys)if(url.searchParams.has(key))params.set(key,url.searchParams.get(key).slice(0,120));
 if(route.page==='news'||route.page.startsWith('news/')){
  const language=readOfficialSourceLanguage(url.searchParams.get('sourceLanguage'));
  if(language)params.set('sourceLanguage',language);
 }
 if(route.page==='markets'||route.page==='assets/IAU')writeFxSelection(params,readFxSelection(url.search));
 const destinationLocale=additionalPublicLanguages.includes(route.locale)?route.locale
  :publicPageLocales(route.page).includes(locale)?locale:baselinePublicLocale(locale);
 return `/${destinationLocale}/${route.page}${route.page?'/':''}${params.size?'?'+params:''}`;
}
export function loginHref(locale,path,search='',view='login'){
 const destination=safeReturnPath(path+search,locale);
 return workspaceHref(locale,view==='signup'?'signup':'login',destination?new URLSearchParams({return:destination}):undefined);
}
