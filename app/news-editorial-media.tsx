import React from 'react';
import {editorialVisualFor} from './news-editorial-images.mjs';

type Attribution = {label:string;sourceUrl:string;licenseName:string;licenseUrl:string};
type EditorialCover = {src:string;smallSrc?:string;alt:string;width:number;height:number;caption?:string;attribution?:Attribution};

export function newsEditorialCover(
 article:{id:string;en:{image?:string};'zh-hant':{image?:string}}, locale:string,
):EditorialCover|null {
 const language=locale==='zh-hant'?'zh-hant':'en';
 const curated=editorialVisualFor(article,language)?.cover;
 if(curated) return curated;
 const image=article[language].image;
 if(!image||image.startsWith('/images/news/reference/')||
  (language==='zh-hant'&&image===article.en.image)) return null;
 return {src:image,alt:'',width:960,height:540};
}

export function EditorialPhotoCredit({attribution}:{attribution:Attribution}){
 return <span className="news-photo-credit">
  <a href={attribution.sourceUrl} rel="noreferrer">{attribution.label}</a>
  <span aria-hidden="true"> · </span>
  <a href={attribution.licenseUrl} rel="noreferrer">{attribution.licenseName}</a>
 </span>;
}

export function NewsEditorialCover({image,priority=false}:{image:EditorialCover;priority?:boolean}){
 return <figure className="news-editorial-cover">
  <img src={image.src} alt={image.alt} width={image.width} height={image.height}
   srcSet={image.smallSrc?`${image.smallSrc} 480w, ${image.src} ${image.width}w`:undefined}
   sizes={image.smallSrc?(priority?'(max-width: 540px) calc(100vw - 66px), 360px':'(max-width: 540px) 28vw, 160px'):undefined}
   loading={priority?'eager':'lazy'} fetchPriority={priority?'high':undefined} decoding="async"/>
  {image.attribution&&<figcaption><EditorialPhotoCredit attribution={image.attribution}/></figcaption>}
 </figure>;
}
