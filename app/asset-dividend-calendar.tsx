import React from 'react';
import {trackCalendar} from './calendar-analytics.mjs';
import {selectDividendDistributions, selectDistributionYields} from './public-market-calendar.mjs';
import './asset-dividend-calendar.css';
import {publicWords} from './public-locale-copy.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';

type Market = 'US' | 'TW' | 'JP' | 'KR';
type Distribution = {
 id:string;
 market:Market;
 title?:{en:string; 'zh-hant':string};
 source:string;
 url:string;
 checkedOn:string;
 status:'confirmed' | 'scheduled';
 upcoming:boolean;
 dates:Record<'announced' | 'ex' | 'record' | 'pay', string|null>;
 amount:number|null;
 currency:string;
 units:'share' | 'unit';
 paymentWindow?:{withinMonthsOfRecord:number};
};
type DistributionYield = {
 kind:'sec-30-day' | 'trailing-12-month';
 percent:number;
 asOf:string;
 source:string;
 url:string;
};

function DistributionYields({locale, market, items}:{locale:string; market:Market; items:DistributionYield[]}) {
 const t=publicWords(locale);
 const values=new Intl.NumberFormat(researchLocaleTags[locale]||'en',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
 const metrics={
  'sec-30-day':{
   title:t('30-day SEC yield','30 日 SEC 收益率'),
   description:t('Standardized annualized measure of recent net investment income.','依近期淨投資收益按標準公式年化。'),
  },
  'trailing-12-month':{
   title:t('Trailing 12-month yield','近 12 個月收益率'),
   description:t('Historical measure based on distributions over the prior 12 months.','以過去 12 個月的歷史配息計算。'),
  },
 };
 return <section className="asset-distribution-yields" aria-labelledby="asset-distribution-yield-heading">
  <h3 id="asset-distribution-yield-heading">{t('Fund yield measures','基金收益率')}</h3>
  <dl>
   {items.map(item=><div key={item.kind}>
    <dt>{metrics[item.kind].title}</dt>
    <dd>
     <strong>{values.format(item.percent/100)}</strong>
     <p>{metrics[item.kind].description}</p>
     <p className="asset-distribution-source">
      <span>{t('As of','資料截至')} <time dateTime={item.asOf}>{item.asOf}</time></span>
      <a href={item.url} rel="noreferrer"
       onClick={()=>trackCalendar('source',{surface:'asset',market,type:'dividend'})}>{item.source} <span aria-hidden="true">↗</span></a>
     </p>
    </dd>
   </div>)}
  </dl>
 </section>;
}

function DistributionCard({item, locale, group}:{item:Distribution; locale:string; group:string}) {
 const zh=locale==='zh-hant';
 const t=publicWords(locale);
 const number=new Intl.NumberFormat(researchLocaleTags[locale]||'en',{maximumFractionDigits:12});
 const labels=[
  ['announced',t('Announcement date','公告日')],
  ['ex',t('Ex-dividend date','除息日')],
  ['record',t('Record date','基準日')],
  ['pay',t('Payment date','發放日')],
 ] as const;
 const amountUnit=item.units==='unit'?t('per fund unit','每受益權單位'):t('per share','每股');
 const paymentMonths=item.paymentWindow?.withinMonthsOfRecord;
 const title=item.title?.[zh?'zh-hant':'en'];
 const dividendSymbol=/^(\S+) cash dividend$/.exec(item.title?.en??'')?.[1];
 const translatedTitle=dividendSymbol
  ?t('{symbol} cash dividend','{symbol} 現金股息').replace('{symbol}',dividendSymbol)
  :title;
 return <li className="asset-distribution-card" id={`distribution-${item.id}`}>
  <div className="asset-distribution-heading">
   <div>
    <p className="asset-distribution-group">{group}</p>
    <h3>{translatedTitle?<span lang={translatedTitle===title?(zh?'zh-Hant':'en'):researchLocaleTags[locale]}>{translatedTitle}</span>:t('Cash distribution','現金股息與配息')}</h3>
   </div>
   <div>
    <p className="asset-distribution-amount">
     {item.amount===null?t('Amount unavailable','金額尚未收錄'):<><strong>{item.currency} {number.format(item.amount)}</strong> {amountUnit}</>}
    </p>
    <p className="asset-distribution-status">
     {item.status==='confirmed'?t('Confirmed by issuer','發行機構已公告'):t('Schedule published','時程已公告')}
    </p>
   </div>
  </div>
  <dl className="asset-distribution-dates">
   {labels.map(([key,label])=><div key={key}>
    <dt>{label}</dt>
    <dd>{item.dates[key]?<time dateTime={item.dates[key]}>{item.dates[key]}</time>:
      key==='pay'&&paymentMonths?t('Within {count} month(s) from the record date','基準日起 {count} 個月內').replace('{count}',String(paymentMonths)):
      t('Unavailable','尚未收錄')}</dd>
   </div>)}
  </dl>
  <p className="asset-distribution-source">
   <a href={item.url} rel="noreferrer" onClick={()=>trackCalendar('source',{surface:'asset',market:item.market,type:'dividend'})}>
    {item.source} · {t('Source','原始公告')} <span aria-hidden="true">↗</span>
   </a>
   <span>{t('Checked','核對日期')} <time dateTime={item.checkedOn}>{item.checkedOn}</time></span>
  </p>
 </li>;
}

export function AssetDividendCalendar({locale, market, symbol, issuerUrl}:{locale:string; market:Market; symbol:string; issuerUrl?:string}) {
 const t=publicWords(locale);
 const now=Date.now();
 const distributions=selectDividendDistributions({market,symbol,now}) as Distribution[];
 const yields=selectDistributionYields({market,symbol}) as DistributionYield[];
 const upcoming=distributions.filter(item=>item.upcoming);
 const undated=distributions.filter(item=>!item.upcoming&&!item.dates.pay);
 const history=distributions.filter(item=>!item.upcoming&&item.dates.pay);
 const recent=history.slice(0,1);
 const previous=history.slice(1);
 const calendarUrl=`/${locale}/macro/?${new URLSearchParams({market,type:'dividend',days:'30',symbol})}#calendar`;
 const localNames={
  US:t('New York','紐約'),
  TW:t('Taipei','台北'),
  JP:t('Tokyo','東京'),
  KR:t('Seoul','首爾'),
 };
 return <section id="asset-dividends" className="market-front-section asset-distribution-section" aria-labelledby="asset-dividends-heading">
  <div className="public-section-head">
   <h2 id="asset-dividends-heading">{t('Dividends & distributions','股息與配息')}</h2>
   <a href={calendarUrl} onClick={()=>trackCalendar('open',{surface:'asset',market,type:'dividend',range:30})}>
    {t('Open dividend calendar','查看股息日曆')} →
   </a>
  </div>
  {distributions.length>0 ? <>
   <p className="market-quiet">
    {t('Dates use {city} local time. Amounts use the original currency.','日期依{city}當地日曆顯示，金額採原幣。').replace('{city}',localNames[market])}
   </p>
   <ul className="asset-distribution-list">
    {upcoming.map(item=><DistributionCard key={item.id} item={item} locale={locale} group={t('Upcoming','即將到來')}/>)}
    {undated.map(item=><DistributionCard key={item.id} item={item} locale={locale}
     group={item.paymentWindow?t('Payment window announced','已公告發放期間'):t('Payment date unavailable','發放日尚未收錄')}/>)}
    {recent.map(item=><DistributionCard key={item.id} item={item} locale={locale} group={t('Latest past schedule','最近一期歷史配息日程')}/>)}
   </ul>
   {previous.length>0&&<details className="asset-distribution-history">
    <summary>{t('Earlier distributions ({count})','更早的歷史配息（{count} 筆）').replace('{count}',String(previous.length))}</summary>
    <ul className="asset-distribution-list">{previous.map(item=><DistributionCard key={item.id} item={item} locale={locale} group={t('Historical distribution','歷史配息')}/>)}</ul>
   </details>}
  </> : <p className="market-quiet">
   {t('No verified dividend or distribution record is available for this listing yet.','此上市標的目前尚未收錄已核對的股息或配息紀錄。')}
   {issuerUrl&&<> <a href={issuerUrl} rel="noreferrer">{t('Check issuer information','查閱發行機構資料')} ↗</a></>}
  </p>}
  {yields.length>0&&<DistributionYields locale={locale} market={market} items={yields}/>}
 </section>;
}
