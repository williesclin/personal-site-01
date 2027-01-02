import {normalizeNewsKeyword} from './news-search.mjs';
import {OfficialNewsLanguageLabels} from './official-news-labels';
import {publicWords} from './public-locale-copy.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';
import {matchesOfficialSourceLanguage} from './official-news-language.mjs';

type Market = 'JP' | 'KR';
type Localized = {en: string; zh: string};
type MarketAnnouncement = {
 url: string;
 source: string;
 originalLanguage: 'en' | 'zh-Hant' | 'ja' | 'ko';
 date: string;
 symbols: string[];
 title: Localized;
 summary: Localized;
 aliases?: string;
};

const verifiedDate = '2026-12-04';

// Links use original announcements with their publication dates, not the date verified by QuantPath Labs.
const announcements: Record<Market, MarketAnnouncement[]> = {
 JP: [
  {
   url: 'https://www.jpx.co.jp/english/news/1030/20261203-01.html', source: 'Tokyo Stock Exchange', originalLanguage: 'en',
   date: '2026-12-03', symbols: ['690A'], aliases: 'ETF iShares MSCI semiconductor 東京證交所',
   title: {en: 'TSE publishes tick sizes for ten new ETFs', zh: '東京證交所公布十檔新 ETF 的最小升降單位'},
   summary: {en: 'The December 10 listing schedule includes a fund focused on Japanese semiconductor manufacturers.', zh: '預定 12 月 10 日上市的基金中，包括一檔聚焦日本半導體製造商的 ETF。'},
  },
  {
   url: 'https://www.jpx.co.jp/english/news/1023/20261202-11.html', source: 'Tokyo Stock Exchange', originalLanguage: 'en',
   date: '2026-12-02', symbols: ['7743'], aliases: 'SEED シード 東京證交所',
   title: {en: 'TSE sets SEED delisting for December 21', zh: '東京證交所公告 SEED 將於 12 月 21 日下市'},
   summary: {en: 'The exchange designated the shares for delisting starting December 2.', zh: '交易所自 12 月 2 日起將其股票列為預定下市證券。'},
  },
  {
   url: 'https://www.jpx.co.jp/english/news/1031/20261202_01.html', source: 'Tokyo Stock Exchange', originalLanguage: 'en',
   date: '2026-12-02', symbols: [], aliases: 'M&A Loyal Advisory 東京證交所 IPO',
   title: {en: 'TSE publishes debut trading rules for M&A Loyal Advisory', zh: '東京證交所公布 M&A Loyal Advisory 上市首日撮合安排'},
   summary: {en: 'The notice details the opening quote and how it can change on the first trading day.', zh: '公告列出上市首日的初始報價及其變動規則。'},
  },
  {
   url: 'https://www.jpx.co.jp/english/corporate/news/news-releases/0063/20261201-11.html', source: 'Japan Exchange Group', originalLanguage: 'en',
   date: '2026-12-01', symbols: [], aliases: 'JPX 日本交易所 Prime',
   title: {en: 'JPX releases November market trading statistics', zh: '日本交易所集團公布 11 月市場交易統計'},
   summary: {en: 'The release includes average daily value for domestic Prime Market shares.', zh: '報告包含 Prime 市場日本普通股的日均成交金額。'},
  },
  {
   url: 'https://global.toyota/en/company/profile/production-sales-figures/202610.html', source: 'Toyota', originalLanguage: 'en',
   date: '2026-11-27', symbols: ['7203'], aliases: 'Toyota 豐田 トヨタ',
   title: {en: 'Toyota reports October sales and production', zh: '豐田公布 10 月銷售、生產與出口結果'},
   summary: {en: 'The monthly report breaks out results for Toyota and its subsidiaries.', zh: '月報另外列出豐田及子公司的資料。'},
  },
 ],
 KR: [
  {
   url: 'https://www.hyundai.com/worldwide/en/newsroom/detail/0000001316', source: 'Hyundai Motor', originalLanguage: 'en',
   date: '2026-12-03', symbols: ['005380'], aliases: 'Hyundai 現代汽車 현대차 현대자동차 EV Ulsan',
   title: {en: 'Hyundai Motor completes Ulsan EV plant', zh: '現代汽車宣布蔚山電動車工廠完工'},
   summary: {en: 'The company announced the completion at a ceremony at its Ulsan manufacturing site.', zh: '公司在蔚山廠區的完工典禮公布此消息。'},
  },
  {
   url: 'https://news.samsung.com/global/invitation-samsung-electronics-to-unveil-wide-range-of-new-products-for-2027-at-the-first-look', source: 'Samsung Electronics', originalLanguage: 'en',
   date: '2026-12-03', symbols: ['005930'], aliases: 'Samsung 三星電子 삼성전자 CES',
   title: {en: 'Samsung Electronics schedules its CES product preview', zh: '三星電子公布 CES 新品預覽日程'},
   summary: {en: 'The January event will outline the Device eXperience division’s plans and showcase products.', zh: '1 月活動將展示新品，並說明裝置體驗事業部的方向。'},
  },
  {
   url: 'https://www.hyundai.com/worldwide/en/company/ir/notices/view-0000000385-en-10-1-', source: 'Hyundai Motor IR', originalLanguage: 'en',
   date: '2026-12-01', symbols: ['005380'], aliases: 'Hyundai 現代汽車 현대차 현대자동차',
   title: {en: 'Hyundai Motor releases preliminary November sales', zh: '現代汽車公布 11 月初步銷售結果'},
   summary: {en: 'The filing separates Korean domestic sales from overseas sales.', zh: '公告分列韓國國內及海外銷量。'},
  },
  {
   url: 'https://news.skhynix.com/en/sc26-ai-hpc-exhibition/', source: 'SK hynix', originalLanguage: 'en',
   date: '2026-11-20', symbols: ['000660'], aliases: 'SK hynix SK 海力士 SK하이닉스 HBM AI',
   title: {en: 'SK hynix presents AI memory technologies at SC26', zh: 'SK 海力士在 SC26 介紹 AI 記憶體技術'},
   summary: {en: 'The company’s technology update covers memory and storage for AI and high-performance computing.', zh: '公司說明應用於 AI 與高效能運算的記憶體和儲存技術。'},
  },
 ],
};

