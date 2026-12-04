const locales = ['en', 'zh-hant'];

export function newsReferenceImage(article) {
 return locales.some(locale => !article[locale]?.image)
  ? `/images/news/reference/${article.id}.webp`
  : null;
}

export function newsReferenceHeadings(article, locale) {
 return article[locale].sections.slice(0, 4).map(([heading]) => heading.replace(/[.。?？]+$/, ''));
}

function referenceAlt(article, locale) {
 const content = article[locale];
 const ticker = article.symbols?.join(' / ');
 const zh = locale === 'zh-hant';
 if (content.valuationTable) {
  const scenarios = content.valuationTable.rows.map(row => `${row[0]} ${row.at(-1)}`);
  return zh
   ? `${ticker} 假設估值圖，${scenarios.join('、')} 美元／股。`
   : `${ticker} illustrative valuation per share in USD. ${scenarios.join(', ')}.`;
 }
 const headings = newsReferenceHeadings(article, locale);
 return zh
  ? `${ticker ? `${ticker} ` : ''}研究圖解。${headings.join('、')}。`
  : `${ticker ? `${ticker} ` : ''}research diagram. ${headings.join('. ')}.`;
}

export function withNewsReferenceVisuals(article) {
 const image = newsReferenceImage(article);
 if (!image) return article;
 const entry = {...article};
 for (const locale of locales) {
  const content = article[locale];
  if (!content.image) entry[locale] = {...content, image, imageAlt: referenceAlt(article, locale)};
 }
 return entry;
}
