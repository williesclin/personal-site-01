import {SelectionNavigation} from '../selection-navigation';
import {readResearchConfig} from './research-config.mjs';
export {readResearchConfig};
import {inputCoverage,actionUnavailable} from './input-coverage.mjs';
import {useMemo,useState,useEffect,useRef,type ComponentType,type ReactNode} from 'react';
import {ArrowRight,ArrowUpRight,Bookmark,BookmarkCheck,ChevronRight,Database,Info,RefreshCw,Search} from 'lucide-react';
import {workspaceHref} from '../workspace-locale.mjs';
import {localDate,profiles,researchLocation} from './model.mjs';
import {computeResearch,actions,fmt,gap,planningLine} from './research.mjs';
import type {Snapshot} from './member-desk';
import './research-view.css';
import {markets,marketName,marketDirectory} from '../world-listings.mjs';
import {MemberStart,PageControls} from './start-panel';
import {memberOverview,pageSlice} from './member-start.mjs';
import {Briefing,OneShare,PriceBands,PositionHistory} from './action-panel';
import {Overview,PositionRows,PositionDetail,EditCosts,readLedger,type Price} from './positions';
import {priceGuide,thesis} from './valuation-guide.mjs';
import {Valuation} from './valuation-panel';
import {savePrices,units,weight} from './inventory.mjs';

