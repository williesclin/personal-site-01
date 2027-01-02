import {findPublicInstrument} from '../app/instrument-catalog.mjs';
import {ARTICLE_ARCHIVE_PAGE_COUNT,articleArchiveAssetPath} from '../app/article-archive-public.mjs';
import {publishedNews} from '../app/news-articles.mjs';
import {editorialVisualFor} from '../app/news-editorial-images.mjs';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {PublicSite, withPublicLocale} from '../cloudflare-dist/prerender/public-site.js';
import {pages,articles,publicPageLocales} from '../app/public-content.mjs';
import {instrumentLandings,publicPageMeta} from '../app/public-page-meta.mjs';
import {researchEditionCopy} from '../app/research-edition-copy.mjs';
import {researchReportShare} from '../app/research-report-visuals.mjs';
import {basePublicLocale,publicLanguages,hasPublicTranslation} from '../app/public-locales.mjs';
import {localizedPublicMetadata} from '../app/public-locale-copy.mjs';
import {publicText} from '../app/localized-ui/scope.mjs';
import {
 findPublicResearchReport,publicResearchReports,researchLocaleTags,researchPagesForLocale,
} from '../app/research-edition-public.mjs';
const root='cloudflare-dist/client';
await writeFile(root+'/report-filters.js',await readFile('app/report-filters.mjs'));
const template=await readFile(root+'/index.html','utf8');
const rootMarker='<div id="root"></div>';
if (!template.includes(rootMarker)) throw Error('A fresh client template is required. Run the full site build.');
const imagePaths=new Set(publishedNews.flatMap(article=>['en','zh-hant'].flatMap(locale=>{
 const visual=editorialVisualFor(article,locale);
 return [article[locale].image,visual?.cover?.src,visual?.cover?.smallSrc,visual?.share?.src,visual?.evidence?.src].filter(Boolean);
})));
for(const report of publicResearchReports('en')){
 const share=researchReportShare(report,'en');
 if(share)imagePaths.add(share.src);
}
await Promise.all([...imagePaths].map(async path=>{
 const file=await stat(root+path).catch(()=>null);
 if (!file?.isFile() || !file.size) throw Error(`Editorial image did not build: ${path}`);
}));
const origin='https://quantpathlabs.com';
const languages=researchLocaleTags;
const socialLanguages={en:'en_US','zh-hant':'zh_TW',ja:'ja_JP',ko:'ko_KR',es:'es_ES'};
const legacyLocales=['en','zh-hant'];
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const urls=[];

function languageAlternates(page,locales,search) {
 const suffix=page ? `${page}/` : '';
 const alternates=locales.map(locale => [languages[locale], `${origin}/${locale}/${suffix}${search}`]);
 if(locales.includes('en'))alternates.push(['x-default', `${origin}/en/${suffix}${search}`]);
 return alternates;
}

function articleSocialTags(locale,translatedLocales,url,title,description) {
 return [
  ['og:type','article'],
  ['og:site_name','QuantPath Labs'],
  ['og:locale',socialLanguages[locale]],
  ...translatedLocales.filter(language=>language!==locale).map(language=>['og:locale:alternate',socialLanguages[language]]),
  ['og:title',title],
  ['og:description',description],
  ['og:url',url],
 ];
}

const socialMeta=tags=>tags.map(([key,value])=>`<meta property="${key}" content="${esc(value)}">`).join('');

