import {publicInstruments} from './instrument-catalog.mjs';
import {useEffect, useState, useSyncExternalStore} from 'react';
import {instrumentHref} from './instrument-catalog.mjs';
import {normalizeNewsFollowSymbol} from './public-news-follows.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import {translate} from './world-listings.mjs';
import {publicWords} from './public-locale-copy.mjs';
import './public-engagement.css';

type FollowState = {
 mode: 'loading' | 'device' | 'account' | 'error';
 symbols: string[];
 pending: boolean;
 revision?: number;
};

const deviceKey = 'quantpath-news-follows';
const initialState: FollowState = {mode: 'loading', symbols: [], pending: false};
let state = initialState;
let generation=0;
let revision=0;
function clearFollows(){
 generation++;
 request=null;
 publish(initialState);
}
function restoreFollows(event:PageTransitionEvent){
 if(event.persisted){clearFollows();refreshFollows()}
}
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
 const current=generation;
 if(state.mode!=='loading')publish(initialState);
 request = fetch('/api/news-follows', {cache: 'no-store', credentials: 'same-origin'})
  .then(async response => {
   if(current!==generation)return;
   if (response.status === 401 || response.status === 403) {
    publish({mode: 'device', symbols: deviceSymbols(), pending: false});
   } else {
    const symbols=await accountSymbols(response);
    if(current===generation)publish({mode:'account',symbols,pending:false,revision:++revision});
   }
  })
  .catch(() => {if(current===generation)publish({mode:'error',symbols:[],pending:false})})
  .finally(() => { if(current===generation)request=null; });
}

function syncDeviceFollows(event: StorageEvent) {
 if (event.key === deviceKey && state.mode === 'device') publish({...state, symbols: deviceSymbols()});
}

function subscribe(listener: () => void) {
 listeners.add(listener);
 if (listeners.size === 1) {
  window.addEventListener('focus', refreshFollows);
  window.addEventListener('storage', syncDeviceFollows);
  window.addEventListener('pagehide',clearFollows);
  window.addEventListener('pageshow',restoreFollows);
  refreshFollows();
 }
 return () => {
  listeners.delete(listener);
  if (!listeners.size) {
   window.removeEventListener('focus', refreshFollows);
   window.removeEventListener('storage', syncDeviceFollows);
   window.removeEventListener('pagehide',clearFollows);
   window.removeEventListener('pageshow',restoreFollows);
   clearFollows();
  }
 };
}

const getSnapshot = () => state;
const getServerSnapshot = () => initialState;

export function useNewsFollows() {
 return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

async function changeFollow(symbol: string, following: boolean, expectedAccount?:string) {
 if (request || state.pending) return false;
 if (state.mode === 'device') {
  const saved = deviceSymbols();
  const symbols = normalizedSymbols(following ? [...saved, symbol] : saved.filter(value => value !== symbol));
  localStorage.setItem(deviceKey, JSON.stringify(symbols));
  publish({...state, symbols});
  return true;
 }
 if (state.mode !== 'account') return false;
 const current=generation;
 publish({...state, pending: true});
 try {
  const response = await fetch('/api/news-follows', {
   method: 'POST', credentials: 'same-origin', cache: 'no-store',
   headers: {'Content-Type': 'application/json'},
   body: JSON.stringify({symbol, following,expectedAccount}),
  });
  const symbols = await accountSymbols(response);
  if(current!==generation)return false;
  publish({mode: 'account', symbols, pending: false,revision:++revision});
  return symbols.includes(symbol) === following;
 } catch {
  if(current===generation)publish({mode: 'error', symbols: [], pending: false});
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
       if(!saved)setDeviceError(true);
       if (saved && !followed) window.dispatchEvent(new Event('qpl-analytics-follow-succeeded'));
      }
      catch { setDeviceError(true); }
     }}>{(followed?t('Following {symbol}','已追蹤 {symbol}'):t('Follow {symbol}','追蹤 {symbol}')).replace('{symbol}',label)}</button>}
  <small role="status">{!followed&&follow.mode==='device'&&!deviceError&&t('On this browser','本機 · 僅此瀏覽器')}{follow.mode==='account'&&t('Account · synced','帳號 · 跨裝置')}{deviceError ? t('Follow status unconfirmed. Reload before retrying.','尚未確認追蹤狀態，請重新讀取後再試。')
   : follow.mode === 'error' ? t('Could not confirm your follow status.','無法確認追蹤狀態。')
   : followed && follow.mode === 'device' ? t('Saved on this browser','已儲存在此瀏覽器') : ''}{followed&&<> <a href={workspaceHref(locale,'watchlist')}>{translate(locale,'View follows','查看追蹤','フォローを見る','팔로우 보기','Ver seguidos')} →</a></>}</small>
 </span>;
}

export function FirstFollow({locale}:{locale:string}){
 const [query,setQuery]=useState('');
 const zh=locale==='zh-hant';
 const value=query.trim().toUpperCase().replace(/\.TW$/,'');
 const matches=value?publicInstruments.filter(item=>[item.symbol,item.name,item.aliases||""].some(text=>String(text).toUpperCase().includes(value))):[];
 const symbols=value?[...new Set(matches.sort((a,b)=>Number(b.symbol===value)-Number(a.symbol===value)).map(item=>normalizeNewsFollowSymbol(item.symbol)))].filter(Boolean).slice(0,5):['TSM','0050','NVDA'];
 return <section className="qp-add-follow">
  <label>{zh?'加入第一檔 · 追蹤公司或 ETF 公告':'Follow your first company or ETF'}
   <input type="search" value={query} placeholder={zh?'代號或名稱，如 2330':'Search by ticker or name'} onChange={e=>setQuery(e.target.value)}/>
  </label>
  {!symbols.length&&<p>{zh?'未收錄這個代號，請換個關鍵字。':'No listing found. Try another name.'}</p>}
  {symbols.map(symbol=>symbol&&<div key={symbol}><strong>{symbol==='TSM'?'2330 / TSM':symbol}</strong><FollowButton locale={locale} symbol={symbol}/></div>)}
 </section>;
}

