'use client';
import {useEffect,useState} from 'react';
import './research-warehouse-status.css';

export function ResearchWarehouseStatus({locale}:{locale:string}){
 const zh=locale==='zh-hant',t=(en:string,cn:string)=>zh?cn:en;
 const [data,setData]=useState<any>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=async()=>{
  const r=await fetch('/api/research-warehouse-status',{cache:'no-store'}),d=await r.json();
  if(!r.ok)throw Error(d.error||'Load failed');
  setData(d);
 };
 async function refresh(sync=false){
  if(busy)return;setBusy(true);setError('');
  try{
   if(sync){
    const r=await fetch('/api/research-warehouse-sync',{method:'POST'});
    if(!r.ok)throw Error((await r.json()).error||'Sync failed');
   }
   await load();
  }catch(e:any){setError(e.message||'Load failed')}finally{setBusy(false)}
 }
 useEffect(()=>{void refresh()},[]);
 const rows:any[]=data?.datasets??[],snap=data?.financialCoverage;
 const fin=rows.filter(r=>r.domain==='fundamental'),market=rows.find(r=>r.dataset_key==='market_prices');
 const stamp=fin.find(r=>r.dataset_key==='fundamental_quarter')?.last_retrieved_at;
 const fmt=(v?:string)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat(zh?'zh-TW':'en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Taipei'}).format(new Date(v)):'—';
 const metrics=[['revenue',t('Revenue','營收')],['operatingCashFlow',t('Operating cash flow','營業現金流')],['operatingIncome',t('Operating income','營業利益')],['capitalExpenditure',t('PP&E purchases','設備支出')]];
 const aligned=snap&&fin.length===3&&fin.every(r=>r.status==='ready'&&r.notes?.quarterlySha256&&Date.parse(r.last_retrieved_at)===Date.parse(snap.retrievedAt));
 return <section className="panel">
  <div className="panel-head"><h2>{t('Research warehouse','研究資料庫')}</h2>
   <button className="btn" type="button" disabled={busy} onClick={()=>void refresh()}>{busy?t('Checking…','檢查中…'):t('Refresh','更新狀態')}</button>
  </div>
  <div className="panel-body" aria-busy={busy}>
   {error&&<div className="error-message" role="alert">{error}</div>}
   {!data&&!error&&<p role="status">{t('Loading…','載入中…')}</p>}
   {data&&<>
    <div className="qpl-health">
     <section>
      <h3>{t('Eight-quarter coverage','連續八季覆蓋率')}</h3>
      {snap?<><small>{t('Site snapshot','網站快照')} · {snap.asOf}</small>
       {metrics.map(([key,label])=><div className="qpl-bar" key={key}>
        <span>{label}</span><progress aria-label={label} value={snap.counts[key]} max={snap.n}/><b>{snap.counts[key]} / {snap.n}</b>
       </div>)}
       <div className="qpl-split" aria-hidden="true">{[snap.comparable,snap.alternate,snap.unresolved].map((n,i)=><i key={i} style={{flex:n}}/>)}</div>
       <div className="qpl-key"><span>{t('Comparable','同口徑')} <b>{snap.comparable}</b></span><span>{t('Other basis','其他口徑')} <b>{snap.alternate}</b></span><span>{t('Open gaps','待補')} <b>{snap.unresolved}</b></span></div>
       {snap.stale>0&&<p>{t('Latest period over 155 days old','最新財期已逾 155 天')} · {snap.stale}</p>}
      </>:<p>{t('Coverage unavailable','覆蓋率待核對')}</p>}
     </section>
     <section>
      <h3>{t('Stored data','資料庫寫入狀況')}</h3>
      {data.warehouseRead!=='available'?<div role="status">
       <p><strong>{data.warehouseRead==='unconfigured'?t('Warehouse connection not configured','網站尚未設定研究庫連線'):t('Warehouse read unavailable','暫時無法讀取研究庫')}</strong></p>
       <small>{t('Coverage uses the site snapshot. Database counts and prices are unavailable.','覆蓋率取自網站快照。資料庫筆數及行情狀態暫時無法確認。')}</small>
      </div>:<>
      <small>{t('Latest quarterly retrieval · Taipei','季報擷取時間 · 台北')} {fmt(stamp)}</small>
      <div className="qpl-tile"><span>{t('Financial facts in release','本批財報數值')}</span><strong>{fin.length===3?fin.reduce((a,r)=>a+Number(r.record_count),0).toLocaleString():'—'}</strong></div>
      <small>{aligned?t('Site and warehouse timestamps match','網站與資料庫時間一致'):t('Release alignment pending','網站與資料庫版本待核對')}</small>
      <div className="qpl-tile"><span>{t('Warehouse price rows','研究庫行情筆數')}</span><strong>{market?Number(market.record_count).toLocaleString():'—'}</strong></div>
      <small>{market?.rights_status==='review_required'?t('Usage rights pending. Price signals withheld.','授權待確認，暫不顯示價格訊號。'):t('Row count includes all price types.','此筆數含各類行情。')}</small>
      </>}
     </section>
    </div>
    {data.warehouseRead==='available'&&<details className="qpl-datasets"><summary>{t('Dataset details','各資料集明細')} · {rows.length}</summary>
     <div className="table-wrap"><table className="data-table"><thead><tr>
      {[t('Domain','分類'),t('Dataset','資料集'),t('Status','狀態'),t('Rows','筆數'),t('Coverage','範圍'),t('Rights','使用權')].map(k=><th key={k}>{k}</th>)}
     </tr></thead><tbody>{rows.map(r=><tr key={r.dataset_key}><td>{r.domain}</td><td><strong>{r.dataset_key}</strong><small>{fmt(r.last_retrieved_at)}</small></td><td>{r.status}</td><td>{Number(r.record_count).toLocaleString()}</td><td>{r.coverage_start||'—'} → {r.coverage_end||'—'}</td><td>{r.rights_status||'—'}</td></tr>)}</tbody></table></div>
     <button className="btn" type="button" disabled={busy} onClick={()=>void refresh(true)}>{t('Sync other datasets','同步其他資料集')}</button>
     {data.runs?.[0]&&<small> {fmt(data.runs[0].completed_at)} · {data.runs[0].status} · {Number(data.runs[0].record_count).toLocaleString()} {t('rows','筆')}</small>}
    </details>}
   </>}
  </div>
 </section>;
}
