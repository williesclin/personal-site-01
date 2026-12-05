import {useEffect, useId, useState} from 'react';
import {findInstrument} from './instrument-catalog.mjs';
import {memberPublicLink,workspaceLanguageTag} from './workspace-locale.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';
import {publishedNews} from './news-articles.mjs';
import './member-news-coverage.css';

const groups = {
 held:['Holdings','持倉'], watch:['Watchlist','投資觀察'], following:['News follows','新聞追蹤'],
 saved:['Saved research','已存研究'], sold:['After-sale tracking','賣後追蹤'],
} as const;
type Group = keyof typeof groups;
type Evidence = {savedReviewDay?:string|null;dailyResearchDay?:string|null;cachedEvidenceDay?:string|null;savedPriceResearchDay?:string|null;cachedEvidenceKind?:'market-close'|'daily-source'|'saved-price-research';officialLinks?:{day:string;label:string;url:string}[]};
type Scope = {
 listings:{market:'US'|'TW',symbol:string,groups:Group[],evidence?:Evidence}[];
 sources:Record<'holdings'|'watch'|'following'|'saved'|'sold','available'|'restricted'|'unavailable'>;
 researchAvailability?:Record<'savedReviews'|'cachedJournal','available'|'restricted'|'unavailable'>;
};
type SourceState = {symbols?:string[];status?:string;checkedAt?:string|null;lastSuccessfulAt?:string|null};
type OfficialCoverage = {coverage:string[];pendingCoverage?:string[];status:'ready'|'partial'|'unavailable';checkedAt?:string|null;sourceStates?:SourceState[]};
type MarketEvidence = {
 market:'US'|'TW';symbol:string;name?:string;sourceUrl?:string;sourceLabel?:string;
 identityStatus:'resolved'|'unlisted'|'source-unavailable';
 archive?:{
  status:'ready'|'partial'|'unsupported'|'source-unavailable';from?:string;through?:string;
  sourceUrl?:string;sourceLabel?:string;
  events:{publishedOn:string;title:string|{en:string;zh:string};url:string;source:string}[];
 };
};

const sources = {holdings:'held',watch:'watch',following:'following',saved:'saved',sold:'sold'} as const;
const groupKeys = Object.keys(groups) as Group[];
const articleIndex = new Map<string, typeof publishedNews[number]>();
for (const item of [...publishedNews].sort((a,b)=>a.published.localeCompare(b.published))) {
 for (const symbol of item.symbols??[]) articleIndex.set(symbol,item);
}
const pageSize = 12;

function fetchJson(path:string,signal:AbortSignal) {
 return fetch(path,{credentials:'same-origin',cache:'no-store',signal}).then(response=>{
  if (!response.ok) throw Error(`Unavailable (${response.status})`);
  return response.json();
 });
}

