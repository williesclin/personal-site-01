'use client';

import {useEffect, useId, useState, type ReactNode} from 'react';
import {actionHref} from './portfolio-action-view.mjs';
import {ETFS} from './etf-catalog.mjs';
import {portfolioDate} from './portfolio.mjs';
import {outlookPeriod} from './portfolio-outlook-period.mjs';
import {outlookSelectionHref, readOutlookSelection} from './portfolio-outlook-query.mjs';
import {memberDashboardCopy} from './member-dashboard-i18n.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';
import {bilingualWorkspaceLocale,memberPublicHref} from './workspace-locale.mjs';
import './portfolio-outlook.css';

type Localized = {en: string; zh: string};
type Market = 'US' | 'TW' | 'JP' | 'KR' | 'EU';
export type OutlookScope = 'mine' | 'all' | 'US' | 'TW';
type Horizon = 'today' | 'ten' | 'month';
type OutlookSelection = ReturnType<typeof readOutlookSelection>;
type Listing = {market: string; symbol: string};
type Publisher = {id: string; name: string; url: string};
type OutlookSource = Publisher & {
 market: 'US' | 'TW'; status: 'ok' | 'unavailable'; checkedAt: string; lastSuccessAt: string | null;
};
type Scenario = {
 version: string; base: Localized; upside: Localized; downside: Localized;
 watch: Localized; invalidation: Localized; followThrough: Localized;
};
type OutlookEvent = {
 id: string; market: 'US' | 'TW'; kind: 'inflation' | 'labor' | 'policy' | 'growth' | 'trade';
 title: Localized; period?: string | null; localDate: string; startsAt: string | null; timeZone: string;
 status: 'scheduled' | 'time-tbd' | 'released' | 'rescheduled' | 'cancelled';
 source: Publisher; prior?: string | null; actual?: string | null; scenario?: Scenario | null;
 previousLocalDate?: string | null; previousStartsAt?: string | null; sourceUnconfirmed?: true;
};
type Snapshot = {day: string; events: OutlookEvent[]; sources: OutlookSource[]; availableDays: string[]};
type CalendarState = {key: string; data: Snapshot} | {key: string; error: true};

const marketLabels: Record<Market, Localized> = {
 US: {en: 'United States', zh: '美國'}, TW: {en: 'Taiwan', zh: '台灣'},
 JP: {en: 'Japan', zh: '日本'}, KR: {en: 'South Korea', zh: '韓國'}, EU: {en: 'Europe', zh: '歐洲'},
};
const benchmarks: Record<Market, Localized> = {
 US: {en: 'S&P 500', zh: 'S&P 500'}, TW: {en: 'TAIEX', zh: '台灣加權指數'},
 JP: {en: 'Nikkei 225', zh: '日經 225'}, KR: {en: 'KOSPI', zh: 'KOSPI'},
 EU: {en: 'STOXX Europe 600', zh: 'STOXX Europe 600'},
};
const categoryLabels: Record<OutlookEvent['kind'], Localized> = {
 inflation: {en: 'Prices', zh: '物價'}, labor: {en: 'Employment', zh: '就業'},
 policy: {en: 'Central bank', zh: '央行'}, growth: {en: 'Growth', zh: '成長'},
 trade: {en: 'Trade', zh: '貿易'},
};
const statusLabels = {
 scheduled: {en: 'Scheduled', zh: '已排定'}, 'time-tbd': {en: 'Time to be announced', zh: '時間待定'},
 released: {en: 'Released', zh: '已公布'}, rescheduled: {en: 'Rescheduled', zh: '已改期'},
 cancelled: {en: 'Cancelled', zh: '已取消'}, unconfirmed: {en: 'Result unconfirmed', zh: '待核實結果'},
 'source-unconfirmed': {en: 'Awaiting source reconfirmation', zh: '待官方再次確認'},
};
const windows: Horizon[] = ['today', 'ten', 'month'];
const taipei = 'Asia/Taipei';
const funds = new Map(ETFS.map(fund => [fund.symbol, fund]));

function eventDay(event: OutlookEvent) {
 return event.startsAt ? portfolioDate(new Date(event.startsAt)) : event.localDate;
}

function eventStatus(event: OutlookEvent, asOf: Date) {
 if (event.status === 'cancelled' || event.status === 'released') return event.status;
 if (event.sourceUnconfirmed) return 'source-unconfirmed';
 if (event.startsAt ? Date.parse(event.startsAt) <= +asOf : eventDay(event) < portfolioDate(asOf)) return 'unconfirmed';
 return event.status;
}

