import {articleFigureValues} from './news-article-translations.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';

type FigureCopy={title:string;unit:string;labels:string[];note:string};
type FigureData={values:number[];decimals:number;guidanceIndex?:number;percent?:boolean};

export function ArticleDataFigure({locale,id,copy,original}:{
 locale:string;id:string;copy:FigureCopy;original:string;
}){
 const data:FigureData=articleFigureValues[id];
 const number=new Intl.NumberFormat(researchLocaleTags[locale],{
  style:data.percent?'percent':'decimal',
  minimumFractionDigits:data.decimals,
  maximumFractionDigits:data.decimals,
 });
 const max=Math.max(...data.values);
 return <figure id="article-evidence" className="news-article-figure monthly-revenue-chart" data-visual-role="evidence">
  <figcaption><strong>{copy.title}</strong><span>{copy.unit}</span></figcaption>
  <ul>{data.values.map((value,index)=><li key={copy.labels[index]}>
   <span>{copy.labels[index]}</span>
   <strong>{number.format(data.percent?value/100:value)}</strong>
   {data.values.length>1&&<div className="monthly-revenue-track" aria-hidden="true" data-guidance={data.guidanceIndex===index}>
    <span style={{width:(value/max*100)+'%'}}/>
   </div>}
  </li>)}</ul>
  <p className="article-data-note">{copy.note}</p>
  <div className="news-reference-figure-links">
   <a href="#news-article-sources">{locale==='zh-hant'?'原始來源':'Original sources'} ↓</a>
   <a href={original} target="_blank" rel="noopener noreferrer">{locale==='zh-hant'?'查看英文原圖':'View original English figure'} ↗</a>
  </div>
 </figure>;
}
