import {findInstrument} from '../app/instrument-catalog.mjs';
import {publishedNews} from '../app/news-articles.mjs';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {PublicSite} from '../cloudflare-dist/prerender/public-site.js';
import {pages,articles} from '../app/public-content.mjs';
const root='cloudflare-dist/client';
const template=await readFile(root+'/index.html','utf8');
const imagePaths=new Set(publishedNews.flatMap(article=>[article.en.image,article['zh-hant'].image]));
await Promise.all([...imagePaths].map(async path=>{
 const file=await stat(root+path).catch(()=>null);
 if (!file?.isFile() || !file.size) throw Error(`Editorial image did not build: ${path}`);
}));
const origin='https://quantpathlabs.com';
const languages={en:'en','zh-hant':'zh-Hant'};
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const urls=[];

function languageAlternates(page) {
 const suffix=page ? `${page}/` : '';
 const alternates=Object.entries(languages).map(([locale, language]) => [language, `${origin}/${locale}/${suffix}`]);
 alternates.push(['x-default', `${origin}/en/${suffix}`]);
 return alternates;
}

function newsMetadata(article, locale, url) {
 const content = article[locale];
 const image = content.image ? new URL(content.image, url).href : null;
 const tags = [
  ['og:type', 'article'],
  ['og:site_name', 'QuantPath Labs'],
  ['og:locale', locale === 'zh-hant' ? 'zh_TW' : 'en_US'],
  ['og:locale:alternate', locale === 'zh-hant' ? 'en_US' : 'zh_TW'],
  ['og:title', content.title],
  ['og:description', content.summary],
  ['og:url', url],
 ];
 const articleData = {
  '@context': 'https://schema.org',
  '@type': article.category === 'company-revenue' ? 'NewsArticle' : 'Article',
  mainEntityOfPage: url,
  headline: content.title,
  description: content.summary,
  inLanguage: languages[locale],
  datePublished: article.published,
  dateModified: article.updated,
  publisher: {'@type': 'Organization', name: 'QuantPath Labs', url: `${origin}/`},
 };
 if (article.author) {
  articleData.author = {'@type': 'Organization', name: article.author, url: new URL(`/${locale}/about/`, url).href};
 }
 if (image) {
  articleData.image = [image];
  tags.push(['og:image', image]);
  if (content.imageAlt) tags.push(['og:image:alt', content.imageAlt]);
 }
 const social = tags.map(([key, value]) => `<meta property="${key}" content="${esc(value)}">`).join('');
 const card = `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`;
 const preview = image ? '<meta name="robots" content="max-image-preview:large">' : '';
 const jsonLd = JSON.stringify(articleData).replaceAll('<', '\\u003c');
 return `${social}${card}${preview}<script type="application/ld+json">${jsonLd}</script>`;
}

for(const locale of Object.keys(languages))for(const page of pages){
 const path=`/${locale}/${page}${page?'/':''}`,zh=locale==='zh-hant';
 const newsArticle=publishedNews.find(a=>'news/'+a.id===page);
 const item=articles.find(a=>'library/'+a.id===page)||newsArticle;
 const articleIndex=page==='news/articles';
 const indexTitle=articleIndex ? (zh?'投資文章與市場解讀':'Investment Articles & Market Analysis') : '';
 const indexDescription=articleIndex ? (zh?'瀏覽台股、美股、日股、韓股的投資文章與 ETF、總經解讀。依代號、主題或日期搜尋，並回查原始資料。':'Read stock, ETF and macro analysis across Taiwan, the U.S., Japan and Korea. Filter by ticker, topic or date and check the original sources.') : '';
 const names=zh?{macro:'總經與經濟日曆',study:'財經研究路徑與比較',markets:'黃金與外匯',digital:'加密資產與穩定幣',lottery:'海內外樂透資料',search:'全站搜尋',coverage:'資料範圍',news:'新聞與研究',pricing:'會員方案',research:'股票與 ETF 研究',library:'知識庫',tools:'工具',methodology:'研究方法',about:'關於'}:{macro:'Macro & economic calendar',study:'Connected financial research',markets:'Gold & currencies',digital:'Crypto & stablecoins',lottery:'Lottery data directory',search:'Site search',coverage:'Data coverage',news:'News & Research',pricing:'Membership plans',research:'Stocks & ETF research',library:'Library',tools:'Tools',methodology:'Methodology',about:'About'};
 const instrument=page.startsWith('assets/')?findInstrument(page.split('/')[1]):null;
 const title=(instrument?instrument.symbol+' · '+instrument.name:(item?.[locale].title||indexTitle||names[page]||(zh?'股票、ETF 與財報研究':'Stocks, ETFs and financial research')))+' | QuantPath Labs';
 const description=(instrument?instrument.symbol+' · '+instrument.name+' · '+instrument.summary[locale]+' · '+(zh?'公開標的資料、財務工具資格與相關來源。':'Public instrument profile, research access and related sources.'):null)||item?.[locale].summary||indexDescription||(page==='news'?(zh?'查閱台股、美股、日股與韓股的官方消息及股票與 ETF 研究，附原始來源與發布日期。':'Browse official updates and stock and ETF research for Taiwan, the U.S., Japan and Korea, with original sources and publication dates.'):null)||(zh?'查看 NVIDIA／IVV 公開預覽；完整股票研究與帳號儲存需有效會員資格。中英雙語、原始來源與資料日期清楚標示。':'Compare annual company financials, fund scope and expenses. Bilingual research tools with membership plans, sources and reporting dates.');
 const alternates=languageAlternates(page);
 const alternateTags=alternates.map(([language, href]) => `<link rel="alternate" hreflang="${language}" href="${esc(href)}">`).join('');
 const canonical=`${origin}${path}`;
 const metadata=newsArticle?newsMetadata(newsArticle,locale,canonical):'';
 const html=template.replace(/<html lang="[^"]*">/,`<html lang="${languages[locale]}">`).replace(/<title>.*?<\/title>/,()=>`<title>${esc(title)}</title>`).replace(/<meta name="description" content="[^"]*">/,()=>`<meta name="description" content="${esc(description)}">`).replace('</head>',()=>`<link rel="canonical" href="${esc(canonical)}">${alternateTags}${metadata}</head>`).replace('<div id="root"></div>',()=>`<div id="root">${renderToString(React.createElement(PublicSite,{path}))}</div>`);
 await mkdir(root+path,{recursive:true});await writeFile(root+path+'index.html',html);
 const lastModified=item?.updated ? `<lastmod>${esc(item.updated)}</lastmod>` : '';
 const alternateElements=alternates.map(([language, href]) => `<xhtml:link rel="alternate" hreflang="${language}" href="${esc(href)}"/>`).join('');
 urls.push(`<url><loc>${esc(canonical)}</loc>${lastModified}${alternateElements}</url>`);
 if(locale==='en'&&page==='')await writeFile(root+'/index.html',html);
}
await writeFile(root+'/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+urls.join('\n')+'\n</urlset>\n');
await writeFile(root+'/robots.txt','User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://quantpathlabs.com/sitemap.xml\n');
console.log(`Prerendered ${urls.length} bilingual public pages and sitemap.`);
