'use client';

import {useEffect, useRef, useState, type FormEvent} from 'react';
import {portfolioFields, portfolioKey, portfolioMarkets, parsePositionCsv, positionInstrument, positionResearchLinks, positionStudyHref, reviewPortfolio, validatePosition} from './portfolio.mjs';
import './portfolio-workspace.css';

type Position = ReturnType<typeof validatePosition> & {revision?: string};
type Field = typeof portfolioFields[number];
type Draft = Record<Field, string>;
type PositionData = {positions: Position[]; today: string};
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

function usePortfolio(enabled: boolean) {
 const [data, setData] = useState<PositionData | null>(null);
 const [error, setError] = useState(false);
 const [attempt, setAttempt] = useState(0);
 useEffect(() => {
  if (!enabled) return;
  const controller = new AbortController();
  fetch('/api/portfolio', {cache: 'no-store', signal: controller.signal})
   .then(async response => { if (!response.ok) throw Error(); return response.json(); })
   .then(next => { if (!controller.signal.aborted) { setData(next); setError(false); } })
   .catch(() => { if (!controller.signal.aborted) setError(true); });
  return () => controller.abort();
 }, [enabled, attempt]);
 return {data, setData, error, reload: () => { setError(false); setData(null); setAttempt(attempt => attempt + 1); }};
}

function PortfolioFeedback({locale, error, reload}: {locale: string; error: boolean; reload: () => void}) {
 const t = words(locale);
 return error ? <div className="portfolio-empty" role="alert">{t('Could not load your account holdings.', '無法載入帳號持倉。')} <button className="btn" onClick={reload}>{t('Try again', '重試')}</button></div> : <p className="portfolio-empty" role="status">{t('Loading your holdings…', '正在載入你的持倉…')}</p>;
}

