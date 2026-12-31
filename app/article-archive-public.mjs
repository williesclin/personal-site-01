import {matchingPublicResearchReports,reportFormats,reportTopics,researchReportPageSize,researchReportQuery} from './research-edition-public.mjs';
import {publishedNews} from './news-articles.mjs';
import {publicLanguages} from './public-locales.mjs';

export const ARTICLE_ARCHIVE_PAGE_SIZE = 12;
export const ARTICLE_ARCHIVE_PAGE_COUNT = Math.max(1, Math.ceil(publishedNews.length / ARTICLE_ARCHIVE_PAGE_SIZE));
export const ARTICLE_ARCHIVE_ASSET_ROOT = '/_article-archive/';
export const articleArchiveAssetPath = (locale, page) => `${ARTICLE_ARCHIVE_ASSET_ROOT}${locale}/${page}/`;

// Pre-render the bounded report links used by the public topic browser.
// Other combinations remain interactive, and never become arbitrary asset paths.
export const reportArchiveQueries = ['',...reportTopics].flatMap(topic=>
 ['',...reportFormats].filter(format=>topic||format).flatMap(format=>{
  const count=format ? Math.max(...publicLanguages.map(locale=>matchingPublicResearchReports(locale,{topic,format}).length)) : 0;
  const pages=Math.max(1,Math.ceil(count/researchReportPageSize));
  return Array.from({length:pages},(_,i)=>researchReportQuery({topic,format,page:i+1}));
 }));

export function reportArchiveAsset(url){
 const locale=url.pathname.match(/^\/([^/]+)\/reports\/$/)?.[1];
 if(!publicLanguages.includes(locale))return null;
 const params=new URLSearchParams(url.search);
 const topic=params.get('topic')||'';
 const format=params.get('format')||'';
 const page=params.get('page')||'';
 if(params.size!==[topic,format,page].filter(Boolean).length || (page&&!/^[1-9]\d*$/.test(page)))return null;
 const query=researchReportQuery({topic,format,page});
 if((page&&Number(page)<=1)||!reportArchiveQueries.includes(query))return null;
 return `${ARTICLE_ARCHIVE_ASSET_ROOT}${locale}/reports/${topic||'all'}/${format||'all'}/${page||'1'}/`;
}

export function articleArchiveAsset(url) {
 const [, locale] = url.pathname.match(/^\/([^/]+)\/news\/articles\/$/) ?? [];
 if (!publicLanguages.includes(locale) || url.searchParams.size !== 1) return null;
 const page = Number(url.searchParams.get('researchPage'));
 if (!Number.isSafeInteger(page) || page < 2 || page > ARTICLE_ARCHIVE_PAGE_COUNT ||
     url.search !== `?researchPage=${page}`) return null;
 return articleArchiveAssetPath(locale, page);
}
