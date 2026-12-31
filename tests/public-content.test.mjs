import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {ARTICLE_ARCHIVE_PAGE_COUNT,ARTICLE_ARCHIVE_PAGE_SIZE,articleArchiveAsset,articleArchiveAssetPath} from '../app/article-archive-public.mjs';
import {articles,pages,publicPageLocales,publicRoute} from '../app/public-content.mjs';
import {publicContentHref} from '../app/public-language-coverage.mjs';
import {localizedPublicMetadata} from '../app/public-locale-copy.mjs';
import {publishedNews,stockArticles,validateNewsArticles} from '../app/news-articles.mjs';
import {editorialVisualFor} from '../app/news-editorial-images.mjs';
import {fxSelectionQuery,readFxSelection,writeFxSelection} from '../app/market-fx.mjs';
import {newsArticleTranslations,articleFigureValues} from '../app/news-article-translations.mjs';
import {coreEtfArticlePair} from '../app/core-etf-articles.mjs';
import {iauCalculations,iauEvidence} from '../app/iau-research.mjs';
import {crossRates} from '../app/research-journey.mjs';
import {findInstrument,findPublicInstrument,publicInstruments} from '../app/instrument-catalog.mjs';
import {searchCatalog} from '../app/site-search.mjs';
import {NEWS_MARKETS,articleDirectoryHref,articleMarketCodes,articleReaderContext,articleReaderReturn,articleResearchFocus,latestEditorialEdition,matchingResearchArticles,newsReaderHref,readNewsReaderFilters} from '../app/news-reader-state.mjs';
import {uniqueNewsSymbol} from '../app/news-search.mjs';
import {loginHref,safeReturnPath} from '../app/return-path.mjs';
import {coreEtfComparisonHref,journeyFromQuery,nasdaqFundComparisonHref} from '../app/research-journey.mjs';
import {safeView} from '../cloudflare/analytics-browser.mjs';
import {researchEditionCopy} from '../app/research-edition-copy.mjs';
import {additionalPublicLanguages,localizedPublicPages,publicLanguages} from '../app/public-locales.mjs';
import {
 findPublicResearchReport,matchingPublicResearchReports,readResearchReportFilters,researchLocaleTags,
 publicResearchReports,researchPagesForLocale,researchPublicationWeek,
} from '../app/research-edition-public.mjs';
test('public catalog has complete paired translations and unique stable URLs',()=>{assert.equal(new Set(articles.map(a=>a.id)).size,articles.length);for(const a of articles){assert.equal(a.status,'published');for(const lang of ['en','zh-hant']){assert.ok(a[lang].title&&a[lang].summary);assert.equal(a[lang].sections.length,a.en.sections.length);for(const [h,b] of a[lang].sections)assert.ok(h&&b)}}});
test('public tracking uses only known routes and never arbitrary paths or queries',()=>{assert.equal(safeView('','/en/library/compare-models-fairly/'),'public/en/library/compare-models-fairly');assert.equal(safeView('','/en/library/private-email@example.com/'),null);assert.equal(safeView('#login','/en/'),null);assert.equal(safeView('','/en/?email=x'),null);assert.equal(publicRoute('/zh-hant/library/').locale,'zh-hant');});
test('all localized URLs contain prerendered content and reciprocal language links',async()=>{for(const locale of ['en','zh-hant'])for(const page of pages){const html=await readFile(`cloudflare-dist/client/${locale}/${page}${page?'/':''}index.html`,'utf8');assert.match(html,/<h1\b[^>]*>/);assert.match(html,/rel="canonical"/);assert.match(html,/hreflang="en"/);assert.match(html,/hreflang="zh-Hant"/);assert.ok(!html.includes('<div id="root"></div>'));}});

test('numbered article archive pages expose distinct crawlable rows in all five languages',async()=>{
 const origin='https://quantpathlabs.com';
 const root='cloudflare-dist/client';
 const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
 const sitemap=await readFile(root+'/sitemap.xml','utf8');
 const ids=html=>[...html.matchAll(/<h3><a href="\/(?:en|zh-hant|ja|ko|es)\/news\/([^/"?]+)\//g)].map(([,id])=>id);
 for(const locale of publicLanguages){
  const path=`/${locale}/news/articles/`;
  assert.ok(config.assets.run_worker_first.includes(path));
  const initial=await readFile(root+path+'index.html','utf8');
  const seen=new Set(ids(initial));
  assert.equal(seen.size,ARTICLE_ARCHIVE_PAGE_SIZE,locale);
  for(let page=2;page<=ARTICLE_ARCHIVE_PAGE_COUNT;page++){
   const canonical=`${origin}${path}?researchPage=${page}`;
   const assetPath=articleArchiveAssetPath(locale,page);
   assert.equal(articleArchiveAsset(new URL(canonical)),assetPath);
   const html=await readFile(root+assetPath+'index.html','utf8');
   assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`));
   assert.ok(html.includes(`hreflang="en" href="${origin}/en/news/articles/?researchPage=${page}"`));
   assert.ok(sitemap.includes(`<loc>${canonical}</loc>`));
   const articles=ids(html);
   assert.ok(articles.length>0,canonical);
   assert.ok(articles.every(id=>!seen.has(id)),canonical);
   for(const id of articles) seen.add(id);
  }
  assert.equal(seen.size,publishedNews.length,locale);
 }
 for(const search of ['?researchPage=1','?researchPage=02','?researchPage=2&market=TW','?researchPage=2&researchPage=3','?researchPage=999999']){
  assert.equal(articleArchiveAsset(new URL(origin+'/en/news/articles/'+search)),null,search);
 }
 const {default:worker}=await import('../cloudflare-dist/server/worker.js');
 const env={ASSETS:{fetch:async request=>{
  const {pathname}=new URL(request.url);
  return new Response(await readFile(root+pathname+'index.html','utf8'));
 }}};
 const url=origin+'/en/news/articles/?researchPage=2';
 const matched=await worker.fetch(new Request(url),env);
 assert.equal(matched.status,200);
 assert.ok((await matched.text()).includes(`rel="canonical" href="${url}"`));
 const internalPath=new URL(articleArchiveAssetPath('en',2),origin);
 assert.equal((await worker.fetch(new Request(internalPath),env)).status,404);
});

test('the public header keeps language changes on the same page and identifies pending translations', async () => {
 const root = 'cloudflare-dist/client';
 const expectedOrder = ['en','ja','ko','es','zh-Hant'];
 const languageTags = markup => [...markup.matchAll(/<(?:a|span)\b[^>]* lang="([^"]+)"/g)].map(match => match[1]);
 for (const [locale, otherLocale] of [['en','zh-hant'],['zh-hant','en']]) {
  for (const page of ['', 'news/articles/', 'assets/006208/', 'assets/0050/', 'assets/MSFT/', 'assets/AMD/', 'assets/ASML/', 'assets/AVGO/']) {
   const html = await readFile(`${root}/${locale}/${page}index.html`, 'utf8');
   const menu = html.match(/<details class="public-language-menu">([\s\S]*?)<\/details>/)?.[1];
   assert.ok(menu, `${locale}/${page} has a language menu`);
   assert.deepEqual(languageTags(menu.split('<div class="public-language-panel">')[1]), expectedOrder);
   assert.ok(menu.includes(`lang="${researchLocaleTags[locale]}" aria-current="true"`));
   assert.ok(menu.includes(`href="/${otherLocale}/${page}" hrefLang="${researchLocaleTags[otherLocale]}"`));
   for (const language of ['ja','ko','es']) {
    if(localizedPublicPages.has(page.replace(/\/$/,''))){
     assert.ok(menu.includes(`href="/${language}/${page}" hrefLang="${language}"`));
    }else{
     assert.ok(menu.includes(`<span aria-disabled="true"><span lang="${language}">`));
     assert.ok(menu.includes(locale==='en'?'Translation pending':'待翻譯'));
     assert.ok(!menu.includes(`href="/${language}/`), 'an unavailable translation must not send the reader elsewhere');
    }
   }
  }
 }
 for (const locale of Object.keys(researchLocaleTags)) {
  const html = await readFile(`${root}/${locale}/reports/index.html`, 'utf8');
  const menu = html.match(/<div class="public-language-panel">([\s\S]*?)<\/details>/)?.[1];
  assert.ok(menu, `${locale}/reports/ has a language menu`);
  assert.deepEqual(languageTags(menu), expectedOrder);
  if (['ja','ko','es'].includes(locale)) {
   assert.ok(html.includes(`href="/en/?memberLang=${locale}#dashboard"`), 'member entry preserves the selected language');
  }
 }
});

test('localized news controls and fallback links identify the language of the destination',async()=>{
 const expected={
  ja:['ニュースと投資リサーチを検索','市場カレンダーとウォッチリスト','出典記録・AIシグナルではありません'],
  ko:['뉴스 및 투자 리서치 검색','시장 일정 및 관심 목록','출처 기록 · AI 신호 아님'],
  es:['Buscar noticias y análisis de inversión','Calendario de mercados y lista de seguimiento','Registros de las fuentes · sin señales de IA'],
 };
 for(const [locale,labels] of Object.entries(expected)){
  const root=`cloudflare-dist/client/${locale}`;
  const html=await readFile(`${root}/news/index.html`,'utf8');
  for(const label of labels)assert.ok(html.includes(label),`${locale} shows ${label}`);
  assert.ok(html.includes(`href="/${locale}/library/" hrefLang="${locale}"`));
  assert.ok(html.includes(`href="/${locale}/reports/" hrefLang="${locale}"`));
  const article=await readFile(`${root}/news/msft-stock-research/index.html`,'utf8');
  assert.match(article,/href="\/en\/news\/ai-infrastructure-capex-cash-and-depreciation\/" hrefLang="en" lang="en">[^<]+<\/a><small class="public-link-language" lang="en">English<\/small>/);
 }
});

