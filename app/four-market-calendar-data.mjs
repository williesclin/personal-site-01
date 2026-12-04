export const MARKET_CODES = Object.freeze(['US', 'JP', 'KR', 'TW']);

export const MARKET_ZONES = Object.freeze({
 US: 'America/New_York',
 JP: 'Asia/Tokyo',
 KR: 'Asia/Seoul',
 TW: 'Asia/Taipei',
});

const bilingual = (en, zh) => ({en, 'zh-hant': zh});

export const MARKET_LABELS = Object.freeze({
 US: bilingual('United States', '美股'),
 JP: bilingual('Japan', '日股'),
 KR: bilingual('South Korea', '韓股'),
 TW: bilingual('Taiwan', '台股'),
});

export const CALENDAR_SNAPSHOT_CHECKED_ON = '2026-12-05';

const snapshotProviders = {
 'tw-dgbas': ['TW', 'DGBAS', 'https://eng.stat.gov.tw/News_NoticeCalendar_EN.aspx?n=4011&Dept=4527'],
 'jp-cao-gdp': ['JP', 'Cabinet Office, Japan', 'https://www.esri.cao.go.jp/en/sna/kouhyou/kouhyou_top.html'],
 'jp-boj': ['JP', 'Bank of Japan', 'https://www.boj.or.jp/en/about/calendar/index.htm'],
 'kr-bok': ['KR', 'Bank of Korea', 'https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?menuNo=400359'],
};

function macro(providerId, key, kind, en, zh, localDate, at, period = null, reference = {}) {
 const [market, source, url] = snapshotProviders[providerId];
 return {
  id: providerId + '-' + key,
  providerId, market, kind, title: bilingual(en, zh), localDate, at, period,
  zone: MARKET_ZONES[market], symbols: [], source, url,
  status: at ? 'scheduled' : 'time-tbd', checkedOn: CALENDAR_SNAPSHOT_CHECKED_ON, ...reference,
 };
}

export const OFFICIAL_CALENDAR_SNAPSHOT = [
 macro('tw-dgbas', 'cpi-2026-11', 'macro', 'Taiwan CPI', '台灣消費者物價指數（CPI）',
  '2026-12-08', '2026-12-08T08:00:00Z', '2026-11',
  {urlZh: 'https://www.stat.gov.tw/ConferenceInfo.aspx?n=4672&s=49438'}),
 macro('tw-dgbas', 'trade-2026-11', 'macro', 'Taiwan exports and imports', '台灣進出口貿易統計',
  '2026-12-09', '2026-12-09T08:00:00Z', '2026-11',
  {source: 'Taiwan Ministry of Finance', url: 'https://www.mof.gov.tw/singlehtml/384fb3077bb349ea973e7fc6f13b6974?cntId=f9fc5a222a1148e6b642c711a7b507fb'}),
 macro('jp-cao-gdp', '2026-q3-second', 'macro', 'Japan GDP · second preliminary estimate', '日本 GDP（二次初估）',
  '2026-12-08', '2026-12-07T23:50:00Z', '2026-Q3'),
 macro('jp-boj', '2026-12-18-policy-statement', 'policy', 'Bank of Japan policy statement', '日本銀行貨幣政策聲明',
  '2026-12-18', null),
 macro('kr-bok', '2026-12-08-balance-of-payments', 'macro', 'South Korea balance of payments · preliminary', '南韓國際收支（初值）',
  '2026-12-08', '2026-12-07T23:00:00Z', '2026-10'),
 macro('kr-bok', '2026-12-09-gni', 'macro', 'South Korea gross national income · preliminary', '南韓國民所得毛額（初值）',
  '2026-12-09', '2026-12-08T23:00:00Z', '2026-Q3'),
 macro('kr-bok', '2026-12-15-liquidity', 'macro', 'South Korea money and liquidity', '南韓貨幣與流動性',
  '2026-12-15', '2026-12-15T03:00:00Z', '2026-10'),
];

