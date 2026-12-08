import {stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {publishedNews} from '../app/news-articles.mjs';
import {editorialVisualFor} from '../app/news-editorial-images.mjs';
import {readNewsDeskPublication} from '../cloudflare/admin-news-desk.mjs';

const languages = ['en', 'zh-hant'];
const languageTags = {en: 'en', 'zh-hant': 'zh-Hant'};
const minimum = 10;
const origin = 'https://quantpathlabs.com';
const articleUrl = (language, id) => `${origin}/${language}/news/${id}/`;

async function checkLivePage(item, language, read, checkImage) {
 const url = articleUrl(language, item.id);
 try {
  const response = await read(url);
  if (response.status !== 200 || !response.headers.get('content-type')?.startsWith('text/html')) {
   return {url, error:`Expected HTML 200, received HTTP ${response.status}.`};
  }
  const html = await response.text();
  const script = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  const metadata = JSON.parse(script ?? 'null');
  if (!['Article', 'NewsArticle'].includes(metadata?.['@type']) || metadata.mainEntityOfPage !== url ||
      metadata.inLanguage !== languageTags[language] || metadata.datePublished !== item.published ||
      metadata.headline !== item[language].title || !html.includes(`<link rel="canonical" href="${url}">`) ||
      !html.includes(`<time dateTime="${item.published}">${item.published}</time>`) ||
      !html.includes('id="article-section-1"') || !html.includes('id="news-article-sources"')) {
   return {url, error:'Canonical article, publication date, language or sources section does not match.'};
  }
  const other = languages.find(value => value !== language);
  if (!html.includes(`<link rel="alternate" hreflang="${languageTags[other]}" href="${articleUrl(other, item.id)}">`)) {
   return {url, error:'Reciprocal language link is missing.'};
  }
  const visual = editorialVisualFor(item, language);
  const illustration = visual?.evidence?.src ?? item[language].image;
  const share = visual?.share?.src ?? item[language].image;
  const shareUrl = new URL(share, origin).href;
  if (!Array.isArray(metadata.image) || !metadata.image.includes(shareUrl) ||
      !html.includes(`<meta property="og:image" content="${shareUrl}">`) ||
      !/<meta property="og:image:alt" content="[^"\s][^"]*">/.test(html) ||
      !html.includes('data-visual-role="evidence"')) {
   return {url, error:'Expected share image, alternative text or article figure is missing.'};
  }
  const images = await Promise.all([...new Set([illustration, share])].map(checkImage));
  const missing = images.filter(image => image.error).map(image => `${image.url} (${image.error})`);
  return missing.length ? {url, error:`Image unavailable: ${missing.join(', ')}.`} : {url, error:null};
 } catch (error) {
  return {url, error:error?.name === 'TimeoutError' ? 'Article request timed out.' :
   'Article could not be read or its structured data could not be parsed.'};
 }
}

export async function verifyLiveEditorialBatch(items, fetcher = fetch) {
 const read = (url, options) => fetcher(url, {...options, redirect:'manual', credentials:'omit', signal:AbortSignal.timeout(15000)});
 const sitemap = await readNewsDeskPublication(read);
 const sitemapSlugs = new Set(sitemap.articleSlugs);
 const checkedImages = new Map();
 const checkImage = path => {
  const url = new URL(path, origin).href;
  if (!url.startsWith(`${origin}/images/news/`)) return Promise.resolve({url, error:'outside the editorial image directory'});
  if (!checkedImages.has(url)) {
   checkedImages.set(url, read(url).then(async response => {
    if (response.status !== 200) return {url, error:`HTTP ${response.status}`};
    const isImage = response.headers.get('content-type')?.startsWith('image/') && (await response.arrayBuffer()).byteLength > 0;
    return {url, error:isImage ? null : 'image body unavailable'};
   }).catch(error => ({url, error:error?.name === 'TimeoutError' ? 'timed out' : 'request failed'})));
  }
  return checkedImages.get(url);
 };
 const articles = [];
 for (let start = 0; start < items.length; start += 4) {
  const batch = await Promise.all(items.slice(start, start + 4).map(async item => {
   const pages = await Promise.all(languages.map(language => checkLivePage(item, language, read, checkImage)));
   const inSitemap = sitemap.status === 'verified' ? sitemapSlugs.has(item.id) : null;
   return {id:item.id, pages, inSitemap, verified:inSitemap === true && pages.every(page => !page.error)};
  }));
  articles.push(...batch);
 }
 return {sitemapStatus:sitemap.status, articles, verified:articles.filter(article => article.verified).length};
}

async function main([day, mode, ...extra]) {
 if (!/^20\d{2}-\d{2}-\d{2}$/.test(day ?? '') || !Number.isFinite(Date.parse(day)) ||
     new Date(day).toISOString().slice(0, 10) !== day || extra.length || (mode && mode !== '--live')) {
  throw Error('Usage: node scripts/check-editorial-batch.mjs YYYY-MM-DD [--live] (Taipei date).');
 }
 const items = publishedNews.filter(item => item.published === day);
 const errors = [];
 const usedImages = new Map();
 for (const item of items) {
  for (const language of languages) {
   const {image, imageAlt} = item[language];
   if (!/^\/images\/news\/[a-z0-9-]+\.(?:png|webp|jpe?g)$/.test(image ?? '') || !imageAlt?.trim()) {
    errors.push(`${item.id} (${language}) needs a local editorial image and alt text.`);
    continue;
   }
   const imageOwner = usedImages.get(image);
   if (imageOwner && imageOwner !== item.id) errors.push(`${image} is reused by ${imageOwner} and ${item.id}.`);
   usedImages.set(image, item.id);
   const file = await stat(new URL(`../public${image}`, import.meta.url)).catch(() => null);
   if (!file?.isFile() || !file.size) errors.push(`${image} is missing or empty.`);
  }
 }
 console.log(`${day}: ${items.length} new bilingual articles in the catalog, ${items.length * languages.length} localized pages.`);
 if (items.length < minimum) errors.push(`${minimum - items.length} catalog articles remain for the daily target.`);
 if (mode === '--live') {
  const live = await verifyLiveEditorialBatch(items);
  console.log(`${day}: ${live.verified}/${items.length} catalog articles verified live in both languages.`);
  if (live.sitemapStatus !== 'verified') errors.push('The production sitemap could not be verified.');
  if (live.verified < minimum) errors.push(`${minimum - live.verified} live articles remain for the verified daily target.`);
  for (const article of live.articles) {
   console.log(`${article.verified ? 'LIVE' : 'UNVERIFIED'} ${article.id}: ${article.pages.map(page => page.url).join(' · ')}`);
   if (article.inSitemap === false) errors.push(`${article.id} is missing one or both sitemap entries.`);
   for (const page of article.pages) if (page.error) errors.push(`${page.url}: ${page.error}`);
  }
 }
 for (const error of errors) console.error(error);
 if (errors.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
