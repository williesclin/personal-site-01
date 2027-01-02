import {listings,listingLink,listingName,marketName,regionMatch,directoryTitle,marketDirectory,translate} from './world-listings.mjs';
import {memberEditionHref} from './member-edition-links.mjs';
import {screenAccess} from './screen-access.mjs';
import {screenSearch,screenCaption,screenParams} from './value-screen.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import {researchCases,pathHref} from './research-path-data.mjs';
import {findPublicInstrument,publicInstrumentProfiles,AI_SECTORS,coverageTopics,instrumentHref} from './instrument-catalog.mjs';
import {articles,publicRoute} from './public-content.mjs';
import {publishedNews} from './news-articles.mjs';
import {articleSearchCopy,matchingResearchArticles,readNewsReaderFilters} from './news-reader-state.mjs';
import {newsPreview} from './news-preview.generated.mjs';
import {publicResearchReports} from './research-edition-public.mjs';
import {researchEditionCopy} from './research-edition-copy.mjs';
import {localizedPublicHref,publicText} from './localized-ui/scope.mjs';
import {instrumentSearchNames,searchTerms,searchText} from './site-search-keywords.mjs';
import {localizedInstrumentProfile} from './asset-profile-copy.mjs';
const byListing=new Map(listings.map(item=>[item.key,item]));
export const SEARCH_TYPES=['all','stock','etf','guide','article','report','event','coverage'];
export function searchCatalog(query='',type='all',locale='en'){
 const lang=locale==='zh-hant'?'zh-hant':'en';
 const rows = [
  ...researchCases.map(c=>({id:'path-'+c.id,type:'event',title:c.title[lang],summary:c.fact[lang],href:pathHref(lang,c.id),status:'public',search:JSON.stringify(c)})),
  ...publicInstrumentProfiles.map(x=>{
   const item=byListing.get(x.market.split('-')[0]+'-'+x.symbol);
   const profile=localizedInstrumentProfile(locale,x.symbol);
   const name=profile?.name||(lang==='zh-hant'&&x.nameZh)||x.name;
   return {id:x.symbol,type:x.type,title:x.symbol+' · '+name,summary:profile?.description||x.summary[lang],copyLocale:profile?locale:lang,href:instrumentHref(lang,x.symbol),status:x.newsOnly||x.type==='etf'?'public':x.preview?'preview':'member',search:[item?.search,x.symbol,x.name,x.nameZh,x.listingCode,x.exchange,x.aliases,instrumentSearchNames(x.symbol),...Object.values(x.summary),...Object.values(AI_SECTORS[x.sector]||{})].join(' '),symbol:x.symbol,market:x.market,exchange:x.exchange};
  }),
  ...listings.filter(x=>!x.native).map(x=>({
   id:x.key,type:'stock',status:'public',copyLocale:locale,listingMarket:x.market,
   title:x.symbol+' · '+listingName(locale,x),
   summary:[marketName(locale,x.market),x.venue,x.currency,translate(locale,'Annual revenue','年度營收','年間売上高','연간 매출','Ingresos anuales'),x.sales.period].join(' · '),
   href:listingLink(locale,x),search:x.search
  })),
  ...articles.map(a=>{
   const copyLocale=a[locale]?locale:lang;
   const {title,summary}=a[copyLocale];
   return {id:a.id,type:'guide',title,summary,copyLocale,href:`/${lang}/library/${a.id}/`,status:'public',search:[a.id,...Object.values(a).filter(copy=>copy?.title&&copy?.summary).flatMap(copy=>[copy.title,copy.summary])].join(' ')};
  }),
  ...publishedNews.map(article => {
   const symbols = article.symbols ?? [];
   const subjects = [article.subjects,article.aliases].flat().filter(value => typeof value === 'string');
   const subjectSymbols = subjects.flatMap(value => searchText(value).toUpperCase().split(/[^A-Z0-9]+/u));
   const copyLocale=article[locale]?locale:lang;
   const copy=article[copyLocale];
   const companies = symbols.map(symbol => {
    const item = findPublicInstrument(symbol);
    return [symbol, item?.name, item?.aliases, instrumentSearchNames(symbol), ...Object.values(AI_SECTORS[item?.sector] || {})].join(' ');
   });
   return {
    id: article.id,
    type: 'article',
    title: copy.title,
    summary: copy.summary,
    copyLocale,
    href: `/${lang}/news/${article.id}/`,
    status: 'public',
    symbols,
    subjectSymbols,
    search: [...articleSearchCopy(article), ...companies, ...subjects].join(' '),
   };
  }),
  ...publicResearchReports(locale).filter(report=>report.status==='published').map(report=>{
   const {title,summary}=report.translations[locale];
   const symbols=[report.primary,...(report.related??[])].flatMap(listing=>listing?.symbol?[listing.symbol]:[]);
   const copy=researchEditionCopy[locale];
   return {
    id:report.id,type:'report',title,summary,copyLocale:locale,href:`/${locale}/reports/${report.id}/`,status:'public',symbols,
    search:[report.id,report.topic,report.market,report.asOf,report.publishedOn,copy.topics[report.topic],
     copy.formats[report.format],...symbols,...Object.values(report.translations).flatMap(text=>[text.title,text.summary])].join(' '),
   };
  }),
  ...newsPreview.documents.map(d=>({id:d.id,type:'event',title:d.title,titleLocale:'en',summary:d.summary[lang]+' · '+d.publishedOn,href:`/${lang}/news/?symbol=${encodeURIComponent(d.symbols[0])}#event-${d.id}`,status:'public',search:[d.title,d.form,...d.symbols,...Object.values(d.summary)].join(' ')})),
  ...coverageTopics.map(x=>({id:x.id,type:'coverage',title:lang==='en'?x.en:x.zh,summary:lang==='en'?x.enText:x.zhText,href:`/${lang}/${({macro:'macro','fx-gold':'markets',digital:'digital',attention:'news','global-lottery':'lottery'})[x.id]||'coverage'}/`,status:x.id==='models'?'planned':'public',search:x.en+' '+x.zh+' '+x.keywords})),
  {id:'comparison-tool',type:'coverage',title:lang==='en'?'Compare stocks & ETFs':'股票與 ETF 比較',summary:lang==='en'?'Compare instruments, financial periods and fund expenses.':'比較標的、財報期間與基金費用。',href:`/${lang}/study/`,status:'public',search:'compare comparison instruments 股票 比較'},
  {id:'membership-plans',type:'coverage',title:lang==='en'?'Membership plans':'會員方案',summary:lang==='en'?'Review Free, Research and Pro features.':'查看 Free、Research 和 Pro 的功能。',href:`/${lang}/pricing/`,status:'public',search:'membership pricing subscription Free Research Pro 會員 方案 價格'},
 ];
 const q=searchText(String(query).trim().slice(0,120)).replace(/^(\d{4,6})\.tw$/,'$1');
 const region=regionMatch(q);
 if(region)rows.unshift({id:'directory-'+region,type:'coverage',status:'public',copyLocale:locale,
  title:marketName(locale,region)+' · '+directoryTitle(locale),
  summary:translate(locale,'Listings, currencies and corporate disclosures','查看掛牌、交易幣別與公司揭露','上場情報・通貨・企業開示','상장 정보, 통화 및 기업 공시','Valores, divisas e informes empresariales'),
  href:marketDirectory(locale,region),search:q});
 const request=screenSearch(q);
 const intent=request?.kind;
 const direct=taskMatch(q,lang,locale);
 if (direct) rows.unshift({...direct,type:'coverage',search:q});

 if (intent) {
  const title=screenCaption(locale,request);
  rows.unshift({
   id:'member-value-screen',type:'coverage',status:'member',
   title,titleLocale:locale,
   summary:screenAccess(locale)[0]+' '+(intent==='pullback'?(lang==='zh-hant'?'比較美股收盤與五日高點，跌幅與估值分開查看。':'View the decline from a five-session high separately from valuation.'):lang==='zh-hant'?'會員可比較已存估值與收盤價，也可排除已持有股票。':'Compare saved values with closing prices and filter out holdings in the member workspace.'),
   href:workspaceHref(locale,'daily-action',screenParams(intent,request)),search:q
  });
 }
 const terms=searchTerms(q,locale);
 const upper=q.toUpperCase();
 const ticker = (findPublicInstrument(upper)||publicInstrumentProfiles.find(x=>x.listingCode===upper))?.symbol;
 const exchangeResults = /^[\da-z]+\.(?:t|ks|kq)$/.test(q)
  ? new Set(matchingResearchArticles(publishedNews,{...readNewsReaderFilters(''),q}).map(article=>article.id))
  : null;
 const matchesTicker = row => Boolean(ticker&&(row.symbols?.includes(ticker)||row.subjectSymbols?.includes(ticker)));
 const tickerRank = row => region&&row.id==='directory-'+region?4:row.symbol===ticker&&ticker?3:
  row.listingMarket&&row.id===row.listingMarket+'-'+upper?2:matchesTicker(row)?1:0;
 return rows.map(row=>{
  const {copyLocale=lang,...result}=row;
  const title=publicText(locale,row.title);
  const summary=publicText(locale,row.summary);
  return {
   ...result,title,summary,
   titleLocale:title!==row.title?locale:row.titleLocale??copyLocale,
   summaryLocale:summary!==row.summary?locale:copyLocale,
  };
 }).filter(row => {
  if (type !== 'all' && row.type !== type) return false;
  if(region&&row.type==='stock')return row.listingMarket===region||row.market===region+'-listed';
  if (row.type === 'article' && exchangeResults) return exchangeResults.has(row.id);
  if (type === 'article' && ticker) return matchesTicker(row);
  if(!terms.length)return true;
  const searchable=searchText([row.search,row.title,row.summary].join(' '));
  return terms.every(alternatives => alternatives.some(value=>searchable.includes(value)));
 }).sort((a,b)=>tickerRank(b)-tickerRank(a)).map(({subjectSymbols,...result})=>{
  // Use the published translation when available. Workspace hashes keep memberLang.
  const href=localizedPublicHref(locale,result.href);
  return {...result,href,destinationLocale:publicRoute(href.split(/[?#]/,1)[0])?.locale};
 });
}

// Only recognized tasks produce shortcuts. Never turn an arbitrary query into a redirect.
function taskMatch(q,lang,locale){
 const zh=lang==='zh-hant';
 const compact=q.replace(/\s+/g,'');
 const result=(id,href,title,en,status='public',note='')=>({
  id:'task:'+id,href,title:zh?title:en,status,summary:note||(zh?'直接前往相關頁面。':'Open the requested view.')
 });
 if(/^(我的持倉|持倉管理|myholdings|portfolio)$/.test(compact))
  return result('portfolio',workspaceHref(locale,'portfolio'),'我的持倉','My holdings','member');
 if(/^(我的自選|自選清單|watchlist|mywatchlist)$/.test(compact))
  return result('watchlist',workspaceHref(locale,'watchlist'),'我的自選','My watchlist','member');
 if(/^(配息日曆|股息日程|dividendcalendar)$/.test(compact))
  return result('calendar','/'+lang+'/macro/?type=dividend&days=10#calendar','配息日曆','Dividend calendar');
 if(/^(pro報告|pro深度|proreports?)$/.test(compact))
  return result('reports',memberEditionHref(locale,'reports'),'會員研究報告','Member research reports','member',zh?'查看本期會員研究與可讀報告。':'Open this edition’s reports with your membership.');
 const pair=/^(\d{4,6}|[a-z]{1,5})[\s,、]+(\d{4,6}|[a-z]{1,5})$/i.exec(q);
 if(pair&&pair[1]!==pair[2]&&pair.slice(1).every(s=>findPublicInstrument(s.toUpperCase()))){
  const symbols=pair.slice(1).map(s=>s.toUpperCase());
  const params=new URLSearchParams({symbols:symbols.join(',')});
  if(symbols.every(s=>/^\d+$/.test(s)))params.set('case','taiwan-inflation');
  return result('compare','/'+lang+'/study/?'+params,'比較 '+symbols.join('、'),'Compare '+symbols.join(' / '));
 }
 const named=/^([a-z0-9.]+|台積電)(財報|新聞|公告|配息)$/.exec(compact);
 if(named){
  const symbol=named[1]==='台積電'?'2330':named[1].replace(/\.tw$/,'').toUpperCase();
  if(!findPublicInstrument(symbol))return;
  const id=({'財報':'research','配息':'dividends'})[named[2]]||'updates';
  return result(id,instrumentHref(lang,symbol)+'#asset-'+id,symbol+' '+named[2],symbol+' '+id);
 }
}
