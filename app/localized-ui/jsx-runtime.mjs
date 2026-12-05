import {Fragment, jsx as reactJsx, jsxs as reactJsxs} from 'react/jsx-runtime';
import {activePublicLocale, localizedPublicHref, publicText} from './scope.mjs';

export {Fragment};

const labels = ['alt','title','aria-label','placeholder'];
const plainTextTags = new Set(['script','style','pre','code','kbd']);

function translateChildren(locale, children) {
 if (typeof children === 'string') return publicText(locale,children);
 if (Array.isArray(children)) return children.map(child=>translateChildren(locale,child));
 return children;
}

function localizedAttributes(tag, attributes, locale) {
 const translated = {...attributes};
 if (!attributes.lang) {
  for (const label of labels) {
   if (typeof attributes[label] === 'string') translated[label] = publicText(locale,attributes[label]);
  }
  translated.children = translateChildren(locale,attributes.children);
 }
 if (tag === 'a' && !attributes.hrefLang) {
  translated.href = localizedPublicHref(locale,attributes.href);
  if (typeof translated.href==='string'&&translated.href.startsWith('/en/')) translated.hrefLang='en';
 }
 if (tag === 'form') translated.action = localizedPublicHref(locale,attributes.action);
 return translated;
}

function localize(type, props, key, multiple) {
 const render = multiple ? reactJsxs : reactJsx;
 const locale = activePublicLocale();
 if (locale === 'en' || locale === 'zh-hant' || typeof type !== 'string' || plainTextTags.has(type) ||
     (!props.href && !props.action && !labels.some(label=>typeof props[label]==='string') &&
      typeof props.children !== 'string' && !Array.isArray(props.children))) {
  return render(type,props,key);
 }
 return render(type,localizedAttributes(type,props,locale),key);
}

export const jsx = (type,props,key)=>localize(type,props,key,false);
export const jsxs = (type,props,key)=>localize(type,props,key,true);
