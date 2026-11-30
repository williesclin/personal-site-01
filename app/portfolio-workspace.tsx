'use client';

import {useEffect, useRef, useState, type FormEvent} from 'react';
import {portfolioDate, portfolioFields, portfolioKey, portfolioMarkets, portfolioLimit, portfolioRequiredFields, parsePositionCsv, parsePositionPaste, positionInstrument, positionResearchLinks, positionStudyHref, reviewPortfolio, validatePosition} from './portfolio.mjs';
import type {officialPortfolioNews,portfolioEvidence} from './portfolio-evidence.mjs';
import type {PortfolioAIAvailability} from './portfolio-openai-connection';
import {PortfolioPhotoImport} from './portfolio-photo-import';
import {actionCopy, actionHref, actionReviewRows, boardPriority, capturedPriceRow, listingAction, listingKey, savedDailyListings} from './portfolio-action-view.mjs';
import {BILLING_ENABLED} from './membership.mjs';
import './portfolio-workspace.css';

type Position = ReturnType<typeof validatePosition> & {revision?: string};
type Field = typeof portfolioFields[number];
type Draft = Record<Field, string>;
export type PositionData = {positions: Position[]; today: string; evidence: ReturnType<typeof portfolioEvidence>; officialNews?: ReturnType<typeof officialPortfolioNews>; ai: PortfolioAIAvailability};
const states: Record<string, [string, string]> = {
 'sell-threshold': ['Reduce threshold reached', '已達減碼門檻'],
 'buy-threshold': ['Add threshold reached', '已達加碼門檻'],
 'within-range': ['Within your range', '維持觀察'],
 'missing-price': ['Reference price needed', '待補參考價'],
 'stale-price': ['Update reference price', '待更新參考價'],
 'no-rule': ['No threshold set', '尚未設定門檻']
};
const fields: Record<string, [string, string]> = {
 account: ['Broker alias', '券商別名'], market: ['Market', '市場'], symbol: ['Ticker', '股票代號'],
 quantity: ['Shares', '股數'], unit_cost: ['Average cost per share', '每股平均成本'],
 reference_price: ['Reference price', '參考價'], price_date: ['Price date', '價格日期'],
 buy_at_or_below: ['Add at or below', '低於或等於此價時檢視加碼'], sell_at_or_above: ['Reduce at or above', '高於或等於此價時檢視減碼']
};
const words = (locale: string) => (en: string, zh: string) => locale === 'zh-hant' ? zh : en;
const pair = (locale: string, labels: [string, string]) => words(locale)(...labels);
const numberFormat = (locale: string, currency: string) => new Intl.NumberFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-US', {style: 'currency', currency, currencyDisplay: 'code', maximumFractionDigits: 6});
const formatMoney = (locale: string, currency: string, amount: number) => numberFormat(locale, currency).format(amount);

export function LockedPortfolioResearch({locale, daily = false}: {locale: string; daily?: boolean}) {
 const t = words(locale);
 return <section className="portfolio-research-locked" aria-labelledby="portfolio-research-locked-title">
  <h3 id="portfolio-research-locked-title">{daily ? t('Daily action and ChatGPT research', '每日行動與 ChatGPT 研究') : t('ChatGPT holding research', 'ChatGPT 持倉研究')}</h3>
  <p>{t('Available with an active Research or Pro membership.', '開放給有效的 Research／Pro 會員。')}
   {!BILLING_ENABLED && ' ' + t('New paid subscriptions are not open yet.', '目前尚未開放新訂閱。')}
  </p>
  <a className="text-link" href={`/${locale}/#account`}>{t('View membership access', '查看會員權益')} →</a>
 </section>;
}

function samplePortfolio(): PositionData {
 const today = portfolioDate();
 const positions = [
  validatePosition({account: 'Demo', market: 'US', symbol: 'NVDA', quantity: '4', unit_cost: '110', reference_price: '104', price_date: today, buy_at_or_below: '105'}, today),
  validatePosition({account: 'Demo', market: 'TW', symbol: '0050', quantity: '200'}, today)
 ];
 return {positions, today, evidence: [], ai: {status: 'demo', model: null}};
}