export function FollowedNewsList({locale,account}: {locale: string;account?:string}) {
 const [failed,setFailed]=useState(false);
 const t=(...labels:string[])=>translate(locale,...labels);
 const zh = locale === 'zh-hant';
 const {mode,symbols,pending}=useNewsFollows();
 if (mode === 'loading') return <p role="status">{t('Loading followed stocks…','讀取追蹤清單…','フォローを読み込み中…','목록 불러오는 중…','Cargando seguidos…')}</p>;
 if (mode === 'error') return <p role="status">{zh ? '無法讀取追蹤清單。' : 'Could not load followed stocks.'} <button type="button" className="text-link" onClick={refreshFollows}>{zh ? '重試' : 'Retry'}</button></p>;
 if (!symbols.length) return <FirstFollow locale={locale}/>;
 return <div className="public-followed-list">
  <p>{mode === 'account' ? t('Account follows','帳號追蹤','アカウントのフォロー','계정 팔로우','Seguidos de la cuenta') : t('Follows on this browser','本機追蹤','この端末のフォロー','이 기기의 팔로우','Seguidos en este dispositivo')}</p>
  <ul>{symbols.map(symbol => <li key={symbol}>
   {symbol === 'TSM' ? <><small>{zh?'同公司掛牌':'Same issuer'}</small><a href={instrumentHref(locale, '2330')}>{zh ? '台積電 2330' : 'TSMC 2330'}</a> / <a href={instrumentHref(locale, 'TSM')}>TSM</a></>
    : <a href={instrumentHref(locale, symbol)}>{symbol}</a>}
   <button type="button" disabled={pending} aria-label={t('Unfollow','取消追蹤','解除','팔로우 취소','Dejar de seguir')+' '+(symbol==='TSM'?'2330 / TSM':symbol)}
    onClick={async()=>{try{setFailed(!await changeFollow(symbol,false,account))}catch{setFailed(true)}}}>{t('Unfollow','取消追蹤','解除','팔로우 취소','Dejar de seguir')}</button>
  </li>)}</ul>
  {failed&&<p role="alert">{t('Could not save','無法儲存變更','保存できません','저장 실패','No se pudo guardar')}</p>}
 </div>;
}

// Account follows are never copied into browser storage or a paid watchlist.
export function AccountFollows({locale,account}:{locale:string;account:string}){
 const t=(...labels:string[])=>translate(locale,...labels);
 const {mode,symbols,pending}=useNewsFollows();
 const [status,setStatus]=useState<'ask'|'later'|'busy'|'error'|'done'>('ask');
 const failure=status==='error'&&<p role="alert">{t('Merge incomplete. Local follows kept.','尚未全部合併，本機清單已保留。','統合未完了。端末に保持しました。','병합 미완료. 기기에 보관됩니다.','Fusión incompleta. Se conserva la lista local.')}</p>;
 if(mode==='error')return <section className="qp-account-follows">
  {failure}
  <FollowedNewsList locale={locale}/></section>;
 if(mode!=='account')return null;
 const local=deviceSymbols();
 const merge=async()=>{
  setStatus('busy');
  try{
   for(const symbol of local){
    if(!symbols.includes(symbol)&&!await changeFollow(symbol,true,account))throw Error();
   }
   // Clear only the consented items, preserving any new follows in other tabs.
   localStorage.setItem(deviceKey,JSON.stringify(deviceSymbols().filter(s=>!local.includes(s))));
   setStatus('done');
  }catch{setStatus('error')}
 };
 if(!symbols.length&&(!local.length||status==='later'))return <section className="qp-account-follows"><strong>{locale==='zh-hant'?'帳號追蹤 · 跨裝置':'Account follows · synced'}</strong><FirstFollow locale={locale}/></section>;
 return <section className="qp-account-follows">
  {local.length>0&&status!=='later'&&<div>
   <p>{t('Move local news follows to this account?','將本機新聞追蹤移到這個帳號？','端末のフォローを移しますか？','이 기기의 팔로우를 계정으로 옮길까요?','¿Mover los seguidos locales a esta cuenta?')} <b>{account}</b></p>
   <p>{local.map(s=>s==='TSM'?'2330 / TSM':s).join(' · ')}</p>
   <button type="button" className="btn qp-merge" disabled={pending||status==='busy'} onClick={merge}>{t('Merge follows','合併追蹤','統合する','병합','Combinar')}</button>
   <button type="button" className="btn" disabled={pending||status==='busy'} onClick={()=>setStatus('later')}>{t('Not now','暫不合併','あとで','나중에','Ahora no')}</button>
  </div>}
  {failure}
  {symbols.length>0&&<><FollowedNewsList locale={locale} account={account}/>
   <a href={'/'+locale+'/news/?group=mine&scope=following#news-search'}>{t('Followed news','追蹤標的公告','フォロー中のニュース','팔로우 뉴스','Noticias de seguidos')} →</a></>}
 </section>;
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
