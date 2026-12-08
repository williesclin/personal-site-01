import {useEffect,useState} from 'react';
import context from '../data/market-context.json';
import digital from '../data/digital-assets.json';
import {SourceMeta} from './research-path';
import {REVIEWED,pathHref} from './research-path-data.mjs';
import {crossRates} from './research-journey.mjs';
import {OfficialNewsLanguageLabels} from './official-news-labels';
import {publicWords} from './public-locale-copy.mjs';
import {researchLocaleTags} from './research-edition-public.mjs';
import {fxFields,fxSeries,fxSelectionQuery,readFxSelection,writeFxSelection} from './market-fx.mjs';
import {USLotteryLatest} from './us-lottery-results';
import './cross-assets.css';

const words=(locale:string)=>(en:string,zh:string)=>locale==='zh-hant'?zh:en;
const fxSources={
 h10:{...context.sources.h10,name:'Federal Reserve H.10',rows:context.sources.h10.rows.map(crossRates)},
 ecb:{...context.sources.ecb,name:'ECB',rows:context.sources.ecb.rows},
};

type FxKey=(typeof fxFields)[number]['key'];
type FxObservation={date:string;value:number};
type FxDatum={date:string}&Partial<Record<FxKey,number>>;
const day=86_400_000;
const dateValue=(date:string)=>Date.parse(date+'T00:00:00Z');
const rateFormat=(locale:string)=>new Intl.NumberFormat(researchLocaleTags[locale]??'en',{
 minimumFractionDigits:4,maximumFractionDigits:4,useGrouping:false,
});
const rateText=(rate:number|null|undefined,format:Intl.NumberFormat)=>typeof rate==='number'&&Number.isFinite(rate)?format.format(rate):'—';
const inTaipei=(timestamp:string|undefined,locale:string)=>{
 if(!timestamp||!Number.isFinite(Date.parse(timestamp)))return '—';
 return new Intl.DateTimeFormat(locale==='en'?'en-CA':researchLocaleTags[locale]??'en',{
  year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Taipei'
 }).format(Date.parse(timestamp));
};

function FxPlot({locale,points,pair,source,unit,format}:{locale:string;points:FxObservation[];pair:string;source:string;unit:string;format:Intl.NumberFormat}){
 const t=publicWords(locale);
 if(points.length<2)return <p className="cross-asset-caption" role="status">{t('At least two dated observations are needed to draw a trend.','至少須有兩筆具日期的觀測值才可繪製趨勢圖。')}</p>;
 const first=points[0],last=points[points.length-1];
 const elapsed=dateValue(last.date)-dateValue(first.date);
 const low=Math.min(...points.map(point=>point.value));
 const high=Math.max(...points.map(point=>point.value));
 const padding=Math.max((high-low)*.12,0.0002);
 const min=Math.max(0,low-padding);
 const max=high+padding;
 const ticks=[max,(min+max)/2,min];
 const coordinates=points.map((point,index)=>{
  const x=elapsed>0?(dateValue(point.date)-dateValue(first.date))/elapsed:index/(points.length-1);
  const y=(max-point.value)/(max-min);
  return (x*100).toFixed(3)+','+(y*60).toFixed(3);
 }).join(' ');
 const heading=pair+' · '+source+' · '+first.date+' – '+last.date;
 return <figure className="cross-rate-chart" aria-label={heading}>
  <div className="cross-rate-axes" aria-hidden="true">
   <div className="cross-rate-y">{ticks.map(value=><span key={value}>{rateText(value,format)}</span>)}</div>
   <svg className="cross-rate-plot" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true">
    {[0,30,60].map(y=><line className="cross-rate-gridline" key={y} x1="0" y1={y} x2="100" y2={y}/>)}
    <polyline className="cross-rate-line" points={coordinates}/>
   </svg>
   <div className="cross-rate-dates"><time dateTime={first.date}>{first.date}</time><time dateTime={last.date}>{last.date}</time></div>
  </div>
  <figcaption className="cross-asset-caption">
   {points.length} {t('dated observations','筆具日期的觀測值')} · {t('Quote unit','報價單位')} {unit} · {t('Values are connected between observation dates.','折線連接有資料的觀測日期。')}
  </figcaption>
 </figure>;
}

