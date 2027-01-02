'use client';
import {usableHomeJournal} from './member-home.mjs';
import {HomePaths,PublicAlternatives} from './home-paths';
import {screenTitle} from './value-screen.mjs';

import {useEffect, useRef, useState, type FormEvent} from 'react';
import {nextPortfolioDayDelay, portfolioDate, portfolioFields, portfolioKey, portfolioMarkets, portfolioLimit, portfolioRequiredFields, portfolioQuoteStart, parsePositionCsv, parsePositionPaste, positionInstrument, positionResearchLinks, positionStudyHref, reviewPortfolio, reviewPosition, validatePosition} from './portfolio.mjs';
import type {officialPortfolioNews,portfolioEvidence} from './portfolio-evidence.mjs';
import type {PortfolioAIAvailability} from './portfolio-openai-connection';
import {PortfolioPhotoImport} from './portfolio-photo-import';
import {actionCopy, actionHref, boardPriority, conflictingSignalCopy, holdingCloseLabels, holdingDataCoverage, holdingDataHref, holdingMarketData, holdingValuationLabels, listingAction, listingKey, positionMarketCloses, referencePriceState, resolveHoldingSignals, savedDailyListings} from './portfolio-action-view.mjs';
import {PortfolioOutlook, type OutlookScope} from './portfolio-outlook';
import {HoldingSignalEvidence, PortfolioSavedTime, PortfolioValuationPending, PortfolioValuationReceipt, PortfolioValuationSummary, valuationAction, type DailyValuation, type DailyValuations} from './portfolio-valuation';
import {MemberNewsFeed} from './member-news-feed';
import {MemberResearchEdition} from './member-research-edition';
import {memberEditionHref} from './member-edition-links.mjs';
import {memberDashboardCopy} from './member-dashboard-i18n.mjs';
import {bilingualWorkspaceLocale,workspaceHref} from './workspace-locale.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';
import {valuationRunForDay} from './portfolio-valuation-view.mjs';
import {findInstrument} from './instrument-catalog.mjs';
import {BILLING_ENABLED} from './membership.mjs';
import './portfolio-workspace.css';
import './portfolio-dashboard.css';

type Position = ReturnType<typeof validatePosition> & {revision?: string;quantity?:string|number;unit_cost?:string|number|null};
type Field = typeof portfolioFields[number];
type Draft = Record<Field, string>;
export type PositionData = {positions: Position[]; today: string; evidence: ReturnType<typeof portfolioEvidence>; officialNews?: ReturnType<typeof officialPortfolioNews>; ai: PortfolioAIAvailability};
const states: Record<string, [string, string]> = {
 'sell-threshold': ['Reduce threshold reached', '已達減碼門檻'],
 'buy-threshold': ['Add threshold reached', '已達加碼門檻'],
 'within-range': ['Within your range', '維持觀察'],
 'missing-price': ['Reference price needed', '待補參考價'],
 'stale-price': ['Update reference price', '待更新參考價'],
 'no-rule': ['No threshold set', '尚未設定門檻']
};
const referenceStates: Record<ReturnType<typeof referencePriceState>,[string,string]> = {
 current: ['Target session', '本期交易日'], older: ['Older price', '舊參考價'], saved: ['Saved price', '已存參考價'],
 loading: ['Checking saved prices', '正在讀取參考價'], unavailable: ['Price history unavailable', '參考價資料暫不可用'],
 missing: ['No saved reference price', '沒有已存參考價']
};
const fields: Record<string, [string, string]> = {
 account: ['Broker alias', '券商別名'], market: ['Market', '市場'], symbol: ['Ticker', '股票代號'],
 quantity: ['Shares', '股數'], unit_cost: ['Average cost per share', '每股平均成本'],
 reference_price: ['Reference price', '參考價'], price_date: ['Price date', '價格日期'],
 buy_at_or_below: ['Add at or below', '低於或等於此價時檢視加碼'], sell_at_or_above: ['Reduce at or above', '高於或等於此價時檢視減碼']
};
const words = (locale: string) => (en: string, zh: string) => memberPortfolioText(locale,en,zh);
const pair = (locale: string, labels: [string, string]) => words(locale)(...labels);
const numberFormat = (locale: string, currency: string) => new Intl.NumberFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-US', {style: 'currency', currency, currencyDisplay: 'code', maximumFractionDigits: 6});
const formatMoney = (locale: string, currency: string, amount: number) => numberFormat(locale, currency).format(amount);

export function LockedPortfolioResearch({locale, daily = false,screen=''}: {locale: string; daily?: boolean;screen?:string}) {
 const t = words(locale);
 return <section className="portfolio-research-locked" aria-labelledby="portfolio-research-locked-title">
  <h3 id="portfolio-research-locked-title">{screen?screenTitle(locale,screen):daily ? t('Daily action and ChatGPT research', '每日行動與 ChatGPT 研究') : t('ChatGPT holding research', 'ChatGPT 持倉研究')}</h3>
  <p>{t('Available with an active Research or Pro membership.', '開放給有效的 Research／Pro 會員。')}
   {!BILLING_ENABLED && ' ' + t('New paid subscriptions are not open yet.', '目前尚未開放新訂閱。')}
  </p>
  <PublicAlternatives locale={locale}/>
  <a className="text-link" href={workspaceHref(locale,'account')}>{t('View membership access', '查看會員權益')} →</a>
 </section>;
}

function samplePortfolio(): PositionData {
 const today = portfolioDate();
 const positions = [
  validatePosition({account: 'Demo', market: 'US', symbol: 'NVDA', quantity: '4', unit_cost: '110', reference_price: '104', price_date: today, buy_at_or_below: '105'}, today),
  validatePosition({account: 'Demo', market: 'TW', symbol: '0050', quantity: '200'}, today)
 ];
 return {positions, today, evidence: [], ai: {status: 'demo', model: null}};
}

export function usePortfolio(enabled: boolean, demo = false, retainOnRefresh = false) {
 const [data, setData] = useState<PositionData | null>(demo ? samplePortfolio : null);
 const [error, setError] = useState(false);
 const [attempt, setAttempt] = useState(0);
 const [loading, setLoading] = useState(enabled);
 const activeRequest = useRef<AbortController | null>(null);
 const requestDay = useRef('');
 useEffect(() => {
  if (!enabled) return;
  const controller = new AbortController();
  activeRequest.current = controller;
  requestDay.current = portfolioDate();
  fetch('/api/portfolio', {cache: 'no-store', signal: controller.signal})
   .then(async response => {
    if (!controller.signal.aborted && (response.status===401||response.status===403)) setData(null);
    if (!response.ok) throw Error();
    return response.json();
   })
   .then(next => { if (!controller.signal.aborted) { setData(next); setError(false); } })
   .catch(() => { if (!controller.signal.aborted) setError(true); })
   .finally(() => { if (!controller.signal.aborted) setLoading(false); });
  return () => {
   controller.abort();
   if (activeRequest.current===controller) activeRequest.current=null;
  };
 }, [enabled, attempt]);
 useEffect(() => {
  if (!enabled) return;
  let timer: number | undefined;
  function watchDay() {
   window.clearTimeout(timer);
   const now = new Date();
   const day = portfolioDate(now);
   if (requestDay.current!==day) {
    requestDay.current=day;
    activeRequest.current?.abort();
    setError(false);
    setLoading(true);
    setAttempt(value=>value+1);
   }
   timer=window.setTimeout(watchDay,nextPortfolioDayDelay(now,day));
  }
  function resume() {
   if (document.visibilityState==='visible') watchDay();
  }
  watchDay();
  window.addEventListener('focus',resume);
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',resume);
  return ()=>{
   window.clearTimeout(timer);
   window.removeEventListener('focus',resume);
   window.removeEventListener('pageshow',resume);
   document.removeEventListener('visibilitychange',resume);
  };
 }, [enabled]);
 function reload() {
  if (!enabled||demo) return;
  activeRequest.current?.abort();
  setError(false);
  setLoading(true);
  if (!retainOnRefresh) setData(null);
  setAttempt(value=>value+1);
 }
 return {data, setData, error, loading, reload};
}