function orderedEvents(events: OutlookEvent[], asOf: Date) {
 const future = (event: OutlookEvent) => ['scheduled','time-tbd','rescheduled'].includes(eventStatus(event, asOf));
 return [...events].sort((a,b) => Number(future(b)) - Number(future(a))
  || (a.startsAt ?? `${a.localDate}T23:59:59Z`).localeCompare(b.startsAt ?? `${b.localDate}T23:59:59Z`)
  || a.id.localeCompare(b.id));
}

function relatedHoldings(event: OutlookEvent, holdings: Listing[]) {
 return holdings.filter(({market, symbol}) => {
  const fund = funds.get(symbol);
  return fund?.market === `${market}-listed`
   ? fund.exposure === event.market || fund.exposure === 'Global' || (fund.exposure === 'Global ex-US' && event.market !== 'US')
   : market === event.market;
 });
}

function RelatedListings({locale, kind, listings}: {locale:string;kind:'holdings'|'watch';listings:Listing[]}) {
 const [expanded, setExpanded] = useState(false);
 const remainingId = useId();
 const copy = memberDashboardCopy(locale);
 const remaining = listings.length - 3;
 const part = (list:Listing[]) => list.map(listing =>
  <a key={`${listing.market}:${listing.symbol}`} href={actionHref(locale,listing)}>{listing.symbol}</a>);
 const expand = kind==='holdings' ? copy.moreHoldings : copy.moreWatch;
 const collapse = kind==='holdings' ? copy.fewerHoldings : copy.fewerWatch;
 return <div className="outlook-related">
  <span>{copy[kind]}</span>
  {part(listings.slice(0,3))}
  {remaining>0&&<>
   <button className="outlook-link outlook-related-toggle" type="button" aria-label={expanded?collapse:expand(remaining)}
    aria-expanded={expanded} aria-controls={remainingId} onClick={()=>setExpanded(value=>!value)}>
    {expanded?copy.fewer:`+${remaining}`}
   </button>
   <div className="outlook-related-more" id={remainingId} hidden={!expanded}>{part(listings.slice(3))}</div>
  </>}
 </div>;
}

function useOutlook(enabled: boolean, date = '', refreshDay = '') {
 const [result, setResult] = useState<CalendarState | null>(null);
 const [attempt, setAttempt] = useState(0);
 const key = `${date}:${refreshDay}:${attempt}`;
 useEffect(() => {
  if (!enabled) return;
  const controller = new AbortController();
  const url = '/api/portfolio-outlook' + (date ? `?${new URLSearchParams({date})}` : '');
  fetch(url, {cache: 'no-store', signal: controller.signal})
   .then(async response => {
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data?.day) || date && data.day!==date
     || !Array.isArray(data.events) || !Array.isArray(data.sources) || !Array.isArray(data.availableDays)) throw Error();
    if (!controller.signal.aborted) setResult({key, data});
   })
   .catch(() => { if (!controller.signal.aborted) setResult({key, error: true}); });
  return () => controller.abort();
 }, [enabled, date, key]);
 return {result: enabled && result?.key === key ? result : null, retry: () => setAttempt(n => n + 1)};
}

