import {readDeadline} from './read-deadline';
import React, {useEffect, useState} from 'react';
import {findPublicInstrument} from './instrument-catalog.mjs';
import {publicWords} from './public-locale-copy.mjs';
import {baselinePublicLocale,publicContentHref,supportedPublicLocales} from './public-language-coverage.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';
import {
  MARKET_CODES, MARKET_LABELS, MARKET_ZONES, calendarEventMatchesInstruments, calendarLocalDate,
  findFourMarketCalendarEvent, normalizeCalendarSymbol,
  selectDividendDistributions, selectFourMarketCalendarEvents, selectFourMarketCalendarSummary,
} from './public-market-calendar.mjs';
import {trackCalendar} from './calendar-analytics.mjs';
import {loginHref} from './return-path.mjs';
import './market-calendar-panel.css';

type Language = keyof typeof researchLocaleTags;
type SourceTitles = {en:string; 'zh-hant':string};
type Market = 'TW' | 'US' | 'JP' | 'KR';
type EventType = 'all' | 'schedule' | 'macro' | 'policy' | 'earnings' | 'issuer' |
  'dividend' | 'ex-dividend' | 'payment' | 'holiday';
type Filters = {market: Market | ''; type: EventType; days: 1 | 10 | 30; zone: 'taipei' | 'local'; mine: boolean; symbol: string};
type HomeFilters = {market: Filters['market']; type: 'schedule' | 'dividend'};
type CalendarEvent = {
  id: string;
  market: Market;
  kind: EventType;
  status: string;
  title: SourceTitles;
  at: string | null;
  localDate: string;
  displayDate: string;
  zone: string;
  period?: string | null;
  symbols: string[];
  source: string;
  url: string;
  urlZh?: string;
  checkedOn?: string;
  articleId?: string;
  dividendId?: string;
  amount?: number | null;
  currency?: string | null;
  units?: string | null;
};
type Dividend = {
  id: string;
  market: Market;
  symbol: string;
  source: string;
  url: string;
  checkedOn?: string;
  status: string;
  dates: Partial<Record<'announced' | 'ex' | 'record' | 'pay', string | null>>;
  amount?: number | null;
  currency?: string | null;
  units?: string | null;
  paymentWindow?: {withinMonthsOfRecord: number};
};
type FeedStatus = 'loading' | 'ready' | 'delayed';
type Coverage = 'ready' | 'no-events' | 'not-connected' | 'delayed';
type CalendarSource = {
  id: string;
  name: string;
  url: string;
  status: 'ok' | 'partial' | 'unavailable' | 'snapshot';
  checkedOn?: string | null;
  coverageFrom?: string | null;
  coverageThrough?: string | null;
};
type MarketSummary = {
  market: Market;
  events: CalendarEvent[];
  status: Coverage;
  coverage: 'official' | 'partial' | 'tracked';
  sources: CalendarSource[];
  checkedOn: string | null;
};
type MemberScope = {status: 'loading' | 'ready' | 'sign-in' | 'delayed'; symbols: Set<string>; partial?: boolean};

const taipei = 'Asia/Taipei';
const defaultFilters: Filters = {market: '', type: 'all', days: 30, zone: 'taipei', mine: false, symbol: ''};
const defaultHomeFilters: HomeFilters = {market: '', type: 'schedule'};
const refreshInterval = 60_000;
const readyMaxAge = 300;
const eventPrefix = 'market-event-';
const distributionPrefix = 'distribution-';
const copy=publicWords;
const languageOf=(locale:string):Language=>supportedPublicLocales.includes(locale)?locale as Language:'en';
const dateLocale=(language:Language)=>researchLocaleTags[language];
const dataLabel=(language:Language,label?:SourceTitles)=>label?copy(language)(label.en,label['zh-hant']):undefined;
const eventTypes: Record<EventType, SourceTitles> = {
  all: {en: 'All event types', 'zh-hant': '所有事件'},
  schedule: {en: 'Releases & events', 'zh-hant': '公告與日程'},
  macro: {en: 'Economic releases', 'zh-hant': '經濟數據'},
  policy: {en: 'Central bank policy', 'zh-hant': '央行政策'},
  earnings: {en: 'Earnings', 'zh-hant': '財報'},
  issuer: {en: 'Issuer events', 'zh-hant': '發行機構日程'},
  dividend: {en: 'Dividends & distributions', 'zh-hant': '股息與配息'},
  'ex-dividend': {en: 'Ex-dividend', 'zh-hant': '除息'},
  payment: {en: 'Payment', 'zh-hant': '發放'},
  holiday: {en: 'Market holidays', 'zh-hant': '市場休市'},
};
const marketShort: Record<Market, SourceTitles> = {
  TW: {en: 'TW', 'zh-hant': '台股'},
  US: {en: 'US', 'zh-hant': '美股'},
  JP: {en: 'JP', 'zh-hant': '日股'},
  KR: {en: 'KR', 'zh-hant': '韓股'},
};
const statuses: Record<string, SourceTitles> = {
  scheduled: {en: 'Scheduled', 'zh-hant': '已排定'},
  confirmed: {en: 'Confirmed', 'zh-hant': '已確認'},
  announced: {en: 'Announced', 'zh-hant': '已公告'},
  proposed: {en: 'Proposed', 'zh-hant': '提案'},
  tentative: {en: 'Tentative', 'zh-hant': '暫定'},
  estimated: {en: 'Estimated', 'zh-hant': '預估'},
  released: {en: 'Released', 'zh-hant': '已公布'},
  'date-only': {en: 'Time not published', 'zh-hant': '時間未公布'},
  'time-tbd': {en: 'Time to be announced', 'zh-hant': '時間待公布'},
  rescheduled: {en: 'Rescheduled', 'zh-hant': '已改期'},
  cancelled: {en: 'Cancelled', 'zh-hant': '已取消'},
  canceled: {en: 'Cancelled', 'zh-hant': '已取消'},
  delayed: {en: 'Delayed', 'zh-hant': '延後'},
};

