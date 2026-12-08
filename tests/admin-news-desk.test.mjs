import test from 'node:test';
import assert from 'node:assert/strict';
import {readAdminNewsDesk,readNewsDeskPublication} from '../cloudflare/admin-news-desk.mjs';
import {verifyLiveEditorialBatch} from '../scripts/check-editorial-batch.mjs';

test('publication evidence uses the canonical public sitemap and requires both locale URLs', async()=>{
 const entries=[
  'en/news','zh-hant/news','en/news/articles','zh-hant/news/articles',
  'en/news/articles-review','zh-hant/news/articles-review',
  'en/news/nvda-stock-research','zh-hant/news/nvda-stock-research','en/news/unpaired','en/news/unpaired',
  'en/news/nested/noncanonical','zh-hant/news/nested/noncanonical',
 ];
 const xml='<urlset>'+entries.map(path=>`<url><loc>https://quantpathlabs.com/${path}/</loc></url>`).join('')+'</urlset>';
 const publication=await readNewsDeskPublication(async(url,options)=>{
  assert.equal(url,'https://quantpathlabs.com/sitemap.xml');
  assert.equal(options.redirect,'manual');
  assert.ok(!options.headers.Cookie&&!options.headers.Authorization);
  return new Response(xml);
 });
 assert.deepEqual(publication.articleSlugs,['articles-review','nvda-stock-research']);
 assert.deepEqual(await readNewsDeskPublication(async()=>new Response('<html></html>')),{status:'unknown'});
 const desk=await readAdminNewsDesk({
  readOfficial:async()=>({status:'partial',sourceStates:[{},{}],checkedAt:'2026-12-01T10:00:00Z'}),
  readMetrics:async()=>({totalEvents:134}),
  readReceipts:async()=>[],
  fetcher:async()=>new Response(xml),
 });
 assert.equal(desk.source.events,134);
 assert.deepEqual(desk.receipts,{status:'ready',rows:[]});
});
import {publishedNews} from '../app/news-articles.mjs';
import {bilingualCandidateCounts, newsDeskArticles, newsDeskCandidates, readNewsDeskState} from '../app/admin-news-desk-model.mjs';

const checkedAt = '2026-12-01T10:00:00Z';
const day = '2026-12-01';
const slug = 'tsmc-october-2026-revenue';
const receipt = {
  day, checkedAt, issuers: 72, checked: 71, listingsTotal: 73, listingsChecked: 72, sourceFailures: 1,
  drafts: 10, published: 0, updates: 0,
};

test('editorial batch live verification rejects a soft 200, missing image, or unlisted locale', async()=>{
 const article=publishedNews.find(item=>item.id===slug);
 const origin='https://quantpathlabs.com';
 const page=locale=>`${origin}/${locale}/news/${slug}/`;
 const html=(locale,other,languageTag,otherLanguageTag)=>{
  const image=origin+article[locale].image;
  const metadata={
   '@type':'NewsArticle',mainEntityOfPage:page(locale),inLanguage:languageTag,
   datePublished:article.published,headline:article[locale].title,image:[image],
  };
  return `<head><link rel="canonical" href="${page(locale)}">`+
   `<link rel="alternate" hreflang="${otherLanguageTag}" href="${page(other)}">`+
   `<meta property="og:image" content="${image}"><meta property="og:image:alt" content="TSMC revenue figure">`+
   `<script type="application/ld+json">${JSON.stringify(metadata)}</script></head>`+
   `<time dateTime="${article.published}">${article.published}</time>`+
   '<figure data-visual-role="evidence"></figure>'+
   '<section id="article-section-1"></section><section id="news-article-sources"></section>';
 };
 const fetcher=({missingLocale=false,softPage=false,brokenImage=false}={})=>async (url,options)=>{
  assert.equal(options.redirect,'manual');
  assert.ok(!options.headers?.Authorization);
  const headlines={'en':html('en','zh-hant','en','zh-Hant'),'zh-hant':html('zh-hant','en','zh-Hant','en')};
  if (url===`${origin}/sitemap.xml`) {
   const urls=[`${origin}/en/news/`,`${origin}/zh-hant/news/`,page('en'),...(missingLocale?[]:[page('zh-hant')])];
   return new Response(`<urlset>${urls.map(href=>`<url><loc>${href}</loc></url>`).join('')}</urlset>`);
  }
  assert.equal(options.credentials,'omit');
  if (url===page('en') || url===page('zh-hant')) {
   const locale=url.split('/')[3];
   const body=softPage&&locale==='zh-hant'?'<h1>Home</h1>':headlines[locale];
   return new Response(body,{headers:{'content-type':'text/html'}});
  }
  const ok=!brokenImage||url!==origin+article['zh-hant'].image;
  return new Response(ok?'image-bytes':'',{status:ok?200:404,headers:{'content-type':'image/png'}});
 };
 const verified=await verifyLiveEditorialBatch([article],fetcher());
 assert.equal(verified.verified,1);
 assert.deepEqual(verified.articles[0].pages.map(result=>result.url),[page('en'),page('zh-hant')]);
 const soft=await verifyLiveEditorialBatch([article],fetcher({softPage:true}));
 assert.equal(soft.verified,0);
 assert.match(soft.articles[0].pages[1].error,/Canonical article/);
 const broken=await verifyLiveEditorialBatch([article],fetcher({brokenImage:true}));
 assert.equal(broken.verified,0);
 assert.match(broken.articles[0].pages[1].error,/Image unavailable/);
 const unlisted=await verifyLiveEditorialBatch([article],fetcher({missingLocale:true}));
 assert.equal(unlisted.verified,0);
 assert.equal(unlisted.articles[0].inSitemap,false);
});

