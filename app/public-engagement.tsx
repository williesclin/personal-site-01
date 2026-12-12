import {useEffect, useState, useSyncExternalStore} from 'react';
import {instrumentHref} from './instrument-catalog.mjs';
import {normalizeNewsFollowSymbol} from './public-news-follows.mjs';
import {publicWords} from './public-locale-copy.mjs';
import './public-engagement.css';

type FollowState = {
 mode: 'loading' | 'device' | 'account' | 'error';
 symbols: string[];
 pending: boolean;
};

const deviceKey = 'quantpath-news-follows';
const initialState: FollowState = {mode: 'loading', symbols: [], pending: false};
let state = initialState;
let request: Promise<void> | null = null;
const listeners = new Set<() => void>();

function normalizedSymbols(value: unknown): string[] {
 return Array.isArray(value)
  ? [...new Set(value.map(normalizeNewsFollowSymbol).filter((symbol): symbol is string => symbol !== null))]
  : [];
}

function deviceSymbols() {
 try { return normalizedSymbols(JSON.parse(localStorage.getItem(deviceKey) ?? '[]')); }
 catch { return []; }
}

function publish(next: FollowState) {
 state = next;
 for (const listener of listeners) listener();
}

async function accountSymbols(response: Response) {
 if (!response.ok) throw Error('Follow data unavailable');
 const data = await response.json();
 if (!Array.isArray(data.symbols)) throw Error('Invalid follow data');
 return normalizedSymbols(data.symbols);
}

function refreshFollows() {
 if (request || state.pending) return;
 if (state.mode === 'error') publish(initialState);
 request = fetch('/api/news-follows', {cache: 'no-store', credentials: 'same-origin'})
  .then(async response => {
   if (response.status === 401 || response.status === 403) {
    publish({mode: 'device', symbols: deviceSymbols(), pending: false});
   } else {
    publish({mode: 'account', symbols: await accountSymbols(response), pending: false});
   }
  })
  .catch(() => publish({mode: 'error', symbols: [], pending: false}))
  .finally(() => { request = null; });
}

function syncDeviceFollows(event: StorageEvent) {
 if (event.key === deviceKey && state.mode === 'device') publish({...state, symbols: deviceSymbols()});
}

function subscribe(listener: () => void) {
 listeners.add(listener);
 if (listeners.size === 1) {
  window.addEventListener('focus', refreshFollows);
  window.addEventListener('storage', syncDeviceFollows);
  refreshFollows();
 }
 return () => {
  listeners.delete(listener);
  if (!listeners.size) {
   window.removeEventListener('focus', refreshFollows);
   window.removeEventListener('storage', syncDeviceFollows);
  }
 };
}

const getSnapshot = () => state;
const getServerSnapshot = () => initialState;