function parseMarket(value: string | null): Filters['market'] {
  const market = value?.toUpperCase() as Market;
  return MARKET_CODES.includes(market) ? market : '';
}

function filtersFromLocation(): Filters {
  if (typeof window === 'undefined') return defaultFilters;
  const {search, hash} = window.location;
  const query = new URLSearchParams(search);
  const market = parseMarket(query.get('market'));
  const type = query.get('type') as EventType;
  const days = Number(query.get('days'));
  return {
    market,
    type: Object.hasOwn(eventTypes, type) ? type : hash === '#issuer-calendar' ? 'issuer' : 'all',
    days: days === 1 || days === 10 ? days : 30,
    zone: query.get('tz') === 'local' ? 'local' : 'taipei',
    mine: query.get('scope') === 'mine',
    symbol: normalizeCalendarSymbol(query.get('symbol'), market),
  };
}

function addFilterParams(query: URLSearchParams, filters: Filters) {
  const values = {
    market: filters.market,
    type: filters.type === 'all' ? '' : filters.type,
    days: filters.days === 30 ? '' : String(filters.days),
    tz: filters.zone === 'local' ? 'local' : '',
    scope: filters.mine ? 'mine' : '',
    symbol: filters.symbol,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) query.set(key, value);
    else query.delete(key);
  }
}

export function marketCalendarHref(locale: string, filters: Partial<Filters> = {}, fragment = 'calendar') {
  const query = new URLSearchParams();
  addFilterParams(query, {...defaultFilters, ...filters});
  return publicContentHref(locale,`/macro/${query.size ? '?' + query : ''}#${fragment}`);
}

function useMarketCalendarFeed() {
  const [attempt,tryAgain]=useState(0);
  function retry(){
    setFeed(previous=>({...previous,status:'loading'}));
    tryAgain(n=>n+1);
  }
  const [feed, setFeed] = useState<{status: FeedStatus; sources: object[]; generatedAt: string | null}>({
    status: 'loading', sources: [], generatedAt: null,
  });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    let refreshAfter = 0;
    async function refresh() {
      const current = Date.now();
      setNow(current);
      if (pending || current < refreshAfter || document.visibilityState === 'hidden') return;
      pending = true;
      try {
        const response = await fetch('/api/public-market-calendar', {credentials: 'omit', signal: readDeadline(controller.signal)});
        if (!response.ok) throw Error('Calendar request failed');
        const data = await response.json();
        if (!Array.isArray(data?.sources) || data.sources.some(source => !Array.isArray(source?.events))) {
          throw Error('Calendar response invalid');
        }
        const maxAge = Number(response.headers.get('Cache-Control')?.match(/\bmax-age=(\d+)/)?.[1] ?? readyMaxAge);
        const generatedAt = typeof data.generatedAt === 'string' && Number.isFinite(Date.parse(data.generatedAt)) ? data.generatedAt : null;
        refreshAfter = current + Math.max(refreshInterval, Math.min(readyMaxAge, maxAge) * 1_000);
        if (!controller.signal.aborted) setFeed({status: 'ready', sources: data.sources, generatedAt});
      } catch {
        refreshAfter = current + refreshInterval;
        if (!controller.signal.aborted) setFeed(currentFeed => ({...currentFeed, status: 'delayed'}));
      } finally {
        pending = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, refreshInterval);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [attempt]);
  return {...feed, now, retry};
}

function useMemberSymbols(enabled: boolean) {
  const [attempt,tryAgain]=useState(0);
  const [account, setAccount] = useState<MemberScope>({status: 'loading', symbols: new Set()});
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setAccount({status: 'loading', symbols: new Set()});
    fetch('/api/member-news-scope', {cache: 'no-store', credentials: 'same-origin', signal: readDeadline(controller.signal)})
      .then(async response => {
        if (controller.signal.aborted) return;
        if (response.status === 401 || response.status === 403) {
          setAccount({status: 'sign-in', symbols: new Set()});
          return;
        }
        if (!response.ok) throw Error('Account lists unavailable');
        const data = await response.json();
        if (!Array.isArray(data?.listings)) throw Error('Account lists invalid');
        const symbols = new Set<string>();
        for (const listing of data.listings) {
          if (MARKET_CODES.includes(listing?.market) && typeof listing.symbol === 'string' &&
            Array.isArray(listing.groups) && listing.groups.some(group => ['held', 'watch', 'following'].includes(group))) {
            symbols.add(`${listing.market}:${listing.symbol}`);
          }
        }
        const states = ['holdings', 'watch', 'following'].map(key => data.sources?.[key]);
        const partial = states.some(state => state !== 'available');
        if (!controller.signal.aborted) {
          if (states.every(state => state === 'unavailable')) throw Error('Account lists unavailable');
          setAccount({status: 'ready', symbols, partial});
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setAccount({status: 'delayed', symbols: new Set()});
      });
    return () => controller.abort();
  }, [enabled,attempt]);
  return {...account,retry:()=>tryAgain(n=>n+1)};
}

function zoneLabel(language: Language, zone: string) {
  const t = copy(language);
  const cities: Record<string, string> = {
    [taipei]: t('Taipei', '台北'),
    'America/New_York': t('New York', '紐約'),
    'Asia/Tokyo': t('Tokyo', '東京'),
    'Asia/Seoul': t('Seoul', '首爾'),
  };
  return cities[zone] ?? zone;
}