test('a bundled article remains unconfirmed until a complete production check names it', () => {
  const unknown = readNewsDeskState({publication: {status: 'verified', articleSlugs: [slug]}});
  assert.equal(unknown.publication.status, 'unknown');
  assert.equal(unknown.publication.articleSlugs.size, 0);

  const verified = readNewsDeskState({publication: {
    status: 'verified', articleSlugs: [slug], checkedAt, revision: 'abcdef1',
  }});
  assert.equal(verified.publication.status, 'verified');
  assert.equal(verified.publication.revision, 'abcdef1');
  assert.deepEqual([...verified.publication.articleSlugs], [slug]);

  const invalid = readNewsDeskState({publication: {
    status: 'verified', articleSlugs: ['../other'], checkedAt,
  }});
  assert.equal(invalid.publication.status, 'unknown');
});

test('zero official results and no receipts differ from unavailable data', () => {
  const empty = readNewsDeskState({
    source: {status: 'ready', checkedAt, events: 0, sources: 1},
    receipts: {status: 'ready', rows: []},
  });
  assert.equal(empty.source.status, 'ready');
  assert.equal(empty.source.events, 0);
  assert.equal(empty.receipts.status, 'ready');
  assert.deepEqual(empty.receipts.rows, []);

  const unknown = readNewsDeskState(undefined);
  assert.equal(unknown.source.status, 'unavailable');
  assert.equal(unknown.source.events, null);
  assert.equal(unknown.receipts.status, 'unavailable');
  assert.equal(readNewsDeskState({source: {status: 'ready'}}).source.status, 'unavailable');
});

test('valid editorial receipts retain zero publication and reject malformed rows', () => {
  const check = {market: 'US', symbol: 'NVDA', status: 'new-item', checkedAt};
  const data = readNewsDeskState({receipts: {status: 'ready', rows: [
    {...receipt, day: '2026-11-30'},
    {...receipt, checks: [{...check, unexpected: 'do not render'}, {...check, market: 'invalid'}]},
  ]}});
  assert.equal(data.receipts.rows[0].day, day);
  assert.equal(data.receipts.rows[0].published, 0);
  assert.equal(data.receipts.rows[0].drafts, 10);
  assert.deepEqual(data.receipts.rows[0].checks, [check]);
  const malformed = readNewsDeskState({receipts: {status: 'ready', rows: [{...receipt, checked: 73}]}});
  assert.equal(malformed.receipts.status, 'unavailable');
});

test('the desk finds exact tickers and either language and filters on verified status', () => {
  const production = new Set([slug]);
  for (const query of ['2330', 'ｔｓｍ', '台積電', 'TSMC October']) {
    assert.equal(newsDeskArticles(publishedNews, production, query, 'verified')[0]?.id, slug);
  }
  assert.ok(newsDeskArticles(publishedNews, production, 'P', 'all').every(article => article.symbols.includes('P')));
  assert.ok(!newsDeskArticles(publishedNews, production, '', 'unconfirmed').some(article => article.id === slug));
});

test('editorial candidates exclude unverified, old, already-covered and repeated issuer items', async () => {
 const sec = 'https://www.sec.gov/Archives/edgar/data/1327811/';
 const event = (symbols,url,publishedAt=checkedAt) => ({symbols,url,publishedAt,titles:{en:'Disclosure',zh:'公告'}});
 const events = [
  event(['WDAY'],sec+'000132781126000058/0001327811-26-000058-index.html'),
  event(['WDAY'],'https://unverified.example/path'),
  event(['AMD'],sec+'latest-amd','2026-11-30T18:00:00Z'),
  event(['AMD'],sec+'earlier-amd','2026-11-30T14:00:00Z'),
  event(['TSM','2330'],sec+'tsm','2026-12-01T04:00:00Z'),
  event(['2330','TSM'],'https://mops.twse.com.tw/','2026-12-01T01:00:00Z'),
  event(['AMZN'],sec+'old','2026-11-28T10:00:00Z'),
 ];
 const payload = await readAdminNewsDesk({
  readOfficial:async ({from})=>{
   assert.equal(from,'2026-11-29');
   return {status:'partial',sourceStates:[],checkedAt,events};
  },
  readMetrics:async()=>null,
  readReceipts:async()=>[],
  fetcher:async()=>new Response('',{status:404}),
  now:new Date(checkedAt),
 });
 const state = readNewsDeskState(payload);
 assert.equal(state.editorial.status,'partial');
 assert.deepEqual(newsDeskCandidates(state.editorial.events,publishedNews).map(item=>item.url),[sec+'tsm',sec+'latest-amd']);
});

test('the desk counts reviewed and pending headlines independently of issuer checks', () => {
 const etf = {symbols:['006208'],url:'https://www.twse.com.tw/zh/ETFortune/announcement?fund=006208',publishedAt:checkedAt,
  titles:{en:'Fund distribution announcement',zh:'基金配息公告'},titleStatus:{en:'verified',zh:'original'}};
 const pending = {symbols:['2317'],url:'https://mops.twse.com.tw/',publishedAt:checkedAt,
  titles:{en:'2317 material announcement',zh:'公告董事會決議'},titleStatus:{en:'pending',zh:'original'}};
 const state = readNewsDeskState({editorial:{status:'ready',events:[etf,pending]}});
 assert.deepEqual(bilingualCandidateCounts(newsDeskCandidates(state.editorial.events,[])),{ready:1,pending:1});
 assert.equal(bilingualCandidateCounts([{titleStatus:{en:'draft',zh:'original'}}]).ready,0);
});
