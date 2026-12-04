import {calendar} from './research-path-data.mjs';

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