function formatDate(language: Language, value: string, compact = false) {
  return new Intl.DateTimeFormat(dateLocale(language), {
    month: compact ? 'numeric' : 'short', day: 'numeric',
    year: compact ? undefined : 'numeric', timeZone: 'UTC',
  }).format(new Date(`${value}T00:00:00Z`));
}

function EventDate({event, language, timeZone, compact = false}: {
  event: CalendarEvent; language: Language; timeZone: string; compact?: boolean;
}) {
  if (!event.at) {
    return <><time dateTime={event.localDate}>{formatDate(language, event.localDate, compact)}</time>
      {' · '}{zoneLabel(language, event.zone)}{copy(language)(' local','當地')}{' · '}{copy(language)('Date only', '僅公布日期')}</>;
  }
  const value = new Intl.DateTimeFormat(dateLocale(language), {
    month: compact ? 'numeric' : 'short', day: 'numeric', year: compact ? undefined : 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: language === 'en', timeZone,
  }).format(new Date(event.at));
  return <><time dateTime={event.at}>{value}</time>{' · '}{zoneLabel(language, timeZone)}</>;
}

function formatCheckedAt(language: Language, value: string) {
  return new Intl.DateTimeFormat(dateLocale(language), {
    month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: taipei,
  }).format(new Date(value));
}

function MarketFilter({language, value, onChange}: {
  language: Language; value: Filters['market']; onChange: (market: Filters['market']) => void;
}) {
  const t = copy(language);
  return <div className="market-calendar-chips" role="group" aria-label={t('Market','市場')}>
    <button type="button" aria-pressed={!value} onClick={() => onChange('')}>{t('All','全部')}</button>
    {(MARKET_CODES as Market[]).map(code => <button key={code} type="button" aria-pressed={value === code}
      aria-label={dataLabel(language,MARKET_LABELS[code])} onClick={() => onChange(code)}>{dataLabel(language,marketShort[code])}</button>)}
  </div>;
}

function coverageLabel(language: Language, row: MarketSummary, feed: FeedStatus) {
  const t = copy(language);
  if (feed === 'loading') return t('Checking schedules…', '正在查詢日程…');
  if (feed === 'delayed' || row.status === 'delayed') return t('Schedule refresh delayed', '日程暫無法更新');
  if (row.coverage === 'partial') return t('No events in the available coverage', '已收錄的資料中暫無日程');
  if (row.status === 'not-connected') return t('Coverage not connected', '資料來源尚未接入');
  return t('No verified events listed', '期間內暫無已收錄日程');
}

function previousPayments(market: Filters['market'], now: number, zone: Filters['zone'] = 'taipei') {
  return (selectDividendDistributions({market, now}) as Dividend[]).filter(record =>
    record.status === 'confirmed' && record.amount != null && record.dates.pay &&
      record.dates.pay < calendarLocalDate(now, zone === 'local' ? MARKET_ZONES[record.market] : taipei));
}

export function readHomeFilters(): HomeFilters {
  if (typeof window === 'undefined') return defaultHomeFilters;
  const query = new URLSearchParams(window.location.search);
  return {market: parseMarket(query.get('calendarMarket')), type: query.get('calendarType') === 'dividend' ? 'dividend' : 'schedule'};
}

