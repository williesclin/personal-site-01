'use client';

import {useId, useState} from 'react';
import {completeValuationCount,valuationBudget,valuationDecision,valuationPendingState,valuationRunForDay,valuationStages} from './portfolio-valuation-view.mjs';
import {dailyPricePlan} from './portfolio-price-plan.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';
import {memberPublicLink,memberSecurityNewsLink,workspaceLanguageTag} from './workspace-locale.mjs';
import {actionCopy,conflictingSignalCopy} from './portfolio-action-view.mjs';
export {valuationAction} from './portfolio-valuation-view.mjs';

type Localized = {en:string;zh:string};
type Scenario = 'bear'|'base'|'bull';
type Levels = {firstBuy:number;add:number;deepBuy:number;trim:number;trimUpper:number;reentry:number};
type Evidence = {kind:'issuer'|'filing'|'news'|'market';title:string;date:string;url:string};
type MissingInput = Localized & {key?:string};
type VerifiedQuote = {price:number;sessionDate:string};
export type DailyValuation = {
 market:string;symbol:string;asOf:string;currency:string;method:string;status:'ready'|'insufficient';
 marketSession?:string|null;
 quote:VerifiedQuote|null;levels:Levels|null;scenarios:Record<Scenario,number>|null;
 forecast:({year:number}&Record<Scenario,number>)[];
 assumptions:{basis:Localized;growthRates?:Record<Scenario,number>;multiples?:Record<Scenario,number>}|null;
 summary:Localized;invalidation:Localized;missingDetails:MissingInput[];
 evidence:Evidence[];inputs:{key:string;label:Localized;value:number;date:string;url:string}[];
 financialPeriod:string|null;filingDate:string|null;
 signal:'trim'|'deepBuy'|'add'|'firstBuy'|'wait'|'pending';
 persisted?:boolean;
 publishedResearch?:boolean;
 latestCheck?:{day:string;status:'insufficient';missingDetails:MissingInput[];quote?:VerifiedQuote|null;marketSession?:string|null};
};
export type DailyValuations = {
 day:string;marketSessions?:{US:string|null;TW:string|null};listings:DailyValuation[];run?:{
  savedAt:string;ready:number;withCurrentQuotes:number;listings:number;deadlineAt?:string;onTime?:boolean;usableOnTime?:number;
 }|null;
};
type SavedResearch = {
 price?:{session_date:string;observation_count:number;close:number;previous_close:number;range_low:number;range_high:number}|null;
 condition?:string|null;
 researchDay?:string|null;
};

const words=(locale:string)=>(en:string,zh:string)=>memberPortfolioText(locale,en,zh);
const valuationPendingCopy:Record<ReturnType<typeof valuationPendingState>,[string,string]> = {
 unavailable:['Daily valuation service temporarily unavailable','每日估值服務暫不可用'],
 'no-record':['No saved valuation for this date','該日沒有已存估值'],
 'waiting-for-close':['Waiting for the target U.S. session to close','等待目標美股交易日收盤'],
 scheduled:['Valuation is scheduled from 04:00 ET, due by 05:30 ET','估值排程自美東 04:00 開始，05:30 截止'],
 pending:['Waiting for the valuation receipt · due by 05:30 ET','等待估值入庫回執 · 美東 05:30 截止'],
 overdue:['No saved valuation receipt by the 05:30 ET deadline','已過美東 05:30，尚未讀到估值入庫回執']
};

export function PortfolioValuationPending({locale,day,expectedSession,availability}:{
 locale:string;day:string;expectedSession?:string|null;availability?:'available'|'unavailable';
}) {
 const status=valuationPendingState({day,expectedSession,availability});
 return words(locale)(...valuationPendingCopy[status]);
}

export function PortfolioSavedTime({locale,time}:{locale:string;time:string}) {
 const date=new Date(time);
 if (!Number.isFinite(date.getTime())) return null;
 const label=new Intl.DateTimeFormat(workspaceLanguageTag(locale),{
  timeZone:'Asia/Taipei',dateStyle:'short',timeStyle:'short',hourCycle:'h23'
 }).format(date);
 return <><time dateTime={time}>{label}</time> {words(locale)('Taipei','台北')}</>;
}

