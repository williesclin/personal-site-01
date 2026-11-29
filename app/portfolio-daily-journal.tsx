'use client';

import {useEffect, useState, type FormEvent} from 'react';
import {dailyPricePlan, memberActionGroups} from './portfolio-price-plan.mjs';
import {positionResearchLinks} from './portfolio.mjs';

const stateLabels = {
 'missing-price': ['No reference price', '缺參考價'],
 'stale-price': ['Reference price is out of date', '參考價待更新'],
 'no-rule': ['No threshold set', '未設定門檻'],
 'buy-threshold': ['Review adding', '已觸及加碼門檻'],
 'sell-threshold': ['Review reducing', '已觸及減碼門檻'],
 'within-range': ['Within thresholds', '未觸及門檻']
} as const;
const actionLabels = {
 hold: ['Hold and review', '持有觀察'],
 review_add: ['Study adding', '研究加碼條件'],
 review_reduce: ['Study reducing', '研究減碼條件'],
 review_exit: ['Review an exit', '檢視賣出條件'],
 reentry: ['Watch for re-entry', '等候再買回條件'],
 watch: ['Monitor', '持續觀察'],
 investigate: ['Check evidence', '查核事件'],
 data_gap: ['Insufficient evidence', '資料不足']
} as const;
const trendLabels = {
 up: ['Rising', '偏強'], down: ['Falling', '偏弱'],
 mixed: ['Mixed signals', '訊號分歧'], unknown: ['Unconfirmed', '待確認']
} as const;
const eventLabels = {
 watch: ['Keep watching', '繼續觀察'],
 skip: ['Pass for now', '暫不採納'],
 buy: ['Buy filled', '已買進'],
 sell: ['Sell filled', '已賣出']
} as const;
const sourceLabels = {
 market: ['Market', '行情'], issuer: ['Issuer', '發行人'],
 news: ['News', '新聞'], filing: ['Filing', '申報']
} as const;

type Day = {day: string; captured_at: string; origin: 'scheduled' | 'initial'; positions: number; priced: number; checked: number; hits: number; events: number; researched: number | null};
type Row = {account: string; symbol: string; quantity: number; state: keyof typeof stateLabels; reference_price: number | null; price_date: string | null; buy_at_or_below: number | null; sell_at_or_above: number | null; earlier_reference: number | null; earlier_date: string | null};
type Research = {symbol: string; action: keyof typeof actionLabels; trend: keyof typeof trendLabels; reason: string; condition: string; entry_condition?:string; reduce_condition?:string; exit_condition?:string; price?: ResearchPrice|null; session_move?:number|null; sources: {kind: keyof typeof sourceLabels; title: string; url: string; date: string}[]};
type Decision = {event_id: string; account: string; symbol: string; recorded_at: string; action: keyof typeof eventLabels; note: string; execution_date: string | null; execution_quantity: number | null; execution_price: number | null};
type Journal = {days: Day[]; day: string | null; positions: Row[]; brief: {created_at: string; session_date: string; summary: string; research: Research[]} | null; events: Decision[]; focus?: FocusBoard|null; watch?: string[]; sectors?: {symbol:string;sector:string}[]};

const words = (locale: string) => (en: string, zh: string) => locale === 'zh-hant' ? zh : en;
const money = (value: number) => `USD ${value.toLocaleString('en-US', {maximumFractionDigits: 6})}`;
const rowKey = (row: {account: string; symbol: string}) => JSON.stringify([row.account, row.symbol]);
const timeZone = 'Asia/Taipei';

