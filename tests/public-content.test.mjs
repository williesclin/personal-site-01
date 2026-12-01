import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {articles,pages,publicRoute} from '../app/public-content.mjs';
import {publishedNews} from '../app/news-articles.mjs';
import {searchCatalog} from '../app/site-search.mjs';
import {safeView} from '../cloudflare/analytics-browser.mjs';
test('public catalog has complete paired translations and unique stable URLs',()=>{assert.equal(new Set(articles.map(a=>a.id)).size,articles.length);for(const a of articles){assert.equal(a.status,'published');for(const lang of ['en','zh-hant']){assert.ok(a[lang].title&&a[lang].summary);assert.equal(a[lang].sections.length,a.en.sections.length);for(const [h,b] of a[lang].sections)assert.ok(h&&b)}}});
test('public tracking uses only known routes and never arbitrary paths or queries',()=>{assert.equal(safeView('','/en/library/compare-models-fairly/'),'public/en/library/compare-models-fairly');assert.equal(safeView('','/en/library/private-email@example.com/'),null);assert.equal(safeView('#login','/en/'),null);assert.equal(safeView('','/en/?email=x'),null);assert.equal(publicRoute('/zh-hant/library/').locale,'zh-hant');});
test('all localized URLs contain prerendered content and reciprocal language links',async()=>{for(const locale of ['en','zh-hant'])for(const page of pages){const html=await readFile(`cloudflare-dist/client/${locale}/${page}${page?'/':''}index.html`,'utf8');assert.match(html,/<h1>/);assert.match(html,/rel="canonical"/);assert.match(html,/hreflang="en"/);assert.match(html,/hreflang="zh-Hant"/);assert.ok(!html.includes('<div id="root"></div>'));}});

test('company news is searchable by either listing and includes localized article metadata', async () => {
 const article = publishedNews.find(item => item.id === 'tsmc-october-2026-revenue');
 assert.ok(article);
 for (const locale of ['en', 'zh-hant']) {
  const path = `/${locale}/news/${article.id}/`;
  for (const symbol of article.symbols) {
   assert.ok(searchCatalog(symbol, 'article', locale).some(result => result.href === path));
  }
  const html = await readFile(`cloudflare-dist/client${path}index.html`, 'utf8');
  const structured = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/);
  assert.ok(structured);
  const data = JSON.parse(structured[1]);
  assert.equal(data['@type'], 'NewsArticle');
  assert.equal(data.headline, article[locale].title);
  assert.equal(data.datePublished, article.published);
  assert.equal(data.mainEntityOfPage, `https://quantpathlabs.com${path}`);
  assert.deepEqual(data.image, [`https://quantpathlabs.com${article[locale].image}`]);
  assert.ok((await readFile(`cloudflare-dist/client${article[locale].image}`)).length > 0);
  assert.ok(html.includes('property="og:type" content="article"'));
 }
});