export function MarketsPage({locale}:{locale:string}){
 const t=publicWords(locale),format=rateFormat(locale);
 const [{seriesId,range},setSelection]=useState(()=>readFxSelection(typeof window==='undefined'?'':window.location.search));
 useEffect(()=>{
  const restore=()=>setSelection(readFxSelection(window.location.search));
  window.addEventListener('popstate',restore);
  return ()=>window.removeEventListener('popstate',restore);
 },[]);
 function select(next:{seriesId:string;range:string}){
  const url=new URL(window.location.href);
  writeFxSelection(url.searchParams,next);
  window.history.replaceState(window.history.state,'',url);
  setSelection(next);
  window.dispatchEvent(new Event('qpl-search-change'));
 }
 const series=fxSeries.find(item=>item.id===seriesId)??fxSeries[0];
 const source=fxSources[series.source as keyof typeof fxSources];
 const points=(source.rows as FxDatum[]).flatMap(row=>{
  const value=row[series.key];
  return typeof value==='number'&&value>0&&Number.isFinite(value)&&Number.isFinite(dateValue(row.date))?[{date:row.date,value}]:[];
 }).sort((a,b)=>a.date.localeCompare(b.date));
 const latest=points.at(-1);
 const visiblePoints=range==='last30'&&latest
  ?points.filter(point=>dateValue(point.date)>=dateValue(latest.date)-29*day):points;
 const lastFed=fxSources.h10.rows.at(-1);
 const formula='formula' in series?series.formula:null;
 return <div className="cross-asset-page">
  <h1>{t('Gold & currencies','黃金與外匯')}</h1>
  <p className="public-lead">{t('Read official currency observations by pair and date. A/B shows how many units of B equal one unit of A. The chart shows dated reference rates.','依幣別與日期讀取官方匯率參考值。A/B 表示每 1 單位 A 可換得的 B 單位。')}</p>
  <section className="cross-asset-panel" aria-labelledby="fx-references">
   <div className="cross-asset-heading"><h2 id="fx-references">{t('Exchange-rate history','參考匯率走勢')}</h2><a href="#gold-research">{t('Gold research','黃金研究')} ↓</a></div>
   <div className="study-controls cross-asset-controls">
    <label className="cross-rate-picker">{t('Currency pair and source','幣別與來源')}
     <select value={seriesId} onChange={event=>select({seriesId:event.target.value,range})}>
      {([['h10','Federal Reserve H.10'],['ecb','ECB']] as const).map(([id,name])=><optgroup key={id} label={name}>
       {fxSeries.filter(item=>item.source===id).map(item=><option key={item.id} value={item.id}>{item.pair} · {name}</option>)}
      </optgroup>)}
     </select>
    </label>
    <label>{t('Observation window','觀測區間')}
     <select value={range} onChange={event=>select({seriesId,range:event.target.value})}>
      <option value="all">{t('Entire snapshot','完整快照')}</option>
      <option value="last30">{t('Last 30 days of snapshot','快照最後 30 天')}</option>
     </select>
    </label>
   </div>
   <div aria-live="polite" aria-atomic="true">
    <p className="cross-rate-value"><strong>{rateText(latest?.value,format)}</strong> {series.unit} <span>· {series.pair}</span> {latest&&<time dateTime={latest.date}>{latest.date}</time>}</p>
    <p className="cross-asset-caption">{t('Latest observation in this source','此來源的最近觀測')} · {source.name}{formula&&<> · {t('Derived cross rate','交叉匯率')} {formula}</>}</p>
   </div>
   <FxPlot locale={locale} points={visiblePoints} pair={series.pair} source={source.name} unit={series.unit} format={format}/>
   <div className="cross-asset-source">
    <a href={source.url} target="_blank" rel="noreferrer">{t('Source','來源')}: {source.name} ↗</a>
    {' · '}{series.source==='h10'
     ?t('Daily observations published weekly','逐日觀測，每週發布')
     :t('Published on ECB working days','歐洲央行工作日發布')}
    {' · '}{t('Snapshot retrieved','快照擷取日')} {inTaipei(source.retrievedAt,locale)}
    {source.status==='stale'&&<> · {t('Refresh failed. Previous snapshot retained.','刷新失敗，保留前次快照。')}</>}
   </div>
   <p className="cross-asset-caption">{t('H.10 and ECB rates are separate observations with different fixing times. Gaps have no reported value. Use bank or broker quotes to check the rate you can trade.','H.10 與 ECB 的定價時間不同，請分開比較。缺漏日期沒有來源觀測值。實際可成交匯率請向銀行或券商核對。')}</p>
   {visiblePoints.length>0&&<details className="cross-selected-table">
    <summary>{t('View exact observation values','查看逐日觀測數值')}</summary>
    <div className="study-table" tabIndex={0}><table>
     <thead><tr><th scope="col">{t('Observation date','觀測日期')}</th><th scope="col">{series.pair} ({series.unit})</th></tr></thead>
     <tbody>{visiblePoints.map(point=><tr key={point.date}><th scope="row">{point.date}</th><td>{rateText(point.value,format)}</td></tr>)}</tbody>
    </table></div>
   </details>}
  </section>
  <details className="cross-asset-panel cross-latest-table">
   <summary>{t('Compare H.10 currency pairs on the same date','比較同一觀測日的 H.10 參考匯率')}</summary>
   <div className="study-table" tabIndex={0}><table>
    <thead><tr><th scope="col">{t('Currency pair','幣別')}</th><th scope="col">{lastFed?.date??t('Latest observation','最近觀測值')}</th><th scope="col">{t('Method','來源口徑')}</th></tr></thead>
    <tbody>{fxFields.map(field=><tr key={field.key}><th scope="row">{field.pair}</th><td>{rateText((lastFed as FxDatum|undefined)?.[field.key],format)}</td><td>{field.formula??'H.10'}</td></tr>)}</tbody>
   </table></div>
  </details>
  <section className="cross-asset-panel" id="gold-research">
   <h2>{t('Gold research','黃金研究')}</h2>
   <div className="cross-asset-grid">
    <article className="study-card"><h3>XAU/USD</h3><p className="study-number">—</p>
     <p>{t('Historical benchmark display rights are pending. Check the LBMA source page for benchmark information.','歷史基準行情展示權待確認。可前往 LBMA 核對基準資訊。')}</p>
     <SourceMeta locale={locale} source="LBMA / IBA" url="https://www.lbma.org.uk/prices-and-data" updated={REVIEWED} status="source_only"/>
    </article>
    <article className="study-card"><h3>{t('Gold exposure through IAU','透過 IAU 研究黃金曝險')}</h3>
     <p>{t('IAU is a listed gold trust. Its trading price, operating expenses and structure affect the exposure you hold.','IAU 是上市黃金信託，其交易價格、營運費用及結構都會影響持有的曝險。')}</p>
     <a href={`/${locale}/assets/IAU/${fxSelectionQuery({seriesId,range})}`}>{t('View IAU profile','查看 IAU 資料')} →</a>
     <p><a href={`/${locale}/news/iau-fund-research/`}>{t('Reproduce IAU returns in USD and TWD','重算 IAU 美元及台幣報酬')} →</a></p>
    </article>
   </div>
   <p className="cross-asset-caption">{t('Home-currency return = (1 + return in quote currency) × (1 + quote/home currency change) − 1. Calculate it using the same start and end dates for both series.','本位幣報酬＝（1＋資產原幣報酬）×（1＋原幣／本位幣匯率變動）−1。計算時兩組數據須使用相同起訖日期。')}</p>
  </section>
 </div>;
}

