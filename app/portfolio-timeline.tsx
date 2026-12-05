import {useEffect, useState} from 'react';
import {historyKinds, type HistoryKind} from './member-edition-links.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';
import {workspaceLanguageTag} from './workspace-locale.mjs';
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

const historyLabels = {
 all: ['All history', '全部紀錄'],
 research: ['Research', '研究紀錄'],
 snapshots: ['Holdings snapshots', '持倉快照'],
 decisions: ['Decisions', '個人決定'],
 trades: ['Trade fills', '買賣成交'],
} as const;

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

export function PortfolioTimeline({locale, today, month, kind, refreshVersion, onSelect, onMonth, onKind}: {
 locale: string; today: string; month: string; kind: HistoryKind; refreshVersion: number;
 onSelect: (date: string) => void; onMonth: (month: string) => void; onKind: (kind: HistoryKind) => void;
}) {
 const t = (en: string, zh: string) => memberPortfolioText(locale,en,zh);
 const currentMonth = today.slice(0, 7);
 const [result, setResult] = useState<{month: string; days?: TimelineDay[]; error?: boolean} | null>(null);
 const [attempt, setAttempt] = useState(0);

 useEffect(() => {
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
 const monthLabel = new Intl.DateTimeFormat(workspaceLanguageTag(locale), {
  year: 'numeric', month: 'long', timeZone: 'UTC'
 }).format(new Date(`${month}-01T00:00:00Z`));

 return <section className="portfolio-timeline" aria-label={t('Portfolio history', '投資歷史紀錄')}>
  <div className="portfolio-timeline-header">
   <h2>{monthLabel}</h2>
   <div className="portfolio-timeline-controls">
    <button className="btn" type="button" disabled={month <= '2000-01'} onClick={() => onMonth(adjacentMonth(month, -1))}>{t('Previous month', '上個月')}</button>
    <button className="btn" type="button" disabled={month >= currentMonth} onClick={() => onMonth(adjacentMonth(month, 1))}>{t('Next month', '下個月')}</button>
    <button className="btn" type="button" disabled={month===currentMonth} onClick={() => onMonth(currentMonth)}>{t('This month', '本月')}</button>
    <label className="portfolio-group-filter">{t('Choose month', '選擇月份')}
     <input type="month" value={month} min="2000-01" max={currentMonth} onChange={event => {
      const value = event.target.value;
      if (/^20\d{2}-(0[1-9]|1[0-2])$/.test(value) && value <= currentMonth) onMonth(value);
     }}/>
    </label>
   </div>
  </div>
  <div className="portfolio-history-filters" role="group" aria-label={t('Record type','歷史類型')}>
   {historyKinds.map(key=>
    <button className="btn" key={key} type="button" aria-pressed={kind===key} onClick={() => onKind(key)}>
     {t(...historyLabels[key])}
    </button>)}
  </div>
  {!selected ? <p role="status">{t('Loading the timeline…', '正在讀取時間線…')}</p>
   : selected.error ? <p role="alert">{t('The timeline could not load.', '無法讀取時間線。')} <button className="btn" onClick={() => {setResult(null);setAttempt(value => value + 1);}}>{t('Retry', '重試')}</button></p>
   : !days.length ? <p className="portfolio-empty">{t('No portfolio history is saved this month.', '這個月沒有已存的投資紀錄。')}</p>
   : <>
    <div className="portfolio-timeline-counts" role="group" aria-label={t('Monthly history summary','本月紀錄摘要')}>
     <button type="button" aria-pressed={kind==='research'} onClick={()=>onKind('research')}>
      <span>{t('Published research days', '有研究的日期')}</span><strong>{reports.length}</strong>
      <small>{t('View research records','查看研究紀錄')} <span aria-hidden="true">→</span></small>
     </button>
     <div><span>{t('Distinct U.S. sessions covered', '涵蓋美股交易日')}</span><strong>{sessions.size}</strong></div>
     <button type="button" aria-pressed={kind==='trades'} onClick={()=>onKind('trades')}>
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
       {(day.hasSnapshot!==false||day.trades>0)&&<button className="btn" type="button" onClick={() => onSelect(day.day)} aria-label={t('Open records for {day}', '開啟 {day} 紀錄').replace('{day}',day.day)}>{t('Open records', '查看當日')}</button>}
      </header>
      <dl className="portfolio-history-records">
       {(kind==='all'||kind==='research')&&<div><dt>{t('Research','研究標的')}</dt>
        <dd>{t('{count} listings · {priced} with reference prices','{count} 檔 · {priced} 檔有研究價')
         .replace('{count}',String(day.research)).replace('{priced}',String(day.priced))}</dd></div>}
       {(kind==='all'||kind==='snapshots')&&<div><dt>{t('Holdings snapshot','持倉快照')}</dt>
        <dd>{day.hasSnapshot===false?t('No snapshot','無當日快照'):t('{count} holdings','{count} 筆持倉').replace('{count}',String(day.positions))}</dd></div>}
       {(kind==='all'||kind==='decisions')&&<div><dt>{t('Personal decisions','個人決定')}</dt>
        <dd>{t('{count} records','{count} 筆').replace('{count}',String(day.decisions))}</dd></div>}
       {(kind==='all'||kind==='trades')&&<div><dt>{t('Fills by execution date','買賣成交（按成交日）')}</dt>
        <dd>{t('{count} fills','{count} 筆').replace('{count}',String(day.trades))}</dd></div>}
      </dl>
      {(kind==='all'||kind==='research')&&day.summary&&<details><summary>{t('Saved research summary', '已存研究摘要')}</summary><p>{day.summary}</p></details>}
     </li>)}
    </ol>}
   </>}
 </section>;
}