export function MarketCalendarPanel({locale}: {locale: string}) {
  const language = languageOf(locale);
  const t = copy(language);
  const [{market, type}, setFilters] = useState(readHomeFilters);
  const {now, sources, status, retry} = useMarketCalendarFeed();
  const summary = selectFourMarketCalendarSummary({sources, market, kind: type, days: 10, now}) as MarketSummary[];
  const events = market ? selectFourMarketCalendarEvents({sources, market, kind: type, days: 10, now}) as CalendarEvent[] : [];
  const rows = market ? summary.map(row => ({...row, events: [
    ...row.events, ...events
      .filter(event => !row.events.some(featured => featured.id === event.id)),
  ].slice(0, 3)})) : summary;
  const past = type === 'dividend' ? previousPayments(market, now) : [];
  const paid = (MARKET_CODES as Market[]).map(code =>
    past.find(record => record.market === code),
  ).filter((record): record is Dividend => Boolean(record));
  const fullHref = marketCalendarHref(locale, {market, type, days: 10});

  useEffect(() => {
    const onPopstate = () => setFilters(readHomeFilters());
    window.addEventListener('popstate', onPopstate);
    return () => window.removeEventListener('popstate', onPopstate);
  }, []);

  function choose(changes: Partial<HomeFilters>, field: 'market' | 'type') {
    const next = {market, type, ...changes};
    if (next.market === market && next.type === type) return;
    const url = new URL(window.location.href);
    if (next.market) url.searchParams.set('calendarMarket', next.market);
    else url.searchParams.delete('calendarMarket');
    if (next.type === 'dividend') url.searchParams.set('calendarType', next.type);
    else url.searchParams.delete('calendarType');
    window.history.replaceState(window.history.state, '', url);
    setFilters(next);
    window.dispatchEvent(new Event('qpl-search-change'));
    trackCalendar('filter', {surface: 'home', market: next.market || 'ALL', type: next.type, range: 10, field});
  }

  function trackOpen(linkedMarket = market) {
    trackCalendar('open', {surface: 'home', market: linkedMarket || 'ALL', type, range: 10});
  }

  return <section id="market-home-calendar" className="market-home-calendar market-calendar-panel" aria-labelledby="market-home-calendar-heading">
    <header className="market-calendar-home-head">
      <h2 id="market-home-calendar-heading">{t('Four-market calendar', '四市場行事曆')}</h2>
      <span className="market-calendar-home-range">{t('Next 10 days', '未來 10 天')}</span>
    </header>
    <div className="market-calendar-home-controls">
      <div className="market-calendar-modes market-calendar-chips" role="group" aria-label={t('Calendar type','日程類型')}>
        <button type="button" aria-pressed={type === 'schedule'} onClick={() => choose({type: 'schedule'}, 'type')}>{t('Releases & events','公告與日程')}</button>
        <button type="button" aria-pressed={type === 'dividend'} onClick={() => choose({type: 'dividend'}, 'type')}>{t('Dividends','股息與配息')}</button>
      </div>
      <div className="market-calendar-home-markets">
        <span aria-hidden="true">{t('Market', '市場')}</span>
        <MarketFilter language={language} value={market} onChange={value => choose({market: value}, 'market')}/>
      </div>
    </div>
    <div className="market-calendar-home-rows" data-single-market={Boolean(market)} aria-live="polite">
      {rows.map(row => <section className="market-calendar-home-market" key={row.market} aria-label={dataLabel(language,MARKET_LABELS[row.market])}>
        <div className="market-calendar-home-market-label">
          <h3>{dataLabel(language,MARKET_LABELS[row.market])}</h3>
          {row.coverage === 'partial' && <small>{t('Partial', '部分收錄')}</small>}
        </div>
        {row.events.length ? <ul>{row.events.map(event => <li key={event.id}>
          <a className="market-calendar-home-event" onClick={() => trackOpen(row.market)}
            href={marketCalendarHref(locale, {market: row.market, type, days: 10}, eventPrefix + event.id)}>
            <span lang={researchLocaleTags[baselinePublicLocale(language)]}>{event.title[baselinePublicLocale(language)]}</span>
            <small><EventDate event={event} language={language} timeZone={event.kind === 'holiday' ? event.zone : taipei} compact/>
              {event.kind === 'payment' && <> · {dividendAmount(event, language)}</>}
            </small>
          </a>
        </li>)}</ul> : <p>{coverageLabel(language, row, status)}</p>}
      </section>)}
    </div>
    {status === 'delayed'&&<button type="button" onClick={retry}>{t('Retry schedule','重新讀取日程')}</button>}
    {status === 'delayed' && rows.some(row => row.events.length) &&
      <p className="market-calendar-note" role="status">{t('Showing checked schedules while refresh is delayed.', '更新延遲，顯示已核對的日程。')}</p>}
    <footer className="market-calendar-home-footer">
      <a className="market-calendar-home-link" href={fullHref} onClick={() => trackOpen()}>
        {t('Open full calendar', '查看完整行事曆')} <span aria-hidden="true">→</span>
      </a>
      {paid.length > 0 && <details className="market-calendar-home-history">
        <summary>{t('Recent recorded payments', '近期已收錄的發放紀錄')}</summary>
        <ul>{paid.map(record => <li key={record.id}>
          <a onClick={() => trackOpen(record.market)}
            href={marketCalendarHref(locale, {market: record.market, type, days: 10}, distributionPrefix + record.id)}>
            {dataLabel(language,MARKET_LABELS[record.market])} · {record.symbol}
          </a>{' · '}
          <time dateTime={record.dates.pay!}>{formatDate(language, record.dates.pay!, true)}</time>{' · '}{dividendAmount(record, language)}
        </li>)}</ul>
      </details>}
    </footer>
  </section>;
}

function dividendAmount(value: Dividend | CalendarEvent, language: Language) {
  const t = copy(language);
  if (value.amount == null || !value.currency) return t('Pending announcement', '待公告');
  const amount = new Intl.NumberFormat(dateLocale(language), {maximumFractionDigits: 10}).format(value.amount);
  const unit = value.units === 'share' ? t('per share', '每股') :
    value.units === 'unit' ? t('per unit', '每單位') : value.units;
  return [value.currency, amount, unit].filter(Boolean).join(' ');
}

function dividendDates(language: Language): [keyof Dividend['dates'], string][] {
  const t = copy(language);
  return [
    ['announced', t('Announcement', '公告日')], ['ex', t('Ex-dividend date', '除息日')],
    ['record', t('Record date', '權益基準日')], ['pay', t('Payment date', '發放日')],
  ];
}

function isDistributionType(type: EventType) {
  return type === 'dividend' || type === 'ex-dividend' || type === 'payment';
}

function paymentWindowActive(record: Dividend, now: number) {
  if (!record.dates.record || !record.paymentWindow || record.dates.pay) return false;
  const recordDate = new Date(record.dates.record + 'T00:00:00Z');
  const year = recordDate.getUTCFullYear();
  const month = recordDate.getUTCMonth() + record.paymentWindow.withinMonthsOfRecord;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cutoff = new Date(Date.UTC(year, month, Math.min(lastDay, recordDate.getUTCDate()))).toISOString().slice(0, 10);
  return cutoff >= calendarLocalDate(now, MARKET_ZONES[record.market]);
}