function notFoundPage(locale) {
 const zh=locale==='zh-hant';
 const isLegacy=legacyLocales.includes(locale);
 const copy=researchEditionCopy[locale];
 const title=copy.missingTitle;
 const home=`/${locale}/`;
 const description=isLegacy?(zh?'你可以回首頁或到文章目錄搜尋。':'Return to the home page or search the article directory.'):copy.missingBody;
 const links=isLegacy?
  `<a href="${home}">${zh?'回首頁':'Home'}</a><a href="/${locale}/news/articles/">${zh?'投資文章':'Investment articles'}</a>`:
  `<a href="/${locale}/reports/">${esc(copy.back)}</a><a href="${home}">${esc(copy.home)}</a>`;
 return `<!doctype html><html lang="${languages[locale]}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} | QuantPath Labs</title><link rel="icon" href="/favicon.svg"><style>body{margin:0;background:#f4f8f5;color:#173b36;font:16px/1.65 system-ui,sans-serif}main{max-width:38rem;margin:clamp(32px,12vh,104px) auto;padding:0 20px}h1{font-size:clamp(28px,5vw,40px);line-height:1.2}a{color:#096448;text-underline-offset:3px}nav{display:flex;flex-wrap:wrap;gap:0 20px}nav a{display:inline-flex;align-items:center;min-height:44px}</style></head><body><main><a href="${home}">QuantPath Labs</a><h1>${esc(title)}</h1><p>${esc(description)}</p><nav aria-label="QuantPath Labs">${links}</nav></main></body></html>`;
}

function newsMetadata(article, locale, url) {
 const base=basePublicLocale(locale);
 const content = article[locale]??article[base];
 const share = editorialVisualFor(article,base)?.share;
 const imagePath = share?.src || content.image || article[base].image;
 const image = imagePath ? new URL(imagePath, url).href : null;
 const imageAlt = publicText(locale,share?.alt || content.imageAlt || content.figure?.title);
 const title=publicText(locale,content.title);
 const description=publicText(locale,content.summary);
 const translatedLocales=publicLanguages.filter(language=>hasPublicTranslation(language,'news/'+article.id));
 const tags=articleSocialTags(locale,translatedLocales,url,title,description);
 const articleData = {
  '@context': 'https://schema.org',
  '@type': article.category === 'company-revenue' ? 'NewsArticle' : 'Article',
  mainEntityOfPage: url,
  headline: title,
  description,
  inLanguage: languages[locale],
  datePublished: article.published,
  dateModified: article.updated,
  publisher: {'@type': 'Organization', name: 'QuantPath Labs', url: `${origin}/`},
 };
 if (article.author) {
  articleData.author = {'@type': 'Organization', name: article.author, url: new URL(`/${base}/about/`, url).href};
 }
 if (image) {
  articleData.image = [image];
  tags.push(['og:image', image]);
  if (imageAlt) tags.push(['og:image:alt', imageAlt]);
  if (share?.width&&share?.height) {
   tags.push(['og:image:width',String(share.width)],['og:image:height',String(share.height)]);
  }
 }
 const card = `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`+
  (image?`<meta name="twitter:image" content="${esc(image)}">`:'')+
  (image&&imageAlt?`<meta name="twitter:image:alt" content="${esc(imageAlt)}">`:'');
 const preview = image ? '<meta name="robots" content="max-image-preview:large">' : '';
 const jsonLd = JSON.stringify(articleData).replaceAll('<', '\\u003c');
 return `${socialMeta(tags)}${card}${preview}<script type="application/ld+json">${jsonLd}</script>`;
}

function reportMetadata(report,locale,url){
 if(report.status==='pilot')return '<meta name="robots" content="noindex,follow">';
 const content=report.translations[locale];
 const share=researchReportShare(report,locale);
 const image=share?new URL(share.src,url).href:null;
 const translatedLocales=publicPageLocales('reports/'+report.id);
 const tags=articleSocialTags(locale,translatedLocales,url,content.title,content.summary);
 const payload={
  '@context':'https://schema.org', '@type':report.format==='flash'?'NewsArticle':'Article',
  mainEntityOfPage:url, headline:content.title, description:content.summary, inLanguage:languages[locale],
  datePublished:report.publishedOn,dateModified:report.updatedOn??report.publishedOn,
  publisher:{'@type':'Organization',name:'QuantPath Labs',url:`${origin}/`},
 };
 if(share&&image){
  tags.push(['og:image',image],['og:image:alt',share.alt],['og:image:width',String(share.width)],['og:image:height',String(share.height)]);
  payload.image=[image];
 }
 const card=`<meta name="twitter:card" content="${image?'summary_large_image':'summary'}">`+
  (share&&image?`<meta name="twitter:image" content="${esc(image)}"><meta name="twitter:image:alt" content="${esc(share.alt)}"><meta name="robots" content="max-image-preview:large">`:'');
 const data=JSON.stringify(payload).replaceAll('<','\\u003c');
 return `${socialMeta(tags)}${card}<script type="application/ld+json">${data}</script>`;
}

