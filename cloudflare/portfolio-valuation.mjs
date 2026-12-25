import {filingURL, METRICS} from '../app/equity-engine.mjs';
import {sitcaNavUrl,taiwanFundSymbols,twseCloseUrl} from './taiwan-valuation-evidence.mjs';

const dayLength = 86400000;
const accession = /^\d{10}-\d{2}-\d{6}$/;
const forms = /^(10-[KQ]|20-F)(\/A)?$/;
const labels = {
 eps: ['Trailing diluted GAAP EPS', '近十二個月 GAAP 稀釋每股盈餘'],
 revenue: ['Trailing revenue', '近十二個月營收'],
 growth: ['Comparable period revenue growth (%)', '可比期間營收年增率（%）'],
 operatingCashFlow: ['Trailing operating cash flow', '近十二個月營業現金流'],
 capitalExpenditure: ['Trailing PP&E cash purchases', '近十二個月設備現金支出'],
 cashFlow: ['Operating cash flow less PP&E cash purchases', '近十二個月營業現金流減購置設備現金'],
 fcfPerShare: ['Trailing cash-flow proxy per diluted share', '每稀釋股近十二個月自由現金流代理值'],
 sample: ['Verified closes in the valuation window', '比較期間的已核實收盤筆數']
};
const gaps = {
 'latest-close': ['Latest completed-session close', '最近完成交易日的已核實收盤價'],
 'close-conflict': ['Unadjusted close sources disagree for this session', '同一交易日的不調整收盤價來源不一致'],
 'issuer-id': ['Official listing identity and filing data', '已核實的掛牌識別與財報資料'],
 'filing-fetch': ['Latest regulator financial statements', '最新監管申報的財務數據'],
 'earnings-source': ['Check SEC disclosures for earnings available by the research cutoff', '待核對研究截止前的 SEC 財報公告'],
 'new-results': ['Incorporation of new earnings into the model', '最新業績尚待納入估值'],
 'recent-period': ['Current reporting-period financial statements', '最近一期財報數據'],
 'normalized-earnings': ['Reconcile the one-time tax benefit in Qualcomm earnings', '待核對高通盈餘的一次性所得稅利益'],
 'profitable-eps': ['Sustainable per-share earnings or a supported alternative valuation', '可持續每股盈餘或具足夠資料的替代估值'],
 'revenue-growth': ['Comparable-period revenue growth', '同口徑營收成長率'],
 'cash-flow-cross-check': ['Trailing cash flow and capex reconciliation', '近十二個月現金流與設備支出核對'],
 'fund-history': ['20 completed-session closes on a consistent split-adjusted basis', '20 個完成交易日、口徑一致的拆股調整收盤價'],
 'fund-price-basis': ['Reconcile the split-adjusted history with the regular-session close', '核對拆股調整歷史行情與正式收盤價的口徑'],
 'tw-market-session': ['The latest completed TWSE trading session', '待核對臺灣證交所最近完成的交易日'],
 'tw-fund-nav': ['The official TWD net asset value for the same trading session', '待取得相同交易日的新臺幣官方淨值'],
 'local-facts': ['Local reporting currency, exchange price and issuer fundamentals', '本地幣別、交易所行情與發行人財務證據'],
 'model-suitability': ['An asset-specific valuation basis with verified inputs', '適用於此標的的估值方法與完整證據']
};
const equityText = {
 summary: ['Read earnings and the cash-flow cross-check together. The scenarios show how far values move under different earnings growth and multiple assumptions.', '把每股盈餘與現金流驗證一起看。三種情境顯示盈餘增速、估值倍數變化對價格的影響。'],
 invalidation: ['Recompute on new earnings, guidance changes, a split, or a material deterioration in margins or cash generation. A low price alone does not confirm the thesis.', '新財報、財測調整、股票分割，或利潤率與現金流明顯惡化時應重新估值。降到觀察價仍須核對原假設。']
};
const fundText = {
 summary: ['This is a recent same-fund market range. It measures entry and review levels within the observed price distribution. NAV, costs, concentration and the benchmark still need review.', '以同一 ETF 的近期行情分布計算分批價格。還需核對淨值、費用、持股集中度和基準表現。'],
 invalidation: ['Recheck after an index change, material premium or discount, a distribution, or a break below the observed range.', '指數改編、溢折價擴大、配息除息，或跌出歷史樣本範圍時，重新檢查條件。']
};
const fairValueBasis = {
 en: 'One-year-forward EPS × scenario P/E. Growth is anchored to comparable reported revenue growth, shrunk toward 5% and capped. Multiples are method assumptions. Free cash flow is an independent cross-check.',
 zh: '以一年遠期 EPS 乘各情境本益比。EPS 成長率從同期間營收年增率出發，向 5% 收斂並限制上下界。倍數為模型假設，自由現金流另作驗證。'
};
const fundBasis = {
 en: '20 distinct completed sessions. The lower quartile, median and upper quartile describe market prices. This analysis does not estimate NAV or portfolio intrinsic value.',
 zh: '使用 20 個不同且已完成的交易日。下四分位數、中位數和上四分位數描述市場價格。另查官方淨值及成分估值。'
};
const bilingual = ([en, zh]) => ({en, zh});
const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
const price = value => Number.isFinite(value) && value >= 1e-6 && value <= 999999999;
const between = (value, low, high) => Math.min(high, Math.max(low, value));
function isDay(value) {
 return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString().slice(0, 10) === value;
}
const elapsedDays = (start, end) => (Date.parse(end) - Date.parse(start)) / dayLength + 1;
const nextYear = value => Number(value.slice(0, 4)) + 1;
const factsFor = (raw, tag, unit) => raw?.facts?.['us-gaap']?.[tag]?.units?.[unit] ?? [];