function ActionEntry({locale, row, day, onSaved}: {locale: string; row: Row; day: string; onSaved: () => void}) {
 const t = words(locale);
 const [action, setAction] = useState<keyof typeof eventLabels>('watch');
 const [requestId, setRequestId] = useState('');
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState(false);
 const trade = action === 'buy' || action === 'sell';
 const usDate = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date());

 async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const fields = new FormData(event.currentTarget);
  const eventId = requestId || crypto.randomUUID();
  setRequestId(eventId); setError(false); setBusy(true);
  try {
   const response = await fetch('/api/portfolio-journal', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({day, account: row.account, symbol: row.symbol, action, eventId, note: fields.get('note'),
     executionDate: fields.get('date'), quantity: fields.get('quantity'), price: fields.get('price')})});
   if (!response.ok) throw Error();
   onSaved();
  } catch {setError(true);}
  finally {setBusy(false);}
 }

 return <form className="portfolio-journal-entry" onSubmit={submit}>
  <fieldset disabled={busy} onChange={() => {setRequestId('');setError(false);}}>
   <label>{t('Your action', '你的行動')}<select value={action} onChange={event => setAction(event.target.value as keyof typeof eventLabels)}>
    {(Object.keys(eventLabels) as (keyof typeof eventLabels)[]).map(value => <option value={value} key={value}>{t(...eventLabels[value])}</option>)}
   </select></label>
   {trade && <div className="portfolio-trade-fields">
    <label>{t('U.S. execution date', '美國成交日期')}<input name="date" type="date" max={usDate} min="2000-01-01" required/></label>
    <label>{t('Shares filled', '成交股數')}<input name="quantity" inputMode="decimal" pattern="[0-9]{1,9}(\.[0-9]{1,6})?" required/></label>
    <label>{t('Fill price (USD)', '成交價（USD）')}<input name="price" inputMode="decimal" pattern="[0-9]{1,9}(\.[0-9]{1,6})?" required/></label>
   </div>}
   <label>{t('Reason or note (optional)', '原因或備註（選填）')}<textarea name="note" maxLength={500} rows={2}/></label>
   <button className="btn primary" type="submit">{busy ? t('Saving…', '儲存中…') : t('Save action', '記錄行動')}</button>
  </fieldset>
  {error && <p role="alert" className="portfolio-message error">{t('Could not confirm the action. Check the inputs or retry.', '無法確認已記錄。請檢查資料或重試。')}</p>}
 </form>;
}

const groupsText = {
 held: ['Holdings and adding', '持有／加碼'],
 sell: ['Reduce or exit review', '減碼／賣出檢視'],
 sold: ['After selling', '賣後追蹤'],
 watch: ['Sectors and watchlist', '類股與觀察']
} as const;
const sectorText: Record<string,[string,string]> = {
 technology: ['Technology','科技'], financials: ['Financials','金融'], energy: ['Energy','能源'],
 health: ['Health care','醫療'], industrials: ['Industrials','工業'], discretionary: ['Discretionary','非必需消費'],
 staples: ['Staples','必需消費'], communication: ['Communication','通訊服務'], materials: ['Materials','原物料'],
 'real-estate': ['Real estate','不動產'], utilities: ['Utilities','公用事業']
};
const sectorIssuer = 'https://www.ssga.com/us/en/institutional/capabilities/equities/sector-investing/sector-and-industry-etfs';
const percent = (value: number) => new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'}).format(value/100);
const priceLevel = (a: number) => `USD ${a.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:a<1?4:2})}`;

type Group = keyof typeof groupsText;
type ResearchPrice = {session_date:string;start_date:string;observation_count:5;close:number;previous_close:number;range_low:number;range_high:number};
type FocusItem = {symbol:string;sector:string|null;held:boolean;watched:boolean;sold_on:string|null;sold_price:number|null};
type FocusBoard = {universe:FocusItem[];session_date:string|null;published_at:string|null;summary:string|null;research:Research[]|null};
type DecisionItem = {symbol:string;positions:Row[];target?:FocusItem;research?:Research;sell:boolean;add:boolean;isWatched?:boolean;recentSale?:Decision};

