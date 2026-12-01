const canonicalSitemap = 'https://quantpathlabs.com/sitemap.xml';
const articleLocation = /<loc>https:\/\/quantpathlabs\.com\/(en|zh-hant)\/news\/([a-z0-9]+(?:-[a-z0-9]+)*)\/<\/loc>/g;

export async function readNewsDeskPublication(fetcher = fetch, now = new Date()) {
 try {
  const response = await fetcher(canonicalSitemap, {
   redirect: 'error',
   headers: {Accept: 'application/xml,text/xml'},
   signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) return {status:'unknown'};
  const xml = await response.text();
  if (xml.length > 4_000_000 || !/<urlset\b[^>]*>[\s\S]*<\/urlset>\s*$/.test(xml) ||
      !xml.includes('<loc>https://quantpathlabs.com/en/news/</loc>') ||
      !xml.includes('<loc>https://quantpathlabs.com/zh-hant/news/</loc>')) return {status:'unknown'};
  const locales = new Map();
  for (const [, locale, slug] of xml.matchAll(articleLocation)) {
   if (!locales.has(slug)) locales.set(slug,new Set());
   locales.get(slug).add(locale);
  }
  const articleSlugs = [...locales].filter(([, languages])=>languages.size===2).map(([slug])=>slug).sort();
  return {status:'verified', articleSlugs, checkedAt:now.toISOString()};
 } catch {
  return {status:'unknown'};
 }
}

export async function readAdminNewsDesk({readOfficial, readMetrics, readReceipts, fetcher = fetch}) {
 const [publication, official, metrics, receiptRows] = await Promise.all([
  readNewsDeskPublication(fetcher),
  Promise.resolve().then(readOfficial).catch(()=>null),
  Promise.resolve().then(readMetrics).catch(()=>null),
  Promise.resolve().then(readReceipts).catch(()=>null),
 ]);
 const source = ['ready','partial'].includes(official?.status) ? {
  status:official.status,
  checkedAt:official.checkedAt,
  sources:Array.isArray(official.sourceStates) ? official.sourceStates.length : undefined,
  events:Number.isSafeInteger(metrics?.totalEvents) ? metrics.totalEvents : undefined,
 } : {status:'unavailable'};
 const receipts=Array.isArray(receiptRows) ? {status:'ready',rows:receiptRows} : {status:'unavailable',rows:[]};
 return {publication, source, receipts};
}
