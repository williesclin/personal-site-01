'use client';

import {useEffect, useState, type ReactNode} from 'react';
import {actionHref} from './portfolio-action-view.mjs';
import {ETFS} from './etf-catalog.mjs';
import {portfolioDate} from './portfolio.mjs';
import {outlookPeriod} from './portfolio-outlook-period.mjs';
import {outlookSelectionHref, readOutlookSelection} from './portfolio-outlook-query.mjs';
import './portfolio-outlook.css';

type Localized = {en: string; zh: string};
type Market = 'US' | 'TW' | 'JP' | 'KR' | 'EU';
export type OutlookScope = 'mine' | 'all' | 'US' | 'TW';
type Horizon = 'today' | 'ten' | 'month';
type OutlookSelection = {horizon: Horizon; scope: OutlookScope};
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
const windows: {id: Horizon; label: Localized}[] = [
 {id: 'today', label: {en: 'Today', zh: '今天'}},
 {id: 'ten', label: {en: 'Next 10 days', zh: '未來 10 天'}},
 {id: 'month', label: {en: 'Next month', zh: '未來 1 個月'}},
];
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

function useOutlook(enabled: boolean, date = '') {
 const [result, setResult] = useState<CalendarState | null>(null);
 const [attempt, setAttempt] = useState(0);
 const key = `${date}:${attempt}`;
 useEffect(() => {
  if (!enabled) return;
  const controller = new AbortController();
  const url = '/api/portfolio-outlook' + (date ? `?${new URLSearchParams({date})}` : '');
  fetch(url, {cache: 'no-store', signal: controller.signal})
   .then(async response => {
    if (!response.ok) throw Error();
    const data = await response.json();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data?.day) || !Array.isArray(data.events) || !Array.isArray(data.sources) || !Array.isArray(data.availableDays)) throw Error();
    if (!controller.signal.aborted) setResult({key, data});
   })
   .catch(() => { if (!controller.signal.aborted) setResult({key, error: true}); });
  return () => controller.abort();
 }, [enabled, date, key]);
 return {result: enabled && result?.key === key ? result : null, retry: () => setAttempt(n => n + 1)};
}