export function PortfolioValuationReceipt({locale,valuations,day}:{locale:string;valuations?:DailyValuations|null;day:string}) {
 const run=valuationRunForDay(valuations,day);
 if (!run) return null;
 const t=words(locale), complete=completeValuationCount(valuations,day);
 const metrics:[string,number][]=[
  [t('Saved valuation records','已存估值紀錄'),run.listings],
  [t('Valuation models ready','估值模型已備妥'),run.ready],
  [t('Verified target-session closes','已核對當期收盤價'),run.withCurrentQuotes]
 ];
 if (complete!==null) metrics.push([t('Complete valuations with a verified close','含已核對收盤價的完整估值'),complete]);
 if (typeof run.usableOnTime==='number') metrics.push([t('Complete by 05:30 ET','美東 05:30 前已完成估值及收盤價核對'),run.usableOnTime]);
 return <>
  <dl className="portfolio-valuation-receipt">{metrics.map(([label,count])=><div key={label}><dt>{label}</dt><dd>{integer(count)}</dd></div>)}</dl>
  <p className="portfolio-valuation-saved">{t('Latest valuation saved','估值最近入庫')} <PortfolioSavedTime locale={locale} time={run.savedAt}/></p>
 </>;
}

const readable=(locale:string,value:Localized)=>locale==='zh-hant'?value.zh:value.en;
const price=(value:number,currency:string)=>currency+' '+value.toLocaleString('en-US',{maximumFractionDigits:2});
const limitPrice=(value:number,currency:string)=>currency+' '+value.toLocaleString('en-US',{maximumFractionDigits:6});
const cash=(value:number,currency:string)=>currency+' '+value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const integer=(value:number)=>value.toLocaleString('en-US');
const ratio=(value:number)=>new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'}).format(value);
const cases=['bear','base','bull'] as const;
const scenariosText = {
 bear:['Bear','保守'], base:['Base','基準'], bull:['Bull','樂觀']
} as const;
const methods:Record<string,readonly [string,string]> = {
 'fund-market-range':['20-session ETF price distribution','ETF 近 20 個交易日行情分布'],
 'tw-etf-nav-reference':['Taiwan ETF close and official NAV','台股 ETF 收盤與官方淨值'],
 'twse-close-reference':['Taiwan Stock Exchange closing reference','臺灣證交所收盤參考'],
 'workday-forward-eps':['Adjusted EPS and cash-flow cross-check','調整後 EPS 估值與現金流核對'],
 'equity-forward-eps':['Forward GAAP EPS and cash-flow cross-check','遠期 GAAP EPS 估值與現金流核對']
};

const decisionLabels:Record<string,readonly [string,string]> = {
 reduce:['Review trimming','檢視減碼'],
 add:['Review adding','檢視加碼'],
 reentry:['Review re-entry','檢視買回'],
 entry:['Review entry','檢視買進'],
 hold:['Hold and monitor','持有觀察'],
 wait:['Wait for entry','等待買入條件'],
 pending:['Awaiting verified valuation or close','暫緩交易，待核對估值或收盤價']
};
const stages:Record<string,readonly [string,string]> = {
 firstBuy:['Stage 1','第一批'],add:['Stage 2','第二批'],deepBuy:['Stage 3','第三批']
};
type Decision=ReturnType<typeof valuationDecision>;

function statusLabel(locale:string, decision:Decision, buyPaused:boolean) {
 const t=words(locale);
 return buyPaused&&decision.stage?t('Review the risk first','暫緩買進，先覆核風險'):t(...decisionLabels[decision.action]);
}

function valuationBlocker(locale:string, valuation:DailyValuation|undefined, day:string, decision:Decision) {
 if (decision.action!=='pending') return '';
 const t=words(locale);
 const missing=valuation?.latestCheck?.day===day?valuation.latestCheck.missingDetails:valuation?.missingDetails;
 const gap=missing?.find(input=>input.key==='close-conflict')??missing?.[0];
 if (gap) return readable(locale,gap);
 if (!valuation?.levels) return t('Valuation inputs have yet to be verified and saved.','估值所需資料待核對入庫。');
 if (valuation.asOf!==day) return t('The latest valuation is from a previous research date.','最新估值仍是上期資料。');
 return t('Waiting for a verified close for the target session.','本期目標交易日的收盤價待核對。');
}