function EventDetails({event, distribution, language, zone, anchor, range, targetId}: {
  event: CalendarEvent; distribution?: Dividend; language: Language; zone: Filters['zone']; anchor: string; range: Filters['days'];
  targetId?: string;
}) {
  const t = copy(language);
  const id = targetId ?? eventPrefix + event.id;
  const exchangeEvent = event.kind === 'holiday';
  const eventZone = exchangeEvent || zone === 'local' ? event.zone : taipei;
  const alternateZone = eventZone === taipei ? event.zone : taipei;
  const showAlternate = Boolean(event.at && eventZone !== alternateZone);
  const sourceUrl = (language === 'zh-hant' ? event.urlZh || event.url : event.url) ?? '';
  const status = dataLabel(language,statuses[event.status]);
  const dividend = isDistributionType(event.kind);
  const exDate = distribution?.dates.ex ?? (event.kind === 'ex-dividend' ? event.localDate : null);
  const payDate = distribution?.dates.pay ?? (event.kind === 'payment' ? event.localDate : null);
  const paymentWindow = distribution?.paymentWindow?.withinMonthsOfRecord;
  const analytics = {surface: 'calendar' as const, market: event.market, type: event.kind, range};
  return <details className="market-calendar-event" id={id} open={anchor === '#' + id || undefined}>
    <summary>
      <span className="market-calendar-event-main">
        <span className="market-calendar-labels">
          <span>{dataLabel(language,marketShort[event.market])}</span><span>{dataLabel(language,eventTypes[event.kind])}</span>
          {status && <span className="market-calendar-event-status" data-status={event.status}>{status}</span>}
        </span>
        <strong lang={researchLocaleTags[baselinePublicLocale(language)]}>{event.title[baselinePublicLocale(language)]}</strong>
        {(event.symbols.length > 0 || event.period) && <span className="market-calendar-event-meta">
          {[event.symbols.join(' · '), event.period].filter(Boolean).join(' · ')}
        </span>}
      </span>
      <span className="market-calendar-event-date">
        <EventDate event={event} language={language} timeZone={eventZone}/>
        {exchangeEvent && showAlternate && <small>
          <EventDate event={event} language={language} timeZone={alternateZone} compact/>
        </small>}
      </span>
      {dividend && <span className="market-calendar-dividend-summary">
        <span><small>{t('Ex-dividend date','除息日')}</small>{exDate ?
          <time dateTime={exDate}>{formatDate(language, exDate)}</time> : t('Date unavailable','日期未取得')}</span>
        <span><small>{t('Payment date','發放日')}</small>{payDate ?
          <time dateTime={payDate}>{formatDate(language, payDate)}</time> : paymentWindow ?
            t(`Within ${paymentWindow} month(s) from the record date`, `基準日起 ${paymentWindow} 個月內`) : t('Date unavailable','日期未取得')}</span>
        <span><small>{t('Distribution amount','配息金額')}</small>{dividendAmount(distribution ?? event, language)}</span>
      </span>}
    </summary>
    <div className="market-calendar-event-body">
      <dl className="market-calendar-event-facts">
        {showAlternate && !exchangeEvent && <div>
          <dt>{alternateZone === taipei ? t('Taipei time', '台北時間') : t('Market time', '市場當地時間')}</dt>
          <dd><EventDate event={event} language={language} timeZone={alternateZone}/></dd>
        </div>}
        {event.checkedOn && <div><dt>{t('Last checked', '最後核對')}</dt><dd><time dateTime={event.checkedOn}>{event.checkedOn}</time></dd></div>}
        {distribution && dividendDates(language).filter(([key]) => key !== 'ex' && key !== 'pay').map(([key, label]) => {
          const date = distribution.dates[key];
          return <div key={key}><dt>{label}</dt>
            <dd>{date ? <time dateTime={date}>{formatDate(language, date)}</time> : t('Date unavailable','日期未取得')}</dd>
          </div>;
        })}
      </dl>
      <div className="market-calendar-event-links">
        {/^https:\/\//i.test(sourceUrl) ?
          <a href={sourceUrl} target="_blank" rel="noreferrer" onClick={() => trackCalendar('source', analytics)}>
            {t('Official source', '官方來源')} · {event.source} ↗
          </a> :
          <span>{event.source}</span>}
        {event.symbols.map(symbol => findPublicInstrument(symbol) &&
          <a key={symbol} href={publicContentHref(language,`/assets/${symbol}/`)} onClick={() => trackCalendar('asset', analytics)}>
            {symbol} <span aria-hidden="true">→</span>
          </a>)}
        {event.articleId && <a href={publicContentHref(language,`/news/${event.articleId}/#article-calendar`)}>{t('Read the research', '閱讀研究解讀')} <span aria-hidden="true">→</span></a>}
      </div>
    </div>
  </details>;
}

function DistributionHistory({records, language, anchor, range, pending = false, linked = false}: {
  records: Dividend[]; language: Language; anchor: string; range: Filters['days']; pending?: boolean; linked?: boolean;
}) {
  const t = copy(language);
  return <details className="market-calendar-coverage market-calendar-history"
    open={records.some(record => anchor === '#' + distributionPrefix + record.id) || undefined}>
    <summary>{linked ? t('Linked distribution', '連結指定的配息') : pending ?
      t('Announced payment windows', '已公告發放期間') : t('Recent recorded payments', '近期已收錄的發放紀錄')}</summary>
    {!linked && <p>{pending ? t('Exact payment dates are pending. Dates are local to the market.', '確切發放日待公告，期間依市場當地日期。') :
      t('Earlier distribution dates shown in market local time.', '顯示先前的發放日期，依市場當地日期列示。')}</p>}
    {records.map(record => <article key={record.id} id={distributionPrefix + record.id}>
      <h3>{dataLabel(language,marketShort[record.market])} · {record.symbol}
        {statuses[record.status] && <small className="market-calendar-payment-status">{dataLabel(language,statuses[record.status])}</small>}</h3>
      <dl className="market-calendar-event-facts">
        <div><dt>{t('Distribution amount','配息金額')}</dt><dd>{dividendAmount(record, language)}</dd></div>
        {dividendDates(language).map(([key, label]) => {
          const date = record.dates[key];
          const paymentWindow = key === 'pay' ? record.paymentWindow?.withinMonthsOfRecord : null;
          return <div key={key}><dt>{label}</dt><dd>{date ? <time dateTime={date}>{formatDate(language, date)}</time> :
            paymentWindow ? t(`Within ${paymentWindow} month(s) from the record date`, `基準日起 ${paymentWindow} 個月內`) :
              t('Not available','未取得')}</dd></div>;
        })}
        {record.checkedOn && <div><dt>{t('Last checked', '最後核對')}</dt><dd><time dateTime={record.checkedOn}>{record.checkedOn}</time></dd></div>}
      </dl>
      <div className="market-calendar-event-links">
        <a href={record.url} target="_blank" rel="noreferrer"
          onClick={() => trackCalendar('source', {surface: 'calendar', market: record.market, type: 'dividend', range})}>
          {t('Official source','官方來源')} · {record.source} ↗
        </a>
        {findPublicInstrument(record.symbol)?.market === `${record.market}-listed` &&
          <a href={publicContentHref(language,`/assets/${record.symbol}/#asset-dividends`)}
            onClick={() => trackCalendar('asset', {surface: 'calendar', market: record.market, type: 'dividend', range})}>
            {t('Instrument distributions','查看標的配息')} <span aria-hidden="true">→</span>
          </a>}
      </div>
    </article>)}
  </details>;
}

