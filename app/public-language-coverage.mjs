import {additionalPublicLanguages,basePublicLocale,hasPublicTranslation,publicLanguages} from './public-locales.mjs';

export {basePublicLocale as baselinePublicLocale,publicLanguages as supportedPublicLocales};

export function hasTranslatedPublicPage(locale,page) {
 return additionalPublicLanguages.includes(locale) && hasPublicTranslation(locale,page);
}

// Only use a new locale for a page with authored content. Legacy pages use the
// equivalent English destination, with the original query and fragment.
export function publicContentLocale(locale, path = '/') {
 const page = path.split(/[?#]/, 1)[0].replace(/^\/+|\/+$/g, '');
 const available = hasTranslatedPublicPage(locale,page) ||
  publicLanguages.includes(locale) && page === 'reports';
 return available ? locale : basePublicLocale(locale);
}

export function publicContentHref(locale, path = '/') {
 return `/${publicContentLocale(locale,path)}${path}`;
}
