'use client';

import {useEffect, useRef, useState, type ClipboardEvent} from 'react';
import type {scanPortfolioPhoto} from './portfolio-photo-scan';
import {suggestPhotoTickers} from './portfolio-photo.mjs';

type Row = Awaited<ReturnType<typeof scanPortfolioPhoto>>[number] & {recognizedSymbol?: string};
const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];

export function PortfolioPhotoImport({locale, market, existingSymbols, disabled, onImport}: {locale: string; market: string; existingSymbols: string[]; disabled: boolean; onImport: (lines: string) => Promise<boolean>}) {
 const t = (en: string, zh: string) => locale === 'zh-hant' ? zh : en;
 const [photo, setPhoto] = useState<Blob | null>(null);
 const [reading, setReading] = useState(false);
 const [progress, setProgress] = useState(0);
 const [problem, setProblem] = useState('');
 const [rows, setRows] = useState<Row[]>([]);
 const zone = useRef<HTMLDivElement>(null);
 const fileInput = useRef<HTMLInputElement>(null);
 const total = rows.filter(row => row.include).length;
 const holdings = existingSymbols.join(',');

 useEffect(() => {
  if (!photo) return;
  const controller = new AbortController();
  const {signal} = controller;
  setReading(true); setProgress(0); setRows([]); setProblem('');
  import('./portfolio-photo-scan').then(({scanPortfolioPhoto}) => scanPortfolioPhoto(photo, market, signal, value => {
   if (!signal.aborted) setProgress(value);
  })).then(result => {
   if (signal.aborted) return;
   setRows(suggestPhotoTickers(result, holdings.split(',').filter(Boolean)));
   if (!result.length) setProblem('empty');
  }).catch(() => { if (!signal.aborted) setProblem('failed'); })
   .finally(() => { if (!signal.aborted) setReading(false); });
  return () => controller.abort();
 }, [photo, market, holdings]);

 function selectPhoto(file?: Blob) {
  if (!file || disabled || reading) return;
  if (!imageTypes.includes(file.type) || file.size < 1 || file.size > 12 * 1024 * 1024) { setProblem('format'); return; }
  setPhoto(file);
 }

 function paste(event: ClipboardEvent<HTMLDivElement>) {
  const image = [...event.clipboardData.items].find(item => item.kind === 'file' && imageTypes.includes(item.type));
  if (image) { event.preventDefault(); selectPhoto(image.getAsFile() ?? undefined); }
 }

 async function pasteButton() {
  try {
   const items = await navigator.clipboard.read();
   for (const item of items) {
    const type = item.types.find(type => imageTypes.includes(type));
    if (type) { selectPhoto(await item.getType(type)); return; }
   }
  } catch { /* Focus the drop zone so keyboard paste works without clipboard read permission. */ }
  zone.current?.focus();
  setProblem('clipboard');
 }

 async function save() {
  const selected = rows.filter(row => row.include).map(row => ({symbol: row.symbol.trim(), quantity: row.quantity.trim().replaceAll(',', '')}));
  if (!selected.length || selected.some(row => !/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(row.symbol) || !/^\+?\d{1,9}(?:\.\d{1,6})?$/.test(row.quantity))) { setProblem('missing'); return; }
  if (await onImport(selected.map(row => `${row.symbol} ${row.quantity}`).join('\n'))) {
   setRows([]); setPhoto(null); setProblem('');
  }
 }

 const errors: Record<string, string> = {
  empty: t('No ticker and share columns found. Crop the screenshot to the holdings table and try again.', '找不到代號和股數欄。請截取持倉明細表後再試。'),
  failed: t('Image recognition could not finish. Try another PNG, JPG or WebP screenshot.', '無法完成圖片辨識。請換一張 PNG、JPG 或 WebP 截圖。'),
  format: t('Choose a PNG, JPG or WebP under 12 MB.', '請選擇 12 MB 以內的 PNG、JPG 或 WebP。'),
  clipboard: t('Press Ctrl+V or ⌘V here after copying a screenshot.', '複製截圖後，請在這裡按 Ctrl+V 或 ⌘V。'),
  missing: t('Check the ticker and share format in each selected row.', '請檢查勾選列的代號與股數格式。')
 };

 return <>
  <div ref={zone} className="portfolio-photo-drop" tabIndex={0} onPaste={paste} aria-label={t('Paste or drop your brokerage screenshot', '貼上或拖入券商截圖')}
   onDragOver={event => event.preventDefault()} onDrop={event => {event.preventDefault(); selectPhoto(event.dataTransfer.files[0]);}}>
   <strong>{t('Paste or drop a screenshot here', '在這裡貼上或拖入截圖')}</strong>
   <span>{t('The image is read in this browser. Check the ticker and share count before saving.', '圖片會在這個瀏覽器辨識。請核對股票代號和股數再儲存。')}</span>
   <div className="actions">
    <button className="btn primary" type="button" disabled={disabled || reading} onClick={() => void pasteButton()}>{t('Paste screenshot', '貼上截圖')}</button>
    <button className="btn" type="button" disabled={disabled || reading} onClick={() => fileInput.current?.click()}>{t('Choose image', '選擇圖片')}</button>
    <input ref={fileInput} type="file" hidden accept={imageTypes.join(',')} onChange={event => {selectPhoto(event.target.files?.[0]); event.currentTarget.value = '';}}/>
   </div>
  </div>
  {reading && <p className="portfolio-muted" role="status">{progress > 0 ? t(`Reading screenshot… ${progress}%`, `正在辨識截圖… ${progress}%`) : t('Loading image recognition…', '正在啟動圖片辨識…')}</p>}
  {problem && <p className="portfolio-message error" role="alert">{errors[problem]}</p>}
  {rows.length > 0 && <div className="portfolio-preview">
   <h3>{t('Review recognized holdings', '核對辨識持倉')} · {total} / {rows.length}</h3>
   <p className="portfolio-muted">{t('Confirm the ticker and share count for each row. Matched holdings keep their existing costs, prices, and thresholds.', '請核對每列代號和股數。更新同一筆持倉時，會保留原有的成本、參考價和門檻。')}</p>
   <div className="portfolio-table portfolio-photo-table"><table><thead><tr><th scope="col">{t('Import', '匯入')}</th><th scope="col">{t('Ticker', '股票代號')}</th><th scope="col">{t('Shares', '股數')}</th><th scope="col">{t('Check', '核對')}</th></tr></thead><tbody>{rows.map((row, index) => {
    const update = (change: Partial<Row>) => setRows(previous => previous.map((item, i) => i === index ? {...item, ...change} : item));
    return <tr key={index}><td><input type="checkbox" checked={row.include} disabled={disabled} aria-label={t(`Include row ${index + 1}`, `匯入第 ${index + 1} 列`)} onChange={event => update({include: event.target.checked})}/></td>
     <td><input value={row.symbol} disabled={disabled} maxLength={12} aria-label={t(`Ticker, row ${index + 1}`, `第 ${index + 1} 列股票代號`)} onChange={event => update({symbol: event.target.value.toUpperCase()})}/></td>
     <td><input value={row.quantity} disabled={disabled} inputMode="decimal" maxLength={22} aria-label={t(`Shares, row ${index + 1}`, `第 ${index + 1} 列股數`)} onChange={event => update({quantity: event.target.value})}/></td>
     <td>{row.needsReview && <span className="portfolio-status missing-price">{t('Please verify', '請核對')}</span>}{row.recognizedSymbol && <small>{t('Image read as', '圖片讀到')} {row.recognizedSymbol}</small>}</td></tr>;
   })}</tbody></table></div>
   <div className="actions"><button className="btn primary" type="button" disabled={disabled || !total} onClick={() => void save()}>{t('Confirm screenshot import', '確認匯入截圖')} ({total})</button><button className="btn" type="button" disabled={disabled} onClick={() => {setRows([]); setPhoto(null); setProblem('');}}>{t('Cancel', '取消')}</button></div>
  </div>}
 </>;
}
