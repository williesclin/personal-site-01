import {screenAccess} from './screen-access.mjs';
import {readingLinks} from './reading-links.mjs';
import './reading-links.css';
const copy:Record<string,string[]>={
 'zh-hant':['官方公告','編輯文章','研究報告','會員日報','延伸閱讀'],
 en:['Filings','Articles','Reports','Member daily','Explore research'],
 ja:['公式発表','投資記事','レポート','会員日報','関連資料'],
 ko:['공식 발표','투자 글','보고서','회원 일보','관련 자료'],
 es:['Anuncios','Artículos','Informes','Diario de miembros','Más lecturas']
};
export function ReadingLinks({locale}:{locale:string}){
 const t=copy[locale]||copy.en;
 const dest=readingLinks(locale,typeof location==='undefined'?'':location.pathname,typeof location==='undefined'?'':location.search);
 return <><nav className="qp-reading" aria-label={t[4]}>{dest.map((href,i)=><a key={href} aria-current={i===2?"page":undefined} href={href}>{t[i]}</a>)}</nav><p className="reading-access">{screenAccess(locale)[3]} · {screenAccess(locale)[0]}</p></>;
}