const publicPages=pages.flatMap(page => publicPageLocales(page).map(locale => ({locale,page,research:false})))
 .concat(Object.keys(languages).flatMap(locale => researchPagesForLocale(locale).map(page => ({locale,page,research:true}))));
const archivePages=publicPageLocales('news/articles').flatMap(locale=>Array.from({length:ARTICLE_ARCHIVE_PAGE_COUNT-1},(_,i)=>({
 locale,page:'news/articles',research:false,archivePage:i+2,
})));
for(const {locale,page,research,archivePage} of [...publicPages,...archivePages]){
 const path=`/${locale}/${page}${page?'/':''}`,zh=locale==='zh-hant';
 const search=archivePage?`?researchPage=${archivePage}`:'';
 const baseLocale=basePublicLocale(locale);
 const report=research?findPublicResearchReport(page):null;
 const reportCopy=report?.translations[locale];
 const reportIndex=research&&page==='reports'?researchEditionCopy[locale]:null;
 const indexable=report?.status!=='pilot';
 const newsArticle=publishedNews.find(a=>'news/'+a.id===page);
 const item=articles.find(a=>'library/'+a.id===page)||newsArticle;
 const instrument=page.startsWith('assets/')?findPublicInstrument(page.split('/')[1]):null;
 const landing=localizedPublicMetadata(locale,page)
  ??(instrument?instrumentLandings[instrument.symbol]?.[baseLocale]:publicPageMeta[page]?.[baseLocale]);
 const content=item?.[locale]??item?.[baseLocale];
 const instrumentName=instrument && ((zh&&instrument.nameZh)||instrument.name);
 const titleText=reportCopy?.title || reportIndex?.title || landing?.title || content?.title || (instrument && `${instrument.symbol} · ${instrumentName}`);
 const description=reportCopy?.summary || reportIndex?.intro || landing?.description || content?.summary || (instrument && [
  instrument.symbol,
  instrumentName,
  instrument.summary[baseLocale],
  instrument.calendarPilot
   ? (zh?'精選官方公告、發布日程及配息資料。':'Selected official announcements, release dates and dividends.')
   : (zh?'公開標的資料、財務工具資格與相關來源。':'Public instrument profile, research access and related sources.'),
 ].join(' · '));
 if (!titleText || !description) throw Error(`Missing public metadata: ${path}`);
 const title=`${research?titleText:publicText(locale,titleText)} | QuantPath Labs`;
 const publicDescription=research?description:publicText(locale,description);
 const alternates=indexable?languageAlternates(page,publicPageLocales(page),search):[];
 const alternateTags=alternates.map(([language, href]) => `<link rel="alternate" hreflang="${language}" href="${esc(href)}">`).join('');
 const canonical=`${origin}${path}${search}`;
 // Keep the self-contained public article and include its two canonical URLs.
 if(report?.topic==='valuation'){
  const document=await readFile(root+path+'index.html','utf8');
  if(!/^tw-[0-9]{4}-[a-z0-9-]+$/.test(report.id)||!['en','zh-hant'].includes(locale)||Object.keys(report.translations).sort().join()!=='en,zh-hant'||!document.includes('href="'+canonical+'"') || !document.includes(esc(reportCopy.title))) throw Error('Missing article '+path);
  const back='<a class="edition-back" href="/'+locale+'/reports/">';
  if(!document.includes(back))throw Error('Missing report return link '+path);
  const label=locale==='zh-hant'?'全部研究':'All reports';
  const example=locale==='zh-hant'?'研究案例':'Case study';
  // The publisher verifies the delivered <article> against the original HTML.
  // Mount extra controls from outside that signed-off region, including future editions.
  const {caseId,casePanel}=await import('../app/value-case.mjs');
  const panel=report.id===caseId?casePanel(locale):'';
  const extras='<template id="report-supplement"><a class="edition-back-all" href="/'+locale+'/reports/">'+label+
    '</a><span class="report-example">'+example+'</span>'+panel+'</template>';
  let end='';
  if(report.id===caseId){
   const labels=locale==='zh-hant'?['回原清單','同標的研究','查看公告','搜尋 4560']:['Back to results','Related reports','Disclosures','Search 4560'];
   const links=['reports/','reports/?market=TW&amp;symbol=4560','news/?group=official&amp;q=4560','search/?q=4560'];
   end='<nav class="case-end">'+links.map((href,index)=>'<a '+(index?'':'data-return ' )+'href="/'+locale+'/'+href+'">'+labels[index]+'</a>').join('')+'</nav>';
  }
  const article=document.replace('</head>','<link rel="stylesheet" href="/value-case.css"><script type="module" src="/report-back.js"></script></head>')
    .replace('class="edition-logo" href="/'+locale+'/reports/"','class="edition-logo" href="/'+locale+'/"')
    .replace('</article>',()=>'</article>'+end+extras);
  const body=page=>page.match(/<article\b[\s\S]*?<\/article>/g)??[];
  const original=body(document),built=body(article);
  if(original.length!==1||built.length!==1||original[0]!==built[0]||!article.includes(extras))throw Error('Report integrity: '+path);
  await writeFile(root+path+'index.html',article);
  urls.push('<url><loc>'+canonical+'</loc><lastmod>'+report.publishedOn+'</lastmod>'+alternateTags.replaceAll('<link ','<xhtml:link ').replaceAll('>','/>')+'</url>');
  continue;
 }
 const metadata=report?reportMetadata(report,locale,canonical):newsArticle?newsMetadata(newsArticle,locale,canonical):'';
 const markup=withPublicLocale(research?'en':locale,()=>renderToString(React.createElement(PublicSite,{path,search})));
 const html=template.replace(/<html lang="[^"]*">/,`<html lang="${languages[locale]}">`).replace(/<title>.*?<\/title>/,()=>`<title>${esc(title)}</title>`).replace(/<meta name="description" content="[^"]*">/,()=>`<meta name="description" content="${esc(publicDescription)}">`).replace('</head>',()=>`<link rel="canonical" href="${esc(canonical)}">${alternateTags}${metadata}</head>`).replace(rootMarker,()=>`<div id="root">${markup}</div>`);
 const assetPath=archivePage?articleArchiveAssetPath(locale,archivePage):path;
 await mkdir(root+assetPath,{recursive:true});await writeFile(root+assetPath+'index.html',html);
 const updated=report?.updatedOn??report?.publishedOn??item?.updated;
 const lastModified=updated?`<lastmod>${esc(updated)}</lastmod>`:'';
 const alternateElements=alternates.map(([language, href]) => `<xhtml:link rel="alternate" hreflang="${language}" href="${esc(href)}"/>`).join('');
 if(indexable)urls.push(`<url><loc>${esc(canonical)}</loc>${lastModified}${alternateElements}</url>`);
 if(locale==='en'&&page==='')await writeFile(root+'/index.html',html);
}
await Promise.all([
 writeFile(`${root}/404.html`,notFoundPage('en')),
 ...Object.keys(languages).map(locale=>writeFile(`${root}/${locale}/404.html`,notFoundPage(locale))),
]);
await writeFile(root+'/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+urls.join('\n')+'\n</urlset>\n');
await writeFile(root+'/robots.txt','User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://quantpathlabs.com/sitemap.xml\n');
console.log(`Prerendered ${publicPages.length+archivePages.length} locale pages with ${urls.length} sitemap URLs.`);
