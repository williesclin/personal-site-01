import React,{useEffect,useState} from 'react';
import {COMPANIES,filingURL} from './equity-engine.mjs';
import {ETFS} from './etf-catalog.mjs';
import {publicContentHref} from './public-language-coverage.mjs';
import {publicWords} from './public-locale-copy.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';
import {selectDividendDistributions} from './public-market-calendar.mjs';
import {basePublicLocale} from './public-locales.mjs';
import './public-instrument-overview.css';

const words=publicWords;
const percent=(value:number|null,locale:string)=>value===null?'—':
 new Intl.NumberFormat(researchLocaleTags[locale]||'en',{
  style:'percent',minimumFractionDigits:2,maximumFractionDigits:2,
 }).format(value/100);
const nvidia=COMPANIES.find(company=>company.symbol==='NVDA')!;
const isoDay=/^\d{4}-\d{2}-\d{2}$/;
const accessionNumber=/^\d{10}-\d{2}-\d{6}$/;
type Market='US'|'TW'|'JP'|'KR';
type Metric={value:number;accession:string;method?:string;inputs?:Metric[]};
type Quarter={start:string;end:string;revenue:Metric;grossProfit:Metric|null};
type Preview={asOf:string;quarters:Quarter[]};

function reportingSources(metric:Metric) {
 const inputs=metric.method==='difference'?metric.inputs??[]:[metric];
 return [...new Set(inputs.map(input=>input.accession))].filter(accession=>accessionNumber.test(accession));
}

function readPublicQuarterlyPreview(payload:any):Preview {
 const company=payload?.companies?.length===1?payload.companies[0]:null;
 const quarters=company?.quarters;
 if(payload?.preview!==true||company?.symbol!==nvidia.symbol||company.cik!==nvidia.cik||!isoDay.test(payload.asOf)||
   !Array.isArray(quarters)||quarters.length===0||quarters.length>4||quarters.some((period:Quarter,index:number)=>
    !isoDay.test(period.start)||!isoDay.test(period.end)||period.start>period.end||period.end>payload.asOf||
    (index>0&&period.end>=quarters[index-1].end)||!Number.isFinite(period.revenue?.value)||
    period.revenue.value<0||reportingSources(period.revenue).length===0)){
  throw Error('Invalid public quarterly preview');
 }
 return {asOf:payload.asOf,quarters:[...quarters].reverse()};
}

export function PublicQuarterlyChart({locale, linked=false}:{locale:string;linked?:boolean}) {
 const t=words(locale);
 const [preview,setPreview]=useState<Preview|null>(null);
 const [attempt,setAttempt]=useState(0);
 const [error,setError]=useState(false);

 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/quarterly-preview',{signal:controller.signal})
   .then(response=>{
    if(!response.ok)throw Error('Quarterly preview is unavailable');
    return response.json();
   })
   .then(readPublicQuarterlyPreview)
   .then(result=>{
    if(!controller.signal.aborted)setPreview(result);
   })
   .catch(()=>{
    if(!controller.signal.aborted)setError(true);
   });
  return ()=>controller.abort();
 },[attempt]);

 const format=new Intl.NumberFormat(researchLocaleTags[locale]||'en',{maximumFractionDigits:2});
 const revenueMaximum=Math.max(1,...(preview?.quarters.map(period=>period.revenue.value)??[]));
 return <section className="instrument-overview-card quarterly-preview" aria-labelledby="quarterly-preview-heading">
  <header className="instrument-overview-header">
   <div>
    <h2 id="quarterly-preview-heading">{linked?t('NVIDIA quarterly revenue','NVIDIA 季度營收'):t('Quarterly revenue','季度營收')}</h2>
    <p>{t('Fiscal quarters · USD billions','會計季度 · 十億美元')}</p>
   </div>
   {linked&&<a href={publicContentHref(locale,'/assets/NVDA/')} className="instrument-overview-detail">{t('NVDA profile','NVDA 標的頁')} <span aria-hidden="true">→</span></a>}
  </header>
  {preview?<figure className="quarterly-bars">
   <figcaption className="sr-only">{t('Quarter-end dates, reported revenue and SEC filing links','季度期末、申報營收及 SEC 原始申報連結')}</figcaption>
   <ol>
    {preview.quarters.map(period=><li key={period.end}>
     <time dateTime={period.end}>{period.end}</time>
     <span className="quarterly-bar-track" aria-hidden="true">
      <span style={{width:`${period.revenue.value/revenueMaximum*100}%`}} />
     </span>
     <strong>{format.format(period.revenue.value/1e9)}</strong>
    </li>)}
   </ol>
   <details className="quarterly-sources">
    <summary>{t('Reporting dates, gross margins and SEC filings','申報期間、毛利率及 SEC 原始申報')}</summary>
    <ul>{preview.quarters.map(period=>{
     const revenue=period.revenue.value;
     const grossProfit=period.grossProfit?.value;
     const margin=revenue>0&&Number.isFinite(grossProfit)?grossProfit!/revenue*100:null;
     const sources=[...new Set([...reportingSources(period.revenue),...(period.grossProfit?reportingSources(period.grossProfit):[])])];
     return <li key={period.end}>
      <span><time dateTime={period.start}>{period.start}</time> – <time dateTime={period.end}>{period.end}</time></span>
      <span>{t('Gross margin','毛利率')} {percent(margin,locale)}{period.revenue.method==='difference'&&` · ${t('Derived from cumulative filings','由累計申報值相減')}`}</span>
      <span>{sources.map((accession,index)=>
       <a key={accession} href={filingURL(nvidia.cik,accession)} target="_blank" rel="noreferrer">
        {t('SEC filing','SEC 申報')} {sources.length>1?index+1:''} <span aria-hidden="true">↗</span>
       </a>)}</span>
     </li>;
    })}</ul>
   </details>
   <p className="instrument-overview-source">
    <a href={`https://www.sec.gov/edgar/browse/?CIK=${Number(nvidia.cik)}`} rel="noreferrer">SEC EDGAR <span aria-hidden="true">↗</span></a>
    <span>{t('Snapshot cutoff','快照截止日')} <time dateTime={preview.asOf}>{preview.asOf}</time></span>
   </p>
  </figure>:error?<div role="alert" className="instrument-overview-status">
   <p>{t('The quarterly preview could not be loaded.','目前無法載入季度預覽。')}</p>
   <button className="btn" type="button" onClick={()=>{setError(false);setAttempt(attempt+1);}}>{t('Retry','重試')}</button>
  </div>:<p role="status" className="instrument-overview-status">{t('Loading the SEC quarterly snapshot…','正在載入 SEC 季度資料…')}</p>}
 </section>;
}