function normalizedDurationFacts(raw, tags, unit, asOf) {
 return tags.flatMap((tag, preference) => factsFor(raw, tag, unit).flatMap(fact => {
  if (!isDay(fact.start) || !isDay(fact.end) || !isDay(fact.filed) || fact.end >= asOf || fact.filed >= asOf
   || fact.filed < fact.end || !forms.test(fact.form) || !accession.test(fact.accn) || !Number.isFinite(fact.val)) return [];
  const duration = elapsedDays(fact.start, fact.end);
  return duration >= 75 && duration <= 385 ? [{...fact, duration, tag, preference}] : [];
 }));
}

const newest = (a, b) => b.end.localeCompare(a.end) || b.filed.localeCompare(a.filed) || a.preference - b.preference || b.accn.localeCompare(a.accn);
const fiscalYear = fact => fact.duration >= 350;
const comparableDuration = (left, right) => Math.abs(left.duration - right.duration) <= 8 && Math.abs(elapsedDays(left.end, right.end) - 365) <= 9;

function trailingMetric(facts, anchor) {
 const latest = facts.filter(row => row.end === anchor.end && row.start === anchor.start).sort(newest)[0];
 if (!latest) return null;
 const comparable = facts.filter(row => row.tag === latest.tag && comparableDuration(row, latest)).sort(newest)[0];
 if (fiscalYear(latest)) return {value: latest.val, comparable, latest, facts: [latest]};
 const priorYear = facts.filter(row => row.tag === latest.tag && fiscalYear(row) && elapsedDays(row.end, latest.start) >= 1
  && elapsedDays(row.end, latest.start) <= 3).sort(newest)[0];
 if (!comparable || !priorYear || priorYear.end <= comparable.end) return null;
 return {value: priorYear.val + latest.val - comparable.val, comparable, latest, facts: [latest, comparable, priorYear]};
}

