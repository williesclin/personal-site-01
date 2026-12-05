import {useState, type ChangeEvent, type FormEvent} from 'react';
import {portfolioDate} from './portfolio.mjs';

type EditionReport = {
 id: string;
 day: string;
 kind: 'stock' | 'fund' | 'market';
 translations: Record<string, {title?: string} | undefined>;
};

function readEditionFile(raw: string, today: string): EditionReport[] {
 const input: unknown = JSON.parse(raw);
 if (!Array.isArray(input) || input.length < 1 || input.length > 50) throw Error('report count');
 const ids = new Set<string>();
 for (const item of input) {
  if (typeof item?.id !== 'string' || ids.has(item.id) || item.day !== today ||
    !['stock','fund','market'].includes(item.kind) ||
    !Object.values(item.translations ?? {}).some(translation =>
     typeof (translation as {title?: unknown} | null)?.title === 'string')) throw Error('invalid edition');
  ids.add(item.id);
 }
 return input;
}

export function AdminResearchEditionImport({locale}: {locale: string}) {
 const t = (en:string,zh:string) => locale==='zh-hant' ? zh : en;
 const [reports,setReports]=useState<EditionReport[]>([]);
 const [phase,setPhase]=useState<'idle'|'loading'|'sending'|'error'|'unavailable'|'invalid'|'saved'>('idle');
 const [written,setWritten]=useState(0);
 const busy=phase==='loading'||phase==='sending';
 const kinds={stock:t('Stock','個股'),fund:t('ETF / ETP','ETF／ETP'),market:t('Market','市場')};

 async function choose(event: ChangeEvent<HTMLInputElement>) {
  const file=event.currentTarget.files?.[0];
  setReports([]);
  if (!file) {
   setPhase('idle');
   return;
  }
  if (file.size>950_000) {
   setPhase('invalid');
   return;
  }
  setPhase('loading');
  try {
   setReports(readEditionFile(await file.text(),portfolioDate()));
   setPhase('idle');
  } catch {
   setPhase('invalid');
  }
 }

 async function publish(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy||!reports.length||phase==='saved') return;
  setPhase('sending');
  try {
   const response=await fetch('/api/admin-portfolio-research-edition',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({reports}),credentials:'same-origin',cache:'no-store',
   });
   if (response.status===503) {
    setPhase('unavailable');
    return;
   }
   const receipt=await response.json();
   if (!response.ok||receipt?.received!==reports.length||
     !Number.isSafeInteger(receipt.inserted)||receipt.inserted<0||receipt.inserted>reports.length) throw Error('receipt');
   setWritten(receipt.inserted);
   setPhase('saved');
  } catch {
   setPhase('error');
  }
 }

 return <details className="desk-block">
  <summary>{t('Publish daily member research','發布每日會員研究')}</summary>
  <form onSubmit={event=>void publish(event)}>
   <p>{t('Preview an approved JSON batch for the current Taipei date. Published reports enter the member research pool.',
    '先預覽台北日期為今天的已審定 JSON 批次。發布後，報告會進入會員研究稿池。')}</p>
   <div className="desk-controls">
    <label>{t('Approved report file','已審定報告檔')}
     <input type="file" accept=".json,application/json" onChange={event=>void choose(event)} disabled={busy}/>
    </label>
   </div>
   {reports.length>0&&<>
    <ul className="desk-listing-checks">{reports.map(report=>{
     const title=report.translations[locale]?.title??report.translations.en?.title??
      Object.values(report.translations).find(version=>version?.title)?.title??report.id;
     return <li key={report.id}><strong>{kinds[report.kind]}</strong> · {title}</li>;
    })}</ul>
    <button className="btn primary" type="submit" disabled={busy||phase==='saved'}>
     {phase==='sending'?t('Publishing…','發布中…'):t(`Publish ${reports.length} member reports`,`發布 ${reports.length} 篇會員研究`)}
    </button>
   </>}
   {phase==='invalid'&&<p role="alert">{t('Use a valid JSON file for today with 1–50 distinct reports.',
    '請選擇今天的有效 JSON 檔，包含 1 至 50 篇不同報告。')}</p>}
   {phase==='unavailable'&&<p role="alert">{t('The member research store is not ready.','會員研究資料庫尚未就緒。')}</p>}
   {phase==='error'&&<p role="alert">{t('Publication could not be confirmed. Check the file and retry with the same IDs.',
    '無法確認發布。請核對檔案，重試時沿用相同的報告編號。')}</p>}
   {phase==='saved'&&<p role="status">{t(`Database receipt received. ${written} new reports saved.`,
    `已收到資料庫回執，新增 ${written} 篇報告。`)}</p>}
  </form>
 </details>;
}