test('localized public pages have their own canonical, native headings and reciprocal same-page links',async()=>{
 const home={ja:'株式・市場ニュース',ko:'주식·시장 뉴스',es:'Noticias de acciones y mercados'};
 for(const page of localizedPublicPages){
  const titles=new Set(), descriptions=new Set();
  for(const locale of publicLanguages){
   const path=`/${locale}/${page}${page?'/':''}`;
   const html=await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
   const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
   const description=html.match(/<meta name="description" content="([^"]+)">/)?.[1];
   assert.ok(title&&!titles.has(title),`${path} needs its own title`);
   assert.ok(description&&!descriptions.has(description),`${path} needs its own description`);
   titles.add(title);
   descriptions.add(description);
   if(!additionalPublicLanguages.includes(locale)) continue;
   assert.deepEqual(publicRoute(path),{locale,page});
   assert.ok(html.includes(`<html lang="${locale}">`));
   assert.ok(html.includes(`rel="canonical" href="https://quantpathlabs.com${path}"`));
   for(const language of publicLanguages){
    assert.ok(html.includes(`hreflang="${researchLocaleTags[language]}" href="https://quantpathlabs.com/${language}/${page}${page?'/':''}"`));
   }
   if(!page)assert.ok(html.includes(home[locale]));
   const metadata=localizedPublicMetadata(locale,page);
   if(metadata){
    assert.equal(title,`${metadata.title.replaceAll('&','&amp;')} | QuantPath Labs`);
    assert.equal(description,metadata.description.replaceAll('&','&amp;'));
   }
   if(page==='assets/0050'){
    assert.match(html,/class="instrument-overview-card asset-fund-overview"/);
    assert.match(html,/class="fund-profile-evidence"/);
    assert.ok(html.includes('/assets/006208/'));
   }
   if(page==='news/tsmc-october-2026-revenue'){
    assert.ok(html.includes('monthly-revenue-chart'));
    assert.ok(html.includes(locale==='es'?'586,89':'586.89'));
    assert.ok(html.includes(`"inLanguage":"${locale}"`));
   }
  }
 }
 assert.equal(publicRoute('/ja/assets/AVGO/'),null);
 assert.equal(safeReturnPath('/es/news/articles/?q=006208','en'),'/es/news/articles/?q=006208');
 assert.equal(publicContentHref('ko','/assets/006208/?days=10#asset-dividends'),'/ko/assets/006208/?days=10#asset-dividends');
 assert.equal(publicContentHref('es','/assets/0050/#asset-dividends'),'/es/assets/0050/#asset-dividends');
 assert.equal(publicContentHref('ja','/news/tsmc-october-2026-revenue/?reader=1'),'/ja/news/tsmc-october-2026-revenue/?reader=1');
 assert.equal(articleReaderReturn('en','?reader=1&readerLocale=es&q=006208&market=TW').href,'/es/news/articles/?q=006208&market=TW#stock-articles');
 assert.equal(articleReaderReturn('en','?reader=1&readerLocale=other&q=0050').href,'/en/news/articles/?q=0050#stock-articles');
});

test('search landings prerender unique summaries and deliver links that answer the search intent', async () => {
 for (const locale of ['en', 'zh-hant']) {
  const root = `cloudflare-dist/client/${locale}/`;
  const overviewPages = pages.filter(page => !page.includes('/') || page === 'news/articles');
  const descriptions = new Set();
  for (const page of overviewPages) {
   const html = await readFile(`${root}${page ? page + '/' : ''}index.html`, 'utf8');
   const description = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
   assert.ok(description, `${locale}/${page} has a search description`);
   assert.ok(!descriptions.has(description), `${locale}/${page} has a distinct search description`);
   descriptions.add(description);
  }
  const research = await readFile(`${root}research/index.html`, 'utf8');
  assert.match(research, locale === 'en' ? /<h1>Stock &amp; ETF Research<\/h1>/ : /<h1>股票與 ETF 研究<\/h1>/);
  assert.ok(research.indexOf('class="instrument-directory"') < research.indexOf('class="research-data-status"'));
  for (const [symbol, article, focus] of [
   ['ADI', 'adi-stock-research', locale === 'en' ? 'Analog Devices' : '亞德諾'],
   ['0050', '0050-006208-how-to-compare-same-index-etfs', '006208'],
   ['006208', '0050-006208-how-to-compare-same-index-etfs', '0050'],
   ['QQQM', 'qqqm-fund-research', locale === 'en' ? 'Nasdaq-100' : '納斯達克 100'],
  ]) {
   const html = await readFile(`${root}assets/${symbol}/index.html`, 'utf8');
   assert.ok(html.match(/<title>(.*?)<\/title>/)?.[1].includes(focus), `${locale}/${symbol} title`);
   assert.ok(html.match(/<p class="public-lead">(.*?)<\/p>/)?.[1].includes(focus), `${locale}/${symbol} first answer`);
   const leadLinks = html.match(/<div class="asset-summary-links">(.*?)<\/div>/)?.[1];
   assert.ok(leadLinks?.includes(`href="/${locale}/news/${article}/"`), `${locale}/${symbol} guide link`);
   assert.ok(html.includes(`rel="canonical" href="https://quantpathlabs.com/${locale}/assets/${symbol}/"`));
  }
 }
 assert.ok(searchCatalog('亞德諾', 'stock', 'zh-hant').some(result => result.id === 'ADI'));
 assert.ok(searchCatalog('元大台灣50', 'etf', 'zh-hant').some(result => result.id === '0050'));
 assert.ok(searchCatalog('富邦台50', 'etf', 'zh-hant').some(result => result.id === '006208'));
 for (const [locale, query] of [['zh-hant', '0050 006208 費用'], ['en', '0050 vs 006208']]) {
  assert.ok(searchCatalog(query, 'article', locale).some(result => result.id === '0050-006208-how-to-compare-same-index-etfs'));
 }
});

test('five-language search recognizes topics, instrument names and navigation without routing to missing locales',()=>{
 const expected=searchCatalog('semiconductor','all','en').map(result=>result.id);
 assert.ok(expected.length>0);
 for(const [locale,term,company,fund,plans] of [
  ['ja','半導体','エヌビディア','半導体ＥＴＦ','会員プラン'],
  ['ko','반도체','엔비디아','반도체 ETF','회원 요금제'],
  ['es','semiconductores','NVIDIA','ETF de semiconductores','planes de membresía'],
 ]){
  assert.deepEqual(searchCatalog(term,'all',locale).map(result=>result.id),expected);
  assert.ok(searchCatalog(fund,'etf',locale).some(result=>result.id==='SMH'));
  assert.equal(searchCatalog(company,'stock',locale)[0]?.href,`/${locale}/assets/NVDA/`);
  assert.equal(searchCatalog(plans,'coverage',locale)[0]?.href,`/${locale}/pricing/`);
  assert.equal(searchCatalog('AMD','stock',locale)[0]?.href,`/${locale}/assets/AMD/`);
  assert.equal(searchCatalog('ASML','stock',locale)[0]?.href,`/${locale}/assets/ASML/`);
  assert.equal(searchCatalog('AVGO','stock',locale)[0]?.href,'/en/assets/AVGO/');
 }
 assert.equal(searchCatalog('００６２０８','etf','ja')[0]?.href,'/ja/assets/006208/');
});

