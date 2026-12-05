import {newsReferenceHeadings} from './news-reference-visuals.mjs';
import type {publishedNews} from './news-articles.mjs';

type Article=(typeof publishedNews)[number];
type ValuationTable={rows:string[][]};

export function ReferenceEvidenceFigure({item, original}:{item:Article;original:string}) {
 const content=item['zh-hant'];
 const table=('valuationTable' in content ? content.valuationTable : undefined) as ValuationTable|undefined;
 const points=table?.rows.map(row=>({label:row[0],value:row.at(-1)??'',number:Number(row.at(-1)?.replace(/[^0-9.]/g,'')??'')}));
 const max=points?Math.max(...points.map(point=>point.number)):0;
 const source=item.sources[0];
 return <figure className="news-article-figure monthly-revenue-chart news-reference-evidence" data-visual-role="evidence">
  <figcaption>
   <strong>{table?'情境估值比較':'研究重點'}</strong>
   {table&&<span>假設估值，單位為美元／股</span>}
  </figcaption>
  {points&&max>0?<ul>{points.map(point=><li key={point.label}>
   <span>{point.label}</span><strong>{point.value}</strong>
   <div className="monthly-revenue-track" aria-hidden="true"><span style={{width:(point.number/max*100)+'%'}}/></div>
  </li>)}</ul>:<ol>{newsReferenceHeadings(item,'zh-hant').map(heading=><li key={heading}>{heading}</li>)}</ol>}
  <div className="news-reference-figure-links">
   {source&&<a href={source.urlZh||source.url}>{source.labelZh||source.label}</a>}
   <a href={original} hrefLang="en" target="_blank" rel="noopener noreferrer">查看英文原圖 ↗</a>
  </div>
 </figure>;
}
