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
 const reports = days.filter(day => day.research > 0);
 const sessions = new Set(reports.map(day => day.marketSession).filter(Boolean));
 const trades = days.reduce((sum, day) => sum + day.trades, 0);
 const monthLabel = new Intl.DateTimeFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-US', {
  year: 'numeric', month: 'long', timeZone: 'UTC'
 }).format(new Date(`${displayedMonth}-01T00:00:00Z`));

 return <section className="portfolio-timeline" aria-label={t('Research timeline', '研究時間線')}>
  <div className="portfolio-timeline-header">
   <h2>{monthLabel}</h2>
   <div className="portfolio-timeline-controls">
    <button className="btn" type="button" disabled={displayedMonth <= '2000-01'} onClick={() => setMonth(adjacentMonth(displayedMonth, -1))}>{t('Previous month', '上個月')}</button>
    <button className="btn" type="button" disabled={displayedMonth >= currentMonth} onClick={() => setMonth(adjacentMonth(displayedMonth, 1))}>{t('Next month', '下個月')}</button>
    <label className="portfolio-group-filter">{t('Month', '月份')}
     <input type="month" value={displayedMonth} min="2000-01" max={currentMonth} onChange={event => {
      const value = event.target.value;
      if (/^20\d{2}-(0[1-9]|1[0-2])$/.test(value) && value <= currentMonth) setMonth(value);
     }}/>
    </label>
   </div>
  </div>
  {!selected ? <p role="status">{t('Loading the timeline…', '正在讀取時間線…')}</p>
   : selected.error ? <p role="alert">{t('The timeline could not load.', '無法讀取時間線。')} <button className="btn" onClick={() => {setResult(null);setAttempt(value => value + 1);}}>{t('Retry', '重試')}</button></p>
   : !days.length ? <p className="portfolio-empty">{t('No portfolio snapshots or fills are saved in this month.', '這個月沒有已存的持倉研究快照或成交。')}</p>
   : <>
    <dl className="portfolio-timeline-counts">
     <div><dt>{t('Published research days', '有研究的日期')}</dt><dd>{reports.length}</dd></div>
     <div><dt>{t('Distinct U.S. sessions covered', '涵蓋美股交易日')}</dt><dd>{sessions.size}</dd></div>
     <div><dt>{t('Recorded fills by trade date', '已記錄成交')}</dt><dd>{trades}</dd></div>
    </dl>
    {sessions.size < 2 && <p className="portfolio-timeline-insight">{t('At least two distinct market sessions are needed to compare prices over time.', '至少要有兩個不同交易日的行情，才能比較價格變動。')}</p>}
    <ol className="portfolio-timeline-days">
     {days.map(day => <li key={day.day}>
      <header>
       <div><h3><time dateTime={day.day}>{day.day}</time></h3>
        {day.marketSession&&<small>{t('U.S. session', '美股交易日')} <time dateTime={day.marketSession}>{day.marketSession}</time></small>}
       </div>
       {day.hasSnapshot!==false&&<button className="btn" type="button" onClick={() => onSelect(day.day)} aria-label={t(`Open records for ${day.day}`, `開啟 ${day.day} 紀錄`)}>{t('Open records', '查看當日')}</button>}
      </header>
      <p className="portfolio-timeline-day-count">{t(`${day.research} researched · ${day.priced} researched with prices · ${day.decisions} decisions · ${day.trades} fills`, `研究 ${day.research} 檔 · 有研究價 ${day.priced} 檔 · 決定 ${day.decisions} 筆 · 成交 ${day.trades} 筆`)}</p>
      {day.summary && <details><summary>{t('Saved research summary', '已存研究摘要')}</summary><p>{day.summary}</p></details>}
     </li>)}
    </ol>
   </>}
 </section>;
}
