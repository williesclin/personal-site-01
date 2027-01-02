import {readDeadline} from './read-deadline';
import React,{useEffect,useState} from 'react';
import {studyListing,addToStudy} from './study-listing.mjs';
import {listingName,listingLink,marketName,translate} from './world-listings.mjs';
import {newsReaderHref} from './news-reader-state.mjs';
import {researchCases,macroIndicators,officialCalendars,REVIEWED,pathHref} from './research-path-data.mjs';
import {initialJourney,journeyFromQuery,journeyQuery,validateJourney} from './research-journey.mjs';
import {instruments,instrumentHref,AI_SECTORS} from './instrument-catalog.mjs';
import {ETFS} from './etf-catalog.mjs';
import {filingURL} from './equity-engine.mjs';
import {useMemberAccess} from './use-member-access';
import {loginHref} from './return-path.mjs';
import {publicText,readingPublicLocale} from './localized-ui/scope.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';
import {searchCatalog} from './site-search.mjs';
import {PLANS} from './membership.mjs';
import {FullMarketCalendar} from './market-calendar-panel';
import macroSeries from '../data/macro-series.json';
import {studyScope,annualComparison,metricValue,draftFilters,fiscalRange} from './study-history.mjs';
import './research-path.css';
const words=(l:string)=>(en:string,zh:string)=>l==='zh-hant'?zh:en;
export function ResearchPathBanner({locale}:{locale:string}){const t=words(locale);return <section className="study-path-banner"><p className="eyebrow">{t('ONE CONNECTED RESEARCH PATH','一條完整研究路徑')}</p><h2>{t('Start with an event. Finish with your own judgment.','從事件開始，形成自己的判斷。')}</h2><p>{t('Macro → industry & companies → news → stocks / ETFs → comparison → saved notes.','總經 → 產業與公司 → 新聞事件 → 股票／ETF → 比較 → 保存筆記。')}</p><a className="btn" href={`/${locale}/macro/`}>{t('Explore macro & events','探索總經與事件')} →</a> <a className="btn" href={pathHref(locale,'inflation')}>{t('Start a guided comparison','開始引導式比較')} →</a></section>}
export function SourceMeta({source,url,period,updated,status,locale}:{source:string;url:string;period?:string|null;updated:string;status?:string;locale:string}){const t=words(locale);return <div className="study-meta"><a href={url} target="_blank" rel="noreferrer">{t('Source','來源')}: {source} ↗</a><br/>{t('Period','期間')}: {period||t('Not available','未取得')} · {t('Checked','核對')}: {updated}<br/><span className={'study-status '+(status==='source_only'?'missing':'')}>{status==='source_only'?t('Source linked · values not connected','已連結來源 · 數值尚未接入'):t('Dated snapshot · check for revisions','具日期快照 · 請核對修訂')}</span></div>}
function MacroTrend({locale}:{locale:string}){
 const t=words(locale);
 const [seriesId,setSeriesId]=useState('us-cpi');
 const series=macroSeries.series.find(item=>item.id===seriesId)??macroSeries.series[0];
 const rows=series.rows.filter(row=>Number.isFinite(row.value)).slice(-12);
 const first=rows[0],latest=rows.at(-1);
 if (!first||!latest) return null;
 const title=t(series.label.en,series.label.zh);
 const fmt=new Intl.NumberFormat(t('en-US','zh-TW'),{maximumFractionDigits:2});
 const monthIndex=(date:string)=>Number(date.slice(0,4))*12+Number(date.slice(5,7));
 const firstMonth=monthIndex(first.date),monthSpan=monthIndex(latest.date)-firstMonth||1;
 const values=rows.map(row=>row.value),low=Math.min(...values),high=Math.max(...values);
 const span=high-low||1;
 const x=(date:string)=>12+(monthIndex(date)-firstMonth)/monthSpan*456;
 const y=(value:number)=>76-(value-low)/span*62;
 const seriesUrl=`https://data.bls.gov/timeseries/${series.seriesId}`;
 return <section className="macro-trend" id="macro-trends" aria-labelledby="macro-trend-title">
  <div className="macro-trend-heading">
   <div><h2 id="macro-trend-title">{t('U.S. economic trends','美國總經趨勢')}</h2>
    <p>{t('Monthly observations · U.S. Bureau of Labor Statistics','月度觀測 · 美國勞工統計局')}</p></div>
   <label>{t('Indicator','指標')}<select aria-label={t('Indicator','指標')} value={series.id} onChange={event=>setSeriesId(event.target.value)}>
    {macroSeries.series.map(item=><option key={item.id} value={item.id}>{t(item.label.en,item.label.zh)}</option>)}
   </select></label>
  </div>
  <div className="macro-trend-chart">
   <p><strong>{fmt.format(latest.value)}{series.unit}</strong> <time dateTime={latest.date}>{latest.date}</time>
    {latest.preliminary&&<span>{t('Preliminary','初步值')}</span>}</p>
   {rows.length>1&&<figure>
    <svg viewBox="0 0 480 88" role="img" aria-label={`${title} · ${first.date} – ${latest.date} · ${fmt.format(low)}% – ${fmt.format(high)}%`}>
     {[14,45,76].map(level=><line key={level} className="macro-trend-gridline" x1="12" x2="468" y1={level} y2={level}/>)}
     {rows.map((row,index)=>{const prev=rows[index-1];return <g key={row.date}>
      {prev&&monthIndex(row.date)-monthIndex(prev.date)===1&&<line className="macro-trend-line" x1={x(prev.date)} y1={y(prev.value)} x2={x(row.date)} y2={y(row.value)}/>}
      <circle cx={x(row.date)} cy={y(row.value)} r={index===rows.length-1?4.5:2.5}><title>{`${row.date}: ${fmt.format(row.value)}%`}</title></circle>
     </g>})}
    </svg>
    <figcaption><time dateTime={first.date}>{first.date}</time><time dateTime={latest.date}>{latest.date}</time></figcaption>
   </figure>}
  </div>
  <div className="macro-trend-footer">
   <p><a href={seriesUrl} target="_blank" rel="noreferrer">{t('BLS source','BLS 來源')} ↗</a><span>{t('Snapshot retrieved','快照擷取')} <time dateTime={macroSeries.retrievedAt}>{macroSeries.retrievedAt.slice(0,10)} UTC</time></span></p>
   <details><summary>{t('Monthly values','查看月度數值')}</summary>
    <table><caption className="macro-visually-hidden">{title}</caption><thead><tr><th scope="col">{t('Month','月份')}</th><th scope="col">{t('Value','數值')} (%)</th></tr></thead>
     <tbody>{[...rows].reverse().map(row=><tr key={row.date}><th scope="row"><time dateTime={row.date}>{row.date}</time></th><td>{fmt.format(row.value)}{row.preliminary?` · ${t('Preliminary','初步值')}`:''}</td></tr>)}</tbody>
    </table>
   </details>
  </div>
 </section>;
}