export function PortfolioOutlook({locale, today, enabled, demo, membershipUnavailable, holdings, watchlist, renderPriorities}: {
 locale: string; today: string; enabled: boolean; demo: boolean; membershipUnavailable?:boolean; holdings: Listing[]; watchlist: Listing[];
 renderPriorities: (scope: OutlookScope) => ReactNode;
}) {
 const zh = locale === 'zh-hant';
 const t = (en: string, zhText: string) => memberPortfolioText(locale,en,zhText);
 const copy = memberDashboardCopy(locale);
 const localized = (value: Localized) => zh ? value.zh : value.en;
 const contentLanguage = bilingualWorkspaceLocale(locale);
 const dateLocale = locale;
 const dateOnly = (day: string) => new Intl.DateTimeFormat(dateLocale, {month: 'short', day: 'numeric', timeZone: 'UTC'}).format(new Date(`${day}T12:00:00Z`));
 const moment = (timestamp: string, timeZone = taipei) => new Intl.DateTimeFormat(dateLocale, {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
 }).format(new Date(timestamp));
 const [{scope, horizon, archiveDate: requestedArchiveDate, archiveOpen}, setSelection] = useState<OutlookSelection>(() =>
  readOutlookSelection(typeof window === 'undefined' ? '' : window.location.search));
 useEffect(() => {
  const restoreSelection = () => setSelection(readOutlookSelection(window.location.search));
  window.addEventListener('popstate', restoreSelection);
  return () => window.removeEventListener('popstate', restoreSelection);
 }, []);

 function updateSelection(update: Partial<OutlookSelection>) {
  const {location, history} = window;
  const next = {...readOutlookSelection(location.search), ...update};
  const target = outlookSelectionHref(location, next);
  if (target !== location.pathname + location.search + location.hash) {
   history.pushState(history.state, '', target);
  }
  setSelection(next);
 }
 const [showAll, setShowAll] = useState(false);
 const [chosenEvent, setChosenEvent] = useState('');
 const [inlineEvents, setInlineEvents] = useState<Set<string>>(() => new Set());
 const archiveDate = requestedArchiveDate < today ? requestedArchiveDate : '';
 const current = useOutlook(enabled, '', today);
 const archive = useOutlook(enabled && archiveOpen && Boolean(archiveDate), archiveDate);
 const snapshot = current.result && 'data' in current.result ? current.result.data : null;
 const stored = archive.result && 'data' in archive.result ? archive.result.data : null;
 const scoped = (events: OutlookEvent[]) => events.filter(event => scope !== 'US' && scope !== 'TW' || event.market === scope);
 const listingMap = new Map(holdings.map(holding => [`${holding.market}:${holding.symbol}`, holding]));
 const uniqueHoldings = [...listingMap.values()];
 const uniqueWatch = watchlist.filter(listing => !listingMap.has(`${listing.market}:${listing.symbol}`));
 const now = new Date();
 const selectedWindow = copy[horizon];
 const baseDay = snapshot?.day ?? today;
 const archiveDays = snapshot?.availableDays.filter(day=>day<baseDay) ?? [];
 if (archiveDate&&!archiveDays.includes(archiveDate)) archiveDays.unshift(archiveDate);
 const {start, end} = outlookPeriod(baseDay, horizon);
 const liveEvents = scoped(snapshot?.events ?? []);
 const relevance = (event: OutlookEvent) => {
  if (relatedHoldings(event, uniqueHoldings).length) return 2;
  return Number(relatedHoldings(event, uniqueWatch).length > 0);
 };
 const inWindow = orderedEvents(liveEvents.filter(event => eventDay(event) >= start && eventDay(event) <= end), now);
 const pendingEvent = (event: OutlookEvent) => ['scheduled','time-tbd','rescheduled'].includes(eventStatus(event,now));
 const windowEvents = scope === 'mine' ? [...inWindow].sort((a,b) => Number(pendingEvent(b))-Number(pendingEvent(a)) || relevance(b)-relevance(a)) : inWindow;
 const nextEvent = orderedEvents(liveEvents.filter(event => eventDay(event) > end && ['scheduled','time-tbd','rescheduled'].includes(eventStatus(event, now))), now)[0];
 const scenarioEvents = windowEvents.filter(event => event.scenario && event.status !== 'cancelled' && !event.sourceUnconfirmed);
 const scenarioEvent = scenarioEvents.find(event => event.id === chosenEvent) ?? scenarioEvents[0];
 const scenario = scenarioEvent?.scenario;
 const activeSources = snapshot?.sources.filter(source => scope !== 'TW' && scope !== 'US' || scope === source.market) ?? [];
 const snapshotTime = activeSources.map(source => source.checkedAt).filter(Boolean).sort().at(-1);
 const staleSources = activeSources.filter(source => source.status === 'unavailable'
  || Boolean(source.checkedAt && portfolioDate(new Date(source.checkedAt)) < baseDay));
 const macroUrl = memberPublicHref(locale,'/macro/#indicators');

 function scenarioDetails(scenario: Scenario) {
  return <>
   <div className="outlook-scenario-grid">
    {([['base',t('Base','基準')],['upside',t('Upside','上行')],['downside',t('Downside','下行')]] as const).map(([key,title])=>
     <div key={key} className={`outlook-scenario outlook-scenario-${key}`}><strong>{title}</strong><p lang={contentLanguage}>{localized(scenario[key])}</p></div>)}
   </div>
   <dl className="outlook-scenario-checks">
    <div><dt>{t('What to check','觀察條件')}</dt><dd lang={contentLanguage}>{localized(scenario.watch)}</dd></div>
    <div><dt>{t('When to reassess','何時重新評估')}</dt><dd lang={contentLanguage}>{localized(scenario.invalidation)}</dd></div>
    {horizon==='month' && scenario.followThrough && <div><dt>{t('One-month follow-up','一個月追蹤')}</dt><dd lang={contentLanguage}>{localized(scenario.followThrough)}</dd></div>}
   </dl>
  </>;
 }

 function eventRows(events: OutlookEvent[], asOf: Date, historical = false) {
  return <ul className="outlook-events">{events.map(event => {
   const status = eventStatus(event, asOf);
   const inlineOpen = !historical && inlineEvents.has(event.id);
   const inlineId = `outlook-event-scenario-${event.id}`;
   const related = historical ? [] : relatedHoldings(event, uniqueHoldings);
   const watched = historical ? [] : relatedHoldings(event, uniqueWatch);
   return <li key={event.id}>
    <div className="outlook-event-meta">
     <strong>{event.startsAt ? moment(event.startsAt) : `${dateOnly(event.localDate)}${event.timeZone!==taipei?' · '+t('New York date','紐約公布日'):''}`}</strong>
     <span className={`outlook-tag outlook-tag-${status}`}>{t(statusLabels[status].en,statusLabels[status].zh)}</span>
    </div>
    <details className="outlook-event-details">
     <summary>
      <span lang={contentLanguage}>{localized(event.title)}</span>
      <small>{copy[event.market]} · {t(categoryLabels[event.kind].en,categoryLabels[event.kind].zh)}</small>
     </summary>
     <div className="outlook-event-expanded">
      <dl>
       <div><dt>{t('Taipei','台北時間')}</dt><dd>{event.startsAt ? moment(event.startsAt) : t('Exact time pending','時刻待定')}</dd></div>
       {event.timeZone !== taipei && <div><dt>{t('New York','紐約時間')}</dt><dd>{event.startsAt ? moment(event.startsAt, event.timeZone) : dateOnly(event.localDate)}</dd></div>}
       {event.previousLocalDate && <div><dt>{t('Originally scheduled','原定時間')}</dt><dd>{event.previousStartsAt ? `${moment(event.previousStartsAt)} · ${t('Taipei','台北')}` : `${dateOnly(event.previousLocalDate)} · ${event.timeZone === taipei ? t('Taipei','台北') : t('New York date','紐約公布日')}`}</dd></div>}
       {event.period && <div><dt>{t('Observation period','觀測期間')}</dt><dd>{event.period}</dd></div>}
       {event.status === 'released' && event.actual != null && <div><dt>{t('Published','公布值')}</dt><dd>{event.actual}</dd></div>}
       {event.prior != null && <div><dt>{t('Previous','前值')}</dt><dd>{event.prior}</dd></div>}
      </dl>
      {(related.length > 0 || watched.length > 0) && <p className="outlook-data-note">{copy.comparison}</p>}
      {event.scenario?.watch && <p><strong>{t('What to check','公布後核對')}</strong> <span lang={contentLanguage}>{localized(event.scenario.watch)}</span></p>}
      {historical && event.scenario && <dl className="outlook-scenario-checks">
       {([['base',t('Base','基準')],['upside',t('Upside','上行')],['downside',t('Downside','下行')],
        ['invalidation',t('When to reassess','何時重新評估')]] as const).map(([field,label])=><div key={field}>
        <dt>{label}</dt><dd lang={contentLanguage}>{localized(event.scenario![field])}</dd>
       </div>)}
      </dl>}
      <div className="outlook-event-actions">
       <a className="outlook-link" href={event.source.url} target="_blank" rel="noreferrer">{event.source.name} {t('source','官方來源')}</a>
       {!historical && event.scenario && event.status !== 'cancelled' && !event.sourceUnconfirmed &&
        <button className="outlook-link" type="button" aria-expanded={inlineOpen} aria-controls={inlineId} onClick={()=>{
         setInlineEvents(previous => {
          const next = new Set(previous);
          if (inlineOpen) next.delete(event.id);
          else next.add(event.id);
          return next;
         });
         if (!inlineOpen) setChosenEvent(event.id);
        }}>{inlineOpen ? t('Hide this scenario','收合此情境') : t('Assess this event','研判此事件')}</button>}
      </div>
      {!historical && event.scenario && event.status !== 'cancelled' && !event.sourceUnconfirmed &&
       <div id={inlineId} className="outlook-inline-scenarios" hidden={!inlineOpen}>{inlineOpen && scenarioDetails(event.scenario)}</div>}
     </div>
    </details>
    {related.length>0&&<RelatedListings locale={locale} kind="holdings" listings={related}/>}
    {watched.length>0&&<RelatedListings locale={locale} kind="watch" listings={watched}/>}
   </li>;
  })}</ul>;
 }

 function sourceStatus() {
  if (!snapshot) return null;
  if (!activeSources.length) return <p className="outlook-data-note" role="status">{t('No official calendar check has been saved yet.','尚無已寫入的官方日曆紀錄。')}</p>;
  return <div className="outlook-data-note">
   {snapshotTime && <p>{t('Last checked','最近核對')} {moment(snapshotTime)} · {t('Taipei','台北')}</p>}
   {staleSources.length > 0 && <p className="outlook-source-delayed">{t('Update pending for','仍待更新的來源')} {staleSources.map(source=>source.name).join('、')}{t('. Previous records remain available.','。仍顯示先前核對的紀錄。')}</p>}
  </div>;
 }

 return <div className="portfolio-outlook">
  <div className="outlook-main-grid">
   {renderPriorities(scope)}
   <div className="outlook-calendar-stack">
   <section className="panel panel-body outlook-card" aria-labelledby="outlook-calendar-heading">
    <div className="outlook-panel-heading">
     <div><h3 id="outlook-calendar-heading" tabIndex={-1}>{copy.calendar}</h3>
      <p aria-live="polite">{dateOnly(start)}{end !== start && ` – ${dateOnly(end)}`} · {copy.taipei}</p>
     </div>
     <a className="outlook-link" href={macroUrl}>{copy.macro}</a>
    </div>
    {enabled&&<div className="outlook-toolbar">
     <div className="outlook-period">
      <span id="outlook-period-label">{copy.period}</span>
      <div role="group" aria-labelledby="outlook-period-label" className="outlook-segments">
       {windows.map(period=><button key={period} type="button" aria-pressed={horizon===period}
        onClick={()=>updateSelection({horizon:period})}>{copy[period]}</button>)}
      </div>
     </div>
     <label className="outlook-select"><span>{copy.scope}</span>
      <select value={scope} onChange={event=>updateSelection({scope:event.target.value as OutlookScope})}>
       <option value="mine">{copy.mine}</option>
       <option value="all">{copy.all}</option>
       <option value="US">{copy.US}</option>
       <option value="TW">{copy.TW}</option>
      </select>
     </label>
    </div>}
    {!enabled ? <p className="outlook-empty">{membershipUnavailable?t('Could not verify membership access.','暫時無法確認會員權益。')
     :demo ? t('Sign in with Research or Pro access to see the portfolio calendar.','以 Research 或 Pro 身分登入後，可查看與持倉相關的事件日曆。') : t('The portfolio calendar is available to Research and Pro members.','持倉事件日曆開放給 Research 和 Pro 會員。')}</p>
     : !current.result ? <p role="status" className="outlook-empty">{t('Loading the official calendar…','正在讀取官方事件日曆…')}</p>
     : 'error' in current.result ? <p role="alert" className="outlook-empty">{t('The official calendar is temporarily unavailable.','官方事件日曆暫時無法讀取。')} <button type="button" className="outlook-link" onClick={current.retry}>{t('Retry calendar','重試日曆')}</button></p>
     : windowEvents.length ? <>
      {eventRows(showAll ? windowEvents : windowEvents.slice(0,3), now)}
      {windowEvents.length>3 && <button className="outlook-link outlook-more" type="button" aria-expanded={showAll} onClick={()=>setShowAll(value=>!value)}>
       {showAll ? t('Show fewer','收合清單') : t(`Show all ${windowEvents.length} events`,`查看全部 ${windowEvents.length} 項`)}
      </button>}
     </> : <div className="outlook-empty">
      <p>{t('No verified events in this period.','這段期間尚無已核對的事件。')}</p>
      {nextEvent && <p>{t('Next scheduled event','下一項預定事件')} · {nextEvent.startsAt?moment(nextEvent.startsAt):dateOnly(nextEvent.localDate)} · {localized(nextEvent.title)}</p>}
     </div>}
    {sourceStatus()}
    {enabled&&(archiveDays.length>0||archiveOpen)&&<details className="outlook-archive" open={archiveOpen}>
     <summary onClick={event=>{event.preventDefault();updateSelection({archiveOpen:!archiveOpen});}}>{t('Saved calendar','已存日曆')}</summary>
     <label className="outlook-select"><span>{t('Snapshot date','快照日期')}</span>
      <select value={archiveDate} onChange={event=>updateSelection({archiveDate:event.target.value})}>
       <option value="">{t('Select a saved date','選擇已存日期')}</option>
       {archiveDays.map(day=><option key={day} value={day}>{day}</option>)}
      </select>
     </label>
     {archiveOpen&&archiveDate && (!archive.result ? <p role="status">{t('Loading the saved calendar…','正在讀取日曆快照…')}</p>
      : 'error' in archive.result ? <p role="alert">{t('The saved calendar is unavailable.','無法讀取日曆快照。')} <button type="button" className="outlook-link" onClick={archive.retry}>{t('Retry snapshot','重試快照')}</button></p>
      : stored && (() => {
       const storedAsOf = new Date(stored.sources.map(source=>source.checkedAt).filter(Boolean).sort().at(-1) ?? `${stored.day}T23:59:59+08:00`);
       const period = outlookPeriod(stored.day, horizon);
       const history = orderedEvents(scoped(stored.events).filter(event => eventDay(event) >= period.start && eventDay(event) <= period.end), storedAsOf);
       return <><p className="outlook-data-note">{stored.day} · {selectedWindow} · {t('As known then','依當時資料')}</p>
        {history.length ? eventRows(history, storedAsOf, true) : <p>{t('No events were recorded for this period.','這段期間沒有事件紀錄。')}</p>}</>;
      })())}
    </details>}
   </section>
  <details className="panel panel-body outlook-card outlook-disclosure outlook-scenarios">
   <summary>{copy.scenario} <small>{selectedWindow}</small></summary>
   <p className="outlook-data-note">{t('Conditional research · no price targets','依條件研判 · 不含目標價')}</p>
   {scenario && scenarioEvent ? <>
    {scenarioEvents.length > 1 && <label className="outlook-select outlook-scenario-select">
     <span>{t('Event to assess','研判事件')}</span>
      <select value={scenarioEvent.id} onChange={event=>setChosenEvent(event.target.value)} lang={contentLanguage}>
      {scenarioEvents.map(event=><option key={event.id} value={event.id}>
       {dateOnly(eventDay(event))} · {localized(event.title)}
      </option>)}
     </select>
    </label>}
    <p className="outlook-scenario-driver"><span lang={contentLanguage}>{localized(scenarioEvent.title)}</span> · {scenarioEvent.startsAt ? moment(scenarioEvent.startsAt) : dateOnly(scenarioEvent.localDate)}</p>
    {scenarioDetails(scenario)}
   </> : <p className="outlook-empty">{membershipUnavailable?t('Could not verify membership access.','暫時無法確認會員權益。')
    :!enabled ? t('Event-linked scenarios are available to Research and Pro members.','事件情境研判開放給 Research 和 Pro 會員。')
    : !current.result ? t('Waiting for the official calendar.','等待官方日曆資料。')
    : 'error' in current.result ? t('Scenarios are unavailable until the calendar loads.','日曆讀取成功後才可顯示研判。')
    : t('No scenario has been saved for this period. Select a wider period to see upcoming events.','這段期間尚無已存研判，可切換較長期間來看接下來的事件。')}</p>}
  </details>
  <details className="panel panel-body outlook-card outlook-disclosure outlook-markets">
   <summary>{t('Global markets','全球市場')}</summary>
   <p className="outlook-data-note">{t('Benchmark to watch and upcoming official event','各市場觀察指數與下一場官方事件')}</p>
   <ul className="outlook-market-list">{(Object.keys(marketLabels) as Market[]).filter(market=>scope !== 'US' && scope !== 'TW' || market === scope).map(market=>{
    const connected = market==='US' || market==='TW';
    const next = orderedEvents((snapshot?.events ?? []).filter(event => event.market===market && ['scheduled','time-tbd','rescheduled'].includes(eventStatus(event,now))),now)[0];
    return <li key={market}><span>{localized(marketLabels[market])}</span><strong>{localized(benchmarks[market])}</strong>
     <small>{next ? `${dateOnly(eventDay(next))} · ${localized(next.title)}` : connected ? t('Official events in the calendar','官方事件見日曆') : t('Calendar planned','日曆待接入')}</small>
    </li>;
   })}</ul>
   <p className="outlook-data-note">{t('Benchmark price series are pending. Holding reference prices appear in your valuation below.','指數行情待接入，持倉參考價在下方估值中查看。')}</p>
  </details>
   </div>
  </div>
 </div>;
}
