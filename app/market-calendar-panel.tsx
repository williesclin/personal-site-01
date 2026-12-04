import React, {useEffect, useState} from 'react';
import {findPublicInstrument, instrumentHref} from './instrument-catalog.mjs';
import {
  MARKET_CODES, MARKET_LABELS, MARKET_ZONES, calendarLocalDate,
  selectDividendDistributions, selectFourMarketCalendarEvents, selectFourMarketCalendarSummary,
} from './public-market-calendar.mjs';
import {loginHref} from './return-path.mjs';
import './market-calendar-panel.css';

type Language = 'en' | 'zh-hant';
type Market = 'TW' | 'US' | 'JP' | 'KR';
type EventType = 'all' | 'schedule' | 'macro' | 'policy' | 'earnings' | 'issuer' |
  'dividend' | 'ex-dividend' | 'payment' | 'holiday';
type Filters = {market: Market | ''; type: EventType; days: 1 | 10 | 30; zone: 'taipei' | 'local'; mine: boolean};
type CalendarEvent = {
  id: string;
  market: Market;
  kind: EventType;
  status: string;
  title: Record<Language, string>;
  at: string | null;
  localDate: string;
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
};
type FeedStatus = 'loading' | 'ready' | 'delayed';
type Coverage = 'ready' | 'no-events' | 'not-connected' | 'delayed';
type MarketSummary = {market: Market; events: CalendarEvent[]; status: Coverage; coverage?: string};
type MemberScope = {status: 'loading' | 'ready' | 'sign-in' | 'delayed'; symbols: Set<string>; partial?: boolean};

const taipei = 'Asia/Taipei';
const defaultFilters: Filters = {market: '', type: 'all', days: 30, zone: 'taipei', mine: false};
const eventPrefix = 'market-event-';
const copy = (language: Language) => (en: string, zh: string) => language === 'zh-hant' ? zh : en;
const languageOf = (locale: string): Language => locale === 'zh-hant' ? 'zh-hant' : 'en';
const dateLocale = (language: Language) => language === 'zh-hant' ? 'zh-TW' : 'en-US';
const eventTypes: Record<EventType, Record<Language, string>> = {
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
const marketShort: Record<Market, Record<Language, string>> = {
  TW: {en: 'TW', 'zh-hant': '台股'},
  US: {en: 'US', 'zh-hant': '美股'},
  JP: {en: 'JP', 'zh-hant': '日股'},
  KR: {en: 'KR', 'zh-hant': '韓股'},
};
const statuses: Record<string, Record<Language, string>> = {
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

function filtersFromLocation(): Filters {
  if (typeof window === 'undefined') return defaultFilters;
  const {search, hash} = window.location;
  const query = new URLSearchParams(search);
  const market = query.get('market')?.toUpperCase() as Market;
  const type = query.get('type') as EventType;
  const days = Number(query.get('days'));
  return {
    market: MARKET_CODES.includes(market) ? market : '',
    type: Object.hasOwn(eventTypes, type) ? type : hash === '#issuer-calendar' ? 'issuer' : 'all',
    days: days === 1 || days === 10 ? days : 30,
    zone: query.get('tz') === 'local' ? 'local' : 'taipei',
    mine: query.get('scope') === 'mine',
  };
}

function addFilterParams(query: URLSearchParams, filters: Filters) {
  const values = {
    market: filters.market,
    type: filters.type === 'all' ? '' : filters.type,
    days: filters.days === 30 ? '' : String(filters.days),
    tz: filters.zone === 'local' ? 'local' : '',
    scope: filters.mine ? 'mine' : '',
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) query.set(key, value);
    else query.delete(key);
  }
}

export function marketCalendarHref(locale: string, filters: Partial<Filters> = {}, fragment = 'calendar') {
  const query = new URLSearchParams();
  addFilterParams(query, {...defaultFilters, ...filters});
  return `/${languageOf(locale)}/macro/${query.size ? '?' + query : ''}#${fragment}`;
}

function useMarketCalendarFeed() {
  const [feed, setFeed] = useState<{status: FeedStatus; sources: object[]}>({status: 'loading', sources: []});
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const updateTime = () => setNow(Date.now());
    const controller = new AbortController();
    const timer = window.setInterval(updateTime, 60_000);
    window.addEventListener('focus', updateTime);
    fetch('/api/public-market-calendar', {credentials: 'omit', signal: controller.signal})
      .then(async response => {
        if (!response.ok) throw Error('Calendar request failed');
        const data = await response.json();
        if (!Array.isArray(data?.sources) || data.sources.some(source => !Array.isArray(source?.events))) {
          throw Error('Calendar response invalid');
        }
        if (!controller.signal.aborted) setFeed({status: 'ready', sources: data.sources});
      })
      .catch(() => {
        if (!controller.signal.aborted) setFeed({status: 'delayed', sources: []});
      });
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', updateTime);
    };
  }, []);
  return {...feed, now};
}

