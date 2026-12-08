import {publishedNews} from './news-articles.mjs';
import {publicLanguages} from './public-locales.mjs';

export const ARTICLE_ARCHIVE_PAGE_SIZE = 12;
export const ARTICLE_ARCHIVE_PAGE_COUNT = Math.max(1, Math.ceil(publishedNews.length / ARTICLE_ARCHIVE_PAGE_SIZE));
export const ARTICLE_ARCHIVE_ASSET_ROOT = '/_article-archive/';
export const articleArchiveAssetPath = (locale, page) => `${ARTICLE_ARCHIVE_ASSET_ROOT}${locale}/${page}/`;

export function articleArchiveAsset(url) {
 const [, locale] = url.pathname.match(/^\/([^/]+)\/news\/articles\/$/) ?? [];
 if (!publicLanguages.includes(locale) || url.searchParams.size !== 1) return null;
 const page = Number(url.searchParams.get('researchPage'));
 if (!Number.isSafeInteger(page) || page < 2 || page > ARTICLE_ARCHIVE_PAGE_COUNT ||
     url.search !== `?researchPage=${page}`) return null;
 return articleArchiveAssetPath(locale, page);
}