function AssetPlan({locale, item, liveResearch}: {locale:string;item:DecisionItem;liveResearch?: () => void}) {
 const t=words(locale);
 const {research,target}=item;
 const price=research?.price;
 const plan=dailyPricePlan(price);
 const links=positionResearchLinks(locale,{market:'US',symbol:item.symbol});
 const isHeld=item.positions.length>0;
 const addLabel=isHeld?t('Adding zone','加碼研究區'):target?.sold_on?t('Re-entry zone','再買回研究區'):t('First entry zone','首次買入研究區');

 return <div className="portfolio-asset-plan">
  {research ? <><p>{research.reason}</p><p><strong>{t('Confirm before acting','行動前先確認')} </strong>{research.condition}</p></>
   : <p className="portfolio-muted">{t('No ChatGPT assessment was saved for this ticker on this date.','這天尚未存入此標的的 ChatGPT 判斷。')}</p>}
  {plan && price ? <>
   <p className="portfolio-plan-basis">{priceLevel(price.close)} · {price.session_date} {t('regular close','正式收盤')} · {t('Daily change','單日漲跌')} {percent(plan.sessionChange)}</p>
   <dl className="portfolio-price-scenarios">
    <div><dt>{addLabel}</dt><dd>{priceLevel(plan.addLow)}–{priceLevel(plan.addHigh)}</dd><small>{research?.entry_condition??t('Reassess after price stabilizes and the investment case holds.', '回測企穩、且基本面條件仍成立時再評估。')}</small></div>
    <div><dt>{t('Reduce or review after re-entry','減碼／再賣出研究區')}</dt><dd>{priceLevel(plan.reduceLow)}–{priceLevel(plan.reduceHigh)}</dd><small>{research?.reduce_condition??t('Check for a failed move or weaker thesis.', '遇到反彈受阻或持有理由轉弱時再檢視。')}</small></div>
    <div><dt>{t('Invalidation and exit review','區間失效／賣出檢視')}</dt><dd>{t('Close below','收盤低於')} {priceLevel(plan.exitLevel)}</dd><small>{research?.exit_condition??t('Recheck the range and the investment case first.', '重新核對價格區間和持有理由。')}</small></div>
   </dl>
   <p className="portfolio-muted">{t('Research levels use the bottom and top quarters of the observed five-session high–low range.', '研究區間取最近 5 個交易日高低區間的下、上四分之一。')} {price.start_date} – {price.session_date}</p>
  </> : !target?.sector && <>
   <p className="portfolio-muted">{t('Price zones need five corroborated sessions. Select a holding to see your saved price rules.', '數字區間需要可交叉核對的 5 個交易日資料。各券商持倉旁會顯示你設定的門檻。')}</p>
   {research?.entry_condition&&<p><strong>{addLabel} </strong>{research.entry_condition}</p>}
   {research?.reduce_condition&&<p><strong>{t('Reduce review','減碼檢視')} </strong>{research.reduce_condition}</p>}
   {research?.exit_condition&&<p><strong>{t('Exit review','賣出檢視')} </strong>{research.exit_condition}</p>}
  </>}
  <div className="actions">
   <a className="text-link" href={links?.profile ?? `/${locale}/search/?q=${encodeURIComponent(item.symbol)}`}>{t('Company or ETF research','個股／ETF 資料')} ↗</a>
   {liveResearch && <button type="button" className="text-link" onClick={liveResearch}>{t('Run single-ticker GPT research','開啟單檔 GPT 研究')} ↓</button>}
  </div>
  {!!research?.sources.length && <ul className="portfolio-evidence-sources">{research.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a> · {source.date} · {t(...sourceLabels[source.kind])}</li>)}</ul>}
 </div>;
}

