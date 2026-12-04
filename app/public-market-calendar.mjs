import {calendar} from './research-path-data.mjs';
import {
 CALENDAR_SNAPSHOT_CHECKED_ON, INTERNATIONAL_ISSUER_SCHEDULE, MARKET_CODES, MARKET_ZONES,
 OFFICIAL_CALENDAR_SNAPSHOT, OFFICIAL_DISTRIBUTION_SNAPSHOT, OFFICIAL_DISTRIBUTION_YIELDS, OFFICIAL_EXCHANGE_EVENTS,
} from './four-market-calendar-data.mjs';

export {MARKET_CODES, MARKET_LABELS, MARKET_ZONES} from './four-market-calendar-data.mjs';

const taipei = 'Asia/Taipei';
const tsmcUrls = {
 url: 'https://investor.tsmc.com/english/financial-calendar',
 urlZh: 'https://investor.tsmc.com/chinese/financial-calendar',
};
const fubonSplitArticle = '006208-split-proposal-vote-december-2026';
const taipeiDay = new Intl.DateTimeFormat('sv-SE', {timeZone: taipei});
const newYorkDay = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/New_York'});

const issuerSchedules = [
 ...[
  {at:'2026-12-10T05:30:00Z', period:'2026-11'},
  {at:'2027-01-08T05:30:00Z', period:'2026-12'},
 ].map(({at, period}) => ({
  id: `tsmc-revenue-${period}`,
  at,
  localDate: at.slice(0, 10),
  period,
  symbols: ['2330', 'TSM'],
  zone: taipei,
  source: 'TSMC IR',
  title: {en:'TSMC monthly revenue', 'zh-hant':'台積電月營收'},
  ...tsmcUrls,
 })),
 {
  id: '006208-split-voting-deadline-2026-12-15',
  at: null,
  localDate: '2026-12-15',
  period: null,
  symbols: ['006208'],
  zone: taipei,
  source: 'Fubon Financial',
  url: 'https://www.fubon.com/financialholdings/news/news_1261127_776351.htm',
  title: {en:'006208 split proposal · electronic voting deadline', 'zh-hant':'006208 分割案電子投票截止'},
  articleId: fubonSplitArticle,
  checkedOn: '2026-12-05',
 },
 {
  id: '006208-split-unitholder-meeting-2026-12-18',
  at: '2026-12-18T01:00:00Z',
  localDate: '2026-12-18',
  period: null,
  symbols: ['006208'],
  zone: taipei,
  source: 'TWSE',
  url: 'https://www.twse.com.tw/zh/ETFortune/announcement?company=A00010&date=20261022&fund=006208&seq=1&type=all',
  title: {en:'006208 split proposal · written unitholder meeting', 'zh-hant':'006208 分割案書面受益人會議'},
  articleId: fubonSplitArticle,
  checkedOn: '2026-12-05',
 },
];

const fallbackMacroCalendar = calendar.map(event => ({
 ...event,
 localDate: event.at.slice(0, 10),
 symbols: [],
}));
const futureStatuses = new Set(['scheduled', 'time-tbd', 'rescheduled']);

function macroSchedules(sources) {
 const blsFeed = sources.find(source => source.id === 'us-bls');
 const reportedCpi = (blsFeed?.events ?? []).filter(event => event.id?.startsWith('us-bls-cpi-'));
 const fallback = blsFeed?.status === 'ok' ? [] :
  fallbackMacroCalendar.filter(event => !reportedCpi.some(reported =>
   reported.period === event.period || reported.localDate === event.localDate));
 const official = sources.flatMap(source => source.events)
  .filter(event => futureStatuses.has(event.status))
  .map(event => ({
   id: event.id,
   at: event.startsAt,
   localDate: event.localDate,
   period: event.period,
   zone: event.timeZone,
   symbols: [],
   source: event.source.name,
   url: event.source.url,
   title: {en:event.title.en, 'zh-hant':event.title.zh},
  }));
 return [...official, ...fallback];
}

export function selectMarketCalendarEvents({
 sources = [],
 scope = 'all',
 symbol,
 articleId,
 now = Date.now(),
} = {}) {
 const taipeiToday = taipeiDay.format(now);
 const newYorkToday = newYorkDay.format(now);
 const issuer = scope === 'macro' ? [] : issuerSchedules;
 const macro = symbol || articleId || scope === 'issuer' ? [] : macroSchedules(sources);
 return [...issuer, ...macro]
  .map(event => ({...event, upcoming: event.at ? Date.parse(event.at) > now :
   event.localDate >= (event.zone === 'America/New_York' ? newYorkToday : taipeiToday)}))
  .filter(event => !symbol || event.symbols.includes(symbol))
  .filter(event => articleId ? event.articleId === articleId : event.upcoming)
  .sort((a, b) => (a.at ?? a.localDate).localeCompare(b.at ?? b.localDate));
}

export function hasIssuerSchedule({symbol = '', articleId = ''}) {
 return issuerSchedules.some(event => symbol ? event.symbols.includes(symbol) : event.articleId === articleId);
}