export function usePortfolio(enabled: boolean, demo = false, retainOnRefresh = false) {
 const [data, setData] = useState<PositionData | null>(demo ? samplePortfolio : null);
 const [error, setError] = useState(false);
 const [attempt, setAttempt] = useState(0);
 const [loading, setLoading] = useState(enabled);
 useEffect(() => {
  if (!enabled) return;
  const controller = new AbortController();
  fetch('/api/portfolio', {cache: 'no-store', signal: controller.signal})
   .then(async response => { if (!response.ok) throw Error(); return response.json(); })
   .then(next => { if (!controller.signal.aborted) { setData(next); setError(false); } })
   .catch(() => { if (!controller.signal.aborted) setError(true); })
   .finally(() => { if (!controller.signal.aborted) setLoading(false); });
  return () => controller.abort();
 }, [enabled, attempt]);
 return {data, setData, error, loading, reload: () => { if (!demo) { setError(false); setLoading(true); if (!retainOnRefresh) setData(null); setAttempt(attempt => attempt + 1); } }};
}

export function PortfolioFeedback({locale, error, reload}: {locale: string; error: boolean; reload: () => void}) {
 const t = words(locale);
 return error ? <div className="portfolio-empty" role="alert">{t('Could not load your account holdings.', '無法載入帳號持倉。')} <button className="btn" onClick={reload}>{t('Try again', '重試')}</button></div> : <p className="portfolio-empty" role="status">{t('Loading your holdings…', '正在載入你的持倉…')}</p>;
}

type OverviewJournal = {daily_evidence?: {day:string;listings:{market:string;symbol:string;close:{value:number;session_date:string;source:string}|null;filings:{date:string;title:string}[]}[]};day:string|null; watch?:string[]; focus?:{session_date:string|null;published_at:string|null;research?:{symbol:string;action:string;reason:string}[]|null}};