export function DigitalPage({locale}:{locale:string}){
 const t=publicWords(locale);
 const fmtUsd=(value:number|null)=>{
  if(value===null||!Number.isFinite(value))return '—';
  const rules:{notation:'standard'|'compact';maximumFractionDigits:number}={
   notation:value>=1e9?'compact':'standard',maximumFractionDigits:value>=1e9?1:2,
  };
  return 'USD '+new Intl.NumberFormat(researchLocaleTags[locale]??'en',rules).format(value);
 };
 const fmtPct=(value:number|null,digits=2)=>value===null||!Number.isFinite(value)?'—':value.toFixed(digits)+'%';
 const {BTC:btc,ETH:eth}=digital.assets;
 const {USDC:usdc,USDT:usdt}=digital.stablecoins;
 const verifiedReserve=usdc.reserveStatus==='verified_issuer_snapshot'&&Number.isFinite(Date.parse(usdc.reserveAsOf))
  &&Number.isFinite(usdc.reservesUsd)&&Number.isFinite(usdc.circulationUsd)&&usdc.reservesUsd>0&&usdc.circulationUsd>0;
 const coverage=verifiedReserve?usdc.reservesUsd/usdc.circulationUsd*100:null;
 const reserveMetrics=[
  {label:t('Total reserves','總儲備'),value:usdc.reservesUsd,id:'reserves'},
  {label:t('In circulation','流通量'),value:usdc.circulationUsd,id:'circulation'},
 ];
 const reserveMax=Math.max(...reserveMetrics.map(metric=>metric.value));
 return <div className="cross-asset-page">
  <h1>{t('Crypto and stablecoins','加密資產與穩定幣')}</h1>
  <p className="public-lead">{t('Check issuer disclosures, asset custody and market-data availability in one place.','查詢發行機構的揭露、資產保管方式及市場行情可用狀態。')}</p>
  <nav aria-label={t('On this page','此頁導覽')}><ul className="cross-section-links">
   <li><a href="#reserves">{t('Reserve snapshot','儲備快照')}</a></li>
   <li><a href="#market-prices">{t('Market data','市場行情')}</a></li>
   <li><a href="#crypto-custody">{t('Custody comparison','保管方式比較')}</a></li>
   <li><a href={`/${locale}/library/crypto-spot-etp-basics/`}>{t('Spot ETP guide','現貨 ETP 指南')}</a></li>
  </ul></nav>
  <section className="cross-asset-panel investor-section-target" id="reserves" aria-labelledby="reserves-heading">
   <div className="cross-asset-heading">
    <h2 id="reserves-heading">{t('USDC reserve snapshot','USDC 儲備快照')}</h2>
    {verifiedReserve&&<time dateTime={usdc.reserveAsOf}>{usdc.reserveAsOf}</time>}
   </div>
   {verifiedReserve?<figure>
    <dl className="cross-reserve-bars">
     {reserveMetrics.map(metric=><div key={metric.id}>
      <dt><span>{metric.label}</span><span>{fmtUsd(metric.value)}</span></dt>
      <dd className={'cross-reserve-track is-'+metric.id} aria-hidden="true"><span style={{width:(metric.value/reserveMax*100)+'%'}}/></dd>
     </div>)}
    </dl>
    <figcaption className="cross-asset-caption">
     {t('Reserve / circulation','儲備／流通覆蓋')} <strong>{fmtPct(coverage,1)}</strong>{' · '}
     {t('Same-day issuer observations. Both bars start at zero.','同一觀測日的發行機構數值，兩條都從零起算。')}
    </figcaption>
   </figure>:<p className="cross-asset-caption" role="status">{t('A dated, verified reserve and circulation comparison is unavailable.','未取得具日期且已核對的儲備與流通量配對。')}</p>}
   <p className="cross-asset-source"><a href={usdc.reserveSource} target="_blank" rel="noreferrer">{t('Circle reserve disclosures','Circle 儲備揭露')} ↗</a> · {t(usdc.reserveNote.en,usdc.reserveNote['zh-hant'])}</p>
   <div className="cross-asset-grid">
    {[{id:'USDC',data:usdc},{id:'USDT',data:usdt}].map(({id,data})=><article key={id} className="study-card">
     <h3>{id} · {data.issuer}</h3>
     <dl className="cross-digital-facts">
      <div><dt>{t('Issuer redemption target','發行機構贖回目標')}</dt><dd>USD {data.pegTarget.toFixed(2)}</dd></div>
      <div><dt>{t('Observed market deviation','觀測市場偏離')}</dt><dd>{fmtPct(data.deviationPct,4)}</dd></div>
     </dl>
     {id==='USDT'&&<p className="cross-asset-caption">{t(data.reserveNote.en,data.reserveNote['zh-hant'])}</p>}
     {id==='USDT'&&<p><a href={data.reserveSource} target="_blank" rel="noreferrer">{t('Tether reserve disclosures','Tether 儲備揭露')} ↗</a></p>}
     <p><a href={data.termsUrl} target="_blank" rel="noreferrer">{t('Redemption terms and eligibility','贖回條件與資格')} ↗</a></p>
    </article>)}
   </div>
   <details className="investor-disclosure">
    <summary>{t('How to check price deviation and redemption','如何查核價格偏離與贖回')}</summary>
    <p className="cross-asset-caption">{t('Check the time and venue of the quote and the issuer’s minimum amount, fees, and eligibility terms.','查核報價的時間、交易場所，以及發行機構的贖回資格、最低金額與費用。')}</p>
   <p className="cross-asset-caption">{t('Reserve coverage describes the issuer’s disclosed assets. To assess a depeg, compare a timestamped venue price with the redemption target.','儲備覆蓋率描述發行機構所揭露的資產。要判讀是否脫鉤，請將附時間的交易場所價格與贖回目標相比。')}</p>
   </details>
  </section>
  <section className="cross-asset-panel investor-section-target" id="market-prices" aria-labelledby="digital-market-heading">
   <h2 id="digital-market-heading">{t('Market price / 24h change','市場價格／24h 變動')}</h2>
   <p className="cross-asset-caption">{t('Commercial display rights are under review.','商業展示使用權確認中。')}</p>
   <div className="cross-asset-grid">
    {[{id:'BTC',asset:btc},{id:'ETH',asset:eth}].map(({id,asset})=><article className="study-card" key={id}>
     <h3>{id} · {asset.name}</h3>
     <dl className="cross-digital-facts">
      <div><dt>{t('USD market price','美元市場價格')}</dt><dd>{fmtUsd(asset.priceUsd)}</dd></div>
      <div><dt>{t('24-hour change','24 小時變動')}</dt><dd>{fmtPct(asset.change24hPct)}</dd></div>
     </dl>
     <p><a href={asset.protocolUrl} target="_blank" rel="noreferrer">{t('Protocol source','協定來源')} ↗</a></p>
    </article>)}
   </div>
   <details><summary>{t('Why market observations are unavailable','為何目前缺少市場觀測值')}</summary>
    <p className="cross-asset-caption">{t('This is a data-rights gate for redistribution.','這是市場數據再散布的資料使用權限門檻。')} {t(digital.marketData.reason.en,digital.marketData.reason['zh-hant'])}</p>
   </details>
  </section>
  <section className="cross-asset-panel investor-section-target" id="crypto-custody" aria-labelledby="custody-heading">
   <h2 id="custody-heading">{t('Who holds the asset?','資產由誰保管？')}</h2>
   <dl className="cross-custody-flow">
    {[
     [t('Self-custody','自行保管'),t('You control the private keys.','由本人掌握私鑰。')],
     [t('Custody service','委託平台託管'),t('Your provider holds the keys under its terms.','由服務商依條款管理私鑰。')],
     [t('Spot ETP','現貨 ETP'),t('You hold shares. The product custodian holds the underlying asset.','投資人持有受益單位，產品託管機構持有底層資產。')],
    ].map(([label,description])=><div className="cross-custody-row" key={label}><dt><strong>{label}</strong></dt><dd>{description}</dd></div>)}
   </dl>
   <p className="cross-asset-source"><a href={'/'+locale+'/library/crypto-spot-etp-basics/'}>{t('Compare crypto ownership and spot ETPs','比較直接持有與現貨 ETP')} →</a></p>
  </section>
 </div>;
}

