import {hasTranslatedPublicPage} from './public-language-coverage.mjs';
import {researchPageLocales} from './research-edition-public.mjs';

export const workspaceLanguages = [
 {code:'en', label:'English', tag:'en'},
 {code:'ja', label:'日本語', tag:'ja'},
 {code:'ko', label:'한국어', tag:'ko'},
 {code:'es', label:'Español', tag:'es'},
 {code:'zh-hant', label:'繁體中文', tag:'zh-Hant'},
];

export const normalizeWorkspaceLocale = value => workspaceLanguages.find(language=>language.code===value)?.code ?? 'en';
export const bilingualWorkspaceLocale = locale => locale==='zh-hant'?'zh-hant':'en';
export const workspaceLanguageTag = locale => workspaceLanguages.find(language=>language.code===locale)?.tag ?? 'en';

export function readWorkspaceLocale(pathname, search, defaultLocale='en') {
 const preferred = new URLSearchParams(search).get('memberLang');
 if(workspaceLanguages.some(language=>language.code===preferred))return preferred;
 return normalizeWorkspaceLocale(pathname.match(/^\/(en|ja|ko|es|zh-hant)(?:\/|$)/)?.[1]??defaultLocale);
}

function setWorkspaceLocaleQuery(params, locale, pathLocale) {
 if(locale===pathLocale)params.delete('memberLang');
 else params.set('memberLang',locale);
}

/** @param {string} locale @param {string} view @param {URLSearchParams|string} [search] */
export function workspaceHref(locale, view, search) {
 const chosen = normalizeWorkspaceLocale(locale);
 const pathLocale = bilingualWorkspaceLocale(chosen);
 const params = new URLSearchParams(search);
 setWorkspaceLocaleQuery(params,chosen,pathLocale);
 return `/${pathLocale}/${params.size?`?${params}`:''}#${view}`;
}

/** Resolve the language of the same public resource, including when the requested translation is pending. */
export function memberPublicLocale(locale, path) {
 const chosen = normalizeWorkspaceLocale(locale);
 const page=path.split(/[?#]/,1)[0].replace(/^\/+|\/+$/g,'');
 const report=page==='reports'||page.startsWith('reports/');
 const translated=report?researchPageLocales(page).includes(chosen):hasTranslatedPublicPage(chosen,page);
 return translated?chosen:bilingualWorkspaceLocale(chosen);
}

export function memberPublicHref(locale, path) {
 return `/${memberPublicLocale(locale,path)}${path}`;
}

export function memberPublicLink(locale,path) {
 const language=memberPublicLocale(locale,path);
 return {href:`/${language}${path}`,hrefLang:workspaceLanguageTag(language)};
}

export function memberSecurityNewsLink(locale,market,symbol,group='official') {
 const query=new URLSearchParams({reader:'1',q:symbol,market,group});
 const section=group==='official'?'official-company-updates':'stock-articles';
 return memberPublicLink(locale,`/news/?${query}#${section}`);
}

export function workspaceLocaleHref(current, locale) {
 const url = new URL(current);
 const untranslatedPath = url.pathname.replace(/^\/(en|ja|ko|es|zh-hant)(?=\/|$)/,'') || '/';
 // The interactive workspace still loads from its two host locales.
 url.pathname=untranslatedPath==='/'?`/${bilingualWorkspaceLocale(locale)}/`:memberPublicHref(locale,untranslatedPath);
 const pathLocale=url.pathname.split('/')[1];
 setWorkspaceLocaleQuery(url.searchParams,normalizeWorkspaceLocale(locale),pathLocale);
 return url.pathname+url.search+url.hash;
}