export function MacroPage({locale}:{locale:string}){
 const t=words(locale);
 const [market,setMarket]=useState('all');
 const indicatorMarkets=[
  ['all',t('All markets','全部市場')],['US',t('United States','美國')],['JP',t('Japan','日本')],
  ['EU',t('Euro area','歐元區')],['TW',t('Taiwan','台灣')],
 ];
 const regionRank=new Map(indicatorMarkets.map(([code],index)=>[code,index]));
 const displayIndicators=macroIndicators
  .filter(item=>market==='all'||item.market===market)
  .sort((a,b)=>(regionRank.get(a.market)??0)-(regionRank.get(b.market)??0));
 return <div className="macro-page">
  <h1>{t('Market calendar and economic indicators','市場行事曆與總經指標')}</h1>
  <nav className="investor-jumps" aria-label={t('On this page','快速前往')}>
   <a href="#calendar">{t('Calendar','市場行事曆')}</a>
   <a href="#macro-trends">{t('U.S. trends','美國總經趨勢')}</a>
   <a href="#indicators">{t('Indicators','總經指標')}</a>
   <a href="#events">{t('Events → comparison','事件 → 比較')}</a>
  </nav>
  <MacroTrend locale={locale}/>
  <section className="study-section investor-section-target" id="calendar" aria-labelledby="market-calendar-heading">
   <h2 id="market-calendar-heading">{t('Four-market calendar','四市場行事曆')}</h2>
   <p>{t('Official schedules and selected issuer announcements for the U.S., Japan, South Korea and Taiwan.',
         '收錄美國、日本、韓國及台灣的官方日程與部分發行機構公告。')}</p>
   <FullMarketCalendar locale={locale}/>
   <details className="macro-portals">
    <summary>{t('Official calendars and source portals','官方日曆與來源入口')}</summary>
    <div className="study-tags">{officialCalendars.map(([name,url])=>
     <a key={url} href={url} target="_blank" rel="noreferrer">{name} ↗</a>)}</div>
   </details>
  </section>
  <section className="study-section investor-section-target" id="indicators">
   <h2>{t('Economic indicators','總經指標')}</h2>
   <div className="study-controls"><label>{t('Market','市場')}<select value={market} onChange={event=>setMarket(event.target.value)}>
    {indicatorMarkets.map(([value,name])=><option key={value} value={value}>{name}</option>)}
   </select></label></div>
   <p className="study-note">{t('Official releases with observation periods and check dates.',
    '官方發布的指標資料，附觀測期間和核對日期。')}</p>
   <div className="study-grid">{displayIndicators.map(item=>
    <article className="study-card" key={item.id}>
     <p className="eyebrow">{item.market}</p>
     <h3>{item.label[locale]}</h3>
     <p className="study-number">{item.value??'—'}{item.value!==null&&item.unit}</p>
     <SourceMeta locale={locale} source={item.source} url={item.url} period={item.period} updated={item.reviewed} status={item.status}/>
     {item.published&&<p className="study-meta">{t('Released','公布')} {item.published}</p>}
    </article>)}</div>
  </section>
  <section className="study-section investor-section-target" id="events">
   <h2>{t('Turn an event into a research question','從事件走向研究問題')}</h2>
   <CaseCards locale={locale}/>
  </section>
 </div>;
}
export function CaseCards({locale}:{locale:string}){const t=words(locale),readingLocale=readingPublicLocale(locale);return <div className="study-grid">{researchCases.map(c=><article className="study-card" key={c.id}><span className="study-status">{c.date?c.date:t('Research framework','研究框架')}</span><h3>{c.title[readingLocale]??c.title[locale]}</h3><p>{c.fact[readingLocale]??c.fact[locale]}</p><p>{c.question[readingLocale]??c.question[locale]}</p><div className="study-tags">{c.symbols.map(s=><a key={s} href={instrumentHref(locale,s)}>{s}</a>)}</div><a className="btn primary" href={pathHref(locale,c.id)}>{t('Research this question','研究這個問題')} →</a></article>)}</div>}
const localKey='quantpath-research-journey-v1';
const studyDraftKey=(savedId:string|null)=>savedId?`qpl-study-session:${savedId}`:'qpl-study-session';

const comparisonMetrics = [
 ['revenue','Revenue','營收'],
 ['grossMargin','Gross margin','毛利率'],
 ['netIncome','Net income','淨利'],
 ['operatingCashFlow','Operating cash flow','營業現金流'],
 ['capitalExpenditure','Capex','資本支出'],
] as const;
type ComparisonMetric = typeof comparisonMetrics[number][0];
type ComparisonRow = {symbol:string; start:string; end:string; values:Record<ComparisonMetric,number|null>};

function StudyFinancialChart({locale,rows,metric}:{locale:string;rows:ComparisonRow[];metric:ComparisonMetric}){
 const t=words(locale);
 const points=rows.flatMap(row=>{
  const value=row.values[metric];
  return value===null?[]:[{...row,value}];
 });
 if(!points.length)return null;
 const low=Math.min(0,...points.map(row=>row.value)),high=Math.max(0,...points.map(row=>row.value));
 const span=high-low||1,zero=-low/span*100;
 const labels=comparisonMetrics.find(([key])=>key===metric)!;
 const unit=metric==='grossMargin'?'%':t('USD billions','十億美元');
 const format=new Intl.NumberFormat(researchLocaleTags[readingPublicLocale(locale)],{maximumFractionDigits:2});
 return <figure className="study-compare-chart" aria-labelledby="study-compare-chart-title">
  <figcaption id="study-compare-chart-title">{t(labels[1],labels[2])}<span>{unit}</span></figcaption>
  <dl>
   {points.map(row=>{
    const width=Math.abs(row.value)/span*100;
    return <div key={row.symbol} className="study-compare-chart-row">
     <dt><a href={instrumentHref(locale,row.symbol)}>{row.symbol}</a><small><time dateTime={row.start}>{row.start}</time> – <time dateTime={row.end}>{row.end}</time></small></dt>
     <dd>
      <span className="study-compare-chart-track" aria-hidden="true">
       <span className="study-compare-chart-zero" style={{left:`${zero}%`}}/>
       <span className="study-compare-chart-bar" data-negative={row.value<0} style={{left:`${row.value<0?zero-width:zero}%`,width:`${width}%`}}/>
      </span>
      <strong>{format.format(row.value)}{metric==='grossMargin'?'%':''}</strong>
     </dd>
    </div>;
   })}
  </dl>
  <p className="study-meta">{t('Latest reported values; fiscal periods may differ. View the table and original filings below.','顯示最新申報值，各公司會計期間可能不同。下方可查看數值表與原始申報。')}</p>
 </figure>;
}