type TaiwanLotterySnapshot = {game:string; coverageEnd:string; retrievedAt:string};

function TaiwanLotteryDates({locale,snapshot,loading}:{
 locale:string; snapshot?:TaiwanLotterySnapshot; loading:boolean;
}){
 const t=words(locale);
 if(loading) return <p className="cross-asset-caption">{t('Checking draw history status…','正在確認開獎歷史更新狀態…')}</p>;
 const retrieved=typeof snapshot?.retrievedAt==='string'?Date.parse(snapshot.retrievedAt):NaN;
 if(!snapshot || !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.coverageEnd) || !Number.isFinite(retrieved))
  return <p className="cross-asset-caption">{t('Draw history status is unavailable.','暫時無法確認開獎歷史更新狀態。')}</p>;
 const timestamp=new Intl.DateTimeFormat(researchLocaleTags[locale]??'en',{
  dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Taipei',
 }).format(retrieved);
 const stale=Date.now()-retrieved>48*60*60*1000;
 return <div className="cross-lottery-latest">
  <div className="cross-lottery-date"><span>{t('Latest included draw','最新收錄開獎日')}</span><strong><time dateTime={snapshot.coverageEnd}>{snapshot.coverageEnd}</time></strong></div>
  <div className="cross-lottery-date"><span>{t('Last successful retrieval (Taipei)','最近成功擷取（台北）')}</span><time dateTime={snapshot.retrievedAt}>{timestamp}</time></div>
  {stale&&<p className="cross-asset-caption">{t('Update overdue. Check the official results for newer draws.','資料更新逾時，較新期別請查看官方開獎結果。')}</p>}
 </div>;
}

