import {readDeadline} from './read-deadline';
import {loginHref} from './return-path.mjs';
import {useEffect,useState} from 'react';
import {readMemberAccess} from './member-access.mjs';
import {publicWords} from './public-locale-copy.mjs';
import {workspaceHref} from './workspace-locale.mjs';
export function useMemberAccess(enabled=true){
 const [state,setState]=useState<any>({status:'loading',access:null}),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!enabled){setState({status:'demo',access:null});return}
  let live=true,controller:AbortController|undefined,expiry:ReturnType<typeof setTimeout>;
  async function refresh(){
   controller?.abort();
   const ac=new AbortController();
   controller=ac;
   setState((previous:any)=>previous.status==='ready'&&(!previous.access.periodEnd||Date.parse(previous.access.periodEnd)>Date.now())
    ?previous:{status:'loading',access:null});
   try{
    const result=await readMemberAccess(await fetch('/api/membership',{
     signal:readDeadline(ac.signal),credentials:'same-origin',cache:'no-store'
    }));
    if(!live||ac.signal.aborted)return;
    clearTimeout(expiry);
    setState(result);
    if(result.access?.periodEnd)expiry=setTimeout(refresh,Math.min(2147483647,Math.max(50,Date.parse(result.access.periodEnd)-Date.now()+25)));
   }catch(error){
    if(live&&!ac.signal.aborted)setState({status:'error',access:null,expired:error instanceof Error&&error.name==='ExpiredMembership'});
   }
  }
  const focus=()=>{if(document.visibilityState==='visible')void refresh()};
  void refresh();
  const interval=setInterval(focus,60000);
  window.addEventListener('focus',focus);
  document.addEventListener('visibilitychange',focus);
  return ()=>{
   live=false;controller?.abort();clearTimeout(expiry);clearInterval(interval);
   window.removeEventListener('focus',focus);
   document.removeEventListener('visibilitychange',focus);
  };
 },[enabled,attempt]);
 return {...state,retry:()=>setAttempt(n=>n+1)};
}
export function PublicMemberAccess({locale,path}:{locale:string;path:string}){
 const m=useMemberAccess(),t=publicWords(locale),[search,setSearch]=useState('');
 useEffect(()=>{const read=()=>setSearch(window.location.search);read();window.addEventListener('qpl-search-change',read);return()=>window.removeEventListener('qpl-search-change',read)},[]);
 const accessLabel=t('Member access','會員入口');
 const links=m.status==='loading'?<span role="status">{t('Checking membership…','確認會員中…')}</span>:m.status==='ready'?<>
  <a className="btn" href={workspaceHref(locale,'dashboard')}>{t('My dashboard','我的投資總覽')} ↗</a>
  <a href={workspaceHref(locale,'account')}>{m.access.plan==='free'?'Free':m.access.plan==='pro'?'Pro':'Research'} · {t('My membership','我的方案')}</a>
 </>:m.status==='error'?<>
  <span role="status">{m.expired?t('Access expired','權限已到期'):t('Access unconfirmed','權限待確認')}</span>
  <a className="btn" href={workspaceHref(locale,'account')}>{t('Check membership','查看會員狀態')}</a>
  <button className="text-link" onClick={m.retry}>{t('Retry','重試')}</button>
 </>:<>
  <a href={loginHref(locale,path,search)}>{t('Sign in','會員登入')}</a>
  <a className="btn" href={loginHref(locale,path,search,'signup')}>{t('Free account','免費建立帳號')} ↗</a>
 </>;
 return <>
  <div className="actions public-member-access public-member-access--desktop" role="group" aria-label={accessLabel}>{links}</div>
  <details className="public-account-menu">
   <summary>{t('Account','會員')} <span className="public-tools-arrow" aria-hidden="true">▾</span></summary>
   <div className="actions public-member-access" role="group" aria-label={accessLabel}>{links}</div>
  </details>
 </>;
}