export function useNewsFollows() {
 return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

async function changeFollow(symbol: string, following: boolean) {
 if (request || state.pending) return false;
 if (state.mode === 'device') {
  const saved = deviceSymbols();
  const symbols = normalizedSymbols(following ? [...saved, symbol] : saved.filter(value => value !== symbol));
  localStorage.setItem(deviceKey, JSON.stringify(symbols));
  publish({...state, symbols});
  return true;
 }
 if (state.mode !== 'account') return false;
 publish({...state, pending: true});
 try {
  const response = await fetch('/api/news-follows', {
   method: 'POST', credentials: 'same-origin', cache: 'no-store',
   headers: {'Content-Type': 'application/json'},
   body: JSON.stringify({symbol, following}),
  });
  const symbols = await accountSymbols(response);
  publish({mode: 'account', symbols, pending: false});
  return symbols.includes(symbol) === following;
 } catch {
  publish({mode: 'error', symbols: [], pending: false});
  return false;
 }
}

export function FollowButton({locale, symbol}: {locale: string; symbol: string}) {
 const zh = locale === 'zh-hant';
 const t=publicWords(locale);
 const follow = useNewsFollows();
 const [deviceError, setDeviceError] = useState(false);
 const key = normalizeNewsFollowSymbol(symbol);
 if (!key) return null;
 const followed = follow.symbols.includes(key);
 const label = key === 'TSM' ? (zh ? '台積電' : 'TSMC') : key;
 return <span className="public-engagement-control">
  {follow.mode === 'error'
   ? <button className="btn" type="button" onClick={refreshFollows}>{t('Retry follows','重試讀取追蹤')}</button>
   : <button className="btn" type="button" aria-pressed={followed}
     disabled={follow.mode === 'loading' || follow.pending}
     onClick={async () => {
      setDeviceError(false);
      try {
       const saved = await changeFollow(key, !followed);
       if (saved && !followed) window.dispatchEvent(new Event('qpl-analytics-follow-succeeded'));
      }
      catch { setDeviceError(true); }
     }}>{(followed?t('Following {symbol}','已追蹤 {symbol}'):t('Follow {symbol}','追蹤 {symbol}')).replace('{symbol}',label)}</button>}
  <small role="status">{deviceError ? t('This browser could not save the follow.','此瀏覽器無法儲存追蹤。')
   : follow.mode === 'error' ? t('Could not confirm your follow status.','無法確認追蹤狀態。')
   : follow.mode === 'device' ? (followed?t('Saved on this browser','已儲存在此瀏覽器'):t('This browser only','僅限此瀏覽器')) : ''}</small>
  {key==='TSM'&&<small>{t('Company updates for 2330 and TSM','合併追蹤 2330 與 TSM 公司公告')}</small>}
 </span>;
}

export function FollowedNewsList({locale}: {locale: string}) {
 const zh = locale === 'zh-hant';
 const {mode, symbols} = useNewsFollows();
 if (mode === 'loading') return <p role="status">{zh ? '讀取追蹤清單…' : 'Loading followed stocks…'}</p>;
 if (mode === 'error') return <p role="status">{zh ? '無法讀取追蹤清單。' : 'Could not load followed stocks.'} <button type="button" className="text-link" onClick={refreshFollows}>{zh ? '重試' : 'Retry'}</button></p>;
 if (!symbols.length) return <p>{zh ? '打開標的頁，選擇你想追蹤的公司或 ETF。' : 'Open an asset to follow a company or ETF.'}</p>;
 return <div className="public-followed-list">
  <p>{mode === 'account' ? (zh ? '帳號追蹤' : 'Account follows') : (zh ? '此瀏覽器的追蹤' : 'Follows on this browser')}</p>
  <ul>{symbols.map(symbol => <li key={symbol}>
   {symbol === 'TSM' ? <><a href={instrumentHref(locale, '2330')}>{zh ? '台積電 2330' : 'TSMC 2330'}</a> / <a href={instrumentHref(locale, 'TSM')}>TSM</a></>
    : <a href={instrumentHref(locale, symbol)}>{symbol}</a>}
  </li>)}</ul>
 </div>;
}

export function ShareButton({locale, path, title}: {locale: string; path: string; title: string}) {
 const zh = locale === 'zh-hant';
 const [announcement, setAnnouncement] = useState('');
 const [manualUrl, setManualUrl] = useState('');
 const [nativeShare, setNativeShare] = useState(false);
 useEffect(() => { setNativeShare(typeof navigator.share === 'function'); }, []);
 const getUrl = () => new URL(path, window.location.origin).href;
 const copy = async () => {
  setAnnouncement('');
  try {
   await navigator.clipboard.writeText(getUrl());
   setManualUrl('');
   setAnnouncement(zh ? '已複製連結。' : 'Link copied.');
  } catch { setManualUrl(getUrl()); }
 };
 return <span className="public-engagement-control">
  <button className="btn" type="button" onClick={async () => {
   if (nativeShare) {
    try { await navigator.share({title, url: getUrl()}); return; }
    catch (error) { if (error instanceof Error && error.name === 'AbortError') return; }
   }
   await copy();
  }}>{nativeShare ? (zh ? '分享' : 'Share') : (zh ? '複製分享連結' : 'Copy share link')}</button>
  {manualUrl && <input readOnly value={manualUrl} onFocus={event => event.currentTarget.select()}
   aria-label={zh ? '分享網址' : 'Link to share'} ref={input => input?.focus()}/>}
  <small role="status">{announcement}</small>
 </span>;
}