export function LotteryDirectory({locale}:{locale:string}){
 const t=words(locale),[country,setCountry]=useState('all');
 const [taiwanSnapshots,setTaiwanSnapshots]=useState<TaiwanLotterySnapshot[]|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/data-status',{signal:controller.signal,headers:{accept:'application/json'},cache:'no-store'})
   .then(response=>{if(!response.ok)throw Error('status');return response.json()})
   .then(data=>{if(!controller.signal.aborted)setTaiwanSnapshots(Array.isArray(data?.lottery)?data.lottery:[])})
   .catch(()=>{if(!controller.signal.aborted)setTaiwanSnapshots([])});
  return ()=>controller.abort();
 },[]);
 const games=[
  {market:'TW',name:t('Lotto 6/49','大樂透'),pools:'6 / 49',url:'https://www.taiwanlottery.com/lotto/result/lotto649/',game:null,snapshotKey:'lotto'},
  {market:'TW',name:t('Super Lotto 6/38','威力彩'),pools:'6 / 38 + 1 / 8',url:'https://www.taiwanlottery.com/lotto/result/superlotto638/',game:null,snapshotKey:'power'},
  {market:'TW',name:t('Daily 539','今彩 539'),pools:'5 / 39',url:'https://www.taiwanlottery.com/lotto/result/daily539/',game:null,snapshotKey:'daily'},
  {market:'US',name:'Powerball',pools:'5 / 69 + 1 / 26',url:'https://www.powerball.com/',game:'powerball',snapshotKey:null},
  {market:'US',name:'Mega Millions',pools:'5 / 70 + 1 / 24',url:'https://www.megamillions.com/How-to-Play.aspx',game:'megamillions',snapshotKey:null},
 ] as const;
 return <div className="cross-asset-page cross-lottery-directory">
  <h1>{t('Official lottery results by country','各國彩券正式開獎')}</h1>
  <p className="public-lead">{t('Check the U.S. draw snapshots below. Sign in to use Taiwan draw history, analysis and personal records. Historical frequency does not change the odds of the next draw.','在此查看美國開獎快照。台灣開獎歷史、分析與個人紀錄需驗證登入。歷史頻率不會改變下次開獎機率。')}</p>
  <div className="study-controls cross-asset-controls"><label>{t('Country','國家')}<select value={country} onChange={event=>setCountry(event.target.value)}><option value="all">{t('All','全部')}</option><option value="TW">{t('Taiwan','台灣')}</option><option value="US">{t('United States','美國')}</option></select></label></div>
  {(['US','TW'] as const).filter(market=>country==='all'||country===market).map(market=><section key={market} className="cross-lottery-market" aria-labelledby={'lottery-'+market}>
   <h2 id={'lottery-'+market}>{market==='TW'?t('Taiwan','台灣'):t('United States','美國')}</h2>
   <div className="study-grid">{games.filter(game=>game.market===market).map(({name,pools,url,game,snapshotKey})=><article className="study-card" key={name}>
    <h3>{name}</h3>
    <p>{t('Number pools','號碼池')}: {pools}</p>
    {game&&<USLotteryLatest locale={locale} game={game}/>}
    {snapshotKey&&<TaiwanLotteryDates locale={locale} loading={taiwanSnapshots===null} snapshot={taiwanSnapshots?.find(item=>item?.game===snapshotKey)}/>}
    {game==='powerball'&&<p>{t('Jackpot odds','頭獎機率')}: 1 / 292,201,338</p>}
    {game==='megamillions'&&<p>{t('Jackpot odds','頭獎機率')}: 1 / 290,472,336 · USD 5 {t('per play, multiplier included','每注，含倍數')}</p>}
    <SourceMeta locale={locale} source={market==='TW'?'Taiwan Lottery':name} url={url} period={t('Rules reviewed','規則核對')} updated={REVIEWED} status="verified_snapshot"/>
    <p><a className="btn" href={'/'+locale+'/#'+(game??'analysis')}>{game?t('Open U.S. results','開啟美國開獎資料'):t('Open Taiwan workspace','開啟台灣工作台')} →</a></p>
   </article>)}</div>
  </section>)}
  <p className="study-note">{t('Use the relevant official rules to confirm results, eligibility and redemption.','開獎結果、購買資格與兌獎規則請向當地官方核對。')}</p>
 </div>;
}
export function OfficialNews({locale}:{locale:string}){const t=words(locale),sources=Object.entries((context as any).sources).filter(([k])=>k.endsWith('-news')),all=sources.flatMap(([,v]:any)=>v.rows||[]),unique=[...new Map(all.map((x:any)=>[x.id,x])).values()] as any[],rows=unique.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt));return <section className="study-section"><h2>{t('Official economic news feed','官方經濟新聞來源')}</h2><p>{t('Headlines remain in the source language; navigation and research explanations are bilingual. Deduplication uses source URL and publication time. This is official-release coverage, not all-market news volume.','標題保留來源語言，導覽與研究說明提供中英雙語。依來源連結及發布時間去重；這是官方發布範圍，不是全市場新聞聲量。')}</p><div className="study-grid">{sources.map(([k,v]:any)=><article className="study-card" key={k}><h3>{k==='bls-news'?'BLS':'Federal Reserve'}</h3><p>{v.rows.length} {t('retained releases','則保留發布')}</p><p className="study-meta">{t('Last successful retrieval','最近成功擷取')}: {v.retrievedAt||'—'}<br/>{t('Status','狀態')}: {v.status==='available'?t('Connected','已接入'):v.status==='stale'?t('Last attempt failed; retained snapshot','最近嘗試失敗，保留快照'):t('Unavailable','無法取得')}</p></article>)}<article className="study-card"><h3>{t('Social / sentiment','社群／情緒')}</h3><p>— / —</p><p>{t('Separate datasets; neither is connected. Official-release counts are not social reach or sentiment.','獨立資料集，均尚未接入。官方發布數不代表社群觸及或情緒。')}</p></article></div><div className="study-grid">{rows.slice(0,12).map(d=><article className="study-card" key={d.id}><p className="eyebrow">{d.source} · {d.publishedAt.slice(0,10)}</p><h3 lang="en"><a href={d.url} hrefLang="en" target="_blank" rel="noreferrer">{d.title} ↗</a></h3><p className="news-story-meta"><OfficialNewsLanguageLabels locale={locale} originalLanguage="en" status={locale==='zh-hant'?'pending':'original'}/></p><p className="study-meta">{t('Company links not inferred from headlines.','不從標題推定公司關聯。')}</p>{d.topic&&<a href={pathHref(locale,d.topic)}>{t('Open related research framework','開啟相關研究框架')} →</a>}</article>)}</div>{!rows.length&&<p>{t('No verified feed entries are available. See the sourced macro events.','目前未取得已驗證的來源項目，請參閱具來源的總經事件。')}</p>}<p><a href={`/${locale}/macro/#events`}>{t('Sourced events → companies → ETFs → comparison','具來源事件 → 公司 → ETF → 比較')} →</a></p></section>}