export function StudyPage({locale}:{locale:string}){
 const language=readingPublicLocale(locale);
 const t=(...copy:string[])=>translate(language,...copy);
 const params=new URLSearchParams(typeof window==='undefined'?'':location.search);
 const request=studyListing(params);
 if(request&&!request.supported){
  const {item}=request;
  const symbol=item?.symbol;
  return <div className="study-page study-unavailable">
   <h1>{item?marketName(language,item.market)+' · '+symbol+' '+listingName(language,item):t('Listing not found','找不到此市場與代號','銘柄が見つかりません','종목을 찾을 수 없습니다','Valor no encontrado')}</h1>
   <section className="study-section">
    <p>{t('Comparable financial or fund data is unavailable for this listing. Your comparison is unchanged.','目前缺少這檔標的可供比較的財報或基金資料。已保留原有比較清單。','比較用の財務・ファンドデータがありません。比較リストは変更されていません。','비교용 재무 또는 펀드 데이터가 없어 기존 목록을 유지했습니다.','Faltan datos financieros o del fondo. Se conserva tu comparación.')}</p>
    <nav className="research-page-links">
     {item&&<><a href={newsReaderHref(language,{group:'official',q:symbol},'#official-company-updates')}>{symbol} · {t('Announcements','官方公告','公式発表','공시','Anuncios')}</a>
      <a href={'/'+language+'/reports/?'+new URLSearchParams({market:item.market,symbol})}>{symbol} · {t('Reports','查詢報告','レポート','보고서','Informes')}</a>
      <a href={listingLink(language,item)}>{t('Directory','回到目錄','一覧に戻る','목록으로','Directorio')}</a></>}
     <a href={'/'+language+'/study/?example=us'}>{t('Load US example','載入美股範例','米国株の例を開く','미국 주식 예시 열기','Cargar ejemplo de EE. UU.')}</a>
    </nav>
   </section>
  </div>;
 }
 return <StudyWorkspace locale={locale} incoming={request?.item?.symbol} example={params.get('example')==='us'&&!request&&!params.has('saved')}/>;
}