export function secValuationFacts(raw, cik, asOf) {
 if (!raw || Number(raw.cik) !== Number(cik) || !isDay(asOf)) return null;
 const data = (tags, unit = 'USD') => normalizedDurationFacts(raw, tags, unit, asOf);
 const revenueData = data(METRICS.revenue);
 const end = [...revenueData].sort(newest)[0]?.end;
 const anchor = revenueData.filter(row => row.end === end).sort((a, b) => b.duration - a.duration || newest(a, b))[0];
 if (!anchor) return null;
 const revenue = trailingMetric(revenueData, anchor);
 const eps = trailingMetric(data(['EarningsPerShareDiluted'], 'USD/shares'), anchor);
 const cash = trailingMetric(data(METRICS.operatingCashFlow), anchor);
 const capex = trailingMetric(data(METRICS.capitalExpenditure), anchor);
 const shares = data(['WeightedAverageNumberOfDilutedSharesOutstanding'], 'shares').filter(row => row.end === anchor.end)
  .sort((a, b) => a.duration - b.duration || newest(a, b))[0];
 const latestUrl = filingURL(cik, anchor.accn);
 const cashFlow = cash && capex && capex.value >= 0 ? cash.value - capex.value : null;
 const inputs = [];
 function put(key, value, fact) {
  if (Number.isFinite(value) && fact) inputs.push({key, label: bilingual(labels[key]), value, date: fact.end, url: filingURL(cik, fact.accn)});
 }
 put('eps', eps?.value, eps?.latest);
 put('revenue', revenue?.value, revenue?.latest);
 const growth = revenue?.comparable?.val > 0 ? revenue.latest.val / revenue.comparable.val - 1 : null;
 put('growth', growth === null ? null : growth * 100, revenue?.latest);
 put('operatingCashFlow', cash?.value, cash?.latest);
 put('capitalExpenditure', capex?.value, capex?.latest);
 put('cashFlow', cashFlow, cash?.latest);
 if (shares?.val > 0 && cashFlow !== null) put('fcfPerShare', cashFlow / shares.val, shares);
 const sources = [...new Map([anchor, ...(revenue?.facts ?? []), ...(eps?.facts ?? []), ...(cash?.facts ?? []), ...(capex?.facts ?? [])]
  .concat(shares?.val > 0 && cashFlow !== null ? [shares] : [])
  .map(fact => [fact.accn, {title: `SEC ${fact.form} · ${fact.filed}`, url: filingURL(cik, fact.accn), date: fact.filed, kind: 'filing'}])).values()];
 return {end: anchor.end, filed: anchor.filed, latestUrl, eps: eps?.value ?? null, growth, cashFlow, inputs, sources};
}

function workdayEvidence(asOf, resultsDate) {
 const filed = '2026-11-24';
 if (asOf <= filed || elapsedDays(filed, asOf) > 105 || (resultsDate && resultsDate > filed)) return null;
 const issuer = 'https://investor.workday.com/news-and-events/press-releases/news-details/2026/Workday-Announces-Fiscal-2027-Third-Quarter-Financial-Results/default.aspx';
 const sec = 'https://www.sec.gov/Archives/edgar/data/1327811/000132781126000058/0001327811-26-000058-index.htm';
 const previous = 'https://www.sec.gov/Archives/edgar/data/1327811/000132781126000010/wday-01312026x991.htm';
 const value = (key,en,zh,amount,url=issuer) => ({key,label:{en,zh},value:amount,date:'2026-10-31',url});
 return {
  end: '2026-10-31', filed, eps: 10.80, firstFiscalYear: 2028,
  growthRates: {bear: .06, base: .10, bull: .14}, multiples: {bear: 13.5, base: 16.5, bull: 19},
  cashFlow: 2_985_000_000,
  inputs: [value('adjustedYtdEps','Reported nine-month adjusted diluted EPS','已公告前九個月調整後稀釋 EPS',8.23),
   value('gaapQuarterEps','Quarterly GAAP diluted EPS','當季 GAAP 稀釋 EPS',.96,sec),
   value('growth','Quarterly subscription revenue growth (%)','當季訂閱營收年增率（%）',12.8),
   value('backlogGrowth','12-month subscription backlog growth (%)','12 個月訂閱待認列收入年增率（%）',12.3),
   value('fcf','Trailing company-defined free cash flow','公司口徑近十二個月自由現金流',2_985_000_000),
   value('fcfPerShare','Trailing free cash flow per latest diluted share','近十二個月自由現金流／最新稀釋股數',2_985 / 246),
   value('fcfAfterSbcPerShare','Cash flow after SBC sensitivity per latest diluted share','扣股份給付敏感度測試後的每股現金流',(2_985 - 1_685) / 246)],
  sources: [{title:'Workday fiscal Q3 2027 results and outlook',url:issuer,date:filed,kind:'issuer'},
   {title:'SEC Form 10-Q · October 31, 2026',url:sec,date:filed,kind:'filing'},
   {title:'Workday fiscal Q4 2026 results and free-cash-flow reconciliation',url:previous,date:'2026-02-24',kind:'issuer'}],
  summary: ['Subscription growth and backlog support the forecast. Compare GAAP and adjusted profit and check how paid AI adoption changes recurring revenue and cash flow.', '訂閱成長與待認列收入支持營收情境。一起比較 GAAP、調整後獲利，並追蹤 AI 付費採用是否提高經常性營收與現金流。'],
  invalidation: ['Recompute if the next quarter misses the $2.60B subscription revenue outlook, backlog slows materially, or cash conversion after dilution weakens.', '若下季訂閱營收低於 26 億美元財測、待認列收入成長明顯放緩，或考慮稀釋後的現金轉換轉弱，重新估算買賣參考價。']
 };
}

