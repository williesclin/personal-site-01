'use client';

import {Fragment, useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode} from 'react';
import {aiCandidateObservation, dailyPricePlan, memberActionGroups, savedPortfolioPriceRange, watchMarket} from './portfolio-price-plan.mjs';
import {positionResearchLinks} from './portfolio.mjs';
import {actionCopy, boardPositions, boardPriority, capturedPriceRow, conflictingSignalCopy, dailyListingChanges, evidenceReview, filterActionLists, hasCheckedResearchClose, holdingCloseLabels, holdingDataCoverage, holdingMarketData, holdingValuationLabels, listingAction, listingKey, matchesHoldingDataFilter, notableCloseMove, positionMarketCloses, positionReviewReason, readHoldingDataFilter, resolveHoldingSignals, savedDailyListings, watchReviewCondition} from './portfolio-action-view.mjs';
import type {PositionData} from './portfolio-workspace';
import {unheldAiCandidates} from './ai-research-candidates.mjs';
import {PortfolioMarketCandidates} from './portfolio-ai-candidates';
import {bundledMarketCatalogue,marketWatchGroups,validMarketCatalogue} from './market-watch-candidates.mjs';
import {PortfolioEvidenceLink, type ModelReview} from './portfolio-evidence-panel';
import {PortfolioChartDisclosure} from './portfolio-chart-disclosure';
import {PortfolioTimeline} from './portfolio-timeline';
import {memberHistoryHref, type HistoryKind} from './member-edition-links.mjs';
import {memberPublicHref} from './workspace-locale.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';
import {HoldingSignalEvidence, PortfolioValuationDetail, PortfolioValuationPending, PortfolioValuationReceipt, PortfolioValuationSummary, valuationAction, type DailyValuations} from './portfolio-valuation';
import {valuationReviewAction,valuationRunForDay} from './portfolio-valuation-view.mjs';

const stateLabels = {
 'missing-price': ['No reference price', '缺參考價'],
 'stale-price': ['Reference price is out of date', '參考價待更新'],
 'no-rule': ['Optional personal thresholds', '個人門檻可選填'],
 'buy-threshold': ['Review adding', '已觸及加碼門檻'],
 'sell-threshold': ['Review reducing', '已觸及減碼門檻'],
 'within-range': ['Within thresholds', '未觸及門檻']
} as const;
const trendLabels = {
 up: ['Rising', '偏強'], down: ['Falling', '偏弱'],
 mixed: ['Mixed signals', '訊號分歧'], unknown: ['Unconfirmed', '待確認']
} as const;
const eventLabels = {
 watch: ['Keep watching', '繼續觀察'],
 skip: ['Pass for now', '暫不採納'],
 buy: ['Buy filled', '已買進'],
 sell: ['Sell filled', '已賣出']
} as const;
const sourceLabels = {
 market: ['Market', '行情'], issuer: ['Issuer', '發行人'],
 news: ['News', '新聞'], filing: ['Filing', '申報']
} as const;

type Day = {day: string; captured_at: string; origin: 'scheduled' | 'initial'; positions: number; priced: number; checked: number; hits: number; events: number; researched: number | null};
type Row = {account: string; market?: string; price_source?: string | null; recordable?: boolean; symbol: string; quantity: number; state: keyof typeof stateLabels; reference_price: number | null; price_date: string | null; buy_at_or_below: number | null; sell_at_or_above: number | null; earlier_reference: number | null; earlier_date: string | null};
type Research = {research_day?:string;symbol: string; action: string; trend: keyof typeof trendLabels; reason: string; main_reason?:string; evidence_reason?:string; evidence_next?:string; condition: string; entry_condition?:string; reduce_condition?:string; exit_condition?:string; price?: ResearchPrice|null; session_move?:number|null; sources: {kind: keyof typeof sourceLabels; title: string; url: string; date: string}[]};
type Decision = {event_id: string; account: string; symbol: string; recorded_at: string; action: keyof typeof eventLabels; note: string; execution_date: string | null; execution_quantity: number | null; execution_price: number | null};
type DailySource = {id:string;kind:'filing';title:string;url:string;date:string;available_at:string};
type DailyListing = {market:'US';symbol:string;close:{value:number;currency:'USD';session_date:string;received_at:string;source:string;url:string}|null;filings:DailySource[];ai:{en:string;zh:string;risk_en:string;risk_zh:string;citations:string[];model:string;received_at:string}|null};
type DailyEvidence = {day:string;cutoff_at:string;frozen_at:string;expected_session:string|null;method_version:number;listings:DailyListing[]};
type AiHistory = {expected_session:string|null;listings:{symbol:string;reference:{value:number;date:string};price:ResearchPrice|null;stored_sessions:number;observation_count:number}[]};
type ChatGptPrice = {symbol:string;price:ResearchPrice;sources:{title:string;url:string}[]};
type Journal = {valuations?:DailyValuations|null;valuationStatus?:'available'|'unavailable';expected_session?:string|null;previous_focus?:{day:string;session_date:string;summary:string;research:Research[]}|null;
 research_references?:{symbol:string;price:ResearchPrice}[];daily_evidence?:DailyEvidence|null;ai_history?:AiHistory|null;ai_chatgpt_prices?:ChatGptPrice[]|null;days: Day[]; day: string | null; positions: Row[]; brief: {created_at: string; session_date: string; summary: string; research: Research[]} | null; events: Decision[]; focus?: FocusBoard|null; watch?: string[]; sectors?: {symbol:string;sector:string}[];
 tradeFills?:Decision[];tradeStatus?:'available'|'unavailable'};

const words = (locale: string) => (en: string, zh: string) => memberPortfolioText(locale,en,zh);
const money = (value: number, market = 'US') => `${market === 'TW' ? 'TWD' : 'USD'} ${Number(value).toLocaleString('en-US', {maximumFractionDigits: 6})}`;
const rowKey = (row: {account: string; symbol: string; market?: string}) => JSON.stringify([row.market ?? 'US', row.account, row.symbol]);
const timeZone = 'Asia/Taipei';

function ActionEntry({locale, row, day, onSaved}: {locale: string; row: Row; day: string; onSaved: () => void}) {
 const t = words(locale);
 const [action, setAction] = useState<keyof typeof eventLabels>('watch');
 const [requestId, setRequestId] = useState('');
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState(false);
 const trade = action === 'buy' || action === 'sell';
 const usDate = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());

 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const fields = new FormData(event.currentTarget);
  const eventId = requestId || crypto.randomUUID();
  setRequestId(eventId); setError(false); setBusy(true);
  try {
   const response = await fetch('/api/portfolio-journal', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({day, account: row.account, symbol: row.symbol, action, eventId, note: fields.get('note'),
     executionDate: fields.get('date'), quantity: fields.get('quantity'), price: fields.get('price')})});
   if (!response.ok) throw Error();
   onSaved();
  } catch {setError(true);}
  finally {setBusy(false);}
 }

 return <form className="portfolio-journal-entry" onSubmit={submit}>
  <fieldset disabled={busy} onChange={() => {setRequestId('');setError(false);}}>
   <label>{t('Your action', '你的行動')}<select value={action} onChange={event => setAction(event.target.value as keyof typeof eventLabels)}>
    {(Object.keys(eventLabels) as (keyof typeof eventLabels)[]).map(value => <option value={value} key={value}>{t(...eventLabels[value])}</option>)}
   </select></label>
   {trade && <div className="portfolio-trade-fields">
    <label>{t('U.S. execution date', '美國成交日期')}<input name="date" type="date" max={usDate} min="2000-01-01" required/></label>
    <label>{t('Shares filled', '成交股數')}<input name="quantity" inputMode="decimal" pattern="[0-9]{1,9}(\.[0-9]{1,6})?" required/></label>
    <label>{t('Fill price (USD)', '成交價（USD）')}<input name="price" inputMode="decimal" pattern="[0-9]{1,9}(\.[0-9]{1,6})?" required/></label>
   </div>}
   <label>{t('Reason or note (optional)', '原因或備註（選填）')}<textarea name="note" maxLength={500} rows={2}/></label>
   <button className="btn primary" type="submit">{busy ? t('Saving…', '儲存中…') : t('Save action', '記錄行動')}</button>
  </fieldset>
  {error && <p role="alert" className="portfolio-message error">{t('Could not confirm the action. Check the inputs or retry.', '無法確認已記錄。請檢查資料或重試。')}</p>}
 </form>;
}

const groupsText = {
 changes: ['Today’s focus', '今日重點'],
 held: ['All holdings', '全部持倉'],
 sell: ['Reduce or exit', '減碼／賣出'],
 watch: ['My watchlist', '個人觀察'],
 sold: ['After selling', '賣後追蹤'],
 sector: ['Sectors', '類股監測'],
 ai: marketWatchGroups.ai.title,
 sp500: marketWatchGroups.sp500.title,
 space: marketWatchGroups.space.title
} as const;
const sectorText: Record<string,[string,string]> = {
 technology: ['Technology','科技'], financials: ['Financials','金融'], energy: ['Energy','能源'],
 health: ['Health care','醫療'], industrials: ['Industrials','工業'], discretionary: ['Discretionary','非必需消費'],
 staples: ['Staples','必需消費'], communication: ['Communication','通訊服務'], materials: ['Materials','原物料'],
 'real-estate': ['Real estate','不動產'], utilities: ['Utilities','公用事業']
};
const sectorIssuer = 'https://www.ssga.com/us/en/institutional/capabilities/equities/sector-investing/sector-and-industry-etfs';
const firstSentence = (value:string) => value.match(/^.*?(?:[。！？]|[.!?](?=\s|$))/)?.[0]??value;
const percent = (value: number) => new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'}).format(value/100);
const priceLevel = (a: number) => `USD ${a.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:a<1?4:2})}`;