function ValuationClose({locale,valuation,expectedSession}:{locale:string;valuation:DailyValuation;expectedSession?:string|null}) {
 const {quote}=valuation;
 if (!quote) return null;
 const t=words(locale);
 const sources=valuation.evidence.filter(source=>source.kind==='market'&&source.date===quote.sessionDate);
 return <small className="portfolio-valuation-close">
  {expectedSession&&quote.sessionDate<expectedSession?t('Prior verified close','已核對的上期收盤價'):t('Verified close','已核對收盤')}
  {' '}{price(quote.price,valuation.currency)}{' · '}<time dateTime={quote.sessionDate}>{quote.sessionDate}</time>
  {sources.length>0&&<span role="group" aria-label={t('Closing price sources','收盤價來源')}>{sources.map(source=><a className="text-link" key={source.url}
   href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a>)}</span>}
 </small>;
}

function TaiwanFundReference({locale,valuation,day,expectedSession}:{
 locale:string;valuation:DailyValuation;day:string;expectedSession?:string|null;
}) {
 const t=words(locale),latest=valuation.latestCheck?.day===day?valuation.latestCheck:undefined;
 const quote=latest?latest.quote:valuation.quote;
 const session=latest?.marketSession??valuation.marketSession;
 const nav=!latest&&valuation.inputs.find(input=>input.key==='nav'&&input.date===session);
 const premium=!latest&&valuation.inputs.find(input=>input.key==='premiumDiscount'&&input.date===session);
 const gaps=latest?.missingDetails??valuation.missingDetails;
 const verified=Boolean(session&&quote?.sessionDate===session);
 const current=verified&&expectedSession===session&&(latest||valuation.asOf===day);
 return <div className="portfolio-valuation-summary">
  <strong>{verified&&!current?t('Prior Taiwan ETF reference','上期台股 ETF 參考'):t('Taiwan ETF close and official NAV','台股 ETF 收盤與官方淨值')}</strong>
  {verified&&quote&&<div className="portfolio-valuation-price-pair">
   <span>{t('Verified close','已核對收盤')} {price(quote.price,'TWD')}</span>
   {nav&&<span>{t('Official NAV','官方淨值')} {price(nav.value,'TWD')}</span>}
   {premium&&<span>{t('Close vs. NAV','收盤溢折價')} {new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'}).format(premium.value/100)}</span>}
  </div>}
  {session&&<small>{t('TWSE trading session','臺灣證交所交易日')} <time dateTime={session}>{session}</time></small>}
  {gaps[0]&&<small>{readable(locale,gaps[0])}</small>}
 </div>;
}

export function HoldingSignalEvidence({locale,day,researchDay,researchAction,valuation,modelAction}:{
 locale:string;day:string;researchDay?:string|null;researchAction:keyof typeof actionCopy;
 valuation?:DailyValuation;modelAction?:keyof typeof actionCopy|null;
}) {
 const t=words(locale);
 return <div className="portfolio-signal-evidence">
  {researchDay&&<small>{researchDay<day?t('Previous research','上期研究'):t('Current research','本期研究')}
   {' · '}<time dateTime={researchDay}>{researchDay}</time>{' · '}{t(...actionCopy[researchAction])}</small>}
  {valuation&&modelAction&&<small>{t('Current valuation','當期估值')}
   {' · '}<time dateTime={valuation.asOf}>{valuation.asOf}</time>{' · '}{t(...actionCopy[modelAction])}
   {valuation.quote&&<>{' · '}{t('Trading session','交易日')} <time dateTime={valuation.quote.sessionDate}>{valuation.quote.sessionDate}</time></>}</small>}
 </div>;
}

export function PortfolioValuationSummary({locale,valuation,day,expectedSession,held=false,sold=false,buyPaused=false,signalConflict=false,fallback}: {
 locale:string;valuation?:DailyValuation;day:string;expectedSession?:string|null;held?:boolean;sold?:boolean;buyPaused?:boolean;signalConflict?:boolean;fallback?:SavedResearch;
}) {
 const t=words(locale);
 const levels=valuation?.levels;
 const lagged=valuation&&valuation.asOf!==day;
 const checked=valuation?.latestCheck?.day===day?valuation.latestCheck:undefined;
 const missing=checked?.missingDetails??valuation?.missingDetails??[];
 const gap=missing.find(input=>input.key==='close-conflict')??missing.find(input=>input.key!=='latest-close')??missing[0];
 const saved=fallback?.price;
 const cutoff=expectedSession&&expectedSession<day?expectedSession:day;
 const plan=saved&&/^\d{4}-\d{2}-\d{2}$/.test(saved.session_date)&&saved.session_date<=cutoff?dailyPricePlan(saved):null;
 const condition=fallback?.researchDay&&fallback.researchDay>day?null:fallback?.condition?.trim();
 const money=(amount:number)=>price(amount,valuation?.currency??'USD');
 if (valuation?.method==='tw-etf-nav-reference') return <TaiwanFundReference {...{locale,valuation,day,expectedSession}}/>;
 if (!levels) return <div className="portfolio-valuation-summary">
  {plan&&saved?<><strong>{saved.session_date<cutoff?t('Prior five-session range','上期五日技術區間'):t('Saved five-session range','已存五日技術區間')}</strong>
   <div className="portfolio-valuation-price-pair" role="group" aria-label={t('Technical range, USD','美元技術區間')}>
    <span>{t('Lower band','區間下緣')} {money(plan.addLow)}–{money(plan.addHigh)}</span>
    <span>{t('Upper band','區間上緣')} {money(plan.reduceLow)}–{money(plan.reduceHigh)}</span>
   </div>
   <small><time dateTime={saved.session_date}>{saved.session_date}</time>{' · '}{t('U.S. session ending','美股交易日')}</small>
  </>:condition?<><strong>{t('Next research check','下一步覆核')}</strong>
   <small>{condition}</small>
   {fallback?.researchDay&&<small>{t('Research date','研究日')} <time dateTime={fallback.researchDay}>{fallback.researchDay}</time></small>}
  </>:<strong>{t('Valuation inputs pending','估值資料待補')}</strong>}
  {valuation&&<ValuationClose {...{locale,valuation,expectedSession}}/>}
  {gap&&<small>{t('Input to verify','待補')}{' · '}{readable(locale,gap)}</small>}
  {!plan&&!condition&&!gap&&<small>{t('Check the latest results and completed-session price.','待核對最新財報與正式收盤。')}</small>}
 </div>;
 const decision=valuationDecision(valuation,day,expectedSession,{held,sold});
 const headline = lagged?t('Prior valuation','上期研究參考價')
  :signalConflict?t(...conflictingSignalCopy):statusLabel(locale,decision,buyPaused);
 const entry=sold&&!held?levels.reentry:levels.firstBuy;
 const currency=valuation.currency;
 return <div className="portfolio-valuation-summary">
  <strong>{headline}</strong>
  {decision.stage&&!buyPaused&&!signalConflict&&<small>{t(...stages[decision.stage])} · ≤ {limitPrice(decision.limit,currency)}</small>}
  <div className="portfolio-valuation-price-pair" role="group" aria-label={t('Research price levels','研究價位')}>
   <span>{sold&&!held?t('Re-entry','買回'):held?t('Add','加碼'):t('First buy','首買')} ≤ {limitPrice(entry,currency)}</span>
   <span>{t('Trim','減碼')} ≥ {limitPrice(levels.trim,currency)}</span>
  </div>
  {valuation&&<small><time dateTime={valuation.asOf}>{valuation.asOf}</time> · {
   valuation.publishedResearch?t('Published research model','已刊研究模型'):
    valuation.method==='fund-market-range'?t('ETF price range','ETF 行情區間'):t('Research valuation','研究估值')}</small>}
  {valuation&&<ValuationClose {...{locale,valuation,expectedSession}}/>}
  {decision.action==='pending'&&<small>{valuationBlocker(locale,valuation,day,decision)}</small>}
 </div>;
}

function BuyBudget({locale,valuation,activeStage,buyBack,prior}: {
 locale:string;valuation:DailyValuation;activeStage:Decision['stage'];buyBack:boolean;prior:boolean;
}) {
 const t=words(locale);
 const [budget,setBudget]=useState('');
 const inputId=useId();
 const estimate=valuationBudget(budget,valuation.levels,{buyBack});
 const rows=valuationStages(valuation.levels,{buyBack});
 const invalid=budget!==''&&!estimate;
 const totalShares=estimate?.orders.reduce((sum,order)=>sum+order.shares,0);
 const totalCash=estimate?.orders.reduce((sum,order)=>sum+Math.round(order.spent*100),0);
 const money=(amount:number)=>cash(amount,valuation.currency);
 return <section className="portfolio-budget-preview" aria-labelledby={`${inputId}-heading`}>
  <h4 id={`${inputId}-heading`}>{prior?t('Sizing at prior research prices','上期價位試算'):t('Staged purchase sizing','分批買進試算')}</h4>
  <div className="portfolio-budget-field">
   <label htmlFor={inputId}>{t(`Total planned budget (${valuation.currency})`,`計畫投入總額（${valuation.currency}）`)}</label>
   <input id={inputId} type="text" inputMode="decimal" value={budget} aria-invalid={invalid||undefined} aria-describedby={`${inputId}-hint`}
    onChange={event=>setBudget(event.target.value)} placeholder={t('Enter amount to calculate shares','輸入金額試算股數')}/>
   <small id={`${inputId}-hint`}>{invalid?t('Enter an amount from 0.01 to 100,000,000 with up to two decimals.','請輸入 0.01 至 100,000,000，最多兩位小數。'):
    t('Whole shares at the price limit, before fees.','按各批上限計算整股，費用另計。')}</small>
  </div>
  {buyBack&&<small>{t('After a sale, the first stage uses the re-entry limit. Later stages appear when their limits are lower.','賣後第一批採買回上限。後續批次只列較低的研究價位。')}</small>}
  <ol className="portfolio-budget-stages">{rows.map(({key,limit,allocation})=>{
   const order=estimate?.orders.find(item=>item.key===key);
   return <li key={key} className={key===activeStage?'reached':''}>
    <strong>{t(...stages[key])} <small>{allocation}%</small></strong>
    <span>{t('Per-share limit','每股上限')} {limitPrice(limit,valuation.currency)}</span>
    {order&&<span><b>{integer(order.shares)} {t('shares','股')}</b> · {money(order.spent)}</span>}
    {key===activeStage&&<small>{t('Price condition met at the verified close','收盤已符合此批價格條件')}</small>}
   </li>;
  })}</ol>
  <div aria-live="polite" className="portfolio-budget-totals">{estimate&&<>
   <span>{t('Planned total','規劃合計')} · <strong>{integer(totalShares??0)} {t('shares','股')} · {money((totalCash??0)/100)}</strong></span>
   <span>{t('Remaining budget','剩餘預算')} · {money(estimate.remaining)}</span>
  </>}</div>
 </section>;
}

export function PortfolioValuationDetail({locale,valuation,day,expectedSession,market,symbol,held=false,sold=false,buyPaused=false,signalConflict=false,historical=false}: {
 locale:string;valuation?:DailyValuation;day:string;expectedSession?:string|null;market:string;symbol:string;
 held?:boolean;sold?:boolean;buyPaused?:boolean;signalConflict?:boolean;historical?:boolean;
}) {
 const t=words(locale);
 const money=(value:number)=>price(value,valuation?.currency??'USD');
 const fund=valuation?.method==='fund-market-range';
 const localFund=valuation?.method==='tw-etf-nav-reference';
 const showMove=valuation?.quote&&valuation.quote.sessionDate===expectedSession;
 const forward=valuation?.forecast??[];
 const levels=valuation?.levels;
 const base=valuation?.scenarios;
 const checked=valuation?.latestCheck?.day===day?valuation.latestCheck:undefined;
 const missing=checked?.missingDetails??valuation?.missingDetails??[];
 const basis=valuation?.assumptions;
 const cashFlowInputs=(valuation?.inputs??[]).filter(input=>['fcfPerShare','fcfAfterSbcPerShare'].includes(input.key));
 const quote=valuation?.quote;
 const sources=valuation?.evidence.filter(source=>localFund||source.kind!=='market'||source.date!==quote?.sessionDate)??[];
 const decision=valuationDecision(valuation,day,expectedSession,{held,sold});
 const blocker=valuationBlocker(locale,valuation,day,decision);
 const activeStage=buyPaused||signalConflict?null:decision.stage;
 const inputNumber=(input:DailyValuation['inputs'][number])=>{
  if (input.key==='sample') return input.value.toLocaleString('en-US');
  if (input.key==='growth'||input.key==='backlogGrowth') return ratio(input.value/100);
  if (input.key==='premiumDiscount') return new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'}).format(input.value/100);
  return money(input.value);
 };
 const levelRows=levels?[
  {label:t('First buy at or below','首買上限'),value:levels.firstBuy},
  {label:t('Second-stage buy at or below','第二批買進上限'),value:levels.add},
  {label:t('Third-stage buy at or below','第三批買進上限'),value:levels.deepBuy},
  {label:t('Review trim from','減碼檢視價'),value:levels.trim,upper:levels.trimUpper},
  {label:t('Review re-entry at or below','賣後買回上限'),value:levels.reentry}
 ]:[];
 return <div className="portfolio-valuation-detail">
  <div className="portfolio-valuation-heading">
   <h3>{localFund?t('Taiwan ETF valuation reference','台股 ETF 估值參考'):t('Daily valuation and buy/sell conditions','每日估值與買賣條件')}</h3>
   {valuation&&<small><time dateTime={valuation.asOf}>{valuation.asOf}</time> · {valuation.publishedResearch
    ?t('Published research model','已刊研究模型')
    :valuation.asOf===day?t('Research date','研究日'):t('Previous research','上期研究')}</small>}
  </div>
  {localFund&&valuation?<TaiwanFundReference {...{locale,valuation,day,expectedSession}}/>:
  <div className="portfolio-valuation-verdict" data-action={signalConflict?'pending':decision.action}>
   <small>{historical?t('Selected-day valuation decision','所選日期的估值判斷'):t('Today’s valuation decision','今日估值判斷')}</small>
   <strong>{signalConflict?t(...conflictingSignalCopy):statusLabel(locale,decision,buyPaused)}
    {activeStage&&<> · {t(...stages[activeStage])} ≤ {limitPrice(decision.limit,valuation?.currency??'USD')}</>}
    {!signalConflict&&decision.action==='reduce'&&<> · ≥ {limitPrice(decision.limit,valuation?.currency??'USD')}</>}
   </strong>
   {blocker&&<span>{blocker}</span>}
  </div>}
  {valuation&&<>
   <p>{readable(locale,valuation.summary)}</p>
   <p className="portfolio-valuation-meta">
    {methods[valuation.method]&&t(...methods[valuation.method])}
    {valuation.financialPeriod&&<> · {t('Financial period','財報期末')} <time dateTime={valuation.financialPeriod}>{valuation.financialPeriod}</time></>}
    {valuation.filingDate&&<> · {t('Publication','公布日')} <time dateTime={valuation.filingDate}>{valuation.filingDate}</time></>}
   </p>
   {!localFund&&<ValuationClose {...{locale,valuation,expectedSession}}/>}
   {missing.length>0&&<div className="portfolio-valuation-missing">
    <strong>{checked?t('Inputs missing in today’s review','今日覆核待補資料'):t('Inputs to verify','待核對資料')}</strong>
    <ul>{missing.map((item,i)=><li key={i}>{readable(locale,item)}</li>)}</ul>
   </div>}
   {levels&&<dl className="portfolio-valuation-levels">{levelRows.map(({label,value,upper})=><div key={label}>
    <dt>{label}</dt><dd>{limitPrice(value,valuation.currency)}{upper!==undefined&&upper>value&&`–${limitPrice(upper,valuation.currency)}`}</dd>
   </div>)}</dl>}
   {!signalConflict&&valuation.status==='ready'&&levels&&<BuyBudget key={`${market}:${symbol}:${valuation.asOf}`} locale={locale} valuation={valuation}
    buyBack={sold&&!held} activeStage={activeStage} prior={valuation.asOf!==day}/>}
   {base&&<table className="portfolio-valuation-table">
    <caption>{fund?t('Observed price distribution','觀察到的價格分布'):t('Valuation scenarios and projected EPS','情境估值與預估 EPS')}</caption>
    <thead><tr><th scope="col">{t('Measure','指標')}</th>{cases.map(key=><th key={key} scope="col">{t(scenariosText[key][0],scenariosText[key][1])}</th>)}</tr></thead>
    <tbody>
     <tr><th scope="row">{fund?t('Price percentile','行情分位價'):t('Scenario value','情境估值')}</th>{cases.map(key=><td key={key}>{money(base[key])}</td>)}</tr>
     {showMove&&valuation.quote&&<tr><th scope="row">{t('Vs. verified close','較已核對收盤')}</th>{cases.map(key=><td key={key}>{ratio(base[key]/valuation.quote!.price-1)}</td>)}</tr>}
     {forward.map(row=><tr key={row.year}><th scope="row">{row.year} EPS</th>{cases.map(key=><td key={key}>{money(row[key])}</td>)}</tr>)}
     {basis?.growthRates&&<tr><th scope="row">{t('EPS growth','EPS 成長率')}</th>{cases.map(key=><td key={key}>{ratio(basis.growthRates![key])}</td>)}</tr>}
     {basis?.multiples&&<tr><th scope="row">{t('P/E assumption','本益比假設')}</th>{cases.map(key=><td key={key}>{basis.multiples![key].toLocaleString('en-US',{maximumFractionDigits:2})}×</td>)}</tr>}
    </tbody>
   </table>}
   {basis&&<p>{readable(locale,basis.basis)}</p>}
   {cashFlowInputs.length>0&&levels&&<div className="portfolio-valuation-cash-flow">
    <h4>{t('Free cash-flow yield cross-check','自由現金流殖利率核對')}</h4>
    <ul>{cashFlowInputs.map(input=><li key={input.key}>
     <a className="text-link" href={input.url} target="_blank" rel="noreferrer">{readable(locale,input.label)} ↗</a>
     {quote&&<> · {t('At close','按收盤價')} {ratio(input.value/quote.price)} ({quote.sessionDate})</>}
     {' · '}{t('At first-entry level','按首買價')} {ratio(input.value/levels.firstBuy)}
    </li>)}</ul>
   </div>}
   {valuation.inputs.length>0&&<details className="portfolio-valuation-inputs">
    <summary>{localFund?t('NAV evidence','淨值來源'):t('Financial evidence and cash-flow cross-check','財務證據與現金流核對')}</summary>
    <dl>{valuation.inputs.map(input=><div key={input.key}>
     <dt>{readable(locale,input.label)}</dt>
     <dd>{inputNumber(input)} · <a className="text-link" href={input.url} target="_blank" rel="noreferrer">{input.date} ↗</a></dd>
    </div>)}</dl>
   </details>}
   <p><strong>{t('When to reassess','何時重算')}</strong> · {readable(locale,valuation.invalidation)}</p>
   {sources.length>0&&<ul className="portfolio-evidence-sources">{sources.map(source=><li key={source.url}>
    <a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a> · <time dateTime={source.date}>{source.date}</time>
   </li>)}</ul>}
  </>}
  <div className="actions portfolio-valuation-links">
   <a className="text-link" {...memberSecurityNewsLink(locale,market,symbol)}>{t('Company announcements','公司公告')} ↗</a>
   <a className="text-link" {...(valuation?.publishedResearch&&symbol==='WDAY'
    ?memberPublicLink(locale,'/news/wday-stock-research/'):memberSecurityNewsLink(locale,market,symbol,'research'))}>{t('Research articles','研究文章')} ↗</a>
  </div>
 </div>;
}