export function MemberNewsCoverage({locale}:{locale:string}) {
 const t=(en:string,zh:string)=>memberPortfolioText(locale,en,zh);
 const groupName=(group:Group)=>t(groups[group][0],groups[group][1]);
 const sourceLanguage=locale==='zh-hant'?'zh-Hant':'en';
 const labelId=useId();
 const [open,setOpen]=useState(false);
 const [attempt,setAttempt]=useState(0);
 const [scope,setScope]=useState<Scope|null>(null);
 const [scopeUnavailable,setScopeUnavailable]=useState(false);
 const [official,setOfficial]=useState<OfficialCoverage|null>(null);
 const [group,setGroup]=useState<Group|'all'>('all');
 const [missingOnly,setMissingOnly]=useState(false);
 const [checkMarket,setCheckMarket]=useState(0);
 const [marketStatus,setMarketStatus]=useState<'idle'|'loading'|'ready'|'unavailable'>('idle');
 const [marketEvidence,setMarketEvidence]=useState<MarketEvidence[]>([]);
 const [query,setQuery]=useState('');
 const [visibleCount,setVisibleCount]=useState(pageSize);

 useEffect(()=>{
  if (!open) return;
  const controller=new AbortController();
  setScopeUnavailable(false);
  fetchJson('/api/member-news-scope',controller.signal).then(result=>{
   if (!Array.isArray(result.listings)||!result.sources) throw Error('Invalid member scope');
   if (!controller.signal.aborted) setScope(result);
  }).catch(()=>{if (!controller.signal.aborted) setScopeUnavailable(true)});
  // Coverage is a shared public snapshot. The request never contains the member's lists or filters.
  fetchJson('/api/public-company-news?limit=1',controller.signal).then(result=>{
   if (!controller.signal.aborted && Array.isArray(result.coverage)) setOfficial(result);
  }).catch(()=>{if (!controller.signal.aborted) setOfficial(null)});
  return ()=>controller.abort();
 },[open,attempt]);
 useEffect(()=>{
  if(!open||!checkMarket)return;
  const controller=new AbortController();
  setMarketStatus('loading');
  fetchJson('/api/member-news-evidence',controller.signal).then(result=>{
   if(!Array.isArray(result.listings)) throw Error('Invalid market lookup');
   if(!controller.signal.aborted){setMarketEvidence(result.listings);setMarketStatus('ready')}
  }).catch(()=>{if(!controller.signal.aborted)setMarketStatus('unavailable')});
  return ()=>controller.abort();
 },[open,checkMarket]);

 const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().replaceAll('臺','台');
 const terms=normalize(query.trim()).split(/\s+/).filter(Boolean);
 const officialSymbols=new Set(official?.coverage??[]);
 const marketLookup=new Map(marketEvidence.map(item=>[`${item.market}:${item.symbol}`,item]));
 const listings=(scope?.listings??[]).map(row=>{
  const profile=findInstrument(row.symbol);
  const instrument=profile?.market===`${row.market}-listed`?profile:null;
  const article=instrument?articleIndex.get(row.symbol):undefined;
  return {...row,instrument,article,marketEvidence:marketLookup.get(`${row.market}:${row.symbol}`)};
 });
 const matching=listings.filter(row=>{
  if (group!=='all'&&!row.groups.includes(group)) return false;
  if(missingOnly&&row.article&&row.instrument&&officialSymbols.has(row.symbol))return false;
  const searchable=normalize(`${row.symbol} ${row.market} ${row.instrument?.name??row.marketEvidence?.name??''} ${row.instrument?.aliases??''}`);
  return terms.every(term=>searchable.includes(term));
 });
 const formatTime=(time:string)=>new Intl.DateTimeFormat(workspaceLanguageTag(locale),{
  dateStyle:'short',timeStyle:'short',timeZone:'Asia/Taipei',
 }).format(new Date(time));

 return <details className="panel member-news-coverage" onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary id={labelId}>{t('News for my investments','我的標的新聞與研究')}</summary>
  <div className="member-news-body" aria-labelledby={labelId}>
   <p>{t('Look up your holdings, watchlist, saved research, news follows and after-sale tracking in one place.','在同一處查持倉、投資觀察、已存研究、新聞追蹤及賣後追蹤。')}</p>
   {!scope&&!scopeUnavailable&&open&&<p role="status">{t('Loading your lists…','正在讀取你的清單…')}</p>}
   {scopeUnavailable&&<p role="status">{t('Some account information could not be refreshed.','帳號清單無法更新。')} <button className="btn" type="button" onClick={()=>setAttempt(n=>n+1)}>{t('Retry','重試')}</button></p>}
   {scope&&<>
    <dl className="member-news-summary">
     <div><dt>{t('Distinct listings','不重複標的')}</dt><dd>{listings.length}</dd></div>
     <div><dt>{t('With research','有研究文章')}</dt><dd>{listings.filter(row=>row.article).length}</dd></div>
     <div><dt>{t('Official feeds connected','已登錄官方來源')}</dt><dd>{official?listings.filter(row=>row.instrument&&officialSymbols.has(row.symbol)).length:'—'}</dd></div>
    </dl>
    {Object.entries(scope.sources).filter(([,state])=>state!=='available').map(([key,state])=>{
     const label=groupName(sources[key as keyof typeof sources]);
     return <p className="member-news-note" key={key}>{label} · {state==='restricted'?t('Current plan does not include this list','目前方案未開放此清單'):t('Temporarily unavailable','暫時無法讀取')}</p>;
    })}
    {scope.researchAvailability?.savedReviews==='unavailable'&&<p className="member-news-note">{t('Saved personal assessments could not be checked.','暫時無法查核已存的個人評估。')}</p>}
    <div className="member-news-controls">
     <label>{t('Search your listings','搜尋我的標的')}<input type="search" value={query} maxLength={100} onChange={event=>{setQuery(event.target.value);setVisibleCount(pageSize)}} placeholder={t('Ticker or company','代號或公司名稱')}/></label>
     <label>{t('List','清單類型')}<select value={group} onChange={event=>{setGroup(event.target.value as Group|'all');setVisibleCount(pageSize)}}>
      <option value="all">{t('All lists','所有清單')}</option>
      {groupKeys.map(key=><option key={key} value={key}>{groupName(key)}</option>)}
     </select></label>
    </div>
    <label className="member-news-missing"><input type="checkbox" checked={missingOnly} onChange={event=>{setMissingOnly(event.target.checked);setVisibleCount(pageSize)}}/>{t('Only listings missing a public article or official feed','只看缺站內文章或已登錄來源的標的')}</label>
    {official&&listings.some(row=>!row.instrument||!officialSymbols.has(row.symbol))&&<div className="member-news-note">
     <p>{t('For listings outside the site’s tracked feeds, check recent public filings and announcements here.','站內尚未登錄來源的標的，也可以在這裡核對近期公開申報與公告。')}</p>
     <button type="button" className="btn" disabled={marketStatus==='loading'} onClick={()=>setCheckMarket(n=>n+1)}>
      {marketStatus==='loading'?t('Checking official records…','正在查核官方資料…'):t('Check official records for remaining listings','查核其餘標的的官方資料')}
     </button>
     {marketStatus==='unavailable'&&<p role="status">{t('The market data check did not respond. Please retry.','暫時無法查核市場資料，請重試。')}</p>}
    </div>}
    <p role="status" className="member-news-note">{t('{count} matching listings','{count} 個符合標的').replace('{count}',String(matching.length))}</p>
    {matching.length===0 ? <p>{t('No matching listings in the available lists.','目前可讀取的清單沒有符合標的。')}</p> :
     <ul className="member-news-list">{matching.slice(0,visibleCount).map(row=>{
      const connected=Boolean(row.instrument&&officialSymbols.has(row.symbol));
      const relatedSources=official?.sourceStates?.filter(source=>source.symbols?.includes(row.symbol))??[];
      const checked=relatedSources.map(source=>source.checkedAt??'').sort().at(-1);
      const fresh=relatedSources.length>0&&relatedSources.every(source=>source.status==='ok'||source.status==='ready');
      const {savedReviewDay,dailyResearchDay,cachedEvidenceDay,savedPriceResearchDay,cachedEvidenceKind,officialLinks}=row.evidence??{};
      const market=row.marketEvidence,archive=market?.archive;
      const sourceLabel=!official?t('Source status unavailable','官方來源暫無狀態')
       :!connected?t('Official source not connected','尚未接入官方來源')
       :fresh?t('Official sources checked','官方來源已核對')
       :official.status==='ready'&&relatedSources.length===0?t('Official source connected','已接入官方來源')
       :t('Official source needs verification','官方來源待核對');
      return <li key={`${row.market}:${row.symbol}`}>
       <div><strong>{row.symbol}</strong> <small>{row.market==='US'?t('US','美股'):t('Taiwan','台股')}</small>
        {(row.instrument?.name||market?.name)&&<div>{row.instrument?.name||market?.name}</div>}
        <p className="member-news-note">{row.groups.map(groupName).join(' · ')}</p>
       </div>
       <div className="member-news-links">
        {row.article ? <a {...memberPublicLink(locale,`/news/${row.article.id}/`)}>{t('Read research','看研究文章')}</a>:<span>{t('Research article pending','研究文章待補')}</span>}
        {row.instrument&&<a {...memberPublicLink(locale,`/assets/${row.symbol}/#asset-updates`)}>{t('Listing & announcements','標的與公告')}</a>}
        {savedReviewDay&&<small>{t('Personal assessment saved','個人評估已存')} · <time dateTime={savedReviewDay}>{savedReviewDay}</time></small>}
        {dailyResearchDay&&<small>{t('Daily research saved','每日研究已存')} · <time dateTime={dailyResearchDay}>{dailyResearchDay}</time></small>}
        {(savedPriceResearchDay||cachedEvidenceKind==='saved-price-research')&&<small>
         {t('Saved price research · reference session','已存價格研究 · 參考交易日')} · <time dateTime={savedPriceResearchDay??cachedEvidenceDay??undefined}>{savedPriceResearchDay??cachedEvidenceDay}</time>
        </small>}
        {cachedEvidenceDay&&cachedEvidenceKind!=='saved-price-research'&&<small>
         {cachedEvidenceKind==='market-close'?t('Saved closing-price evidence','已存收盤佐證'):t('Latest saved source evidence','最近已存來源佐證')} · <time dateTime={cachedEvidenceDay}>{cachedEvidenceDay}</time>
        </small>}
        <small>{sourceLabel}{checked&&Number.isFinite(Date.parse(checked))?` · ${formatTime(checked)} ${t('Taipei','台北')}`:''}</small>
        {Boolean(officialLinks?.length)&&<ul className="member-news-market-events">{officialLinks?.map(link=><li key={link.url}>
         <a href={link.url} target="_blank" rel="noopener noreferrer">{t('Saved official source','已存官方來源')} · {link.label} ↗</a> <small>{link.day}</small>
        </li>)}</ul>}
        {market?.sourceUrl&&<a href={market.sourceUrl} target="_blank" rel="noopener noreferrer">{t('Open official register','開啟官方資料入口')} ↗</a>}
        {(archive?.status==='ready'||archive?.status==='partial')&&<small>
         {archive.status==='partial'?t('Only part of the archive was checked','僅核對部分公告檔案'):archive.events.length?t('Official archive checked','已核對官方公告檔案'):t('No matching announcements in the checked window','查核期間無符合的公告')}
         {archive.through&&` · ${archive.from&&archive.from!==archive.through?`${archive.from} – `:''}${archive.through}`}
        </small>}
        {archive?.status==='source-unavailable'&&<small>{t('Market archive temporarily unavailable','市場公告檔案暫時無法讀取')}</small>}
        {archive?.status==='unsupported'&&<small>{t('Automatic matching is unavailable for this listing','此標的目前無法自動比對公告')}</small>}
        {archive?.sourceUrl&&(archive.status==='ready'||archive.status==='partial')&&
         <a href={archive.sourceUrl} target="_blank" rel="noopener noreferrer">{t('View archive source','查看公告檔案來源')} ↗</a>}
        {archive&&archive.events.length>0&&<ul className="member-news-market-events">{archive.events.map(item=><li key={item.url+'|'+item.publishedOn+'|'+(typeof item.title==='string'?item.title:item.title.zh)}>
         <a href={item.url} lang={typeof item.title==='string'?undefined:sourceLanguage} target="_blank" rel="noopener noreferrer">{typeof item.title==='string'?item.title:item.title[sourceLanguage==='en'?'en':'zh']} ↗</a> <small>{item.publishedOn} · {item.source}</small>
        </li>)}</ul>}
       </div>
      </li>;
     })}</ul>}
    {visibleCount<matching.length&&<button type="button" className="btn" onClick={()=>setVisibleCount(n=>n+pageSize)}>{t('Show more listings','顯示更多標的')}</button>}
   </>}
  </div>
 </details>;
}
