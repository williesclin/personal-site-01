import {researchCases,pathHref} from './research-path-data.mjs';
import {findPublicInstrument,publicInstrumentProfiles,AI_SECTORS,coverageTopics,instrumentHref} from './instrument-catalog.mjs';
import {articles} from './public-content.mjs';
import {publishedNews} from './news-articles.mjs';
import {articleSearchCopy} from './news-reader-state.mjs';
import {newsPreview} from './news-preview.generated.mjs';
import {publicResearchReports} from './research-edition-public.mjs';
import {researchEditionCopy} from './research-edition-copy.mjs';
import {localizedPublicHref,publicText} from './localized-ui/scope.mjs';
import {instrumentSearchNames,searchTerms,searchText} from './site-search-keywords.mjs';
import {localizedInstrumentProfile} from './asset-profile-copy.mjs';
export const SEARCH_TYPES=['all','stock','etf','guide','article','report','event','coverage'];
export function searchCatalog(query='',type='all',locale='en'){
 const lang=locale==='zh-hant'?'zh-hant':'en';
 const rows = [
  ...researchCases.map(c=>({id:'path-'+c.id,type:'event',title:c.title[lang],summary:c.fact[lang],href:pathHref(lang,c.id),status:'public',search:JSON.stringify(c)})),
  ...publicInstrumentProfiles.map(x=>{
   const profile=localizedInstrumentProfile(locale,x.symbol);
   const name=profile?.name||(lang==='zh-hant'&&x.nameZh)||x.name;
   return {id:x.symbol,type:x.type,title:x.symbol+' · '+name,summary:profile?.description||x.summary[lang],href:instrumentHref(lang,x.symbol),status:x.newsOnly||x.type==='etf'?'public':x.preview?'preview':'member',search:[x.symbol,x.name,x.nameZh,x.listingCode,x.exchange,x.aliases,instrumentSearchNames(x.symbol),...Object.values(x.summary),...Object.values(AI_SECTORS[x.sector]||{})].join(' '),symbol:x.symbol,market:x.market,exchange:x.exchange};
  }),
  ...articles.map(a=>({id:a.id,type:'guide',title:(a[locale]??a[lang]).title,summary:(a[locale]??a[lang]).summary,href:`/${lang}/library/${a.id}/`,status:'public',search:[a.id,...Object.values(a).filter(copy=>copy?.title&&copy?.summary).flatMap(copy=>[copy.title,copy.summary])].join(' ')})),
  ...publishedNews.map(article => {
   const symbols = article.symbols ?? [];
   const copy=article[locale]??article[lang];
   const companies = symbols.map(symbol => {
    const item = findPublicInstrument(symbol);
    return [symbol, item?.name, item?.aliases, instrumentSearchNames(symbol), ...Object.values(AI_SECTORS[item?.sector] || {})].join(' ');
   });
   return {
    id: article.id,
    type: 'article',
    title: copy.title,
    summary: copy.summary,
    href: `/${lang}/news/${article.id}/`,
    status: 'public',
    symbols,
    search: [...articleSearchCopy(article), ...companies].join(' '),
   };
  }),
  ...publicResearchReports(locale).filter(report=>report.status==='published').map(report=>{
   const {title,summary}=report.translations[locale];
   const symbols=[report.primary,...(report.related??[])].flatMap(listing=>listing?.symbol?[listing.symbol]:[]);
   const copy=researchEditionCopy[locale];
   return {
    id:report.id,type:'report',title,summary,href:`/${locale}/reports/${report.id}/`,status:'public',symbols,
    search:[report.id,report.topic,report.market,report.asOf,report.publishedOn,copy.topics[report.topic],
     copy.formats[report.format],...symbols,...Object.values(report.translations).flatMap(text=>[text.title,text.summary])].join(' '),
   };
  }),
  ...newsPreview.documents.map(d=>({id:d.id,type:'event',title:d.title,summary:d.summary[lang]+' · '+d.publishedOn,href:`/${lang}/news/?symbol=${encodeURIComponent(d.symbols[0])}#event-${d.id}`,status:'public',search:[d.title,d.form,...d.symbols,...Object.values(d.summary)].join(' ')})),
  ...coverageTopics.map(x=>({id:x.id,type:'coverage',title:lang==='en'?x.en:x.zh,summary:lang==='en'?x.enText:x.zhText,href:`/${lang}/${({macro:'macro','fx-gold':'markets',digital:'digital',attention:'news','global-lottery':'lottery'})[x.id]||'coverage'}/`,status:x.id==='models'?'planned':'public',search:x.en+' '+x.zh+' '+x.keywords})),
  {id:'comparison-tool',type:'coverage',title:lang==='en'?'Compare stocks & ETFs':'股票與 ETF 比較',summary:lang==='en'?'Compare instruments, financial periods and fund expenses.':'比較標的、財報期間與基金費用。',href:`/${lang}/study/`,status:'public',search:'compare comparison instruments 股票 比較'},
  {id:'membership-plans',type:'coverage',title:lang==='en'?'Membership plans':'會員方案',summary:lang==='en'?'Review Free, Research and Pro features.':'查看 Free、Research 和 Pro 的功能。',href:`/${lang}/pricing/`,status:'public',search:'membership pricing subscription Free Research Pro 會員 方案 價格'},
 ];
 const q=searchText(String(query).trim().slice(0,120));
 const terms=searchTerms(q,locale);
 const upper=q.toUpperCase();
 const ticker = (findPublicInstrument(upper)||publicInstrumentProfiles.find(x=>x.listingCode===upper))?.symbol;
 const tickerRank = row => row.symbol === ticker && ticker ? 2 : row.symbols?.includes(ticker) ? 1 : 0;
 return rows.map(row=>({...row,title:publicText(locale,row.title),summary:publicText(locale,row.summary),href:localizedPublicHref(locale,row.href)})).filter(row => {
  if (type !== 'all' && row.type !== type) return false;
  if (type === 'article' && ticker) return row.symbols.includes(ticker);
  if(!terms.length)return true;
  const searchable=searchText([row.search,row.title,row.summary].join(' '));
  return terms.every(alternatives => alternatives.some(value=>searchable.includes(value)));
 }).sort((a,b)=>tickerRank(b)-tickerRank(a));
}