const qualcommTaxPeriod = '2026-09-27';
function normalizeQualcommEarnings(facts) {
 const annual = filingURL('0000804328','0000804328-26-000128');
 if (facts.end!==qualcommTaxPeriod || facts.latestUrl!==annual || !Number.isFinite(facts.eps) || Math.abs(facts.eps-12.70)>.001) return null;
 const release='https://www.sec.gov/Archives/edgar/data/804328/000080432826000127/qcom092726erex991.htm';
 const eps=7.38;
 return {...facts,eps,earningsBasis:{
  en:'Qualcomm fiscal 2026 reported diluted EPS was USD 12.70. Removing the disclosed USD 5.32 tax benefit gives USD 7.38 for this scenario. Apply the scenario growth and multiples to that base and cross-check free cash flow.',
  zh:'高通 2026 財年公布的稀釋 EPS 為 12.70 美元。扣除揭露的一次性所得稅利益每股 5.32 美元後，以 7.38 美元為情境基準，再套用成長率、本益比及現金流覆核。'
 },inputs:[...(facts.inputs??[]),{key:'normalizedEps',label:{en:'Diluted EPS excluding the disclosed tax benefit',zh:'扣除已揭露稅務利益後的稀釋 EPS'},
  value:eps,date:qualcommTaxPeriod,url:release}],
 sources:[{kind:'filing',title:'Qualcomm fiscal 2026 results · income tax benefit',date:'2026-11-04',url:release},...(facts.sources??[])]};
}

function equityScenarios(facts, curated) {
 const baseGrowth = between(.05 + .5 * ((facts.growth ?? .05) - .05), -.04, .18);
 const rates = facts.growthRates ?? {bear: baseGrowth - .06, base: baseGrowth, bull: baseGrowth + .06};
 const midMultiple = between(15 + baseGrowth * 30, 11, 23);
 const multiples = facts.multiples ?? {bear: midMultiple - 3, base: midMultiple, bull: midMultiple + 3};
 const cases = ['bear', 'base', 'bull'];
 const byCase = calculate => Object.fromEntries(cases.map(name => [name, calculate(name)]));
 const annualEps = (name, year) => facts.eps * (1 + rates[name]) ** year;
 const forecast = [1, 2, 3].map(year => ({year: (facts.firstFiscalYear ?? nextYear(facts.end)) + year - 1,
  ...byCase(name => round(annualEps(name, year)))}));
 const scenarios = byCase(name => round(annualEps(name, 1) * multiples[name]));
 const reference = scenarios.base;
 const format = curated ? Math.round : round;
 return {forecast, scenarios, assumptions: {baseEps: facts.eps, growthRates: rates, multiples, basis: curated ? {
  en: 'Workday model: $8.23 reported nine-month adjusted diluted EPS + assumed $2.57 fourth-quarter EPS. One-year-forward adjusted EPS × scenario multiple.',
  zh: 'Workday 模型採已公告前九個月調整後稀釋 EPS 8.23 美元，加上假設第四季 EPS 2.57 美元。估值為下一財年調整後 EPS 乘各情境倍數。'
 } : facts.earningsBasis??fairValueBasis}, levels: {
  firstBuy: format(reference * .84), add: format(reference * .79), deepBuy: format(reference * .74),
  trim: curated ? 215 : format(reference * 1.10), trimUpper: curated ? 230 : Math.max(format(reference * 1.10),scenarios.bull),
  reentry: format(reference * .84)
 }};
}