const exchanges: Record<Market, {name: Localized; url: string}> = {
 JP: {name: {en: 'JPX company announcements', zh: 'JPX 上市公司公告'}, url: 'https://www.jpx.co.jp/english/listing/disclosure/index.html'},
 KR: {name: {en: 'FSS DART company filings', zh: '韓國 DART 公司申報'}, url: 'https://englishdart.fss.or.kr/'},
};

type Filters = {q?: string; from?: string; to?: string; sourceLanguage?: string};

export function asiaHeadline(locale:string,market:Market,symbol:string){
 const item=announcements[market].filter(row=>row.symbols.includes(symbol)).sort((a,b)=>b.date.localeCompare(a.date))[0];
 const t=publicWords(locale);
 return item?item.date+' · '+t(item.title.en,item.title.zh):t('No verified announcement','尚無已核對公告');
}
export function AsiaMarketNews({locale, market, limit = 12, filters, compact=false}: {
 locale: string;
 market: Market;
 limit?: number;
 filters?: Filters;
 compact?: boolean;
}) {
 const lang = locale === 'zh-hant' ? 'zh' : 'en';
 const t=publicWords(locale);
 const copyTag=lang==='zh'?'zh-Hant':'en';
 const normalize = (value: string) => normalizeNewsKeyword(value).toLowerCase();
 const words = normalize(filters?.q || '').split(/\s+/).filter(Boolean);
 const matching = announcements[market].filter(item => {
  if (!matchesOfficialSourceLanguage(item.originalLanguage,filters?.sourceLanguage)) return false;
  if ((filters?.from && item.date < filters.from) || (filters?.to && item.date > filters.to)) return false;
  const suffix = market === 'JP' ? 'T' : 'KS';
  const symbols = item.symbols.flatMap(symbol => [symbol, `${symbol}.${suffix}`]);
  const searchable = normalize([item.title.en, item.title.zh, item.source, item.aliases, ...symbols].join(' '));
  return words.every(word => searchable.includes(word));
 });
 const exchange = exchanges[market];
 return <>
  {matching.length ? <ol className="news-story-list">{matching.slice(0, limit).map((item, index) => {
   const title=t(item.title.en,item.title.zh);
   const summary=t(item.summary.en,item.summary.zh);
   return <li className="news-story-row" key={item.url}>
    <article>
     <h3 lang={title===item.title[lang]?copyTag:researchLocaleTags[locale]}><a href={item.url} hrefLang={item.originalLanguage} target="_blank" rel="noreferrer">{title}</a></h3>
     <p className="news-story-meta">
      {item.symbols.length > 0 && <span>{item.symbols.join(' · ')} · </span>}
      <span>{item.source}</span><OfficialNewsLanguageLabels locale={locale} originalLanguage={item.originalLanguage}/><time dateTime={item.date}>{item.date}</time>
     </p>
     {!compact&&index === 0 && <p className="news-story-summary" lang={summary===item.summary[lang]?copyTag:researchLocaleTags[locale]}>{summary}</p>}
    </article>
   </li>;
  })}</ol> : <p>{t('No verified announcements match these filters.','沒有符合篩選條件的已核對公告。')}</p>}
  <p className="news-story-meta">
   {t('Selected official announcements. Daily automated checks are unavailable. Verified','精選官方公告，尚未納入每日自動查核。最近核對')}{' '}
   <time dateTime={verifiedDate}>{verifiedDate}</time>{' · '}
   <a href={exchange.url} hrefLang="en" target="_blank" rel="noreferrer">{t(exchange.name.en,exchange.name.zh)} ↗</a>
  </p>
 </>;
}