test('localized listings retain their search, official-source, chart-access and comparison destinations',async()=>{
 const symbols=['7203','005930','000660','QQQM','SMH','MSFT','AMD','ASML'];
 for(const locale of additionalPublicLanguages){
  for(const symbol of symbols){
   const path=`/${locale}/assets/${symbol}/`;
   const profile=localizedPublicMetadata(locale,`assets/${symbol}`);
   const hit=searchCatalog(symbol,'all',locale)[0];
   assert.equal(hit.href,path);
   assert.ok(hit.title.endsWith(profile.name));
   assert.equal(hit.summary,profile.description);
   const html=await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
   assert.ok(html.includes(profile.name));
   assert.ok(html.includes('id="asset-dividends"'));
   assert.ok(html.includes(`href="/${locale}/macro/?market=`));
   if(symbol==='7203'||symbol==='005930'||symbol==='000660'){
    assert.ok(html.includes(findPublicInstrument(symbol).issuerUrl));
    assert.match(html,/news-story-summary" lang="(?:ja|ko|es)"/);
    assert.ok(!html.includes('id="financials"'));
   }else if(symbol==='ASML'){
    assert.ok(html.includes(findPublicInstrument(symbol).issuerUrl));
    assert.ok(html.includes(`href="/${locale}/study/"`));
    assert.ok(!html.includes('symbols=ASML%2CIVV'));
   }else{
    const comparison=symbol==='QQQM'?nasdaqFundComparisonHref(locale):`/${locale}/study/?case=ai-capex&symbols=${symbol}%2CIVV`;
    assert.ok(html.includes(`href="${comparison.replaceAll('&','&amp;')}`));
    assert.ok(html.includes(`memberLang=${locale}#portfolio`));
   }
   if(symbol==='AMD'||symbol==='ASML'){
    const guide=`news/${symbol.toLowerCase()}-stock-research/`;
    assert.ok(html.includes(`href="/${locale}/${guide}"`));
    assert.deepEqual(articleReaderReturn(locale,`?reader=asset&symbol=${symbol}&days=90`,[symbol]),
     {kind:'asset',href:`/${locale}/assets/${symbol}/?days=90#asset-updates`});
   }
  }
 }
});

test('localized comparison and plans preserve study parameters and render original entitlement states',async()=>{
 const headings={
  ja:['データ・投資対象・リスクを比較','会員プラン','購入受付前'],
  ko:['데이터·익스포저·위험 비교','회원 요금제','구매 미개시'],
  es:['Compare datos, exposición y riesgo','Planes de membresía','Compra no disponible'],
 };
 for(const [language,[studyHeading,pricingHeading,closed]] of Object.entries(headings)){
  const study=await readFile(`cloudflare-dist/client/${language}/study/index.html`,'utf8');
  const pricing=await readFile(`cloudflare-dist/client/${language}/pricing/index.html`,'utf8');
  assert.ok(study.includes(`<h1>${studyHeading}</h1>`));
  assert.ok(pricing.includes(`<h1>${pricingHeading}</h1>`));
  assert.ok(pricing.includes(`disabled="">${closed}</button>`));
  assert.ok(study.includes(`href="/${language}/pricing/?return=`));
  const query='?case=ai-capex&symbols=NVDA%2CIVV&period=annual&benchmark=QQQM&metric=netIncome';
  const target=`/${language}/study/${query}`;
  const auth=new URL(loginHref(language,`/${language}/study/`,query),'https://quantpathlabs.com');
  assert.equal(auth.searchParams.get('return'),target);
  assert.equal(auth.searchParams.get('memberLang'),language);
  assert.equal(safeReturnPath(target,language),target);
 }
});

test('the five gold and FX pages link to IAU with a validated, shareable chart selection',async()=>{
 const query='?fx=ecb-eurUsd&fxRange=last30';
 const selection=readFxSelection(query);
 assert.equal(fxSelectionQuery(selection),query);
 assert.equal(fxSelectionQuery(readFxSelection('?fx=unknown&fxRange=week')),'');
 const params=new URLSearchParams('days=90&fx=invalid&fxRange=last30');
 assert.equal(writeFxSelection(params,{seriesId:'h10-usdTwd',range:'all'}).toString(),'days=90');
 const title={
  en:'Gold &amp; currencies',ja:'金・外国為替',ko:'금·외환',es:'Oro y divisas','zh-hant':'黃金與外匯',
 };
 const fee={
  en:'Annual sponsor fee',ja:'年間スポンサー報酬率',ko:'연간 스폰서 수수료율',es:'Comisión anual del patrocinador',
  'zh-hant':'年度信託發起人費用率',
 };
 for(const locale of publicLanguages){
  const markets=`/${locale}/markets/`;
  const iau=`/${locale}/assets/IAU/`;
  const marketHtml=await readFile(`cloudflare-dist/client${markets}index.html`,'utf8');
  const assetHtml=await readFile(`cloudflare-dist/client${iau}index.html`,'utf8');
  assert.ok(marketHtml.includes(`<h1>${title[locale]}</h1>`),markets);
  assert.match(marketHtml,/class="cross-rate-chart"/);
  assert.ok(marketHtml.includes(`href="${iau}"`));
  assert.ok(assetHtml.includes(`href="${markets}#gold-research"`));
  assert.ok(assetHtml.includes(fee[locale]));
  assert.ok(assetHtml.includes('https://www.ishares.com/us/products/239561/ishares-gold-trust'));
  assert.equal(safeReturnPath(markets+query,locale),markets+query);
  assert.equal(safeReturnPath(iau+query,locale),iau+query);
  assert.equal(searchCatalog('IAU','etf',locale)[0]?.href,iau);
 }
});

test('translated research keeps the full article, original sources and a localized figure in each language',async()=>{
 for(const [id,translations] of Object.entries(newsArticleTranslations)){
  const item=publishedNews.find(article=>article.id===id);
  assert.equal(publicPageLocales(`news/${id}`).length,5);
  for(const locale of additionalPublicLanguages){
   const path=`/${locale}/news/${id}/`;
   const {title,summary,sections,sourceLabels,figure}=translations[locale];
   const html=await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
   for (const text of [title,summary,figure.title,figure.note,...figure.labels,...sourceLabels,...sections.flat()]){
    assert.ok(html.includes(text.replaceAll('&','&amp;').replaceAll("'",'&#x27;')),path+' contains '+text.slice(0,50));
   }
   assert.match(html,/id="article-evidence"[^>]+data-visual-role="evidence"/);
   for(const source of item.sources)assert.ok(html.includes(source.url.replaceAll('&','&amp;')));
   assert.ok(html.includes(item.en.image),path+' links the reference image');
   const comparison=item.symbols[0]==='SGOV'?`/${locale}/study/?case=policy-rates&symbols=SGOV%2CBND`:
    coreEtfComparisonHref(locale,item.symbols[0])??(['qqqm-fund-research','qqq-fund-research'].includes(id)
    ?nasdaqFundComparisonHref(locale):`/${locale}/study/?case=${id==='iau-fund-research'?'inflation':'ai-capex'}&symbols=${item.symbols[0]}%2CIVV`);
   if(findInstrument(item.symbols[0]).newsOnly){
    assert.ok(!html.includes(comparison.replaceAll('&','&amp;')));
   }else{
    assert.ok(html.includes(comparison.replaceAll('&','&amp;')));
   }
   const ld=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
   assert.equal(ld.inLanguage,locale);
   assert.equal(ld.headline,title);
   assert.equal(ld.description,summary);
   assert.ok(figure.labels.length===articleFigureValues[id].values.length);
   assert.ok(searchCatalog(item.symbols[0],'article',locale).some(result=>result.id===id&&result.title===title&&result.href===path));
  }
  assert.throws(()=>validateNewsArticles([{...item,ja:{...item.ja,sections:[]}}]),/Incomplete localized research/);
 }
 assert.deepEqual(articleReaderReturn('es','?reader=asset&symbol=QQQM&days=90',['QQQM']),
  {kind:'asset',href:'/es/assets/QQQM/?days=90#asset-updates'});
 assert.equal(articleReaderReturn('es','?reader=asset&symbol=NVDA&days=90',['QQQM']),null);
 const archive=articleReaderReturn('ko','?reader=1&readerLocale=es&q=QQQM&market=US&from=2026-12-01&researchPage=2');
 assert.equal(archive.href,'/ko/news/articles/?q=QQQM&market=US&from=2026-12-01&researchPage=2#stock-articles');
});

test('both Nasdaq-100 profiles and guides open a valid two-fund comparison in every language',async()=>{
 for(const locale of publicLanguages){
  const href=nasdaqFundComparisonHref(locale);
  const url=new URL(href,'https://quantpathlabs.com');
  const journey=journeyFromQuery(url.search);
  assert.deepEqual(journey.symbols,['QQQM','QQQ']);
  assert.equal(journey.caseId,'nasdaq-100-funds');
  assert.equal(journey.benchmark,'IVV');
  assert.equal(searchCatalog('QQQ','etf',locale)[0]?.href,`/${locale}/assets/QQQ/`);
  for(const path of ['assets/QQQ','assets/QQQM','news/qqqm-fund-research','news/qqq-fund-research']){
   const html=await readFile(`cloudflare-dist/client/${locale}/${path}/index.html`,'utf8');
   assert.ok(html.includes(`href="${href.replaceAll('&','&amp;')}"`),`${locale}/${path}`);
  }
 }
});

test('ETF guides, profiles and comparison cases agree in all five languages',async()=>{
 const pairs={
  us:{symbols:['IVV','VTI'],caseId:'us-core-funds',benchmark:'IVV'},
  taiwan:{symbols:['0050','006208'],caseId:'taiwan-50-funds',benchmark:'0050'},
 };
 for(const locale of publicLanguages){
  for(const [pair,{symbols,caseId,benchmark}] of Object.entries(pairs)){
   const href=coreEtfComparisonHref(locale,symbols[0]);
   assert.equal(coreEtfComparisonHref(locale,symbols[1]),href);
   assert.deepEqual(journeyFromQuery(new URL(href,'https://quantpathlabs.com').search),
    {version:1,caseId,symbols,period:'ttm',benchmark,notes:''});
   const guides=Object.keys(coreEtfArticlePair).filter(id=>coreEtfArticlePair[id]===pair);
   for(const [type,ids] of [['assets',symbols],['news',guides]]){
    for(const id of ids){
     const page=`${type}/${id}`;
     assert.deepEqual(publicPageLocales(page),publicLanguages);
     const html=await readFile(`cloudflare-dist/client/${locale}/${page}/index.html`,'utf8');
     assert.ok(html.includes(`href="${href.replaceAll('&','&amp;')}"`),`${locale}/${page}`);
     if(type==='news')assert.match(html,/id="article-evidence"/);
    }
   }
  }
  assert.equal(searchCatalog('VTI','etf',locale)[0]?.href,`/${locale}/assets/VTI/`);
 }
});

test('methodology links to its model guide and translated recovery evidence in each language',async()=>{
 const manifest=JSON.parse(await readFile('data/recovery-readiness.json','utf8'));
 const guide=articles.find(item=>item.id==='compare-models-fairly');
 const headings=['Research methodology','調査方法','리서치 방법론','Metodología de análisis','研究方法'];
 for(const [index,locale] of publicLanguages.entries()){
  const root=`cloudflare-dist/client/${locale}/`;
  const html=await readFile(root+'methodology/index.html','utf8');
  const guidePath=`/${locale}/library/${guide.id}/`;
  assert.ok(html.includes(`<h1>${headings[index]}</h1>`),locale);
  assert.ok(html.includes(`href="${guidePath}"`));
  assert.ok(html.includes('id="recovery-readiness-title"'));
  assert.ok(searchCatalog(guide[locale].title,'guide',locale).some(result=>result.href===guidePath));
  const guideHtml=await readFile(root+`library/${guide.id}/index.html`,'utf8');
  for(const [heading,body] of guide[locale].sections){
   assert.ok(guideHtml.includes(heading),locale);
   assert.ok(guideHtml.includes(body),locale);
  }
  for(const gate of manifest.gates){
   assert.ok(gate.label[locale]?.trim(),gate.id);
   assert.ok(gate.detail[locale]?.trim(),gate.id);
  }
 }
});

test('IAU NAV evidence is reproducible and available in all five languages',async()=>{
 const {start,end,snapshot}=iauEvidence;
 assert.equal((100*iauCalculations.usdReturn).toFixed(2),'-0.90');
 assert.equal((100*iauCalculations.twdReturn).toFixed(2),'-0.69');
 assert.equal((100*iauCalculations.closePremium).toFixed(2),'1.63');
 const snapshotData=JSON.parse(await readFile('data/market-context.json','utf8'));
 for (const point of [start,end]){
  const publishedFx=snapshotData.sources.h10.rows.find(row=>row.date===point.date);
  if(publishedFx)assert.equal(publishedFx.usdTwd,point.fx);
 }
 assert.deepEqual(crossRates({date:end.date,usdTwd:32,eurUsd:1.125}),{date:end.date,usdTwd:32,eurUsd:1.125,eurTwd:36});
 assert.deepEqual(crossRates({date:end.date,usdJpy:160,eurUsd:1.125}),{date:end.date,usdJpy:160,eurUsd:1.125});
 for(const locale of publicLanguages){
  const html=await readFile(`cloudflare-dist/client/${locale}/news/iau-fund-research/index.html`,'utf8');
  for(const date of [start.date,end.date,snapshot.date])assert.ok(html.includes(`dateTime="${date}"`),locale);
  assert.match(html,/id="iau-research-evidence"/);
  assert.match(html,/68[.,]908111/);
  assert.match(html,/68[.,]285213/);
  assert.match(html,/32[.,]87/);
  assert.match(html,/32[.,]94/);
  assert.match(html,/-0[.,]90/);
  assert.match(html,/-0[.,]69/);
  assert.match(html,/1[.,]63/);
 }
});

test('missing pages have localized, non-indexable recovery pages instead of the home shell',async()=>{
 const config=await readFile('wrangler.jsonc','utf8');
 assert.match(config,/"not_found_handling"\s*:\s*"404-page"/);
 assert.equal(publicRoute('/zh-hant/news/nonexistent/'),null);
 for(const [locale,language,heading] of [['en','en','Page not found'],['zh-hant','zh-Hant','找不到這個頁面']]){
  const html=await readFile(`cloudflare-dist/client/${locale}/404.html`,'utf8');
  assert.ok(html.includes(`<html lang="${language}">`));
  assert.ok(html.includes(`<h1>${heading}</h1>`));
  assert.ok(html.includes('name="robots" content="noindex"'));
  assert.ok(html.includes(`href="/${locale}/news/articles/"`));
  assert.ok(!html.includes('rel="canonical"'));
 }
});

test('instrument directory keeps comparison and the first page of results visible together',async()=>{
 for(const locale of ['en','zh-hant']){
  const html=await readFile(`cloudflare-dist/client/${locale}/research/index.html`,'utf8');
  const results=html.match(/id="instrument-results"[^>]*>(.*?)<\/div>/)?.[1]??'';
  assert.equal([...results.matchAll(/<a href=/g)].length,8);
  assert.ok(html.indexOf('href="#comparison"')<html.indexOf('id="instrument-results"'));
  const markets=html.match(/<select[^>]*>[^<]*<option value=""[^>]*>.*?<\/select>/)?.[0]??'';
  assert.match(markets,/value="US".*value="JP".*value="KR".*value="TW"/);
  assert.ok(html.includes(`href="/${locale}/library/biotech-etf-comparison/"`));
  assert.ok(html.includes(`href="/${locale}/digital/"`));
  const fund=await readFile(`cloudflare-dist/client/${locale}/assets/0050/index.html`,'utf8');
  assert.ok(fund.indexOf('id="asset-research"')<fund.indexOf('id="asset-updates"'));
  for(const id of ['asset-research','asset-updates','asset-calendar','asset-dividends']){
   assert.ok(fund.includes(`href="#${id}"`)&&fund.includes(`id="${id}"`));
  }
  assert.match(fund,/class="fund-profile-evidence"/);
  const peers=fund.match(/class="public-note asset-related-profiles">(.*?)<\/section>/)?.[1]??'';
  assert.ok(peers.includes(`href="/${locale}/assets/006208/"`));
  assert.ok(!peers.includes(`href="/${locale}/assets/IVV/"`));
 }
});

test('sitemap reflects article revisions and pairs localized canonicals', async () => {
 const sitemap = await readFile('cloudflare-dist/client/sitemap.xml', 'utf8');
 assert.ok(sitemap.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
 const dates = new Map([
  ...articles.map(article => [`library/${article.id}`, article.updated]),
  ...publishedNews.map(article => [`news/${article.id}`, article.updated]),
 ]);
 const records = new Map([...sitemap.matchAll(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g)].map(match => [match[1], match[2]]));
 const researchCanonicalPaths = Object.keys(researchLocaleTags).flatMap(locale =>
  researchPagesForLocale(locale).filter(page => findPublicResearchReport(page)?.status!=='pilot'));
 const additionalArchivePages=(ARTICLE_ARCHIVE_PAGE_COUNT-1)*publicPageLocales('news/articles').length;
 assert.equal(records.size, pages.reduce((count,page)=>count+publicPageLocales(page).length,0) + researchCanonicalPaths.length + additionalArchivePages);
 for (const page of pages) {
  const suffix = page ? `${page}/` : '';
  const en = `https://quantpathlabs.com/en/${suffix}`;
  const zh = `https://quantpathlabs.com/zh-hant/${suffix}`;
  for (const url of [en, zh]) {
   const record = records.get(url);
   assert.ok(record, `Missing sitemap entry for ${url}`);
   assert.ok(record.includes(`<xhtml:link rel="alternate" hreflang="en" href="${en}"/>`));
   assert.ok(record.includes(`<xhtml:link rel="alternate" hreflang="zh-Hant" href="${zh}"/>`));
   assert.ok(record.includes(`<xhtml:link rel="alternate" hreflang="x-default" href="${en}"/>`));
   assert.equal(record.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1], dates.get(page));
  }
 }
});

test('five-language research URLs preserve report identity, filter safety and publishing state', async () => {
 const locales = Object.keys(researchLocaleTags);
 const dictionaryKeys = Object.keys(researchEditionCopy.en);
 const sitemap = await readFile('cloudflare-dist/client/sitemap.xml','utf8');
 for (const locale of locales) {
  const copy = researchEditionCopy[locale];
  assert.deepEqual(Object.keys(copy),dictionaryKeys,locale);
  const pages = researchPagesForLocale(locale);
  assert.ok(pages.length>1,locale);
  for (const page of pages) {
   const path=`/${locale}/${page}/`;
   const report=findPublicResearchReport(page);
   const html=await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
   assert.deepEqual(publicRoute(path),{locale,page});
   assert.match(html,new RegExp(`<html lang="${researchLocaleTags[locale]}">`));
   assert.match(html,/<h1>.+?<\/h1>/);
   assert.ok(html.includes(`rel="canonical" href="https://quantpathlabs.com${path}"`));
   if(report?.status==='pilot'){
    assert.ok(html.includes('name="robots" content="noindex,follow"'));
    assert.ok(!sitemap.includes(`<loc>https://quantpathlabs.com${path}</loc>`));
   }else{
    assert.ok(sitemap.includes(`<loc>https://quantpathlabs.com${path}</loc>`));
   }
   for(const alternate of locales.filter(item=>item!==locale)){
    if(!report||report.translations[alternate]){
     assert.ok(html.includes(`href="/${alternate}/${page}/"`),`${path} → ${alternate}`);
     if(report?.status!=='pilot')assert.ok(html.includes(`hreflang="${researchLocaleTags[alternate]}"`));
    }
   }
   if(report?.chart){
    assert.ok(html.includes('<table>')&&html.includes('<caption>')&&html.includes('<th scope="col">'));
    assert.ok(html.includes('edition-chart-bars" aria-hidden="true"'));
    for (const source of report.sources) assert.ok(html.includes(`id="source-${source.id}"`));
   }
  }
 }
 assert.deepEqual(publicRoute('/ja/'),{locale:'ja',page:''});
 assert.deepEqual(publicRoute('/ja/library/'),{locale:'ja',page:'library'});
 assert.equal(publicRoute('/ko/reports/unknown-edition/'),null);
 assert.equal(safeReturnPath('/ja/reports/?topic=ai&format=deep&day=2026-12-05&private=ignored','en'),
  '/ja/reports/?topic=ai&format=deep&day=2026-12-05');
 assert.equal(loginHref('es','/es/reports/'),'/en/?return=%2Fes%2Freports%2F&memberLang=es#login');
 const filtered = matchingPublicResearchReports('en',readResearchReportFilters('?symbol=nvda&focus=stock&day=2026-02-30'));
 assert.equal(filtered.length,1);
 assert.equal(filtered[0].primary.symbol,'NVDA');
 assert.deepEqual(researchPublicationWeek('2026-12-05'),{start:'2026-11-30',end:'2026-12-06'});
});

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
  assert.ok(html.includes('name="robots" content="max-image-preview:large"'));
 }
});