function empiricalQuantile(values, q) {
 const index = (values.length - 1) * q;
 const lower = Math.floor(index);
 return values[lower] + (values[Math.ceil(index)] - values[lower]) * (index - lower);
}

function recentFundCloses(history, sessions, symbol) {
 const available = new Map((history ?? []).filter(row => row.symbol === symbol && price(row.close)).map(row => [row.session_date,row.close]));
 return sessions.map(day => available.get(day));
}

function observedFundRange(listing, history, sessions, closeSource) {
 if (sessions.length !== 20 || !closeSource) return null;
 const values = recentFundCloses(history, sessions, listing.symbol);
 if (!Array.isArray(values) || !values.every(price)) return null;
 const sorted = [...values].sort((a,b) => a-b);
 const quantile = fraction => round(empiricalQuantile(sorted, fraction));
 const scenarios = {bear: quantile(.25), base: quantile(.50), bull: quantile(.75)};
 if (scenarios.bear >= scenarios.bull || quantile(.05)<=0) return null;
 return {forecast: [], scenarios, assumptions: {basis: fundBasis}, levels: {
  firstBuy: scenarios.bear, add: quantile(.15), deepBuy: quantile(.05), trim: quantile(.90),
  trimUpper: quantile(1), reentry: scenarios.bear
 }, inputs: [{key:'sample',label:bilingual(labels.sample),value:values.length,date:sessions[0],url:closeSource.url}],
  adjustedClose:values[0]};
}

function validatedSources(evidence, asOf) {
 const result = new Map();
 for (const item of evidence ?? []) {
  if (!item || !isDay(item.date) || item.date > asOf || typeof item.url !== 'string' || typeof item.title !== 'string'
   || !['filing','issuer','news','market'].includes(item.kind)) continue;
  try {
   const url = new URL(item.url);
   if (url.protocol === 'https:' && !url.username && !url.password) result.set(url.href, {...item, title:item.title.slice(0,160),url:url.href});
  } catch {continue;}
 }
 return [...result.values()].slice(0, 14);
}

function buildTaiwanValuation({listing,asOf,session,quote:observedQuote,quoteEvidence,fundNav,filings}) {
 const {market,symbol}=listing;
 const target=isDay(session)&&session<=asOf?session:null;
 const sources=validatedSources(quoteEvidence,asOf).filter(source=>source.kind==='market'&&source.date===target&&source.url===twseCloseUrl);
 const quote=sources.length&&observedQuote?.sessionDate===target&&price(observedQuote.price)?observedQuote:null;
 const fund=taiwanFundSymbols.has(symbol);
 const nav=fund&&fundNav?.date===target&&fundNav.url===sitcaNavUrl&&price(fundNav.value)?fundNav:null;
 const missing=[];
 if (!target) missing.push('tw-market-session');
 if (!quote) missing.push('latest-close');
 if (fund&&!nav) missing.push('tw-fund-nav');
 if (!fund) missing.push('local-facts');
 const ready=fund&&missing.length===0;
 const inputs=nav?[{key:'nav',label:bilingual(['Published TWD NAV','官方新臺幣淨值']),value:nav.value,date:target,url:nav.url}]:[];
 if (ready) inputs.push({key:'premiumDiscount',label:bilingual(['Close vs. NAV (%)','收盤溢折價（%）']),
  value:Math.round((quote.price/nav.value-1)*10000)/100,date:target,url:nav.url});
 const evidence=validatedSources([...sources,...(nav?[{kind:'issuer',date:target,title:'SITCA / FSC · official daily NAV',url:nav.url}]:[]),...(filings??[])],asOf);
 return {schemaVersion:1,market,symbol,asOf,currency:'TWD',method:fund?'tw-etf-nav-reference':'twse-close-reference',
  status:ready?'ready':'insufficient',marketSession:target,quote,levels:null,scenarios:null,forecast:[],
  assumptions:fund?{basis:bilingual(['TWSE TWD regular-session close divided by the published same-session TWD NAV, less one.','臺灣證交所正式收盤價除以同交易日公告的新臺幣淨值，再減 1。'])}:null,
  summary:bilingual(ready?['Compare the official close with the same-session NAV to see the observed premium or discount.','核對正式收盤與同日淨值，可看出實際收盤溢折價。']:
   ['Review the available close and wait for the missing evidence.','先看現有收盤資料，待補齊所列證據後再核對。']),
  invalidation:bilingual(['Recheck after an exchange adjustment, fund split or revised NAV publication.','交易所更正、ETF 分割或發行機構修訂淨值後，應重新核對。']),
  missing,missingDetails:missing.map(key=>({key,...bilingual(gaps[key])})),evidence,inputs,financialPeriod:null,filingDate:null,signal:'pending'};
}

