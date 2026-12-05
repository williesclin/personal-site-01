import {coreEtfArticlePair,coreEtfFigures} from './core-etf-articles.mjs';
import {findInstrument} from './instrument-catalog.mjs';
import chips from './stock-articles-chips.mjs';
import infrastructure from './stock-articles-infrastructure.mjs';
import other from './stock-articles-other.mjs';
import platforms from './stock-articles-platforms.mjs';
import software from './stock-articles-software.mjs';
import funds from './fund-articles.mjs';
import december4Asia from './daily-articles-asia-2026-12-04.mjs';
import december4Taiwan from './daily-articles-taiwan-2026-12-04.mjs';
import december4Us from './daily-articles-us-2026-12-04.mjs';
import entryWatch from './entry-watch-2026-12-04.mjs';
import marketTrend from './market-trend-2026-12-04.mjs';
import {articleResearchFocus} from './news-reader-state.mjs';
import {withNewsReferenceVisuals} from './news-reference-visuals.mjs';
import {articleFigureValues,newsArticleTranslations} from './news-article-translations.mjs';
import {additionalPublicLanguages} from './public-locales.mjs';

const stockResearch = [...chips, ...infrastructure, ...other, ...platforms, ...software].map(({symbol, updated='2026-12-01', ...content}) => {
 const stock = findInstrument(symbol);
 if (!stock || stock.type !== 'stock') throw Error(`Missing stock profile for ${symbol}`);
 return {
  ...content, id:`${symbol.toLowerCase()}-stock-research`, status:'published', category:'stock-research',
  symbols:[symbol], market:stock.market, published:'2026-12-01', updated, author:'QuantPath Labs',
 };
});

const fundResearch = funds.map(({symbol, updated='2026-12-01', ...content}) => {
 const fund = findInstrument(symbol);
 if (!fund || fund.type !== 'etf') throw Error(`Missing fund profile for ${symbol}`);
 return {
  ...content, id:`${symbol.toLowerCase()}-fund-research`, status:'published', category:'fund-research',
  symbols:[symbol], market:fund.market, published:'2026-12-01', updated, author:'QuantPath Labs',
 };
});

// Public articles are versioned and published through GitHub.
export const newsArticles = [
  {
    id: 'tsmc-october-2026-revenue',
    status: 'published',
    published: '2026-12-01',
    updated: '2026-12-01',
    disclosed: '2026-11-10',
    author: 'QuantPath Labs',
    market: 'TWSE · NYSE',
    category: 'company-revenue',
    symbols: ['2330', 'TSM'],
    sources: [
      {
        label: 'TSMC October 2026 revenue release',
        labelZh: '台積電 2026 年 10 月營收公告',
        url: 'https://pr.tsmc.com/english/news/3349',
        urlZh: 'https://pr.tsmc.com/chinese/news/3349',
      },
      {
        label: 'SEC Form 6-K · TSMC October 2026 release',
        labelZh: '美國 SEC 6-K · 台積電 2026 年 10 月營收',
        url: 'https://www.sec.gov/Archives/edgar/data/1046179/000104617926000796/0001046179-26-000796-index.htm',
      },
      {
        label: 'TSMC 2026 monthly revenue history',
        labelZh: '台積電 2026 年各月營收',
        url: 'https://investor.tsmc.com/english/monthly-revenue/2026',
        urlZh: 'https://investor.tsmc.com/chinese/monthly-revenue/2026',
      },
      {
        label: 'TSMC third-quarter results and fourth-quarter outlook',
        labelZh: '台積電第三季財報與第四季展望',
        url: 'https://pr.tsmc.com/english/news/3346',
        urlZh: 'https://pr.tsmc.com/chinese/news/3346',
      },
      {
        label: 'TSMC financial calendar · dates may change',
        labelZh: '台積電財務行事曆 · 日期可能調整',
        url: 'https://investor.tsmc.com/english/financial-calendar',
        urlZh: 'https://investor.tsmc.com/chinese/financial-calendar',
      },
    ],
    en: {
      title: 'TSMC October 2026 revenue rose 59.7%. What should investors check next?',
      summary: 'TSMC reported NT$586.89 billion in October revenue, up 14.7% from September. See how the growth rate changed and when the next monthly release is due.',
      image: '/images/news/tsmc-october-2026-revenue-en.png',
      imageAlt: 'TSMC monthly consolidated revenue in NT$ billions: 367.47 in October 2025, 511.86 in September 2026 and 586.89 in October 2026.',
      sections: [
        [
          'What TSMC reported',
          'On November 10, TSMC (TWSE: 2330, NYSE: TSM) disclosed October consolidated revenue of NT$586.89 billion, up 14.7% month over month and 59.7% year over year. January through October revenue reached NT$4,485.62 billion, up 43.3% from the same period in 2025. TSMC’s monthly history marks the 2026 figures as unaudited. The U.S. Form 6-K carries the same company announcement.',
        ],
        [
          'How October compares with September',
          'On the company’s monthly table, September revenue was NT$511.86 billion and October revenue was about NT$75.03 billion higher. Year-over-year growth rose from 54.6% in September to 59.7% in October, a gain of 5.1 percentage points. The monthly release reports consolidated revenue only. To assess margins or the contribution of individual products, look to the quarterly results and company disclosures.',
        ],
        [
          'What the next release can clarify',
          'As of December 1, TSMC’s calendar listed November monthly revenue for December 10, 2026 at 13:30 Taiwan time (05:30 UTC). Check whether November extends October’s growth and use all three monthly readings to frame the fourth quarter. TSMC gave its fourth-quarter revenue outlook in U.S. dollars, while its monthly series is in New Taiwan dollars. Compare the outlook with the reported quarterly result on the same currency basis.',
        ],
      ],
    },
    'zh-hant': {
      title: '台積電 2026 年 10 月營收年增 59.7%，下一次要看什麼？',
      summary: '台積電 10 月合併營收 5,868.9 億元，月增 14.7%。比較與 9 月的變化，並看下一次月營收何時公布。',
      image: '/images/news/tsmc-october-2026-revenue-zh-hant.png',
      imageAlt: '台積電月合併營收，新台幣億元。2025 年 10 月 3,674.73，2026 年 9 月 5,118.57，2026 年 10 月 5,868.90。',
      sections: [
        [
          '台積電公布了什麼？',
          '台積電（台股 2330，美股 ADR 為 TSM）於 11 月 10 日公告，10 月合併營收為新台幣 5,868.9 億元，月增 14.7%、年增 59.7%。2026 年 1 至 10 月合併營收約新台幣 4 兆 4,856.2 億元，年增 43.3%。公司月營收表標示 2026 年數字未經查核。美國 SEC 的 6-K 申報收錄同一份公司公告。',
        ],
        [
          '相比 9 月，變化有多大？',
          '依公司月營收表，9 月合併營收為 5,118.57 億元，10 月增加 750.33 億元。年增率也從 9 月的 54.6% 升至 10 月的 59.7%，增加 5.1 個百分點。月營收公告提供的是合併總額。要判斷毛利率或個別產品的貢獻，應再查看季報與公司揭露。',
        ],
        [
          '下一次公布，要看哪個數字？',
          '截至 12 月 1 日，台積電行事曆列出 11 月營收預計於 2026 年 12 月 10 日 13:30（台灣時間）公布。先觀察 11 月是否延續 10 月的成長，再把季度內三個月放在一起看。公司第四季營收展望以美元表示，月營收則以新台幣表示。核對財測時，應以相同幣別比較季報實績與公司展望。',
        ],
      ],
    },
  },
  ...stockResearch,
  ...fundResearch,
  ...december4Asia,
  ...december4Taiwan,
  ...december4Us,
  entryWatch,
  marketTrend,
];
const publicationDate = /^\d{4}-\d{2}-\d{2}$/;
const editorialImage = /^\/images\/news\/(?:reference\/)?[a-z0-9-]+\.(?:png|webp|jpe?g)$/;

