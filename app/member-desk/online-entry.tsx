import {readDeadline} from '../read-deadline';
import {useCallback,useEffect,useRef,useState} from 'react';
import {MemberDesk,type Snapshot} from './member-desk';
import {marketLinks} from './member-start.mjs';
import {workspaceHref} from '../workspace-locale.mjs';

export default function OnlineMemberEntry({email,logout}:{email:string;logout:()=>void}){
 const [data,setData]=useState<Snapshot|null>(null);
 const [state,setState]=useState<'loading'|'ready'|'failed'|'expired'>('loading');
 const current=useRef<AbortController|null>(null);
 const load=useCallback(async()=>{
  current.current?.abort();
  setState(previous=>previous==='failed'?'loading':previous);
  const request=new AbortController();
  current.current=request;
  const deny=()=>{setData(null);setState('expired');return false};
  try{
   const response=await fetch('/api/member-desk',{credentials:'same-origin',cache:'no-store',signal:readDeadline(request.signal)});
   if(request.signal.aborted)return false;
   if(response.status===401||response.status===403)return deny();
   if(!response.ok)throw Error('Unable to read member data');
   const next=await response.json();
   if(request.signal.aborted)return false;
   if(next.label!==email||!next.online||!next.enabled||next.plan!=='pro'||!next.namespace)return deny();
   if(!next.days?.length||!Array.isArray(next.research?.positions)||!Array.isArray(next.research?.batches)||!Array.isArray(next.watchlist)||
     !Array.isArray(next.events)||!Array.isArray(next.coverage))throw Error('Invalid research snapshot');
   setData(next);setState('ready');return true;
  }catch{
   if(!request.signal.aborted){setData(null);setState('failed')}
   return false;
  }
 },[email]);
 useEffect(()=>{
  const refresh=()=>{if(document.visibilityState==='visible')void load()};
  const restore=(event:PageTransitionEvent)=>{if(event.persisted)location.reload()};
  const hide=()=>{current.current?.abort();setData(null)};
  void load();
  const interval=window.setInterval(refresh,300000);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',restore);
  window.addEventListener('pagehide',hide);
  return ()=>{
   current.current?.abort();window.clearInterval(interval);
   document.removeEventListener('visibilitychange',refresh);
   window.removeEventListener('pageshow',restore);
   window.removeEventListener('pagehide',hide);
  };
 },[load]);
 if(state==='expired')return <main className="empty-state" role="alert">登入或會員狀態已變更。<button className="btn" onClick={()=>location.reload()}>重新確認帳號</button></main>;
 if(!data)return <main className="empty-state" role="status">{state==='failed'?<>
  <p>暫時無法確認會員資料，請稍後重試。</p>
  <button className="btn" onClick={()=>void load()}>重新讀取</button>
  <a className="btn" href="/zh-hant/reports/">研究報告</a>
  <a className="btn" href={marketLinks('TW',undefined).low}>台股選股</a>
  <a className="btn" href={marketLinks('US',undefined).low}>美股選股</a>
  <a className="btn" href={workspaceHref('zh-hant','dashboard','classic=1')}>開啟原工作台</a>
 </>:'正在整理你的持倉與研究資料…'}</main>;
 return <>
  <MemberDesk key={data.namespace} data={data} reload={load} logout={logout}/>
 </>;
}
