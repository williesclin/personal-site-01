'use client';

import {useState, type FormEvent} from 'react';
import {parsePortfolioReferencePaste, portfolioKey, validatePosition} from './portfolio.mjs';
import type {PositionData} from './portfolio-workspace';

type Change = ReturnType<typeof validatePosition> & {expected_revision: string | null};

export function PortfolioMarketInputs({locale, data, onSaved}: {locale: string; data: PositionData; onSaved: (data: PositionData) => void}) {
 const t = (en: string, zh: string) => locale === 'zh-hant' ? zh : en;
 const positions = data.positions.filter(position => position.market === 'US');
 const [date, setDate] = useState('');
 const [raw, setRaw] = useState('');
 const [preview, setPreview] = useState<Change[]>([]);
 const [selected, setSelected] = useState('');
 const [add, setAdd] = useState('');
 const [reduce, setReduce] = useState('');
 const [busy, setBusy] = useState(false);
 const [message, setMessage] = useState('');
 const [error, setError] = useState('');
 const position = positions.find(row => portfolioKey(row) === selected);
 if (!positions.length) return null;

 async function save(changes: Change[]) {
  setBusy(true);
  setError('');
  setMessage('');
  try {
   const response = await fetch('/api/portfolio', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({operation: 'save', changes})});
   const result = await response.json();
   if (result.status === 'conflict' && response.status === 409 && Array.isArray(result.positions)) {
    onSaved(result);
    setPreview([]);
    setSelected(''); setAdd(''); setReduce('');
    setError(t('Holdings changed elsewhere. Review the refreshed values before saving again.', '持倉已在其他頁面更新。請核對更新後的資料再儲存。'));
    return false;
   }
   if (!response.ok || result.status !== 'saved') throw Error();
   onSaved(result);
   setMessage(t(`Updated ${changes.length} holding rows.`, `已更新 ${changes.length} 筆持倉。`));
   return true;
  } catch {
   setError(t('Could not confirm the update. Try again.', '無法確認更新結果，請再試一次。'));
   return false;
  } finally { setBusy(false); }
 }

 function showPreview(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  setError(''); setMessage('');
  try { setPreview(parsePortfolioReferencePaste(raw, date, positions, data.today)); }
  catch (error) {
   const code = (error as Error).message;
   setPreview([]);
   setError(code.startsWith('row:')
    ? t(`Check line ${code.slice(4)} for the ticker, price, duplicate rows, and newer saved dates.`, `請檢查第 ${code.slice(4)} 行的持倉代號、價格、重複資料及已存價格日期。`)
    : t('Choose a valid price date and enter one ticker and price per line.', '請選擇正確報價日期，每行貼入一個代號和價格。'));
  }
 }

 function saveThresholds(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (!position) return;
  try {
   const validated = validatePosition({...position, buy_at_or_below: add, sell_at_or_above: reduce}, data.today);
   void save([{...validated, expected_revision: position.revision ?? null}]);
  } catch {
   setError(t('Enter positive USD prices. When both are set, the add threshold must be lower.', '門檻須為正數美元。兩個值都有填時，加碼門檻須較低。'));
  }
 }

 return <details id="portfolio-market-inputs" className="panel panel-body portfolio-market-inputs">
  <summary>{t('Update U.S. prices and thresholds', '批次更新美股參考價與設定門檻')}</summary>
  {error && <p className="portfolio-message error" role="alert">{error}</p>}
  {message && <p className="portfolio-message" role="status">{message}</p>}
  <div className="portfolio-input-grid">
   <form onSubmit={showPreview}>
    <h3>{t('Paste broker prices', '貼上券商參考價')}</h3>
    <fieldset disabled={busy}>
     <label>{t('Price date in the U.S.', '美國報價日期')}<input type="date" required min="2000-01-01" max={data.today} value={date} onChange={event => {setDate(event.target.value);setPreview([]);}}/></label>
     <label>{t('Ticker and USD price, one per line', '代號及美元價格，每行一檔')}<textarea rows={3} maxLength={8000} required value={raw} onChange={event => {setRaw(event.target.value);setPreview([]);}}/></label>
     <button className="btn" type="submit">{t('Preview prices', '預覽價格')}</button>
    </fieldset>
    {preview.length > 0 && <div className="portfolio-price-preview">
     <p>{date} · {t(`${preview.length} holding rows`, `${preview.length} 筆持倉`)}</p>
     <ul>{preview.map(row => <li key={portfolioKey(row)}>{row.symbol} · {row.account} · USD {row.reference_price}</li>)}</ul>
     <button className="btn primary" type="button" disabled={busy} onClick={async () => {if (await save(preview)) {setPreview([]);setRaw('');}}}>{t('Save reference prices', '儲存參考價')}</button>
    </div>}
   </form>
   <form onSubmit={saveThresholds}>
    <h3>{t('Set your price thresholds', '設定我的價格門檻')}</h3>
    <fieldset disabled={busy}>
     <label>{t('Holding', '持倉')}<select required value={selected} onChange={event => {
      const target = positions.find(row => portfolioKey(row) === event.target.value);
      setSelected(event.target.value); setAdd(String(target?.buy_at_or_below ?? '')); setReduce(String(target?.sell_at_or_above ?? ''));
     }}><option value="">{t('Select a holding', '選擇持倉')}</option>
      {positions.map(row => <option value={portfolioKey(row)} key={portfolioKey(row)}>{row.symbol} · {row.account}</option>)}</select></label>
     <label>{t('Review adding at or below (USD)', '低於或等於此價時檢視加碼（USD）')}<input inputMode="decimal" maxLength={16} value={add} onChange={event => setAdd(event.target.value)}/></label>
     <label>{t('Review reducing at or above (USD)', '高於或等於此價時檢視減碼（USD）')}<input inputMode="decimal" maxLength={16} value={reduce} onChange={event => setReduce(event.target.value)}/></label>
     <button className="btn" type="submit" disabled={!position}>{t('Save thresholds', '儲存門檻')}</button>
    </fieldset>
   </form>
  </div>
 </details>;
}