export const issuerCalendarHref = locale => `/${locale}/macro/#issuer-calendar`;

const dateFormatters = new Map([
 [MARKET_ZONES.TW, taipeiDay],
 [MARKET_ZONES.US, newYorkDay],
 ['America/Los_Angeles', new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Los_Angeles'})],
 ...['JP', 'KR'].map(market => [
  MARKET_ZONES[market], new Intl.DateTimeFormat('sv-SE', {timeZone: MARKET_ZONES[market]}),
 ]),
]);
const maximumDays = 30;
const snapshotFreshForDays = 7;
const scheduleKinds = new Set(['macro', 'policy', 'earnings', 'issuer', 'holiday']);
const sourceKinds = {
 rates: 'policy',
 'central-bank': 'policy',
 inflation: 'macro',
 labor: 'macro',
 growth: 'macro',
 trade: 'macro',
 liquidity: 'macro',
 sentiment: 'macro',
};

export function calendarLocalDate(now = Date.now(), zone = taipei) {
 const formatter = dateFormatters.get(zone) ?? new Intl.DateTimeFormat('sv-SE', {timeZone: zone});
 return formatter.format(typeof now === 'string' ? Date.parse(now) : now);
}

function addCalendarDays(date, days) {
 const value = new Date(date + 'T00:00:00Z');
 value.setUTCDate(value.getUTCDate() + days);
 return value.toISOString().slice(0, 10);
}

function feedCalendarEvent(entry, feed) {
 const market = entry.market ?? feed.market;
 if (!MARKET_CODES.includes(market)) return null;
 if (!entry.id || !entry.localDate || !entry.title?.en || !entry.source?.url) return null;
 const kind = sourceKinds[entry.kind] ?? entry.kind;
 return {
  id: entry.id,
  providerId: entry.source.id ?? feed.id,
  market,
  kind: scheduleKinds.has(kind) ? kind : 'macro',
  at: entry.startsAt ?? null,
  localDate: entry.localDate,
  period: entry.period ?? null,
  zone: entry.timeZone ?? MARKET_ZONES[market],
  symbols: entry.symbols ?? [],
  source: entry.source.name ?? feed.name,
  url: entry.source.url,
  title: {en: entry.title.en, 'zh-hant': entry.title['zh-hant'] ?? entry.title.zh ?? entry.title.en},
  status: entry.status,
  checkedOn: entry.checkedOn ?? feed.checkedOn ?? feed.checkedAt?.slice(0, 10) ?? null,
 };
}

function fourMarketSchedules(sources) {
 const live = sources.flatMap(feed => (feed.events ?? []).map(entry => feedCalendarEvent(entry, feed))).filter(Boolean);
 const active = new Set(sources.filter(feed => feed.status === 'ok').map(feed => feed.id));
 const fallback = [
  ...OFFICIAL_CALENDAR_SNAPSHOT,
  ...fallbackMacroCalendar.map(event => ({
   ...event, providerId: 'us-bls', market: 'US', kind: 'macro', status: 'scheduled',
   checkedOn: CALENDAR_SNAPSHOT_CHECKED_ON,
  })),
 ].filter(event => !active.has(event.providerId) && !live.some(reported =>
  reported.id === event.id || (event.providerId === 'us-bls' && reported.id.startsWith('us-bls-cpi-') &&
   (reported.period === event.period || reported.localDate === event.localDate))));
 const issuers = issuerSchedules.map(event => ({
  ...event, market: 'TW', kind: 'issuer',
  status: event.at ? 'scheduled' : 'time-tbd', checkedOn: event.checkedOn ?? CALENDAR_SNAPSHOT_CHECKED_ON,
 }));
 const events = new Map();
 for (const event of [...fallback, ...issuers, ...INTERNATIONAL_ISSUER_SCHEDULE, ...OFFICIAL_EXCHANGE_EVENTS, ...live]) events.set(event.id, event);
 return [...events.values()];
}

function distributionEvents() {
 return OFFICIAL_DISTRIBUTION_SNAPSHOT.flatMap(record => {
  const dates = {
   'ex-dividend': record.dates.ex,
   payment: record.dates.pay,
  };
  return Object.entries(dates).filter(([, date]) => date).map(([kind, localDate]) => ({
   id: record.id + '-' + kind,
   market: record.market, kind, phase: kind === 'payment' ? 'pay' : 'ex',
   at: null, localDate, zone: record.zone, period: null,
   symbols: [record.symbol],
   status: record.status,
   source: record.source, url: record.url, checkedOn: record.checkedOn,
   title: kind === 'payment'
    ? {en: record.symbol + ' payment', 'zh-hant': record.symbol + ' 發放'}
    : {en: record.symbol + ' ex-dividend', 'zh-hant': record.symbol + ' 除息'},
   dividendId: record.id, amount: record.amount, currency: record.currency, units: record.units,
   dates: record.dates,
  }));
 });
}

function matchesCalendarKind(event, kind) {
 if (kind === 'all') return true;
 if (kind === 'schedule') return scheduleKinds.has(event.kind);
 if (kind === 'dividend') return Boolean(event.dividendId);
 return event.kind === kind;
}

export function selectFourMarketCalendarEvents({
 sources = [], market = '', kind = 'all', symbol, days = 10, now = Date.now(),
} = {}) {
 const nowMs = typeof now === 'string' ? Date.parse(now) : Number(now);
 const today = calendarLocalDate(nowMs);
 const horizon = Number.isInteger(days) ? Math.min(Math.max(days, 1), maximumDays) : 10;
 const endDay = addCalendarDays(today, horizon - 1);
 const matchesMarket = !market || market === 'all' || market === 'ALL';
 const normalizedSymbol = symbol?.trim().toUpperCase();
 const schedule = fourMarketSchedules(sources).filter(event =>
  futureStatuses.has(event.status) || (horizon === 1 && event.status === 'released'));
 return [...schedule, ...distributionEvents()]
  .filter(event => (matchesMarket || event.market === market) && matchesCalendarKind(event, kind))
  .filter(event => !normalizedSymbol || event.symbols.includes(normalizedSymbol))
  .map(event => {
   const todayInMarket = calendarLocalDate(nowMs, event.zone);
   const displayDate = event.at ? calendarLocalDate(event.at) : event.localDate;
   const upcoming = event.status !== 'released' &&
    (event.at ? Date.parse(event.at) >= nowMs : event.localDate >= todayInMarket);
   return {...event, displayDate, upcoming, isToday: event.at ? displayDate === today : event.localDate === todayInMarket};
  })
  .filter(event => horizon === 1 ? event.isToday : event.upcoming && event.displayDate <= endDay)
  .sort((a, b) => a.displayDate.localeCompare(b.displayDate) ||
   (a.at ?? '').localeCompare(b.at ?? '') || a.id.localeCompare(b.id));
}

function latestCheck(values) {
 return values.filter(Boolean).sort().at(-1) ?? null;
}

export function selectFourMarketCalendarSummary({
 sources = [], market = '', kind = 'schedule', days = 10, now = Date.now(),
} = {}) {
 const events = selectFourMarketCalendarEvents({sources, market, kind, days, now});
 const isDividend = ['dividend', 'ex-dividend', 'payment'].includes(kind);
 const markets = MARKET_CODES.includes(market) ? [market] : MARKET_CODES;
 const snapshotCurrent = calendarLocalDate(now) <= addCalendarDays(CALENDAR_SNAPSHOT_CHECKED_ON, snapshotFreshForDays);
 const tracked = isDividend ? OFFICIAL_DISTRIBUTION_SNAPSHOT
  : fourMarketSchedules([]).filter(event => matchesCalendarKind(event, kind));
 const hasMacroFeed = ['all', 'schedule', 'macro', 'policy'].includes(kind);
 return markets.map(currentMarket => {
  const matching = events.filter(event => event.market === currentMarket);
  const relevantSources = hasMacroFeed ? sources.filter(source => source.market === currentMarket) : [];
  const covered = relevantSources.some(source => source.status === 'ok');
  const hasSnapshot = tracked.some(event => event.market === currentMarket);
  const checkedOn = latestCheck([
   ...matching.map(event => event.checkedOn),
   ...relevantSources.map(source => source.checkedOn ?? source.checkedAt?.slice(0, 10)),
   hasSnapshot ? CALENDAR_SNAPSHOT_CHECKED_ON : null,
  ]);
  const payments = isDividend ? matching.filter(event => event.kind === 'payment') : [];
  const featured = payments.find(event => event.status === 'confirmed') ?? payments[0] ?? matching[0];
  let status = 'not-connected';
  if (featured) status = 'ready';
  else if (covered || (hasSnapshot && snapshotCurrent)) status = 'no-events';
  else if (hasSnapshot || relevantSources.length) status = 'delayed';
  return {market: currentMarket, events: featured ? [featured] : [], coverage: covered ? 'official' : 'tracked', status, checkedOn};
 });
}

export function selectDividendDistributions({market = '', symbol, now = Date.now()} = {}) {
 const normalizedSymbol = symbol?.trim().toUpperCase();
 return OFFICIAL_DISTRIBUTION_SNAPSHOT
  .filter(record => (!market || record.market === market) && (!normalizedSymbol || record.symbol === normalizedSymbol))
  .map(record => {
   const date = record.dates.pay ?? record.dates.ex ?? record.dates.record ?? record.dates.announced ?? '';
   const upcoming = Boolean((record.dates.pay ?? record.dates.ex) && date >= calendarLocalDate(now, record.zone));
   return {...record, dates: {...record.dates}, upcoming, date};
  })
  .sort((a, b) => Number(b.upcoming) - Number(a.upcoming) ||
   (a.upcoming ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
}

export function selectDistributionYields({market = '', symbol} = {}) {
 const normalizedSymbol = symbol?.trim().toUpperCase();
 return OFFICIAL_DISTRIBUTION_YIELDS.filter(record =>
  (!market || record.market === market) && (!normalizedSymbol || record.symbol === normalizedSymbol))
  .map(record => ({...record}));
}
