'use client';

import {useEffect, useState, type FormEvent} from 'react';

const stateLabels = {
 'missing-price': ['No reference price', '缺參考價'],
 'stale-price': ['Reference price is out of date', '參考價待更新'],
 'no-rule': ['No threshold set', '未設定門檻'],
 'buy-threshold': ['Review adding', '已觸及加碼門檻'],
 'sell-threshold': ['Review reducing', '已觸及減碼門檻'],
 'within-range': ['Within thresholds', '未觸及門檻']
} as const;
const actionLabels = {
 review_add: ['Study adding', '研究加碼條件'],
 review_reduce: ['Study reducing', '研究減碼條件'],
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
type Research = {symbol: string; action: keyof typeof actionLabels; trend: keyof typeof trendLabels; reason: string; condition: string; sources: {kind: keyof typeof sourceLabels; title: string; url: string; date: string}[]};
type Decision = {event_id: string; account: string; symbol: string; recorded_at: string; action: keyof typeof eventLabels; note: string; execution_date: string | null; execution_quantity: number | null; execution_price: number | null};
type Journal = {days: Day[]; day: string | null; positions: Row[]; brief: {created_at: string; session_date: string; summary: string; research: Research[]} | null; events: Decision[]};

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

export function PortfolioDailyJournal({locale, today}: {locale: string; today: string}) {
 const t = words(locale);
 const [selected, setSelected] = useState('');
 const [loadedSelection, setLoadedSelection] = useState<string | null>(null);
 const [attempt, setAttempt] = useState(0);
 const [expanded, setExpanded] = useState(false);
 const [filter, setFilter] = useState('');
 const [journal, setJournal] = useState<Journal | null>(null);
 const [error, setError] = useState(false);
 const [saved, setSaved] = useState(false);
 const [editing, setEditing] = useState('');
 const day = journal?.days.find(row => row.day === journal.day);
 const research = new Map(journal?.brief?.research.map(row => [row.symbol, row]));
 const latestEvents = new Map(journal?.events.slice().reverse().map(row => [rowKey(row), row]));
 const shown = journal?.positions.filter(row => row.symbol.includes(filter.trim().toUpperCase())) ?? [];
 const dateTime = new Intl.DateTimeFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-GB',
  {timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});

 useEffect(() => {
  const abort = new AbortController();
  fetch(`/api/portfolio-journal${selected ? '?' + new URLSearchParams({day: selected}) : ''}`, {cache: 'no-store', signal: abort.signal})
   .then(async response => { if (!response.ok) throw Error(); return response.json(); })
   .then(next => {if (!abort.signal.aborted) {setJournal(next);setLoadedSelection(selected);setError(false);}})
   .catch(() => {if (!abort.signal.aborted) setError(true);});
  return () => abort.abort();
 }, [selected, attempt]);

 function selectDay(value: string) {
  setSelected(value); setExpanded(false); setEditing(''); setSaved(false); setError(false);
 }

 const switching = selected !== loadedSelection;
 return <section className="panel panel-body portfolio-journal" aria-labelledby="daily-journal-title">
  <div className="portfolio-heading">
   <div><h2 id="daily-journal-title">{t('U.S. daily research and action history', '美股每日研究與行動紀錄')}</h2>
    <p>{t('Daily at 18:00 Taipei time · Latest completed U.S. session', '每天台北時間 18:00 · 以最近已收盤的美股交易日為準')}</p></div>
   {journal && journal.days.length > 0 && <label className="portfolio-filter">{t('Research date', '研究日期')}
    <select value={selected || journal.day || ''} onChange={event => selectDay(event.target.value)}>{journal.days.map(row => <option key={row.day} value={row.day}>{row.day}{row.day === today ? t(' · Today', ' · 今天') : ''}</option>)}</select>
   </label>}
  </div>
  {error ? <p className="portfolio-message error" role="alert">{t('Could not load the journal.', '無法讀取每日紀錄。')} <button className="btn" onClick={() => {setError(false);setAttempt(current => current + 1);}}>{t('Retry', '重試')}</button></p>
   : !journal || switching ? <p role="status">{t('Loading daily records…', '正在讀取每日紀錄…')}</p>
   : !day ? <p className="portfolio-empty">{t('The first scheduled record will appear once you have a U.S. holding and the daily capture runs.', '有美股持倉後，首筆紀錄會在每日排程執行後顯示。')}</p>
   : <>
    {day.day !== today && journal.days[0]?.day !== today && <p className="portfolio-muted">{t('Showing the latest available record. Today’s capture is pending.', '今日快照尚待產生，目前顯示最近一次紀錄。')}</p>}
    <p className="portfolio-muted">{t(day.origin === 'initial' ? 'Initial capture' : 'Captured', day.origin === 'initial' ? '首次建立' : '快照時間')} · <time dateTime={day.captured_at}>{dateTime.format(new Date(day.captured_at))}</time></p>
    <dl className="portfolio-metrics portfolio-daily-metrics">
     <div><dt>{t('Recent reference prices', '有近期參考價')}</dt><dd>{day.priced} / {day.positions}</dd></div>
     <div><dt>{t('Threshold checks', '已完成門檻檢查')}</dt><dd>{day.checked} / {day.positions}</dd></div>
     <div><dt>{t('Thresholds reached', '觸及門檻')}</dt><dd>{day.checked ? day.hits : '—'}</dd></div>
     <div><dt>{t('Actions you recorded', '由你記錄的行動')}</dt><dd>{day.events}</dd></div>
    </dl>
    <section className="portfolio-journal-brief" aria-label={t('ChatGPT daily research', 'ChatGPT 每日研究')}>
     <h3>{t('ChatGPT daily research', 'ChatGPT 每日研究')}</h3>
     {journal.brief ? <>
      <p className="portfolio-muted">{t('U.S. closing session', '美股收盤日')} · <time dateTime={journal.brief.session_date}>{journal.brief.session_date}</time> · {research.size} / {new Set(journal.positions.map(row => row.symbol)).size} {t('tickers covered', '檔已研究')}</p>
      <p className="portfolio-brief-summary">{journal.brief.summary}</p>
     </> : <p className="portfolio-muted">{t('No scheduled ChatGPT brief is saved for this date yet.', '此日尚無已存檔的 ChatGPT 排程摘要。')}</p>}
    </section>
    <div className="portfolio-heading portfolio-journal-subhead">
     <h3>{t('Holding-by-holding decisions', '逐檔依據與行動')}</h3>
     <label className="portfolio-filter">{t('Find ticker', '搜尋代號')}<input type="search" value={filter} onChange={event => {setFilter(event.target.value);setExpanded(false);}}/></label>
    </div>
    {saved && <p className="portfolio-message" role="status">{t('Action recorded.', '行動已記錄。')}</p>}
    {shown.length ? <ul className="portfolio-journal-rows">
     {(expanded ? shown : shown.slice(0, 6)).map(row => {
      const key = rowKey(row);
      const analysis = research.get(row.symbol);
      const decision = latestEvents.get(key);
      const change = row.earlier_reference && row.reference_price !== null ? 100 * (row.reference_price / row.earlier_reference - 1) : null;
      const newsCount = analysis?.sources.filter(source => source.kind === 'news').length ?? 0;
      return <li key={key}>
       <div className="portfolio-journal-row">
        <div><strong>{row.symbol}</strong><small>{row.account} · {row.quantity} {t('shares', '股')}</small>
         <small>{t(...stateLabels[row.state])}</small></div>
        <div><strong>{row.reference_price === null ? '—' : money(row.reference_price)}</strong>
         <small>{row.price_date ? `${row.price_date} · ${t('Member entry', '券商參考價')}` : t('No price date', '無價格日期')}</small>
         <small>{t('Add ≤', '加碼 ≤')} {row.buy_at_or_below === null ? '—' : money(row.buy_at_or_below)} · {t('Reduce ≥', '減碼 ≥')} {row.sell_at_or_above === null ? '—' : money(row.sell_at_or_above)}</small>
         {change !== null && <small>{t('Reference price change', '參考價變動')} {new Intl.NumberFormat(locale, {style:'percent', signDisplay:'exceptZero', maximumFractionDigits:2}).format(change / 100)} · {row.earlier_date} → {row.price_date}</small>}
        </div>
        <div><strong>{decision ? t(...eventLabels[decision.action]) : t('No action recorded', '尚未記錄行動')}</strong>
         <button type="button" className="text-link" aria-expanded={editing === key} aria-label={t(`Record action for ${row.symbol}`, `記錄 ${row.symbol} 的行動`)}
          onClick={() => {setEditing(editing === key ? '' : key);setSaved(false);}}>{editing === key ? t('Close form', '收合') : t('Record an action', '記錄行動')}</button></div>
       </div>
       {analysis && <details className="portfolio-journal-research">
        <summary>{t(...actionLabels[analysis.action])} · {t(...trendLabels[analysis.trend])} · {newsCount} {t('news sources cited', '則引用新聞')}</summary>
        <p>{analysis.reason}</p>
        <p><strong>{t('Next condition to check', '下一個觀察條件')}</strong> {analysis.condition}</p>
        {analysis.sources.length > 0 && <ul>{analysis.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title} ↗</a> · {source.date} · {t(...sourceLabels[source.kind])}</li>)}</ul>}
       </details>}
       {editing === key && <ActionEntry key={`${day.day}:${key}`} locale={locale} row={row} day={day.day} onSaved={() => {setEditing('');setSaved(true);setAttempt(value => value + 1);}}/>}
      </li>;
     })}
    </ul> : <p className="portfolio-empty">{t('No matching holdings.', '沒有符合的持倉。')}</p>}
    {shown.length > 6 && <button className="text-link" type="button" onClick={() => setExpanded(!expanded)}>{expanded ? t('Show fewer', '收合清單') : t(`Show all ${shown.length} holdings`, `顯示全部 ${shown.length} 筆持倉`)}</button>}
    <details className="portfolio-journal-details">
     <summary>{t('Your action history', '你的行動明細')} · {journal.events.length}</summary>
     {journal.events.length ? <ul className="portfolio-event-list">{journal.events.map(event => <li key={event.event_id}>
      <strong>{event.symbol} · {event.account} · {t(...eventLabels[event.action])}</strong> <time dateTime={event.recorded_at}>{dateTime.format(new Date(event.recorded_at))}</time>
      {event.execution_price !== null && <p>{event.execution_date} · {event.execution_quantity} {t('shares filled at', '股，成交價')} {money(event.execution_price)}</p>}
      {event.note && <p>{event.note}</p>}
     </li>)}</ul> : <p className="portfolio-muted">{t('Actions you save for this research date appear here.', '你為這個研究日儲存的行動會顯示於此。')}</p>}
    </details>
    <details className="portfolio-journal-details">
     <summary>{t('Recent daily trends', '近期每日趨勢')}</summary>
     <p className="portfolio-muted">{t('Coverage compares the holdings in each snapshot. Per-ticker reference moves compare distinct price dates.', '涵蓋率以各日快照的持倉為分母。個股參考價變動只比較不同報價日期。')}</p>
     <div className="portfolio-table" tabIndex={0} role="region" aria-label={t('Daily trend table', '每日趨勢表')}><table>
      <thead><tr>{[t('Research day', '研究日'), t('Price coverage', '價格涵蓋'), t('Threshold checks', '門檻檢查'), t('ChatGPT tickers', 'ChatGPT 檔數'), t('Actions', '我的行動')].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{journal.days.map(row => <tr key={row.day}><th scope="row"><button className="text-link" onClick={() => selectDay(row.day)}>{row.day}</button></th>
       <td>{row.priced} / {row.positions}</td><td>{row.checked} / {row.positions}</td><td>{row.researched ?? '—'}</td><td>{row.events}</td></tr>)}</tbody>
     </table></div>
    </details>
   </>}
 </section>;
}
