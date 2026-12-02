'use client';

import {useState} from 'react';
import {valuationAction,valuationBudget,valuationReviewAction} from './portfolio-valuation-view.mjs';
import {dailyPricePlan} from './portfolio-price-plan.mjs';
export {valuationAction} from './portfolio-valuation-view.mjs';

type Localized = {en:string;zh:string};
type Scenario = 'bear'|'base'|'bull';
type Levels = {firstBuy:number;add:number;deepBuy:number;trim:number;trimUpper:number;reentry:number};
type Evidence = {kind:'issuer'|'filing'|'news'|'market';title:string;date:string;url:string};
type MissingInput = Localized & {key?:string};
type VerifiedQuote = {price:number;sessionDate:string};
export type DailyValuation = {
 market:string;symbol:string;asOf:string;currency:string;method:string;status:'ready'|'insufficient';
 quote:VerifiedQuote|null;levels:Levels|null;scenarios:Record<Scenario,number>|null;
 forecast:({year:number}&Record<Scenario,number>)[];
 assumptions:{basis:Localized;growthRates?:Record<Scenario,number>;multiples?:Record<Scenario,number>}|null;
 summary:Localized;invalidation:Localized;missingDetails:MissingInput[];
 evidence:Evidence[];inputs:{key:string;label:Localized;value:number;date:string;url:string}[];
 financialPeriod:string|null;filingDate:string|null;
 signal:'trim'|'deepBuy'|'add'|'firstBuy'|'wait'|'pending';
 latestCheck?:{day:string;status:'insufficient';missingDetails:MissingInput[];quote?:VerifiedQuote|null};
};
export type DailyValuations = {
 day:string;listings:DailyValuation[];run?:{savedAt:string;ready:number;withCurrentQuotes:number;listings:number}|null;
};
type SavedResearch = {
 price?:{session_date:string;observation_count:number;close:number;previous_close:number;range_low:number;range_high:number}|null;
 condition?:string|null;
 researchDay?:string|null;
};

const words=(locale:string)=>(en:string,zh:string)=>locale==='zh-hant'?zh:en;
const readable=(locale:string,value:Localized)=>locale==='zh-hant'?value.zh:value.en;
const price=(value:number,currency:string)=>currency+' '+value.toLocaleString('en-US',{maximumFractionDigits:2});
const ratio=(value:number)=>new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'}).format(value);
const cases=['bear','base','bull'] as const;
const scenariosText = {
 bear:['Bear','保守'], base:['Base','基準'], bull:['Bull','樂觀']
} as const;
const methods:Record<string,readonly [string,string]> = {
 'fund-market-range':['20-session ETF price distribution','ETF 近 20 個交易日行情分布'],
 'workday-forward-eps':['Adjusted EPS and cash-flow cross-check','調整後 EPS 估值與現金流核對'],
 'equity-forward-eps':['Forward GAAP EPS and cash-flow cross-check','遠期 GAAP EPS 估值與現金流核對']
};

export function valuationNewsHref(locale:string, market:string, symbol:string, group='official') {
 const query=new URLSearchParams({reader:'1',q:symbol,market,group});
 return `/${locale}/news/?${query}#${group==='official'?'official-company-updates':'stock-articles'}`;
}

function statusLabel(locale:string, signal:ReturnType<typeof valuationAction>, held:boolean, sold:boolean) {
 const t=words(locale);
 if (signal==='trim') return held?t('Review trimming','檢視減碼'):t('Wait for a lower price','等較低價位');
 if (signal==='deepBuy'||signal==='add'||signal==='firstBuy') return held?t('Review adding','檢視加碼')
  :sold?t('Review re-entry','檢視買回'):t('Review entry','檢視買進');
 if (signal==='wait') return held?t('Hold and monitor','持有觀察'):t('Wait for entry','等待買入條件');
 return t('Confirm current close','待核對最新收盤價');
}