type Group = keyof typeof groupsText;
type DataFilter = 'all'|'close'|'valuation';
const holdingsGroups = ['held','sell','sold'] as const;
const marketGroups = ['ai','sp500','space'] as const;
type MarketGroup = typeof marketGroups[number];
const discoveryGroups = ['sector',...marketGroups] as const;
const isMarketGroup = (group:string): group is MarketGroup => marketGroups.some(key=>key===group);
const sectionFor = (group:Group) => group==='changes'||group==='watch' ? group
 : group==='sector'||isMarketGroup(group) ? 'market' : 'holdings';
const pageSize = 20;
type ResearchPrice = {session_date:string;start_date:string;observation_count:5;close:number;previous_close:number;range_low:number;range_high:number};
type FocusItem = {symbol:string;sector:string|null;held:boolean;watched:boolean;sold_on:string|null;sold_price:number|null};
type FocusBoard = {universe:FocusItem[];session_date:string|null;published_at:string|null;summary:string|null;research:Research[]|null};
type DecisionItem = {market:string;symbol:string;positions:Row[];target?:FocusItem;research?:Research;sell:boolean;isWatched?:boolean;recentSale?:Decision};

function AssetPlan({locale, item, captured, expected, price, priceSources}: {locale:string;item:DecisionItem;captured?:DailyListing;expected?:string|null;price?:ResearchPrice|null;priceSources?:ChatGptPrice['sources']}) {
 const t=words(locale);
 const {research,target}=item;
 const plan=dailyPricePlan(price);
 const links=positionResearchLinks(locale,item);
 const isHeld=item.positions.length>0;
 const addLabel=target?.sold_on&&!isHeld?t('Five-day re-entry observation range','五日買回觀察區'):t('Five-day lower range','五日區間下緣');

 return <div className="portfolio-asset-plan">
  {captured && <div className="portfolio-asset-evidence">
   <p><strong>{t('Daily data','每日資料')}</strong> · {captured.close
    ? <PortfolioEvidenceLink className="text-link" url={captured.close.url} arrow>{t('Market Data close','Market Data 正式收盤')} · {captured.close.session_date}</PortfolioEvidenceLink>
    : t('Awaiting a verified market close','等待驗證收盤行情') + (expected ? ` · ${expected}` : '')}</p>
   {captured.ai ? <>
    <p><strong>{t('AI filing summary','AI 申報摘要')}</strong> · {locale==='zh-hant'?captured.ai.zh:captured.ai.en}</p>
    <p><strong>{t('What to verify','待查證重點')}</strong> · {locale==='zh-hant'?captured.ai.risk_zh:captured.ai.risk_en}</p>
   </> : <p className="portfolio-muted">{captured.filings.length
    ? t('The official filings are available. The automatic AI summary is pending.','官方申報已入庫，自動 AI 摘要待更新。')
    : t('No newly captured SEC filing in the last seven days for this listing.','此標的近七日沒有收錄新的 SEC 申報。')}</p>}
   {!!captured.filings.length && <ul className="portfolio-evidence-sources">{captured.filings.map(source =>
    <li key={source.id}><PortfolioEvidenceLink url={source.url} arrow>{source.title}</PortfolioEvidenceLink> · {source.date}
     {captured.ai?.citations.includes(source.id) && ` · ${t('AI citation','AI 引用')}`}</li>)}</ul>}
  </div>}
  {research ? <>{research.research_day&&<p className="portfolio-muted">{t('Previous research','上期研究')} · {research.research_day}</p>}<p>{research.reason}</p><p><strong>{t('Confirm before acting','行動前先確認')} </strong>{research.condition}</p></>
   : !captured && <p className="portfolio-muted">{t('No research assessment was saved for this ticker on this date.','這天尚未存入此標的的研究判斷。')}</p>}
  {plan && price ? <>
   <p className="portfolio-plan-basis">{priceLevel(price.close)} · {price.session_date} {price.session_date===expected?t('regular close','正式收盤'):t('saved reference','已存參考價')} · {t('Daily change','單日漲跌')} {percent(plan.sessionChange)}</p>
   <dl className="portfolio-price-scenarios">
    <div><dt>{addLabel}</dt><dd>{priceLevel(plan.addLow)}–{priceLevel(plan.addHigh)}</dd><small>{research?.entry_condition??t('Reassess after price stabilizes and the investment case holds.', '回測企穩、且基本面條件仍成立時再評估。')}</small></div>
    <div><dt>{t('Five-day upper range','五日區間上緣')}</dt><dd>{priceLevel(plan.reduceLow)}–{priceLevel(plan.reduceHigh)}</dd><small>{research?.reduce_condition??t('Check for a failed move or weaker thesis.', '遇到反彈受阻或持有理由轉弱時再檢視。')}</small></div>
    <div><dt>{t('Five-day range floor','五日區間下限')}</dt><dd>{t('Close below','收盤低於')} {priceLevel(plan.exitLevel)}</dd><small>{research?.exit_condition??t('Recheck the range and the investment case first.', '重新核對價格區間和持有理由。')}</small></div>
   </dl>
   <p className="portfolio-muted">{t('Research levels use the bottom and top quarters of the observed five-session high–low range.', '研究區間取最近 5 個交易日高低區間的下、上四分之一。')} {price.start_date} – {price.session_date}</p>
  </> : !target?.sector && <>
   <p className="portfolio-muted">{t('Five-session trading range requires corroborated close and range data.', '五日技術區間需可交叉核對的收盤及高低價。')}</p>
   {research?.entry_condition&&<p><strong>{addLabel} </strong>{research.entry_condition}</p>}
   {research?.reduce_condition&&<p><strong>{t('Reduce review','減碼檢視')} </strong>{research.reduce_condition}</p>}
   {research?.exit_condition&&<p><strong>{t('Exit review','賣出檢視')} </strong>{research.exit_condition}</p>}
  </>}
  <div className="actions">
   <a className="text-link" href={links?.profile ?? memberPublicHref(locale,`/search/?q=${encodeURIComponent(item.symbol)}`)}>{t('Company or ETF research','個股／ETF 資料')} ↗</a>
  </div>
  {!!priceSources?.length&&<ul className="portfolio-evidence-sources">{priceSources.map(source=>
   <li key={source.url}><PortfolioEvidenceLink url={source.url} arrow>{source.title}</PortfolioEvidenceLink></li>)}</ul>}
  {!!research?.sources.length && <ul className="portfolio-evidence-sources">{research.sources.map(source => <li key={source.url}><PortfolioEvidenceLink url={source.url} arrow>{source.title}</PortfolioEvidenceLink> · {source.date} · {t(...sourceLabels[source.kind])}</li>)}</ul>}
 </div>;
}

function RecordedEvents({locale, dateTime, events}: {locale:string;dateTime:Intl.DateTimeFormat;events:Decision[]}) {
 const t=words(locale);
 return <ul className="portfolio-event-list">{events.map(event=><li key={event.event_id}>
  <strong>{event.symbol} · {event.account} · {t(...eventLabels[event.action])}</strong>
  {event.execution_date&&event.execution_price!==null&&<p>{t('Trade date','成交日')} <time dateTime={event.execution_date}>{event.execution_date}</time>
   {' · '}{event.execution_quantity} {t('shares at','股，成交價')} {money(event.execution_price)}</p>}
  <small>{t('Recorded at','登錄時間')} <time dateTime={event.recorded_at}>{dateTime.format(new Date(event.recorded_at))}</time> {t('Taipei','台北')}</small>
  {event.note&&<p>{event.note}</p>}
 </li>)}</ul>;
}

type JournalNavigationState={view:string;day:string;expanded:boolean;marketOpen:string;filter:string;market:string;
 group:Group;dataFilter:DataFilter;onlyChanges:boolean;open:string};