type Fund=typeof ETFS[number];
const ivv=ETFS.find(fund=>fund.symbol==='IVV')!;
function FundFacts({fund,locale}:{fund:Fund;locale:string}) {
 const t=words(locale);
 const sponsorFee=fund.feeType==='sponsor';
 return <>
  <dl className="instrument-overview-facts">
   <div><dt>{sponsorFee?t('Underlying asset','標的資產'):t('Benchmark','追蹤指數')}</dt>
    <dd>{sponsorFee?t(fund.benchmark,'實體黃金（信託）'):fund.benchmark}</dd></div>
   <div><dt>{sponsorFee?t('Annual sponsor fee','年度信託發起人費用率'):t('Expense ratio','總費用率')}</dt>
    <dd>{fund.expense===null?t('Unverified','尚未核實'):percent(fund.expense,locale)}</dd></div>
   <div><dt>{t('Trading currency','交易幣別')}</dt><dd>{fund.currency}</dd></div>
  </dl>
  <p className="instrument-overview-source">
   <a href={fund.url} rel="noreferrer">{t('Issuer facts','發行機構資料')} <span aria-hidden="true">↗</span></a>
   <span>{t('Checked','核對日')} <time dateTime={fund.reviewed}>{fund.reviewed}</time></span>
  </p>
 </>;
}

export function PublicResearchPreview({locale}:{locale:string}) {
 const t=words(locale);
 return <section id="research-preview" className="instrument-preview-grid" aria-label={t('Public research preview','公開研究預覽')}>
  <PublicQuarterlyChart locale={locale} linked/>
  <section className="instrument-overview-card" aria-labelledby="research-fund-preview-heading">
   <header className="instrument-overview-header">
    <div><h2 id="research-fund-preview-heading">{t('IVV fund profile','IVV 基金資料')}</h2><p>{ivv.scope[basePublicLocale(locale)]}</p></div>
    <a href={publicContentHref(locale,`/assets/${ivv.symbol}/`)} className="instrument-overview-detail">{t('IVV profile','IVV 標的頁')} <span aria-hidden="true">→</span></a>
   </header>
   <FundFacts locale={locale} fund={ivv}/>
   <a className="btn primary" href="#comparison">{t('Open the comparison tool','開啟比較工具')} <span aria-hidden="true">↓</span></a>
  </section>
 </section>;
}