export function PortfolioDashboard({locale, go, demo = false}: {locale: string; go: (view: 'portfolio'|'daily-action'|'watchlist') => void; demo?: boolean}) {
 const t=words(locale), {data,error,reload}=usePortfolio(!demo,demo);
 const [journal,setJournal]=useState<OverviewJournal|null>(null);
 const research=Boolean(data&&['available','not-configured'].includes(data.ai.status));
 useEffect(()=>{
  if(!research) return;
  const controller=new AbortController();
  fetch('/api/portfolio-journal',{cache:'no-store',signal:controller.signal}).then(response=>response.ok?response.json():null)
   .then(next=>{if(!controller.signal.aborted)setJournal(next);}).catch(()=>{});
  return ()=>controller.abort();
 },[research,data?.today]);
 const current=journal?.day===data?.today?journal?.focus:null;
 const captured=savedDailyListings(journal?.daily_evidence,data?.today);
 const reports=new Map((current?.research??[]).map(report=>[report.symbol,report]));
 const rows=data?actionReviewRows(data.positions,reports,data.today):[];
 const evidence=new Map((data?.evidence??[]).map(item=>[listingKey(item),item]));
 const seen=new Set<string>();
 const items=rows.map(row=>{
  const key=listingKey(row.position), report=row.position.market==='US'?reports.get(row.position.symbol):undefined;
  const snapshot=captured.get(key);
  const facts=evidence.get(key), filing=snapshot?.filings[0]??facts?.newerEarnings??(facts?.count7?facts.filings[0]:undefined);
  const marketRow=capturedPriceRow({...row.position,reference_price:row.price,price_date:row.date,state:row.state},snapshot);
  return {row,key,report,filing,marketRow,action:listingAction(marketRow,{research:report,filing})};
 }).sort((a,b)=>boardPriority(a.action)-boardPriority(b.action)).filter(item=>{
  if(seen.has(item.key)) return false;
  seen.add(item.key);return true;
 });
 const priority=items.filter(item=>['exit','reduce','add','evidence'].includes(item.action));
 return <section className="panel panel-body portfolio-dashboard" aria-labelledby="daily-portfolio">
  <div className="portfolio-heading"><div><h2 id="daily-portfolio">{t('Today’s priorities','今天先看')}</h2>
   {data&&<p>{data.today}{demo?t(' · Sample holdings',' · 示範持倉'):current?.published_at?t(` · U.S. research based on the ${current.session_date} close`,` · 美股研究依據 ${current.session_date} 收盤`):t(' · Taipei time',' · 台北時間')}</p>}</div>
   <button className="btn primary" onClick={()=>go(research?'daily-action':'portfolio')}>{research?t('Open daily actions','開啟每日行動'):t('View holdings','查看持倉')} →</button>
  </div>
  {error||!data?<PortfolioFeedback locale={locale} error={error} reload={reload}/>:rows.length? <>
   <div className="portfolio-overview-links">
    <button type="button" onClick={()=>go(research?'daily-action':'portfolio')}><strong>{priority.length}</strong><span>{t('Priority reviews','優先檢視')}</span></button>
    <button type="button" onClick={()=>go('portfolio')}><strong>{items.length}</strong><span>{t('Held listings','持倉標的')}</span></button>
    {research&&<button type="button" onClick={()=>go('watchlist')}><strong>{journal?.watch?.length??'—'}</strong><span>{t('Watchlist','觀察清單')}</span></button>}
   </div>
   {priority.length?<ul className="portfolio-overview-queue">{priority.slice(0,4).map(({row,key,report,filing,marketRow,action})=><li key={key}>
    <strong>{row.position.symbol}</strong><span className={`portfolio-action-pill ${action}`}>{t(...actionCopy[action])}</span>
    <small className="portfolio-action-highlight">{report?.reason??(filing?`${filing.date} · SEC ${'form' in filing ? filing.form : t('filing','申報')}`:marketRow.reference_price==null?t('Awaiting reference price','待補參考價'):`${formatMoney(locale,row.position.currency,marketRow.reference_price)} · ${marketRow.price_date}`)}</small>
    {research&&<a className="text-link" href={actionHref(locale,row.position)} aria-label={t(`Review ${row.position.symbol}`,`檢視 ${row.position.symbol}`)}>↗</a>}
   </li>)}</ul>:<p className="portfolio-empty">{t('No current holding is flagged for priority review. Open your holdings to see the evidence available for each listing.','目前未標記需優先檢視的持倉。可開啟清單查看每檔資料狀態。')}</p>}
  </>:<p className="portfolio-empty">{t('Add your first holdings when you are ready.','有持倉時可到「我的持倉」新增或匯入。')}</p>}
 </section>;
}

function newDraft(seed: URLSearchParams): Draft {
 const draft = Object.fromEntries(portfolioFields.map(field => [field, ''])) as Draft;
 const market = seed.get('market');
 const symbol = seed.get('symbol');
 draft.market = market === 'TW' ? 'TW' : 'US';
 draft.symbol = symbol && /^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol) ? symbol : '';
 return draft;
}