function useMemberSymbols(enabled: boolean) {
  const [account, setAccount] = useState<MemberScope>({status: 'loading', symbols: new Set()});
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setAccount({status: 'loading', symbols: new Set()});
    fetch('/api/member-news-scope', {cache: 'no-store', credentials: 'same-origin', signal: controller.signal})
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
  }, [enabled]);
  return account;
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
      {' · '}{zoneLabel(language, event.zone)}{' · '}{copy(language)('Date only', '僅公布日期')}</>;
  }
  const value = new Intl.DateTimeFormat(dateLocale(language), {
    month: compact ? 'numeric' : 'short', day: 'numeric', year: compact ? undefined : 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: language === 'en', timeZone,
  }).format(new Date(event.at));
  return <><time dateTime={event.at}>{value}</time>{' · '}{zoneLabel(language, timeZone)}</>;
}

function eventDay(event: CalendarEvent, zone: Filters['zone']) {
  return event.at ? calendarLocalDate(Date.parse(event.at), zone === 'local' ? event.zone : taipei) : event.localDate;
}

function MarketFilter({language, value, onChange}: {
  language: Language; value: Filters['market']; onChange: (market: Filters['market']) => void;
}) {
  const t = copy(language);
  return <div className="market-calendar-chips" role="group" aria-label={t('Market','市場')}>
    <button type="button" aria-pressed={!value} onClick={() => onChange('')}>{t('All','全部')}</button>
    {(MARKET_CODES as Market[]).map(code => <button key={code} type="button" aria-pressed={value === code}
      aria-label={MARKET_LABELS[code][language]} onClick={() => onChange(code)}>{marketShort[code][language]}</button>)}
  </div>;
}

function coverageLabel(language: Language, status: Coverage, feed: FeedStatus) {
  const t = copy(language);
  if (feed === 'loading') return t('Checking schedules…', '正在查詢日程…');
  if (feed === 'delayed' || status === 'delayed') return t('Schedule refresh delayed', '日程暫無法更新');
  if (status === 'not-connected') return t('Coverage not connected', '資料來源尚未接入');
  return t('No events listed for these dates', '這段期間沒有列入日程');
}

function previousPayments(market: Filters['market'], now: number) {
  return (selectDividendDistributions({market, now}) as Dividend[]).filter(record =>
    record.status === 'confirmed' && record.amount != null && record.dates.pay &&
      record.dates.pay < calendarLocalDate(now, MARKET_ZONES[record.market]));
}