function latestDistribution(distributions:ReturnType<typeof selectDividendDistributions>){
 return distributions.filter(record=>record.status==='confirmed'&&record.amount!==null)
  .sort((a,b)=>b.date.localeCompare(a.date))[0];
}
export function FundHighlights({locale,symbol,market,benchmark}:{locale:string;symbol:string;market:Market;benchmark?:string}){
 const t=words(locale),fund=ETFS.find(item=>item.symbol===symbol),sponsor=fund?.feeType==='sponsor';
 const cash=latestDistribution(selectDividendDistributions({market,symbol}));
 return <dl className="asset-highlights">
  <div><dt>{sponsor?t('Underlying asset','標的資產'):t('Benchmark','追蹤指數')}</dt>
   <dd>{sponsor?t('Physical gold','實體黃金'):fund?.benchmark||benchmark||t('Unverified','尚未核實')}</dd></div>
  <div><dt>{t('Confirmed distribution','最近核對配息')}</dt><dd><a href="#asset-dividends">{cash?
   <>{cash.currency} {cash.amount} {t('per unit','／單位')} · <span>{t('Checked','核對日')} <time dateTime={cash.checkedOn}>{cash.checkedOn}</time></span></>:t('No confirmed amount','尚無已核對金額')}</a></dd></div>
  <div><dt>{sponsor?t('Sponsor fee','發起人費用率'):t('Expense ratio','總費用率')}</dt>
   <dd>{fund?.expense==null?t('Unverified','尚未核實'):percent(fund.expense,locale)+' · '+t('Checked ','核對日 ')+fund.reviewed}</dd></div>
 </dl>;
}
export function AssetFundOverview({locale,symbol,market,issuerUrl,benchmark,currency,compareHref}:{
 locale:string;symbol:string;market:Market;issuerUrl?:string;benchmark?:string;currency:string;compareHref?:string
}) {
 const t=words(locale);
 const fund=ETFS.find(candidate=>candidate.symbol===symbol);
 const distributions=selectDividendDistributions({market,symbol});
 const distribution=latestDistribution(distributions);
 const schedule=distributions.find(record=>record.upcoming&&record.status==='scheduled');
 return <section className="instrument-overview-card asset-fund-overview" aria-labelledby="asset-fund-overview-heading">
  <header className="instrument-overview-header">
   <h2 id="asset-fund-overview-heading">{t('Fund at a glance','基金重點')}</h2>
   {compareHref&&<a href={compareHref} className="instrument-overview-detail">{t('Compare side by side','並排比較')} <span aria-hidden="true">→</span></a>}
  </header>
  <div className="asset-fund-overview-grid">
   <div>
    {fund?<FundFacts locale={locale} fund={fund}/>:<>
     <dl className="instrument-overview-facts">
      {benchmark&&<div><dt>{t('Benchmark','追蹤指數')}</dt><dd>{benchmark}</dd></div>}
      <div><dt>{t('Expense ratio','總費用率')}</dt><dd>{t('Unverified','尚未核實')}</dd></div>
      <div><dt>{t('Trading currency','交易幣別')}</dt><dd>{currency}</dd></div>
     </dl>
     {issuerUrl&&<p className="instrument-overview-source"><a href={issuerUrl} rel="noreferrer">{t('Issuer facts','發行機構資料')} <span aria-hidden="true">↗</span></a></p>}
    </>}
   </div>
   <div className="asset-fund-distribution">
    <h3>{t('Cash distributions','現金配息')}</h3>
    {distribution?<div>
     <p className="asset-fund-amount"><strong>{distribution.currency} {new Intl.NumberFormat(researchLocaleTags[locale]||'en',{maximumFractionDigits:12}).format(distribution.amount!)}</strong> {t('per fund unit','每受益權單位')}</p>
     <p className="asset-fund-cash-status">{t('Latest confirmed amount in the calendar','日曆最近一期已核對金額')}</p>
     <p className="instrument-overview-source">
      <span>{t('Ex-dividend','除息')} {distribution.dates.ex?<time dateTime={distribution.dates.ex}>{distribution.dates.ex}</time>:'—'}</span>
      <span>{t('Payment','發放')} {distribution.dates.pay?<time dateTime={distribution.dates.pay}>{distribution.dates.pay}</time>:'—'}</span>
     </p>
     <p className="instrument-overview-source">
      <a href={distribution.url} rel="noreferrer">{distribution.source} <span aria-hidden="true">↗</span></a>
      <span>{t('Checked','核對日')} <time dateTime={distribution.checkedOn}>{distribution.checkedOn}</time></span>
     </p>
    </div>:schedule?<div>
     <p className="asset-fund-cash-status">{t('Schedule published · amount unavailable','時程已公告 · 金額尚未收錄')}</p>
     <p className="instrument-overview-source">
      <span>{t('Ex-dividend','除息')} {schedule.dates.ex?<time dateTime={schedule.dates.ex}>{schedule.dates.ex}</time>:'—'}</span>
      <span>{t('Payment','發放')} {schedule.dates.pay?<time dateTime={schedule.dates.pay}>{schedule.dates.pay}</time>:'—'}</span>
      <a href={schedule.url} rel="noreferrer">{schedule.source} <span aria-hidden="true">↗</span></a>
     </p>
    </div>:<p>{t('The calendar has no verified cash amount for this fund.','目前尚未收錄此基金已核對的配息金額。')}</p>}
    <a href="#asset-dividends">{t('Dates and other distributions','查完整日期與配息資料')} <span aria-hidden="true">↓</span></a>
   </div>
  </div>
 </section>;
}