const microsoftDate = 'https://news.microsoft.com/source/2026/09/15/microsoft-announces-quarterly-dividend-increase-7/';
const samsungDate = 'https://www.samsung.com/global/ir/reports-disclosures/public-disclosure-view.84796/';
const toyotaResults = 'https://global.toyota/pages/global_toyota/ir/financial-results/2027_2q_summary_en.pdf';
const skHynixDisclosure = 'https://www.sec.gov/Archives/edgar/data/2120882/000119312526435015/d236994d6k.htm';
const sgovFund = 'https://www.ishares.com/us/products/314116/ishares-0-3-month-treasury-bond-etf';
const iSharesTimetable = 'https://www.ishares.com/us/literature/shareholder-letters/isharesandblackrocketfsdistributionschedule.pdf';
const twseDividends = 'https://wwwc.twse.com.tw/zh/ETFortune/dividendList';
const broadcomEarnings = 'https://investors.broadcom.com/news-releases/news-release-details/broadcom-inc-announce-fourth-quarter-and-fiscal-year-2026';

export const INTERNATIONAL_ISSUER_SCHEDULE = [
 {
  id: 'msft-2026-annual-shareholder-meeting',
  at: '2026-12-08T16:30:00Z',
  localDate: '2026-12-08',
  period: '2026',
  market: 'US',
  kind: 'issuer',
  symbols: ['MSFT'],
  zone: 'America/Los_Angeles',
  source: 'Microsoft',
  url: 'https://www.microsoft.com/en-us/investor/annual-meeting',
  title: bilingual('Microsoft annual shareholder meeting', 'Microsoft 股東常會'),
  status: 'scheduled',
  checkedOn: CALENDAR_SNAPSHOT_CHECKED_ON,
 },
 {
  id: 'avgo-2026-q4-earnings-call',
  at: '2026-12-09T22:00:00Z',
  localDate: '2026-12-09',
  period: 'FY2026-Q4',
  market: 'US',
  kind: 'earnings',
  symbols: ['AVGO'],
  zone: MARKET_ZONES.US,
  source: 'Broadcom IR',
  url: broadcomEarnings,
  title: bilingual('Broadcom FY2026 Q4 earnings call', 'Broadcom 2026 財年第四季財報電話會議'),
  status: 'scheduled',
  checkedOn: CALENDAR_SNAPSHOT_CHECKED_ON,
 },
];

export const KRX_YEAR_END_NOTICE = 'https://kind.krx.co.kr/external/dst/notice/11637/%5B%ED%95%9C%EA%B5%AD%EA%B1%B0%EB%9E%98%EC%86%8C%5D%202026%EB%85%84%20%EC%98%AC%EB%B9%BC%EB%AF%B8%EA%B3%B5%EC%8B%9C%20%EC%95%88%EB%82%B4.pdf';

const exchangeProviders = {
 US: ['us-nyse', 'NYSE', 'https://www.nyse.com/trade/hours-calendars'],
 JP: ['jp-jpx', 'Japan Exchange Group', 'https://www.jpx.co.jp/english/corporate/about-jpx/calendar/index.html'],
 KR: ['kr-krx', 'Korea Exchange', KRX_YEAR_END_NOTICE],
 TW: ['tw-twse', 'Taiwan Stock Exchange', 'https://www.twse.com.tw/zh/trading/holiday.html'],
};

export const OFFICIAL_EXCHANGE_EVENTS = [
 ['US', '2026-12-24', '2026-12-24T18:00:00Z', 'NYSE · Christmas Eve early close', '紐約證交所平安夜提前收市'],
 ['US', '2026-12-25', null, 'NYSE · Christmas Day closure', '紐約證交所聖誕節休市'],
 ['US', '2027-01-01', null, 'NYSE · New Year’s Day closure', '紐約證交所元旦休市'],
 ['JP', '2026-12-31', null, 'Tokyo Stock Exchange · year-end closure', '東京證交所年末休市'],
 ['JP', '2027-01-01', null, 'Tokyo Stock Exchange · New Year’s Day closure', '東京證交所元旦休市'],
 ['KR', '2026-12-25', null, 'KRX KOSPI/KOSDAQ · Christmas Day closure', '韓國交易所 KOSPI／KOSDAQ 聖誕節休市'],
 ['KR', '2026-12-31', null, 'KRX KOSPI/KOSDAQ · year-end closure', '韓國交易所 KOSPI／KOSDAQ 年末休市'],
 ['KR', '2027-01-01', null, 'KRX KOSPI/KOSDAQ · New Year’s Day closure', '韓國交易所 KOSPI／KOSDAQ 元旦休市'],
 ['TW', '2026-12-25', null, 'TWSE · Constitution Day closure', '臺灣證交所行憲紀念日休市',
  'https://www.twse.com.tw/rwd/zh/holidaySchedule/holidaySchedule?response=json&date=20260101'],
 ['TW', '2027-01-01', null, 'TWSE · New Year’s Day closure', '臺灣證交所元旦休市',
  'https://www.twse.com.tw/rwd/zh/holidaySchedule/holidaySchedule?response=json&date=20270101'],
].map(([market, localDate, at, en, zh, reference]) => {
 const [providerId, source, url] = exchangeProviders[market];
 return {
  id: market.toLowerCase() + '-exchange-holiday-' + localDate, providerId,
  market, kind: 'holiday', localDate, at, title: bilingual(en, zh), source, url: reference ?? url,
  period: null, zone: MARKET_ZONES[market], symbols: [],
  status: 'scheduled', checkedOn: CALENDAR_SNAPSHOT_CHECKED_ON,
 };
});