export function PortfolioWorkspace({locale, member, demo = false}: {locale: string; member: boolean; demo?: boolean}) {
 const t = words(locale);
 const {data, setData, error, reload} = usePortfolio(member, demo);
 const [seed] = useState(() => new URLSearchParams(typeof window === 'undefined' ? '' : location.search));
 const [draft, setDraft] = useState(() => newDraft(seed));
 const [editing, setEditing] = useState<Position | null>(null);
 const [preview, setPreview] = useState<Position[]>([]);
 const [deleting, setDeleting] = useState<Position | null>(null);
 const [notice, setNotice] = useState('');
 const [problem, setProblem] = useState('');
 const [busy, setBusy] = useState(false);
 const [reading, setReading] = useState(false);
 const [broker, setBroker] = useState('');
 const [symbolFilter, setSymbolFilter] = useState('');
 const [pasteAccount, setPasteAccount] = useState<string | null>(demo ? 'Demo' : null);
 const [pasteMarket, setPasteMarket] = useState('');
 const [pasted, setPasted] = useState('');
 const editor = useRef<HTMLFormElement>(null);
 const manual = useRef<HTMLDetailsElement>(null);
 const importDisclosure = useRef<HTMLDetailsElement>(null);
 const fileVersion = useRef(0);
 const positions = data?.positions ?? [];
 const previous = new Map(positions.map(position => [portfolioKey(position), position]));
 const datedRows = reviewPortfolio(positions.filter(position => (!broker || position.account === broker) && position.symbol.includes(symbolFilter.trim().toUpperCase())), data?.today);
 const covered = new Set(datedRows.map(row => row.position).filter(positionInstrument).map(position => position.symbol));
 const aggregates = Object.entries(portfolioMarkets).map(([market, currency]) => ({currency, rows: datedRows.filter(row => row.position.market === market)})).filter(group => group.rows.length);
 const validBrokers = [...new Set(positions.map(position => position.account))];
 const onlyMarket = new Set(positions.map(position => position.market)).size === 1 ? positions[0].market : 'US';
 const importAccount = pasteAccount ?? (validBrokers.length === 1 ? validBrokers[0] : validBrokers.length ? '' : t('My broker', '我的券商'));
 const importMarket = pasteMarket || onlyMarket;

 function resetEditor() {
  setDraft(newDraft(new URLSearchParams())); setEditing(null);
 }

 function message(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (code.startsWith('row:')) { const [, line, reason] = code.split(':'); return t(`Data row ${line}: `, `第 ${line} 筆資料：`) + message(Error(reason)); }
  if (code === 'headers') return t('Enter 1–200 holdings. A CSV needs broker alias, market, ticker and shares.', '請輸入 1 至 200 筆持倉。CSV 必填券商別名、市場、代號和股數。');
  if (code === 'csv') return t('CSV format or column count is invalid.', 'CSV 格式或欄位數不正確。');
  if (code === 'duplicate') return t('This broker, market and ticker already appear in the file. Combine the shares and weighted average cost first.', '檔案中有重複的券商、市場與代號，請先合併股數與加權平均成本。');
  if (code === 'paste') return t('Enter a ticker and shares on one line. An average cost is optional.', '每行填一個代號與股數。平均成本可選填。');
  if (code === 'threshold_order') return t('The add threshold must be below the reduce threshold.', '加碼門檻必須低於減碼門檻。');
  if (code === 'price_date') return t('Enter a reference price and its date together. Use a valid date through today.', '參考價與價格日期須一併填寫，日期不得晚於今天。');
  return fields[code] ? pair(locale, fields[code]) + t(' is invalid.', '格式不正確。') : t('Could not confirm the change. The latest account data is being reloaded.', '無法確認變更結果，正在重新讀取帳號資料。');
 }

 async function mutate(operation: 'save' | 'remove', changes: Position[], expected: Map<string, Position>) {
  if (busy || !data) return false;
  if (demo) {
   const updated = new Map(previous);
   for (const position of changes) {
    if (operation === 'remove') updated.delete(portfolioKey(position));
    else updated.set(portfolioKey(position), position);
   }
   if (updated.size > portfolioLimit) { setProblem(message(Error('headers'))); return false; }
   setData({...data, positions: [...updated.values()]});
   resetEditor(); setPreview([]); setDeleting(null); setProblem(''); setPasted('');
   setNotice(t('The demo is updated for this visit.', '示範頁已更新，本次開啟期間可查看。'));
   return true;
  }
  setBusy(true); setProblem(''); setNotice('');
  try {
   const response = await fetch('/api/portfolio', {method: 'POST', cache: 'no-store', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({operation, changes: changes.map(position => ({...position, expected_revision: expected.get(portfolioKey(position))?.revision ?? null}))})});
   const result = await response.json();
   if (result.status === 'conflict' && response.status === 409) {
    setData(result); resetEditor(); setPreview([]); setDeleting(null);
    setProblem(t('These holdings changed elsewhere. Review the latest data before making the change again.', '持倉已在其他頁面更新。請核對最新資料後再修改。'));
    return false;
   }
   if (result.status === 'limit' && response.status === 409) { setProblem(t('Your account can hold up to 200 positions.', '每個帳號最多可儲存 200 筆持倉。')); return false; }
   if (!response.ok || result.status !== 'saved') throw Error();
   setData(result); resetEditor(); setPreview([]); setDeleting(null); setPasted('');
   if (broker && !result.positions.some((position: Position) => position.account === broker)) setBroker('');
   setNotice(operation === 'remove' ? t('Holding removed.', '已移除持倉。') : t(`Saved ${changes.length} position(s) to your account.`, `已儲存 ${changes.length} 筆持倉。`));
   return true;
  } catch (error) { setProblem(message(error)); resetEditor(); setPreview([]); setDeleting(null); reload(); return false; }
  finally { setBusy(false); }
 }

 function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault(); setProblem(''); setNotice('');
  try {
   const position = validatePosition(draft, data?.today);
   if (!editing && previous.has(portfolioKey(position))) { setProblem(t('This holding already exists. Select Edit on its row.', '這筆持倉已存在，請使用該列的編輯按鈕。')); return; }
   void mutate('save', [position], previous);
  } catch (error) { setProblem(message(error)); }
 }

 async function readCsv(file?: File) {
  if (!file || busy) return;
  const version = ++fileVersion.current;
  setReading(true);
  setPreview([]); setProblem(''); setNotice('');
  try {
   if (file.size > 256 * 1024) throw Error('headers');
   const text = await file.text();
   if (version === fileVersion.current) setPreview(parsePositionCsv(text, positions, data?.today));
  } catch (error) { if (version === fileVersion.current) setProblem(message(error)); }
  finally { if (version === fileVersion.current) setReading(false); }
 }

 function previewPaste() {
  setProblem(''); setNotice(''); setPreview([]);
  try { setPreview(parsePositionPaste(pasted, importAccount, importMarket, positions, data?.today)); }
  catch (error) { setProblem(message(error)); }
 }

 async function importPhoto(lines: string) {
  setProblem(''); setNotice('');
  try {
   return await mutate('save', parsePositionPaste(lines, importAccount, importMarket, positions, data?.today), previous);
  } catch (error) { setProblem(message(error)); return false; }
 }

 function edit(position: Position) {
  setEditing(position); setDraft(Object.fromEntries(portfolioFields.map(key => [key, String(position[key] ?? '')])) as Draft);
  setProblem(''); setNotice('');
  if (manual.current) manual.current.open = true;
  editor.current?.scrollIntoView({block: 'center'});
  editor.current?.querySelector<HTMLInputElement>('[name="quantity"]')?.focus({preventScroll: true});
 }

 function template() {
  const csv = '\uFEFF' + portfolioFields.join(',') + '\r\nBroker US,US,IVV,5,550,,,,\r\nBroker TW,TW,0050,200,40,,,,\r\n';
  const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
  const link = document.createElement('a'); link.href = url; link.download = 'quantpath-holdings-template.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
 }

 return <div className="portfolio-workspace">
  <div className="page-heading"><div><h1>{t('My holdings', '我的持倉')}</h1>{data&&<p>{t(`${positions.length} positions across ${validBrokers.length} brokers`,`${positions.length} 筆持倉 · ${validBrokers.length} 家券商`)}</p>}</div>
   {data&&<div className="actions"><a className="btn" href={`/${locale}/#daily-action`}>{t('Daily action','每日行動')} →</a>
    <button className="btn" type="button" onClick={()=>{if(importDisclosure.current){importDisclosure.current.open=true;importDisclosure.current.scrollIntoView({block:'start'});importDisclosure.current.querySelector('summary')?.focus({preventScroll:true});}}}>{t('Import holdings','匯入持倉')}</button>
   </div>}</div>
  {!member && !demo ? <p className="panel panel-body">{t('Sign in with a verified account to store and review your holdings.', '請登入已驗證的會員帳號以儲存並檢查持倉。')} <a href={`/${locale}/?workspace=portfolio#login`}>{t('Sign in', '登入')}</a></p> : <>
   {demo && <div className="portfolio-message portfolio-demo-cta"><p>{t('Demo holdings are temporary. Sign in to use your saved portfolio.', '目前是示範持倉。登入後即可使用帳號已儲存的持倉。')}</p><a className="btn" href={`/${locale}/?workspace=portfolio#login`}>{t('Sign in to my holdings', '登入我的持倉')}</a></div>}
   {problem && <p className="portfolio-message error" role="alert">{problem}</p>}{notice && <p className="portfolio-message" role="status">{notice}</p>}
   {error || !data ? <PortfolioFeedback locale={locale} error={error} reload={reload}/> : <>
    <section className="panel panel-body" aria-labelledby="positions-heading">
     <div className="portfolio-heading"><div><h2 id="positions-heading">{t('Holdings and review status', '持倉與檢查狀態')}</h2><p>{t('Holdings stay in your account until you update them.', '已儲存的持倉可持續使用，有變動再更新。')}</p></div><div className="actions"><a className="btn" href={positionStudyHref(locale, datedRows.map(row => row.position))}>{covered.size ? t(`Compare covered holdings (${Math.min(covered.size, 6)})`, `比較有研究資料的持倉（${Math.min(covered.size, 6)} 檔）`) : t('Open comparison tools', '開啟比較工具')}</a><button className="btn" type="button" onClick={() => { if (manual.current) manual.current.open = true; editor.current?.scrollIntoView({block: 'center'}); editor.current?.querySelector('input')?.focus({preventScroll: true}); }}>{t('Add manually', '手動新增')} ↓</button></div></div>
     {positions.length > 0 && <div className="portfolio-filters"><label className="portfolio-filter">{t('Find ticker', '搜尋代號')} <input type="search" value={symbolFilter} onChange={event => setSymbolFilter(event.target.value)}/></label>{validBrokers.length > 1 && <label className="portfolio-filter">{t('Broker', '券商')} <select value={broker} onChange={event => setBroker(event.target.value)}><option value="">{t('All brokers', '所有券商')}</option>{validBrokers.map(account => <option key={account}>{account}</option>)}</select></label>}</div>}
     {aggregates.length > 0 && <details className="portfolio-csv"><summary>{t('Recorded costs by currency','查看各幣別已記錄成本')}</summary><dl className="portfolio-metrics">{aggregates.map(({currency, rows}) => {
      const withCost = rows.filter(row => row.cost !== null);
      return <div key={currency}><dt>{t('Recorded cost', '已記錄成本')} · {currency}</dt><dd>{withCost.length ? formatMoney(locale, currency, withCost.reduce((sum, row) => sum + Number(row.cost), 0)) : '—'}</dd><small>{withCost.length}/{rows.length} {t('with cost', '筆有成本')}</small></div>;
     })}</dl></details>}
     {datedRows.length === 0 ? <p className="portfolio-empty">{positions.length ? t('No holdings match the filters.', '沒有符合篩選的持倉。') : t('Your first position will appear here after you save it.', '儲存第一筆持倉後，就會顯示在這裡。')}</p> : <div className="portfolio-table" tabIndex={0} role="region" aria-label={t('Holdings table', '持倉明細表')}><table><thead><tr>{[t('Holding', '持倉'), t('Shares / cost per share', '股數／每股成本'), t('Reference price / date', '參考價／日期'), t('Estimated value / change', '參考市值／估算損益'), t('Review status', '檢查狀態'), t('Research and editing', '研究與編輯')].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{datedRows.map(row => {
      const p = row.position, links = positionResearchLinks(locale, p), cash = (amount: number) => formatMoney(locale, p.currency, amount);
      return <tr key={portfolioKey(p)}><th scope="row"><strong>{p.symbol}</strong><small>{p.market} · {p.account}</small></th><td>{Number(p.quantity).toLocaleString(locale, {maximumFractionDigits: 6})}<small>{p.unit_cost == null ? t('Cost unknown', '成本待補') : cash(Number(p.unit_cost))}</small></td><td>{row.price === null ? '—' : cash(row.price)}<small>{row.date ?? '—'}{row.price !== null && ` · ${row.priceSource ?? t('Manual', '手動輸入')}`}</small></td><td>{row.value === null || row.stale ? '—' : cash(row.value)}<small>{row.change === null || row.stale ? '—' : cash(row.change)}</small></td><td><span className={`portfolio-status ${row.state}`}>{pair(locale, states[row.state])}</span>{data.ai.status!=='restricted'&&!demo&&<small><a className="text-link" href={actionHref(locale,p)}>{t('View action','查看行動')} ↗</a></small>}</td><td><div className="portfolio-links">{links ? <><a href={links.profile}>{t('Profile', '標的')}</a><a href={links.study}>{t('Compare', '比較')}</a>{links.news && <a href={links.news}>{t('Filings', '申報')}</a>}</> : <span>{t('Research gap', '研究資料待補')}</span>}<button className="text-link" type="button" disabled={busy || reading || preview.length > 0} onClick={() => edit(p)}>{t('Edit', '編輯')}</button><button className="text-link" type="button" disabled={busy || reading || preview.length > 0} onClick={() => setDeleting(p)}>{t('Remove', '移除')}</button></div></td></tr>;
     })}</tbody></table></div>}
     {deleting && <div className="portfolio-message"><strong>{t('Remove holding', '移除持倉')} {deleting.symbol} · {deleting.account}?</strong> <button className="btn" disabled={busy} onClick={() => void mutate('remove', [deleting], previous)}>{t('Confirm removal', '確認移除')}</button> <button className="btn" disabled={busy} onClick={() => setDeleting(null)}>{t('Cancel', '取消')}</button></div>}
    </section>
    <details ref={importDisclosure} className="panel panel-body portfolio-import portfolio-manual">
     <summary>{t('Import holdings (screenshot, text or CSV)', '匯入持倉（截圖、文字或 CSV）')}</summary>
     <fieldset className="portfolio-form" disabled={busy || reading || !!editing || !!deleting || preview.length > 0}>
      <label>{t('Broker alias', '匯入券商別名')}<input maxLength={40} list="portfolio-brokers" value={importAccount} onChange={event => setPasteAccount(event.target.value)}/><datalist id="portfolio-brokers">{validBrokers.map(account => <option key={account} value={account}/>)}</datalist></label>
      <label>{t('Market for import', '匯入市場')}<select value={importMarket} onChange={event => setPasteMarket(event.target.value)}><option value="US">{t('U.S. · USD', '美股 · USD')}</option><option value="TW">{t('Taiwan · TWD', '台股 · TWD')}</option></select></label>
     </fieldset>
     <PortfolioPhotoImport locale={locale} market={importMarket} existingSymbols={positions.filter(position => position.market === importMarket && position.account === importAccount).map(position => position.symbol)} disabled={busy || reading || !!editing || !!deleting || preview.length > 0} onImport={importPhoto}/>
     <details className="portfolio-csv" open={preview.length > 0 || undefined}><summary>{t('Import using text or CSV', '使用文字或 CSV 匯入')}</summary>
      <fieldset className="portfolio-paste" disabled={busy || reading || !!editing || !!deleting || preview.length > 0}>
       <label>{t('Paste ticker and shares', '貼上代號及股數')}<textarea rows={4} maxLength={15000} placeholder={'IVV 5\nVTI 2'} value={pasted} onChange={event => setPasted(event.target.value)}/></label>
       <button className="btn" type="button" disabled={!pasted.trim()} onClick={previewPaste}>{t('Preview pasted holdings', '預覽貼上的持倉')}</button>
      </fieldset>
      <details className="portfolio-csv"><summary>{t('Import a CSV file', '選擇 CSV 檔案')}</summary><div className="actions"><button className="btn" onClick={template}>{t('Download template', '下載 CSV 範本')}</button><label className="portfolio-file">{t('Choose CSV file', '選擇 CSV 檔案')}<input type="file" accept=".csv,text/csv" disabled={busy || !!editing || !!deleting || preview.length > 0} onChange={event => { void readCsv(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label></div></details>
      {preview.length > 0 && <div className="portfolio-preview"><h3>{t('Review import', '匯入預覽')} · {preview.length}</h3><p>{t('Matching rows update holdings. In a CSV, omitted optional columns retain existing values and blank cells clear them.', '相同券商、市場與代號會更新持倉。CSV 未列出的選填欄位會保留原值，已列出但留白的欄位會清除。')}</p>
       <ul>{preview.map(position => <li key={portfolioKey(position)}><strong>{position.symbol}</strong> · {position.market} · {position.account} · {position.quantity} {t('shares', '股')} · {position.unit_cost == null ? t('Cost unknown', '成本待補') : formatMoney(locale, position.currency, Number(position.unit_cost))} · {previous.has(portfolioKey(position)) ? t('Update', '更新') : t('New', '新增')}</li>)}</ul><div className="actions"><button className="btn primary" disabled={busy} onClick={() => void mutate('save', preview, previous)}>{t('Confirm import', '確認匯入')}</button><button className="btn" disabled={busy} onClick={() => { setPreview([]); fileVersion.current++; }}>{t('Cancel', '取消')}</button></div></div>}
     </details>
    </details>
    <details ref={manual} className="panel panel-body portfolio-manual" id="portfolio-editor" open={Boolean(editing || seed.get('symbol')) || undefined}>
     <summary>{editing ? t('Edit holding', '編輯持倉') : t('Add a holding manually', '手動新增持倉')}</summary><p>{t('Prices and per-share cost are entered in the chosen market currency.', '請依市場幣別填寫價格與每股成本。')}</p>
      <form ref={editor} onSubmit={submit}><fieldset disabled={busy || reading || preview.length > 0 || !!deleting}><div className="portfolio-form">
       {portfolioFields.map((field, index) => <label key={field}>{pair(locale, fields[field])}{!portfolioRequiredFields.includes(field) && <small>{t(' Optional', ' 選填')}</small>}{field === 'market' ? <select disabled={!!editing} value={draft.market} onChange={event => setDraft({...draft, market: event.target.value})}><option value="US">{t('U.S. · USD', '美股 · USD')}</option><option value="TW">{t('Taiwan · TWD', '台股 · TWD')}</option></select> : <input name={field} type={field === 'price_date' ? 'date' : 'text'} inputMode={field === 'price_date' || index < 3 ? undefined : 'decimal'} maxLength={field === 'account' ? 40 : field === 'symbol' ? 12 : undefined} max={field === 'price_date' ? data.today : undefined} required={portfolioRequiredFields.includes(field)} disabled={!!editing && index < 3} value={draft[field]} onChange={event => setDraft({...draft, [field]: event.target.value})}/>}</label>)}
      </div><div className="actions"><button className="btn primary" type="submit">{busy ? t('Saving…', '儲存中…') : t('Save holding', '儲存持倉')}</button>{editing && <button className="btn" type="button" onClick={resetEditor}>{t('Cancel edit', '取消編輯')}</button>}</div></fieldset></form>
    </details>
   </>}
  </>}
 </div>;
}
