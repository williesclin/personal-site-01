import {useMemo,useState,useEffect,type ComponentType,type ReactNode} from 'react';
import {ArrowRight,ArrowUpRight,Bookmark,BookmarkCheck,ChevronRight,Database,Info,RefreshCw,Search} from 'lucide-react';
import {workspaceHref} from '../workspace-locale.mjs';
import {localDate,profiles,researchLocation} from './model.mjs';
import {computeResearch,actions,fmt,gap,source,nextReview,planningLine} from './research.mjs';
import type {Snapshot} from './member-desk';
import './research-view.css';
import {Briefing,OneShare,PriceBands,PositionHistory} from './action-panel';
import {Overview,PositionRows,PositionDetail,EditCosts,readLedger,type Price} from './positions';
import {savePrices,units} from './inventory.mjs';

export type DailySource={syncedAt:string;batches:{day:string;marketSessions:{US:string;TW:string};run:{savedAt:string};listings:unknown[]}[];positions:{market:string;symbol:string;quantity:number;unitCost:number|null}[];inventory?:Record<string,{market:string;symbol:string;quantity:number;unitCost:number|null}[]>};
type Props={data:Snapshot;page:string;day:string;storageKey:string;notes:Record<string,string>;saveNote:(date:string,note:string)=>void;reload:()=>Promise<boolean>;Dialog:ComponentType<{close:()=>void;title:string;children:ReactNode}>};
type Report=ReturnType<typeof computeResearch>[number];
type Row=Report['picks'][number];
const groups=Object.keys(actions) as Array<keyof typeof actions>;
const dayNow=()=>new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeZone:'Asia/Taipei'}).format(new Date());
const clock=(stamp:string)=>new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Taipei'}).format(new Date(stamp));
const percentChange=(n:number|null)=>n===null?'無比較':Math.abs(n)<.05?'持平':(n>0?'+':'−')+Math.abs(n).toFixed(1)+' 個百分點';
const money=(x:Row,n:number)=>n==null?'—':(x.market==='TW'?'NT$':'$')+fmt(n);
const shortDay=(day:string)=>day?localDate(day):'待補';
function route(page:string,filter='',day=''){
 const q=new URLSearchParams();
 if(filter)q.set('group',filter);
 if(day)q.set('asOf',day);
 return workspaceHref('zh-hant',page,q);
}
export function readResearchConfig(key:string):{threshold:number;follow:string[]}{
 try{const s=JSON.parse(localStorage.getItem(key+'-research')||'{}');return {threshold:[10,20,30].includes(s.threshold)?s.threshold:30,follow:Array.isArray(s.follow)?s.follow.filter((x:unknown)=>typeof x==='string'&&/^(US|TW):[A-Z0-9.-]{1,12}$/.test(x)):[]}}
 catch{return {threshold:30,follow:[]}}
}
function rankNote(x:Row){
 return x.streak>1?'連續 '+x.streak+' 天':x.change==='無前日比較'?'前日缺資料':x.change;
}
function ActionTag({action}:{action:keyof typeof actions}){
 return <span className={'rv-tag '+action}>{actions[action]}</span>
}
function Stats({x,own,edit}:{x:Row;own:boolean;edit?:()=>void}){
 const m=x.model;
 return <>
  <div className="rv-detail-head"><div><strong>{x.symbol}</strong>{x.owned&&<span className="rv-owned">{units(x.quantity)} 股</span>}</div>
    {own||!x.c?<ActionTag action={x.action}/>:<span className="rv-discount">{gap(x.c.discount)}</span>}</div>
  <div className="rv-caption">{profiles.get(x.symbol)?.name||x.market+' · '+(x.fund?'ETF':'股票')}　｜　{shortDay(x.session)} 收盤 {money(x,x.close)}</div>
  {x.owned&&<>
   <OneShare key={x.day+x.id} x={x}/>
   <PositionDetail x={x} edit={edit}/>
   {x.c&&<PriceBands x={x}/>}
  </>}
  {!x.owned&&x.c&&<p><b>下次核對　</b>{nextReview(x)}</p>}
  {x.c?<details open={!x.owned} className="ag-more"><summary>估值依據與假設</summary>
   <div className="rv-cases">{['bear','base','bull'].map((k,i)=><div key={k}><span>{['保守情境','基準情境','樂觀情境'][i]}</span><b>{money(x,m.scenarios[k])}</b></div>)}</div>
   <p>收盤相較基準情境{gap(x.c.discount)}，相較保守情境{gap(x.c.downsideCase)}。</p>
   {Number.isFinite(m.multiple)&&Number.isFinite(m.growth)&&<p className="rv-caption">模型假設一年後每股盈餘成長 {(100*m.growth).toFixed(1)}%，套用 {m.multiple.toFixed(1)} 倍本益比。若盈餘或倍數下修，估值也會下降。</p>}
   {x.streak>0&&<p className="rv-callout">近 7 天內連續入選 {x.streak} 天，涵蓋 {x.sessions} 個不同收盤日。</p>}
  </details>:!x.owned&&<p className="rv-callout">{x.why}。{x.fund?'此區間不代表基金內在價值。':'補齊資料前，暫不判斷高低估。'}</p>}
  {x.owned&&<PositionHistory x={x}/>}
  {!own&&!x.fund&&<><h3>每日折價紀錄</h3>
  <div className="rv-past">{x.history.map(h=><div key={h.day}><span>{localDate(h.day)}</span><em>收盤 {shortDay(h.session)}</em><b>{gap(h.discount)}</b></div>)}</div></>}
  {m?.filingDate&&<p className="rv-caption">財報來源日 {m.filingDate} {source(m.proof)&&<a className="md-link" href={source(m.proof)} rel="noreferrer" target="_blank">核對 SEC 文件 <ArrowUpRight/></a>}</p>}
 </>;
}
function DailyStrip({r}:{r:Report}){
 return <section className="rv-strip md-panel">
   <a href={route('discount','',r.day)}><span>低估候選 · 折價至少 {r.threshold}%</span><strong>{r.picks.length} 檔</strong><ChevronRight/></a>
   <a href={route('positions','',r.day)}><span>當日庫存</span><strong>{r.knownInventory?'評估加碼 '+r.groups.add.length+' · 評估減碼 '+r.groups.reduce.length:'無庫存快照'}</strong><ChevronRight/></a>
 </section>
}
export function ResearchView({data,page,day,storageKey,notes,saveNote,reload,Dialog}:Props){
 const cacheKey=storageKey+'-research';
 const [config,setConfig]=useState(()=>readResearchConfig(storageKey));
 const [ledger,setLedger]=useState(()=>readLedger(storageKey));
 const [message,setMessage]=useState('');
 const [error,setError]=useState(false);
 const [query,setQuery]=useState('');
 const [boardDay,setBoardDay]=useState('');
 const [modal,setModal]=useState('');
 const [busy,setBusy]=useState(false);
 const src=data.research;
 const history=useMemo(()=>src?computeResearch(src,config.threshold,config.follow,ledger):[],[src,config,ledger]);
 const [filter,setFilter]=useState(()=>new URLSearchParams(location.search).get('group')||'all');
 const [date,setDate]=useState(()=>new URLSearchParams(location.search).get('asOf')||'');
 const home=page==='dashboard',own=page==='positions',daily=page==='daily-action';
 useEffect(()=>{
   const q=new URLSearchParams(location.search);
   setBoardDay('');setFilter(q.get('group')||'all');setDate(q.get('asOf')||'');setQuery('');setModal('');setMessage('');
 },[page]);
 if(!src||!history.length)return <div className="md-panel rv-empty">尚未同步會員估值資料。<button className="md-link" onClick={reload}>重新讀取</button></div>;
 const r=history.find(t=>t.day===(daily?day:home?'':date))??history[0];
 if(daily)return r.day===day?<DailyStrip r={r}/>:null;
 const {threshold,follow}=config;
 const active=clock(src.syncedAt);
 const top=history[0];
 function selectList(nextDate:string,nextGroup:string){
  const dayParam=nextDate===top.day?'':nextDate;
  window.history.replaceState(window.history.state,'',researchLocation(location.href,dayParam,nextGroup));
  setDate(dayParam);setFilter(nextGroup);setModal('');setMessage('');
 }
 const latest=r.day===top.day&&(!data.online||r.day===data.days[0].day);
 const previousChange=history.find(h=>h.day<r.day&&(h.updates.length||h.removed.length));
 const board=history.find(h=>h.day===boardDay)||top;
 const fromBoard=modal.startsWith('board/');
 const openedDay=fromBoard?board.day:r.day;
 const positionView=own||fromBoard;
 const priceId=modal.startsWith('edit/')?modal.slice(5):'';
 const editRow=priceId?r.holdings.find(x=>x.id===priceId):undefined;
 const saveCosts=(updates:Price[])=>{
  try{
   const next=savePrices(ledger,updates);
   localStorage.setItem(storageKey+'-basis',JSON.stringify(next));
   setLedger(next);setModal('');setMessage('已更新 '+updates.length+' 檔本機均價。');
   return true;
  }catch{return false}
 };
 const edit=(id:string)=>{setMessage('');setModal('edit/'+id)};
 const stale=top.day!==dayNow();
 const today=stale?'最新':'今日';
 const batches=r.day===top.day?'':r.day;
 const title=home?today+'研究總覽':own?'我的持倉行動':'低估候選';
 const prevAvailable=r.hasPrevious;
 const other=r.picks.length-r.continued-r.added;
 const extraUpdates=r.updates.length>r.changed.length;
 const badges=[['all','全部'],...(own?[['changes','行動有變'],...(extraUpdates?[['updated','所有變化']]:[]),...groups.map(k=>[k,actions[k]])]:[['owned','已持有'],['outside','未持有'],['new','新入選'],['again','持續入選']]),['tracked','追蹤中']];
 const all=own?r.holdings:r.picks;
 function matches(x:Row,f:string){
   if(f==='tracked')return follow.includes(x.id);
   if(own)return f==='changes'?x.diff.changed:f==='updated'?r.updates.includes(x):f==='all'||x.action===f;
   if(f==='outside')return !x.owned;
   if(f==='owned')return x.owned;
   if(f==='new')return x.change==='新入選';
   if(f==='again')return x.change==='持續';
   return true;
 }
 const selected=own&&filter==='updated'&&!extraUpdates?'changes':badges.some(([k])=>k===filter)?filter:'all';
 const showTracked=!own&&selected==='tracked';
 const shown=(showTracked?r.tracked:all).filter(x=>matches(x,selected)&&[x.symbol,profiles.get(x.symbol)?.name,profiles.get(x.symbol)?.aliases].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const focus=fromBoard?board.holdings.find(x=>x.id===modal.slice(6)):all.find(x=>x.id===modal)||r.tracked.find(x=>x.id===modal);
 const line=focus?planningLine(focus):'';
 const savedNote=notes[openedDay]||'';
 const appended=[savedNote,line].filter(Boolean).join('\n');
 const holdReview=r.groups.add.length+r.groups.reduce.length;
 const storeConfig=(next:typeof config)=>{
   setConfig(next);
   try{localStorage.setItem(cacheKey,JSON.stringify(next));setError(false)}catch{setError(true)}
 };
 const toggle=(id:string)=>storeConfig({...config,follow:follow.includes(id)?follow.filter((x:string)=>x!==id):[...follow,id]});
 const note=(data.online&&r.holdings.some(x=>x.market==='TW')?'歷史庫存只有美股，台股不列入變化。':'')+(r.sameSession?'美股沿用 '+shortDay(r.marketSessions.US)+' 收盤，與前一天相同。':'');
 const sessionInfo='美股收盤 '+shortDay(r.marketSessions.US)+' · 台股收盤 '+shortDay(r.marketSessions.TW);
 const counts=<span>{prevAvailable?'新入選 '+r.added+' · 持續 '+r.continued+(other?' · 前日缺資料 '+other:''):'沒有前一天的資料可比較'}</span>;
 return <div className="rv">
   <div className="md-pagehead"><div><div className="md-kicker">{home?'MEMBER OVERVIEW':own?'PORTFOLIO REVIEW':'VALUE SCREEN'}</div>
     <h1>{title}</h1></div>
     <button className="rv-sync" onClick={()=>{setMessage('');setModal('sync')}}><Database/>{localDate(top.day)} · {data.online?'更新':'本機同步'} {active.slice(-5)}<ChevronRight/></button>
   </div>
   {stale&&<div className="rv-callout">上次資料停在 {top.day}，尚未取得今天的估值。{data.online?'以下為最近一期研究紀錄，請核對資料日期。':'每日排程為台北時間 18:30，先顯示最近一次成功匯入的結果。'}</div>}
   {error&&<p role="alert">本機儲存失敗，設定僅在這次瀏覽有效。</p>}
   {home?<>
   <Briefing r={board} top={top} last={previousChange} select={setBoardDay}
      open={x=>setModal('board/'+x.id)} link={route('positions',board.updates.length?'updated':'',board.day===top.day?'':board.day)}/>
   <div className="rv-pair">
    <section className="rv-lead">
     <div className="rv-row"><h2>哪些股票可能低估？</h2><a href={route('discount')}>看全部 <ArrowRight/></a></div>
     <div className="rv-total"><strong>{r.picks.length}</strong>檔 <span>基準折價至少 {threshold}%</span>{counts}</div>
     <div className="rv-ranked">
      {r.picks.slice(0,3).map(x=><button key={x.id} onClick={()=>setModal(x.id)}><span>{x.symbol}{x.owned&&<small>持有</small>}</span><em>{rankNote(x)}</em><b>{gap(x.c.discount)}</b><ChevronRight/></button>)}
      {!r.picks.length&&<p>{r.screened.comparable?'目前沒有達到門檻的股票。':'目前沒有可比的估值。'}</p>}
     </div>
     <div className="rv-note">共 {r.screened.comparable} 檔個股可比。{note||'折價是模型差距，不代表未來報酬。'}</div>
    </section>
    <section className="md-panel rv-actions">
     <div className="rv-row"><h2>我的持倉 <small>{r.holdings.length} 檔</small></h2><a className="md-link" href={route('positions')}>全部行動 <ArrowRight/></a></div>
     <div className="rv-sub">{localDate(r.day)} · {holdReview} 檔達到價格提醒線</div>
     {groups.map(k=><a className="rv-group" key={k} href={route('positions',k)}><ActionTag action={k}/><span>{r.groups[k].slice(0,3).map(x=>x.symbol).join('、')}{r.groups[k].length>3?' 等':''}</span><b>{r.groups[k].length} 檔</b><ChevronRight/></a>)}
    </section>
   </div>
   <div className="rv-metadata"><span>{sessionInfo}　·　估值及複核提示供研究，不代表買賣建議。</span><button onClick={()=>setModal('method')}><Info/>計算依據</button></div>
   {!!r.tracked.length&&<a className="md-panel rv-resume" href={route('discount','tracked')}>
    <BookmarkCheck/><b>繼續追蹤 {r.tracked.length} 檔</b><span>{r.tracked.slice(0,4).map(x=>x.symbol).join('、')}{r.tracked.length>4?' 等':''}</span>
    <span>{r.tracked.filter(x=>x.streak>0).length} 檔符合低估門檻</span><ChevronRight/>
   </a>}
   </>:<>
   {own&&<Overview r={r} latest={latest} reset={()=>{selectList('','all');setQuery('')}} previousChange={previousChange} edit={()=>{setMessage('');setModal('bulk')}} showChanges={d=>{selectList(d,'updated');setQuery('')}}/>}
   {own&&message&&modal!=='sync'&&<div className="rv-callout" role="status">{message}</div>}
   <section className="md-panel rv-list">
    <div className="rv-tools"><label>研究日<select aria-label="研究日" value={r.day} onChange={e=>{selectList(e.target.value,selected)}}>{history.map(t=><option key={t.day} value={t.day}>{t.day}</option>)}</select></label>
    {!own&&<label>最低折價<select aria-label="最低折價" value={threshold} onChange={e=>storeConfig({...config,threshold:Number(e.target.value)})}>{[10,20,30].map(t=><option key={t} value={t}>{t}%</option>)}</select></label>}
    <label className="md-search"><Search/><input type="search" placeholder="搜尋代號或名稱" aria-label="搜尋代號或名稱" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    <div className="rv-summary">
     <b>{own?r.knownInventory?r.hasPriorInventory&&!r.updates.length&&!r.removed.length?'與 '+shortDay(r.previousDay)+' 相比，'+r.holdings.length+' 檔都沒有新變化。':r.holdings.length+' 檔持倉，'+holdReview+' 檔達到價格提醒線。':'缺少這天的庫存快照。':r.screened.comparable+' 檔可比個股，'+r.picks.length+' 檔達標。'}</b>
     {!own&&counts}<span>{note}</span>
     <button className="md-link" onClick={()=>setModal('method')}>計算依據 <Info/></button>
    </div>
    <div className={'md-filter'+(own?' iv-filter':'')}>{badges.map(([k,name])=><button key={k} aria-pressed={selected===k} onClick={()=>selectList(date,k)}>{name} {k==='tracked'&&!own?r.tracked.length:all.filter(i=>matches(i,k)).length}</button>)}</div>
    {showTracked&&<div className="rv-legend">追蹤中的標的會持續保留，也包含未達門檻或暫缺資料的標的。</div>}
    {own?<PositionRows rows={shown} latest={latest} follow={follow} detail={setModal} edit={edit} toggle={toggle}/>:<>
    <div className="rv-line rv-labels"><span>標的</span><span>收盤價</span><span>模型基準</span><span>基準折價</span><span>{showTracked?'入選狀態':'連續入選'}</span><span>追蹤</span></div>
    {shown.map(x=><div className="rv-entry" key={x.id}>
      <button className="rv-line" onClick={()=>setModal(x.id)} aria-label={'檢視 '+x.symbol+' 依據'}>
        <span className="rv-symbol">{x.symbol}{x.owned&&<small className="rv-owned">持有</small>}</span>
        <span className="rv-price"><small>收盤 </small>{money(x,x.close)}</span>
        <span className="rv-type"><small>基準 </small>{money(x,x.c?.base)}</span>
        <span className="rv-reason">{x.fund?'不適用':<b className={x.streak?'rv-discount':''}>{gap(x.c?.discount)}</b>}</span>
        <span className="rv-streak">{rankNote(x)}
          <em>{percentChange(x.delta)}</em>
        </span>
      </button>
      <button className="md-icon rv-follow" aria-pressed={follow.includes(x.id)} aria-label={(follow.includes(x.id)?'取消追蹤 ':'追蹤 ')+x.symbol} onClick={()=>toggle(x.id)}>{follow.includes(x.id)?<BookmarkCheck/>:<Bookmark/>}</button>
    </div>)}
    </>}
    {!shown.length&&<div className="rv-empty">{query.trim()?'沒有符合搜尋條件的標的。':selected==='updated'?'沒有需要另列的變化。':selected==='changes'?r.hasPriorInventory?'當日持倉的行動及階段與前一天相同。':'前日庫存不足，無法比較。':selected==='new'?'沒有可確認的新入選標的。':selected==='tracked'?'按書籤即可追蹤目前清單中的標的。':'沒有符合條件的標的。'} <button className="md-link" onClick={()=>{setQuery('');selectList(date,'all')}}>查看全部</button></div>}
    <div className="rv-legend">{sessionInfo}。{own?'占比依同幣別持倉市值計算，不含現金。點均價可補成本。':'共檢查 '+r.screened.total+' 檔個股，'+r.screened.pending+' 檔缺少可比條件；ETF 不列入。'} 點選任一列查看價格和模型依據。</div>
   </section>
   {!own&&r.dropped.length>0&&<div className="rv-legend">前一日入選、本日未列入　{r.dropped.map(x=>x.symbol+(x.comparable?'（未達門檻）':'（待補資料）')).join('、')}</div>}
   <section className="rv-metadata"><span>追蹤標記存在本機。折價與持倉行動使用不同門檻。</span>
    <a className="md-link" href={route(own?'discount':'positions','',batches)}>{own?'看低估候選':'看持倉行動'} <ArrowRight/></a></section>
   </>}
   {own&&latest&&(modal==='bulk'||editRow)&&<Dialog title={editRow?editRow.symbol+' · 每股均價':'批次貼上成本'} close={()=>setModal('')}>
    <EditCosts key={top.day+modal} x={editRow} r={r} save={saveCosts} cancel={()=>setModal('')}/>
   </Dialog>}
   {focus&&<Dialog title={positionView?shortDay(openedDay)+' · 行動說明與試算':showTracked?'追蹤明細':'低估候選依據'} close={()=>setModal('')}>
     <Stats x={focus} own={positionView} edit={own&&latest?()=>edit(focus.id):undefined}/>
     {data.days.some(d=>d.day===openedDay)&&<div className="rv-plan">{savedNote.includes(line)?
       <a className="md-link" href={workspaceHref('zh-hant','daily-action',new URLSearchParams({editionDay:openedDay}))} onClick={()=>setModal('')}>已記下 {focus.symbol}，查看 {shortDay(openedDay)} 筆記 <ArrowRight/></a>:
       appended.length>600?'當日筆記空間不足，請先整理筆記。':
       <button className="md-link" onClick={()=>saveNote(openedDay,appended)}>將 {focus.symbol} 試算重點加入 {shortDay(openedDay)} 筆記</button>}</div>}
     <div className="md-actions">{focus.owned&&!own&&<a className="md-link" href={route('positions',focus.action,openedDay===top.day?'':openedDay)}>看同類持倉 <ArrowUpRight/></a>}<button className="md-btn solid" onClick={()=>toggle(focus.id)}>{follow.includes(focus.id)?'取消追蹤':'加入本機追蹤'}</button></div>
   </Dialog>}
   {modal==='method'&&<Dialog title="如何判讀這兩份清單" close={()=>setModal('')}>
     <h3>低估候選</h3>
     <p>折價＝（基準估值 − 收盤價）÷ 基準估值。基準估值採一年遠期每股盈餘乘以假設本益比，門檻為 {threshold}%。折價越大，越需要核對模型假設。</p>
     <p>本批有 {r.screened.comparable} 檔可比較的股票，{r.screened.pending} 檔待補資料。無法核對收盤日、拆股口徑或估值的股票不參與排名。</p>
     <h3>持倉行動</h3>
     <p>收盤跌到加碼提醒線或更低時，檢查獲利能否支持估值。漲到減碼提醒線或更高時，檢查估值和配置。介於兩者之間就先觀察。價格提醒不會自動下單。ETF 只看區間。持倉占比為股數乘收盤價，除以同幣別全部持倉市值，不含現金。均價按同一標的股數加權，本機補填優先。單股試算把一股的金額同時加到或扣自該股和整體持倉市值。未實現損益用收盤價減均價再乘股數，未另計手續費、股息或匯率。</p>
     <h3>和昨天比較</h3><p>以台北日曆日計算最近七天的連續紀錄，允許同一收盤價重複入選。前一天缺少可比資料就標示缺資料，不算新進。持倉以兩天各自的庫存、估值和收盤日比較。分類、觸及階段或新持倉有變，會列入「行動有變」。股數及占比另列。切換折價門檻只影響低估候選。</p>
   </Dialog>}
   {modal==='sync'&&<Dialog title="資料庫同步紀錄" close={()=>{setModal('');setMessage('')}}>
     <p>{data.online?'從目前登入的 Pro 帳號讀取估值與持倉。':'會員估值與持倉已匯入這台 Mac 的 SQLite。'}以下時間皆為台北時間。</p>
     <div className="rv-past">{[[data.online?'最近讀取':'最近匯入',active],['估值批次',clock(top.run.savedAt)],['自選申報快照',data.asOf],['持倉',top.holdings.length+' 檔 · 含股數與可用均價'],['每日資料',history.length+' 天 · '+top.screened.comparable+' 檔個股可比']].map(([k,t])=><div key={k}><span>{k}</span><b>{t}</b></div>)}</div>
     <p className="rv-caption">{data.online?'開啟會員頁、回到前景及前景每 5 分鐘更新一次。重新讀取不會改動持倉。歷史股數來自美股日誌。':'每天 18:30（台北時間）由這台 Mac 的 Codex 唯讀同步雲端資料，須開機、連網並可使用連接器。頁面在前景每 5 分鐘重讀 SQLite。下方按鈕只讀取本機資料，不會修改帳號。'}</p>
     <button className="md-btn solid" disabled={busy} onClick={async()=>{setBusy(true);const ok=await reload();setMessage(ok?'已重新讀取資料。':'讀取失敗，保留上次結果。');setBusy(false)}}><RefreshCw/>{data.online?'重新讀取會員資料':'重新讀取本機資料'}</button>
     <p role="status">{message}</p>
   </Dialog>}
  </div>
}
