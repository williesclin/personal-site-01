import {newsArticleTranslations} from './news-article-translations.mjs';

export const publicLanguages = ['en', 'ja', 'ko', 'es', 'zh-hant'];
export const additionalPublicLanguages = ['ja', 'ko', 'es'];

// A page is listed here after its localized interface and content have been reviewed.
export const localizedPublicPages = new Set([
 '', 'research', 'news', 'news/articles', 'search', 'coverage', 'macro', 'study', 'pricing', 'digital', 'markets',
 'library', 'tools', 'methodology', 'library/compare-models-fairly', 'library/stock-etf-research', 'library/biotech-etf-comparison', 'library/crypto-spot-etp-basics',
 'assets/0050', 'assets/006208', 'assets/VTI', 'assets/2330', 'assets/IVV', 'assets/NVDA', 'assets/IAU',
 'assets/AMD', 'assets/ASML',
 'assets/7203', 'assets/005930', 'assets/000660', 'assets/QQQM', 'assets/QQQ', 'assets/SMH', 'assets/MSFT',
 'news/tsmc-october-2026-revenue',
 ...Object.keys(newsArticleTranslations).map(id=>'news/'+id),
]);

export function hasPublicTranslation(locale, page) {
 return locale === 'en' || locale === 'zh-hant' ||
  (additionalPublicLanguages.includes(locale) && localizedPublicPages.has(page));
}

export function basePublicLocale(locale) {
 return locale === 'zh-hant' ? 'zh-hant' : 'en';
}