test('every covered stock links to its own bilingual source-backed research', async () => {
 const stocks = publicInstruments.filter(item => item.type === 'stock');
 assert.ok(stockArticles.length > 10);
 assert.ok(stocks.some(item => item.symbol === 'WDAY'));
 const sitemap = await readFile('cloudflare-dist/client/sitemap.xml','utf8');
 for (const stock of stocks) {
  const article = stockArticles.find(item => item.symbols.includes(stock.symbol));
  assert.ok(article, `Missing article for ${stock.symbol}`);
  for (const locale of ['en','zh-hant']) {
   const path = `/${locale}/news/${article.id}/`;
   const assetHtml = await readFile(`cloudflare-dist/client/${locale}/assets/${stock.symbol}/index.html`,'utf8');
   const articleHtml = await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
   assert.ok(assetHtml.includes(`href="${path}"`), `Missing asset link for ${stock.symbol} in ${locale}`);
   assert.ok(assetHtml.includes(`/news/articles/?q=${stock.symbol}`));
   assert.ok(sitemap.includes(`https://quantpathlabs.com${path}`));
   assert.equal(searchCatalog(stock.symbol, 'article', locale)[0]?.href, path);
   assert.ok(article[locale].sections.length >= 3);
   assert.ok(article.sources.every(source => source.url.startsWith('https://')));
   const structured = JSON.parse(articleHtml.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
   assert.equal(structured['@type'], article.category === 'stock-research' ? 'Article' : 'NewsArticle');
  }
 }
 assert.equal(stockArticles.filter(item => item.symbols.includes('2330') || item.symbols.includes('TSM')).length, 1);
 assert.deepEqual(searchCatalog('P', 'article').map(item => item.id), ['p-stock-research']);
 assert.ok(searchCatalog('輝達', 'article', 'zh-hant').some(item => item.id === 'nvda-stock-research'));
 assert.ok(searchCatalog('超微', 'article', 'zh-hant').some(item => item.id === 'amd-stock-research'));
 const hub = await readFile('cloudflare-dist/client/zh-hant/news/index.html','utf8');
 assert.ok(hub.includes('id="stock-articles"'));
 assert.ok(hub.includes('搜尋新聞與投資研究'));
 const marketLinks=hub.match(/<nav class="news-market-links"[^>]*>(.*?)<\/nav>/s)?.[1];
 assert.ok(marketLinks);
 for(const [market,name] of [['US','美股'],['JP','日股'],['KR','韓股'],['TW','台股']]){
  assert.ok(marketLinks.includes(`href="/zh-hant/news/?market=${market}#news-search">${name}</a>`));
 }
 assert.match(hub,/<nav class="news-topic-links"[^>]+aria-label="投資主題"[^>]*>[^]*?href="\/zh-hant\/news\/articles\/\?newsTopic=biotech"[^>]*>生技<\/a>[^]*?href="\/zh-hant\/news\/articles\/\?newsTopic=crypto"[^>]*>加密貨幣<\/a>/);
 assert.ok(hub.includes('>我的標的</button>'));
 assert.equal((hub.match(/type="search"/g) || []).length,1);
 const home = await readFile('cloudflare-dist/client/zh-hant/index.html','utf8');
 assert.match(home,/<nav class="home-calendar-shortcuts"[^>]*>.*href="\/zh-hant\/macro\/#calendar".*href="\/zh-hant\/macro\/\?type=dividend&amp;days=10#calendar".*?<\/nav>/s);
 assert.match(home,/<label class="home-news-markets"[^>]*>[^]*?>美股<\/option>[^]*?>日股<\/option>[^]*?>韓股<\/option>[^]*?>台股<\/option>/);
 assert.match(home,/>依主題<\/button>[\s\S]*>依標的<\/button>/);
 assert.match(home,/>生技<\/button>[\s\S]*>加密貨幣<\/button>/);
 assert.ok(home.includes('/zh-hant/news/?group=mine#news-search'));
 assert.ok(home.includes('/zh-hant/news/articles/'));
});

test('the Workday analysis retains its canonical link and publishes paired valuation and sources', async () => {
 const article = publishedNews.find(item => item.id === 'wday-stock-research');
 assert.ok(article.featured);
 assert.ok(article.sources.some(source => new URL(source.url).hostname === 'www.sec.gov'));
 const formatNumber = value => String(value).replace(/[^\d.]/g,'');
 for (const locale of ['en','zh-hant']) {
  const {headers, rows} = article[locale].valuationTable;
  for (const row of rows) {
   assert.equal(row.length, headers.length);
   assert.equal(Math.round(Number(formatNumber(row[2])) * Number(formatNumber(row[5]))), Number(formatNumber(row[6])));
  }
  const path = `/${locale}/news/${article.id}/`;
  const html = await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
  const home = await readFile(`cloudflare-dist/client/${locale}/index.html`,'utf8');
  assert.ok(html.includes('class="article-valuation-table"'));
  assert.ok(html.includes('max-image-preview:large'));
  assert.ok(html.includes(editorialVisualFor(article,locale).evidence.src));
  assert.ok(html.includes(`/${locale}/news/?q=WDAY&amp;group=official#official-company-updates`));
  assert.ok(home.includes(`href="${path}"`));
 }
});

test('editorial covers, social previews and evidence have distinct localized roles', async () => {
 const ids=['sgov-30-day-sec-yield-vs-trailing-yield','0050-006208-how-to-compare-same-index-etfs',
  'wday-stock-research','hyundai-ulsan-ev-ramp-2026'];
 for(const locale of ['en','zh-hant']){
  const home=await readFile(`cloudflare-dist/client/${locale}/index.html`,'utf8');
  const archive=await readFile(`cloudflare-dist/client/${locale}/news/articles/index.html`,'utf8');
  assert.equal((home.match(/home-news-story--lead/g)||[]).length,1);
  assert.equal((home.match(/home-news-story--thumbnail/g)||[]).length,2);
  assert.equal((archive.match(/news-story-with-image--lead/g)||[]).length,1);
  assert.equal((archive.match(/news-story-with-image--thumbnail/g)||[]).length,2);
  for(const id of ids){
   const article=publishedNews.find(item=>item.id===id);
   const {cover,share,evidence}=editorialVisualFor(article,locale);
   const html=await readFile(`cloudflare-dist/client/${locale}/news/${id}/index.html`,'utf8');
   assert.ok(html.includes(`property="og:image" content="https://quantpathlabs.com${share.src}"`));
   assert.ok(html.includes(evidence.src));
   assert.equal(new Set([cover.src,share.src,evidence.src]).size,3);
   for(const image of [cover,share,evidence]){
    assert.ok((await readFile(`cloudflare-dist/client${image.src}`)).length>0);
   }
  }
 }
});

test('December 2 official results produce three substantive bilingual article updates', () => {
 const expected = new Map([
  ['mrvl-stock-research','3.155 billion'],
  ['mdb-stock-research','781.7 million'],
  ['ntap-stock-research','2.300 billion'],
 ]);
 for (const [id, fact] of expected) {
  const article = publishedNews.find(item => item.id === id);
  assert.equal(article.updated,'2026-12-02');
  assert.equal(article.disclosed,'2026-12-01');
  assert.ok(article.sources.some(source => new URL(source.url).hostname === 'www.sec.gov' && source.url.endsWith('-index.htm')));
  assert.ok(article.en.sections.some(([,body]) => body.includes(fact)));
  assert.equal(article.en.sections.length,article['zh-hant'].sections.length);
 }
});

test('news reader keeps localized deep links and applies exact ticker, aliases, sector, market and dates', () => {
 const shared = readNewsReaderFilters('?q=台積電&market=TW&theme=chips&from=2026-11-29&to=2026-12-01&group=research&researchPage=2&offset=12');
 const link = newsReaderHref('en',shared,'#stock-articles');
 assert.deepEqual(readNewsReaderFilters(new URL(link,'https://quantpathlabs.com').search),shared);
 assert.deepEqual(matchingResearchArticles(stockArticles,shared).map(item=>item.id),['tsmc-october-2026-revenue']);
 for(const [query,ids] of [['ai',['ai-stock-research']],['P',['p-stock-research']],
  ['輝達',['nvda-stock-research','nvda-fy27-q3-extra-week-and-margins']],['Workday',['wday-stock-research']]]){
  assert.deepEqual(matchingResearchArticles(stockArticles,{...readNewsReaderFilters(),q:query}).map(item=>item.id),ids);
 }
 assert.equal(readNewsReaderFilters('?stock=wday').q,'WDAY');
 assert.equal(readNewsReaderFilters('?symbol=2330').q,'2330');
 assert.equal(readNewsReaderFilters('?from=2026-02-31&group=bogus').from,'');
 assert.equal(readNewsReaderFilters('?offset=90000').offset,10000);
 assert.equal(readNewsReaderFilters('?market=JP&group=mine').group,'mine');
 assert.equal(readNewsReaderFilters('?market=KR').market,'KR');
 const japanExposure=publishedNews.filter(item=>item.symbols.includes('EWJ'));
 assert.equal(matchingResearchArticles(japanExposure,readNewsReaderFilters('?market=JP')).length,0);
 assert.equal(matchingResearchArticles(japanExposure,readNewsReaderFilters('?market=US')).length,1);
 assert.equal(matchingResearchArticles(stockArticles,{...shared,to:'2026-11-30'}).length,0);
 assert.equal(matchingResearchArticles(stockArticles,{...shared,theme:'security'}).length,0);
});

test('daily articles keep discoverable bilingual pages and non-catalog market searches', async () => {
 const daily = publishedNews.filter(item => item.published === '2026-12-04');
 assert.equal(daily.length,12);
 for (const [query,id] of [['?market=JP&q=690A.T','jpx-690a-691a-listing-2026'],
  ['?market=KR&q=005380.KS','hyundai-ulsan-ev-ramp-2026'],
  ['?market=US&q=CPI','us-october-cpi-and-missing-annual-comparison-2026']]) {
  assert.ok(matchingResearchArticles(daily,readNewsReaderFilters(query)).some(item => item.id === id));
 }
 assert.equal(matchingResearchArticles(daily,readNewsReaderFilters('?market=JP&to=2026-12-03')).length,0);
 for (const item of daily) for (const locale of ['en','zh-hant']) {
  const evidence = editorialVisualFor(item,locale)?.evidence;
  const image = evidence?.src ?? item[locale].image;
  const html = await readFile(`cloudflare-dist/client/${locale}/news/${item.id}/index.html`,'utf8');
  assert.ok((evidence?.alt ?? item[locale].imageAlt) && html.includes(`src="${image}"`));
  assert.ok((await readFile(`cloudflare-dist/client${image}`)).length>0);
 }
});

test('article market filters preserve sourced cross-market coverage and dual listings', () => {
 assert.deepEqual(NEWS_MARKETS,['US','JP','KR','TW']);
 const {articles}=latestEditorialEdition(publishedNews);
 const swap='japan-korea-currency-swap-2026';
 for(const market of ['JP','KR']){
  const matches=matchingResearchArticles(articles,readNewsReaderFilters('?market='+market));
  assert.ok(matches.some(article=>article.id===swap));
  assert.ok(matches.every(article=>articleMarketCodes(article).includes(market)));
 }
 const noJapanCoverage=matchingResearchArticles(articles,readNewsReaderFilters('?market=JP&to=2026-12-03'));
 assert.deepEqual(noJapanCoverage,[]);
 assert.deepEqual(articleMarketCodes(publishedNews.find(article=>article.market==='TWSE · NYSE')),['US','TW']);
 assert.deepEqual(articleMarketCodes(articles.find(article=>article.id===swap)),['JP','KR']);
});

test('the paired article directories expose the latest edition and stable crawl links', async () => {
 const edition=latestEditorialEdition(publishedNews);
 assert.equal(edition.day,'2026-12-04');
 assert.equal(edition.articles.length,12);
 assert.equal(edition.articles.filter(article=>articleResearchFocus(article)==='entry').length,2);
 assert.equal(edition.articles.filter(article=>articleResearchFocus(article)==='trend').length,2);
 for(const locale of ['en','zh-hant']){
  const path=articleDirectoryHref(locale);
  const html=await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
  const hub=await readFile(`cloudflare-dist/client/${locale}/news/index.html`,'utf8');
  assert.equal(publicRoute(path).page,'news/articles');
  assert.ok(html.includes(`rel="canonical" href="https://quantpathlabs.com${path}"`));
  const official=hub.indexOf('id="official-company-updates"');
  assert.ok(official>=0 && official<hub.indexOf('id="stock-articles"'),'The news overview leads with dated filings before the latest analysis');
  for(const item of edition.articles) assert.ok(html.includes(`href="/${locale}/news/${item.id}/"`));
  const entry=edition.articles.find(item=>item.id==='0050-006208-entry-watch-december-2026');
  const trend=edition.articles.find(item=>item.id==='us-market-trend-after-december-3-close-2026');
  const card=item=>html.split(`href="/${locale}/news/${item.id}/"`)[1].split('</article>')[0];
  assert.equal([...card(entry).matchAll(/<time\b/g)].length,1);
  assert.ok(card(trend).includes(locale==='en'?'Published ':'發布 '));
 }
 const filters=readNewsReaderFilters('?q=CPI&market=US&topic=macro&from=2026-12-04&to=2026-12-04',{articleIndex:true});
 const link=new URL(articleDirectoryHref('en',filters),'https://quantpathlabs.com');
 assert.deepEqual(readNewsReaderFilters(link.search,{articleIndex:true}),filters);
 assert.equal(readNewsReaderFilters('?topic=macro').topic,'');
 assert.deepEqual(matchingResearchArticles(publishedNews,filters).map(item=>item.id),['us-october-cpi-and-missing-annual-comparison-2026']);
 assert.equal(matchingResearchArticles(publishedNews,{...filters,topic:'etf'}).length,0);
 assert.ok(matchingResearchArticles(edition.articles,readNewsReaderFilters('?market=JP&topic=etf',{articleIndex:true}))
  .some(item=>item.id==='jpx-690a-691a-listing-2026'));
 assert.ok(matchingResearchArticles(edition.articles,readNewsReaderFilters('?market=TW&topic=etf',{articleIndex:true}))
  .some(item=>item.id==='006208-split-proposal-vote-december-2026'));
});

test('homepage research topics survive archive and article return URLs, and the two guides resolve in both languages', async () => {
 const filters=readNewsReaderFilters('?market=US&newsTopic=ai-semiconductors',{articleIndex:true});
 assert.equal(filters.newsTopic,'ai-semiconductors');
 assert.equal(readNewsReaderFilters('?newsTopic=unknown',{articleIndex:true}).newsTopic,'');
 assert.equal(readNewsReaderFilters('?newsTopic=biotech&group=official').newsTopic,'biotech');
 const official=readNewsReaderFilters('?newsTopic=semiconductors&group=official&market=JP');
 assert.equal(newsReaderHref('ja',official),'/ja/news/?market=JP&group=official&newsTopic=semiconductors#news-search');
 for(const locale of ['en','zh-hant']) {
  const archive=articleDirectoryHref(locale,filters);
  const context=articleReaderContext(filters);
  assert.match(archive,/market=US&newsTopic=ai-semiconductors$/);
  assert.equal(articleReaderReturn(locale,context).href,archive+'#stock-articles');
  for(const id of ['biotech-etf-comparison','crypto-spot-etp-basics']) {
   const path=`/${locale}/library/${id}/`;
   const guide=articles.find(item=>item.id===id);
   assert.equal(guide.sources.length,2);
   const html=await readFile(`cloudflare-dist/client${path}index.html`,'utf8');
   assert.match(html,/<h1>/);
   assert.ok(html.includes(`rel="canonical" href="https://quantpathlabs.com${path}"`));
   assert.ok(guide.sources.every(source=>html.includes(source.url)));
  }
 }
});

test('public thematic guides and the report index use the requested language in search', async () => {
 for (const locale of publicLanguages) {
  for (const id of ['biotech-etf-comparison','crypto-spot-etp-basics']) {
   const guide=articles.find(item=>item.id===id);
   const link=`/${locale}/library/${id}/`;
   const html=await readFile(`cloudflare-dist/client${link}index.html`,'utf8');
   assert.ok(html.includes(guide[locale].title));
   assert.ok(html.includes(guide[locale].sections[0][0]));
   assert.ok(guide.sources.every(source=>html.includes(source.url)));
   assert.ok(searchCatalog(guide[locale].title,'guide',locale).some(item=>item.href===link));
  }
  const searchResults=searchCatalog('','report',locale);
  const entries=publicResearchReports(locale);
  assert.equal(searchResults.length,entries.filter(report=>report.status==='published').length);
  assert.ok(entries.filter(report=>report.status==='pilot').every(report=>!searchResults.some(result=>result.id===report.id)));
  for (const report of entries.filter(item=>item.status==='published')) {
   const link=`/${locale}/reports/${report.id}/`;
   assert.ok(searchCatalog(report.id,'report',locale).some(item=>item.href===link&&item.title===report.translations[locale].title));
  }
 }
});

test('the library and tools link translated guides, labeled fallback guides and member workspaces', async () => {
 const headings={ja:['リサーチ資料室','リサーチツール','ガイドを検索'],ko:['리서치 자료실','리서치 도구','가이드 검색'],es:['Biblioteca de análisis','Herramientas de análisis','Buscar guías']};
 const guide=articles.find(item=>item.id==='stock-etf-research');
 for(const [locale,[libraryTitle,toolsTitle,searchLabel]] of Object.entries(headings)){
  const root=`cloudflare-dist/client/${locale}`;
  const [library,tools,article]=await Promise.all(['library/','tools/','library/stock-etf-research/'].map(path=>readFile(`${root}/${path}index.html`,'utf8')));
  assert.ok(library.includes(`<h1>${libraryTitle}</h1>`));
  assert.ok(library.includes(searchLabel));
  assert.ok(library.includes(`href="/${locale}/library/stock-etf-research/" hrefLang="${locale}"`));
  assert.match(library,/href="\/en\/library\/independent-draws\/" hrefLang="en" lang="en">[^<]+<\/a><small class="public-link-language" lang="en">English<\/small>/);
  assert.ok(article.includes(`<h1>${guide[locale].title}</h1>`));
  assert.ok(guide.sources.every(source=>article.includes(source.url)));
  assert.ok(article.includes(`href="/${locale}/library/"`));
  assert.ok(tools.includes(`<h1>${toolsTitle}</h1>`));
  assert.ok(tools.includes(`href="/${locale}/library/"`));
  assert.ok(tools.includes(`href="/${locale}/tools/#lottery"`));
  assert.ok(tools.includes(`href="/en/?memberLang=${locale}#analysis"`));
  assert.match(tools,/href="\/en\/lottery\/" hrefLang="en"[^>]*>[^<]+<small class="public-link-language" lang="en">English<\/small>/);
  assert.equal(safeReturnPath(`/${locale}/library/?q=ETF&topic=investing`,locale),`/${locale}/library/?q=ETF&topic=investing`);
  assert.ok(searchCatalog(guide[locale].title,'guide',locale).some(item=>item.href===`/${locale}/library/stock-etf-research/`));
 }
});

test('article return keeps the source surface and valid reader filters', () => {
 const overview = readNewsReaderFilters('?q=006208&market=TW&from=2026-12-01&to=2026-12-04');
 const overviewSearch = articleReaderContext(overview,{overview:true});
 assert.deepEqual(articleReaderReturn('zh-hant',overviewSearch),{
  kind:'overview',
  href:'/zh-hant/news/?q=006208&market=TW&from=2026-12-01&to=2026-12-04#stock-articles',
 });
 assert.equal(articleReaderReturn('en',articleReaderContext(readNewsReaderFilters(),{overview:true})).href,
  '/en/news/#stock-articles');
 const directory = readNewsReaderFilters('?q=ETF&market=TW&topic=etf&researchPage=2',{articleIndex:true});
 assert.equal(articleReaderReturn('en',articleReaderContext(directory)).href,
  '/en/news/articles/?q=ETF&market=TW&topic=etf&researchPage=2#stock-articles');
 assert.equal(articleReaderReturn('en','?reader=external&return=https://example.com'),null);
 assert.equal(articleReaderReturn('en','?reader=overview&group=mine&scope=held&offset=9').href,
  '/en/news/#stock-articles');
});

test('published research always has a real figure and dated focus topics are discoverable',async()=>{
 const files = new Set();
 for (const article of publishedNews) for (const locale of ['en','zh-hant']) {
  const content=article[locale];
  assert.ok(content.imageAlt.trim(),`${article.id} missing ${locale} alt text`);
  files.add(content.image);
 }
 for (const path of files) {
  const data=await readFile(`cloudflare-dist/client${path}`);
  assert.ok(data.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')) ||
   (data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP') || data.readUInt16BE(0)===0xffd8,path);
 }
 for (const topic of ['entry','trend']) {
  const filters=readNewsReaderFilters('?topic='+topic,{articleIndex:true});
  const articles=matchingResearchArticles(publishedNews,filters);
  assert.ok(articles.length>=2);
  for(const article of articles){
   assert.equal(articleResearchFocus(article),topic);
   assert.match(article.observed,/^20\d\d-\d\d-\d\d$/);
   assert.ok(article.observed<=article.published);
   const html=await readFile(`cloudflare-dist/client/zh-hant/news/${article.id}/index.html`,'utf8');
   assert.ok(html.includes('分析資料截至'));
   const image=editorialVisualFor(article,'zh-hant')?.evidence?.src ?? article['zh-hant'].image;
   assert.ok(html.includes(`<a href="${image}" target="_blank" rel="noopener noreferrer">`));
   assert.ok(html.includes('查看原圖（新分頁）'));
   assert.throws(()=>validateNewsArticles([{...article,observed:undefined}]),/requires an observation date/);
   assert.throws(()=>validateNewsArticles([{...article,en:{...article.en,image:undefined}}]),/editorial image/);
  }
 }
});

test('login returns readers to their selected news filters', () => {
 const origin='https://quantpathlabs.com';
 const search='?group=mine&scope=watch&market=TW&days=7&q=006208';
 const expected=readNewsReaderFilters(search);
 for(const locale of ['en','zh-hant']){
  const newsPath=`/${locale}/news/`;
  const login=new URL(loginHref(locale,newsPath,search),origin);
  const returnUrl=new URL(login.searchParams.get('return'),origin);
  assert.equal(login.hash,'#login');
  assert.equal(returnUrl.pathname,newsPath);
  assert.deepEqual(readNewsReaderFilters(returnUrl.search),expected);
 }
 assert.equal(safeReturnPath('/en/news/articles/?market=JP&topic=entry&researchPage=2','zh-hant'),
  '/zh-hant/news/articles/?market=JP&topic=entry&researchPage=2');
 assert.equal(safeReturnPath('/zh-hant/assets/006208/?days=90&scope=held&return=//example.org','en'),
  '/en/assets/006208/?days=90');
});

test('news locale links retain the member scope and date window alongside cross-language issuer identity', () => {
 const filters = readNewsReaderFilters('?group=mine&scope=watch&market=TW&days=7&q=臺積電&from=2026-11-12&to=2026-12-01');
 assert.equal(filters.days,7);
 assert.equal(filters.scope,'watch');
 for (const locale of ['en','zh-hant']) {
  const url = new URL(newsReaderHref(locale,filters),'https://quantpathlabs.com');
  assert.equal(url.pathname,`/${locale}/news/`);
  assert.deepEqual(readNewsReaderFilters(url.search),filters);
 }
 assert.equal(readNewsReaderFilters('?group=official&scope=watch&days=15').scope,'');
 assert.equal(readNewsReaderFilters('?days=15').days,30);
 for (const [query,symbol] of [['ＮＶＤＡ','NVDA'],['輝達','NVDA'],['006208.TW','006208'],['富邦','006208'],
  ['元大臺灣50','0050'],['富邦台50','006208'],['Fubon Taiwan 50','006208'],['Workday','WDAY']]) {
  assert.equal(uniqueNewsSymbol(query),symbol);
 }
 assert.equal(uniqueNewsSymbol('臺積電'),null);
 assert.equal(uniqueNewsSymbol('Taiwan'),null);
 assert.deepEqual(matchingResearchArticles(stockArticles,readNewsReaderFilters('?q=臺積電')).map(item=>item.id),['tsmc-october-2026-revenue']);
});

test('all public ETF listings have a distinct, searchable localized research article', async () => {
 const funds=publicInstruments.filter(item=>item.type==='etf');
 const research=publishedNews.filter(item=>item.category==='fund-research');
 assert.equal(research.length,funds.length);
 const directory=[...stockArticles,...research];
 assert.equal(new Set(directory.flatMap(item=>item.symbols)).size,publicInstruments.length);
 for(const fund of funds){
  const expectedId=fund.symbol.toLowerCase()+'-fund-research';
  const matches=matchingResearchArticles(directory,readNewsReaderFilters('?q='+encodeURIComponent(fund.symbol)+'&theme=funds'));
  assert.deepEqual(matches.map(item=>item.id),[expectedId]);
  for(const locale of ['en','zh-hant']){
   const path=`/${locale}/news/${expectedId}/`;
   assert.equal(searchCatalog(fund.symbol,'article',locale)[0]?.href,path);
   const assetHtml=await readFile(`cloudflare-dist/client/${locale}/assets/${fund.symbol}/index.html`,'utf8');
   assert.ok(assetHtml.includes(`href="${path}"`));
  }
 }
});

test('issuer schedules share the verified split dates and respect time-zone cutoffs', async () => {
 const {selectMarketCalendarEvents,hasIssuerSchedule}=await import('../app/public-market-calendar.mjs');
 const articleId='006208-split-proposal-vote-december-2026';
 const now=Date.parse('2026-12-05T02:00:00Z');
 const expected=selectMarketCalendarEvents({now,symbol:'006208'});
 assert.deepEqual(expected.map(({localDate,at})=>[localDate,at]),[
  ['2026-12-15',null],['2026-12-18','2026-12-18T01:00:00Z'],
 ]);
 assert.deepEqual(selectMarketCalendarEvents({now,articleId}),expected);
 assert.deepEqual(selectMarketCalendarEvents({now,scope:'issuer'}).filter(event=>event.articleId===articleId),expected);
 assert.equal(hasIssuerSchedule({symbol:'006208'}),true);
 assert.deepEqual(selectMarketCalendarEvents({now,symbol:'0050'}),[]);
 assert.deepEqual(selectMarketCalendarEvents({now,symbol:'2330'}),
  selectMarketCalendarEvents({now,symbol:'TSM'}));
 const officialSources=publishedNews.find(item=>item.id===articleId).sources.map(source=>source.url);
 assert.ok(expected.every(event=>officialSources.includes(event.url)));
 assert.equal(selectMarketCalendarEvents({now:Date.parse('2026-12-15T15:59:59Z'),symbol:'006208'}).length,2);
 assert.equal(selectMarketCalendarEvents({now:Date.parse('2026-12-15T16:00:00Z'),symbol:'006208'}).length,1);
 assert.equal(selectMarketCalendarEvents({now:Date.parse('2026-12-18T01:00:00Z'),symbol:'006208'}).length,0);
 assert.ok(selectMarketCalendarEvents({now:Date.parse('2026-12-19T00:00:00Z'),articleId}).every(event=>!event.upcoming));
});

test('public asset, article and calendar render the same 006208 events in both languages', async context => {
 const [{default:React},{renderToString},{PublicSite}]=await Promise.all([
  import('react'),import('react-dom/server'),import('../cloudflare-dist/prerender/public-site.js'),
 ]);
 context.mock.method(Date,'now',()=>Date.parse('2026-12-05T02:00:00Z'));
 const articleId='006208-split-proposal-vote-december-2026';
 const eventIds=['006208-split-voting-deadline-2026-12-15','006208-split-unitholder-meeting-2026-12-18'];
 for(const locale of ['en','zh-hant']){
  const [asset,article,macro]=['assets/006208/','news/'+articleId+'/','macro/'].map(page=>
   renderToString(React.createElement(PublicSite,{path:`/${locale}/${page}`})));
  for(const html of [asset,article,macro]) {
   for(const id of eventIds) assert.ok(html.includes(`id="market-event-${id}"`));
   assert.match(html,/datetime="2026-12-15"/i);
   assert.match(html,/datetime="2026-12-18T01:00:00Z"/i);
  }
  assert.ok(asset.includes(`href="/${locale}/news/${articleId}/#article-calendar"`));
  assert.ok(article.includes(`href="/${locale}/macro/#issuer-calendar"`));
  assert.ok(macro.includes('id="issuer-calendar"'));
 }
});

test('Japan and Korea pilot listings are searchable public profiles outside the tracked catalog', () => {
 const pilots=[
  ['7203','7203.T','豐田汽車','JP'],
  ['005930','005930.KS','三星電子','KR'],
  ['000660','000660.KS','SK 海力士','KR'],
 ];
 for(const [symbol,listingCode,name,market] of pilots){
  assert.equal(findInstrument(symbol),undefined);
  assert.equal(findPublicInstrument(symbol).market,`${market}-listed`);
  for(const locale of ['en','zh-hant']){
   const path=`/${locale}/assets/${symbol}/`;
   assert.equal(publicRoute(path)?.page,`assets/${symbol}`);
   assert.equal(searchCatalog(listingCode,'stock',locale)[0]?.href,path);
   assert.equal(searchCatalog(symbol,'stock',locale)[0]?.href,path);
  }
  assert.equal(searchCatalog(name,'stock','zh-hant')[0]?.id,symbol);
 }
});

test('localized profiles distinguish distribution dates, original amounts and optional yield', async context => {
 const [{default:React},{renderToString},{PublicSite}]=await Promise.all([
  import('react'),import('react-dom/server'),import('../cloudflare-dist/prerender/public-site.js'),
 ]);
 context.mock.method(Date,'now',()=>Date.parse('2026-12-05T02:00:00Z'));
 for(const locale of ['en','zh-hant']){
  const zh=locale==='zh-hant';
  const profile=symbol=>renderToString(React.createElement(PublicSite,{path:`/${locale}/assets/${symbol}/`}));
  const samsung=profile('005930');
  assert.match(samsung,/id="asset-dividends"/);
  assert.match(samsung,/KRW.*4,601/);
  assert.match(samsung,/datetime="2026-11-27"/i);
  assert.match(samsung,zh?/發放日/:/Payment date/);
  assert.match(samsung,/https:\/\/www\.samsung\.com\/global\/ir\/reports-disclosures\/public-disclosure-view\.84796\//);
  assert.doesNotMatch(samsung,/href="[^"]+#portfolio"/);
  const calendarPath=samsung.match(/href="([^"]*\/macro\/\?[^"#]*type=dividend[^"#]*#calendar)"/)?.[1];
  const calendar=new URL(calendarPath.replaceAll('&amp;', '&'),'https://quantpathlabs.com');
  assert.equal(calendar.pathname,`/${locale}/macro/`);
  assert.equal(calendar.searchParams.get('market'),'KR');
  assert.equal(calendar.searchParams.get('symbol'),'005930');
  const sgov=profile('SGOV');
  assert.match(sgov,/USD.*0\.323116/);
  assert.match(sgov,zh?/金額尚未收錄/:/Amount unavailable/);
  assert.match(sgov,zh?/30 日 SEC 收益率/:/30-day SEC yield/);
  assert.match(sgov,zh?/近 12 個月收益率/:/Trailing 12-month yield/);
  assert.match(sgov,/3\.94%/);
  assert.match(sgov,/3\.64%/);
 }
});

test('login and signup remember supported original languages without forwarding arbitrary values',()=>{
 for(const lang of ['en','zh-hant']){
  const path='/zh-hant/news/';
  for(const view of ['login','signup']){
   const next=new URL(loginHref('zh-hant',path,'?market=TW&group=official&q=2330&sourceLanguage='+lang,view),'https://quantpathlabs.com');
   const result=new URL(next.searchParams.get('return'),next);
   assert.equal(result.searchParams.get('sourceLanguage'),lang);
   assert.equal(result.searchParams.get('q'),'2330');
   assert.equal(result.searchParams.get('market'),'TW');
  }
 }
 assert.equal(safeReturnPath('/en/news/?sourceLanguage=private&group=official','en'),'/en/news/?group=official');
 assert.equal(safeReturnPath('/en/research/?sourceLanguage=en','en'),'/en/research/');
});

test('multi-instrument articles link separately to dated official notices and mark historical entry reviews',async()=>{
 for(const locale of publicLanguages){
  const root='cloudflare-dist/client/'+locale;
  const html=await readFile(root+'/news/0050-006208-entry-watch-december-2026/index.html','utf8');
  for(const symbol of ['0050','006208']){
   assert.ok(html.includes('/news/?q='+symbol+'&amp;group=official#official-company-updates'),locale+' '+symbol);
  }
  assert.match(html,/class="entry-review"/);
  assert.match(html,/2026-12-04/);
  const pageOne=await readFile(root+'/news/articles/index.html','utf8');
  assert.ok(pageOne.includes(`href="/${locale}/news/0050-006208-entry-watch-december-2026/"`));
  if(additionalPublicLanguages.includes(locale)){
   assert.ok(pageOne.includes(`href="/en/news/hyundai-ulsan-ev-ramp-2026/?reader=1&amp;readerLocale=${locale}"`));
  }
  const pageTwo=await readFile('cloudflare-dist/client'+articleArchiveAssetPath(locale,2)+'index.html','utf8');
  for(const pattern of [/<title>(.*?)<\/title>/,/<meta name="description" content="([^"]+)"/]){
   assert.notEqual(pageOne.match(pattern)?.[1],pageTwo.match(pattern)?.[1]);
  }
  const single=await readFile(root+'/news/0050-fund-research/index.html','utf8');
  assert.match(single,/<meta property="og:image:alt" content="[^"]*0050/);
 }
});

test('report format and topic links deliver filtered HTML before client scripts run',async()=>{
 const {reportArchiveAsset,reportArchiveQueries}=await import('../app/article-archive-public.mjs');
 const {matchingPublicResearchReports,readResearchReportFilters,researchReportPageSize,reportFormats}=await import('../app/research-edition-public.mjs');
 const {default:worker}=await import('../cloudflare-dist/server/worker.js');
 const env={ASSETS:{fetch:async request=>new Response(await readFile('cloudflare-dist/client'+new URL(request.url).pathname+'index.html','utf8'))}};
 for(const locale of publicLanguages){
  const base='https://quantpathlabs.com/'+locale+'/reports/';
  for(const query of reportArchiveQueries){
   const filters=readResearchReportFilters(query);
   const results=matchingPublicResearchReports(locale,filters);
   const start=(filters.page-1)*researchReportPageSize;
   const expected=reportFormats.flatMap(key=>results.filter(item=>item.format===key).slice(start,start+researchReportPageSize));
   const result=await worker.fetch(new Request(base+query),env);
   const html=await result.text();
   assert.equal(result.status,200);
   assert.ok(html.includes('rel="canonical" href="'+base+'"'));
   assert.equal(html.match(/class="edition-card"/g)?.length??0,expected.length,base+query);
   if(filters.format)assert.ok(html.includes('id="report-format-'+filters.format+'"')||!expected.length);
   for(const item of expected)assert.ok(html.includes('/reports/'+item.id+'/'),base+query);
  }
  for(const params of ['?format=other','?format=deep&market=US','?format=deep&format=brief','?topic=other','?day=2026-12-01']){
   assert.equal(reportArchiveAsset(new URL(base+params)),null);
  }
 }
});
