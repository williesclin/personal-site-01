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

// The report catalogue has five public locales. The rest of the public site uses English and Traditional Chinese.
export function memberPublicHref(locale, path) {
 const chosen = normalizeWorkspaceLocale(locale);
 const pathLocale = /^\/reports(?:\/|[?#]|$)/.test(path)?chosen:bilingualWorkspaceLocale(chosen);
 return `/${pathLocale}${path}`;
}

export function workspaceLocaleHref(current, locale) {
 const url = new URL(current);
 const untranslatedPath = url.pathname.replace(/^\/(en|ja|ko|es|zh-hant)(?=\/|$)/,'') || '/';
 url.pathname=memberPublicHref(locale,untranslatedPath);
 const pathLocale=url.pathname.split('/')[1];
 setWorkspaceLocaleQuery(url.searchParams,normalizeWorkspaceLocale(locale),pathLocale);
 return url.pathname+url.search+url.hash;
}