export function PortfolioFeedback({locale, error, reload}: {locale: string; error: boolean; reload: () => void}) {
 const t = words(locale);
 return error ? <div className="portfolio-empty" role="alert">{t('Could not load your account holdings.', '無法載入帳號持倉。')} <button className="btn" onClick={reload}>{t('Try again', '重試')}</button></div> : <p className="portfolio-empty" role="status">{t('Loading your holdings…', '正在載入你的持倉…')}</p>;
}

type OverviewPrice = {close:number;session_date:string;observation_count:number;previous_close:number;range_low:number;range_high:number};
type OverviewResearch = {symbol:string;action:string;reason:string;main_reason?:string;condition?:string;evidence_next?:string;price?:OverviewPrice|null};
type OverviewSnapshot = {session_date:string|null;published_at?:string|null;research?:OverviewResearch[]|null};
type OverviewJournal = {
 day:string|null;
 expected_session?:string|null;
 valuations?:DailyValuations|null;
 valuationStatus?:'available'|'unavailable';
 watch?:string[];
 days?:{day:string;captured_at?:string}[];
 focus?:OverviewSnapshot|null;
 brief?:OverviewSnapshot|null;
 previous_focus?: (OverviewSnapshot & {day:string})|null;
 daily_evidence?: {day:string;expected_session?:string|null;listings:{market:string;symbol:string;close:{value:number;currency:string;session_date:string;source:string}|null;filings:{date:string;title:string}[]}[]};
 research_references?:{symbol:string;price:OverviewPrice}[];
 ai_chatgpt_prices?:{symbol:string;price:OverviewPrice}[];
};

type PositionReview = ReturnType<typeof reviewPortfolio>[number];
type DashboardReference = {price:number;date:string;source:string;verified?:boolean};
type PriceAlert = {kind:'buy-threshold'|'sell-threshold';usingReference:boolean};

function dashboardSession(journal:OverviewJournal|null, market:string) {
 if (market==='TW') return journal?.valuations?.marketSessions?.TW;
 return journal?.expected_session??journal?.daily_evidence?.expected_session;
}

function dashboardMarketData(journal:OverviewJournal|null, today:string, positions:Position[]) {
 const references=new Map<string,DashboardReference>();
 const save=(key:string,price:number,date:string,source:string,verified=false)=>{
  const previous=references.get(key);
  const session=dashboardSession(journal,key.split(':')[0]);
  if (Number.isFinite(price)&&price>0&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=(session??today)&&(!previous||date>=previous.date)) {
   references.set(key,{price,date,source,verified});
  }
 };
 for (const review of [...(journal?.previous_focus?.research??[]),...(journal?.brief?.research??[]),...(journal?.focus?.research??[]),...(journal?.research_references??[])]) {
  if (review.price) save(`US:${review.symbol}`,review.price.close,review.price.session_date,'daily-research');
 }
 for (const review of journal?.ai_chatgpt_prices??[]) {
  if (review.price) save(`US:${review.symbol}`,review.price.close,review.price.session_date,'chatgpt-research');
 }
 const captured=savedDailyListings(journal?.daily_evidence,today);
 const valuations=new Map(journal?.valuations?.listings.map(row=>[listingKey(row),row]));
 const positionCloses=positionMarketCloses(positions);
 const marketData=new Map([...new Set([...captured.keys(),...valuations.keys(),...positionCloses.keys()])].map(key=>{
  const listing=captured.get(key), valuation=valuations.get(key);
  const [market,symbol]=key.split(':');
  const session=dashboardSession(journal,market);
  const entry=holdingMarketData({market,symbol,captured:listing,positionClose:positionCloses.get(key),valuation,day:today,session});
  if (entry.quote) save(key,entry.quote.value,entry.quote.session_date,entry.quote.source,true);
  return [key,entry] as const;
 }));
 return {references,marketData};
}

function reviewedReference(row:PositionReview, reference:DashboardReference|undefined):DashboardReference|undefined {
 if (reference&&(!row.date||reference.date>row.date||reference.date===row.date&&(reference.verified||!row.priceSource))) return reference;
 if (row.date&&typeof row.price==='number'&&Number.isFinite(row.price)&&row.price>0) return {price:row.price,date:row.date,source:row.priceSource??'manual'};
 return undefined;
}

function HoldingReference({locale,currency,reference,state}:{locale:string;currency:string;reference?:DashboardReference;state:ReturnType<typeof referencePriceState>}) {
 const t=words(locale);
 if (!reference) return <span className={`portfolio-reference-state ${state}`}>{pair(locale,referenceStates[state])}</span>;
 const from=reference.source==='daily-research'?t('Saved research','已存研究')
  :reference.source==='chatgpt-research'?t('ChatGPT research','ChatGPT 查核')
  :reference.source==='valuation-research'?t('Valuation evidence','估值行情來源')
  :reference.source==='manual'?t('Manually entered','手動輸入'):reference.source;
 const priceState=state==='current'? holdingCloseLabels[reference.verified?'current':'reference']:referenceStates[state];
 return <>
  <strong>{formatMoney(locale,currency,reference.price)}</strong>
  <small><time dateTime={reference.date}>{reference.date}</time> · {from}</small>
  {state!=='saved'&&<small className={`portfolio-reference-state ${state}`}>{t(...priceState)}</small>}
 </>;
}

function usePortfolioOverviewJournal(enabled:boolean,today?:string) {
 const [savedJournal,setSavedJournal]=useState<{forDay?:string;value:OverviewJournal}|null>(null);
 const journal=savedJournal&&savedJournal.forDay===today?savedJournal.value:null;
 const [journalError,setJournalError]=useState(false);
 const [journalLoading,setJournalLoading]=useState(false);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if (!enabled) return;
  const controller=new AbortController();
  setJournalLoading(true);
  fetch('/api/portfolio-journal',{cache:'no-store',signal:controller.signal})
   .then(async response=>{
    if(!response.ok)throw Error();
    const value=await response.json();
    if(!usableHomeJournal(value))throw Error();
    return value;
   })
   .then(value=>{if(!controller.signal.aborted){setSavedJournal({forDay:today,value});setJournalError(false);}})
   .catch(()=>{if(!controller.signal.aborted){setSavedJournal(null);setJournalError(true);}})
   .finally(()=>{if(!controller.signal.aborted)setJournalLoading(false);});
  return ()=>controller.abort();
 },[enabled,today,attempt]);
 const journalStatus=!enabled?'disabled':journalLoading||!journal&&!journalError?'loading':journalError?'unavailable':'ready';
 return {journal:enabled?journal:null,journalStatus,retryJournal:()=>{setJournalLoading(true);setAttempt(value=>value+1);}};
}