function distribution(market, symbol, period, units, currency, amount, dates, source, url, status = 'confirmed') {
 return {
  id: market.toLowerCase() + '-' + symbol.toLowerCase() + '-' + period,
  market, symbol, period, units, currency, amount, status, source, url,
  zone: MARKET_ZONES[market], checkedOn: CALENDAR_SNAPSHOT_CHECKED_ON,
  title: units === 'unit' ? bilingual(symbol + ' cash distribution', symbol + ' 現金配息')
   : bilingual(symbol + ' cash dividend', symbol + ' 現金股息'),
  dates: {announced: null, ex: null, record: null, pay: null, ...dates},
 };
}

export const OFFICIAL_DISTRIBUTION_SNAPSHOT = [
 distribution('TW', '006208', '2026-11', 'unit', 'TWD', 3.88,
  {announced: '2026-11-13', ex: '2026-11-17', record: '2026-11-23', pay: '2026-12-10'}, 'TWSE', twseDividends),
 distribution('TW', '0050', '2026-08', 'unit', 'TWD', 0.6,
  {announced: '2026-07-17', ex: '2026-07-21', record: '2026-07-27', pay: '2026-08-10'},
  'TWSE', 'https://www.twse.com.tw/zh/ETFortune/dividendList?endDate=2026&startDate=2026&stkNo=0050'),
 distribution('US', 'MSFT', '2026-12', 'share', 'USD', 0.98,
  {announced: '2026-09-15', ex: '2026-11-19', record: '2026-11-19', pay: '2026-12-10'}, 'Microsoft', microsoftDate),
 distribution('US', 'SGOV', '2026-12', 'unit', 'USD', 0.323116,
  {ex: '2026-12-01', record: '2026-12-01', pay: '2026-12-04'}, 'iShares', sgovFund),
 distribution('US', 'SGOV', '2026-12-extra', 'unit', 'USD', null,
  {ex: '2026-12-30', record: '2026-12-30', pay: '2027-01-05'}, 'iShares', iSharesTimetable, 'scheduled'),
 distribution('US', 'IVV', '2026-12', 'unit', 'USD', null,
  {ex: '2026-12-15', record: '2026-12-15', pay: '2026-12-18'}, 'iShares', iSharesTimetable, 'scheduled'),
 distribution('JP', '7203', '2026-11', 'share', 'JPY', 50,
  {announced: '2026-11-05', record: '2026-09-30', pay: '2026-11-26'}, 'Toyota Motor', toyotaResults),
 distribution('KR', '005930', '2026-11', 'share', 'KRW', 4601,
  {announced: '2026-10-29', record: '2026-09-30', pay: '2026-11-27'}, 'Samsung Electronics', samsungDate),
 {
  ...distribution('KR', '000660', '2026-q3', 'share', 'KRW', 20000,
   {announced: '2026-10-28', record: '2026-11-30'}, 'SK hynix · SEC Form 6-K', skHynixDisclosure),
  paymentWindow: {withinMonthsOfRecord: 1},
 },
];

export const OFFICIAL_DISTRIBUTION_YIELDS = [
 {market: 'US', symbol: 'SGOV', kind: 'sec-30-day', percent: 3.94, asOf: '2026-12-03', source: 'iShares', url: sgovFund},
 {market: 'US', symbol: 'SGOV', kind: 'trailing-12-month', percent: 3.64, asOf: '2026-12-03', source: 'iShares', url: sgovFund},
];
