import {messages} from './messages.mjs';
import {publicText as supplementalPublicText} from '../public-locale-copy.mjs';
import {publicRoute} from '../public-content.mjs';
import {isWorkspaceHash} from '../member-access.mjs';

const languageColumn = {ja:0, ko:1, es:2};
let renderLocale;

export function withPublicLocale(locale, render) {
 const previous = renderLocale;
 renderLocale = locale;
 try {
  return render();
 } finally {
  renderLocale = previous;
 }
}

export function activePublicLocale() {
 if (renderLocale !== undefined) return renderLocale;
 if (typeof window === 'undefined'||isWorkspaceHash(window.location.hash)) return 'en';
 const path = window.location.pathname;
 const match = /^\/(ja|ko|es)(?:\/|$)/.exec(path);
 if (!match || /^\/(ja|ko|es)\/reports(?:\/|$)/.test(path)) return 'en';
 return match[1];
}

export function readingPublicLocale(base) {
 return base==='zh-hant'?base:activePublicLocale();
}

export function publicText(locale, value) {
 const column = languageColumn[locale];
 if (column === undefined || typeof value !== 'string') return value;
 const label = value.trim().replace(/\s*[↗→↓]$/,'');
 const translated = (Object.hasOwn(messages,label) && messages[label][column]) || supplementalPublicText(locale,label);
 if (translated!==label) return value.replace(label,()=>translated);
 if (value.includes(' · ')) return value.split(' · ').map(part=>publicText(locale,part)).join(' · ');
 return value;
}

export function localizedPublicHref(locale, href) {
 if (languageColumn[locale] === undefined || typeof href !== 'string') return href;
 const match = /^\/en(\/[^?#]*)([?#].*)?$/.exec(href);
 if (!match) return href;
 const anchor = href.indexOf('#');
 if (anchor!==-1 && isWorkspaceHash(href.slice(anchor))) return href;
 const localized = '/' + locale + match[1];
 if (publicRoute(localized)) return localized+(match[2]??'');
 if (!/^\/news\/[^/]+\/$/.test(match[1]) || !match[2]?.startsWith('?')) return href;
 const target = new URL(href,'https://quantpathlabs.com');
 const reader = target.searchParams.get('reader');
 if (reader!=='overview' && reader!=='1') return href;
 target.searchParams.set('readerLocale',locale);
 return target.pathname+target.search+target.hash;
}