export function validateNewsArticles(items) {
 const ids = new Set();
 for (const article of items) {
  const {id,status,published,updated,observed,sources} = article;
  if (id==='articles' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id)) throw Error('Invalid or duplicate article slug');
  ids.add(id);
  if (!['draft','published'].includes(status)) throw Error(`Invalid article status: ${id}`);
  if (status==='draft') continue;
  if (![published,updated].every(day=>publicationDate.test(day||''))) throw Error(`Article dates required: ${id}`);
  if (articleResearchFocus(article) && (!publicationDate.test(observed||'') || observed>updated)) {
   throw Error(`Research requires an observation date: ${id}`);
  }
  if (!article.market || !article.category || !sources?.length) throw Error(`Source and scope required: ${id}`);
  for (const language of ['en','zh-hant']) {
   const content = article[language];
   if (!content?.title || !content.summary || !content.sections?.length ||
       content.sections.some(section=>section.length!==2 || section.some(value=>typeof value!=='string'||!value.trim()))) {
    throw Error(`Complete paired article required: ${id} (${language})`);
   }
   if (!editorialImage.test(content.image||'') || !content.imageAlt?.trim()) {
    throw Error(`Local editorial image and alt text required: ${id} (${language})`);
   }
  }
  if (article.en.sections.length!==article['zh-hant'].sections.length) throw Error(`Unpaired sections: ${id}`);
  if (Object.hasOwn(newsArticleTranslations,id)) for (const locale of additionalPublicLanguages){
   const copy=article[locale];
   if (!copy?.title?.trim() || !copy.summary?.trim() || copy.sections?.length!==article.en.sections.length ||
       copy.sections.some(section=>section.length!==2 || section.some(part=>!part?.trim())) ||
       copy.sourceLabels?.length!==sources.length || copy.sourceLabels.some(label=>!label?.trim()) ||
       !copy.figure?.title || !copy.figure.unit || !copy.figure.note ||
       copy.figure.labels?.length!==articleFigureValues[id]?.values.length || copy.figure.labels.some(label=>!label?.trim())) {
    throw Error(`Incomplete localized research: ${id} (${locale})`);
   }
  }
  if (sources.some(source=>!source.label || !source.url?.startsWith('https://'))) throw Error(`HTTPS source required: ${id}`);
 }
 return items.filter(article=>article.status==='published');
}

const referenceCategories = new Set(['stock-research','fund-research']);
export const publishedNews=validateNewsArticles(newsArticles.map(article=>{
 const withVisuals=referenceCategories.has(article.category)?withNewsReferenceVisuals(article):article;
 const pair=coreEtfArticlePair[article.id];
 return {...withVisuals,...(pair&&{
  en:{...withVisuals.en,figure:coreEtfFigures[pair].en},
  'zh-hant':{...withVisuals['zh-hant'],figure:coreEtfFigures[pair]['zh-hant']},
 }),...newsArticleTranslations[article.id]};
}));

export const stockArticles = publishedNews.filter(item =>
 item.symbols?.some(symbol => findInstrument(symbol)?.type === 'stock'));