export function PortfolioValuationSummary({locale,valuation,day,expectedSession,held=false,sold=false,fallback}: {
 locale:string;valuation?:DailyValuation;day:string;expectedSession?:string|null;held?:boolean;sold?:boolean;fallback?:SavedResearch;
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
  {gap&&<small>{t('Input to verify','待補')}{' · '}{readable(locale,gap)}</small>}
  {!plan&&!condition&&!gap&&<small>{t('Check the latest results and completed-session price.','待核對最新財報與正式收盤。')}</small>}
 </div>;
 const signal=valuationAction(valuation,day,expectedSession);
 const soldSignal=sold&&!held&&signal
  ?valuationReviewAction(valuation,day,expectedSession,{sold})==='reentry'?'firstBuy':'wait'
  :signal;
 const headline = lagged?t('Prior valuation','上期研究參考價')
  :statusLabel(locale,soldSignal,held,sold);
 const entry=sold?levels.reentry:levels.firstBuy;
 return <div className="portfolio-valuation-summary">
  <strong>{headline}</strong>
  <div className="portfolio-valuation-price-pair" role="group" aria-label={t('Research price levels','研究價位')}>
   <span>{sold?t('Re-entry','買回'):held?t('Add','加碼'):t('First buy','首買')} ≤ {money(entry)}</span>
   <span>{t('Trim','減碼')} ≥ {money(levels.trim)}</span>
  </div>
  {valuation&&<small><time dateTime={valuation.asOf}>{valuation.asOf}</time> · {valuation.method==='fund-market-range'?t('ETF price range','ETF 行情區間'):t('Research valuation','研究估值')}</small>}
  {gap&&<small>{t('Today’s review','今日覆核')} · {readable(locale,gap)}</small>}
 </div>;
}

function BuyBudget({locale,valuation}: {locale:string;valuation:DailyValuation}) {
 const t=words(locale);
 const [budget,setBudget]=useState('');
 const estimate=valuationBudget(budget,valuation.levels);
 const labels={firstBuy:t('First buy','首買'),add:t('Second stage','第二批'),deepBuy:t('Third stage','第三批')};
 return <div className="portfolio-budget-preview">
  <label>{t(`Total planned budget (${valuation.currency})`,`計畫投入總額（${valuation.currency}）`)}
   <input type="number" min="0.01" max="100000000" step="0.01" inputMode="decimal" value={budget}
    onChange={event=>setBudget(event.target.value)} placeholder={t('Enter your planned amount','輸入預計投入金額')}/>
  </label>
  <small>{t('Example budget allocation is 25%, 35% and 40%, with more at lower prices. Uses whole shares before fees.','試算範例按 25%、35%、40% 分配，低價批次配置較多預算，以整股計算，費用另計。')}</small>
  {estimate&&<div aria-live="polite">
   <ul>{estimate.orders.map(({key,limit,allocation,shares,spent})=>
    <li key={key}>{labels[key]} {allocation}% · {price(limit,valuation.currency)} · <strong>{shares.toLocaleString('en-US')} {t('shares','股')}</strong> · {price(spent,valuation.currency)}</li>
   )}</ul>
   <p>{t('Unallocated after rounding','整股試算後剩餘')} · {price(estimate.remaining,valuation.currency)}</p>
  </div>}
 </div>;
}

export function PortfolioValuationDetail({locale,valuation,day,expectedSession,market,symbol}: {
 locale:string;valuation?:DailyValuation;day:string;expectedSession?:string|null;market:string;symbol:string;
}) {
 const t=words(locale);
 const money=(value:number)=>price(value,valuation?.currency??'USD');
 const fund=valuation?.method==='fund-market-range';
 const showMove=valuation?.quote&&valuation.quote.sessionDate===expectedSession;
 const forward=valuation?.forecast??[];
 const levels=valuation?.levels;
 const base=valuation?.scenarios;
 const checked=valuation?.latestCheck?.day===day?valuation.latestCheck:undefined;
 const missing=checked?.missingDetails??valuation?.missingDetails??[];
 const basis=valuation?.assumptions;
 const cashFlowInputs=(valuation?.inputs??[]).filter(input=>['fcfPerShare','fcfAfterSbcPerShare'].includes(input.key));
 const quote=valuation?.quote;
 const inputNumber=(input:DailyValuation['inputs'][number])=>{
  if (input.key==='sample') return input.value.toLocaleString('en-US');
  if (input.key==='growth'||input.key==='backlogGrowth') return ratio(input.value/100);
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
   <h3>{t('Daily valuation and buy/sell conditions','每日估值與買賣條件')}</h3>
   {valuation&&<small><time dateTime={valuation.asOf}>{valuation.asOf}</time> · {valuation.asOf===day?t('Research date','研究日'):t('Previous research','上期研究')}</small>}
  </div>
  {!valuation?<p>{t('No valuation snapshot is available for this ticker and date.','這檔標的在所選日期的估值快照待入庫。')}</p>:<>
   <p>{readable(locale,valuation.summary)}</p>
   <p className="portfolio-valuation-meta">
    {methods[valuation.method]&&t(...methods[valuation.method])}
    {valuation.financialPeriod&&<> · {t('Financial period','財報期末')} <time dateTime={valuation.financialPeriod}>{valuation.financialPeriod}</time></>}
    {valuation.filingDate&&<> · {t('Publication','公布日')} <time dateTime={valuation.filingDate}>{valuation.filingDate}</time></>}
    {valuation.quote&&<> · {t('Verified close','已核對收盤')} {money(valuation.quote.price)} · <time dateTime={valuation.quote.sessionDate}>{valuation.quote.sessionDate}</time></>}
   </p>
   {missing.length>0&&<div className="portfolio-valuation-missing">
    <strong>{checked?t('Inputs missing in today’s review','今日覆核待補資料'):t('Inputs to verify','待核對資料')}</strong>
    <ul>{missing.map((item,i)=><li key={i}>{readable(locale,item)}</li>)}</ul>
   </div>}
   {levels&&<dl className="portfolio-valuation-levels">{levelRows.map(({label,value,upper})=><div key={label}>
    <dt>{label}</dt><dd>{money(value)}{upper!==undefined&&upper>value&&`–${money(upper)}`}</dd>
   </div>)}</dl>}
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
    <summary>{t('Financial evidence and cash-flow cross-check','財務證據與現金流核對')}</summary>
    <dl>{valuation.inputs.map(input=><div key={input.key}>
     <dt>{readable(locale,input.label)}</dt>
     <dd>{inputNumber(input)} · <a className="text-link" href={input.url} target="_blank" rel="noreferrer">{input.date} ↗</a></dd>
    </div>)}</dl>
   </details>}
   <p><strong>{t('When to reassess','何時重算')}</strong> · {readable(locale,valuation.invalidation)}</p>
   {valuation.status==='ready'&&levels&&<BuyBudget locale={locale} valuation={valuation}/>}
   {valuation.evidence.length>0&&<ul className="portfolio-evidence-sources">{valuation.evidence.map(source=><li key={source.url}>
    <a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a> · <time dateTime={source.date}>{source.date}</time>
   </li>)}</ul>}
  </>}
  <div className="actions portfolio-valuation-links">
   <a className="text-link" href={valuationNewsHref(locale,market,symbol)}>{t('Company announcements','公司公告')} ↗</a>
   <a className="text-link" href={valuationNewsHref(locale,market,symbol,'research')}>{t('Research articles','研究文章')} ↗</a>
  </div>
 </div>;
}
