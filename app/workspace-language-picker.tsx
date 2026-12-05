import {workspaceLanguages} from './workspace-locale.mjs';

export function WorkspaceLanguagePicker({locale,onChange,label}:{
 locale:string;onChange:(language:string)=>void;label:string;
}) {
 return <select className="btn workspace-language" aria-label={label} value={locale}
  onChange={event=>onChange(event.target.value)}>
  {workspaceLanguages.map(language=><option key={language.code} value={language.code} lang={language.tag}>{language.label}</option>)}
 </select>;
}