function CalendarCoverage({rows, status, language, generatedAt}: {
  rows: MarketSummary[]; status: FeedStatus; language: Language; generatedAt: string | null;
}) {
  const t = copy(language);
  const sourceStatuses = {
    ok: t('Checked', '已核對'),
    partial: t('Partially covered', '部分收錄'),
    unavailable: t('Refresh unavailable', '暫無法更新'),
    snapshot: t('Verified snapshot', '已核對快照'),
  };
  const partial = rows.filter(row => row.coverage === 'partial')
    .map(row => dataLabel(language,MARKET_LABELS[row.market]));
  const summaryStatus = status === 'delayed' ? t('Refresh delayed', '更新延遲') :
    partial.length ? `${t('Partial coverage', '部分收錄')} · ${partial.join('、')}` : null;
  const checkedAt = rows.some(row => row.sources.length > 0) ? generatedAt : null;
  return <details className="market-calendar-coverage market-calendar-source-coverage">
    <summary>
      <span>{t('Market coverage', '市場資料收錄狀態')}</span>
      {summaryStatus && <small className="market-calendar-coverage-alert">{summaryStatus}</small>}
      {checkedAt && <small>{t('Checked ', '核對於 ')}
        <time dateTime={checkedAt}>{formatCheckedAt(language, checkedAt)}</time> {t('Taipei', '台北')}
      </small>}
    </summary>
    <ul>
      {rows.map(row => <li key={row.market}>
        <strong>{dataLabel(language,MARKET_LABELS[row.market])}</strong>
        {row.sources.length ? <ul>{row.sources.map(source => <li key={source.id}>
          {/^https:\/\//i.test(source.url) ? <a href={source.url} rel="noreferrer" target="_blank"
            onClick={() => trackCalendar('source', {surface: 'calendar', market: row.market})}>{source.name}</a> : source.name}
          <span>{sourceStatuses[source.status]}</span>
          {source.checkedOn && <span>{t('Checked ', '核對日 ')}<time dateTime={source.checkedOn}>{source.checkedOn}</time></span>}
          {source.coverageThrough && <span>
            {source.coverageFrom ? <><time dateTime={source.coverageFrom}>{source.coverageFrom}</time>{' – '}</> : t('Through ', '收錄至 ')}
            <time dateTime={source.coverageThrough}>{source.coverageThrough}</time>
          </span>}
        </li>)}</ul> :
          <>
            <span>{row.checkedOn || row.status === 'ready' ? t('Selected verified entries', '僅收錄部分已核對資料') :
              coverageLabel(language, row, status)}</span>
            {row.checkedOn && <span>{t('Checked ', '核對日 ')}<time dateTime={row.checkedOn}>{row.checkedOn}</time></span>}
          </>}
      </li>)}
    </ul>
  </details>;
}