export function PortfolioDailyJournal({locale, data, refreshVersion, startGroup = 'held', startMarket = '', startSymbol = '', webReviews, renderResearch, renderNews, archive, onOpenHistory, onHistoryMonth, onHistoryKind}: {
 locale:string; data:PositionData; refreshVersion:number; startGroup?:Group; startMarket?:string; startSymbol?:string; webReviews:Record<string,ModelReview>;
 renderResearch:(item:{market:string;symbol:string}, row?:Row)=>ReactNode;
 renderNews?:(selection:{scope?:'watch'|'held';market:string;q:string})=>ReactNode;
 archive?:{day:string;month:string;kind:HistoryKind};onOpenHistory:(day?:string)=>void;
 onHistoryMonth:(month:string)=>void;onHistoryKind:(kind:HistoryKind)=>void;
}) {
 const {today}=data;
 const t=words(locale);
 const [storedCatalogue,setStoredCatalogue]=useState<typeof bundledMarketCatalogue|null>(null);
 const [catalogueError,setCatalogueError]=useState(false);
 const catalogue=storedCatalogue??bundledMarketCatalogue;
 const groupLabel=(key:Group)=>{
  const title=isMarketGroup(key)?catalogue.groups[key].title:groupsText[key];
  return t(title[0],title[1]);
 };
 const selected=archive?.day??'';
 const timeline=Boolean(archive&&!selected);
 const [navigation]=useState<JournalNavigationState|null>(()=>{
  if(typeof window==='undefined')return null;
  const saved=window.history.state?.portfolioJournal;
  return saved?.view===window.location.hash&&saved.day===selected?saved:null;
 });
 const initialOpen=startSymbol&&startMarket?`${startMarket}:${startSymbol}`:'';
 const [loadedSelection,setLoadedSelection]=useState<string | null>(null);
 const [attempt,setAttempt]=useState(0);
 const [expanded,setExpanded]=useState(navigation?.expanded??false);
 const [marketOpen,setMarketOpen]=useState(navigation?.marketOpen??initialOpen);
 const [filter,setFilter]=useState(navigation?.filter??startSymbol);
 const [market,setMarket]=useState(navigation?.market??startMarket);
 const [group,setGroup]=useState<Group>(navigation?.group??startGroup);
 const [initialDataFilter]=useState<DataFilter>(()=>navigation?.dataFilter??(typeof window==='undefined'
  ?'all':readHoldingDataFilter(window.location.search,window.location.hash)));
 const [dataFilter,setDataFilter]=useState<DataFilter>(initialDataFilter);
 const [onlyChanges,setOnlyChanges]=useState(navigation?.onlyChanges??false);
 const [open,setOpen]=useState(navigation?.open??initialOpen);
 const [journal,setJournal]=useState<Journal | null>(null);
 const [error,setError]=useState(false);
 const [notice,setNotice]=useState('');
 const [editing,setEditing]=useState('');
 const [watchDraft,setWatchDraft]=useState('');
 const [watchPending,setWatchPending]=useState(false);
 const [watchError,setWatchError]=useState('');
 const journalRegion=useRef<HTMLElement>(null);
 const dataFilterControl=useRef<HTMLSelectElement>(null);
 const focusedInitialFilter=useRef(Boolean(navigation));
 const searchInput=useRef<HTMLInputElement>(null);
 const newsSection=useRef<HTMLDetailsElement>(null);
 const day=journal?.days.find(row=>row.day===journal.day);
 const isCurrent=!selected;
 const focus=journal?.focus;
 const sectors=journal?.sectors ?? [];
 const captureCurrent = day?.day === today;
 const matchesViewDay = captureCurrent || !isCurrent;
 const approvedResearch=matchesViewDay?focus?.research??[]:[];
 const reports=new Map((matchesViewDay ? [...(journal?.brief?.research??[]),...approvedResearch] : []).map(row=>[row.symbol,row]));
 const approvedReports=new Map(approvedResearch.map(row=>[row.symbol,row]));
 const previousFocus=isCurrent ? journal?.previous_focus??(
  !captureCurrent&&focus?.published_at&&journal?.day ? {...focus,day:journal.day}:null) : null;
 const previousReports=new Map((previousFocus?.research??[]).map(row=>[row.symbol,{...row,research_day:previousFocus?.day}]));
 const displayReports=new Map(previousReports);
 for (const [symbol,report] of reports) displayReports.set(symbol,report);
 const savedPrices=new Map(journal?.research_references?.map(row=>[row.symbol,row.price]));
 for (const report of [...previousReports.values(),...approvedResearch]) {
  const price=report.price;
  if(price&&(!savedPrices.has(report.symbol)||price.session_date>=savedPrices.get(report.symbol)!.session_date)) savedPrices.set(report.symbol,price);
 }
 const savedReferencePrice=(symbol:string)=>{
  const price=savedPrices.get(symbol), legacy=reports.get(symbol)?.price;
  return price&&(!legacy||price.session_date>=legacy.session_date)?price:legacy;
 };
 const targets=new Map(sectors.map(({symbol,sector})=>[symbol,{symbol,sector,held:false,watched:false,sold_on:null,sold_price:null} as FocusItem]));
 for (const item of focus?.universe??[]) targets.set(item.symbol,isCurrent?{...item,watched:journal?.watch?.includes(item.symbol)??false}:item);
 const snapshots=journal?.positions??[];
 const liveRows:Row[]=isCurrent ? boardPositions(data.positions,captureCurrent?snapshots:[],today,reports) : snapshots;
 const viewDay=selected||today;
 const batch=journal?.daily_evidence?.day===viewDay?journal.daily_evidence:null;
 const dailyListings=savedDailyListings(batch,viewDay);
 const aiHistory=isCurrent?journal?.ai_history:null;
 const marketSession=journal?.expected_session??batch?.expected_session??aiHistory?.expected_session;
 const taiwanSession=journal?.valuations?.marketSessions?.TW;
 const sessionFor=(market:string)=>market==='TW'?taiwanSession:marketSession;
 const positionCloses=positionMarketCloses(isCurrent?data.positions:[]);
 const marketData=new Map((journal?.valuations?.listings??[]).map(valuation=>{
  const {market,symbol}=valuation, key=listingKey(valuation);
  return [key,holdingMarketData({market,symbol,captured:dailyListings.get(key),positionClose:positionCloses.get(key),valuation,day:viewDay,session:sessionFor(market)})] as const;
 }));
 const valuations=new Map([...marketData].map(([key,item])=>[key,item.valuation] as const));
 const closeFor=(market:string,symbol:string,allowPrior=false)=>{
  const key=listingKey({market,symbol});
  const session=sessionFor(market);
  const entry=marketData.get(key)??holdingMarketData({market,symbol,captured:dailyListings.get(key),positionClose:positionCloses.get(key),day:viewDay,session});
  return allowPrior||entry.quote?.session_date===session?entry.quote:null;
 };
 const pricedRows=liveRows.map(row=>{
  const market=row.market??'US';
  return capturedPriceRow(row,{close:closeFor(market,row.symbol),session:sessionFor(market)});
 });
 const personal=memberActionGroups(pricedRows,[...targets.values()],displayReports,isCurrent?journal?.watch??[]:[],journal?.events);
 const historyBySymbol=new Map(aiHistory?.listings.map(item=>[item.symbol,item]));
 const chatGptPrices=new Map(journal?.ai_chatgpt_prices?.map(item=>[item.symbol,item]));
 const researchReference=(market:string,symbol:string)=>{
  const verified=closeFor(market,symbol,true);
  const observed=market==='US'?aiCandidateObservation({close:closeFor(market,symbol),savedPrice:savedReferencePrice(symbol),
   savedRange:undefined,approved:undefined,history:undefined,expectedSession:marketSession,chatGpt:chatGptPrices.get(symbol)}).reference:null;
  const savedReference=verified&&(!observed||verified.session_date>=observed.date)
   ? {value:verified.value,date:verified.session_date,verified:true,chatGpt:false} : observed;
  return {verified,savedReference};
 };
 const previousCutoff=previousFocus?.day ? `${previousFocus.day}T18:00:00+08:00` : undefined;
 const personalListings=new Map([...personal.held,...personal.watch,...personal.sold].map(item=>[listingKey(item),item]));
 const activity=new Map(isCurrent?[...personalListings].map(([key,item])=>{
  const captured=dailyListings.get(key);
  const approved=item.market==='US'?approvedReports.get(item.symbol):undefined;
  const previous=item.market==='US'?previousReports.get(item.symbol):undefined;
  const checked=item.market==='US'?chatGptPrices.get(item.symbol)?.price:undefined;
  const price=approved?.price?.session_date===marketSession?approved?.price:checked;
  const change=dailyListingChanges({current:approved,previous,previousCutoff,positions:item.positions,close:closeFor(item.market,item.symbol),
   price,session:marketSession,filings:captured?.filings});
  const valuationReview=valuationReviewAction(valuations.get(key),viewDay,sessionFor(item.market),{
   held:item.positions.length>0,sold:Boolean(item.recentSale||item.target?.sold_on)
  });
  return [key,{...change,valuationReview,fresh:change.fresh||Boolean(valuationReview)}] as const;
 }):[]);
 const viewPositions=isCurrent?data.positions:snapshots.map(row=>({...row,market:row.market??'US'}));
 const lists={
  ...personal,
  sell:personal.held.filter(item=>item.sell||activity.get(listingKey(item))?.valuationReview==='reduce'),
  changes:[...personalListings.values()].filter(item=>{
   const change=activity.get(listingKey(item));
   return change?.fresh||change?.prior;
  }),
  ai:unheldAiCandidates(viewPositions,catalogue.candidates.ai),
  sp500:catalogue.candidates.sp500,
  space:catalogue.candidates.space
 };
 const heldListings=new Set(viewPositions.filter(row=>Number(row.quantity)>0).map(listingKey));
 if (heldListings.has('US:GOOG')) heldListings.add('US:GOOGL');
 const marketCandidates=new Map([...lists.sp500,...lists.space,...lists.ai].map(item=>[listingKey(item),item]));
 const evidence = new Map(data.evidence.map(item=>[listingKey(item),item]));
 const {matches,group:matchedGroup}=filterActionLists(lists,group,filter,market);
 const displayedGroup=matchedGroup as Group;
 const activeSection=sectionFor(displayedGroup);
 const searching=Boolean(filter.trim());
 const combinedWatch=displayedGroup==='watch'&&isCurrent;
 const activeMarketGroup=isMarketGroup(displayedGroup)?displayedGroup:null;
 const marketMatches=activeMarketGroup?matches[activeMarketGroup]:[];
 const marketObservations=new Map<string,ReturnType<typeof aiCandidateObservation>>(marketMatches.map(item=>{
  const key=listingKey(item);
  return [key,aiCandidateObservation({close:closeFor(item.market,item.symbol),savedPrice:savedReferencePrice(item.symbol),savedRange:savedPrices.get(item.symbol),
   approved:reports.get(item.symbol)??previousReports.get(item.symbol),expectedSession:marketSession,history:historyBySymbol.get(item.symbol),
   chatGpt:chatGptPrices.get(item.symbol)})] as const;
 }));
 const marketCoverage=new Map(marketGroups.map(key=>{
  const items=lists[key];
  const checked=journal&&selected===loadedSelection&&!error&&marketSession ? items.filter(item=>{
   if (closeFor(item.market,item.symbol)) return true;
   const saved=chatGptPrices.get(item.symbol);
   const research=reports.get(item.symbol);
   const sourceLinks=research?.sources?.filter(source=>source.kind==='market'&&source.date===marketSession);
   return hasCheckedResearchClose(saved?.price,marketSession,saved?.sources)||
    hasCheckedResearchClose(research?.price,marketSession,sourceLinks);
  }).length:null;
  return [key,{checked,total:items.length}] as const;
 }));
 const hasCurrentReport=approvedResearch.length>0;
 const valuationRun=valuationRunForDay(journal?.valuations,viewDay);
 const hasCurrentValuation=Boolean(valuationRun);
 const showingChanges=displayedGroup==='changes';
 const describe=(item:DecisionItem)=>{
  const key=listingKey(item);
  const web=isCurrent ? webReviews[key] : undefined;
  const facts=isCurrent ? evidence.get(key) : undefined;
  const captured=dailyListings.get(key);
  const filing=captured?.filings[0]??facts?.newerEarnings??(facts?.count7 ? facts.filings[0] : undefined);
  const row=item.positions.find(position=>position.state==='sell-threshold')??item.positions.find(position=>position.state==='buy-threshold')??item.positions.find(position=>position.state==='within-range');
  const change=activity.get(key);
  const options={group:showingChanges&&!item.positions.length&&(item.recentSale||item.target?.sold_on)?'sold':displayedGroup,held:item.positions.length>0};
  const research=showingChanges&&change?.prior&&item.research?.action==='data_gap'?previousReports.get(item.symbol):item.research;
  const previous=research?.research_day;
  const currentAction=listingAction({...options,research:previous?undefined:research,filing,web});
  const usePrevious=previous&&['pending','hold','watch'].includes(currentAction)&&web?.stance!=='adverse';
  const modelSignal=valuationAction(valuations.get(key),viewDay,sessionFor(item.market));
  const modelReview=valuationReviewAction(valuations.get(key),viewDay,sessionFor(item.market),{
   held:options.held,sold:Boolean(item.recentSale||item.target?.sold_on)
  })??(modelSignal==='wait'?(options.held?'hold':'watch'):null);
  const preferredAction=usePrevious?listingAction({...options,research}):currentAction;
  const signals=options.held?resolveHoldingSignals({researchAction:preferredAction,priorResearch:Boolean(usePrevious),valuationReview:modelReview})
   :{action:modelReview&&['pending','hold','watch'].includes(preferredAction)?modelReview:preferredAction,basis:'research' as const};
  return {item:{...item,research:previous&&!usePrevious?undefined:research},key,web,filing,...signals,preferredAction,modelReview,captured,decisionRow:row,change};
 };
 const shown=(activeMarketGroup?[]:matches[displayedGroup] as DecisionItem[])
  .map(describe).sort((a,b)=>boardPriority(a.action)-boardPriority(b.action)||a.item.symbol.localeCompare(b.item.symbol));
 const scopedUSListings=activeMarketGroup?marketMatches:shown.filter(({item})=>item.market==='US').map(({item})=>item);
 const coverage=new Map<string,ReturnType<typeof holdingDataCoverage>>(scopedUSListings.map(item=>{
  const key=listingKey(item), valuation=valuations.get(key);
  const reference=activeMarketGroup?marketObservations.get(key)?.reference:researchReference(item.market,item.symbol).savedReference;
  const quote=closeFor(item.market,item.symbol,true);
  const dates='positions' in item?item.positions.map((row:Row)=>row.price_date):[];
  return [key,holdingDataCoverage({quote,references:[reference?.date,...dates],valuation,valuationRun,day:viewDay,session:marketSession})] as const;
 }));
 const summarizeCoverage=(field:'close'|'levels')=>{
  const counts={current:0,reference:0,saved:0,missing:0};
  for (const item of coverage.values()) counts[item[field]]++;
  return counts;
 };
 const closeCoverage=summarizeCoverage('close');
 const valuationCoverage=summarizeCoverage('levels');
 const matchesDataFilter=(key:string)=>matchesHoldingDataFilter(coverage.get(key),dataFilter);
 const showOnlyChanges=isCurrent&&displayedGroup==='held'&&onlyChanges;
 const filteredRows=shown.filter(entry=>matchesDataFilter(entry.key)&&(!showOnlyChanges||entry.change?.fresh));
 const freshRows=shown.filter(entry=>entry.change?.fresh);
 const priorRows=shown.filter(entry=>entry.change?.prior&&!entry.change.fresh);
 const visibleSections=showingChanges
  ? [{key:'current',title:t('Current reviews','本期需檢視'),rows:freshRows},
     {key:'prior',title:t('Previous reviews','上期待複核'),rows:priorRows}]
  : [{key:'all',title:'',rows:filteredRows}];
 const decisions=journal?.events.filter(event=>event.action==='watch'||event.action==='skip')??[];
 const fills=isCurrent?journal?.events.filter(event=>event.action==='buy'||event.action==='sell')??[]:journal?.tradeFills??[];
 const recorded=isCurrent?journal?.events??[]:decisions;
 const latestEvents=new Map(recorded.slice().reverse().map(row=>[rowKey(row),row]));
 const dateTime=new Intl.DateTimeFormat(locale==='zh-hant'?'zh-TW':'en-GB',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const briefReport=journal?.day&&journal.brief?.research?.length
  ? {day:journal.day,session_date:journal.brief.session_date}:null;
 const reportForView=hasCurrentReport ? {day:viewDay,session_date:focus?.session_date}
  : matchesViewDay&&briefReport?.day===viewDay ? briefReport:null;
 const previousResearch=briefReport&&(!previousFocus||briefReport.day>previousFocus.day)?briefReport:previousFocus;
 const latestResearch=reportForView??(isCurrent?previousResearch:null);
 const benchmark=reports.get('SPY')?.price;
 const benchmarkPlan=dailyPricePlan(benchmark);
 const benchmarkMove=benchmarkPlan?.sessionChange??reports.get('SPY')?.session_move??null;

 useEffect(()=>{
  if(timeline)return;
  // The browser history entry keeps personal filters out of shared URLs and requests.
  const view=window.location.hash;
  const memo:JournalNavigationState={view,day:selected,expanded,marketOpen,filter,market,group,dataFilter,onlyChanges,open};
  window.history.replaceState({...window.history.state,portfolioJournal:memo},'');
 },[selected,timeline,expanded,marketOpen,filter,market,group,dataFilter,onlyChanges,open]);

 useEffect(()=>{
  if(timeline)return;
  const abort=new AbortController();
  fetch('/api/portfolio-journal?catalogue=1',{cache:'no-store',signal:abort.signal})
   .then(async response=>{if(!response.ok)throw Error();return response.json();})
   .then(next=>{
    if(!validMarketCatalogue(next))throw Error();
    if(!abort.signal.aborted){setStoredCatalogue(next);setCatalogueError(false);}
   })
   .catch(()=>{if(!abort.signal.aborted)setCatalogueError(true);});
  return ()=>abort.abort();
 },[refreshVersion,timeline]);

 useEffect(()=>{
  if(timeline)return;
  const abort=new AbortController();
  fetch(`/api/portfolio-journal${selected?'?'+new URLSearchParams({day:selected}):''}`,{cache:'no-store',signal:abort.signal})
   .then(async response=>{if(!response.ok)throw Error();return response.json();})
   .then(next=>{if(!abort.signal.aborted){setJournal(next);setLoadedSelection(selected);setError(false);}})
   .catch(()=>{if(!abort.signal.aborted){setError(true);if(!selected){setJournal(current=>current??{days:[],day:null,positions:[],brief:null,events:[]});setLoadedSelection(current=>current??'');}}});
  return ()=>abort.abort();
 },[selected,attempt,refreshVersion,today,timeline]);

 useEffect(()=>{
  if(initialDataFilter==='all'||focusedInitialFilter.current||selected!==loadedSelection) return;
  focusedInitialFilter.current=true;
  if(document.activeElement!==document.body&&document.activeElement!==document.documentElement) return;
  const target=dataFilterControl.current??journalRegion.current;
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'start'});
 },[initialDataFilter,loadedSelection,selected]);

 function showGroup(value:Group) {
  setGroup(value);setDataFilter('all');setOnlyChanges(false);setExpanded(false);setMarketOpen('');setEditing('');setNotice('');setOpen('');
 }

 function search(value:string) {
  setFilter(value);setMarket('');setDataFilter('all');setExpanded(false);setMarketOpen('');setEditing('');setOpen('');
 }

 async function changeWatch(symbol:string,add:boolean,goToWatch=true) {
  if (watchPending) return;
  setWatchPending(true);setWatchError('');setNotice('');
  try {
   const response=await fetch('/api/portfolio-journal',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({operation:'watch',symbol,add})});
   const result=await response.json();
   if (result.status==='limit') {setWatchError(t('Your plan’s watchlist is full.','已達方案的觀察檔數上限。'));return;}
   if (!response.ok||result.status!=='saved'||!Array.isArray(result.watch)) throw Error();
   window.dispatchEvent(new Event('qpl-member-news-scope-change'));
   setJournal(current=>current?{...current,watch:result.watch}:current);
   setAttempt(current=>current+1);
   if (add) {
    if(goToWatch){setWatchDraft('');search(symbol);setGroup('watch');setOpen(listingKey({market:watchMarket(symbol),symbol}));}
    setNotice(t(`${symbol} added to your watchlist.`,`已將 ${symbol} 加入觀察清單。`));
   } else {
    setNotice(t(`${symbol} removed from your watchlist.`,`已將 ${symbol} 移出觀察清單。`));
   }
  } catch {setWatchError(t('Could not update the watchlist. Check the ticker and try again.','無法更新清單。請檢查代號後重試。'));}
  finally {setWatchPending(false);}
 }

 function available(key:Group) {
  return (isCurrent||key!=='changes')&&(!searching||matches[key].length>0);
 }

 function sectionButton(label:string, groups:readonly Group[], count?:number) {
  const section=sectionFor(groups[0]);
  const selected=!timeline&&activeSection===section;
  const destination=selected?displayedGroup:section==='changes'?(isCurrent?'changes':undefined):groups.find(available);
  return <button className="portfolio-section-button" type="button" aria-pressed={selected}
    disabled={!destination} onClick={()=>{
     if(!destination||selected)return;
     showGroup(destination);
    }}>
    {label}{count!==undefined&&<span className="portfolio-section-count">{count}</span>}
   </button>;
 }

 function groupSelect(label:string, groups:readonly Group[]) {
  return <label className="portfolio-group-filter">
   <span>{label}</span>
   <select value={displayedGroup} onChange={event=>showGroup(event.target.value as Group)}>
    {groups.map(key=><option key={key} value={key} disabled={!available(key)}>{groupLabel(key)} · {matches[key].length}</option>)}
   </select>
  </label>;
 }

 function renderMarketCandidates(group:MarketGroup) {
  const watch=isCurrent?journal?.watch??[]:focus?.universe.filter(item=>item.watched).map(item=>item.symbol)??[];
  return <PortfolioMarketCandidates key={group} locale={locale} group={group} collection={catalogue.groups[group]}
   items={matches[group].filter(item=>matchesDataFilter(listingKey(item)))} observations={marketObservations}
   searching={searching} watch={watch} held={heldListings} open={marketOpen} onOpen={setMarketOpen}
   valuations={valuations} valuationDay={viewDay} valuationSession={marketSession} archiveDay={selected} onWatch={symbol=>void changeWatch(symbol,true,false)} pending={watchPending} watchAvailable={isCurrent&&!error}/>;
 }

 const allHistoryHref=memberHistoryHref(locale,typeof window==='undefined'?'':window.location.search);
 function followHistory(event:MouseEvent<HTMLAnchorElement>) {
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  onOpenHistory();
 }

 return <section ref={journalRegion} tabIndex={-1} className="panel panel-body portfolio-journal" aria-label={t('Action lists','行動清單')}>
  {journal&&selected===loadedSelection&&<nav className="portfolio-section-nav" aria-label={t('Portfolio views','投資清單分類')}>
   {sectionButton(groupLabel('changes'),['changes'])}
   {sectionButton(t('Review holdings','持倉檢視'),holdingsGroups,matches.held.length)}
   {sectionButton(groupLabel('watch'),['watch'],matches.watch.length)}
   {sectionButton(t('Market research','市場研究'),discoveryGroups)}
   <a className="portfolio-section-button" href={allHistoryHref} onClick={followHistory}>{t('History','歷史紀錄')}</a>
  </nav>}
  {archive&&timeline?<PortfolioTimeline locale={locale} today={today} month={archive.month} kind={archive.kind}
   refreshVersion={refreshVersion} onSelect={onOpenHistory} onKind={onHistoryKind} onMonth={onHistoryMonth}/>:<>
  {archive&&<div className="portfolio-timeline-header">
   <h2>{t('Saved records','當日已存紀錄')} <time dateTime={selected}>{selected}</time></h2>
   <a className="btn" href={allHistoryHref} onClick={followHistory}>{t('Back to the timeline','返回歷史時間線')}</a>
  </div>}
  {journal&&selected===loadedSelection&&activeSection==='market'&&<nav className="portfolio-market-tabs" aria-label={t('Market category','市場分類')}>
   {discoveryGroups.map(key=>{
    const counts=isMarketGroup(key)?marketCoverage.get(key):null;
    return <button key={key} type="button" className="portfolio-market-tab" aria-pressed={displayedGroup===key} disabled={!available(key)} onClick={()=>showGroup(key)}>
     {groupLabel(key)} <small>{counts
      ? counts.checked===null ? t(`${counts.total} listings`,`${counts.total} 檔`)
       : t(`${counts.checked}/${counts.total} with close sources`,`${counts.checked}／${counts.total} 有收盤價來源`)
      : matches[key].length}</small>
    </button>;
   })}
  </nav>}
  <div className="portfolio-action-toolbar">
   <div className="portfolio-action-context">
    {!activeMarketGroup&&<>{!showingChanges&&<strong>{combinedWatch?t(`${shown.length} watched`,`共 ${shown.length} 檔`):t(`${shown.length} listings`,`共 ${shown.length} 檔`)}</strong>}
       {isCurrent&&displayedGroup!=='sector'&&<>
        <span className={`portfolio-period-count ${freshRows.length?'current':''}`}>{freshRows.length||hasCurrentReport||hasCurrentValuation
         ?t(`${freshRows.length} for review this period`,`本期待檢視 ${freshRows.length} 檔`)
         :t('Current research pending','本期研究待更新')}</span>
        <span className={`portfolio-period-count ${priorRows.length?'prior':''}`}>{t(`${priorRows.length} previous reviews`,`上期待複核 ${priorRows.length} 檔`)}</span>
       </>}</>}
    {coverage.size>0&&!showingChanges&&journal&&selected===loadedSelection&&<>
     <span className="portfolio-market-coverage"><strong>{t(...holdingCloseLabels.current)} {closeCoverage.current}/{coverage.size}</strong>
      {' · '}{t(`${closeCoverage.reference} same-session references · ${closeCoverage.saved} older · ${closeCoverage.missing} missing`,
       `同交易日參考 ${closeCoverage.reference} · 舊價 ${closeCoverage.saved} · 無價 ${closeCoverage.missing}`)}</span>
     <span className="portfolio-market-coverage"><strong>{t(...holdingValuationLabels.current)} {valuationCoverage.current}/{coverage.size}</strong>
      {' · '}{t(`${valuationCoverage.reference} awaiting completion · ${valuationCoverage.saved} prior · ${valuationCoverage.missing} missing`,
       `有模型待補 ${valuationCoverage.reference} · 上期 ${valuationCoverage.saved} · 無估值 ${valuationCoverage.missing}`)}</span>
    </>}
   </div>
   <div className="portfolio-action-filters">
    {journal&&selected===loadedSelection&&activeSection==='holdings'&&groupSelect(t('Holding view','持倉篩選'),holdingsGroups)}
    {journal&&selected===loadedSelection&&isCurrent&&displayedGroup==='held'&&<button className="btn portfolio-only-changes" type="button" aria-pressed={onlyChanges} onClick={()=>{
     setOnlyChanges(current=>!current);setExpanded(false);setOpen('');setEditing('');
    }}>{t('Only changes','只看變化')}</button>}
    {(coverage.size>0||dataFilter!=='all')&&!showingChanges&&journal&&selected===loadedSelection&&<label className="portfolio-group-filter">
     <span>{t('U.S. data','美股資料')}</span>
     <select ref={dataFilterControl} value={dataFilter} onChange={event=>{setDataFilter(event.target.value as DataFilter);setOpen('');setMarketOpen('');setEditing('');setExpanded(false);}}>
      <option value="all">{t('All listings','全部標的')}</option>
      <option value="close">{t(`Missing this session’s close · ${coverage.size-closeCoverage.current}`,`待補本交易日收盤價 · ${coverage.size-closeCoverage.current}`)}</option>
      <option value="valuation">{t(`Awaiting this period’s valuation · ${coverage.size-valuationCoverage.current}`,`待本期估值 · ${coverage.size-valuationCoverage.current}`)}</option>
     </select>
    </label>}
    <input ref={searchInput} aria-label={t('Find a ticker across all lists','搜尋所有清單的標的')} type="search"
     placeholder={t('Find ticker','搜尋代號')} value={filter} onChange={event=>search(event.target.value)}/>
    {searching&&<button className="text-link portfolio-clear-search" type="button" onClick={()=>{search('');searchInput.current?.focus();}}>
     {t('Clear search','清除搜尋')}</button>}
    {!archive&&!!journal?.days.length && <label className="portfolio-group-filter">
     <span>{t('Research date','研究日期')}</span>
     <select value="" onChange={event=>{if(event.target.value)onOpenHistory(event.target.value);}}>
      <option value="">{t('Today · current lists','今天 · 目前清單')}</option>
      {journal.days.map(row=><option key={row.day} value={row.day}>{row.day}{row.day===today?t(' · Snapshot',' · 快照'):''}</option>)}
     </select>
    </label>}
    {journal&&selected===loadedSelection&&isCurrent&&renderNews&&<button className="btn" type="button" aria-controls="portfolio-daily-news" onClick={()=>{
     const section=newsSection.current;
     if (!section) return;
     section.open=true;
     section.querySelector('summary')?.focus({preventScroll:true});
     section.scrollIntoView({block:'start'});
    }}>{t('Related news','相關新聞')} <span aria-hidden="true">↓</span></button>}
   </div>
  </div>
  {journal&&selected===loadedSelection&&<dl className="portfolio-research-dates">
   <div><dt>{t('Research date · Taipei','研究日期（台北）')}</dt><dd><time dateTime={viewDay}>{viewDay}</time></dd></div>
   <div><dt>{t('U.S. session used in saved research','已存研究採用的美股交易日')}</dt><dd>{latestResearch?.session_date
    ? <time dateTime={latestResearch.session_date}>{latestResearch.session_date}</time>:t('Awaiting research','待研究')}</dd></div>
   <div><dt>{isCurrent?t('Latest saved research','最近完成並儲存的研究'):t('Saved research for this date','該日已存研究')}</dt><dd>{latestResearch
    ? <time dateTime={latestResearch.day}>{latestResearch.day}</time>:t('Awaiting a saved update','待入庫')}</dd></div>
   {marketSession&&marketSession!==latestResearch?.session_date&&<div><dt>{t('Target U.S. session','本期目標美股交易日')}</dt>
    <dd><time dateTime={marketSession}>{marketSession}</time></dd></div>}
   {taiwanSession&&<div><dt>{t('Target Taiwan session','本期目標台股交易日')}</dt>
    <dd><time dateTime={taiwanSession}>{taiwanSession}</time></dd></div>}
  </dl>}
  {archive&&journal&&selected===loadedSelection&&<>
   <details className="portfolio-journal-details" open>
    <summary>{t('Fills by execution date','買賣成交（按成交日）')}{journal.tradeStatus==='available'&&` · ${fills.length}`}</summary>
    {journal.tradeStatus!=='available'
     ? <p role="status">{t('Could not load fills for this date.','暫時無法讀取這一天的成交。')}{' '}
      <button className="btn" type="button" onClick={()=>setAttempt(value=>value+1)}>{t('Retry','重試')}</button></p>
     : fills.length?<RecordedEvents locale={locale} dateTime={dateTime} events={fills}/>
      :<p className="portfolio-muted">{t('No fills are recorded for this trade date.','這個成交日沒有已記錄的買賣。')}</p>}
   </details>
   {journal.day!==selected&&<p className="portfolio-muted">{t('No holdings snapshot was saved for this date.','這一天沒有已存的持倉快照。')}</p>}
  </>}
  {journal&&selected===loadedSelection&&<>
   {isCurrent&&!reportForView&&<p className="portfolio-continuity-note">{t('Current action research is pending.','本期行動研究待更新。')}</p>}
   {valuationRun?<PortfolioValuationReceipt locale={locale} valuations={journal.valuations} day={viewDay}/>
    :journal.valuationStatus&&<p className="portfolio-continuity-note">
     <PortfolioValuationPending locale={locale} day={viewDay} expectedSession={marketSession} availability={journal.valuationStatus}/>
    </p>}
  </>}
  {error && <p className="portfolio-message error" role="alert">{t('Saved research and watchlist could not be loaded.','無法讀取已存研究與觀察清單。')} <button className="btn" onClick={()=>{setError(false);setAttempt(current=>current+1);}}>{t('Retry','重試')}</button></p>}
  {!journal||selected!==loadedSelection ? (!error&&<p role="status">{t('Loading action lists…','正在讀取行動清單…')}</p>)
   : <>

    {combinedWatch&&<div className="portfolio-watch-section-head">
     {!error&&<form className="portfolio-watch-add" onSubmit={event=>{event.preventDefault();void changeWatch(watchDraft.trim().toUpperCase(),true);}}>
     <label className="portfolio-filter">
      <input aria-label={t('Ticker to add','新增觀察代號')} maxLength={12} placeholder={t('Ticker to add','輸入代號')} required pattern="[A-Za-z0-9][A-Za-z0-9.\-]{0,11}" value={watchDraft} onChange={event=>setWatchDraft(event.target.value)}/>
     </label>
     <button className="btn" disabled={watchPending}>{t('Add to watchlist','加入觀察')}</button>
    </form>}
    </div>}
    {watchError&&<p className="portfolio-message error" role="alert">{watchError}</p>}
    {notice&&<p className="portfolio-message" role="status">{notice}</p>}
    {activeMarketGroup?<>{catalogueError&&<p className="portfolio-muted" role="status">{storedCatalogue?t('Showing the last loaded database catalogue.','資料庫清單待更新，正在顯示上次載入的版本。')
      :t('Using the published backup catalogue while database access is unavailable.','資料庫清單暫時無法讀取，正在顯示已發布的備份。')}</p>}
     {renderMarketCandidates(activeMarketGroup)}</>
    :(showingChanges?shown:filteredRows).length ? visibleSections.map(({key:sectionKey,title,rows})=>rows.length>0&&<Fragment key={sectionKey}>
     {title&&<h2 className={`portfolio-change-heading ${sectionKey}`}>{title} <small>{rows.length}</small></h2>}
     <ul className="portfolio-journal-rows portfolio-compact-rows" aria-label={title||undefined}>
     {(expanded||showingChanges?rows:rows.slice(0,pageSize)).map(({item,key,web,filing,action,basis,preferredAction,modelReview,captured,decisionRow,change})=>{
      const {symbol,market,research,target,positions}=item;
      const listingSession=sessionFor(market);
      const valuation=valuations.get(key);
      const approvedPrice=market==='US'?approvedReports.get(symbol)?.price:null;
      const savedPrice=market==='US'?savedPrices.get(symbol):null;
      const checked=market==='US'?chatGptPrices.get(symbol):undefined;
      const first=decisionRow??positions.find(row=>row.reference_price!=null&&row.state!=='stale-price')??positions[0];
      const {verified,savedReference}=researchReference(market,symbol);
      const useSavedClose=savedReference&&(!first?.price_date||savedReference.date>=first.price_date);
      const reference=useSavedClose?savedReference.value:first?.reference_price??null;
      const date=useSavedClose?savedReference.date:first?.price_date??null;
      const priceLabel=useSavedClose&&savedReference.verified&&verified?(verified.source==='valuation-research'?t('Valuation evidence','估值行情來源'):verified.source)
       :useSavedClose&&savedReference.chatGpt?t('ChatGPT research reference','ChatGPT 查核參考價')
       :useSavedClose||first?.price_source==='daily-research'?t('Saved research reference','已存研究參考價')
       :first?.price_source?t('Market reference','行情參考價'):t('Manual reference','手動參考價');
      const referenceIsOld=Boolean(listingSession&&date&&date<listingSession);
      const priceStatus=referenceIsOld?'saved':date&&date===listingSession?useSavedClose&&savedReference.verified?'current':'reference':null;
      const valuationStatus=coverage.get(key)?.levels;
      const rangeCutoff=marketSession&&marketSession<viewDay?marketSession:viewDay;
      const price=market==='US'?savedPortfolioPriceRange([approvedPrice,checked?.price,research?.price,savedPrice],rangeCutoff,verified):undefined;
      const plan=dailyPricePlan(price);
      const summary=locale==='zh-hant'?captured?.ai?.zh:captured?.ai?.en;
      const update=evidenceReview(locale,{action,held:positions.length>0,research,filing,web,summary});
      const headline=change?.update??update?.source??filing??web?.events?.[0]??research?.sources.find(source=>source.kind==='news'||source.kind==='filing'||source.kind==='issuer')??valuation?.evidence.find(source=>source.kind==='issuer'||source.kind==='filing'||source.kind==='news');
      const mainReason=positionReviewReason(action,research);
      const watchedHoldingNext=displayedGroup==='watch'&&action==='hold'&&mainReason?.kind==='research'&&!research?.evidence_next
       ?watchReviewCondition(locale,item,action,marketCandidates.get(key)):'';
      const checkNext=update?.next||watchedHoldingNext||mainReason?.next||
       t('Check the next earnings release or company announcement.','看下一次財報或公司公告是否出現值得重評的變化。');
      const signalMeaning=summary??(web?.status==='web-reviewed'?web.findings:null)??(mainReason||update?null:research?.reason);
      const readyToExpand=open===key;
      const move=plan?.sessionChange??research?.session_move??null;
      const rule=positions.length===1?positions[0]:null;
      const sold=!positions.length&&Boolean(item.recentSale||target?.sold_on);
      const buyPaused=['evidence','exit','reduce'].includes(action);
      const conflict=basis==='conflict';
      const watchCriteria=displayedGroup==='watch'||showingChanges&&item.isWatched
       ?watchReviewCondition(locale,item,action,marketCandidates.get(key)):'';
      const reason=update?.why??(mainReason?.kind==='research'?mainReason.text
       :research?.main_reason||research?.evidence_reason||research?.reason||watchCriteria||(valuation?.status==='ready'?(locale==='zh-hant'?valuation.summary.zh:valuation.summary.en):''));
      const changeTitle=change?.changedAction?t('Research assessment changed','研究判斷改變')
        :change?.update?t('New company information','有新的公司消息')
         :change?.zone?t('Entered the previous observation zone','進入上期觀察區')
          :change?.valuationReview?t('Research price condition reached','已達研究價位條件')
           :change?.move!=null&&Math.abs(change.move)>=notableCloseMove-1e-8?t('Notable closing move','收盤有較大變動'):'';
      const priceChange=change?.move==null?'':change.comparison==='session'
       ?t(`Close vs previous session ${percent(change.move)}`,`較前一交易日 ${percent(change.move)}`)
       :t(`Close vs previous research ${percent(change.move)}`,`較上期參考價 ${percent(change.move)}`);
      const personalAlert=change?.threshold??(
       decisionRow?.state==='sell-threshold'&&decisionRow.sell_at_or_above!==null?{kind:'sell',level:decisionRow.sell_at_or_above}
        :decisionRow?.state==='buy-threshold'&&decisionRow.buy_at_or_below!==null?{kind:'buy',level:decisionRow.buy_at_or_below}:null);
      const personalAlertLabel=personalAlert
       ? personalAlert.kind==='sell'?t('Personal reduce alert reached','已達個人減碼提醒價'):t('Personal add alert reached','已達個人加碼提醒價')
       : '';
      const valuationSummary=valuation?(locale==='zh-hant'?valuation.summary.zh:valuation.summary.en):'';
      const directionalReview=positions.length>0&&(action==='add'||action==='reduce');
      const quickSummary=reason||valuationSummary||change?.update?.title||signalMeaning;
      const actionCondition=action==='add'?(research?.entry_condition||research?.condition||checkNext)
       :action==='reduce'?(research?.reduce_condition||research?.condition||checkNext)
        :action==='exit'?(research?.exit_condition||research?.condition||checkNext)
         :(research?.condition||watchCriteria||checkNext);
      const invalidation=research?.exit_condition||(
       conflict?t('Resolve the conflicting research and model signals before acting.','先釐清研究與模型訊號衝突，再採取動作。')
        :referenceIsOld?t('Refresh the reference price before using any saved threshold.','先更新參考價，再使用已存門檻。')
         :buyPaused?t('Do not add while the evidence or exit review remains unresolved.','證據或退出檢視未釐清前，不執行加碼。')
          :t('Reassess if the official evidence, valuation range or risk case changes.','若正式證據、估值區間或風險情境改變，需重新評估。'));
      const evidenceState=conflict?t('Conflicting signals','訊號衝突')
       :headline?t('Official or research evidence linked','已連結正式／研究證據')
        :t('Evidence link pending','證據連結待補');
      const dataState=reference===null?t('Reference price pending','參考價待補')
       :referenceIsOld?t('Previous reference — refresh required','上期參考價——需更新')
        :priceStatus==='current'?t('Current verified close','本期已驗證收盤')
         :t('Saved reference — verify before acting','已存參考價——行動前需複核');
      const period=change?.fresh?'current':research?.research_day?'prior':null;

      return <li key={key} className={`portfolio-decision-item${period?` portfolio-row-${period}`:''}`}>
       <div className="portfolio-listing-grid">
        <div className="portfolio-listing-identity"><strong>{symbol}</strong><small>{target?.sector?t(...sectorText[target.sector]):market}
         {rule?` · ${rule.quantity} ${t('shares','股')}`:positions.length?` · ${positions.length} ${t('positions','筆持倉')}`:''}</small>
         {item.recentSale&&<small>{t('Sold','已賣出')} {item.recentSale.execution_date} · {money(Number(item.recentSale.execution_price))}</small>}
        </div>
        <div className="portfolio-listing-status"><span className={`portfolio-action-pill ${action}`}>{conflict?t(...conflictingSignalCopy)
         :basis==='previous'?t('Review prior research','上期待複核'):update?.label??t(...actionCopy[action])}</span>
         {changeTitle&&<small className="portfolio-listing-period"><span className="portfolio-period-tag current">{t('This period','本期變化')}</span><span>{changeTitle}</span></small>}
         {conflict&&<HoldingSignalEvidence locale={locale} day={viewDay} researchDay={research?.research_day??(research?viewDay:null)}
          researchAction={preferredAction} valuation={valuation} modelAction={modelReview}/>}
         {!conflict&&research?.research_day&&<small className="portfolio-listing-period"><span className="portfolio-period-tag previous">{change?.prior&&!change.fresh
          ?t('Previous review','上期待複核'):t('Previous research','上期研究')}</span><time dateTime={research.research_day}>{research.research_day}</time></small>}
        </div>
        <div className={`portfolio-action-price${referenceIsOld?' previous':''}`}><strong>{reference===null?t('Price pending','待補價格'):money(reference,market)}</strong>
         {reference!==null&&<small>{date?<time dateTime={date}>{date}</time>:'—'}{' · '}
          {priceStatus&&<>{t(...holdingCloseLabels[priceStatus])}{' · '}</>}{priceLabel}
          {!referenceIsOld&&first?.state==='stale-price'&&!useSavedClose&&` · ${t('Update pending','新價待更新')}`}</small>}
         {priceChange&&<small>{priceChange}</small>}
        </div>
        <div className="portfolio-quick-thresholds">
         {valuationStatus&&<small>{t(...holdingValuationLabels[valuationStatus])}</small>}
         <PortfolioValuationSummary locale={locale} valuation={valuation} day={viewDay} expectedSession={listingSession}
          held={positions.length>0} sold={sold} buyPaused={buyPaused} signalConflict={conflict}
          fallback={{price,condition:update?.next||mainReason?.next||research?.condition,researchDay:research?.research_day??(research?viewDay:null)}}/>
         {personalAlert?<small>{personalAlertLabel} · {money(personalAlert.level,market)}
          {priceStatus==='reference'&&` · ${t('based on a reference price','依參考價')}`}</small>
         :rule&&(rule.buy_at_or_below!==null||rule.sell_at_or_above!==null)&&<small>
          {t('Personal alerts','個人提醒價')}{rule.buy_at_or_below!==null&&` · ≤ ${money(rule.buy_at_or_below,market)}`}
          {rule.sell_at_or_above!==null&&` · ≥ ${money(rule.sell_at_or_above,market)}`}
         </small>}
         {positions.length>1&&positions.some(row=>row.buy_at_or_below!==null||row.sell_at_or_above!==null)&&<small>{t('Personal alerts by account','展開看各帳戶的提醒價')}</small>}
        </div>
        <button className="btn portfolio-action-expand" type="button" aria-expanded={readyToExpand}
         aria-label={readyToExpand?t(`Close ${symbol} details`,`收合 ${symbol} 的詳細分析`):t(`Details for ${symbol}`,`查看 ${symbol} 的詳細分析`)}
         onClick={()=>{setOpen(readyToExpand?'':key);setEditing('');}}>{readyToExpand?t('Close','收合'):t('Details','看分析')}</button>
        {!readyToExpand&&quickSummary&&<p className="portfolio-watch-condition portfolio-scan-summary">
         <strong>{t('Main reason','主要原因')}</strong> {change?.update?.url&&quickSummary===change.update.title
          ?<PortfolioEvidenceLink className="text-link" url={change.update.url} arrow>{quickSummary}</PortfolioEvidenceLink>
          : firstSentence(quickSummary)}
        </p>}
       </div>
       {readyToExpand&&(mainReason||update||reason)&&<div className="portfolio-watch-condition portfolio-decision-summary">
        <strong>{directionalReview?t('Main reason','主要原因'):t('Research notes','研究說明')}</strong>
        <div className="portfolio-decision-summary-copy">
         <p>{reason||t('Research basis pending.','研究依據待補。')}</p>
         <p><strong>{t('Watch next','接下來看')}</strong> {mainReason||update?checkNext:research?.condition||watchCriteria||checkNext}</p>
        </div>
       </div>}
       {readyToExpand&&<div className="portfolio-action-details">
        <section className="portfolio-action-audit" aria-label={t(`Expanded action review for ${symbol}`,`${symbol} Action 完整檢查`)}>
         <div><span>{t('Research state','研究狀態')}</span><strong>{conflict?t(...conflictingSignalCopy):update?.label??t(...actionCopy[action])}</strong><small>{basis==='previous'?t('Previous assessment pending refresh','上期判斷待更新'):t('Current available assessment','目前可用判斷')}</small></div>
         <div><span>{t('Evidence status','證據狀態')}</span><strong>{evidenceState}</strong><small>{headline?`${headline.date} · ${headline.title}`:t('No qualifying official evidence link is attached.','尚未附上符合條件的正式證據連結。')}</small></div>
         <div><span>{t('Data freshness','資料新鮮度')}</span><strong>{dataState}</strong><small>{date||t('No verified date','無已驗證日期')} · {priceLabel}</small></div>
         <div><span>{t('Condition before action','行動前條件')}</span><strong>{actionCondition}</strong><small>{t('A condition is a review trigger, not an automatic order.','條件只代表重新檢視觸發，不是自動下單。')}</small></div>
         <div><span>{t('Invalidation / risk','失效／風險')}</span><strong>{invalidation}</strong><small>{buyPaused?t('Adding is paused by the present evidence state.','目前證據狀態下暫停加碼。'):t('Recheck against the next official source.','需以後續正式來源再次核對。')}</small></div>
         <div><span>{t('Next verification','下一次驗證')}</span><strong>{checkNext}</strong><small>{t('Keep the source date, market session and research version aligned.','同步核對來源日期、交易日與研究版本。')}</small></div>
        </section>
        <PortfolioValuationDetail locale={locale} valuation={valuation} day={viewDay} expectedSession={listingSession} market={market} symbol={symbol}
         held={positions.length>0} sold={sold} buyPaused={buyPaused} signalConflict={conflict} historical={viewDay!==today}/>
        <PortfolioChartDisclosure key={key} locale={locale} symbol={symbol} market={market} through={selected||undefined}/>
        {(signalMeaning||headline||move!==null||first?.state==='stale-price')&&<div className="portfolio-action-row-notes">
         {signalMeaning&&<p>{signalMeaning}</p>}
         {headline&&<small>{headline.date} · <PortfolioEvidenceLink className="text-link" url={headline.url} arrow>{headline.title}</PortfolioEvidenceLink></small>}
         {move!==null&&<small>{t('Daily move','單日漲跌')} {percent(move)}
          {displayedGroup==='sector'&&benchmarkMove!==null&&` · SPY ${move>=benchmarkMove?'+':''}${(move-benchmarkMove).toFixed(2)} pp`}</small>}
         {first?.state==='stale-price'&&!price&&<small>{t('Reference is out of date','參考價待更新')}</small>}
        </div>}
       {positions.map(row=>{
        const key=rowKey(row), decision=latestEvents.get(key);
        const change=row.earlier_reference&&row.reference_price!==null?100*(row.reference_price/row.earlier_reference-1):null;
        return <div className="portfolio-broker-action" key={key}>
         <div><strong>{row.account} · {row.quantity} {t('shares','股')}</strong>
          <small>{t(...stateLabels[row.state])} · {row.reference_price===null?t('Reference price pending','參考價待補'):`${money(row.reference_price,row.market)} · ${row.price_date}`}</small>
          {(row.buy_at_or_below!==null||row.sell_at_or_above!==null)&&<small>{t('Personal alerts','個人提醒價')}
           {row.buy_at_or_below!==null&&` · ${t('Add ≤','加碼 ≤')} ${money(row.buy_at_or_below,row.market)}`}
           {row.sell_at_or_above!==null&&` · ${t('Trim ≥','減碼 ≥')} ${money(row.sell_at_or_above,row.market)}`}</small>}
          {change!==null&&<small>{t('Reference price move','參考價變動')} {percent(change)} · {row.earlier_date} → {row.price_date}</small>}
         </div>
         <div>{decision&&<small>{t(...eventLabels[decision.action])}</small>}
          {row.recordable&&<button className="text-link" type="button" aria-expanded={editing===key} aria-label={t(`Record a buy, sell or decision for ${symbol}`,`記錄 ${symbol} 的買賣或決定`)}
           onClick={()=>{setEditing(editing===key?'':key);setNotice('');}}>{editing===key?t('Close form','收合'):t('Record a trade or decision','記錄買賣／決定')}</button>}
         </div>
         {editing===key&&day&&<ActionEntry key={`${day.day}:${key}`} locale={locale} row={row} day={day.day}
          onSaved={()=>{setEditing('');setNotice(t('Action recorded.','行動已記錄。'));setAttempt(current=>current+1);}}/>}
        </div>;
       })}
        <AssetPlan locale={locale} item={item} captured={captured} expected={listingSession}
         price={price} priceSources={checked?.price===price||savedReference?.chatGpt?checked?.sources:undefined}/>
        {isCurrent&&(positions.length||item.isWatched||item.target?.watched)?<details className="portfolio-journal-research">
         <summary>{t('Open ChatGPT research','開啟 ChatGPT 研究')}</summary>
         {renderResearch(item,first)}
        </details>:null}
        {isCurrent&&displayedGroup==='watch'&&item.isWatched&&!error&&<div><button className="text-link" type="button" disabled={watchPending}
         onClick={()=>void changeWatch(symbol,false)}>{t('Remove from watchlist','移出觀察清單')}</button></div>}
       </div>}
      </li>;
     })}
    </ul></Fragment>) : <p className="portfolio-empty">{showingChanges?
     (hasCurrentReport||hasCurrentValuation)?t('No current or prior reviews meet the conditions.','本期與上期均無符合條件的檢視項目。')
      :t('The latest research is pending. No qualifying changes or previous reviews are available yet.','新一期研究待更新，目前無符合條件的變化或上期待複核項目。')
     :showOnlyChanges?t('No holdings match the current change filters.','沒有符合本期變化篩選條件的持倉。')
     :dataFilter!=='all'&&!error?(coverage.size
      ? dataFilter==='close'?t('All U.S. listings in this view have a close for that session.','此清單的美股都已有同交易日收盤價。')
        :t('All U.S. listings in this view have a current valuation.','此清單的美股都已有本期估值。')
      :t('There are no U.S. listings in this view.','此清單沒有美股標的。'))
     :searching?combinedWatch?t('No matches on your personal watchlist.','個人觀察沒有符合的代號。'):t('No matching tickers.','找不到符合的代號。'):displayedGroup==='sell'
     ?t('No holdings currently meet the saved review criteria.','當日沒有符合已存減碼或賣出檢視條件的持倉。')
     :displayedGroup==='sold'?t('No completed exits in the captured window. Report fills from the holding row.','目前沒有符合範圍的賣後追蹤。券商成交可從持倉列記錄。')
      :displayedGroup==='watch'?t('Add a ticker above to start tracking it.','從上方輸入代號即可開始觀察。'):t('No entries in this list.','此清單目前沒有標的。')}</p>}
    {!showingChanges&&filteredRows.length>pageSize&&<button className="text-link" type="button" onClick={()=>setExpanded(!expanded)}>{expanded?t('Show fewer','收合清單'):t(`Show all ${filteredRows.length} tickers`,`顯示全部 ${filteredRows.length} 檔`)}</button>}
    {isCurrent&&renderNews&&<details id="portfolio-daily-news" ref={newsSection} className="portfolio-journal-details portfolio-journal-news">
     <summary>{t('Related news and filings','相關新聞與公告')}</summary>
     {renderNews({scope:activeSection==='watch'?'watch':activeSection==='holdings'?'held':undefined,market,q:market?filter:''})}
    </details>}
    {showingChanges&&<details className="portfolio-change-rules">
     <summary>{t('How are changes selected?','變化怎麼判定？')}</summary>
     <p>{t(`Your holdings, personal watchlist and after-sale list appear once per ticker. We flag a newly reached personal threshold, a change in saved assessment, new company evidence, entry into a previous observation zone, or a verified close move of at least ${notableCloseMove}%. Previous reviews are shown while a new assessment is pending.`,
      `持倉、個人觀察和賣後追蹤以代號去重。清單會提示新觸及的個人門檻、研究判斷改變、新的公司資料、進入上期觀察區，或已核對收盤變動達 ${notableCloseMove}%。新判斷待更新時，仍可查看上一期的重點複核。`)}</p>
    </details>}
    {!activeMarketGroup&&<><details className="portfolio-journal-details">
     <summary>{isCurrent?t('Recorded buys, sells and decisions','已記錄的買賣與決定'):t('Recorded decisions','已記錄的個人決定')}
      {' · '}{recorded.length}{isCurrent&&<> · {t('Fills','成交')} {fills.length}</>}</summary>
     {recorded.length?<RecordedEvents locale={locale} dateTime={dateTime} events={recorded}/>:<p className="portfolio-muted">{isCurrent
      ?t('Record a buy, sell, or decision on a holding row.','可從持倉列記錄買進、賣出或你的決定。')
      :t('No personal decisions are recorded on this date.','這一天沒有已記錄的個人決定。')}</p>}
    </details>
    <details className="portfolio-journal-details">
     <summary>{t('Selected research summary','所選日期的研究摘要')}</summary>
     <p className="portfolio-brief-summary">{focus?.summary??journal.brief?.summary??previousFocus?.summary??t('The daily brief for this date is pending.','此日 ChatGPT 摘要待更新。')}</p>
     {day&&<p className="portfolio-muted">{t('Captured at','快照時間')} <time dateTime={day.captured_at}>{dateTime.format(new Date(day.captured_at))}</time></p>}
     <a className="text-link" href={allHistoryHref} onClick={followHistory}>{t('Browse history','查看歷史紀錄')}</a>
    </details></>}
   </>}
  </>}
 </section>;
}
