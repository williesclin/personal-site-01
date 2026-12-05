import {researchLanguageNames,researchLocaleTags} from './research-edition-public.mjs';

export function PublicLinkLanguage({locale,language}:{locale:string;language:keyof typeof researchLanguageNames}) {
 return language===locale?null:
  <small className="public-link-language" lang={researchLocaleTags[language]}>{researchLanguageNames[language]}</small>;
}
