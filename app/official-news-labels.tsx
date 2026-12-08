import React from 'react';
import {publicWords} from './public-locale-copy.mjs';
import {researchLanguageNames} from './research-edition-public.mjs';

const sourceLanguages = {
 'zh-Hant':['Traditional Chinese','繁體中文'],
 en:['English','英文'],
 ja:['Japanese','日文'],
 ko:['Korean','韓文'],
} as const;

export function OfficialNewsSourceLanguageFilter({locale,value,onChange}:{
 locale:string; value:string; onChange:(value:string)=>void;
}) {
 const t=publicWords(locale);
 return <label className="official-source-language-filter">
  {t('Original language','原文語言')}
  <select name="sourceLanguage" value={value} onChange={event=>onChange(event.target.value)}>
   <option value="">{t('All original languages','全部原文語言')}</option>
   <option value="zh-hant">{t('Original Chinese','中文原文')}</option>
   <option value="en">{t('Original English','英文原文')}</option>
  </select>
 </label>;
}

export function OfficialNewsLanguageLabels({locale,originalLanguage,status}:{
 locale:string; originalLanguage?:string|null; status?:string|null;
}) {
 const zh=locale==='zh-hant';
 const t=publicWords(locale);
 const names=Object.hasOwn(sourceLanguages,originalLanguage??'')?
  sourceLanguages[originalLanguage as keyof typeof sourceLanguages]:null;
 const labels=Object.hasOwn(researchLanguageNames,originalLanguage==='zh-Hant'?'zh-hant':originalLanguage??'');
 const translated=locale!=='en'&&!zh;
 return <>
  {names&&<span>{translated?t('Publication language'):zh?'原文':'Source'} · {translated&&labels?
   researchLanguageNames[originalLanguage==='zh-Hant'?'zh-hant':originalLanguage as keyof typeof researchLanguageNames]:names[zh?1:0]}</span>}
  {status==='pending'&&<span className="news-translation-pending">{t('Translation pending review','譯文待核對')}</span>}
 </>;
}