export function FullMarketCalendar({locale}: {locale: string}) {
  const language = languageOf(locale);
  const t = copy(language);
  const [filters, setFilters] = useState(filtersFromLocation);
  const [anchor, setAnchor] = useState(() => typeof window === 'undefined' ? '' : window.location.hash || (filters.mine ? '#calendar' : ''));
  const [lastAnchor, setLastAnchor] = useState('');
  const {now, sources, status, generatedAt, retry} = useMarketCalendarFeed();
  const account = useMemberSymbols(filters.mine);
  const options = {sources, market: filters.market, kind: filters.type, days: filters.days, zone: filters.zone, symbol: filters.symbol, now};
  const summary = selectFourMarketCalendarSummary(options) as MarketSummary[];
  const visibleEvents = selectFourMarketCalendarEvents({...options, instruments: filters.mine ? account.symbols : undefined}) as CalendarEvent[];
  const calendarDays = new Map<string, CalendarEvent[]>();
  for (const event of visibleEvents) {
    const key = event.displayDate;
    const group = calendarDays.get(key);
    if (group) group.push(event);
    else calendarDays.set(key, [event]);
  }
  const distributions = new Map((selectDividendDistributions({now}) as Dividend[]).map(record => [record.id, record]));
  const useMemberRecord = (record: Dividend) => !filters.mine || account.symbols.has(`${record.market}:${record.symbol}`);
  const matchesRecord = (record: Dividend) => useMemberRecord(record) && (!filters.symbol || filters.symbol === record.symbol);
  const history = isDistributionType(filters.type) ?
    previousPayments(filters.market, now, filters.zone).filter(matchesRecord) : [];
  const pending = ['dividend', 'payment'].includes(filters.type) ? [...distributions.values()].filter(record =>
    (!filters.market || filters.market === record.market) && matchesRecord(record) && paymentWindowActive(record, now),
  ) : [];
  const linkedEventId = anchor.startsWith('#' + eventPrefix) ? anchor.slice(1 + eventPrefix.length) : '';
  const linkedDistributionId = anchor.startsWith('#' + distributionPrefix) ? anchor.slice(1 + distributionPrefix.length) : '';
  const linkedEventVisible = visibleEvents.some(event => event.id === linkedEventId);
  const linkedRecordVisible = [...history, ...pending].some(record => record.id === linkedDistributionId);
  const savedEvent = linkedEventId && !linkedEventVisible ?
    findFourMarketCalendarEvent(linkedEventId, {sources, now, zone: filters.zone}) as CalendarEvent | null : null;
  const alternativeEventId = savedEvent && visibleEvents.some(event => event.id === savedEvent.id) ? savedEvent.id : null;
  const linkedEvent = savedEvent && !alternativeEventId &&
    (!filters.mine || calendarEventMatchesInstruments(savedEvent, account.symbols)) ? savedEvent : null;
  const savedRecord = linkedDistributionId && !linkedRecordVisible ? distributions.get(linkedDistributionId) : null;
  const linkedRecord = savedRecord && useMemberRecord(savedRecord) ? savedRecord : null;
  const hasLinkedContent = Boolean(linkedEvent || linkedRecord || linkedEventVisible || linkedRecordVisible || alternativeEventId);
  const dayLabels = {1: t('Today','今天'), 10: t('Next 10 days','未來 10 天'), 30: t('Next 30 days','未來 30 天')};
  const activeMode = filters.type === 'all' ? 'all' : isDistributionType(filters.type) ? 'dividend' : 'schedule';
  const weekdayFormat = new Intl.DateTimeFormat(dateLocale(language), {weekday: 'short', timeZone: 'UTC'});

  useEffect(() => {
    const refresh = () => {
      setFilters(filtersFromLocation());
      setAnchor(window.location.hash);
      setLastAnchor('');
    };
    window.addEventListener('popstate', refresh);
    window.addEventListener('hashchange', refresh);
    return () => {
      window.removeEventListener('popstate', refresh);
      window.removeEventListener('hashchange', refresh);
    };
  }, []);
  useEffect(() => {
    if (!anchor || anchor === lastAnchor || !(hasLinkedContent || anchor === '#issuer-calendar' || anchor === '#calendar')) return;
    const target = document.getElementById(anchor.slice(1));
    if (!target) return;
    target.scrollIntoView({block: 'start'});
    setLastAnchor(anchor);
  }, [anchor, lastAnchor, hasLinkedContent]);

  function updateFilters(changes: Partial<Filters>, field?: 'market' | 'type' | 'range' | 'zone') {
    const next = {...filters, ...changes};
    if (changes.market !== undefined) next.symbol = normalizeCalendarSymbol(next.symbol, next.market);
    const query = new URLSearchParams(window.location.search);
    addFilterParams(query, next);
    const hash = anchor === '#issuer-calendar' && next.type === 'issuer' ? '#issuer-calendar' : '#calendar';
    window.history.replaceState(window.history.state, '', window.location.pathname + (query.size ? '?' + query : '') + hash);
    window.dispatchEvent(new Event('qpl-search-change'));
    setAnchor(hash);
    setLastAnchor(hash);
    setFilters(next);
    if (field && !filters.mine && !next.mine) {
      trackCalendar('filter', {surface: 'calendar', market: next.market || 'ALL', type: next.type, range: next.days, field});
    }
  }

  const showResults = !filters.mine || account.status === 'ready';
  const noAccountSymbols = filters.mine && account.status === 'ready' && account.symbols.size === 0;
  const unsupportedMemberMarket = filters.mine && (filters.market === 'JP' || filters.market === 'KR');
  const search = new URLSearchParams();
  addFilterParams(search, filters);
  return <div className="market-calendar-full">
    <div id="issuer-calendar" className="market-calendar-anchor"/>
    <div className="market-calendar-controls">
      <div className="market-calendar-chips market-calendar-mode-switch" role="group" aria-label={t('Calendar view','日曆檢視')}>
        {([['all',t('All','全部')],['schedule',t('Releases & events','公告與日程')],['dividend',t('Dividends','股息與配息')]] as const).map(([type,label])=>
          <button key={type} type="button" aria-pressed={activeMode === type}
            onClick={() => filters.type !== type && updateFilters({type}, 'type')}>{label}</button>)}
      </div>
      <div className="market-calendar-chips" role="group" aria-label={t('Date range','日期範圍')}>
        {([1, 10, 30] as const).map(days => <button key={days} type="button" aria-pressed={filters.days === days}
          onClick={() => filters.days !== days && updateFilters({days}, 'range')}>{dayLabels[days]}</button>)}
      </div>
      <MarketFilter language={language} value={filters.market}
        onChange={market => filters.market !== market && updateFilters({market}, 'market')}/>
      <div className="market-calendar-selectors market-calendar-primary-selector">
        <label>{t('Event type','事件類別')}
          <select value={filters.type} onChange={event => updateFilters({type: event.target.value as EventType}, 'type')}>
            {(Object.keys(eventTypes) as EventType[]).map(type => <option key={type} value={type}>{dataLabel(language,eventTypes[type])}</option>)}
          </select>
        </label>
        {filters.symbol && <button type="button" className="market-calendar-symbol" onClick={() => updateFilters({symbol: ''})}
          aria-label={t(`Remove ${filters.symbol} filter`, `清除 ${filters.symbol} 標的篩選`)}>
          {filters.symbol} <span aria-hidden="true">×</span>
        </button>}
      </div>
      <details className="market-calendar-advanced" open={filters.zone === 'local' || filters.mine || undefined}>
        <summary>{t('More filters', '更多篩選')}</summary>
        <div className="market-calendar-selectors">
          <label>{t('Calendar time zone','日曆時區')}
            <select value={filters.zone} onChange={event => updateFilters({zone: event.target.value as Filters['zone']}, 'zone')}>
              <option value="taipei">{t('Taipei time','台北時間')}</option>
              <option value="local">{t('Market local time','市場當地時間')}</option>
            </select>
          </label>
          <label className="market-calendar-member-toggle">
            <input type="checkbox" checked={filters.mine} onChange={event => updateFilters({mine: event.target.checked})}/>
            {t('My holdings, watchlist & follows (U.S. and Taiwan)', '我的持倉、自選與追蹤（美股、台股）')}
          </label>
        </div>
      </details>
    </div>
    <p className="market-calendar-date-basis">{filters.zone === 'local' ?
      t('Dates and times follow each market’s local calendar.', '日期分組與時間依各市場當地日曆。') :
      t('Timed releases use Taipei time. Trading days and date-only notices keep their market dates.',
        '公告時間顯示台北時間。交易日和僅公布日期的事件依市場當地日期。')}</p>
    <CalendarCoverage rows={summary} status={status} language={language} generatedAt={generatedAt}/>
    <div className="market-calendar-feedback" aria-live="polite">
      {status === 'loading' && <p>{t('Checking official schedules…', '正在查詢官方日程…')}</p>}
      {status === 'delayed' && <p>{t('Schedule refresh delayed. Checked schedules remain visible.', '日程暫無法更新，仍會顯示已核對的日程。')}
       <button type="button" className="btn" onClick={retry}>{t('Retry schedule','重新讀取日程')}</button></p>}
      {filters.mine && account.status === 'sign-in' && <p><a href={loginHref(locale, `/${language}/macro/`, '?' + search)}>
        {t('Sign in to filter by your instruments', '登入後依我的標的篩選')} <span aria-hidden="true">→</span>
      </a></p>}
      {filters.mine && account.status === 'loading' && <p>{t('Loading your instruments…', '正在讀取我的標的…')}</p>}
      {filters.mine && account.status === 'delayed' && <p>{t('Your instruments could not be loaded.', '暫時無法讀取我的標的。')}
       <button type="button" className="btn" onClick={account.retry}>{t('Retry instruments','重試我的標的')}</button></p>}
      {filters.mine && account.status === 'ready' && account.partial && <p>{t('Some account lists are unavailable. This filter uses the available instruments.', '部分帳號清單目前不可用，會依已取得的標的篩選。')}</p>}
      {unsupportedMemberMarket && <p>{t('Account lists cover U.S. and Taiwan instruments. Turn off the account filter to see this market’s public events.',
        '會員清單支援美股與台股。取消「我的持倉、自選與追蹤」即可查看此市場的公開日程。')}</p>}
      {!unsupportedMemberMarket && noAccountSymbols && <p>{t('No U.S. or Taiwan instruments were found in your available lists.', '目前取得的帳號清單中沒有美股或台股標的。')}</p>}
      {showResults && !noAccountSymbols && !unsupportedMemberMarket && status === 'ready' && visibleEvents.length === 0 &&
        <p>{filters.mine ? t('No listed events match your instruments and filters.', '這些篩選條件下，沒有符合我的標的的已收錄日程。') :
          t('No verified events listed for these filters.', '目前的篩選條件下，暫無已收錄日程。')}</p>}
      {(linkedEventId || linkedDistributionId) && !hasLinkedContent && showResults && status === 'ready' &&
        <p>{t('The linked notice is unavailable in the current records.', '目前的日程資料中找不到連結指定的公告。')}</p>}
    </div>
    {linkedEvent && <section className="market-calendar-linked">
      <h3>{t('Linked notice outside the current results', '連結指定的日程（在目前結果之外）')}</h3>
      <EventDetails event={linkedEvent} language={language} zone={filters.zone} anchor={anchor} range={filters.days} targetId={anchor.slice(1)}
        distribution={linkedEvent.dividendId ? distributions.get(linkedEvent.dividendId) : undefined}/>
    </section>}
    {linkedRecord && <DistributionHistory records={[linkedRecord]} language={language} anchor={anchor} range={filters.days} linked/>}
    {calendarDays.size > 0 && <div className="market-calendar-days">
      {[...calendarDays].sort(([a], [b]) => a.localeCompare(b)).map(([day, group]) =>
        <section className="market-calendar-day" key={day} aria-labelledby={`market-calendar-day-${day}`}>
          <h3 id={`market-calendar-day-${day}`}><time dateTime={day}>{formatDate(language, day)}</time>
            <span>{weekdayFormat.format(new Date(`${day}T00:00:00Z`))}</span></h3>
          <div className="market-calendar-day-events">
            {group.map(event => <EventDetails key={event.id} event={event} language={language} zone={filters.zone} anchor={anchor} range={filters.days}
              targetId={event.id === alternativeEventId ? anchor.slice(1) : undefined}
              distribution={event.dividendId ? distributions.get(event.dividendId) : undefined}/>)}
          </div>
        </section>)}
    </div>}
    {pending.length > 0 && <DistributionHistory records={pending} language={language} anchor={anchor} range={filters.days} pending/>}
    {history.length > 0 && <DistributionHistory records={history} language={language} anchor={anchor} range={filters.days}/>}
  </div>;
}
