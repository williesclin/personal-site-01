import {Globe} from 'lucide-react';
import {useEffect,useRef} from 'react';
import {researchLanguageNames,researchLocaleTags} from './research-edition-public.mjs';
import {publicWords} from './public-locale-copy.mjs';

type Language=keyof typeof researchLanguageNames;
type Choice={language:Language;href?:string};
type Props={locale:Language;label:string;choices:Choice[]};

export function LanguageMenu({locale,label,choices}:Props) {
 const menu=useRef<HTMLDetailsElement>(null);
 const words=publicWords(locale);
 useEffect(()=>{
  function closeOutside(event:PointerEvent){
   const element=menu.current;
   if(element?.open&&event.target instanceof Node&&!element.contains(event.target)) element.open=false;
  }
  document.addEventListener('pointerdown',closeOutside);
  return ()=>document.removeEventListener('pointerdown',closeOutside);
 },[]);
 const item=({language,href}:Choice)=><li key={language}>
  {language===locale?
   <span lang={researchLocaleTags[language]} aria-current="true">
    {researchLanguageNames[language]} <span aria-hidden="true">✓</span>
   </span>:href?
   <a href={href} hrefLang={researchLocaleTags[language]} lang={researchLocaleTags[language]}>{researchLanguageNames[language]}</a>:
   <span aria-disabled="true">
    <span lang={researchLocaleTags[language]}>{researchLanguageNames[language]}</span>
    <small>{words('Translation pending','待翻譯')}</small>
   </span>}
 </li>;
 return <details ref={menu} className="public-language-menu" onKeyDown={event=>{
  if(event.key!=='Escape'||!event.currentTarget.open)return;
  event.preventDefault();
  event.stopPropagation();
  event.currentTarget.open=false;
  event.currentTarget.querySelector('summary')?.focus();
 }} onBlur={event=>{
  if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))event.currentTarget.open=false;
 }}>
  <summary aria-label={researchLanguageNames[locale]+' · '+label}>
   <Globe size={16} aria-hidden="true"/>
   <span lang={researchLocaleTags[locale]}>{researchLanguageNames[locale]}</span>
   <span className="public-tools-arrow" aria-hidden="true">▾</span>
  </summary>
  <div className="public-language-panel">
   <ul>{choices.map(item)}</ul>
  </div>
 </details>;
}