export function PortfolioOutlook({locale, today, enabled, demo, holdings, watchlist, renderPriorities}: {
 locale: string; today: string; enabled: boolean; demo: boolean; holdings: Listing[]; watchlist: Listing[];
 renderPriorities: (scope: OutlookScope) => ReactNode;
}) {
 const zh = locale === 'zh-hant';
 const t = (en: string, zhText: string) => zh ? zhText : en;
 const localized = (value: Localized) => zh ? value.zh : value.en;
 const dateLocale = zh ? 'zh-TW' : 'en-US';
 const dateOnly = (day: string) => new Intl.DateTimeFormat(dateLocale, {month: 'short', day: 'numeric', timeZone: 'UTC'}).format(new Date(`${day}T12:00:00Z`));
 const moment = (timestamp: string, timeZone = taipei) => new Intl.DateTimeFormat(dateLocale, {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
 }).format(new Date(timestamp));
 const [{scope, horizon}, setSelection] = useState<OutlookSelection>(() =>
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
 const [archiveDate, setArchiveDate] = useState('');
 const current = useOutlook(enabled);
 const archive = useOutlook(enabled && Boolean(archiveDate), archiveDate);
 const snapshot = current.result && 'data' in current.result ? current.result.data : null;
 const stored = archive.result && 'data' in archive.result ? archive.result.data : null;
 const scoped = (events: OutlookEvent[]) => events.filter(event => scope !== 'US' && scope !== 'TW' || event.market === scope);
 const listingMap = new Map(holdings.map(holding => [`${holding.market}:${holding.symbol}`, holding]));
 const uniqueHoldings = [...listingMap.values()];
 const uniqueWatch = watchlist.filter(listing => !listingMap.has(`${listing.market}:${listing.symbol}`));
 const now = new Date();
 const selectedWindow = windows.find(window => window.id === horizon)!;
 const baseDay = snapshot?.day ?? today;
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
 const macroUrl = `/${locale}/macro/#indicators`;

 function scenarioDetails(scenario: Scenario) {
  return <>
   <div className="outlook-scenario-grid">
    {([['base',t('Base','基準')],['upside',t('Upside','上行')],['downside',t('Downside','下行')]] as const).map(([key,title])=>
     <div key={key} className={`outlook-scenario outlook-scenario-${key}`}><strong>{title}</strong><p>{localized(scenario[key])}</p></div>)}
   </div>
   <dl className="outlook-scenario-checks">
    <div><dt>{t('What to check','觀察條件')}</dt><dd>{localized(scenario.watch)}</dd></div>
    <div><dt>{t('When to reassess','何時重新評估')}</dt><dd>{localized(scenario.invalidation)}</dd></div>
    {horizon==='month' && scenario.followThrough && <div><dt>{t('One-month follow-up','一個月追蹤')}</dt><dd>{localized(scenario.followThrough)}</dd></div>}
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
   const links = (listings: Listing[]) => <>{listings.slice(0,3).map(holding =>
    <a key={`${holding.market}:${holding.symbol}`} href={actionHref(locale, holding)}>{holding.symbol}</a>)}{listings.length > 3 && <span>+{listings.length-3}</span>}</>;
   return <li key={event.id}>
    <div className="outlook-event-meta">
     <strong>{event.startsAt ? moment(event.startsAt) : `${dateOnly(event.localDate)}${event.timeZone!==taipei?' · '+t('New York date','紐約公布日'):''}`}</strong>
     <span className={`outlook-tag outlook-tag-${status}`}>{localized(statusLabels[status])}</span>
    </div>
    <details className="outlook-event-details">
     <summary>
      <span>{localized(event.title)}</span>
      <small>{localized(marketLabels[event.market])} · {localized(categoryLabels[event.kind])}</small>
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
      {related.length > 0 && <p className="outlook-related">{t('Related holdings','相關持倉')} {links(related)}</p>}
      {watched.length > 0 && <p className="outlook-related">{t('Related watchlist','相關觀察')} {links(watched)}</p>}
      {(related.length > 0 || watched.length > 0) && <p className="outlook-data-note">{t('Matched by listing market or known ETF exposure.','依上市市場或已知 ETF 曝險比對。')}</p>}
      {event.scenario?.watch && <p><strong>{t('What to check','公布後核對')}</strong> {localized(event.scenario.watch)}</p>}
      {historical && event.scenario && <dl className="outlook-scenario-checks">
       {([['base',t('Base','基準')],['upside',t('Upside','上行')],['downside',t('Downside','下行')],
        ['invalidation',t('When to reassess','何時重新評估')]] as const).map(([field,label])=><div key={field}>
        <dt>{label}</dt><dd>{localized(event.scenario![field])}</dd>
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
    {(related.length > 0 || watched.length > 0) && <p className="outlook-event-related">{related.length>0?t('Holdings','持倉'):t('Watchlist','觀察')} {(related.length>0?related:watched).slice(0,3).map(holding=>holding.symbol).join('、')}{(related.length||watched.length)>3 && ` +${(related.length||watched.length)-3}`}</p>}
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
  <div className="outlook-toolbar">
   <div role="group" aria-label={t('Analysis horizon','分析期間')} className="outlook-segments">
    {windows.map(period=><button key={period.id} type="button" aria-pressed={horizon===period.id}
     onClick={()=>updateSelection({horizon:period.id})}>{localized(period.label)}</button>)}
   </div>
   <label className="outlook-select"><span>{t('Event scope','事件範圍')}</span>
    <select value={scope} onChange={event=>updateSelection({scope:event.target.value as OutlookScope})}>
     <option value="mine">{t('Related events first','優先顯示相關事件')}</option>
     <option value="all">{t('All calendar markets','日曆的所有市場')}</option>
     <option value="US">{localized(marketLabels.US)}</option>
     <option value="TW">{localized(marketLabels.TW)}</option>
    </select>
   </label>
  </div>
  <div className="outlook-main-grid">
   {renderPriorities(scope)}
   <section className="panel panel-body outlook-card" aria-labelledby="outlook-calendar-heading">
    <div className="outlook-panel-heading">
     <div><h3 id="outlook-calendar-heading">{t('Official event calendar','官方事件日曆')}</h3>
      <p aria-live="polite">{dateOnly(start)}{end !== start && ` – ${dateOnly(end)}`} · {t('Taipei time','台北時間')}</p>
     </div>
     <a className="outlook-link" href={macroUrl}>{t('Macro research','總經研究')}</a>
    </div>
    {!enabled ? <p className="outlook-empty">{demo ? t('Sign in with Research or Pro access to see the portfolio calendar.','以 Research 或 Pro 身分登入後，可查看與持倉相關的事件日曆。') : t('The portfolio calendar is available to Research and Pro members.','持倉事件日曆開放給 Research 和 Pro 會員。')}</p>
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
    {!!snapshot?.availableDays.some(day => day < baseDay) && <details className="outlook-archive">
     <summary>{t('Saved calendar','已存日曆')}</summary>
     <label className="outlook-select"><span>{t('Snapshot date','快照日期')}</span>
      <select value={archiveDate} onChange={event=>setArchiveDate(event.target.value)}>
       <option value="">{t('Select a saved date','選擇已存日期')}</option>
       {snapshot.availableDays.filter(day => day < baseDay).map(day=><option key={day} value={day}>{day}</option>)}
      </select>
     </label>
     {archiveDate && (!archive.result ? <p role="status">{t('Loading the saved calendar…','正在讀取日曆快照…')}</p>
      : 'error' in archive.result ? <p role="alert">{t('The saved calendar is unavailable.','無法讀取日曆快照。')} <button type="button" className="outlook-link" onClick={archive.retry}>{t('Retry snapshot','重試快照')}</button></p>
      : stored && (() => {
       const storedAsOf = new Date(stored.sources.map(source=>source.checkedAt).filter(Boolean).sort().at(-1) ?? `${stored.day}T23:59:59+08:00`);
       const period = outlookPeriod(stored.day, horizon);
       const history = orderedEvents(scoped(stored.events).filter(event => eventDay(event) >= period.start && eventDay(event) <= period.end), storedAsOf);
       return <><p className="outlook-data-note">{stored.day} · {localized(selectedWindow.label)} · {t('As known then','依當時資料')}</p>
        {history.length ? eventRows(history, storedAsOf, true) : <p>{t('No events were recorded for this period.','這段期間沒有事件紀錄。')}</p>}</>;
      })())}
    </details>}
   </section>
  </div>
  <section className="panel panel-body outlook-card outlook-scenarios" aria-labelledby="outlook-scenario-heading">
   <div className="outlook-panel-heading"><div>
    <h3 id="outlook-scenario-heading">{t('Scenario assessment','情境研判')}</h3>
    <p>{t('Conditional research · no price targets','依條件研判 · 不含目標價')} · {localized(selectedWindow.label)}</p>
   </div></div>
   {scenario && scenarioEvent ? <>
    {scenarioEvents.length > 1 && <label className="outlook-select outlook-scenario-select">
     <span>{t('Event to assess','研判事件')}</span>
     <select value={scenarioEvent.id} onChange={event=>setChosenEvent(event.target.value)}>
      {scenarioEvents.map(event=><option key={event.id} value={event.id}>
       {dateOnly(eventDay(event))} · {localized(event.title)}
      </option>)}
     </select>
    </label>}
    <p className="outlook-scenario-driver">{localized(scenarioEvent.title)} · {scenarioEvent.startsAt ? moment(scenarioEvent.startsAt) : dateOnly(scenarioEvent.localDate)}</p>
    {scenarioDetails(scenario)}
   </> : <p className="outlook-empty">{!enabled ? t('Event-linked scenarios are available to Research and Pro members.','事件情境研判開放給 Research 和 Pro 會員。')
    : !current.result ? t('Waiting for the official calendar.','等待官方日曆資料。')
    : 'error' in current.result ? t('Scenarios are unavailable until the calendar loads.','日曆讀取成功後才可顯示研判。')
    : t('No scenario has been saved for this period. Select a wider period to see upcoming events.','這段期間尚無已存研判，可切換較長期間來看接下來的事件。')}</p>}
  </section>
  <section className="panel panel-body outlook-card outlook-markets" aria-labelledby="outlook-market-heading">
   <div className="outlook-panel-heading"><div><h3 id="outlook-market-heading">{t('Global markets','全球市場')}</h3>
    <p>{t('Benchmark to watch and upcoming official event','各市場觀察指數與下一場官方事件')}</p></div></div>
   <ul className="outlook-market-list">{(Object.keys(marketLabels) as Market[]).filter(market=>scope !== 'US' && scope !== 'TW' || market === scope).map(market=>{
    const connected = market==='US' || market==='TW';
    const next = orderedEvents((snapshot?.events ?? []).filter(event => event.market===market && ['scheduled','time-tbd','rescheduled'].includes(eventStatus(event,now))),now)[0];
    return <li key={market}><span>{localized(marketLabels[market])}</span><strong>{localized(benchmarks[market])}</strong>
     <small>{next ? `${dateOnly(eventDay(next))} · ${localized(next.title)}` : connected ? t('Official events in the calendar','官方事件見日曆') : t('Calendar planned','日曆待接入')}</small>
    </li>;
   })}</ul>
   <p className="outlook-data-note">{t('Benchmark price series are pending. Holding reference prices appear in your valuation below.','指數行情待接入，持倉參考價在下方估值中查看。')}</p>
  </section>
 </div>;
}
