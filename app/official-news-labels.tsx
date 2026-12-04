import React from 'react';

const sourceLanguages = {
 'zh-Hant':['Traditional Chinese','繁體中文'],
 en:['English','英文'],
 ja:['Japanese','日文'],
 ko:['Korean','韓文'],
} as const;

export function OfficialNewsLanguageLabels({locale,originalLanguage,status}:{
 locale:string; originalLanguage?:string|null; status?:string|null;
}) {
 const zh=locale==='zh-hant';
 const names=Object.hasOwn(sourceLanguages,originalLanguage??'')?
  sourceLanguages[originalLanguage as keyof typeof sourceLanguages]:null;
 return <>
  {names&&<span>{zh?'原文':'Source'} · {names[zh?1:0]}</span>}
  {status==='pending'&&<span className="news-translation-pending">{zh?'譯文待核對':'Translation pending review'}</span>}
 </>;
}