export function buildDailyValuation({listing, asOf, session, quote:observedQuote = null, quoteEvidence = [], facts, filings, history, sessions = [], secUnavailable = false, secNewsUnavailable = false, closeConflict = false, taiwanEvidence}) {
 const {market,symbol} = listing;
 if (market==='TW'&&taiwanEvidence) return buildTaiwanValuation({listing,asOf,filings,...taiwanEvidence});
 const expectedSession = market === 'US' ? session : null;
 const closeSources = validatedSources(quoteEvidence,asOf).filter(source=>source.kind==='market' && source.date===expectedSession);
 const quote = !closeConflict && closeSources.length && observedQuote?.sessionDate===expectedSession && price(observedQuote.price) ? observedQuote : null;
 const recentResults = (filings ?? []).filter(row => row.earnings === true && isDay(row.date) && row.date <= asOf)
  .map(row => row.date).sort().at(-1);
 const verifiedWorkday = market === 'US' && symbol === 'WDAY' ? workdayEvidence(asOf, recentResults) : null;
 if (verifiedWorkday && (!facts || facts.end <= verifiedWorkday.end)) facts = verifiedWorkday;
 const normalizeEarnings=market==='US' && symbol==='QCOM' && facts?.end>=qualcommTaxPeriod
  && elapsedDays(qualcommTaxPeriod,facts.end)<350;
 const normalized=normalizeEarnings ? normalizeQualcommEarnings(facts) : null;
 if (normalized) facts=normalized;
 const curated = facts && facts === verifiedWorkday;
 const fund = listing.family === 'fund';
 const marketRange = fund && sessions[0]===expectedSession ? observedFundRange(listing, history, sessions, closeSources[0]) : null;
 const missing = [];
 if (!quote) missing.push(closeConflict?'close-conflict':'latest-close');
 if (market !== 'US') missing.push('local-facts');
 else if (fund) {
  if (!marketRange) missing.push('fund-history');
  else if (quote && Math.abs(quote.price-marketRange.adjustedClose)>=.0001) missing.push('fund-price-basis');
 }
 else if (listing.unsupported) missing.push('model-suitability');
 else if (!listing.cik) missing.push('issuer-id');
 else if (secNewsUnavailable) missing.push('earnings-source');
 else if (secUnavailable && !curated) missing.push('filing-fetch');
 else if (!facts || elapsedDays(facts.end, asOf) > 156) missing.push('recent-period');
 else if (recentResults > facts.filed) missing.push('new-results');
 else if (normalizeEarnings && !normalized) missing.push('normalized-earnings');
 else {
  if (!price(facts.eps) || !price(facts.eps * .74 * 8) || round(facts.eps * .74 * 8)===0) missing.push('profitable-eps');
  if (!curated && !Number.isFinite(facts.growth)) missing.push('revenue-growth');
  if (!Number.isFinite(facts.cashFlow)) missing.push('cash-flow-cross-check');
 }
 const acceptable = missing.every(key => key === 'latest-close' || key === 'close-conflict');
 const candidate = acceptable ? (marketRange ?? equityScenarios(facts, curated)) : null;
 const model = candidate && Object.values(candidate.levels).every(price) && Object.values(candidate.scenarios).every(price)
  && candidate.levels.firstBuy < candidate.levels.trim ? candidate : null;
 if (candidate && !model) missing.push('model-suitability');
 const method = fund ? 'fund-market-range' : curated ? 'workday-forward-eps' : 'equity-forward-eps';
 const materialEarnings=(filings??[]).filter(source=>source.earnings===true);
 const evidence = validatedSources([...(quote || marketRange ? closeSources : []), ...materialEarnings,
  ...(facts?.sources ?? []), ...(filings ?? [])], asOf);
 const text = curated ? verifiedWorkday : fund ? fundText : equityText;
 const current = quote;
 const signal = !model || !current ? 'pending' : current.price >= model.levels.trim ? 'trim' : current.price <= model.levels.deepBuy ? 'deepBuy'
  : current.price <= model.levels.add ? 'add' : current.price <= model.levels.firstBuy ? 'firstBuy' : 'wait';
 return {schemaVersion:1, market, symbol, asOf, status:model ? 'ready' : 'insufficient', method,
  currency:market === 'TW' ? 'TWD' : 'USD', quote, scenarios:model?.scenarios ?? null,
  levels:model?.levels ?? null, forecast:model?.forecast ?? [], assumptions:model?.assumptions ?? null,
  summary:bilingual(model ? text.summary : ['Recheck the missing evidence before using a valuation threshold.','補齊列出的資料後，再評估買賣參考價。']),
  invalidation:bilingual(text.invalidation), missing, missingDetails:missing.map(key=>({key,...bilingual(gaps[key])})),
  evidence, inputs:model?.inputs ?? facts?.inputs ?? [], financialPeriod:facts?.end ?? null, filingDate:facts?.filed ?? null, signal};
}