function StudyWorkspace({locale,incoming,example}:{locale:string;incoming?:string;example:boolean}){
 const [replace,setReplace]=useState('');
 const [financeAttempt,retryFinance]=useState(0);
 const t=words(locale),member=useMemberAccess(),scope=studyScope(member),full=scope==='full';
 const readingLocale=readingPublicLocale(locale);
 const studyPath=`/${readingLocale}/study/`;
 const [savedId,setSavedId]=useState(()=>{
  const id=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('saved');
  return id&&/^[a-zA-Z0-9-]{1,50}$/.test(id)?id:null;
 });
 const [restoredId,setRestoredId]=useState<string|null>(null);
 const [metric,setMetric]=useState<ComparisonMetric>(()=>{
  const selected=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('metric');
  return comparisonMetrics.find(([key])=>key===selected)?.[0]??'revenue';
 });
 const [range,setRange]=useState(()=>typeof window==='undefined'?'':fiscalRange(new URLSearchParams(window.location.search).get('years')));
 const [j,setJ]=useState<any>(()=>({...initialJourney(),symbols:[]})),[ready,setReady]=useState(false),[dataset,setDataset]=useState<any>(null),[error,setError]=useState(false),[state,setState]=useState<any>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[name,setName]=useState(''),[find,setFind]=useState('');
 const financial=scope&&dataset?.scope===scope?dataset.annual:null;
 const quarterly=scope&&dataset?.scope===scope?dataset.quarters:null;
 const stockSymbols:string[]=j.symbols.filter((symbol:string)=>instruments.find(item=>item.symbol===symbol)?.type==='stock');
 const hasStocks=stockSymbols.length>0;
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const fromURL=journeyFromQuery(params);
  if(!params.has('saved')&&!example){
   let draft;
   try{
    const raw=sessionStorage.getItem(studyDraftKey(null));
    if(raw)draft=validateJourney(JSON.parse(raw));
   }catch{}
   if(incoming){
    const base=draft??(params.has('symbols')&&fromURL.symbols.includes(incoming)?fromURL:{...fromURL,symbols:[]});
    const next=addToStudy(base,incoming);
    setJ(next.journey);
    setReplace(next.replace);
    setReady(true);
    return;
   }
   if(!params.has('empty')&&draft&&(!['case','symbols','period','benchmark'].some(key=>params.has(key))||journeyQuery(draft)===journeyQuery(fromURL))){
    setJ(draft);
    setReady(true);
    return;
   }
  }
  const empty=params.has('empty')||(!example&&!['case','symbols','saved','benchmark','period'].some(key=>params.has(key)));
  setJ(empty?{...initialJourney(),symbols:[]}:fromURL);
  setReady(true);
 },[]);
 useEffect(()=>{
  if(!ready || !j.symbols.length || replace || example&&!savedId || savedId&&(!full||restoredId!==savedId))return;
  try{sessionStorage.setItem(studyDraftKey(savedId),JSON.stringify(validateJourney(j)))}catch{}
 },[ready,j,savedId,full,restoredId,replace,example]);
 const comparisonParams=new URLSearchParams(journeyQuery(j,savedId));
 if(example&&!savedId)comparisonParams.set('example','us');
 if(metric!=='revenue')comparisonParams.set('metric',metric);
 if(range)comparisonParams.set('years',range);
 const activeQuery=j.symbols.length?'?'+comparisonParams.toString():typeof location!=='undefined'&&new URLSearchParams(location.search).has('empty')?'?empty=1':'';
 const pricingHref=`/${readingLocale}/pricing/?${new URLSearchParams({return:studyPath+activeQuery})}`;
 const signinHref=loginHref(readingLocale,studyPath,activeQuery);
 useEffect(()=>{
  if(!ready || replace || window.location.search===activeQuery)return;
  window.history.replaceState(window.history.state,'',window.location.pathname+activeQuery+window.location.hash);
  window.dispatchEvent(new Event('qpl-search-change'));
 },[ready,activeQuery,replace]);
 useEffect(()=>{
  setError(false);
  setDataset(null);
  if(!ready||!hasStocks||!scope)return;
  const ac=new AbortController();
  const endpoints=scope==='full'?['/api/research-data','/api/quarterly-data']:['/api/research-preview','/api/quarterly-preview'];
  Promise.all(endpoints.map(async path=>{
   const response=await fetch(path,{signal:readDeadline(ac.signal)});
   if(!response.ok)throw Error();
   const data=await response.json();
   if(!Array.isArray(data?.companies))throw Error('Invalid financial data');
   return data;
  })).then(([annual,quarters])=>{
   if(!ac.signal.aborted)setDataset({scope,annual,quarters});
  }).catch(()=>{if(!ac.signal.aborted)setError(true)});
  return ()=>ac.abort();
 },[scope,hasStocks,ready,financeAttempt]);
 const [recordsFailed,setRecordsFailed]=useState(false);
 const [recordsAttempt,readRecords]=useState(0);
 useEffect(()=>{
  if(!full){setState(null);setRecordsFailed(false);return}
  const controller=new AbortController();
  setRecordsFailed(false);
  fetch('/api/research-state',{cache:'no-store',signal:readDeadline(controller.signal)})
   .then(async response=>{
    if(!response.ok)throw Error('Account research unavailable');
    const data=await response.json();
    if(!Array.isArray(data?.state?.saved))throw Error('Invalid account research');
    if(!controller.signal.aborted)setState(data.state);
   }).catch(()=>{if(!controller.signal.aborted)setRecordsFailed(true)});
  return ()=>controller.abort();
 },[full,recordsAttempt]);
 useEffect(()=>{
  if(!full || !state || !savedId || restoredId===savedId)return;
  const item=state.saved.find((entry:any)=>entry.id===savedId);
  if(!item?.journey){setNotice(words(locale)('This saved research could not be found.','找不到這筆已保存研究。'));return;}
  let journey;
  try{journey=validateJourney(item.journey)}catch{
   setNotice(words(locale)('This saved research could not be opened.','無法開啟這筆已保存研究。'));
   return;
  }
  try{
   const raw=sessionStorage.getItem(studyDraftKey(savedId));
   if(raw)journey=validateJourney(JSON.parse(raw));
  }catch{}
  setJ(journey);
  setRestoredId(savedId);
  setNotice(words(locale)('Account research opened.','已開啟帳號研究。'));
 },[full,state,savedId,restoredId,locale]);
 useEffect(()=>{
  if(full || !restoredId)return;
  setJ(initialJourney());
  setRestoredId(null);
 },[full,restoredId]);
 const c=researchCases.find(x=>x.id===j.caseId)||researchCases[0];
 const update=(changes:any)=>setJ((v:any)=>({...v,...changes}));
 function restoreAccountJourney(item:{id:string;journey:unknown}){
  setJ(validateJourney(item.journey));
  setSavedId(item.id);
  setRestoredId(item.id);
  setNotice(t('Account research restored.','已還原帳號研究。'));
 }
 function choose(s:string){
  if(j.symbols.includes(s)){
   if(j.symbols.length>1)update({symbols:j.symbols.filter((x:string)=>x!==s)});
  }else{
   const next=addToStudy(j,s);
   setReplace(next.replace);
   setJ(next.journey);
  }
 }
 function localSave(){try{localStorage.setItem(localKey,JSON.stringify({...validateJourney(j),metric,years:range}));setNotice(t('Draft saved in this browser only. It is not synced to your account.','草稿已保存在此瀏覽器，尚未同步至帳號。'))}catch{setNotice(t('Browser storage unavailable. Export your research instead.','瀏覽器儲存不可用，請匯出研究。'))}}
 function localLoad(){try{const raw=localStorage.getItem(localKey);if(!raw)throw Error();const draft=JSON.parse(raw);const filters=draftFilters(draft,comparisonMetrics.map(([key])=>key));setJ(validateJourney(draft));setMetric(filters.metric as ComparisonMetric);setRange(filters.years);setNotice(t('Browser draft restored. Figures reflect the current dataset.','已還原瀏覽器草稿；數字顯示目前資料版本。'))}catch{setNotice(t('No valid browser draft found.','未找到可用的瀏覽器草稿。'))}}
 async function accountSave(){if(!full||!state||busy||!name.trim())return;setBusy(true);try{const latest=await fetch('/api/research-state');if(!latest.ok)throw Error();const current=(await latest.json()).state;const s={id:crypto.randomUUID(),name:name.trim(),query:'',year:'latest',metrics:['revenue','netIncome','operatingCashFlow'],journey:validateJourney(j)};const r=await fetch('/api/research-state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...current,saved:[...current.saved,s]})});if(!r.ok)throw Error();const d=await r.json();setState(d.state);setSavedId(s.id);setRestoredId(s.id);setNotice(t('Research path and notes saved to your account.','研究路徑與筆記已保存至帳號。'));}catch{setNotice(t('Account save was not confirmed. Reload account records before retrying.','無法確認帳號儲存結果，重試前請重新載入帳號紀錄。'))}finally{setBusy(false)}}
 function exportResearch(){const out={version:1,exportedAt:new Date().toISOString(),locale:readingLocale,journey:validateJourney(j),event:{...c},dataRetrievedAt:{annual:financial?.retrievedAt??null,quarterly:quarterly?.retrievedAt??null},comparison:j.symbols.map((s:string)=>{const f=ETFS.find(x=>x.symbol===s),a=financial?.companies.find((x:any)=>x.symbol===s),q=quarterly?.companies.find((x:any)=>x.symbol===s);return {symbol:s,fund:f??null,financial:j.period==='annual'?a?.years[0]??null:j.period==='quarter'?q?.quarters[0]??null:q?.ttm??null,source:a?.source||f?.url||null}}),missing:['licensed-price-history','total-return','valuation','holdings-overlap'],note:'Latest-reported financials, not point-in-time backtest data. No investment recommendation.'};const u=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=`QuantPath-${j.caseId}-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);setNotice(t('Research exported with sources, periods and missing-data labels.','已匯出研究，包含來源、期間與缺漏標記。'))}
 const financialRows:ComparisonRow[]=stockSymbols.map(symbol=>{
  const annual=financial?.companies.find((company:any)=>company.symbol===symbol);
  const quarters=quarterly?.companies.find((company:any)=>company.symbol===symbol);
  const period=j.period==='annual'?annual?.years[0]:j.period==='quarter'?quarters?.quarters[0]:quarters?.ttm;
  const values=Object.fromEntries(comparisonMetrics.map(([key])=>{
   return [key,metricValue(period,key)];
  })) as ComparisonRow['values'];
  return {symbol,start:period?.start??'',end:period?.end??'',values};
 });
 const history=annualComparison(financial?.companies,stockSymbols,metric,range);
 const currentMetric=comparisonMetrics.find(([key])=>key===metric)!;
 const hist=(en:string,zh:string,ja:string,ko:string,es:string)=>({en,'zh-hant':zh,ja,ko,es}[readingLocale]||en);
 const selectedFunds=ETFS.filter(fund=>j.symbols.includes(fund.symbol));
 const query=find.trim();
 const availableInstruments=query?searchCatalog(query,'all',readingLocale)
  .filter(item=>item.symbol&&instruments.some(instrument=>instrument.symbol===item.symbol)).slice(0,12):[];
 const format=new Intl.NumberFormat(researchLocaleTags[readingLocale],{maximumFractionDigits:2});
 const feeFormat=new Intl.NumberFormat(researchLocaleTags[readingLocale],{minimumFractionDigits:2,maximumFractionDigits:2});
 function selectCase(caseId:string){
  if(j.notes&&!window.confirm(publicText(readingLocale,t('Switch questions? Unsaved notes will be cleared.','切換研究問題？尚未保存的筆記將清除。'))))return;
  setJ(initialJourney(caseId));
  setNotice(t('Research question and suggested instruments updated.','已更新研究問題與建議標的。'));
 }

 if(savedId&&!full&&restoredId)return <p role="status">{t('Checking access…','確認權限中…')}</p>;
 if(incoming&&!ready)return <div className="study-page" role="status">{incoming}</div>;
 if(replace)return <div className="study-page">
  <h1>{replace} · {translate(readingLocale,'Choose a replacement','選擇替換標的','入れ替え対象を選択','교체할 종목 선택','Elegir qué sustituir')}</h1>
  <section className="study-section">
   <p>{translate(readingLocale,'Six instruments selected. Your notes will be kept.','已選滿六檔。選擇一檔替換，研究筆記會保留。','6銘柄を選択済みです。メモは保持されます。','6개 종목이 선택되었습니다. 메모는 유지됩니다.','Se han seleccionado seis valores. Se conservarán tus notas.')}</p>
   <div className="study-replace">{j.symbols.map((s:string)=><button type="button" className="btn" key={s}
    onClick={()=>{update({symbols:j.symbols.map((current:string)=>current===s?replace:current)});setReplace('');setFind('')}}>{s} → {replace}</button>)}</div>
   <button type="button" className="btn" onClick={()=>setReplace('')}>{translate(readingLocale,'Keep current comparison','保留原清單','現在のリストを維持','기존 목록 유지','Mantener la lista')}</button>
  </section>
 </div>;
 return <div className="study-page">
  <h1>{t('Compare data, exposure and risk','比較資料、曝險與風險')}</h1>
  <nav className="research-page-links" aria-label={t('Page sections','頁面章節')}>
   {[
    ['compare',t('Compare','比較標的')],
    ['event',t('Research question','研究問題')],
    ['mechanism',t('Industry & companies','產業與公司')],
    ['evidence',t('Evidence','查核證據')],
    ['save',t('Save research','保存研究')],
   ].map(([id,label])=><a key={id} href={'#'+id}>{label}</a>)}
  </nav>
  <div role="status" aria-live="polite">{notice}</div>
  <section id="compare" className="study-section study-primary-comparison" aria-labelledby="study-compare-heading">
   <h2 id="study-compare-heading">{t('Set your comparison','設定比較條件')}</h2>
   <div className="study-controls study-comparison-controls">
    <label>{t('Add an instrument','加入標的')}<input type="search" value={find} onChange={e=>setFind(e.target.value)}
     placeholder={t('Symbol or company','代號或公司名稱')} maxLength={80}/></label>
    {hasStocks&&<label>{t('Financial period','財務期間')}<select value={j.period} onChange={e=>update({period:e.target.value})}>
     <option value="ttm">{t('Trailing twelve months','近十二個月 TTM')}</option>
     <option value="quarter">{t('Latest quarter','最近季度')}</option>
     <option value="annual">{t('Latest annual','最近年度')}</option>
    </select></label>}
    {hasStocks&&<label>{t('Financial metric','財務指標')}<select value={metric} onChange={e=>setMetric(e.target.value as ComparisonMetric)}>
     {comparisonMetrics.map(([key,en,zh])=><option key={key} value={key}>{t(en,zh)}</option>)}
    </select></label>}
   </div>
   {query&&<div className="study-tags" role="group" aria-label={t('Matching instruments','符合的標的')}>
    {availableInstruments.length?availableInstruments.map(x=>
     <button key={x.id} aria-pressed={j.symbols.includes(x.id)} onClick={()=>choose(x.id)}>{x.title}</button>
    ):<p role="status">{t('No instruments match this search.','找不到符合的標的。')}</p>}
   </div>}
   <div className="study-tags study-selected-instruments" role="group" aria-label={t('Selected instruments','已選標的')}>
    {j.symbols.map((s:string)=><button key={s} disabled={j.symbols.length===1} onClick={()=>choose(s)}
     aria-label={publicText(readingLocale,t('Remove selected instrument','移除已選標的'))+' '+s}>{s} ×</button>)}
    <small>{j.symbols.length} / 6</small>
   </div>
   {j.symbols.length===0?<div className="qp-compare-blank">
    <p>{t('Search for a company or fund, or load an example.','輸入代號加入公司或基金，或從範例開始。')}</p>
    <button className="btn" onClick={()=>setJ(initialJourney())}>{t('Load six examples','載入六檔範例')}</button>
    <a className="btn" href={studyPath+'?symbols=0050%2C006208'}>0050 / 006208</a>
    <button className="btn" onClick={localLoad}>{t('Open browser draft','開啟本機草稿')}</button>
    {full&&state?.saved.filter((item:any)=>item.journey).map((item:any)=>
     <button className="btn" key={item.id} onClick={()=>restoreAccountJourney(item)}>{t('Open account research','開啟帳號研究')} · {item.name}</button>)}
    <a href={pricingHref}>{t('Access','使用資格')} →</a>
   </div>:<div className="qp-compare-summary">
    <b>{stockSymbols.length>0&&<>{t('Companies with data','公司可比')} {financialRows.filter(r=>r.values[metric]!==null).length} / {stockSymbols.length} · </>}ETF {selectedFunds.length}</b>
    <a href={studyPath+'?empty=1'}>{t('Start empty','清空比較')}</a>
    {financialRows.map(row=><p key={row.symbol}><strong>{row.symbol}</strong> · USD · {row.values[metric]!==null?row.start+' – '+row.end:
     scope==='preview'&&row.symbol!=='NVDA'?t('Requires Research / Pro','需登入並具 Research 或 Pro'):error?t('Data unavailable','資料讀取失敗'):!financial?t('Loading','載入中'):t('No figure for this period','此期間缺數值')}</p>)}
   </div>}
   {hasStocks&&<>
    <StudyFinancialChart locale={locale} rows={financialRows} metric={metric}/>
    {history.years.length>0&&<details className="study-comparison-details study-history" open={Boolean(range)}>
     <summary>{hist('Compare fiscal years','跨年比較財報','年度別比較','회계연도 비교','Comparar ejercicios')} · {history.from}–{history.to}</summary>
     {range&&range!==history.from+'-'+history.to&&<p role="status">{hist('Selected years unavailable. Showing recent filings.','所選年份超出資料範圍，改列近期財報。','選択期間のデータがないため直近の決算を表示します。','선택한 기간의 자료가 없어 최근 결산을 표시합니다.','Años no disponibles. Se muestran los últimos informes.')}</p>}
     <div className="study-controls">
      <label>{hist('From','起始年度','開始年','시작 연도','Desde')}
       <select value={history.from} onChange={e=>setRange(e.target.value+'-'+history.to)}>
        {history.years.map((y:string)=><option key={y} disabled={y>history.to}>{y}</option>)}
       </select>
      </label>
      <label>{hist('To','結束年度','終了年','종료 연도','Hasta')}
       <select value={history.to} onChange={e=>setRange(history.from+'-'+e.target.value)}>
        {history.years.map((y:string)=><option key={y} disabled={y<history.from}>{y}</option>)}
       </select>
      </label>
     </div>
     <table>
      <caption>{t(currentMetric[1],currentMetric[2])} · {metric==='grossMargin'?'%':t('USD bn','十億美元')}</caption>
      <thead><tr><th scope="col">{hist('Year end','財報期末','期末','기말','Cierre')}</th><th scope="col">{hist('Symbol','代號','銘柄','종목','Símbolo')}</th><th scope="col">{hist('Value','數值','値','수치','Valor')}</th></tr></thead>
      <tbody>{history.rows.map((row:any,index:number)=><tr key={index}><td>{row.end||row.year}</td><th scope="row">{row.symbol}</th><td>{row.value===null?'—':format.format(row.value)+(metric==='grossMargin'?'%':'')}</td></tr>)}</tbody>
     </table>
     <p className="study-meta">{hist('Annual filings only. A dash means no data. Browser drafts retain these filters.','僅比較年度財報，依期末日分組。破折號代表缺資料。瀏覽器草稿會保留指標與年度。','年次報告のみ。欠損値はダッシュで表示。条件はブラウザの下書きに保存されます。','연간 보고서만 비교합니다. 누락 값은 대시로 표시하며 필터는 브라우저 초안에 저장합니다.','Solo informes anuales. Un guion indica datos ausentes. El borrador del navegador conserva los filtros.')}</p>
    </details>}
    {error&&<p role="alert">{t('Financial data unavailable. Your comparison is unchanged.','暫時無法讀取財務數據，已保留比較條件。')}
     <button className="btn" type="button" onClick={()=>retryFinance(n=>n+1)}>{t('Retry financials','重試財務數據')}</button></p>}
    {!error&&!financial&&<p role="status">{t('Loading financial data…','正在載入財務數據…')}</p>}
    {!error&&financial&&!financialRows.some(row=>row.values[metric]!==null)&&
     <p role="status">{t('No verified figures for this metric and period.','目前沒有這項指標及期間的已核對數值。')}</p>}
    {member.status==='error'?<p role="alert">
     {t('Access unconfirmed. Showing the public preview only.','尚未確認會員權限，暫時僅顯示公開預覽。')}
     <button type="button" className="btn" onClick={member.retry}>{t('Retry access','重新確認權限')}</button>
    </p>:scope==='preview'&&<p className="study-meta">{t('Public company financials: NVDA. Other company figures require Research / Pro.','NVDA 財務數據開放預覽，其他公司需 Research／Pro。')} <a
     href={signinHref}>{t('Sign in and return here','登入後回到此研究')} →</a></p>}
    <details className="study-comparison-details"><summary>{t('View company data table','查看公司數值表')}</summary>
     <p className="table-hint" id="stock-hint">{t('Scroll sideways or use the arrow keys for more columns.','左右滑動或用方向鍵查看其他欄位。')}</p>
     <div className="study-table qp-data" tabIndex={0} role="region" aria-describedby="stock-hint" aria-label={t('Company comparison table','公司比較表')}>
      <table>
       <thead><tr><th scope="col">{t('Company / period','公司／期間')}</th>
        {comparisonMetrics.map(([key,en,zh])=><th scope="col" key={key}>{t(en,zh)} · {key==='grossMargin'?'%':t('USD bn','十億美元')}</th>)}</tr></thead>
       <tbody>{financialRows.map(row=><tr key={row.symbol}>
        <th scope="row"><a href={instrumentHref(locale,row.symbol)}>{row.symbol}</a>
         <small>{row.start&&row.end?`${row.start} → ${row.end}`:!full&&row.symbol!=='NVDA'?t('Research / Pro required','需 Research／Pro'):
          error?t('Unavailable','無法取得'):financial?t('Period missing','期間缺漏'):t('Loading…','載入中…')}</small></th>
        {comparisonMetrics.map(([key])=><td key={key}>{row.values[key]===null?'—':format.format(row.values[key])+(key==='grossMargin'?'%':'')}</td>)}
       </tr>)}</tbody>
      </table>
     </div>
     <p className="study-meta">{t('Amounts: USD billions. Latest reported values may include restatements. TTM uses four consecutive quarters. A dash indicates an unavailable value.','金額單位為十億美元。最新申報值可能包含重編。TTM 涵蓋四個連續季度。破折號代表無法取得。')}<br/>
      {t('Annual retrieved / quarterly retrieved','年度擷取／季度擷取')}: {financial?.retrievedAt||'—'} / {quarterly?.retrievedAt||'—'}</p>
    </details>
    <details className="study-comparison-details"><summary>{t('Verify reporting periods, derivations and original filings','核對期間、推算方式與原始申報')}</summary>
     {stockSymbols.map(symbol=>{
      const annual=financial?.companies.find((company:any)=>company.symbol===symbol);
      const quarters=quarterly?.companies.find((company:any)=>company.symbol===symbol);
      const periods=j.period==='annual'?annual?.years.slice(0,1):quarters?.quarters.slice(0,j.period==='quarter'?1:4);
      if(!periods?.length)return null;
      return <section key={symbol}><h3>{symbol}</h3>{periods.map((row:any)=><p className="study-meta" key={row.end}>
       {row.start} → {row.end} · {Object.entries(row).filter(([key,value])=>!['start','end'].includes(key)&&value).map(([key,fact]:any)=>{
        const labels=comparisonMetrics.find(([metricKey])=>metricKey===key);
        return <span key={key}>{labels?t(labels[1],labels[2]):key}: {fact.method==='difference'?t('YTD difference','累計差額'):t('reported','直接申報')} {(
         fact.inputs||[fact]).map((value:any,index:number)=><a key={index} href={filingURL((quarters??annual).cik,value.accession)} target="_blank" rel="noreferrer">{value.filed} ↗ </a>)} · </span>;
       })}
      </p>)}</section>;
     })}
     {!financialRows.some(row=>row.end)&&<p>{t('No reporting periods are available for this selection.','目前所選標的無可用申報期間。')}</p>}
    </details>
   </>}
   {selectedFunds.length>0&&<div className="study-fund-comparison">
    <h3>{t('ETF / trust exposure and costs','ETF／信託曝險與費用')}</h3>
    <p className="study-meta qp-fees">{t('Annual fees','年費口徑')} · {selectedFunds.map(f=>
     f.symbol+' '+(f.expense===null?t('Unverified','未核實'):feeFormat.format(f.expense)+'%')).join(' / ')}</p>
    <p className="table-hint" id="fund-hint">{t('Scroll sideways or use the arrow keys for more columns.','左右滑動或用方向鍵查看其他欄位。')}</p>
    <div className="qp-scroll qp-funds" tabIndex={0} role="region" aria-label={t('Fund comparison','基金比較表')} aria-describedby="fund-hint"><table>
     <thead><tr><th scope="col">{t('Field','比較欄位')}</th>{selectedFunds.map(f=><th key={f.symbol} scope="col"><a href={instrumentHref(locale,f.symbol)}>{f.symbol}</a></th>)}</tr></thead>
     <tbody>{[t('Benchmark','追蹤指數'),t('Annual fees','年費口徑'),t('Distributions','配息'),t('Exposure','曝險'),t('Currency','幣別'),t('Verified on','核對日'),t('Source','來源')].map((field,i)=>
      <tr key={field}><th scope="row">{field}</th>{selectedFunds.map(f=><td key={f.symbol}>{[f.benchmark,
       f.expense===null?f.feeNote[locale]:feeFormat.format(f.expense)+'% · '+f.feeNote[locale],
       <a href={instrumentHref(locale,f.symbol)+'#asset-dividends'}>{t('Check schedule','查配息日程')}</a>,f.scope[locale],f.currency,f.reviewed,
       <a href={f.url} rel="noreferrer">{t('Issuer','發行機構')} ↗</a>][i]}</td>)}</tr>)}</tbody>
    </table></div>
    <details><summary>{t('Risks and fee notes','風險及費用說明')}</summary>
    <div className="study-grid">{selectedFunds.map(f=><article className="study-card" key={f.symbol}>
     <h4><a href={instrumentHref(locale,f.symbol)}>{f.symbol}</a></h4>
     <p>{f.scope[locale]}</p>
     <dl><div><dt>{t('Benchmark','追蹤基準')}</dt><dd>{f.benchmark}</dd></div>
      <div><dt>{t('Trading currency','交易幣別')}</dt><dd>{f.currency}</dd></div>
      <div><dt>{f.feeType==='sponsor'?t('Annual sponsor fee','年度信託發起人費用率'):t('Expense ratio','費用率')}</dt><dd>{f.expense===null?t('Unverified','未核實'):feeFormat.format(f.expense)+'%'}</dd></div></dl>
     <p className="study-meta">{f.feeNote[locale]}</p>
     <p>{f.risk[locale]}</p>
     <SourceMeta locale={locale} source={t('Issuer','發行機構')} url={f.url} period={t('Current prospectus at review','核對時公開說明書')} updated={f.reviewed}/>
    </article>)}</div></details>
   </div>}
   <details className="study-comparison-details">
    <summary>{t('Market benchmark and data coverage','市場基準與資料範圍')}</summary>
    <div className="study-controls"><label>{t('Return benchmark to investigate','待研究的報酬基準')}
     <select value={j.benchmark} onChange={e=>update({benchmark:e.target.value})}>{ETFS.map(f=><option key={f.symbol}>{f.symbol}</option>)}</select>
    </label></div>
    <p>{t('Price, valuation and total-return comparisons require licensed price history, corporate actions and aligned trading days.','價格、估值及總報酬比較需要具授權的歷史行情、股息拆股資料和對齊的交易日。')}</p>
    <p>{c.risk[readingLocale]??c.risk[locale]}</p>
   </details>
   {!full&&j.symbols.length>0&&<p><a href={pricingHref}>{t('Compare membership plans','比較會員方案')} →</a></p>}
  </section>
  {j.symbols.length>0&&<>
 <section id="event" className="study-section">
   <h2>{t('Research question and context','研究問題與背景')}</h2>
   <div className="study-controls">
    <label>{t('Event or framework','事件或研究框架')}<select value={j.caseId} onChange={e=>selectCase(e.target.value)}>
     {researchCases.map(x=><option key={x.id} value={x.id}>{x.title[readingLocale]??x.title[locale]}</option>)}
    </select></label>
    <a href={`/${locale}/macro/`}>{t('All macro indicators & calendar','全部總經指標與日曆')} →</a>
   </div>
   <article className="study-card"><h3>{c.title[readingLocale]??c.title[locale]}</h3><p>{c.fact[readingLocale]??c.fact[locale]}</p>
    <SourceMeta locale={locale} source={c.source} url={c.url} period={c.period} updated={c.reviewed??REVIEWED}/>
   </article>
   <a className="study-return-to-compare" href="#compare">{t('Review the selected comparison','查看已選比較標的')} ↑</a>
  </section>
 <section id="mechanism" className="study-section"><p className="eyebrow">02 / TRANSMISSION</p><h2>{t('How could this affect companies?','可能如何影響產業與公司？')}</h2><p className="study-note">{c.mechanism[readingLocale]??c.mechanism[locale]}</p><p>{c.question[readingLocale]??c.question[locale]}</p><div className="study-grid">{c.symbols.filter(s=>instruments.find(x=>x.symbol===s)?.type==='stock').map(s=>{const x=instruments.find(x=>x.symbol===s)!;return <article className="study-card" key={s}><h3><a href={instrumentHref(locale,s)}>{s} · {x.name}</a></h3><p>{AI_SECTORS[x.sector]?.[locale]}</p><p>{x.summary[locale]}</p><a href={`/${locale}/news/?symbol=${s}`}>{t('Check company filings','查核公司申報')} →</a></article>})}</div><p className="study-meta">{t('Editorial relationships are research starting points, not confirmed causal effects or current ETF holdings.','編輯建立的關聯是研究起點，並非已確認的因果效果或當期 ETF 持股。')}</p></section>
 <section id="evidence" className="study-section"><p className="eyebrow">03 / EVIDENCE</p><h2>{t('Check the event before interpreting attention','先查事件，再解讀關注度')}</h2><p><a href={c.url} target="_blank" rel="noreferrer">{c.source} · {t('Read the original source','閱讀原始來源')} ↗</a></p><details className="reading-disclosure study-sources">
  <summary>{t('Official announcements and filings available','目前提供官方公告與申報')}</summary>
  <div className="study-grid">
   <article className="study-card"><h3>{t('Official news & filings','官方新聞與申報')}</h3>
    <p>{t('Dated issuer releases and deduplicated SEC filings. Check each publication date and the selected news range separately from the financial period.','收錄發行機構具日期的公告與去重後的 SEC 申報。涵蓋期間以新聞頁所選日期與各筆發布日為準，與財報期間分開。')}</p></article>
   <article className="study-card"><h3>{t('Social activity & sentiment','社群互動與情緒')}</h3>
    <p>{t('No connected social source or observation period. Activity and sentiment are unknown. Filings, articles and clicks are not used as substitutes.','尚未接入社群來源，無可核對的觀測期間。聲量與情緒未知，不從申報、文章數或站內點擊推估。')}</p></article>
  </div>
 </details><p><a href={`/${locale}/news/`}>{t('Open news & source distribution','開啟新聞與來源分布')} →</a></p></section>
 <section id="save" className="study-section"><p className="eyebrow">05 / YOUR JUDGMENT</p><h2>{t('Record and save your research','記錄並保存研究')}</h2>{full&&recordsFailed&&<p role="alert">{t('Account records could not be loaded. Account saving is disabled.','帳號紀錄載入失敗，暫停帳號儲存。')}
  <button className="btn" type="button" onClick={()=>readRecords(n=>n+1)}>{t('Retry account records','重試帳號紀錄')}</button></p>}
 <label htmlFor="research-notes">{t('Your thesis, contrary evidence and next check','你的假設、反向證據與下一次核對事項')}</label><textarea id="research-notes" className="study-notes" maxLength={2500} value={j.notes} onChange={e=>update({notes:e.target.value})} placeholder={t('What did I learn? What is missing? What would change my judgment?','我得到哪些證據？還缺什麼？什麼情況會改變我的判斷？')}/><p className="study-meta">{j.notes.length} / 2500 · {t('Work in progress is kept in this tab, including across language changes. Save or export to keep a copy beyond the tab.','目前工作暫存於此分頁，切換語言也會保留；按儲存或匯出可在關閉分頁後保留副本。')}</p><div className="study-controls"><button className="btn" onClick={localSave}>{t('Save browser draft','保存瀏覽器草稿')}</button><button className="btn" onClick={localLoad}>{t('Restore browser draft','還原瀏覽器草稿')}</button><button className="btn" onClick={()=>{try{localStorage.removeItem(localKey);setNotice(t('Browser draft removed.','瀏覽器草稿已移除。'))}catch{setNotice(t('Could not clear browser storage.','無法清除瀏覽器儲存。'))}}}>{t('Delete browser draft','刪除瀏覽器草稿')}</button><small>{t('The JSON export contains the selected instruments, comparison data and notes.','匯出檔包含比較標的、可用數據與研究筆記。')}</small><button className="btn" onClick={exportResearch}>{t('Export research JSON','匯出研究 JSON')}</button></div>{full?<><div className="study-controls"><label>{t('Research name','研究名稱')}<input value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label><button className="btn primary" disabled={!state||busy||!name.trim()||state.saved.length>=PLANS[member.access.plan].saved} onClick={accountSave}>{t('Save to my account','保存到我的帳號')}</button><span>{state?.saved.length??'—'} / {PLANS[member.access.plan].saved}</span></div>{state?.saved.filter((s:any)=>s.journey).map((s:any)=><div className="study-saved" key={s.id}><strong>{s.name}</strong><button className="btn" onClick={()=>restoreAccountJourney(s)}>{t('Restore','還原')}</button></div>)}</>:<p>{t('Account sync requires effective Research / Pro access.','帳號同步需有效 Research／Pro 資格。')} <a href={signinHref}>{t('Sign in','登入')}</a></p>}</section>
 </>}
 </div>;
}
export function FundProfile({locale,symbol}:{locale:string;symbol:string}){
 const t=words(locale);
 const fund=ETFS.find(item=>item.symbol===symbol);
 if(!fund) return null;
 return <section className="fund-profile-summary" aria-labelledby="asset-fund-heading">
  <h2 id="asset-fund-heading">{t('Fund exposure & risks','基金曝險與風險')}</h2>
  <div className="fund-profile-evidence">
   <p><strong>{t('Exposure','曝險範圍')}</strong> {fund.scope[locale]}</p>
   <p><strong>{t('Key risk','主要風險')}</strong> {fund.risk[locale]}</p>
  </div>
  <details className="fund-profile-scope">
   <summary>{t('Fee details & data coverage','費用口徑與資料範圍')}</summary>
   <p>{fund.feeNote[locale]}</p>
   <p>{t('Holdings weights, overlap, market prices and total returns are unavailable.','持股權重、重疊度、行情和總報酬尚未接入。')} <a href="#asset-dividends">{t('Check available distribution records','查看已收錄的配息紀錄')} →</a></p>
  </details>
 </section>;
}