export type DailySource={syncedAt:string;batches:{day:string;marketSessions:{US:string;TW:string};run:{savedAt:string};listings:unknown[]}[];positions:{market:string;symbol:string;quantity:number;unitCost:number|null}[];inventory?:Record<string,{market:string;symbol:string;quantity:number;unitCost:number|null}[]>};
type Props={data:Snapshot;watched:number;unread:number;add:()=>void;page:string;day:string;storageKey:string;notes:Record<string,string>;saveNote:(date:string,note:string)=>void;reload:()=>Promise<boolean>;Dialog:ComponentType<{close:()=>void;title:string;children:ReactNode}>};
type Report=ReturnType<typeof computeResearch>[number];
type Row=Report['picks'][number];
const groups=Object.keys(actions) as Array<keyof typeof actions>;
const dayNow=()=>new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeZone:'Asia/Taipei'}).format(new Date());
const clock=(stamp:string)=>new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Taipei'}).format(new Date(stamp));
const money=(x:Row,n:number)=>n==null?'—':(x.market==='TW'?'NT$':'$')+fmt(n);
const shortDay=(day:string)=>day?localDate(day):'待補';
function route(page:string,filter='',day=''){
 const q=new URLSearchParams();
 if(filter)q.set('group',filter);
 if(day)q.set('asOf',day);
 return workspaceHref('zh-hant',page,q);
}
function rankNote(x:Row){
 return x.change==='持續'&&x.streak>1?'連續 '+x.streak+' 個收盤日':x.change==='無前日比較'?'前日缺資料':x.change;
}
function ActionTag({action}:{action:keyof typeof actions}){
 return <span className={'rv-tag '+action}>{actions[action]}</span>
}
function Stats({x,own,edit,threshold}:{x:Row;own:boolean;edit?:()=>void;threshold?:number}){
 return <>
  <div className="rv-detail-head"><div><strong>{x.symbol}</strong>{x.owned&&<span className="rv-owned">{units(x.quantity)} 股 · {weight(x.weight)}</span>}</div>
    {x.owned||!x.c?<span className={'rv-tag '+x.action}>{x.c?'基準 · ':''}{actions[x.action]}</span>:<span className="rv-discount">基準{gap(x.c.discount)}</span>}</div>
  <div className="rv-caption">{profiles.get(x.symbol)?.name||x.market+' · '+(x.classPending?'分類待核對':x.fund?'ETF':'股票')}　·　{shortDay(x.session)} 收盤 <b>{money(x,x.close)}</b>{x.owned&&x.c?' · 基準'+gap(x.c.discount):''}</div>
  <Valuation key={x.day+x.id} x={x} threshold={threshold}/>
  {x.owned&&<>
   {x.c&&<PriceBands x={x}/>}
   <details className="ag-more"><summary>我的持倉與成本</summary><PositionDetail x={x} edit={edit}/></details>
   <PositionHistory x={x}/>
   <OneShare key={x.day+x.id} x={x}/>
  </>}
  {!own&&!x.fund&&!x.classPending&&<details className="ag-more"><summary>每日折價紀錄{x.streak?' · 連續符合 '+x.streak+' 個收盤日':''}</summary>
   <div className="rv-past">{x.history.map(h=><div key={h.day}><span>{localDate(h.day)}</span><em>收盤 {shortDay(h.session)}</em><b>{gap(h.discount)}</b></div>)}</div>
  </details>}
 </>;
}
function DailyStrip({r,open}:{r:Report;open:(x:Row)=>void}){
 const coverage=inputCoverage(r);
 const highlights=(r.updates.length?r.updates:r.groups.add).filter(x=>x.action!=='pending').slice(0,3);
 return <section className="rv-strip md-panel">
   <div className="rv-highlights">
    <h2>{coverage.unverified?'持倉資料待補':r.updates.length?'持倉變化':r.hasPriorInventory&&!r.removed.length?'持倉行動延續前日':'持倉摘要'}</h2>
    {coverage.heldMissing&&<p>{coverage.detail}</p>}
    {highlights.map(x=><button key={x.id} onClick={()=>open(x)}><b>{x.symbol}</b><span>{actions[x.action]}　{priceGuide(x)?.summary}</span><em>{priceGuide(x)?.alternative||thesis(x).brief}</em><ChevronRight/></button>)}
    {r.removed.length>0&&<p>本日已無持倉　{r.removed.map(x=>x.symbol).join('、')}</p>}
   </div>
   <a href={route('discount','',r.day)}><span>低估候選 · 折價至少 {r.threshold}%</span><strong>{coverage.screening}</strong><ChevronRight/></a>
   <a href={route('positions','',r.day)}><span>當日庫存</span><strong>{coverage.heldMissing||!coverage.ready?coverage.action:r.knownInventory?'評估加碼 '+r.groups.add.length+' · 評估減碼 '+r.groups.reduce.length:'無庫存快照'}</strong><ChevronRight/></a>
 </section>
}
export function ResearchView({data,page,day,watched,unread,add,storageKey,notes,saveNote,reload,Dialog}:Props){
 const cacheKey=storageKey+'-research';
 const [config,setConfig]=useState(()=>readResearchConfig(storageKey));
 const [ledger,setLedger]=useState(()=>readLedger(storageKey));
 const [message,setMessage]=useState('');
 const [error,setError]=useState(false);
 const [query,setQuery]=useState('');
 const [boardDay,setBoardDay]=useState('');
 const [modal,setModal]=useState('');
 const [busy,setBusy]=useState(false);
 const readPage=()=>{
  const cursor=window.history.state?.qplList;
  return cursor?.owner===storageKey&&cursor?.url===location.href&&cursor?.threshold===config.threshold&&
   cursor?.day===(new URLSearchParams(location.search).get('asOf')||data.research?.batches[0]?.day)&&
   Number.isSafeInteger(cursor.page)&&cursor.page>0?cursor.page:1;
 };
 const [pageNumber,setPageNumber]=useState<number>(readPage);
 const listHeading=useRef<HTMLElement>(null);
 const src=data.research;
 const history=useMemo(()=>src?computeResearch(src,config.threshold,config.follow,ledger):[],[src,config,ledger]);
 const [filter,setFilter]=useState(()=>new URLSearchParams(location.search).get('group')||'all');
 const [date,setDate]=useState(()=>new URLSearchParams(location.search).get('asOf')||'');
 const home=page==='dashboard',own=page==='positions',daily=page==='daily-action';
 useEffect(()=>{
   const q=new URLSearchParams(location.search);
   setPageNumber(readPage());setBoardDay('');setFilter(q.get('group')||'all');setDate(q.get('asOf')||'');setQuery('');setModal('');setMessage('');
 },[page]);
 useEffect(()=>{
  if(!['positions','discount'].includes(page))return;
  const q=new URLSearchParams(location.search);
  if((q.get('asOf')||'')!==date||(q.get('group')||'all')!==filter)return;
  // Restore only this history entry, member and batch. Never persist the search text or rows.
  const cursor=query.trim()?null:{owner:storageKey,url:location.href,threshold:config.threshold,day:date||history[0]?.day,page:pageNumber};
  window.history.replaceState({...window.history.state,qplList:cursor},'',location.href);
 },[pageNumber,query,page,storageKey,date,filter,config.threshold,history]);
 const overview=memberOverview({source:src,report:history[0],day,today:dayNow()});
 const introCoverage=history[0]&&overview.current&&overview.holdings===history[0].holdings.length?inputCoverage(history[0]):null;
 const intro=<><MemberStart coverage={introCoverage?.heldMissing?introCoverage:null} reload={reload} overview={overview} day={day} batch={history[0]?.day} threshold={config.threshold}
   watched={watched} unread={unread} add={add}/>
   {data.online&&<nav className="world-member" aria-label="五市場股票目錄">
    <a href={marketDirectory('zh-hant')}>股票目錄</a>
    {markets.map(m=><a key={m} href={marketDirectory('zh-hant',m)}>{marketName('zh-hant',m)}</a>)}
   </nav>}</>;
 const holdingsLink=<a className="md-btn solid" href={workspaceHref('zh-hant','portfolio')}>新增／匯入持倉</a>;
 const filings=<a className="md-link" href="/zh-hant/news/?group=official#official-company-updates">查看官方公告 →</a>;
 const previous=history.find(item=>item.day<day);
 const prior=previous&&<a className="md-link" href={route(own?'positions':'discount','',previous.day)}>查看上期 {previous.day} →</a>;
 if(data.online&&(!src||!history.length)){
  if(home)return <div className="rv"><div className="md-pagehead"><h1>會員首頁</h1>
   <button className="md-link" onClick={reload}>重新讀取</button></div>{intro}</div>;
  const empty=own&&Array.isArray(src?.positions)&&src.positions.length===0;
  return <div className="rv">
   {!daily&&<div className="md-pagehead"><h1>{own?'我的持倉行動':'低估候選'}</h1></div>}
   {page==='discount'&&data.online&&<SelectionNavigation personal threshold={config.threshold}/>}
   <section className="md-panel rv-empty">
    <p>{empty?'尚無持倉。加入持倉後可查看成本與估值。':own?'持倉估值尚未更新，可先查看庫存。':daily?'本期尚無估值批次，可先閱讀公告。':'尚無可比較的估值，暫時無法依估值折價排序。'}</p>
    <div className="md-actions">{empty?holdingsLink:own?<a className="md-link" href={workspaceHref('zh-hant','portfolio')}>查看持倉</a>:filings}
     {!empty&&<button className="md-link" onClick={reload}>重新讀取</button>}</div>
   </section>
  </div>;
 }
 if(!src||!history.length)return <div className="md-panel rv-empty">尚未同步會員估值資料。<button className="md-link" onClick={reload}>重新讀取</button></div>;
 const r=history.find(t=>t.day===(daily?day:home?'':date))??history[0];
 if(daily){
  if(r.day!==day)return <section className="md-panel rv-empty">
   <p>{day} 尚無估值批次。</p>
   <div className="md-actions">{filings}{prior}<button className="md-link" onClick={reload}>重新讀取</button></div>
  </section>;
  const item=r.holdings.find(x=>x.id===modal);
  return <><DailyStrip r={r} open={x=>setModal(x.id)}/>
   {item&&<Dialog title={shortDay(r.day)+' · 觀察價與估值依據'} close={()=>setModal('')}><Stats x={item} own={true}/></Dialog>}
  </>;
 }
 const {threshold,follow}=config;
 const active=clock(src.syncedAt);
 const top=history[0];
 function selectList(nextDate:string,nextGroup:string){
  const dayParam=nextDate===top.day?'':nextDate;
  window.history.replaceState(window.history.state,'',researchLocation(location.href,dayParam,nextGroup));
  setPageNumber(1);setDate(dayParam);setFilter(nextGroup);setModal('');setMessage('');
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
 const badges=[['all','全部'],...(own?[['changes','行動有變'],...(extraUpdates?[['updated','所有變化']]:[]),...groups.map(k=>[k,actions[k]])]:[['owned','已持有'],['outside','未持有'],['new','新入選'],['again','持續入選']]),['tracked','稍後讀']];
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
 const resultPage=pageSlice(shown,pageNumber);
 const subset=shown.slice(resultPage.start,resultPage.start+25);
 const focus=fromBoard?board.holdings.find(x=>x.id===modal.slice(6)):all.find(x=>x.id===modal)||r.tracked.find(x=>x.id===modal);
 const line=focus?planningLine(focus):'';
 const savedNote=notes[openedDay]||'';
 const appended=[savedNote,line].filter(Boolean).join('\n');
 const coverage=inputCoverage(r);
 const researchDay=<label>研究日<select aria-label="研究日" value={r.day} onChange={e=>{selectList(e.target.value,selected)}}>{history.map(t=><option key={t.day} value={t.day}>{t.day}</option>)}</select></label>;
 // A saved equity filter can outlive a position. Keep the historical day selector and any removals.
 if(own&&data.online&&latest&&overview.current&&r.knownInventory&&overview.holdings===0&&!r.holdings.length&&!r.removed.length){
  return <div className="rv">
   <div className="md-pagehead"><h1>{title}</h1><button className="md-link" onClick={reload}>重新讀取</button></div>
   <div className="rv-tools">{researchDay}</div>
   {date&&r.day!==date&&<p role="status" className="rv-callout">原研究日無可用資料，現顯示 {r.day}。</p>}
   {intro}
  </div>;
 }
 const fundAction=own&&r.knownInventory&&r.holdings.length>0&&r.groups.fund.length===r.holdings.length&&['add','reduce','hold'].includes(selected);
 const pendingAction=own&&actionUnavailable(coverage,selected);
 const actionGap=selected==='changes'?'持倉缺少可比資料，無法確認行動變化。':'收盤或估值待補，暫時無法判斷。';

 const emptyGroup=fundAction?'fund':pendingAction?'pending':'all';
 const emptyLabel=fundAction?'查看基金配置':pendingAction?'查看待補資料':'查看全部';
 const emptyText=!own&&!showTracked&&coverage.none?'資料待補，尚無法套用折價門檻。':
   own&&!r.knownInventory?'缺少當日庫存，無法確認持倉。':
   fundAction?'本期僅持有 ETF，個股加減碼條件不適用。':
   pendingAction?actionGap:query.trim()?'沒有符合搜尋條件的標的。':
   selected==='updated'?'沒有需要另列的變化。':
   selected==='changes'?r.hasPriorInventory?'當日持倉的行動及階段與前一天相同。':'前日庫存不足，無法比較。':
   selected==='new'?'沒有可確認的新入選標的。':
   selected==='tracked'?'按書籤加入「稍後讀」，僅保存在此瀏覽器。':
   own&&coverage.unverified&&['add','hold','reduce'].includes(selected)?'可判斷的持倉中沒有符合條件的標的，另有資料待補。':'沒有符合條件的標的。';

 const storeConfig=(next:typeof config)=>{
   setPageNumber(1);setConfig(next);
   try{localStorage.setItem(cacheKey,JSON.stringify(next));setError(false)}catch{setError(true)}
 };
 const toggle=(id:string)=>storeConfig({...config,follow:follow.includes(id)?follow.filter((x:string)=>x!==id):[...follow,id]});
 const note=(data.online&&r.holdings.some(x=>x.market==='TW')?'歷史庫存只有美股，台股不列入變化。':'')+(r.sameSession?'美股沿用 '+shortDay(r.marketSessions.US)+' 收盤。':'');
 const sessionInfo='美股對應交易日 '+shortDay(r.marketSessions.US)+' · 台股對應交易日 '+shortDay(r.marketSessions.TW);
 const counts=coverage.none?null:<span>{prevAvailable?'新入選 '+r.added+' · 持續 '+r.continued+(other?' · 沿用、重估或無法比較 '+other:''):'沒有前一天的資料可比較'}</span>;
 return <div className="rv">
   <div className="md-pagehead"><div><div className="md-kicker">{home?'MEMBER OVERVIEW':own?'PORTFOLIO REVIEW':'VALUE SCREEN'}</div>
     <h1>{title}</h1></div>
     <button className="rv-sync" onClick={()=>{setMessage('');setModal('sync')}}><Database/>資料說明<ChevronRight/></button>
   </div>
   {page==='discount'&&data.online&&<SelectionNavigation personal threshold={threshold}/>}
   {!home&&<div className="qp-sessions"><b>研究日 {r.day}{r.day!==day?' · 歷史':''}</b>
    {(['TW','US'] as const).map(m=><span key={m}>{m==='TW'?'台股':'美股'}收盤 {r.marketSessions[m]||'待核對'}{r.marketSessions[m]&&r.marketSessions[m]!==r.day?' · 沿用':''}</span>)}
    {own&&<span>個人持倉觀察條件，與市場選股門檻分開計算。</span>}
   </div>}
   {stale&&!(home&&data.online)&&<div className="rv-callout">上次資料停在 {top.day}，尚未取得今天的估值。{data.online?'以下為最近一期研究紀錄，請核對資料日期。':'每日排程為台北時間 18:30，先顯示最近一次成功匯入的結果。'}</div>}
   {date&&r.day!==date&&!home&&<p role="status" className="rv-callout">原研究日無可用資料，現顯示 {r.day}。請重新核對清單。</p>}
   {error&&<p role="alert">本機儲存失敗，設定僅在這次瀏覽有效。</p>}
   {(home&&!data.online||own)&&coverage.heldMissing&&<section role="status" className="rv-callout wp07-gap"><b>{coverage.action}</b>
     <details><summary>{r.holdings.some(x=>!x.close)?'收盤待核對，暫停價格提醒':'部分估值待核對，暫停相關提醒'}</summary>
      <p>{coverage.detail}</p>
      {r.holdings.filter(x=>!x.close||(!x.fund&&!x.c)).map(x=>{
       const last=history.filter(h=>h.day<=r.day).flatMap(h=>h.holdings).find(item=>item.id===x.id&&item.close);
       return <div key={x.id}>{x.symbol} · {x.why} · 最近可查收盤日 {last?.session||'未提供'}</div>;
      })}
     </details>
     {filings} {prior}
     <button className="md-link" onClick={()=>void reload()}>重新讀取</button></section>}
   {home?<>
   {data.online&&intro}
   {(!data.online||overview.showBriefing)&&!inputCoverage(board).unverified&&<Briefing r={board} top={top} last={previousChange} select={setBoardDay}
      open={x=>setModal('board/'+x.id)} link={route('positions',board.updates.length?'updated':'',board.day===top.day?'':board.day)}/>}
   {!data.online&&<div className="rv-pair">
    <section className="rv-lead md-panel">
     <div className="rv-row"><h2>低估候選</h2><a href={route('discount')}>看全部 <ArrowRight/></a></div>
     <div className="rv-total"><strong>{coverage.none?'待補':r.picks.length+' 檔'}</strong> <span>基準折價至少 {threshold}%</span>{counts}</div>
     <div className="rv-ranked">
      {r.picks.slice(0,3).map(x=><button key={x.id} onClick={()=>setModal(x.id)}><span>{x.symbol}{x.owned&&<small>持有</small>}</span><em className={thesis(x).warning?'rv-risk':''}>{thesis(x).focus}</em><b>{gap(x.c.discount)}</b><ChevronRight/></button>)}
      {!r.picks.length&&<p>{r.screened.comparable?'可比較的個股中，目前沒有達到門檻的股票。':'目前沒有可比的估值。'}</p>}
     </div>
     <div className="rv-note">{r.screened.comparable} 檔可比個股，依估值折價排序。</div>
    </section>
    <section className="md-panel rv-actions">
     <div className="rv-row"><h2>我的持倉 <small>{r.holdings.length} 檔</small></h2><a className="md-link" href={route('positions')}>全部行動 <ArrowRight/></a></div>
     <div className="rv-sub">{localDate(r.day)} · {coverage.action}</div>
     {groups.map(k=><a className="rv-group" key={k} href={route('positions',k)}><ActionTag action={k}/><span>{r.groups[k].slice(0,3).map(x=>x.symbol).join('、')}{r.groups[k].length>3?' 等':''}</span><b>{actionUnavailable(coverage,k)?'待核對':r.groups[k].length+' 檔'}</b><ChevronRight/></a>)}
    </section>
   </div>}
   <div className="rv-metadata"><span>{sessionInfo}　·　估值及複核提示供研究，不代表買賣建議。</span><button onClick={()=>setModal('method')}><Info/>計算依據</button></div>
   {(!data.online||overview.current)&&!!r.tracked.length&&<a className="md-panel rv-resume" href={route('discount','tracked')}>
    <BookmarkCheck/><b>稍後讀 {r.tracked.length} 檔</b><span>{r.tracked.slice(0,4).map(x=>x.symbol).join('、')}{r.tracked.length>4?' 等':''}</span>
    <span>{r.tracked.some(x=>x.c)?'可比標的中 '+r.tracked.filter(x=>x.streak>0).length+' 檔達標':'追蹤標的待核對'}</span><ChevronRight/>
   </a>}
   </>:<>
   {own&&<Overview r={r} latest={latest} reset={()=>{selectList('','all');setQuery('')}} previousChange={previousChange} edit={()=>{setMessage('');setModal('bulk')}} showChanges={d=>{selectList(d,'updated');setQuery('')}}/>}
   {own&&message&&modal!=='sync'&&<div className="rv-callout" role="status">{message}</div>}
   <section ref={listHeading} tabIndex={-1} className="md-panel rv-list">
    <div className="rv-tools">{researchDay}
    {!own&&<label>最低折價<select aria-label="最低折價" value={threshold} onChange={e=>storeConfig({...config,threshold:Number(e.target.value)})}>{[10,20,30].map(t=><option key={t} value={t}>{t}%</option>)}</select></label>}
    <label className="md-search"><Search/><input type="search" placeholder="搜尋代號或名稱" aria-label="搜尋代號或名稱" value={query} onChange={e=>{setPageNumber(1);setQuery(e.target.value)}}/></label></div>
    <div className="rv-summary">
     <b>{own?coverage.action:coverage.screening+'。'+coverage.screenDetail}</b>
     {!own&&counts}<span>{note}</span>
     {!own&&r.screened.total>0&&<span>可比 {r.screened.comparable} / {r.screened.total} · 暫不可比 {r.screened.pending}</span>}
     <button className="md-link" onClick={()=>setModal('method')}>計算依據 <Info/></button>
    </div>
    <div className={'md-filter'+(own?' iv-filter':'')}>{badges.map(([k,name])=><button key={k} aria-pressed={selected===k} onClick={()=>selectList(date,k)}>{name} {(!own&&coverage.none&&k!=='tracked')||(own&&actionUnavailable(coverage,k))?'—':k==='tracked'&&!own?r.tracked.length:all.filter(i=>matches(i,k)).length}</button>)}</div>
    {!own&&<small>書籤加入「稍後讀」，只保存在本機。</small>}
    {!own&&r.screened.pending>0&&<details className="qp-checks"><summary>查看未納入排序的標的</summary>
     {r.screened.missingRows.map(x=><p key={x.id}>{x.symbol} · {({price:'收盤待補',stale:'收盤日不符',session:'交易日待核對',batch:'批次待核對',duplicate:'重複資料',conflict:'報價衝突',basis:'每股口徑待核對'} as Record<string,string>)[x.reason]||'估值條件不足'}</p>)}{filings}</details>}
    {showTracked&&<div className="rv-legend">本機稍後讀會保留這些標的，也包含未達門檻或暫缺資料的標的。</div>}
    {!own&&data.online&&<p className="rv-legend">台股與美股分區排列，各市場內依估值折價排序。折價率＝1 − 收盤價 ÷ 基準估值，並非預期報酬。</p>}
    {own?<PositionRows rows={subset} latest={latest} follow={follow} detail={setModal} edit={edit} toggle={toggle}/>:<>
    {subset.length>0&&<div className="rv-line rv-labels"><span>標的</span><span>收盤價</span><span>買入觀察價</span><span>基準折價</span><span>依據與風險</span><span>稍後讀</span></div>}
    {subset.map(x=>{
      const p=priceGuide(x),t=thesis(x);
      return <div className="rv-entry" key={x.id}>
      <button className="rv-line" onClick={()=>setModal(x.id)} aria-label={'檢視 '+x.symbol+' 依據'}>
        <span className="rv-symbol">{x.symbol}{data.online&&<small>{x.market==='TW'?'台股':'美股'}</small>}{x.owned&&<small className="rv-owned">持有</small>}</span>
        <span className="rv-price"><small>收盤 </small>{money(x,x.close)}</span>
        <span className="rv-type"><small>觀察 </small>{p?.entry??'—'}</span>
        <span className="rv-reason">{x.classPending?'分類待核對':x.fund?'不適用':<b className={x.streak?'rv-discount':''}>{gap(x.c?.discount)}</b>}</span>
        <span className={'rv-streak'+(t.warning?' rv-risk':'')}>{t.brief}
          <em>{t.check?t.check+' · ':''}{rankNote(x)}{Number.isFinite(x.delta)&&Math.abs(x.delta)>=.05?' · 折價'+(x.delta>0?'擴大 ':'縮小 ')+Math.abs(x.delta).toFixed(1)+' 個百分點':''}</em>
        </span>
      </button>
      <button className="md-icon rv-follow" title="稍後讀 · 僅限本機" aria-pressed={follow.includes(x.id)} aria-label={(follow.includes(x.id)?'移出本機稍後讀 ':'加入本機稍後讀 ')+x.symbol} onClick={()=>toggle(x.id)}>{follow.includes(x.id)?<BookmarkCheck/>:<Bookmark/>}</button>
    </div>})}
    </>}
    <PageControls page={resultPage.page} pages={resultPage.pages} go={n=>{
      setPageNumber(n);listHeading.current?.focus({preventScroll:true});listHeading.current?.scrollIntoView({block:'start'});
    }}/>
    {own&&r.knownInventory&&!r.holdings.length&&latest&&overview.holdings===0?holdingsLink:
     !shown.length&&(!coverage.none||own||showTracked||!!query.trim())&&
     <div className="rv-empty">{emptyText}{' '}
      <button className="md-link" onClick={()=>{setQuery('');selectList(date,emptyGroup)}}>{emptyLabel}</button>
     </div>}
    {!own&&coverage.none&&<div className="md-actions">{filings}{prior}</div>}
    {shown.length>0&&<div className="rv-legend">{sessionInfo}。{own?'折價率＝1 − 收盤價 ÷ 基準估值。占比依同幣別持倉市值計算，不含現金。點均價可補成本。':'共檢查 '+r.screened.total+' 檔個股，'+r.screened.pending+' 檔缺少可比條件；ETF 不列入。'} 點選任一列查看價格和模型依據。</div>}
   </section>
   {!own&&r.dropped.length>0&&<div className="rv-legend">退出名單（未達門檻）　{r.dropped.map(x=>x.symbol).join('、')}</div>}
   {!own&&r.unverified.length>0&&<div className="rv-legend">前期入選，本期待補資料　{r.unverified.join('、')}</div>}
   {!own&&r.revised.length>0&&<div className="rv-legend">同日重算或口徑待核，未計入退出　{r.revised.join('、')}</div>}
   <section className="rv-metadata"><span>追蹤標記存在本機。折價與持倉行動使用不同門檻。</span>
    <a className="md-link" href={route(own?'discount':'positions','',batches)}>{own?'看低估候選':'看持倉行動'} <ArrowRight/></a></section>
   </>}
   {own&&latest&&(modal==='bulk'||editRow)&&<Dialog title={editRow?editRow.symbol+' · 每股均價':'批次貼上成本'} close={()=>setModal('')}>
    <EditCosts key={top.day+modal} x={editRow} r={r} save={saveCosts} cancel={()=>setModal('')}/>
   </Dialog>}
   {focus&&<Dialog title={shortDay(openedDay)+' · 觀察價與估值依據'} close={()=>setModal('')}>
     <Stats x={focus} threshold={page==="discount"?threshold:undefined} own={positionView} edit={own&&latest?()=>edit(focus.id):undefined}/>
     {data.days.some(d=>d.day===openedDay)&&<div className="rv-plan">{savedNote.includes(line)?
       <a className="md-link" href={workspaceHref('zh-hant','daily-action',new URLSearchParams({editionDay:openedDay}))} onClick={()=>setModal('')}>已記下 {focus.symbol}，查看 {shortDay(openedDay)} 筆記 <ArrowRight/></a>:
       appended.length>600?'當日筆記空間不足，請先整理筆記。':
       <button className="md-link" onClick={()=>saveNote(openedDay,appended)}>將 {focus.symbol} 估值重點加入 {shortDay(openedDay)} 筆記</button>}</div>}
     <div className="md-actions">{focus.owned&&!own&&<a className="md-link" href={route('positions',focus.action,openedDay===top.day?'':openedDay)}>看同類持倉 <ArrowUpRight/></a>}<button className="md-btn solid" onClick={()=>toggle(focus.id)}>{follow.includes(focus.id)?'取消追蹤':'加入本機追蹤'}</button></div>
   </Dialog>}
   {modal==='method'&&<Dialog title="如何判讀這兩份清單" close={()=>setModal('')}>
     <h3>低估候選</h3>
     <p>折價＝（基準估值 − 收盤價）÷ 基準估值。基準估值採一年遠期每股盈餘乘以假設本益比，門檻為 {threshold}%。折價越大，越需要核對模型假設。</p>
     <p>本批有 {r.screened.comparable} 檔可比較的股票，{r.screened.pending} 檔待補資料。無法核對收盤日、拆股口徑或估值的股票不參與排名。</p>
     <h3>持倉行動</h3>
     <p>收盤跌到加碼提醒線或更低時，檢查獲利能否支持估值。漲到減碼提醒線或更高時，檢查估值和配置。介於兩者之間就先觀察。價格提醒不會自動下單。ETF 只看區間。持倉占比為股數乘收盤價，除以同幣別全部持倉市值，不含現金。均價按同一標的股數加權，本機補填優先。未實現損益用收盤價減均價再乘股數，未另計手續費、股息或匯率。</p>
     <h3>和昨天比較</h3><p>最近七天內，同一收盤日只計一次。前後兩期均可比較、收盤日向前且估值口徑一致，才計入新入選或退出。重估與缺件另列。持倉以兩天各自的庫存、估值和收盤日比較。分類、觸及階段或新持倉有變，會列入「行動有變」。股數及占比另列。切換折價門檻只影響低估候選。</p>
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
