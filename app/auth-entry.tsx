import {screenAccess} from './screen-access.mjs';
import {safeReturnPath} from './return-path.mjs';
import {findInstrument} from './instrument-catalog.mjs';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {screenState,screenCaption,screenLabels} from './value-screen.mjs';
import {authText,createAuthSubmitter} from './auth-i18n.mjs';
import {workspaceLanguageTag} from './workspace-locale.mjs';
import {WorkspaceLanguagePicker} from './workspace-language-picker';
import './auth-entry.css';
type AuthView='login'|'signup'|'reset';
export function AuthEntry({view,go,startDemo,configured,signedIn,locale,setLocale}:{view:AuthView;go:(v:any)=>void;startDemo:()=>void;configured:boolean;signedIn:()=>Promise<void>;locale:string;setLocale:(locale:string)=>void}) {
 const t=(key:string)=>authText(locale,key);
 const params=new URLSearchParams(typeof window==='undefined'?'':window.location.search);
 const screen=screenState(params);
 const [eligibility,explore,signin,screener]=screenAccess(locale);
 const screening=screen.kind||params.get('editionSection')==='reports';
 const back=typeof window==='undefined'?null:safeReturnPath(new URLSearchParams(window.location.search).get('return'),locale),symbol=back?.match(/\/assets\/([A-Z0-9.-]+)\//)?.[1],destination=symbol&&findInstrument(symbol)?symbol:back?.includes('/search/')?t('auth.return.search'):back?.includes('/news/')?t('auth.return.news'):back?.includes('/research/')?t('auth.return.research'):null;
 const zh=locale==='zh-hant';
 const task=params.get('workspace')||(typeof window==='undefined'?'':window.location.hash.slice(1));
 const requested=params.get('symbol')||'';
 const listing=findInstrument(requested);
 const holding=task==='portfolio'||task==='positions';
 const company=holding&&listing?.market===params.get('market')+'-listed'?(requested==='2330'&&zh?'台積電 ':'')+requested:'';
 const following=task==='watchlist';
 const demo=screening?'screen':holding?'holding':following?'follow':'';
 const [show,setShow]=useState(false);
 const [exampleFollow,setExampleFollow]=useState(false);
 const intent=screening?(zh?'接續選股研究':'Resume screening'):holding?(company?(zh?'加入':'Add ')+company:(zh?'管理持倉':'Manage holdings')):following?(zh?'管理追蹤':'Manage follows'):'';
 const cancel=back||(company?'/'+locale+'/assets/'+requested+'/':following?'/'+locale+'/#watchlist':'/'+locale+'/');
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const submitter=useRef(createAuthSubmitter((...args:any[])=>fetch(...args as [any,any])));
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{setMessage('');setError('');setPassword('');},[view]);
 async function submit(e:FormEvent) {
  e.preventDefault(); if(busy||!configured)return;
  setError('');setBusy(true);
  const result=await submitter.current({view,email,password,configured});
  if(!active.current)return;
  try {
   if(result.error)setError(result.error);
   else if(result.ok){setPassword('');if(view==='login'){await signedIn();}else setMessage(`auth.${view}.success`);}
  }catch{if(active.current)setError('errors.credentials');}
  finally{if(active.current)setBusy(false);}
 }
 return <div className="auth-page" lang={workspaceLanguageTag(locale)}>
  <aside className="auth-visual"><a className="brand" href={'/'+locale+'/'}><img src="/favicon.svg" alt=""/><strong>QuantPath <em>Labs</em></strong></a><div><h1>{t('auth.heading')}</h1><p>{t('auth.intro')}</p></div><p>© 2026 QuantPath Labs</p></aside>
  <main className="auth-form-wrap"><div className="auth-form">
   <a className="auth-mobile-home" href={'/'+locale+'/'}>QuantPath Labs</a>
   <a className="auth-back" href={cancel}>← {zh?'取消並返回':'Cancel and return'} {company||destination||''}</a>
   <h1 aria-current="page" id="auth-title" style={{fontSize:27,marginTop:10}}>{view==='login'&&intent?(zh?'登入後':'Sign in to ')+intent:t('auth.'+view+'.title')}</h1>
   {view!=='login'&&intent&&<p className="auth-intent">{zh?'原本的任務':'Return to'} · {intent}</p>}
   {view==='reset'&&holding&&<p>{zh?'重設密碼不會新增持倉。':'A password reset does not add a holding.'}</p>}
   {!(screening&&view==='signup')&&<p>{t('auth.'+view+'.description')}</p>}
   {screening&&<section className="auth-screen-access">
    <strong>{screen.kind?screenCaption(locale,{...screen,threshold:params.get('screenThreshold')}):screener} · {screenLabels(locale)[1]}</strong>
    <p>{eligibility}</p>
    <a href={'/'+locale+'/reports/'}>{explore} →</a>
    {view!=='login'&&<button type="button" disabled={busy} onClick={()=>go('login')}>{signin}</button>}
   </section>}
   {destination&&<p className="auth-note">{t('auth.return')} <strong>{destination}</strong></p>}
   {!configured&&<div role="status" className="auth-note">{t('auth.unavailable')}</div>}
   {message?<div className="success-message" role="status">{t(message)}<button className="btn" type="button" onClick={()=>go('login')}>{t('auth.login.link')}</button></div>:<form className="form-stack" aria-labelledby="auth-title" aria-busy={busy} onSubmit={submit}>
    <label className="field"><span>{t('auth.email')}</span><input type="email" autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} required disabled={!configured||busy}/></label>
    {view!=='reset'&&<label className="field"><span>{t('auth.password')}</span><input type="password" autoComplete={view==='signup'?'new-password':'current-password'} minLength={12} maxLength={256} aria-describedby="password-hint" value={password} onChange={e=>setPassword(e.target.value)} required disabled={!configured||busy}/><small id="password-hint">{t('auth.passwordHint')}</small></label>}
    {error&&<div role="alert" className="error-message">{t(error)}</div>}
    <button className="btn primary" type="submit" disabled={!configured||busy}>{busy?t('status.busy'):screening&&view==='login'?signin:t(`auth.${view}.submit`)}</button>
    <div className="auth-links">{view==='login'?<><button className="btn" type="button" disabled={busy} onClick={()=>go('signup')}>{t('auth.signup.link')}</button><button className="btn" type="button" disabled={busy} onClick={()=>go('reset')}>{t('auth.reset.link')}</button></>:!screening&&<button className="btn" type="button" disabled={busy} onClick={()=>go('login')}>{t('auth.login.link')}</button>}</div>
   </form>}
   {demo?<section className="qp-example">
    <button type="button" className="btn" aria-expanded={show} onClick={()=>setShow(!show)}>{demo==='screen'?(zh?'看選股範例':'Sample screener'):demo==='holding'?(zh?'看持倉範例':'Sample holding'):(zh?'體驗追蹤':'Try following')}</button>
    {show&&<div>
     <b>{zh?'示範 · 合成資料，僅供本頁體驗':'Demo · synthetic data for this page only'}</b>
     {demo==='screen'?<><h3>{zh?'範例公司 A · 通過 30% 折價門檻':'Example A · clears a 30% discount'}</h3>
      <p>{zh?'收盤 60 ÷ 基準估值 100，折價 40%。估值來自每股盈餘 5 × 20 倍。若倍數降至 15，估值只剩 75，折價 20%，就不再入選。':'Close 60 vs. EPS 5 × 20 = 100 gives a 40% discount. At 15×, value falls to 75 and the 20% discount misses the screen.'}</p></>:
     demo==='holding'?<><h3>{zh?'範例公司 B · 10 股':'Example B · 10 shares'}</h3><p>{zh?'每股成本 NT$50、收盤 NT$55。市值 NT$550，未計費稅的未實現損益 +NT$50。尚無估值，暫停價格提醒。':'Unit cost NT$50, close NT$55, value NT$550. Unrealized gain NT$50 before costs. Alerts paused without a valuation.'}</p></>:
     <><button type="button" className="btn" aria-pressed={exampleFollow} onClick={()=>setExampleFollow(!exampleFollow)}>{exampleFollow?(zh?'取消範例追蹤':'Unfollow example'):(zh?'追蹤範例公司 C':'Follow example C')}</button>
     {exampleFollow&&<p role="status">{zh?'已追蹤範例 C · 近七日有 1 筆財報公告，營業利益率由 10% 升至 12%。':'Following C · one filing in seven days. Operating margin rose from 10% to 12%.'}</p>}</>}
     <a href={cancel}>{zh?'回原頁':'Return'}</a>
    </div>}
   </section>:<>   <div className="auth-divider">QuantPath Labs</div><button className="btn" type="button" disabled={busy} onClick={()=>startDemo()}>{t('auth.demo')}</button><p className="small muted">{t('auth.demoHint')}</p>
   </>}
   <div className="qp-language">
   <WorkspaceLanguagePicker locale={locale} onChange={setLocale} label={t('auth.language')}/>
   <p className="auth-note">{t('auth.scope')}</p></div>
  </div></main>
 </div>;
}