export function PortfolioDashboard({locale,plan, demo = false}: {locale: string; plan?: string; demo?: boolean}) {
 const t=words(locale), {data,error,loading,reload}=usePortfolio(!demo,demo,true);
 const labels=memberDashboardCopy(locale);
 const contentLanguage=bilingualWorkspaceLocale(locale);
 const research=Boolean(data&&['available','not-configured'].includes(data.ai.status));
 const membershipUnavailable=data?.ai.status==='membership-unavailable';
 const {journal,journalStatus,retryJournal}=usePortfolioOverviewJournal(research,data?.today);
 const journalError=journalStatus==='unavailable';
 const actionUrl=workspaceHref(locale,'daily-action');
 const trackerUrl=(view:string)=>view==='timeline'?workspaceHref(locale,'portfolio-history')
  :workspaceHref(locale,'daily-action',new URLSearchParams({portfolioView:view}));
 if (!data) return <section className="panel panel-body portfolio-dashboard">
  {!demo&&<h1>{labels.title}</h1>}
  {!demo&&plan&&<HomePaths locale={locale} plan={plan} positions={null}/>}
  <PortfolioFeedback locale={locale} error={error} reload={reload}/>
 </section>;
 const today=data.today;
 const session=dashboardSession(journal,'US');
 const taiwanSession=dashboardSession(journal,'TW');
 const valuationRun=valuationRunForDay(journal?.valuations,today);
 const snapshotAt=journal?.days?.find(row=>row.day===today)?.captured_at;

 const saved=journal?.focus?.research?.length ? journal.focus : journal?.brief;
 const latest=saved?.research?.length&&journal?.day&&journal.day>=(journal.previous_focus?.day??'')
  ? {...saved,day:journal.day}:journal?.previous_focus;
 const {references,marketData}=dashboardMarketData(journal,today,data.positions);
 const reports=new Map((latest&&latest.day<=today?latest.research??[]:[]).map(report=>[report.symbol,report]));
 const rows=reviewPortfolio(data.positions,today).map(row=>{
  const reference=reviewedReference(row,references.get(listingKey(row.position)));
  return {row,reference,referenceState:referencePriceState(reference,{
   market:row.position.market,today,expectedSession:dashboardSession(journal,row.position.market),journalStatus,valuationStatus:journal?.valuationStatus
  })};
 });
 // Older references remain available for valuation. Threshold checks use current references.
 const items=new Map<string,ReturnType<typeof resolveHoldingSignals>&{
  position:Position;report?:OverviewResearch;valuation?:DailyValuation;alert?:PriceAlert;
  researchAction:keyof typeof actionCopy;modelAction:keyof typeof actionCopy|null;
 }>();
 for (const {row,reference} of rows) {
  const position=row.position, key=listingKey(position);
  const report=position.market==='US'?reports.get(position.symbol):undefined;
  const marketSession=dashboardSession(journal,position.market);
  const dateIsCurrent=reference&&(marketSession?reference.date===marketSession:reference.date>=portfolioQuoteStart(data.today));
  const reviewed=dateIsCurrent?reviewPosition({...position,market_reference:reference},reference.date):undefined;
  const alert:PriceAlert|undefined=reviewed?.state==='buy-threshold'||reviewed?.state==='sell-threshold'
   ?{kind:reviewed.state,usingReference:!reference?.verified}:undefined;
  const valuation=marketData.get(key)?.valuation;
  const signal=valuationAction(valuation,today,marketSession);
  const researchAction=listingAction({research:report});
  const modelAction:keyof typeof actionCopy|null=signal?(signal==='trim'?'reduce':signal==='wait'?'hold':'add'):null;
  const analysis=resolveHoldingSignals({researchAction,priorResearch:Boolean(report&&latest&&latest.day<today),valuationReview:modelAction});
  const previous=items.get(key);
  const listingAlert=alert?.kind==='sell-threshold'?alert:previous?.alert??alert;
  const assessment=!previous||boardPriority(analysis.action)<boardPriority(previous.action)
   ?{position,...analysis,report,valuation,researchAction,modelAction}:previous;
  items.set(key,{...assessment,alert:listingAlert});
 }
 const priorityRank=({action,basis,alert}:ReturnType<typeof resolveHoldingSignals>&{alert?:PriceAlert})=>
  basis==='conflict'?-1:Math.min(boardPriority(action),alert?boardPriority(alert.kind==='sell-threshold'?'reduce':'add'):Infinity);
 const priority=[...items.values()].filter(item=>item.alert||['exit','reduce','add','evidence'].includes(item.action))
  .sort((a,b)=>priorityRank(a)-priorityRank(b)||a.position.symbol.localeCompare(b.position.symbol));
 const usItems=[...items].filter(([,item])=>item.position.market==='US');
 const holdingCoverage=usItems.map(([key])=>holdingDataCoverage({...marketData.get(key),valuationRun,day:today,session}));
 const coveredQuotes=holdingCoverage.filter(item=>item.close==='current').length;
 const coveredValuations=holdingCoverage.filter(item=>item.levels==='current').length;
 const holdingsLink=workspaceHref(locale,'portfolio');
 const heldLink=research?trackerUrl('held'):holdingsLink;
 const groups=Object.entries(portfolioMarkets).map(([market,currency])=>({market,currency,rows:rows.filter(({row})=>row.position.market===market)})).filter(group=>group.rows.length);
 const watchListings=(journal?.watch??[]).flatMap(symbol=>{
  const instrument=findInstrument(symbol);
  return instrument?.market === 'US-listed' || instrument?.market === 'TW-listed'
   ? [{market:instrument.market.slice(0,2),symbol}] : [];
 });
 const savedDays=journal?.days?.length;
 const dateRange=latest?.session_date;
 const statCards=[
  {label:t('Holdings','持倉標的'),value:items.size,href:heldLink},
  ...(research?[
   {label:t('Holdings to review','持倉待檢視'),value:journal?priority.length:'–',href:actionUrl},
   {label:t('Personal watchlist','個人觀察'),value:journal?.watch?.length??'–',href:trackerUrl('watch')},
   {label:t('Saved snapshots','已存快照'),value:savedDays??'–',href:trackerUrl('timeline')},
  ]:[])
 ];
 const dashboardSections=[
  {target:'portfolio-valuation-title',label:t('Valuation','持倉估值')},
  ...(!demo?[{target:'dashboard-member-news',label:t('My news','我的標的新聞')}]:[]),
 ];
 function goToSection(id:string) {
  const target=document.getElementById(id);
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'start'});
 }
 function renderPriorities(scope: OutlookScope) {
  const visible=priority.filter(({position})=>scope==='mine'||scope==='all'||scope===position.market);
  return <section className="panel panel-body outlook-card portfolio-dashboard-priority" aria-labelledby="portfolio-priorities-title">
   <div className="outlook-panel-heading"><h3 id="portfolio-priorities-title">{t('Holdings to review first','持倉優先檢視')}{journal&&visible.length>0&&` · ${visible.length}`}</h3>
    {research&&<a className="outlook-link" href={actionUrl}>{t('Open daily actions','開啟每日行動')} →</a>}
   </div>
   {demo?<p className="outlook-empty">{t('Sign in to see the research and history for your holdings.','登入後可查看自己的持倉研究及紀錄。')}</p>
   :membershipUnavailable?<p className="outlook-empty">{t('Could not verify membership access.','暫時無法確認會員權益。')}</p>
   :!research?<p className="outlook-empty">{t('Daily holding research is available with Research or Pro access.','每日持倉研究開放給 Research 和 Pro 會員。')}</p>
   :!journal?<p className="outlook-empty" role="status">{journalError?t('Review status is unavailable.','持倉檢視狀態暫不可用。'):t('Loading saved research…','正在讀取已存研究…')}</p>
   :visible.length?<ul className="outlook-priority-list">{visible.slice(0,3).map(({position,action,basis,report,valuation,alert,researchAction,modelAction})=><li key={listingKey(position)}>
    <div className="outlook-priority-meta">
     <a className="outlook-link" href={actionHref(locale,position)}><strong>{position.symbol}</strong></a>
     <span className={`portfolio-action-pill ${action}`}>{basis==='conflict'?t(...conflictingSignalCopy)
      :basis==='previous'?t('Review prior research','上期待複核'):t(actionCopy[action][0],actionCopy[action][1])}</span>
     {basis==='valuation'&&valuation&&<span className="outlook-tag outlook-tag-current">
      {t('Current valuation','當期估值')} · <time dateTime={valuation.asOf}>{valuation.asOf}</time></span>}
     {basis!=='conflict'&&report&&latest&&<span className={`outlook-tag outlook-tag-${latest.day===today?'current':'prior'}`}>
      {latest.day===today?t('Current research','本期研究'):t('Prior review','上期待複核')} · <time dateTime={latest.day}>{latest.day}</time>
     </span>}
    </div>
    {basis==='conflict'&&<HoldingSignalEvidence locale={locale} day={today} researchDay={latest?.day}
     researchAction={researchAction} valuation={valuation} modelAction={modelAction}/>}
    {alert&&<p>{alert.kind==='sell-threshold'
     ?t('Personal reduce alert reached','已達個人減碼提醒價')
     :t('Personal add alert reached','已達個人加碼提醒價')}
     {alert.usingReference&&` · ${t('based on a reference price','依參考價')}`}</p>}
    {(valuation||report)&&<details className="outlook-position-review">
     <summary>{t('Valuation and review notes','估值與研究依據')} <span className="sr-only">{position.symbol}</span></summary>
     <PortfolioValuationSummary locale={locale} valuation={valuation} day={today} expectedSession={dashboardSession(journal,position.market)} held
      buyPaused={['exit','reduce','evidence'].includes(action)} signalConflict={basis==='conflict'}
      fallback={{price:report?.price,researchDay:report?latest?.day:undefined}}/>
     {report?.reason&&<p lang={contentLanguage}>{report.main_reason||report.reason}</p>}
     {report?.condition&&<p><strong>{t('Check next','下一步核對')}</strong> <span lang={contentLanguage}>{report.evidence_next??report.condition}</span></p>}
    </details>}
   </li>)}</ul>:<p className="outlook-empty">{t('No holdings in this view are flagged in the available research.','目前已有的研究中，這個範圍沒有標記待檢視的持倉。')}</p>}
   {research&&<nav className="portfolio-dashboard-quicklinks" aria-label={t('Research shortcuts','研究捷徑')}>
    <a className="outlook-link" href={trackerUrl('sell')}>{t('Review sales','減碼／賣出')}</a>
    <a className="outlook-link" href={trackerUrl('market')}>{t('Market research','市場研究')}</a>
    <a className="outlook-link" href={trackerUrl('timeline')}>{t('Research timeline','研究時間線')}</a>
   </nav>}
  </section>;
 }
 return <section className="portfolio-dashboard portfolio-dashboard-summary" aria-labelledby="daily-portfolio">
  <header className="portfolio-dashboard-top">
   {demo?<h2 id="daily-portfolio">{t('Portfolio overview','投資組合概況')}</h2>:<h1 id="daily-portfolio">{labels.title}</h1>}
   <p>{labels.date} <time dateTime={today}>{today}</time></p>
   {error&&<p role="alert">{t('Holdings refresh failed. Showing the last loaded holdings.','持倉更新失敗，目前顯示上次載入的持倉。')}{' '}
    <button className="text-link" type="button" disabled={loading} onClick={reload}>{t('Retry','重試')}</button>
   </p>}
   {!demo&&plan&&<HomePaths locale={locale} plan={plan} positions={error?null:data.positions}
     reviewCount={journal&&valuationRun?priority.length:null}>
     {research&&!error&&priority.length>0&&<ul>{priority.slice(0,3).map(({position,action,basis,alert,valuation})=>
      <li key={listingKey(position)}><a href={actionHref(locale,position)}>
       {position.market} · {position.symbol}　{basis==='conflict'?t(...conflictingSignalCopy):alert?
        (alert.kind==='sell-threshold'?t('Reduce alert','減碼提醒'):t('Add alert','加碼提醒')):t(actionCopy[action][0],actionCopy[action][1])}
       {basis==='valuation'&&valuation?' · '+valuation.asOf:basis==='previous'&&latest?' · '+latest.day:''}
      </a></li>)}</ul>}
    </HomePaths>}
   <nav className="portfolio-dashboard-primary" aria-label={labels.shortcuts}>
    {research&&<>
     <a href={memberEditionHref(locale,'pending')}>{labels.pending} <span aria-hidden="true">→</span></a>
     <a href={memberEditionHref(locale,'reports')}>{labels.reports} <span aria-hidden="true">→</span></a>
    </>}
    {(research||demo)&&<button type="button" onClick={()=>goToSection('outlook-calendar-heading')}>{labels.calendar} <span aria-hidden="true">↓</span></button>}
    <button type="button" onClick={()=>goToSection('portfolio-dashboard-status')}>{labels.data} <span aria-hidden="true">↓</span></button>
   </nav>
   {membershipUnavailable&&<p role="alert">{t('Could not verify membership access.','暫時無法確認會員權益。')} <button className="text-link" type="button" onClick={reload}>{t('Retry','重試')}</button></p>}
  </header>
  {research&&!demo&&<MemberResearchEdition locale={locale} today={today} mode="summary"/>}
  {(research||demo)&&<PortfolioOutlook locale={locale} today={today} enabled={research} demo={demo} membershipUnavailable={membershipUnavailable}
   holdings={data.positions} watchlist={watchListings} renderPriorities={renderPriorities}/>}
  <section className="panel panel-body portfolio-dashboard-data" aria-labelledby="portfolio-dashboard-status">
   <div className="portfolio-dashboard-panel-title">
    <h2 id="portfolio-dashboard-status" tabIndex={-1}>{labels.data}</h2>
    <a className="btn" href={holdingsLink}>{t('Manage holdings','持倉管理')}</a>
   </div>
   <div>
    <p className="portfolio-dashboard-meta">{demo?t('Sample holdings','示範持倉'):latest?.day?<>{t('Saved research','已存研究')} <time dateTime={latest.day}>{latest.day}</time>{dateRange&&<> · {t('U.S. session in research','研究採用的美股交易日')} <time dateTime={dateRange}>{dateRange}</time></>}</>:<>{t('Holdings as of','持倉日期')} <time dateTime={today}>{today}</time></>}</p>
    {snapshotAt&&Number.isFinite(Date.parse(snapshotAt))&&<p className="portfolio-dashboard-meta">
     {t('Holdings snapshot saved','本期持倉快照入庫')} <PortfolioSavedTime locale={locale} time={snapshotAt}/>
    </p>}
    {(session||taiwanSession)&&<p className="portfolio-dashboard-meta">
     {session&&<>{t('Target U.S. trading session','本期目標美股交易日')} <time dateTime={session}>{session}</time></>}
     {session&&taiwanSession&&' · '}
     {taiwanSession&&<>{t('Target Taiwan session','本期目標台股交易日')} <time dateTime={taiwanSession}>{taiwanSession}</time></>}
    </p>}
    {journal&&(valuationRun?<PortfolioValuationReceipt locale={locale} valuations={journal.valuations} day={today}/>
     :<p className="portfolio-dashboard-meta">{journalStatus==='loading'?t('Checking the saved valuation receipt…','正在讀取估值入庫回執…')
      :<><PortfolioValuationPending locale={locale} day={today} expectedSession={session} availability={journal.valuationStatus}/>
       {' · '}<button className="text-link" type="button" onClick={retryJournal}>{t('Recheck valuations','重新核對估值')}</button></>}
     </p>)}
    {journalStatus==='ready'&&session&&usItems.length>0&&<nav className="portfolio-dashboard-coverage-links" aria-label={t('U.S. holding data coverage','美股持倉資料覆蓋')}>
     <a href={holdingDataHref(locale,'close')}>
      <span>{t(...holdingCloseLabels.current)}</span><strong>{coveredQuotes} / {usItems.length}</strong>
      <small>{t('View missing closing prices','查看待補收盤價')} <span aria-hidden="true">→</span></small>
     </a>
     <a href={holdingDataHref(locale,'valuation')}>
      <span>{t(...holdingValuationLabels.current)}</span><strong>{coveredValuations} / {usItems.length}</strong>
      <small>{t('View pending valuations','查看待補估值')} <span aria-hidden="true">→</span></small>
     </a>
    </nav>}
    {journalError&&<p className="portfolio-message error" role="alert">{t('Saved research could not be loaded.','無法讀取已存研究。')} <button className="text-link" type="button" onClick={retryJournal}>{t('Retry','重試')}</button></p>}
    <nav className="portfolio-dashboard-kpis" aria-label={t('Portfolio summary links','投資組合摘要連結')}>
     {statCards.map(item=><a key={item.label} href={item.href} className="portfolio-dashboard-kpi"><span>{item.label}</span><strong>{item.value}</strong></a>)}
    </nav>
    <nav className="portfolio-dashboard-jumps" aria-label={t('Jump to a dashboard section','總覽區段捷徑')}>
     {dashboardSections.map(({target,label})=><button key={target} className="btn" type="button" onClick={()=>goToSection(target)}>{label} <span aria-hidden="true">↓</span></button>)}
    </nav>
   </div>
  </section>
  <div className="portfolio-dashboard-grid">
   <section className="panel panel-body portfolio-dashboard-valuations outlook-valuations" aria-labelledby="portfolio-valuation-title">
    <div className="portfolio-dashboard-panel-title">
     <h3 id="portfolio-valuation-title" tabIndex={-1}>{t('Holdings by currency','持倉估值與成本')}</h3>
     <a className="text-link" href={holdingsLink}>{t('View holdings','查看持倉')} →</a>
    </div>
    {groups.length>0&&journalStatus==='loading'&&<p className="portfolio-dashboard-meta" role="status">{t('Checking saved reference prices. Values below use prices already loaded.','正在讀取已存參考價。下方先顯示目前可讀取的金額。')}</p>}
    {groups.length>0&&journalError&&<p className="portfolio-dashboard-meta">{t('Price history could not be loaded. Values below use prices already available.','參考價歷史暫時讀不到。下方金額依已取得的參考價計算。')}</p>}
    {!groups.length?<p className="portfolio-empty">{t('Add or import holdings to see a valuation.','新增或匯入持倉後即可查看估值。')} <a className="text-link" href={holdingsLink}>{t('Manage holdings','持倉管理')} →</a></p>
    :groups.map(({currency,rows:group})=>{
     const priced=group.flatMap(({row,reference,referenceState})=>reference?[{symbol:row.position.symbol,value:Number(row.position.quantity)*reference.price,date:reference.date,isManual:reference.source==='manual',referenceState}]:[]);
     const costs=group.flatMap(({row})=>row.cost==null?[]:[Number(row.cost)]);
     const dates=priced.map(row=>row.date).sort();
     const estimate=priced.reduce((sum,row)=>sum+row.value,0);
     const totalCost=costs.reduce((sum,cost)=>sum+cost,0);
     const asOf=dates[0]===dates.at(-1)?dates[0]:`${dates[0]} – ${dates.at(-1)}`;
     const current=priced.filter(item=>item.referenceState==='current').length;
     const earlier=priced.filter(item=>item.referenceState==='older').length;
     const missing=group.filter(item=>item.referenceState==='missing').length;
     const unavailable=group.filter(item=>item.referenceState==='unavailable').length;
     const manual=priced.filter(item=>item.isManual).length;
     const bySymbol=new Map<string,number>();
     for(const item of priced) bySymbol.set(item.symbol,(bySymbol.get(item.symbol)??0)+item.value);
     const ranked=[...bySymbol].sort((a,b)=>b[1]-a[1]);
     const top=ranked.slice(0,5);
     const otherValue=ranked.slice(5).reduce((sum,[,value])=>sum+value,0);
     const exposure=otherValue>0?[...top,[t('Other priced positions','其他有參考價的持倉'),otherValue] as const]:top;
     return <div key={currency} className="portfolio-dashboard-currency">
      <h4>{currency}</h4>
      <dl>
       <div><dt>{priced.length===group.length?t('Reference value','參考市值'):t('Partial reference value','部分參考市值')}</dt>
        <dd>{priced.length?formatMoney(locale,currency,estimate):'—'}</dd></div>
       <div><dt>{t('Recorded cost','已記錄成本')}</dt><dd>{costs.length?formatMoney(locale,currency,totalCost):'—'}</dd></div>
      </dl>
      {estimate>0&&<div className="portfolio-exposure">
       <h5>{t('Share of available reference value','占可計算參考市值')}</h5>
       <ul>{exposure.map(([symbol,value])=>{
        const weight=value/estimate;
        return <li key={symbol}>
         <span>{symbol}</span><meter value={weight} min={0} max={1} aria-label={symbol}/>
         <strong>{new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1}).format(weight)}</strong>
        </li>;
       })}</ul>
      </div>}
      <div className="portfolio-dashboard-coverage">
       <progress value={priced.length} max={group.length} aria-label={t(`${currency} valuation coverage`,`${currency} 估值覆蓋`)}/>
       <span>{t(`${priced.length}/${group.length} positions priced · ${costs.length}/${group.length} with cost`,`${priced.length}／${group.length} 筆有參考價 · ${costs.length}／${group.length} 筆有成本`)}</span>
      </div>
       {priced.length>0&&<p className="portfolio-dashboard-meta">{t('Reference dates','參考價日期')} {asOf}
        {current>0&&` · ${t(`${current} on target session`,`${current} 筆為本期交易日`)}`}
        {earlier>0&&` · ${t(`${earlier} older prices`,`${earlier} 筆為舊參考價`)}`}
        {manual>0&&` · ${t(`${manual} entered manually`,`${manual} 筆為手動價`)}`}
       </p>}
       {missing>0&&<p className="portfolio-dashboard-meta">{t(`${missing} positions have no saved reference price.`,`${missing} 筆持倉沒有已存參考價。`)}</p>}
       {unavailable>0&&<p className="portfolio-dashboard-meta">{t(`Reference prices could not be verified for ${unavailable} positions.`,`${unavailable} 筆持倉的參考價目前無法核對。`)}</p>}
     </div>;
    })}
   </section>
   {!demo&&<div id="dashboard-member-news" className="portfolio-dashboard-news" tabIndex={-1}><MemberNewsFeed locale={locale}/></div>}
  </div>
 </section>;
}

