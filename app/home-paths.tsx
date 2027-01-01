import {homePaths} from './member-home.mjs';
import './home-paths.css';
export function HomePaths({locale,plan,positions,reviewCount,children}:{children?:React.ReactNode;locale:string;plan:string;positions:unknown[]|null;reviewCount?:number|null}){
 const {title,hint,links}=homePaths(locale,plan,positions,reviewCount);
 return <section className="qp-home" aria-labelledby="qp-home-title">
  <h2 id="qp-home-title">{title}</h2>
  {hint&&<p role="status">{hint}</p>}
  {children}
  <nav aria-label={title}>{links.map(([name,url])=><a key={url} href={url}>{name}</a>)}</nav>
 </section>;
}

export function PublicAlternatives({locale}:{locale:string}){
 const {links,title}=homePaths(locale,'free',[]);
 return <nav className="qp-alternatives" aria-label={title}>
  {links.slice(0,2).map(([name,url])=><a key={url} href={url}>{name} →</a>)}
 </nav>;
}