export function MarketCalendarPanel({locale}: {locale: string}) {
  const language = languageOf(locale);
  const t = copy(language);
  const [market, setMarket] = useState<Filters['market']>('');
  const [type, setType] = useState<'schedule' | 'dividend'>('schedule');
  const {now, sources, status} = useMarketCalendarFeed();
  const summary = selectFourMarketCalendarSummary({sources, market, kind: type, days: 10, now}) as MarketSummary[];
  const rows = market ? summary.map(row => ({...row, events: [
    ...row.events, ...selectFourMarketCalendarEvents({sources, market, kind: type, days: 10, now})
      .filter(event => !row.events.some(featured => featured.id === event.id)),
  ].slice(0, 3) as CalendarEvent[]})) : summary;
  const paid = type === 'dividend' ? previousPayments(market, now) : [];
  const fullHref = marketCalendarHref(locale, {market, type, days: 10});
  return <section className="market-home-calendar market-calendar-panel" aria-labelledby="market-home-calendar-heading">
    <header className="market-calendar-home-head">
      <h2 id="market-home-calendar-heading">{t('Four-market calendar', '四市場行事曆')}</h2>
      <span>{t('Next 10 days', '未來 10 天')}</span>
    </header>
    <div className="market-calendar-modes market-calendar-chips" role="group" aria-label={t('Calendar type','日程類型')}>
      <button type="button" aria-pressed={type === 'schedule'} onClick={() => setType('schedule')}>{t('Releases & events','公告與日程')}</button>
      <button type="button" aria-pressed={type === 'dividend'} onClick={() => setType('dividend')}>{t('Dividends','股息與配息')}</button>
    </div>
    <MarketFilter language={language} value={market} onChange={setMarket}/>
    <div className="market-calendar-home-rows" aria-live="polite">
      {rows.map(row => {
        const previous = paid.find(record => record.market === row.market);
        return <section className="market-calendar-home-market" key={row.market} aria-label={MARKET_LABELS[row.market][language]}>
          <h3>{MARKET_LABELS[row.market][language]}</h3>
          {row.events.length ? <ul>{row.events.map(event => <li key={event.id}>
          <a className="market-calendar-home-event" href={marketCalendarHref(locale, {market: row.market, type, days: 10}, eventPrefix + event.id)}>
            <span>{event.title[language]}</span>
            <small><EventDate event={event} language={language} timeZone={taipei} compact/>
              {event.kind === 'payment' && <> · {dividendAmount(event, language)}</>}
            </small>
          </a>
          </li>)}</ul> : previous ? <a className="market-calendar-home-event"
            href={marketCalendarHref(locale, {market: row.market, type, days: 10}, 'distribution-' + previous.id)}>
            <span>{previous.symbol} · {t('Latest recorded payment', '最近一筆已收錄發放')}</span>
            <small><time dateTime={previous.dates.pay!}>{formatDate(language, previous.dates.pay!)}</time>
              {' · '}{dividendAmount(previous, language)}</small>
          </a> : <p>{coverageLabel(language, row.status, status)}</p>}
        </section>;
      })}
    </div>
    {status === 'delayed' && rows.some(row => row.events.length) &&
      <p className="market-calendar-note" role="status">{t('Showing checked schedules while refresh is delayed.', '更新延遲，顯示已核對的日程。')}</p>}
    <a className="market-calendar-home-link" href={fullHref}>{t('Open full calendar', '查看完整行事曆')} <span aria-hidden="true">→</span></a>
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

function EventDetails({event, distribution, language, zone, anchor}: {
  event: CalendarEvent; distribution?: Dividend; language: Language; zone: Filters['zone']; anchor: string;
}) {
  const t = copy(language);
  const id = eventPrefix + event.id;
  const eventZone = zone === 'local' ? event.zone : taipei;
  const showOriginal = Boolean(event.at && eventZone !== event.zone);
  const sourceUrl = (language === 'zh-hant' ? event.urlZh || event.url : event.url) ?? '';
  const status = statuses[event.status]?.[language];
  const dividend = event.kind === 'dividend' || event.kind === 'ex-dividend' || event.kind === 'payment';
  return <details className="market-calendar-event" id={id} open={anchor === '#' + id || undefined}>
    <summary>
      <span className="market-calendar-event-main">
        <span className="market-calendar-labels">
          <span>{marketShort[event.market][language]}</span><span>{eventTypes[event.kind]?.[language]}</span>
          {status && <span className="market-calendar-event-status" data-status={event.status}>{status}</span>}
        </span>
        <strong>{event.title[language]}</strong>
        {(event.symbols.length > 0 || event.period) && <span className="market-calendar-event-meta">
          {[event.symbols.join(' · '), event.period].filter(Boolean).join(' · ')}
        </span>}
      </span>
      <span className="market-calendar-event-date">
        <EventDate event={event} language={language} timeZone={eventZone}/>
      </span>
    </summary>
    <div className="market-calendar-event-body">
      <dl className="market-calendar-event-facts">
        {showOriginal && <div><dt>{t('Market time', '市場當地時間')}</dt><dd><EventDate event={event} language={language} timeZone={event.zone}/></dd></div>}
        {event.checkedOn && <div><dt>{t('Last checked', '最後核對')}</dt><dd><time dateTime={event.checkedOn}>{event.checkedOn}</time></dd></div>}
        {dividend && <div><dt>{t('Distribution amount','配息金額')}</dt><dd>{dividendAmount(distribution ?? event, language)}</dd></div>}
        {distribution && dividendDates(language).map(([key, label]) => {
          const date = distribution.dates[key];
          return <div key={key}><dt>{label}</dt>
            <dd>{date ? <time dateTime={date}>{formatDate(language, date)}</time> : t('Pending announcement','待公告')}</dd>
          </div>;
        })}
      </dl>
      <div className="market-calendar-event-links">
        {/^https:\/\//i.test(sourceUrl) ?
          <a href={sourceUrl} target="_blank" rel="noreferrer">{t('Official source', '官方來源')} · {event.source} ↗</a> :
          <span>{event.source}</span>}
        {event.symbols.map(symbol => findPublicInstrument(symbol)?.market === `${event.market}-listed` &&
          <a key={symbol} href={instrumentHref(language, symbol)}>{symbol} <span aria-hidden="true">→</span></a>)}
        {event.articleId && <a href={`/${language}/news/${event.articleId}/#article-calendar`}>{t('Read the research', '閱讀研究解讀')} <span aria-hidden="true">→</span></a>}
      </div>
    </div>
  </details>;
}

function DistributionHistory({records, language, anchor}: {records: Dividend[]; language: Language; anchor: string}) {
  const t = copy(language);
  return <details className="market-calendar-coverage market-calendar-history" open={anchor.startsWith('#distribution-') || undefined}>
    <summary>{t('Recent recorded payments', '近期已收錄的發放紀錄')}</summary>
    <p>{t('Past payments outside the upcoming calendar. Dates are in each market’s local time.', '以下為已過日期的發放紀錄，日期依市場當地時間。')}</p>
    {records.map(record => <article key={record.id} id={'distribution-' + record.id}>
      <h3>{marketShort[record.market][language]} · {record.symbol}</h3>
      <dl className="market-calendar-event-facts">
        <div><dt>{t('Distribution amount','配息金額')}</dt><dd>{dividendAmount(record, language)}</dd></div>
        {dividendDates(language).map(([key, label]) => {
          const date = record.dates[key];
          return <div key={key}><dt>{label}</dt><dd>{date ? <time dateTime={date}>{formatDate(language, date)}</time> : t('Not available','未取得')}</dd></div>;
        })}
        {record.checkedOn && <div><dt>{t('Last checked', '最後核對')}</dt><dd><time dateTime={record.checkedOn}>{record.checkedOn}</time></dd></div>}
      </dl>
      <div className="market-calendar-event-links">
        <a href={record.url} target="_blank" rel="noreferrer">{t('Official source','官方來源')} · {record.source} ↗</a>
        {findPublicInstrument(record.symbol)?.market === `${record.market}-listed` &&
          <a href={`${instrumentHref(language, record.symbol)}#asset-dividends`}>{t('Instrument distributions','查看標的配息')} <span aria-hidden="true">→</span></a>}
      </div>
    </article>)}
  </details>;
}

export function FullMarketCalendar({locale}: {locale: string}) {
  const language = languageOf(locale);
  const t = copy(language);
  const [filters, setFilters] = useState(filtersFromLocation);
  const [anchor, setAnchor] = useState(() => typeof window === 'undefined' ? '' : window.location.hash || (filters.mine ? '#calendar' : ''));
  const [lastAnchor, setLastAnchor] = useState('');
  const {now, sources, status} = useMarketCalendarFeed();
  const account = useMemberSymbols(filters.mine);
  const summary = selectFourMarketCalendarSummary({sources, market: filters.market, kind: filters.type, days: filters.days, now}) as MarketSummary[];
  const events = selectFourMarketCalendarEvents({sources, market: filters.market, kind: filters.type, days: filters.days, now}) as CalendarEvent[];
  const visibleEvents = filters.mine ? events.filter(event => event.symbols.some(
    symbol => account.symbols.has(`${event.market}:${symbol}`))) : events;
  const calendarDays = new Map<string, CalendarEvent[]>();
  for (const event of visibleEvents) {
    const key = eventDay(event, filters.zone);
    const group = calendarDays.get(key);
    if (group) group.push(event);
    else calendarDays.set(key, [event]);
  }
  const distributions = new Map((selectDividendDistributions({market: filters.market, now}) as Dividend[]).map(x => [x.id, x]));
  const history = ['dividend', 'ex-dividend', 'payment'].includes(filters.type) ?
    previousPayments(filters.market, now).filter(record => !filters.mine || account.symbols.has(`${record.market}:${record.symbol}`)) : [];
  const dayLabels = {1: t('Today','今天'), 10: t('Next 10 days','未來 10 天'), 30: t('Next 30 days','未來 30 天')};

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
    if (!anchor || anchor === lastAnchor || !(anchor.startsWith('#' + eventPrefix) ||
      anchor.startsWith('#distribution-') || anchor === '#issuer-calendar' || anchor === '#calendar')) return;
    const target = document.getElementById(anchor.slice(1));
    if (!target) return;
    target.scrollIntoView({block: 'start'});
    setLastAnchor(anchor);
  }, [anchor, lastAnchor, visibleEvents.length, history.length, status]);

  function updateFilters(changes: Partial<Filters>) {
    const next = {...filters, ...changes};
    const query = new URLSearchParams(window.location.search);
    addFilterParams(query, next);
    const hash = anchor === '#issuer-calendar' && next.type === 'issuer' ? '#issuer-calendar' : '#calendar';
    window.history.replaceState(window.history.state, '', window.location.pathname + (query.size ? '?' + query : '') + hash);
    window.dispatchEvent(new Event('qpl-search-change'));
    setAnchor(hash);
    setLastAnchor(hash);
    setFilters(next);
  }

  const showResults = !filters.mine || account.status === 'ready';
  const noAccountSymbols = filters.mine && account.status === 'ready' && account.symbols.size === 0;
  const coverageNeedsNote = summary.some(row => row.status !== 'ready');
  const search = new URLSearchParams();
  addFilterParams(search, filters);
  return <div className="market-calendar-full">
    <div id="issuer-calendar" className="market-calendar-anchor"/>
    <div className="market-calendar-controls">
      <div className="market-calendar-chips" role="group" aria-label={t('Date range','日期範圍')}>
        {([1, 10, 30] as const).map(days => <button key={days} type="button" aria-pressed={filters.days === days}
          onClick={() => updateFilters({days})}>{dayLabels[days]}</button>)}
      </div>
      <MarketFilter language={language} value={filters.market} onChange={market => updateFilters({market})}/>
      <div className="market-calendar-selectors">
        <label>{t('Event type','事件類別')}<select value={filters.type} onChange={event => updateFilters({type: event.target.value as EventType})}>
          {(Object.keys(eventTypes) as EventType[]).map(type => <option key={type} value={type}>{eventTypes[type][language]}</option>)}
        </select></label>
        <label>{t('Display time','顯示時區')}<select value={filters.zone} onChange={event => updateFilters({zone: event.target.value as Filters['zone']})}>
          <option value="taipei">{t('Taipei time','台北時間')}</option>
          <option value="local">{t('Market local time','市場當地時間')}</option>
        </select></label>
        <label className="market-calendar-member-toggle">
          <input type="checkbox" checked={filters.mine} onChange={event => updateFilters({mine: event.target.checked})}/>
          {t('My holdings, watchlist & follows','我的持倉、自選與追蹤')}
        </label>
      </div>
    </div>
    <p className="market-calendar-date-basis">{filters.zone === 'local' ?
      t('Times display in each market’s time zone. The date range still uses Taipei dates for timed events and local dates for date-only notices.',
        '時間會顯示為市場當地時間。日期範圍仍以台北日期篩選有時間的日程，只有日期的公告依市場當地日期。') :
      t('The date range uses Taipei dates for timed events and local dates for date-only notices.',
        '有時間的日程以台北日期篩選，只有日期的公告依市場當地日期。')}</p>
    <div className="market-calendar-feedback" aria-live="polite">
      {status === 'loading' && <p>{t('Checking official schedules…', '正在查詢官方日程…')}</p>}
      {status === 'delayed' && <p>{t('Schedule refresh delayed. Checked schedules remain visible.', '日程暫無法更新，仍會顯示已核對的日程。')}</p>}
      {filters.mine && account.status === 'sign-in' && <p><a href={loginHref(locale, `/${language}/macro/`, '?' + search)}>
        {t('Sign in to filter by your instruments', '登入後依我的標的篩選')} <span aria-hidden="true">→</span>
      </a></p>}
      {filters.mine && account.status === 'loading' && <p>{t('Loading your instruments…', '正在讀取我的標的…')}</p>}
      {filters.mine && account.status === 'delayed' && <p>{t('Your instruments could not be loaded. Refresh to try again.', '無法讀取我的標的，請重新整理再試。')}</p>}
      {filters.mine && account.status === 'ready' && account.partial && <p>{t('Some account lists are unavailable. This filter uses the available instruments.', '部分帳號清單目前不可用，會依已取得的標的篩選。')}</p>}
      {noAccountSymbols && <p>{t('No instruments in the four markets were found in your available lists.', '目前取得的帳號清單中沒有這四個市場的標的。')}</p>}
      {showResults && !noAccountSymbols && status !== 'loading' && visibleEvents.length === 0 &&
        <p>{filters.mine ? t('No listed events match your instruments and filters.', '這些篩選條件下，沒有符合我的標的的已收錄日程。') :
          t('No events to show with these filters. See coverage below.', '目前的篩選條件下沒有可顯示的日程，資料收錄狀態見下方。')}</p>}
    </div>
    {calendarDays.size > 0 && <div className="market-calendar-days">
      {[...calendarDays].sort(([a], [b]) => a.localeCompare(b)).map(([day, group]) =>
        <section className="market-calendar-day" key={day} aria-labelledby={`market-calendar-day-${day}`}>
          <h3 id={`market-calendar-day-${day}`}><time dateTime={day}>{formatDate(language, day)}</time></h3>
          {group.map(event => <EventDetails key={event.id} event={event} language={language} zone={filters.zone} anchor={anchor}
            distribution={event.dividendId ? distributions.get(event.dividendId) : undefined}/>)}
        </section>)}
    </div>}
    {coverageNeedsNote && <details className="market-calendar-coverage">
      <summary>{t('Market coverage', '市場資料收錄狀態')}</summary>
      <ul>{summary.map(row => <li key={row.market}>
        <strong>{MARKET_LABELS[row.market][language]}</strong>
        <span>{row.status === 'ready' ? row.coverage === 'official' ?
          t('Official schedules available', '已收錄官方日程') : t('Selected checked schedules', '已收錄部分核對日程') :
          coverageLabel(language, row.status, status)}</span>
      </li>)}</ul>
    </details>}
    {history.length > 0 && <DistributionHistory records={history} language={language} anchor={anchor}/>}
  </div>;
}
