import {useEffect,useState} from 'react';
import {MemberDesk,type Snapshot} from './member-desk';

export function LocalMemberEntry() {
  const [data,setData]=useState<Snapshot|null>(null);
  const [failed,setFailed]=useState(false);
  async function load(signal?:AbortSignal){
    try {
      if(location.hostname!=='127.0.0.1') throw Error();
      const res=await fetch('/api/local-member',{cache:'no-store',credentials:'omit',headers:{'X-QPL-Preview':'1'},signal});
      if(!res.ok) throw Error();
      const d=await res.json();
      if(!d.enabled||!['pro','research'].includes(d.plan)||!d.days?.length||!d.namespace||
        !Array.isArray(d.events)||!Array.isArray(d.watchlist)||!Array.isArray(d.coverage)) throw Error();
      if(signal?.aborted)return false;
      setData(d);setFailed(false);return true;
    }catch{
      if(!signal?.aborted)setFailed(true);
      return false;
    }
  }
  useEffect(()=>{
    document.title='QuantPath Labs ｜ 本機會員預覽';
    const controller=new AbortController();
    const refresh=()=>{if(document.visibilityState==='visible')void load(controller.signal)};
    void load(controller.signal);
    const timer=window.setInterval(refresh,300000);
    document.addEventListener('visibilitychange',refresh);
    return ()=>{controller.abort();window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh)};
  },[]);
  if(!data)return <main className="empty-state" role="status">{failed?<>無法讀取會員快照。<button className="btn" onClick={()=>location.reload()}>重新載入</button></>:'正在整理本機研究資料…'}</main>;
  return <>{failed&&<div className="empty-state" role="alert">無法更新本機資料，仍顯示上次成功讀取的版本。</div>}
    <MemberDesk key={data.namespace} data={data} reload={()=>load()}/></>;
}