// A pre-split FY plus two post-split YTD EPS values cannot be combined.
// BKNG first traded on the new share basis on 2026-04-06 (25:1).
// https://www.sec.gov/Archives/edgar/data/1075531/000130817926000310/bkng_courtesy-pdf.pdf
// Quarantine the mixed-period projection until a post-split full fiscal year.
// Keep historical receipts, the verified close and the scheduled pipeline intact.
function needsSplitReview(row,day) {
 return row.market==='US'&&row.symbol==='BKNG'&&day>='2026-04-06'&&row.method==='equity-forward-eps'
  &&row.status==='ready'&&(!isDay(row.financialPeriod)||row.financialPeriod<'2026-12-31');
}
function withSplitReview(row) {
 const reason={key:'split-basis',en:'Reconcile per-share earnings after the 25-for-1 split before comparing prices.',
  zh:'一拆二十五後的每股盈餘基準待核對，暫不比較估值。'};
 return {...row,status:'insufficient',signal:'pending',levels:null,scenarios:null,forecast:[],assumptions:null,
  inputs:(row.inputs??[]).filter(input=>input.key!=='eps'),missing:[...(row.missing??[]),reason.key],
  missingDetails:[reason,...(row.missingDetails??[])],summary:{en:reason.en,zh:reason.zh}};
}

export function withPublishedPortfolioResearch(valuations, day) {
 if(isDay(day)&&valuations?.listings?.some(row=>needsSplitReview(row,day))){
  valuations={...valuations,listings:valuations.listings.map(row=>needsSplitReview(row,day)?withSplitReview(row):row)};
 }
 const publishedDay='2026-12-02';
 if (!isDay(day)||day<publishedDay||elapsedDays(publishedDay,day)>7||
  valuations?.listings?.some(row=>row.market==='US'&&row.symbol==='WDAY')) return valuations;
 const study=buildDailyValuation({listing:{market:'US',symbol:'WDAY',cik:'0001327811'},asOf:publishedDay});
 return {...(valuations??{day,run:null}),listings:[...(valuations?.listings??[]),{...study,publishedResearch:true}]};
}