function newDraft(seed?: URLSearchParams): Draft {
 const draft = Object.fromEntries(portfolioFields.map(field => [field, ''])) as Draft;
 const market = seed?.get('market') ?? '';
 const symbol = seed?.get('symbol') ?? '';
 draft.market = market === 'TW' ? 'TW' : 'US';
 draft.symbol = Object.hasOwn(portfolioMarkets, market) && /^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol) ? symbol : '';
 return draft;
}

export function PortfolioWorkspace({locale, member, demo = false}: {locale: string; member: boolean; demo?: boolean}) {
 const t = words(locale);
 const {data, setData, error, reload} = usePortfolio(member, demo);
 const [initialDraft] = useState(() => newDraft(new URLSearchParams(typeof window === 'undefined' ? '' : location.search)));
 const [draft, setDraft] = useState(initialDraft);
 const seededHolding = Boolean(initialDraft.symbol);
 const [editing, setEditing] = useState<Position | null>(null);
 const [preview, setPreview] = useState<Position[]>([]);
 const [deleting, setDeleting] = useState<Position | null>(null);
 const [notice, setNotice] = useState('');
 const [problem, setProblem] = useState('');
 const [busy, setBusy] = useState(false);
 const [reading, setReading] = useState(false);
 const [broker, setBroker] = useState('');
 const [symbolFilter, setSymbolFilter] = useState('');
 const [pasteAccount, setPasteAccount] = useState<string | null>(demo ? 'Demo' : null);
 const [pasteMarket, setPasteMarket] = useState('');
 const [pasted, setPasted] = useState('');
 const editor = useRef<HTMLFormElement>(null);
 const manual = useRef<HTMLDetailsElement>(null);
 const focusedSeed = useRef(false);
 const importDisclosure = useRef<HTMLDetailsElement>(null);
 const fileVersion = useRef(0);
 const portfolioLoaded = Boolean(data && !error);
 useEffect(() => {
  if (!seededHolding || !portfolioLoaded || focusedSeed.current) return;
  const frame = requestAnimationFrame(() => {
   const account = editor.current?.querySelector<HTMLInputElement>('[name="account"]');
   if (!account || !manual.current) return;
   focusedSeed.current = true;
   manual.current.open = true;
   account.scrollIntoView({block:'center'});
   account.focus({preventScroll:true});
  });
  return () => cancelAnimationFrame(frame);
 }, [seededHolding, portfolioLoaded]);
 const positions = data?.positions ?? [];
 const portfolioDay=data?.today??portfolioDate();
 const previous = new Map(positions.map(position => [portfolioKey(position), position]));
 const {journal,journalStatus,retryJournal}=usePortfolioOverviewJournal(Boolean(data&&!demo&&['available','not-configured'].includes(data.ai.status)),data?.today);
 const {references}=dashboardMarketData(journal,portfolioDay,positions);
 const datedRows = reviewPortfolio(positions.filter(position => (!broker || position.account === broker) && position.symbol.includes(symbolFilter.trim().toUpperCase())),portfolioDay).map(row=>{
  const reference=reviewedReference(row,references.get(listingKey(row.position)));
  const referenceState=referencePriceState(reference,{
   market:row.position.market,today:portfolioDay,expectedSession:dashboardSession(journal,row.position.market),journalStatus,valuationStatus:journal?.valuationStatus
  });
  const review=reference&&(referenceState==='current'||reference.date!==row.date||reference.price!==row.price||reference.source!==row.priceSource&&reference.source!=='manual')
   ? {...row,...reviewPosition({...row.position,market_reference:reference},referenceState==='current'?reference.date:portfolioDay)}
   : row;
  return {...review,reference,referenceState,
   ...(referenceState==='older'?{stale:true,state:'stale-price'}:{})
  };
 });
 const covered = new Set(datedRows.map(row => row.position).filter(positionInstrument).map(position => position.symbol));
 const aggregates = Object.entries(portfolioMarkets).map(([market, currency]) => ({currency, rows: datedRows.filter(row => row.position.market === market)})).filter(group => group.rows.length);
 const validBrokers = [...new Set(positions.map(position => position.account))];
 const onlyMarket = new Set(positions.map(position => position.market)).size === 1 ? positions[0].market : 'US';
 const importAccount = pasteAccount ?? (validBrokers.length === 1 ? validBrokers[0] : validBrokers.length ? '' : t('My broker', '我的券商'));
 const importMarket = pasteMarket || onlyMarket;

 function resetEditor() {
  setDraft(newDraft()); setEditing(null);
 }

 function message(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (code.startsWith('row:')) { const [, line, reason] = code.split(':'); return t(`Data row ${line}: `, `第 ${line} 筆資料：`) + message(Error(reason)); }
  if (code === 'headers') return t('Enter 1–200 holdings. A CSV needs broker alias, market, ticker and shares.', '請輸入 1 至 200 筆持倉。CSV 必填券商別名、市場、代號和股數。');
  if (code === 'csv') return t('CSV format or column count is invalid.', 'CSV 格式或欄位數不正確。');
  if (code === 'duplicate') return t('This broker, market and ticker already appear in the file. Combine the shares and weighted average cost first.', '檔案中有重複的券商、市場與代號，請先合併股數與加權平均成本。');
  if (code === 'paste') return t('Enter a ticker and shares on one line. An average cost is optional.', '每行填一個代號與股數。平均成本可選填。');
  if (code === 'threshold_order') return t('The add threshold must be below the reduce threshold.', '加碼門檻必須低於減碼門檻。');
  if (code === 'price_date') return t('Enter a reference price and its date together. Use a valid date through today.', '參考價與價格日期須一併填寫，日期不得晚於今天。');
  return fields[code] ? pair(locale, fields[code]) + t(' is invalid.', '格式不正確。') : t('Could not confirm the change. The latest account data is being reloaded.', '無法確認變更結果，正在重新讀取帳號資料。');
 }

 async function mutate(operation: 'save' | 'remove', changes: Position[], expected: Map<string, Position>) {
  if (busy || !data) return false;
  if (demo) {
   const updated = new Map(previous);
   for (const position of changes) {
    if (operation === 'remove') updated.delete(portfolioKey(position));
    else updated.set(portfolioKey(position), position);
   }
   if (updated.size > portfolioLimit) { setProblem(message(Error('headers'))); return false; }
   setData({...data, positions: [...updated.values()]});
   resetEditor(); setPreview([]); setDeleting(null); setProblem(''); setPasted('');
   setNotice(t('The demo is updated for this visit.', '示範頁已更新，本次開啟期間可查看。'));
   return true;
  }
  setBusy(true); setProblem(''); setNotice('');
  try {
   const response = await fetch('/api/portfolio', {method: 'POST', cache: 'no-store', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({operation, changes: changes.map(position => ({...position, expected_revision: expected.get(portfolioKey(position))?.revision ?? null}))})});
   const result = await response.json();
   if (result.status === 'conflict' && response.status === 409) {
    window.dispatchEvent(new Event('qpl-member-news-scope-change'));
    setData(result); resetEditor(); setPreview([]); setDeleting(null);
    setProblem(t('These holdings changed elsewhere. Review the latest data before making the change again.', '持倉已在其他頁面更新。請核對最新資料後再修改。'));
    return false;
   }
   if (result.status === 'limit' && response.status === 409) { setProblem(t('Your account can hold up to 200 positions.', '每個帳號最多可儲存 200 筆持倉。')); return false; }
   if (!response.ok || result.status !== 'saved') throw Error();
   window.dispatchEvent(new Event('qpl-member-news-scope-change'));
   setData(result); resetEditor(); setPreview([]); setDeleting(null); setPasted('');
   if (broker && !result.positions.some((position: Position) => position.account === broker)) setBroker('');
   setNotice(operation === 'remove' ? t('Holding removed.', '已移除持倉。') : t(`Saved ${changes.length} position(s) to your account.`, `已儲存 ${changes.length} 筆持倉。`));
   return true;
  } catch { setProblem(t('Save unconfirmed. Check the reloaded ledger before retrying.', '尚未確認是否寫入，請先核對重新載入的帳冊，再決定是否重試。')); resetEditor(); setPreview([]); setDeleting(null); reload(); return false; }
  finally { setBusy(false); }
 }

 function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); setProblem(''); setNotice('');
  try {
   const position = validatePosition(draft, data?.today);
   if (!editing && previous.has(portfolioKey(position))) { setProblem(t('This holding already exists. Select Edit on its row.', '這筆持倉已存在，請使用該列的編輯按鈕。')); return; }
   void mutate('save', [position], previous);
  } catch (error) { setProblem(message(error)); }
 }

 async function readCsv(file?: File) {
  if (!file || busy) return;
  const version = ++fileVersion.current;
  setReading(true);
  setPreview([]); setProblem(''); setNotice('');
  try {
   if (file.size > 256 * 1024) throw Error('headers');
   const text = await file.text();
   if (version === fileVersion.current) setPreview(parsePositionCsv(text, positions, data?.today));
  } catch (error) { if (version === fileVersion.current) setProblem(message(error)); }
  finally { if (version === fileVersion.current) setReading(false); }
 }

 function previewPaste() {
  setProblem(''); setNotice(''); setPreview([]);
  try { setPreview(parsePositionPaste(pasted, importAccount, importMarket, positions, data?.today)); }
  catch (error) { setProblem(message(error)); }
 }

 async function importPhoto(lines: string) {
  setProblem(''); setNotice('');
  try {
   return await mutate('save', parsePositionPaste(lines, importAccount, importMarket, positions, data?.today), previous);
  } catch (error) { setProblem(message(error)); return false; }
 }

 function edit(position: Position) {
  setEditing(position); setDraft(Object.fromEntries(portfolioFields.map(key => [key, String(position[key] ?? '')])) as Draft);
  setProblem(''); setNotice('');
  if (manual.current) manual.current.open = true;
  editor.current?.scrollIntoView({block: 'center'});
  editor.current?.querySelector<HTMLInputElement>('[name="quantity"]')?.focus({preventScroll: true});
 }

 function holdingLinks(position:Position) {
  const links=positionResearchLinks(locale,position);
  const disabled=busy||reading||preview.length>0;
  return <div className="portfolio-links">
   {links?<><a href={links.profile}>{t('Profile','標的')}</a><a href={links.study}>{t('Compare','比較')}</a>
    {links.news&&<a href={links.news}>{positionInstrument(position)?.type==='stock'?t('Filings','申報'):t('Fund announcements','公告／配息')}</a>}</>:<span>{t('Research gap','研究資料待補')}</span>}
   <button className="text-link" type="button" disabled={disabled} onClick={()=>edit(position)}>{t('Edit','編輯')}</button>
   <button className="text-link" type="button" disabled={disabled} onClick={()=>setDeleting(position)}>{t('Remove','移除')}</button>
  </div>;
 }

 function holdingStatus(row:typeof datedRows[number]) {
  return <>
   {row.reference&&<span className={`portfolio-status ${row.state}`}>{pair(locale,states[row.state])}</span>}
   {data?.ai.status!=='restricted'&&!demo&&<small><a className="text-link" href={actionHref(locale,row.position)}>{t('View action','查看行動')} ↗</a></small>}
  </>;
 }

 function template() {
  const csv = '\uFEFF' + portfolioFields.join(',') + '\r\nBroker US,US,IVV,5,550,,,,\r\nBroker TW,TW,0050,200,40,,,,\r\n';
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const link = document.createElement('a'); link.href = url; link.download = 'quantpath-holdings-template.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
 }

 return <div className="portfolio-workspace">
  <div className="page-heading"><div><h1>{t('Manage holdings', '持倉管理')}</h1>{data&&<p>{t(`${positions.length} positions across ${validBrokers.length} brokers`,`${positions.length} 筆持倉 · ${validBrokers.length} 家券商`)}</p>}</div>
   {data&&<div className="actions"><a className="btn" href={workspaceHref(locale,'daily-action')}>{t('Daily action','每日行動')} →</a>
    <button className="btn" type="button" onClick={()=>{if(importDisclosure.current){importDisclosure.current.open=true;importDisclosure.current.scrollIntoView({block:'start'});importDisclosure.current.querySelector('summary')?.focus({preventScroll:true});}}}>{t('Import holdings','匯入持倉')}</button>
   </div>}</div>
  {member&&!demo&&<MemberNewsFeed locale={locale} scope="held"/>}
  {!member && !demo ? <p className="panel panel-body">{t('Sign in with a verified account to store and review your holdings.', '請登入已驗證的會員帳號以儲存並檢查持倉。')} <a href={workspaceHref(locale,'login',new URLSearchParams({workspace:'portfolio'}))}>{t('Sign in', '登入')}</a></p> : <>
   {demo && <div className="portfolio-message portfolio-demo-cta"><p>{t('Demo holdings are temporary. Sign in to use your saved portfolio.', '目前是示範持倉。登入後即可使用帳號已儲存的持倉。')}</p><a className="btn" href={workspaceHref(locale,'login',new URLSearchParams({workspace:'portfolio'}))}>{t('Sign in to my holdings', '登入我的持倉')}</a></div>}
   {problem && <p className="portfolio-message error" role="alert">{problem}</p>}{notice && <p className="portfolio-message" role="status">{notice}</p>}
   {error || !data ? <PortfolioFeedback locale={locale} error={error} reload={reload}/> : <>
    <section className="panel panel-body" aria-labelledby="positions-heading">
     <div className="portfolio-heading"><div><h2 id="positions-heading">{t('Holdings ledger', '持倉帳冊')}</h2><p>{t('Holdings stay in your account until you update them.', '已儲存的持倉可持續使用，有變動再更新。')}</p></div><div className="actions"><a className="btn" href={positionStudyHref(locale, datedRows.map(row => row.position))}>{covered.size ? t(`Compare covered holdings (${Math.min(covered.size, 6)})`, `比較有研究資料的持倉（${Math.min(covered.size, 6)} 檔）`) : t('Open comparison tools', '開啟比較工具')}</a><button className="btn" type="button" onClick={() => { if (manual.current) manual.current.open = true; editor.current?.scrollIntoView({block: 'center'}); editor.current?.querySelector('input')?.focus({preventScroll: true}); }}>{t('Add manually', '手動新增')} ↓</button></div></div>
     {positions.length > 0 && <div className="portfolio-filters"><label className="portfolio-filter">{t('Find ticker', '搜尋代號')} <input type="search" value={symbolFilter} onChange={event => setSymbolFilter(event.target.value)}/></label>{validBrokers.length > 1 && <label className="portfolio-filter">{t('Broker', '券商')} <select value={broker} onChange={event => setBroker(event.target.value)}><option value="">{t('All brokers', '所有券商')}</option>{validBrokers.map(account => <option key={account}>{account}</option>)}</select></label>}</div>}
     {aggregates.length > 0 && <details className="portfolio-csv"><summary>{t('Recorded costs by currency','查看各幣別已記錄成本')}</summary><dl className="portfolio-metrics">{aggregates.map(({currency, rows}) => {
      const withCost = rows.filter(row => row.cost !== null);
      return <div key={currency}><dt>{t('Recorded cost', '已記錄成本')} · {currency}</dt><dd>{withCost.length ? formatMoney(locale, currency, withCost.reduce((sum, row) => sum + Number(row.cost), 0)) : '—'}</dd><small>{withCost.length}/{rows.length} {t('with cost', '筆有成本')}</small></div>;
     })}</dl></details>}
      {datedRows.length===0?<p className="portfolio-empty">{positions.length?t('No holdings match the filters.','沒有符合篩選的持倉。'):t('Your first position will appear here after you save it.','儲存第一筆持倉後，就會顯示在這裡。')}</p>:<>
       {journalStatus==='unavailable'&&<p className="portfolio-price-note" role="status">
        {t('Could not load saved price history.','無法讀取已存參考價的歷史。')} <button className="text-link" type="button" onClick={retryJournal}>{t('Retry','重試')}</button>
       </p>}
       <div className="portfolio-table portfolio-holdings-table" tabIndex={0} role="region" aria-label={t('Holdings table','持倉明細表')}>
        <table><thead><tr>{[
         t('Holding','持倉'), t('Shares / cost per share','股數／每股成本'), t('Reference price / date','參考價／日期'),
         t('Estimated value / change','參考市值／估算損益'), t('Review status','檢查狀態'), t('Research and editing','研究與編輯')
        ].map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
         <tbody>{datedRows.map(row=>{
          const p=row.position, cash=(amount:number)=>formatMoney(locale,p.currency,amount);
          return <tr key={portfolioKey(p)}>
           <th scope="row"><strong>{p.symbol}</strong><small>{p.market} · {p.account}</small></th>
           <td>{Number(p.quantity).toLocaleString(locale,{maximumFractionDigits:6})}<small>{p.unit_cost==null?t('Cost unknown','成本待補'):cash(Number(p.unit_cost))}</small></td>
           <td><HoldingReference locale={locale} currency={p.currency} reference={row.reference} state={row.referenceState}/></td>
           <td>{row.value===null||row.stale?'—':cash(row.value)}<small>{row.change===null||row.stale?'—':cash(row.change)}</small></td>
           <td>{holdingStatus(row)}</td>
           <td>{holdingLinks(p)}</td>
          </tr>;
         })}</tbody>
        </table>
       </div>
       <ul className="portfolio-holdings-mobile" aria-label={t('Holdings details','持倉明細')}>
        {datedRows.map(row=>{
         const p=row.position, cash=(amount:number)=>formatMoney(locale,p.currency,amount);
         return <li key={portfolioKey(p)}>
          <div className="portfolio-holding-mobile-top">
           <div><strong>{p.symbol}</strong><small>{p.market} · {p.account}</small></div>
           <div><small>{t('Reference price','參考價')}</small><HoldingReference locale={locale} currency={p.currency} reference={row.reference} state={row.referenceState}/></div>
          </div>
          <div className="portfolio-holding-mobile-review">
           <span>{Number(p.quantity).toLocaleString(locale,{maximumFractionDigits:6})} {t('shares','股')}</span>{holdingStatus(row)}
          </div>
          <details>
           <summary>{t('Details and editing','明細與編輯')} <span className="sr-only">{p.symbol} · {p.account}</span></summary>
           <dl>
            <div><dt>{t('Cost per share','每股成本')}</dt><dd>{p.unit_cost==null?t('Cost unknown','成本待補'):cash(Number(p.unit_cost))}</dd></div>
            <div><dt>{t('Estimated value','參考市值')}</dt><dd>{row.value===null||row.stale?'—':cash(row.value)}</dd></div>
            <div><dt>{t('Estimated change','估算損益')}</dt><dd>{row.change===null||row.stale?'—':cash(row.change)}</dd></div>
           </dl>
           {holdingLinks(p)}
          </details>
         </li>;
        })}
       </ul>
      </>}
     {deleting && <div className="portfolio-message"><strong>{t('Remove holding', '移除持倉')} {deleting.symbol} · {deleting.account}?</strong> <button className="btn" disabled={busy} onClick={() => void mutate('remove', [deleting], previous)}>{t('Confirm removal', '確認移除')}</button> <button className="btn" disabled={busy} onClick={() => setDeleting(null)}>{t('Cancel', '取消')}</button></div>}
    </section>
    <details ref={importDisclosure} className="panel panel-body portfolio-import portfolio-manual">
     <summary>{t('Import holdings (screenshot, text or CSV)', '匯入持倉（截圖、文字或 CSV）')}</summary>
     <fieldset className="portfolio-form" disabled={busy || reading || !!editing || !!deleting || preview.length > 0}>
      <label>{t('Broker alias', '匯入券商別名')}<input maxLength={40} list="portfolio-brokers" value={importAccount} onChange={event => setPasteAccount(event.target.value)}/><datalist id="portfolio-brokers">{validBrokers.map(account => <option key={account} value={account}/>)}</datalist></label>
      <label>{t('Market for import', '匯入市場')}<select value={importMarket} onChange={event => setPasteMarket(event.target.value)}><option value="US">{t('U.S. · USD', '美股 · USD')}</option><option value="TW">{t('Taiwan · TWD', '台股 · TWD')}</option></select></label>
     </fieldset>
     <PortfolioPhotoImport locale={locale} market={importMarket} existingSymbols={positions.filter(position => position.market === importMarket && position.account === importAccount).map(position => position.symbol)} disabled={busy || reading || !!editing || !!deleting || preview.length > 0} onImport={importPhoto}/>
     <details className="portfolio-csv" open={preview.length > 0 || undefined}><summary>{t('Import using text or CSV', '使用文字或 CSV 匯入')}</summary>
      <fieldset className="portfolio-paste" disabled={busy || reading || !!editing || !!deleting || preview.length > 0}>
       <label>{t('Paste ticker and shares', '貼上代號及股數')}<textarea rows={4} maxLength={15000} placeholder={'IVV 5\nVTI 2'} value={pasted} onChange={event => setPasted(event.target.value)}/></label>
       <button className="btn" type="button" disabled={!pasted.trim()} onClick={previewPaste}>{t('Preview pasted holdings', '預覽貼上的持倉')}</button>
      </fieldset>
      <details className="portfolio-csv"><summary>{t('Import a CSV file', '選擇 CSV 檔案')}</summary><div className="actions"><button className="btn" onClick={template}>{t('Download template', '下載 CSV 範本')}</button><label className="portfolio-file">{t('Choose CSV file', '選擇 CSV 檔案')}<input type="file" accept=".csv,text/csv" disabled={busy || !!editing || !!deleting || preview.length > 0} onChange={event => { void readCsv(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label></div></details>
      {preview.length > 0 && <div className="portfolio-preview"><h3>{t('Review import', '匯入預覽')} · {preview.length}</h3><p>{t('Matching rows update holdings. In a CSV, omitted optional columns retain existing values and blank cells clear them.', '相同券商、市場與代號會更新持倉。CSV 未列出的選填欄位會保留原值，已列出但留白的欄位會清除。')}</p>
       <p><b>{demo?t('Demo','示範'):t('Account','帳號')} · {t('Updates','覆寫')} {preview.filter(item=>previous.has(portfolioKey(item))).length} · {t('New','新增')} {preview.filter(item=>!previous.has(portfolioKey(item))).length}</b></p>
       <ul>{preview.map(position => <li key={portfolioKey(position)}><strong>{position.symbol}</strong> · {position.market} / {position.currency} · {position.account} · {previous.has(portfolioKey(position))&&<>{previous.get(portfolioKey(position))?.quantity} → </>}{position.quantity} {t('shares', '股')} · {position.unit_cost == null ? t('Cost unknown', '成本待補') : formatMoney(locale, position.currency, Number(position.unit_cost))} · {previous.has(portfolioKey(position)) ? t('Update', '更新') : t('New', '新增')}</li>)}</ul><div className="actions"><button className="btn primary" disabled={busy} onClick={() => void mutate('save', preview, previous)}>{t('Confirm import', '確認匯入')}</button><button className="btn" disabled={busy} onClick={() => { setPreview([]); fileVersion.current++; }}>{t('Cancel', '取消')}</button></div></div>}
     </details>
    </details>
    {seededHolding&&findInstrument(initialDraft.symbol)&&<a className="text-link" href={'/'+locale+'/assets/'+initialDraft.symbol+'/'}>← {t('Return to','返回標的')} {initialDraft.symbol}</a>}
    <details ref={manual} className="panel panel-body portfolio-manual" id="portfolio-editor" open={Boolean(editing || seededHolding) || undefined}>
     <summary>{editing ? t('Edit holding', '編輯持倉') : t('Add a holding manually', '手動新增持倉')}</summary><p>{t('Prices and per-share cost are entered in the chosen market currency.', '請依市場幣別填寫價格與每股成本。')}</p>
      <div className="qp-ledger" aria-live="polite">
       <b>{demo?t('Tab demo','此分頁示範'):t('Account ledger','帳號帳冊')} · {draft.market} / {draft.market==='TW'?'TWD':'USD'} · {draft.symbol}</b>

      </div>
      <form ref={editor} onSubmit={submit}><fieldset disabled={busy || reading || preview.length > 0 || !!deleting}><div className="portfolio-form">
       {portfolioFields.map((field, index) => <label key={field}>{pair(locale, fields[field])}{!portfolioRequiredFields.includes(field) && <small>{t(' Optional', ' 選填')}</small>}{field === 'market' ? <select disabled={!!editing} value={draft.market} onChange={event => setDraft({...draft, market: event.target.value})}><option value="US">{t('U.S. · USD', '美股 · USD')}</option><option value="TW">{t('Taiwan · TWD', '台股 · TWD')}</option></select> : <input name={field} type={field === 'price_date' ? 'date' : 'text'} inputMode={field === 'price_date' || index < 3 ? undefined : 'decimal'} maxLength={field === 'account' ? 40 : field === 'symbol' ? 12 : undefined} max={field === 'price_date' ? data.today : undefined} required={portfolioRequiredFields.includes(field)} disabled={!!editing && index < 3} value={draft[field]} onChange={event => setDraft({...draft, [field]: event.target.value})}/>}</label>)}
      </div>{editing&&<p className="qp-ledger">{t('Review before saving','儲存前核對')} · {editing.symbol} / {editing.currency} · {t('Shares','股數')} {editing.quantity} → {draft.quantity||'—'} · {t('Cost','均價')} {editing.unit_cost??'—'} → {draft.unit_cost||'—'}</p>}<div className="actions"><button className="btn primary" type="submit">{busy ? t('Saving…', '儲存中…') : t('Save holding', '儲存持倉')}</button>{editing && <button className="btn" type="button" onClick={resetEditor}>{t('Cancel edit', '取消編輯')}</button>}</div></fieldset></form>
    </details>
   </>}
  </>}
 </div>;
}
