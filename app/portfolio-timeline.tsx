import {useEffect, useState} from 'react';
import './portfolio-timeline.css';

type TimelineDay = {
 day: string;
 hasSnapshot?: boolean;
 marketSession: string | null;
 summary: string | null;
 research: number;
 priced: number;
 positions: number;
 decisions: number;
 trades: number;
};

const historyKinds = {
 all: ['All history', '全部紀錄'],
 research: ['Research', '研究紀錄'],
 snapshots: ['Holdings snapshots', '持倉快照'],
 decisions: ['Decisions', '個人決定'],
 trades: ['Trade fills', '買賣成交'],
} as const;
type HistoryKind = keyof typeof historyKinds;

function includesHistory(day: TimelineDay, kind: HistoryKind) {
 if (kind==='research') return day.research>0;
 if (kind==='snapshots') return day.hasSnapshot!==false;
 if (kind==='decisions') return day.decisions>0;
 if (kind==='trades') return day.trades>0;
 return true;
}

function adjacentMonth(month: string, offset: number) {
 const date = new Date(`${month}-01T00:00:00Z`);
 date.setUTCMonth(date.getUTCMonth() + offset);
 return date.toISOString().slice(0, 7);
}

export function PortfolioTimeline({locale, today, initialDay, refreshVersion, onSelect}: {
 locale: string; today: string; initialDay: string | null | undefined; refreshVersion: number; onSelect: (date: string) => void;
}) {
 const t = (en: string, zh: string) => locale === 'zh-hant' ? zh : en;
 const currentMonth = today.slice(0, 7);
 const [chosenMonth, setMonth] = useState<string>();
 const month = chosenMonth ?? (initialDay === undefined ? undefined : initialDay?.slice(0, 7) ?? currentMonth);
 const displayedMonth = month ?? currentMonth;
 const [result, setResult] = useState<{month: string; days?: TimelineDay[]; error?: boolean} | null>(null);
 const [attempt, setAttempt] = useState(0);
 const [kind, setKind] = useState<HistoryKind>('all');

 useEffect(() => {
  if (!month) return;
  const controller = new AbortController();
  fetch(`/api/portfolio-journal?${new URLSearchParams({timeline: month})}`, {cache: 'no-store', signal: controller.signal})
   .then(async response => {
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.month !== month || !Array.isArray(data.days)) throw Error();
    if (!controller.signal.aborted) setResult(data);
   })
   .catch(() => { if (!controller.signal.aborted) setResult({month, error: true}); });
  return () => controller.abort();
 }, [month, attempt, refreshVersion]);

 const selected = result?.month === month ? result : null;
 const days = selected?.days ?? [];
 const visible = days.filter(day => includesHistory(day,kind));
 const reports = days.filter(day => day.research > 0);
 const sessions = new Set(reports.map(day => day.marketSession).filter(Boolean));
 const trades = days.reduce((sum, day) => sum + day.trades, 0);
 const monthLabel = new Intl.DateTimeFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-US', {
  year: 'numeric', month: 'long', timeZone: 'UTC'
 }).format(new Date(`${displayedMonth}-01T00:00:00Z`));

 return <section className="portfolio-timeline" aria-label={t('Portfolio history', '投資歷史紀錄')}>
  <div className="portfolio-timeline-header">
   <h2>{monthLabel}</h2>
   <div className="portfolio-timeline-controls">
    <button className="btn" type="button" disabled={displayedMonth <= '2000-01'} onClick={() => setMonth(adjacentMonth(displayedMonth, -1))}>{t('Previous month', '上個月')}</button>
    <button className="btn" type="button" disabled={displayedMonth >= currentMonth} onClick={() => setMonth(adjacentMonth(displayedMonth, 1))}>{t('Next month', '下個月')}</button>
    <button className="btn" type="button" disabled={displayedMonth===currentMonth} onClick={() => setMonth(currentMonth)}>{t('This month', '本月')}</button>
    <label className="portfolio-group-filter">{t('Choose month', '選擇月份')}
     <input type="month" value={displayedMonth} min="2000-01" max={currentMonth} onChange={event => {
      const value = event.target.value;
      if (/^20\d{2}-(0[1-9]|1[0-2])$/.test(value) && value <= currentMonth) setMonth(value);
     }}/>
    </label>
   </div>
  </div>
  <div className="portfolio-history-filters" role="group" aria-label={t('Record type','歷史類型')}>
   {(Object.keys(historyKinds) as HistoryKind[]).map(key=>
    <button className="btn" key={key} type="button" aria-pressed={kind===key} onClick={() => setKind(key)}>
     {t(...historyKinds[key])}
    </button>)}
  </div>
  {!selected ? <p role="status">{t('Loading the timeline…', '正在讀取時間線…')}</p>
   : selected.error ? <p role="alert">{t('The timeline could not load.', '無法讀取時間線。')} <button className="btn" onClick={() => {setResult(null);setAttempt(value => value + 1);}}>{t('Retry', '重試')}</button></p>
   : !days.length ? <p className="portfolio-empty">{t('No portfolio history is saved this month.', '這個月沒有已存的投資紀錄。')}</p>
   : <>
    <div className="portfolio-timeline-counts" role="group" aria-label={t('Monthly history summary','本月紀錄摘要')}>
     <button type="button" aria-pressed={kind==='research'} onClick={()=>setKind('research')}>
      <span>{t('Published research days', '有研究的日期')}</span><strong>{reports.length}</strong>
      <small>{t('View research records','查看研究紀錄')} <span aria-hidden="true">→</span></small>
     </button>
     <div><span>{t('Distinct U.S. sessions covered', '涵蓋美股交易日')}</span><strong>{sessions.size}</strong></div>
     <button type="button" aria-pressed={kind==='trades'} onClick={()=>setKind('trades')}>
      <span>{t('Recorded fills by trade date', '已記錄成交')}</span><strong>{trades}</strong>
      <small>{t('View trade fills','查看買賣成交')} <span aria-hidden="true">→</span></small>
     </button>
    </div>
    {!visible.length ? <p className="portfolio-empty" role="status">{t('No records of this type this month.', '本月沒有這類紀錄。')}</p>
     : <ol className="portfolio-timeline-days">
     {visible.map(day => <li key={day.day}>
      <header>
       <div><h3><time dateTime={day.day}>{day.day}</time></h3>
        {day.marketSession&&<small>{t('U.S. session', '美股交易日')} <time dateTime={day.marketSession}>{day.marketSession}</time></small>}
       </div>
       {day.hasSnapshot!==false&&<button className="btn" type="button" onClick={() => onSelect(day.day)} aria-label={t(`Open records for ${day.day}`, `開啟 ${day.day} 紀錄`)}>{t('Open records', '查看當日')}</button>}
      </header>
      <dl className="portfolio-history-records">
       {(kind==='all'||kind==='research')&&<div><dt>{t('Research','研究標的')}</dt>
        <dd>{t(`${day.research} listings · ${day.priced} with reference prices`,`${day.research} 檔 · ${day.priced} 檔有研究價`)}</dd></div>}
       {(kind==='all'||kind==='snapshots')&&<div><dt>{t('Holdings snapshot','持倉快照')}</dt>
        <dd>{day.hasSnapshot===false?t('No snapshot','無當日快照'):t(`${day.positions} holdings`,`${day.positions} 筆持倉`)}</dd></div>}
       {(kind==='all'||kind==='decisions')&&<div><dt>{t('Personal decisions','個人決定')}</dt>
        <dd>{t(`${day.decisions} records`,`${day.decisions} 筆`)}</dd></div>}
       {(kind==='all'||kind==='trades')&&<div><dt>{t('Fills by execution date','買賣成交（按成交日）')}</dt>
        <dd>{t(`${day.trades} fills`,`${day.trades} 筆`)}</dd></div>}
      </dl>
      {(kind==='all'||kind==='research')&&day.summary&&<details><summary>{t('Saved research summary', '已存研究摘要')}</summary><p>{day.summary}</p></details>}
     </li>)}
    </ol>}
   </>}
 </section>;
}
