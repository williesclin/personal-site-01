import {Globe} from 'lucide-react';
import {useEffect,useId,useRef} from 'react';
import {researchLanguageNames,researchLocaleTags} from './research-edition-public.mjs';

type Language=keyof typeof researchLanguageNames;
type Choice={language:Language;href:string};
type Props={locale:Language;label:string;choices:Choice[];reportChoices?:Choice[];reportLabel?:string};

export function LanguageMenu({locale,label,choices,reportChoices=[],reportLabel}:Props) {
 const menu=useRef<HTMLDetailsElement>(null);
 const reportHeading=useId();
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
   </span>:
   <a href={href} hrefLang={researchLocaleTags[language]} lang={researchLocaleTags[language]}>{researchLanguageNames[language]}</a>}
 </li>;
 const traditional=choices.filter(choice=>choice.language==='zh-hant');
 return <details ref={menu} className="public-language-menu" onKeyDown={event=>{
  if(event.key!=='Escape'||!event.currentTarget.open)return;
  event.preventDefault();
  event.stopPropagation();
  event.currentTarget.open=false;
  event.currentTarget.querySelector('summary')?.focus();
 }} onBlur={event=>{
  if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))event.currentTarget.open=false;
 }}>
  <summary aria-label={label}>
   <Globe size={16} aria-hidden="true"/>
   <span lang={researchLocaleTags[locale]}>{researchLanguageNames[locale]}</span>
   <span className="public-tools-arrow" aria-hidden="true">▾</span>
  </summary>
  <div className="public-language-panel">
   {reportChoices.length===0?<ul>{choices.map(item)}</ul>:<>
    <ul>{choices.filter(choice=>choice.language!=='zh-hant').map(item)}</ul>
    <div className="public-language-reports">
     <p id={reportHeading}>{reportLabel}</p>
     <ul aria-labelledby={reportHeading}>{reportChoices.map(item)}</ul>
    </div>
    {traditional.length>0&&<ul>{traditional.map(item)}</ul>}
   </>}
  </div>
 </details>;
}