export function PortfolioDailyJournal({locale, today, onResearch}: {locale:string;today:string;onResearch?:(row:Row)=>void}) {
 const t=words(locale);
 const [selected,setSelected]=useState('');
 const [loadedSelection,setLoadedSelection]=useState<string | null>(null);
 const [attempt,setAttempt]=useState(0);
 const [expanded,setExpanded]=useState(false);
 const [filter,setFilter]=useState('');
 const [group,setGroup]=useState<Group>('held');
 const [journal,setJournal]=useState<Journal | null>(null);
 const [error,setError]=useState(false);
 const [notice,setNotice]=useState('');
 const [editing,setEditing]=useState('');
 const [watchDraft,setWatchDraft]=useState('');
 const [watchPending,setWatchPending]=useState(false);
 const [watchError,setWatchError]=useState('');
 const day=journal?.days.find(row=>row.day===journal.day);
 const isCurrent=Boolean(!selected || day?.day===today);
 const focus=journal?.focus;
 const sectors=journal?.sectors ?? [];
 const reports=new Map([...(journal?.brief?.research??[]),...(focus?.research??[])].map(row=>[row.symbol,row]));
 const targets=new Map(sectors.map(({symbol,sector})=>[symbol,{symbol,sector,held:false,watched:false,sold_on:null,sold_price:null} as FocusItem]));
 for (const item of focus?.universe??[]) targets.set(item.symbol,isCurrent?{...item,watched:journal?.watch?.includes(item.symbol)??false}:item);
 const lists=memberActionGroups(journal?.positions??[],[...targets.values()],reports,isCurrent?journal?.watch??[]:[],journal?.events);
 const displayedGroup=group==='held'&&!lists.held.length?'watch':group;
 const shown=(lists[displayedGroup] as DecisionItem[]).filter(item=>item.symbol.includes(filter.trim().toUpperCase()));
 const latestEvents=new Map(journal?.events.slice().reverse().map(row=>[rowKey(row),row]));
 const fills=journal?.events.filter(event=>event.action==='buy'||event.action==='sell')??[];
 const dateTime=new Intl.DateTimeFormat(locale==='zh-hant'?'zh-TW':'en-GB',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const benchmark=reports.get('SPY')?.price;
 const benchmarkPlan=dailyPricePlan(benchmark);
 const benchmarkMove=benchmarkPlan?.sessionChange??reports.get('SPY')?.session_move??null;

 useEffect(()=>{
  const abort=new AbortController();
  fetch(`/api/portfolio-journal${selected?'?'+new URLSearchParams({day:selected}):''}`,{cache:'no-store',signal:abort.signal})
   .then(async response=>{if(!response.ok)throw Error();return response.json();})
   .then(next=>{if(!abort.signal.aborted){setJournal(next);setLoadedSelection(selected);setError(false);}})
   .catch(()=>{if(!abort.signal.aborted)setError(true);});
  return ()=>abort.abort();
 },[selected,attempt]);

 function selectDay(value:string) {
  setSelected(value);setExpanded(false);setEditing('');setNotice('');setError(false);setFilter('');
 }

 function showGroup(value:Group,ticker='') {
  setGroup(value);setFilter(ticker);setExpanded(false);setEditing('');setNotice('');
 }

 async function changeWatch(symbol:string,add:boolean) {
  if (watchPending) return;
  setWatchPending(true);setWatchError('');
  try {
   const response=await fetch('/api/portfolio-journal',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({operation:'watch',symbol,add})});
   const result=await response.json();
   if (result.status==='limit') {setWatchError(t('Your plan’s watchlist is full.','已達方案的觀察檔數上限。'));return;}
   if (!response.ok||result.status!=='saved'||!Array.isArray(result.watch)) throw Error();
   setJournal(current=>current?{...current,watch:result.watch}:current);
   setWatchDraft('');
  } catch {setWatchError(t('Could not update the watchlist. Check the U.S. ticker and try again.','無法更新清單。請檢查美股代號後重試。'));}
  finally {setWatchPending(false);}
 }

 return <section className="panel panel-body portfolio-journal" aria-labelledby="daily-journal-title">
  <div className="portfolio-heading">
   <div><h2 id="daily-journal-title">{t('U.S. daily decisions','美股每日判斷')}</h2>
    <p>{focus?.session_date||journal?.brief?.session_date ? <>{t('U.S. close','美股收盤日')} {focus?.session_date??journal?.brief?.session_date} · </>:null}
     {t('Updates at 18:00 Taipei time','每天台北時間 18:00 更新')}</p></div>
   {!!journal?.days.length && <label className="portfolio-filter">{t('Research date','研究日期')}
    <select value={selected||journal.day||''} onChange={event=>selectDay(event.target.value)}>{journal.days.map(row=><option key={row.day} value={row.day}>{row.day}{row.day===today?t(' · Today',' · 今天'):''}</option>)}</select>
   </label>}
  </div>
  {error ? <p className="portfolio-message error" role="alert">{t('Could not load the journal.','無法讀取每日紀錄。')} <button className="btn" onClick={()=>{setError(false);setAttempt(current=>current+1);}}>{t('Retry','重試')}</button></p>
   : !journal||selected!==loadedSelection ? <p role="status">{t('Loading daily records…','正在讀取每日紀錄…')}</p>
   : <>
    {day && day.day!==today && journal.days[0]?.day!==today && <p className="portfolio-muted">{t('Showing the latest saved research date.','目前顯示最近一份已存的研究。')}</p>}
    <div className="portfolio-sector-heading">
     <h3>{t('U.S. sector watch','美股類股監測')}</h3>
     <a className="text-link" href={sectorIssuer} target="_blank" rel="noreferrer">{t('ETF sources','類股 ETF 來源')} ↗</a>
    </div>
    <div className="portfolio-sector-strip">
     {sectors.map(({symbol,sector})=>{
      const report=reports.get(symbol);
      const plan=dailyPricePlan(report?.price);
      const move=plan?.sessionChange??report?.session_move??null;
      const relative=move!==null&&benchmarkMove!==null?move-benchmarkMove:null;
      return <button key={symbol} className="portfolio-sector-card" type="button" aria-pressed={displayedGroup==='watch'&&filter===symbol}
       onClick={()=>showGroup('watch',symbol)}>
       <span>{t(...sectorText[sector])}</span><strong>{symbol}</strong>
       <small>{move!==null?percent(move):report?t(...trendLabels[report.trend]):t('Pending','待觀測')}</small>
       {relative!==null&&<small>SPY {relative>=0?'+':''}{relative.toFixed(2)} {t('pp','百分點')}</small>}
      </button>;
     })}
    </div>
    <div className="actions portfolio-decision-tabs" role="group" aria-label={t('Choose a decision list','切換行動清單')}>
     {(Object.keys(groupsText) as Group[]).map(key=><button className="btn" type="button" key={key} aria-pressed={displayedGroup===key}
      onClick={()=>showGroup(key)}>{t(...groupsText[key])} <small>{lists[key].length}</small></button>)}
    </div>
    <div className="portfolio-heading portfolio-journal-subhead">
     <div><h3>{t(...groupsText[displayedGroup])}</h3>
      {displayedGroup==='sold'&&<p className="portfolio-muted">{t('Fills reported for this review and exited U.S. positions sold within the past 90 days.','包含此研究日記錄的賣出，以及近 90 天已無持倉的賣後追蹤。')}</p>}
      {displayedGroup==='sell'&&<p className="portfolio-muted">{t('Uses triggered personal rules and ChatGPT reduce or exit reviews.','依個人已觸及的減碼門檻，以及 ChatGPT 的減碼或賣出檢視條件整理。')}</p>}
     </div>
     <label className="portfolio-filter">{t('Find ticker','搜尋代號')}<input type="search" value={filter} onChange={event=>{setFilter(event.target.value);setExpanded(false);}}/></label>
    </div>
    {displayedGroup==='watch'&&isCurrent&&<div className="portfolio-watch-editor">
     <form onSubmit={event=>{event.preventDefault();void changeWatch(watchDraft.trim().toUpperCase(),true);}}>
      <label>{t('Add a U.S. ticker to My Watchlist','加入美股代號至我的觀察清單')}<input maxLength={12} required value={watchDraft} onChange={event=>setWatchDraft(event.target.value)}/></label>
      <button className="btn" disabled={watchPending}>{t('Add to watchlist','加入觀察')}</button>
     </form>
     {watchError&&<p className="portfolio-message error" role="alert">{watchError}</p>}
     {!!journal.watch?.length&&<ul className="portfolio-watch-tags">{journal.watch.map(symbol=><li key={symbol}><button className="text-link" type="button" onClick={()=>showGroup('watch',symbol)}>{symbol}</button>
      <button type="button" className="text-link" disabled={watchPending} aria-label={t(`Remove ${symbol} from watchlist`,`取消觀察 ${symbol}`)} onClick={()=>void changeWatch(symbol,false)}>×</button></li>)}</ul>}
    </div>}
    {notice&&<p className="portfolio-message" role="status">{notice}</p>}
    {shown.length ? <ul className="portfolio-journal-rows">
     {(expanded?shown:shown.slice(0,6)).map(item=>{
      const {symbol,research,target,positions}=item;
      const price=research?.price;
      const plan=dailyPricePlan(price);
      const news=research?.sources.filter(source=>source.kind==='news').length;
      const first=positions[0];
      return <li key={symbol} className="portfolio-decision-item">
       <div className="portfolio-decision-item-top">
        <div><strong>{symbol}</strong>
         {target?.sector&&<small>{t(...sectorText[target.sector])}</small>}
         {item.recentSale&&<small>{t('Reported sale','已記錄賣出')} {item.recentSale.execution_date} · {money(Number(item.recentSale.execution_price))}
          {positions.length?' · '+t('Shares in this snapshot','快照仍有持倉'):''}</small>}
         {!item.recentSale&&target?.sold_on&&!positions.length&&<small>{t('Last reported sale','上次記錄賣出')} {target.sold_on} · {money(Number(target.sold_price))}</small>}
         {price&&plan&&<small>{priceLevel(price.close)} · {price.session_date} · {percent(plan.sessionChange)}</small>}
         {!plan&&typeof research?.session_move==='number'&&<small>{t('Daily change','單日漲跌')} {percent(research.session_move)}</small>}
        </div>
        <div><strong>{item.sell&&positions.some(row=>row.state==='sell-threshold')?t('Personal reduce rule triggered','已觸及個人減碼門檻')
         :research?t(...actionLabels[research.action]):item.add?t('Personal add rule triggered','已觸及個人加碼門檻'):t('Awaiting a saved assessment','待判斷')}</strong>
         {research&&<small>{t(...trendLabels[research.trend])} · {news} {t('news sources cited','則引用新聞')}</small>}
         {plan&&<small>{positions.length?t('Add','加碼'):target?.sold_on?t('Re-enter','再買回'):t('Entry','買入')} {priceLevel(plan.addLow)}–{priceLevel(plan.addHigh)} · {t('Reduce','減碼')} {priceLevel(plan.reduceLow)}–{priceLevel(plan.reduceHigh)}</small>}
        </div>
       </div>
       <details className="portfolio-journal-research">
        <summary>{t('ChatGPT assessment, price plan and sources','ChatGPT 判斷、價格計畫與來源')}</summary>
        <AssetPlan locale={locale} item={item} liveResearch={isCurrent&&first&&onResearch?()=>onResearch(first):undefined}/>
       </details>
       {positions.map(row=>{
        const key=rowKey(row), decision=latestEvents.get(key);
        const change=row.earlier_reference&&row.reference_price!==null?100*(row.reference_price/row.earlier_reference-1):null;
        return <div className="portfolio-broker-action" key={key}>
         <div><strong>{row.account} · {row.quantity} {t('shares','股')}</strong>
          <small>{t(...stateLabels[row.state])} · {row.reference_price===null?t('Reference price pending','參考價待補'):`${money(row.reference_price)} · ${row.price_date}`}</small>
          <small>{t('My add ≤','我的加碼 ≤')} {row.buy_at_or_below===null?'—':money(row.buy_at_or_below)} · {t('My reduce ≥','我的減碼 ≥')} {row.sell_at_or_above===null?'—':money(row.sell_at_or_above)}</small>
          {change!==null&&<small>{t('Reference price move','參考價變動')} {percent(change)} · {row.earlier_date} → {row.price_date}</small>}
         </div>
         <div>{decision&&<small>{t(...eventLabels[decision.action])}</small>}
          <button className="text-link" type="button" aria-expanded={editing===key} aria-label={t(`Record a buy, sell or decision for ${symbol}`,`記錄 ${symbol} 的買賣或決定`)}
           onClick={()=>{setEditing(editing===key?'':key);setNotice('');}}>{editing===key?t('Close form','收合'):t('Record a trade or decision','記錄買賣／決定')}</button>
         </div>
         {editing===key&&day&&<ActionEntry key={`${day.day}:${key}`} locale={locale} row={row} day={day.day}
          onSaved={()=>{setEditing('');setNotice(t('Action recorded.','行動已記錄。'));setAttempt(current=>current+1);}}/>}
        </div>;
       })}
      </li>;
     })}
    </ul> : <p className="portfolio-empty">{filter?t('No matching tickers.','找不到符合的代號。'):displayedGroup==='sell'
     ?t('No holdings currently meet the saved review criteria.','當日沒有符合已存減碼或賣出檢視條件的持倉。')
     :displayedGroup==='sold'?t('No completed exits in the captured window. Report fills from the holding row.','目前沒有符合範圍的賣後追蹤。券商成交可從持倉列記錄。')
      :t('The first set of holdings appears after the daily capture.','有持倉後，會在每日快照完成時顯示。')}</p>}
    {shown.length>6&&<button className="text-link" type="button" onClick={()=>setExpanded(!expanded)}>{expanded?t('Show fewer','收合清單'):t(`Show all ${shown.length} tickers`,`顯示全部 ${shown.length} 檔`)}</button>}
    <details className="portfolio-journal-details">
     <summary>{t('Recorded buys, sells and decisions','已記錄的買賣與決定')} · {journal.events.length} · {t('Fills','成交')} {fills.length}</summary>
     {journal.events.length?<ul className="portfolio-event-list">{journal.events.map(event=><li key={event.event_id}>
      <strong>{event.symbol} · {event.account} · {t(...eventLabels[event.action])}</strong> <time dateTime={event.recorded_at}>{dateTime.format(new Date(event.recorded_at))}</time>
      {event.execution_price!==null&&<p>{event.execution_date} · {event.execution_quantity} {t('shares at','股，成交價')} {money(event.execution_price)}</p>}
      {event.note&&<p>{event.note}</p>}
     </li>)}</ul>:<p className="portfolio-muted">{t('Record a buy, sell, or decision on a holding row.','可從持倉列記錄買進、賣出或你的決定。')}</p>}
    </details>
    <details className="portfolio-journal-details">
     <summary>{t('Daily ChatGPT brief and journal trends','ChatGPT 每日摘要與紀錄趨勢')}</summary>
     <p className="portfolio-brief-summary">{focus?.summary??journal.brief?.summary??t('The daily brief for this date is pending.','此日 ChatGPT 摘要待更新。')}</p>
     {day&&<p className="portfolio-muted">{t('Captured at','快照時間')} <time dateTime={day.captured_at}>{dateTime.format(new Date(day.captured_at))}</time></p>}
     {!!journal.days.length&&<div className="portfolio-table" tabIndex={0} role="region" aria-label={t('Daily trend table','每日趨勢表')}><table>
      <thead><tr>{[t('Research day','研究日'),t('Reference coverage','參考價涵蓋'),t('Rule checks','門檻檢查'),t('My actions','我的行動')].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{journal.days.map(row=><tr key={row.day}><th scope="row"><button className="text-link" onClick={()=>selectDay(row.day)}>{row.day}</button></th>
       <td>{row.priced} / {row.positions}</td><td>{row.checked} / {row.positions}</td><td>{row.events}</td></tr>)}</tbody>
     </table></div>}
    </details>
   </>}
 </section>;
}