export function PortfolioDashboard({locale, go}: {locale: string; go: (view: 'portfolio') => void}) {
 const t = words(locale), {data, error, reload} = usePortfolio(true);
 const rows = reviewPortfolio(data?.positions ?? [], data?.today);
 const triggered = rows.filter(row => row.state === 'buy-threshold' || row.state === 'sell-threshold').length;
 const needsPrice = rows.filter(row => row.state === 'missing-price' || row.state === 'stale-price').length;
 return <section className="panel panel-body portfolio-dashboard" aria-labelledby="daily-portfolio">
  <div className="portfolio-heading"><div><h2 id="daily-portfolio">{t('Today’s portfolio review', '今日持倉檢查')}</h2>{data && <p>{data.today} · {t('Taipei time · Your price thresholds', '台北時間 · 依你設定的價格門檻')}</p>}</div>
   <div className="actions"><button className="btn primary" onClick={() => go('portfolio')}>{rows.length ? t('Manage holdings', '管理持倉') : t('Import or add holdings', '匯入或新增持倉')} →</button>{data && rows.length > 0 && <button className="btn" onClick={reload}>{t('Refresh', '重新檢查')}</button>}</div>
  </div>
  {error || !data ? <PortfolioFeedback locale={locale} error={error} reload={reload}/> : rows.length === 0 ? <p className="portfolio-empty">{t('Import your broker snapshot or add a position to start tracking prices and your review thresholds.', '匯入券商持倉或手動新增，開始追蹤參考價與你設定的加減碼門檻。')}</p> : <>
   <dl className="portfolio-metrics"><div><dt>{t('Positions', '持倉筆數')}</dt><dd>{rows.length}</dd></div><div><dt>{t('Thresholds reached', '已觸及門檻')}</dt><dd>{triggered}</dd></div><div><dt>{t('Prices to update', '待補／更新價格')}</dt><dd>{needsPrice}</dd></div></dl>
   <ul className="portfolio-review">{rows.slice(0, 8).map(row => {
    const position = row.position;
    const links = positionResearchLinks(locale, position);
    const threshold = row.state === 'buy-threshold' ? position.buy_at_or_below : row.state === 'sell-threshold' ? position.sell_at_or_above : null;
    return <li key={portfolioKey(position)}><div><strong>{position.symbol}</strong><small>{position.market} · {position.account}</small></div><div><span className={`portfolio-status ${row.state}`}>{pair(locale, states[row.state])}</span>{threshold != null && <small>{t('Your threshold', '你的門檻')} {formatMoney(locale, position.currency, Number(threshold))}</small>}</div><div><span>{row.price === null ? '—' : formatMoney(locale, position.currency, row.price)}</span><small>{row.date ?? t('No price date', '尚無價格日期')}{row.price !== null && ` · ${row.priceSource ?? t('Manual', '手動輸入')}`}</small></div>{links ? <a className="text-link" href={links.profile}>{t('Research', '查看研究')} ↗</a> : <span className="portfolio-muted">{t('Research gap', '研究資料待補')}</span>}</li>;
   })}</ul>
   {rows.length > 8 && <button className="text-link" onClick={() => go('portfolio')}>{t('View all holdings', '查看全部持倉')} ({rows.length}) →</button>}
   <p className="portfolio-muted">{t('Eligible closing quotes and your dated entries can be used. Prices older than four calendar days pause threshold checks.', '採用符合資格的收盤價或你輸入的參考價。超過四個日曆日的價格會暫停門檻判斷。')}</p>
  </>}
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

export function PortfolioWorkspace({locale, member}: {locale: string; member: boolean}) {
 const t = words(locale);
 const {data, setData, error, reload} = usePortfolio(member);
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
 const editor = useRef<HTMLFormElement>(null);
 const fileVersion = useRef(0);
 const positions = data?.positions ?? [];
 const previous = new Map(positions.map(position => [portfolioKey(position), position]));
 const datedRows = reviewPortfolio(positions.filter(position => !broker || position.account === broker), data?.today);
 const covered = new Set(datedRows.map(row => row.position).filter(positionInstrument).map(position => position.symbol));
 const aggregates = Object.entries(portfolioMarkets).map(([market, currency]) => ({currency, rows: datedRows.filter(row => row.position.market === market)})).filter(group => group.rows.length);
 const validBrokers = [...new Set(positions.map(position => position.account))];

 function resetEditor() {
  setDraft(newDraft(new URLSearchParams())); setEditing(null);
 }

 function message(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  if (code.startsWith('row:')) { const [, line, reason] = code.split(':'); return t(`Data row ${line}: `, `第 ${line} 筆資料：`) + message(Error(reason)); }
  if (code === 'headers') return t('Use the CSV template with up to 200 positions and include all five required columns.', '請使用 CSV 範本，包含五個必填欄位，最多 200 筆。');
  if (code === 'csv') return t('CSV format or column count is invalid.', 'CSV 格式或欄位數不正確。');
  if (code === 'duplicate') return t('This broker, market and ticker already appear in the file. Combine the shares and weighted average cost first.', '檔案中有重複的券商、市場與代號，請先合併股數與加權平均成本。');
  if (code === 'threshold_order') return t('The add threshold must be below the reduce threshold.', '加碼門檻必須低於減碼門檻。');
  if (code === 'price_date') return t('Enter a reference price and its date together. Use a valid date through today.', '參考價與價格日期須一併填寫，日期不得晚於今天。');
  return fields[code] ? pair(locale, fields[code]) + t(' is invalid.', '格式不正確。') : t('Could not confirm the change. The latest account data is being reloaded.', '無法確認變更結果，正在重新讀取帳號資料。');
 }

 async function mutate(operation: 'save' | 'remove', changes: Position[], expected: Map<string, Position>) {
  if (busy || !data) return;
  setBusy(true); setProblem(''); setNotice('');
  try {
   const response = await fetch('/api/portfolio', {method: 'POST', cache: 'no-store', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({operation, changes: changes.map(position => ({...position, expected_revision: expected.get(portfolioKey(position))?.revision ?? null}))})});
   const result = await response.json();
   if (result.status === 'conflict' && response.status === 409) {
    setData(result); resetEditor(); setPreview([]); setDeleting(null);
    setProblem(t('These holdings changed elsewhere. Review the latest data before making the change again.', '持倉已在其他頁面更新。請核對最新資料後再修改。'));
    return;
   }
   if (result.status === 'limit' && response.status === 409) { setProblem(t('Your account can hold up to 200 positions.', '每個帳號最多可儲存 200 筆持倉。')); return; }
   if (!response.ok || result.status !== 'saved') throw Error();
   setData(result); resetEditor(); setPreview([]); setDeleting(null);
   if (broker && !result.positions.some((position: Position) => position.account === broker)) setBroker('');
   setNotice(operation === 'remove' ? t('Holding removed.', '已移除持倉。') : t(`Saved ${changes.length} position(s) to your account.`, `已儲存 ${changes.length} 筆持倉。`));
  } catch (error) { setProblem(message(error)); resetEditor(); setPreview([]); setDeleting(null); reload(); }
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

 function edit(position: Position) {
  setEditing(position); setDraft(Object.fromEntries(portfolioFields.map(key => [key, String(position[key] ?? '')])) as Draft);
  setProblem(''); setNotice('');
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
  <div className="page-heading"><div><h1>{t('My holdings', '我的持倉')}</h1><p>{t('Manage your U.S. and Taiwan stock and ETF holdings by broker.', '依券商管理你的台股、美股與 ETF 持倉。')}</p></div><a className="btn" href={`/${locale}/#dashboard`}>{t('Back to dashboard', '回到投資總覽')}</a></div>
  {!member ? <p className="panel panel-body">{t('Sign in with a verified account to store and review your holdings.', '請登入已驗證的會員帳號以儲存並檢查持倉。')} <a href={`/${locale}/?workspace=portfolio#login`}>{t('Sign in', '登入')}</a></p> : <>
   {problem && <p className="portfolio-message error" role="alert">{problem}</p>}{notice && <p className="portfolio-message" role="status">{notice}</p>}
   {error || !data ? <PortfolioFeedback locale={locale} error={error} reload={reload}/> : <>
    <section className="panel panel-body" aria-labelledby="positions-heading">
     <div className="portfolio-heading"><div><h2 id="positions-heading">{t('Holdings and review status', '持倉與檢查狀態')}</h2><p>{t('Costs and reference values are grouped by currency. Estimated changes exclude fees, dividends and FX.', '成本與參考市值依幣別分開。估算損益未計手續費、股息與匯兌。')}</p></div><div className="actions"><a className="btn" href={positionStudyHref(locale, datedRows.map(row => row.position))}>{covered.size ? t(`Compare covered holdings (${Math.min(covered.size, 6)})`, `比較有研究資料的持倉（${Math.min(covered.size, 6)} 檔）`) : t('Open comparison tools', '開啟比較工具')}</a><button className="btn" type="button" onClick={() => { editor.current?.scrollIntoView({block: 'center'}); editor.current?.querySelector('input')?.focus({preventScroll: true}); }}>{t('Add or import', '新增或匯入')} ↓</button></div></div>
     {validBrokers.length > 1 && <label className="portfolio-filter">{t('Broker', '券商')} <select value={broker} onChange={event => setBroker(event.target.value)}><option value="">{t('All brokers', '所有券商')}</option>{validBrokers.map(account => <option key={account}>{account}</option>)}</select></label>}
     {aggregates.length > 0 && <dl className="portfolio-metrics">{aggregates.map(({currency, rows}) => <div key={currency}><dt>{t('Recorded cost', '已記錄成本')} · {currency}</dt><dd>{formatMoney(locale, currency, rows.reduce((sum, row) => sum + row.cost, 0))}</dd></div>)}</dl>}
     {datedRows.length === 0 ? <p className="portfolio-empty">{t('Your first position will appear here after you save it.', '儲存第一筆持倉後，就會顯示在這裡。')}</p> : <div className="portfolio-table" tabIndex={0} role="region" aria-label={t('Holdings table', '持倉明細表')}><table><thead><tr>{[t('Holding', '持倉'), t('Shares / cost per share', '股數／每股成本'), t('Reference price / date', '參考價／日期'), t('Estimated value / change', '參考市值／估算損益'), t('Review status', '檢查狀態'), t('Research and editing', '研究與編輯')].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{datedRows.map(row => {
      const p = row.position, links = positionResearchLinks(locale, p), cash = (amount: number) => formatMoney(locale, p.currency, amount);
      return <tr key={portfolioKey(p)}><th scope="row"><strong>{p.symbol}</strong><small>{p.market} · {p.account}</small></th><td>{Number(p.quantity).toLocaleString(locale, {maximumFractionDigits: 6})}<small>{cash(Number(p.unit_cost))}</small></td><td>{row.price === null ? '—' : cash(row.price)}<small>{row.date ?? '—'}{row.price !== null && ` · ${row.priceSource ?? t('Manual', '手動輸入')}`}</small></td><td>{row.value === null || row.stale ? '—' : cash(row.value)}<small>{row.change === null || row.stale ? '—' : cash(row.change)}</small></td><td><span className={`portfolio-status ${row.state}`}>{pair(locale, states[row.state])}</span></td><td><div className="portfolio-links">{links ? <><a href={links.profile}>{t('Profile', '標的')}</a><a href={links.study}>{t('Compare', '比較')}</a>{links.news && <a href={links.news}>{t('Filings', '申報')}</a>}</> : <span>{t('Research gap', '研究資料待補')}</span>}<button className="text-link" type="button" disabled={busy || reading || preview.length > 0} onClick={() => edit(p)}>{t('Edit', '編輯')}</button><button className="text-link" type="button" disabled={busy || reading || preview.length > 0} onClick={() => setDeleting(p)}>{t('Remove', '移除')}</button></div></td></tr>;
     })}</tbody></table></div>}
     {deleting && <div className="portfolio-message"><strong>{t('Remove holding', '移除持倉')} {deleting.symbol} · {deleting.account}?</strong> <button className="btn" disabled={busy} onClick={() => void mutate('remove', [deleting], previous)}>{t('Confirm removal', '確認移除')}</button> <button className="btn" disabled={busy} onClick={() => setDeleting(null)}>{t('Cancel', '取消')}</button></div>}
    </section>
    <div className="portfolio-inputs" id="portfolio-editor">
     <section className="panel panel-body"><h2>{editing ? t('Edit holding', '編輯持倉') : t('Add a holding', '手動新增持倉')}</h2><p>{t('Prices and per-share cost are entered in the chosen market currency.', '請依市場幣別填寫價格與每股成本。')}</p>
      <form ref={editor} onSubmit={submit}><fieldset disabled={busy || reading || preview.length > 0 || !!deleting}><div className="portfolio-form">
       {portfolioFields.map((field, index) => <label key={field}>{pair(locale, fields[field])}{index >= 5 && <small>{t(' Optional', ' 選填')}</small>}{field === 'market' ? <select disabled={!!editing} value={draft.market} onChange={event => setDraft({...draft, market: event.target.value})}><option value="US">{t('U.S. · USD', '美股 · USD')}</option><option value="TW">{t('Taiwan · TWD', '台股 · TWD')}</option></select> : <input name={field} type={field === 'price_date' ? 'date' : 'text'} inputMode={field === 'price_date' || index < 3 ? undefined : 'decimal'} maxLength={field === 'account' ? 40 : field === 'symbol' ? 16 : undefined} max={field === 'price_date' ? data.today : undefined} required={index < 5} disabled={!!editing && index < 3} value={draft[field]} onChange={event => setDraft({...draft, [field]: event.target.value})}/>}</label>)}
      </div><div className="actions"><button className="btn primary" type="submit">{busy ? t('Saving…', '儲存中…') : t('Save holding', '儲存持倉')}</button>{editing && <button className="btn" type="button" onClick={resetEditor}>{t('Cancel edit', '取消編輯')}</button>}</div></fieldset></form>
     </section>
     <section className="panel panel-body"><h2>{t('Import holdings CSV', '匯入持倉 CSV')}</h2><p>{t('Copy a broker’s holdings snapshot into the template. Use a broker alias, market, ticker, shares and average cost. Keep ticker leading zeros, such as 0050.', '將券商的持倉明細整理至範本，填入券商別名、市場、代號、股數、每股平均成本。請保留 0050 這類代號的前導零。')}</p><div className="actions"><button className="btn" onClick={template}>{t('Download template', '下載 CSV 範本')}</button><label className="portfolio-file">{t('Choose CSV file', '選擇 CSV 檔案')}<input type="file" accept=".csv,text/csv" disabled={busy || !!editing || !!deleting} onChange={event => { void readCsv(event.target.files?.[0]); event.currentTarget.value = ''; }}/></label></div>
      {preview.length > 0 && <div className="portfolio-preview"><h3>{t('Review import', '匯入預覽')} · {preview.length}</h3><p>{t('Matching rows will update their holdings. Omitted optional columns retain existing values; blank optional cells clear them.', '相同券商、市場與代號會更新持倉。CSV 未列出的選填欄位會保留原值，已列出但留白的選填欄位則會清除。')}</p>
       <ul>{preview.map(position => <li key={portfolioKey(position)}><strong>{position.symbol}</strong> · {position.market} · {position.account} · {position.quantity} × {formatMoney(locale, position.currency, Number(position.unit_cost))} · {previous.has(portfolioKey(position)) ? t('Update', '更新') : t('New', '新增')}</li>)}</ul><div className="actions"><button className="btn primary" disabled={busy} onClick={() => void mutate('save', preview, previous)}>{t('Confirm import', '確認匯入')}</button><button className="btn" disabled={busy} onClick={() => { setPreview([]); fileVersion.current++; }}>{t('Cancel', '取消')}</button></div></div>}
     </section>
    </div>
   </>}
  </>}
 </div>;
}
