import {WorkspaceLanguagePicker} from '../workspace-language-picker';
import {workspaceLocaleHref} from '../workspace-locale.mjs';
import {AccountFollows} from '../public-engagement';
import {MemberTasks} from '../task-nav';
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ScanSearch,BriefcaseBusiness} from 'lucide-react';
import {ResearchView,readResearchConfig,type DailySource} from './research-view';
import {Valuation} from './valuation-panel';
import {priceGuide,thesis} from './valuation-guide.mjs';
import {money} from './action-guide.mjs';
import {readLedger} from './positions';
import {computeResearch,researchLines} from './research.mjs';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,BookOpen,CalendarDays,Check,CheckCheck,ChevronRight,
  CircleCheck,Clock3,FileText,LayoutDashboard,LockKeyhole,Monitor,NotebookPen,Pin,Plus,RotateCcw,
  Search,Star,Trash2,X,ShieldCheck} from 'lucide-react';
import {workspaceHref} from '../workspace-locale.mjs';
import {PLANS} from '../membership.mjs';
import {profiles,makeDraft,localDate,labelDay,reporting,description,filingCode,sourceURL} from './model.mjs';
import {PageControls} from './start-panel';
import {pageSlice} from './member-start.mjs';
import './member-desk.css';

type Filing={id:string;title:string;day:string;original:string;seen:string;url:string;symbols:string[]};
type Edition={day:string;captured:string|null;reports:number;assigned:number;complete:number;awaiting:number};
export type Snapshot={online?:boolean;label:string;namespace:string;enabled:boolean;plan:'research'|'pro';asOf:string;days:Edition[];
  research?:DailySource;
  watchlist:string[];events:Filing[];coverage:{symbol:string;market:string;dates:string[];last:string}[]};
type Draft={sourceList?:string[];list:string[];read:string[];pins:string[];notes:Record<string,string>};
type View='dashboard'|'watchlist'|'daily-action'|'discount'|'positions';
type Modal={type:'export'|'profile'|'restore'|'add'}|{type:'instrument'|'remove',symbol:string}|{type:'event',item:Filing};
const pages=[
  ['dashboard','會員首頁',LayoutDashboard],['discount','低估候選',ScanSearch],['positions','持倉行動',BriefcaseBusiness],
  ['watchlist','自選清單',Star],['daily-action','每日摘要',BookOpen]
] as const;
const dayLabel=(day:string)=>Number(day.slice(5,7))+' 月 '+Number(day.slice(8))+' 日，星期'+labelDay(day);
const company=(s:string)=>profiles.get(s)?.name||s;
const tags:Record<string,string>={'US-listed':'美股','TW-listed':'台股','JP-listed':'日股','KR-listed':'韓股'};
function Badge({symbol}:{symbol:string}){
  const p=profiles.get(symbol);
  return <span className="md-id"><span className={'md-letter tone-'+(symbol.charCodeAt(0)%5)}>{symbol.slice(0,1)}</span>
    <span><b>{symbol}</b><em>{tags[p?.market]||'其他'} · {p?.type==='etf'?'ETF':'股票'}</em></span></span>;
}
function RouteLink({page,children,day,className='md-link'}:{page:View;day?:string;children:ReactNode;className?:string}){
  return <a className={className} href={workspaceHref('zh-hant',page,day?new URLSearchParams({editionDay:day}):undefined)}>{children}</a>
}
function Wave(){
  return <svg className="md-wave" viewBox="0 0 540 310" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="md-flow"><stop stopColor="#8df9be" stopOpacity="0"/><stop offset=".6" stopColor="#8bf1be" stopOpacity=".62"/><stop offset="1" stopColor="#e6ffd4"/></linearGradient></defs>
    {Array.from({length:34},(_,n)=><path key={n} fill="none" stroke="url(#md-flow)" strokeWidth=".95"
      d={`M -10 ${244+n*3} C 100 ${348-n*4} 156 ${121+n*6} 297 ${178+n*2.5} S 422 ${-54+n*8} 560 ${59+n*3.6}`}/>)}
  </svg>;
}
export function Dialog({close,title,children}:{close:()=>void;title:string;children:ReactNode}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=ref.current!,trigger=document.activeElement;
    d.showModal();
    return ()=>{
      d.close();
      if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus();
    };
  },[]);
  return <dialog className="md-dialog" ref={ref} aria-labelledby="desk-dialog" onCancel={close} onClick={e=>{if(e.target===ref.current) close()}}>
    <div><div className="md-head"><h2 id="desk-dialog">{title}</h2><button className="md-icon" aria-label="關閉" onClick={close}><X/></button></div>{children}</div>
  </dialog>;
}
function Week({days,chosen,eventDays}:{days:Edition[];chosen:string;eventDays:Set<string>}){
  return <nav className="md-days" aria-label="選擇研究日期">{[...days].reverse().map(d=>
    <a key={d.day} href={workspaceHref('zh-hant','daily-action',new URLSearchParams({editionDay:d.day}))}
      className={eventDays.has(d.day)?'has-filing':''} title={eventDays.has(d.day)?'有自選申報':dayLabel(d.day)}
      aria-current={chosen===d.day?'date':undefined} aria-label={'查看 '+dayLabel(d.day)+' 摘要'+(eventDays.has(d.day)?'，有自選申報':'')}>
      <span>{labelDay(d.day)}</span><b>{Number(d.day.slice(8))}</b>
    </a>)}</nav>
}
const flip=(xs:string[],x:string)=>xs.includes(x)?xs.filter(y=>x!==y):[...xs,x];
function readRoute(data:Snapshot){
  const page=location.hash.slice(1);
  const day=new URLSearchParams(location.search).get('editionDay');
  return {page:(pages.some(([k])=>k===page)?page:'dashboard') as View,
    day:page==='daily-action'&&data.days.some(d=>d.day===day)?day!:data.days[0].day};
}
export function MemberDesk({data,reload,logout}:{data:Snapshot;reload:()=>Promise<boolean>;logout?:()=>void}){
  const key=(data.online?'qpl-desk-v1-':'qpl-local-desk-v1-')+data.namespace;
  const [route,setRoute]=useState(()=>readRoute(data));
  const [draft,setDraft]=useState<Draft>(()=>{
    try{return makeDraft(data,JSON.parse(localStorage.getItem(key)||'null'))}
    catch{return makeDraft(data,null)}
  });
  useEffect(()=>{if(data.online)setDraft(previous=>makeDraft(data,previous))},[data]);
  const [storageError,setStorageError]=useState(false);
  const [modal,setModal]=useState<Modal|null>(null);
  const [search,setSearch]=useState(''),[filter,setFilter]=useState('全部'),[query,setQuery]=useState('');
  const [notice,setNotice]=useState('');
  const {page}=route;
  const day=page==='daily-action'&&new URLSearchParams(location.search).has('editionDay')&&data.days.some(d=>d.day===route.day)?route.day:data.days[0].day;
  const limit=PLANS[data.plan].watch;
  const report=reporting(data,draft,day);
  const {recent,rows,unread,today,daily}=report;
  const focus=unread[0]||recent[0];
  const isHome=page==='dashboard',isWatch=page==='watchlist';
  const watchThreshold=(isHome||isWatch)&&data.research?readResearchConfig(key).threshold:20;
  const watch=useMemo(()=>{
    if(!data.research||(!isWatch&&!isHome))return new Map<string,ReturnType<typeof computeResearch>[number]['tracked'][number]>();
    if(!draft.list.length)return new Map<string,ReturnType<typeof computeResearch>[number]['tracked'][number]>();
    const ids=draft.list.map(symbol=>{
      const venue=data.coverage.find(c=>c.symbol===symbol)?.market??profiles.get(symbol)?.market;
      const market=venue?.replace(/-listed$/,'');
      return market+':'+symbol;
    });
    const current=computeResearch(data.research,watchThreshold,ids,readLedger(key)).find(r=>r.day===day);
    return new Map(current?.tracked.filter(x=>x.model).map(x=>[x.symbol,x] as const));
  },[isHome,isWatch,data,day,draft.list,key,watchThreshold]);
  const checked=report.checked;
  const eventDays=new Set(data.events.filter(e=>e.symbols.some(s=>draft.list.includes(s))).map(e=>e.day));
  const plan=data.plan==='pro'?'Pro':'Research';
  const lookup=(s:string,t:string)=>[s,company(s),profiles.get(s)?.aliases,profiles.get(s)?.summary?.['zh-hant']].join(' ').toLowerCase().includes(t.trim().toLowerCase());
  const choices=[...profiles.keys()].filter(s=>!draft.list.includes(s)&&lookup(s,query))
    .sort((a,b)=>Number(b===query.trim().toUpperCase())-Number(a===query.trim().toUpperCase()));
  useEffect(()=>{
    const update=()=>{setRoute(readRoute(data));setModal(null);setSearch('');setFilter('全部');window.scrollTo(0,0)};
    const events=['popstate','hashchange','qpl-workspace-route'];
    events.forEach(event=>window.addEventListener(event,update));
    return ()=>events.forEach(event=>window.removeEventListener(event,update));
  },[data]);
  useEffect(()=>{document.title=pages.find(([k])=>k===page)![1]+' · QuantPath Labs'+(data.online?'':' 本機版')},[page,data.online]);
  useEffect(()=>{if(notice){const t=setTimeout(()=>setNotice(''),3100);return()=>clearTimeout(t)}},[notice]);
  function save(patch:Partial<Draft>,msg=''){
    const next={...draft,...patch};
    try{localStorage.setItem(key,JSON.stringify(next));setStorageError(false);setNotice(msg)}
    catch{setStorageError(true);setNotice('')}
    setDraft(next);
  }
  const close=()=>setModal(null);
  const add=()=>{setChoicePage(1);setQuery('');setModal({type:'add'})};
  const mark=(e:Filing)=>save({read:flip(draft.read,e.id)},draft.read.includes(e.id)?'已改回未讀':'已在本機標為已讀');
  const openItem=(item:Filing)=>setModal({type:'event',item});
  const reference=(item:Filing)=>item.title+'（'+item.original+'）';
  const appendReference=(item:Filing)=>{
    const value=[draft.notes[day],reference(item),description(item)].filter(Boolean).join(String.fromCharCode(10));
    if(value.length>600)return '筆記空間不足';
    return value;
  };
  const [choicePage,setChoicePage]=useState(1);
  const options=pageSlice(choices,choicePage);
  const panelTitle=modal?({export:'確認匯出摘要',profile:'會員與本機資料',restore:'還原這份快照？',add:'新增自選標的',instrument:'標的明細',remove:'移出自選清單？',event:'申報明細'})[modal.type]:'';
  const addButton=<button onClick={add} className="md-btn solid"><Plus/>{rows.length?'新增標的':'加入第一檔'}</button>;
  const retryCoverage=rows.length>0&&!report.complete&&<div className="md-footnote" role="status">
    {checked<rows.length?'本日尚有 '+(rows.length-checked)+' 檔未完成查核。':'本日已查核，近七日仍有部分日期缺少紀錄。'}
    <button className="md-link" onClick={()=>void reload()}>重新讀取申報</button>
  </div>;
  const visible=rows.filter(r=>lookup(r.symbol,search)&&(filter==='全部'||(filter==='近 7 日有申報'?r.inWeek.length:filter==='已置頂'?r.pinned:!r.coversDay)));
  function exportDay(){
    const {threshold,follow}=readResearchConfig(key);
    const review=data.research&&computeResearch(data.research,threshold,follow,readLedger(key)).find(r=>r.day===day);
    const lines=['QuantPath Labs ｜ '+day+' 每日研究摘要（台北）',...researchLines(review),'','自選申報快照 '+data.asOf,
      '自選清單 '+(draft.list.join('、')||'尚未加入標的'),rows.length?'當日涵蓋 '+checked+' / '+rows.length+' 檔':'尚未建立自選清單',
      '已收錄自選申報 '+today.length+' 筆',...today.map(e=>e.title+' '+sourceURL(e.url)),
      !daily.captured?'當日研究批次尚未建立':!daily.assigned?'當日未指派任務':'每日研究任務 '+daily.complete+' / '+daily.assigned+'，待補證據 '+daily.awaiting+'，入選報告 '+daily.reports+' 篇',
      '近七日自選申報（含當日）',...recent.map(e=>e.day+' '+e.title+' '+sourceURL(e.url)),
      '本機筆記',draft.notes[day]||'尚無筆記'];
    const url=URL.createObjectURL(new Blob([lines.join(String.fromCharCode(10))],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.download='QuantPath-'+day+'.txt';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  function eventRow(e:Filing){
    return <button key={e.id} className="md-event" onClick={()=>openItem(e)}>
      <span className="md-doc"><FileText/></span><span><b>{e.title}</b><em>{localDate(e.day)} · 台北日期　{draft.read.includes(e.id)?'已讀':'未讀'}</em></span><ChevronRight/>
    </button>
  }
  function table(home:boolean){
    if(!rows.length)return <section className="md-panel md-table"><div className="md-empty">
     <p>加入公司或 ETF，在這裡查看它的最新申報。</p>{addButton}</div></section>;
    const list=home?rows.slice(0,5):visible;
    return <section className="md-panel md-table">
      <div className="md-head"><h2>自選清單 <small>{draft.list.length} / {limit}</small></h2>
        {home?<RouteLink page="watchlist">管理清單 <ArrowRight/></RouteLink>:<label className="md-search"><Search/><input type="search" placeholder="搜尋名稱或代號" aria-label="搜尋自選清單" value={search} onChange={e=>setSearch(e.target.value)}/></label>}</div>
      {!home&&<div className="md-filter">{['全部','近 7 日有申報','已置頂','申報待查'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>}
      {list.length>0?<div className="md-rows">
        <div className="md-trow md-thead"><span>標的</span><span>最新申報 · 台北日期</span><span>估值或基金資料</span><span>申報查核</span><span>{home?'':'管理'}</span></div>
        {list.map(r=>{
          const e=r.matches[0],s=r.symbol,x=watch.get(s),isFund=x?.fund||profiles.get(s)?.type==='etf';
          const price=!isFund&&x&&priceGuide(x);
          const detail=()=>setModal({type:'instrument',symbol:s});
          return <div className="md-trow" key={s}>
            <button className="md-symbol" onClick={detail} aria-label={'查看 '+s+' 明細'}><Badge symbol={s}/>{r.pinned&&<Pin className="md-pin"/>}</button>
            {e?<button className="md-title" onClick={()=>openItem(e)}><b>SEC Form {filingCode(e)}</b>
              <em>{localDate(e.day)} · {draft.read.includes(e.id)?'已讀':'未讀'}</em></button>:<span className="md-muted">{r.checked===7?'近 7 日無申報':'申報紀錄不完整'}</span>}
            <button className="md-weekcount" onClick={detail}>{price&&<small>觀察價 </small>}
              {price?<>{price.reducing?'減碼 ':x.owned?'加碼 ':''}{price.value}<em>{thesis(x).focus}</em></>:x?.classPending?'分類待核對':isFund?'ETF · 查看基金資料':x?.why||'本期未涵蓋'}
            </button>
            <span className="md-state">{r.coversDay?<><CircleCheck/>申報已查核 <em>{r.source.last.startsWith(day)?r.source.last.slice(11):r.source.last}</em></>:<span className="md-missing">申報待查</span>}</span>
            <div className="md-rowactions">{home?<button className="md-icon" onClick={detail} aria-label={'開啟 '+s}><ChevronRight/></button>:<>
              <button className="md-icon" aria-label={(r.pinned?'取消置頂 ':'置頂 ')+s} title={r.pinned?'取消置頂':'置頂'} aria-pressed={r.pinned} onClick={()=>save({pins:flip(draft.pins,s)},s+(r.pinned?' 已取消置頂':' 已置頂'))}><Pin/></button>
              <button className="md-icon" aria-label={'移除 '+s} title="移除" onClick={()=>setModal({type:'remove',symbol:s})}><Trash2/></button></>}</div>
          </div>})}
      </div>:<div className="md-empty">沒有符合條件的標的<button className="md-link" onClick={()=>{setSearch('');setFilter('全部')}}>清除篩選</button></div>}
      <div className="md-footnote"><Clock3/>近 7 天含 {localDate(day)} 當日。查核時間為台北時間，僅指官方申報。</div>
    </section>;
  }
  const selected=modal&&'symbol' in modal?rows.find(r=>r.symbol===modal.symbol):null;
  const instrument=selected&&watch.get(selected.symbol);
  const selectedFund=selected&&!instrument?.classPending&&(selected.profile?.type==='etf'||instrument?.fund);
  const todayLine=rows.length===0?'尚無自選標的':checked===0?'自選申報尚未載入':today.length?'自選標的有 '+today.length+' 筆新申報':checked===rows.length?'自選標的當日無新申報':'已查核的標的無新申報';
  return <div className="md-desk">
    <header className="md-header"><div className="md-wrap md-nav">
      <RouteLink page="dashboard" className="md-brand"><img width="34" height="34" src="/favicon.svg" alt=""/>QuantPath<span>Labs</span></RouteLink>
      {data.online?<details className="md-more" key={page}>
       <summary>工作台</summary>
       <div>
        <WorkspaceLanguagePicker locale="zh-hant" label="語言" onChange={lang=>location.assign(workspaceLocaleHref(location.href,lang))}/>
        <nav aria-label="會員工作台">{pages.map(([v,name,Icon])=><a key={v} aria-current={v===page?'page':undefined} href={workspaceHref('zh-hant',v)}><Icon/>{name}</a>)}</nav>
       </div>
      </details>:<nav aria-label="會員導覽">{pages.map(([v,name,Icon])=><a key={v} aria-current={v===page?'page':undefined} href={workspaceHref('zh-hant',v)}><Icon/>{name}</a>)}</nav>}
      <button className="md-account" onClick={()=>setModal({type:'profile'})} aria-label="會員與本機資料">{!data.online&&<span className="md-local"><Monitor/>本機預覽</span>}<span className="md-avatar">{data.label.slice(0,1).toUpperCase()}</span><b>{plan}</b></button>
    </div></header>
    {data.online&&<MemberTasks locale="zh-hant" view={page} pro/>}
    <main className="md-wrap">
      {(isWatch||page==='daily-action')&&<div className="md-pagehead"><div><div className="md-kicker">{isWatch?'WATCHLIST':'DAILY BRIEF'}</div>
        <h1>{isWatch?'我的自選清單':'每日研究摘要'}</h1></div>
        {isWatch?(rows.length>0&&addButton):<button className="md-btn" onClick={()=>setModal({type:'export'})}><ArrowDownToLine/>匯出摘要</button>}
      </div>}
      {storageError&&<p role="alert">此瀏覽器無法儲存，目前變更只會保留到關閉或重整頁面。</p>}
      {page==='daily-action'&&<section className="qp-daily-result">
        <b>{day} · 當日可讀</b>
        <p>{daily.reports?'入選研究 '+daily.reports+' 篇':daily.captured?'當日尚無入選研究':'研究批次尚未建立'} · {rows.length?'近七日已收錄申報 '+recent.length+' 筆'+(report.complete?'':'，查核尚未完整'):'尚無自選標的'}</p>
        {recent.length>0?<button className="md-link" onClick={()=>openItem(focus)}>查看申報 · {focus.title} →</button>:
          <a className="md-link" href="/zh-hant/news/?group=official">查看公告 →</a>}
        {data.online&&<a className="md-link" href={workspaceHref('zh-hant','daily-action',new URLSearchParams({classic:'1',editionDay:day,editionSection:'reports'}))}>查看 {day} 研究 →</a>}
        {data.days.filter(d=>d.day<day&&d.reports>0).sort((a,b)=>b.day.localeCompare(a.day)).slice(0,1).map(d=><a className="md-link" key={d.day} href={workspaceHref('zh-hant','daily-action',new URLSearchParams({editionDay:d.day}))}>最近有報告的一期 · {d.day} →</a>)}
      </section>}
      {isHome&&rows.length>0&&<>
          <section className="md-feature"><Wave/>
            <div className="md-chip"><span/>近七日焦點 · 已讀狀態僅存本機　{localDate(report.start)} – {localDate(day)}</div>
            <h2>{focus?focus.title:rows.length?report.complete?'近七日沒有新申報':'尚無可顯示的申報':'從自選標的開始'}</h2>
            <p>{focus?'來源日期 '+localDate(focus.original)+'　·　'+localDate(focus.seen)+' 台北收錄':rows.length?'查看各標的的資料涵蓋範圍及歷史紀錄。':'加入你想持續追蹤的公司與基金。'}</p>
            <div className="md-hero-actions">{focus?<><button className="md-btn mint" onClick={()=>openItem(focus)}>查看申報 <ArrowRight/></button>
              <button className="md-plain" onClick={()=>mark(focus)}>{draft.read.includes(focus.id)?<><CheckCheck/>已讀 · 改回未讀</>:<><Check/>標為已讀</>}</button></>:<RouteLink page="watchlist" className="md-btn mint">前往清單 <ArrowRight/></RouteLink>}</div>
          </section>
      </>}
      {page!=='watchlist'&&<ResearchView data={data} page={page} day={day} watched={rows.length} unread={unread.length} add={add} reload={reload} storageKey={key} Dialog={Dialog}
        notes={draft.notes} saveNote={(date,note)=>save({notes:{...draft.notes,[date]:note}})}/>}
      {isHome&&rows.length>0&&<>
        <div className="md-secondary">
          <section className="md-panel md-today">
            <div className="md-head"><h2>{localDate(day)} 摘要</h2><RouteLink page="daily-action">查看完整摘要 <ArrowRight/></RouteLink></div>
            <Week days={data.days} chosen={day} eventDays={eventDays}/>
            <div className="md-todayline"><ShieldCheck/>{todayLine}</div>
            <div className="md-sub">{checked} / {rows.length} 檔已查核　·　{daily.captured&&!daily.assigned?'當日無指派':daily.captured?'每日研究任務 '+daily.complete+' / '+daily.assigned:'尚無當日研究批次'}</div>
            {retryCoverage}
          </section>
        </div>
        {table(true)}
      </>}
      {isWatch&&data.online&&<><h2>追蹤動態</h2><p className="md-sub">帳號追蹤可跨裝置查看公告，取消會同步到帳號。</p><AccountFollows locale="zh-hant" account={data.label}/></>}
      {isWatch&&<div><h2>研究清單</h2><p className="md-sub">此帳號在本機的研究清單用來查申報與估值。「稍後讀」僅標記研究項目，兩者都不會變更持倉或新聞追蹤。</p></div>}
      {isWatch&&table(false)}
      {isWatch&&retryCoverage}
      {page==='daily-action'&&<div className="md-daily">
        <section className="md-panel md-datepanel">
          <div><h2>{dayLabel(day)}</h2><span className="md-sub">{daily.captured?'台北時間 · '+daily.captured+' 建立研究批次':'當日研究批次尚未建立'}</span>
            <span className="md-sub"><i className="md-key"/> 有自選申報的日期</span></div>
          <Week days={data.days} chosen={day} eventDays={eventDays}/>
        </section>
        <div className="md-grid">
          <section className="md-panel md-history"><div className="md-head"><h2>自選申報</h2><RouteLink page="watchlist">我的清單 <ArrowRight/></RouteLink></div>
            {!rows.length?addButton:<>
            <strong className="md-daily-lead">{checked===0?'這天沒有查核資料':today.length?'當天新增 '+today.length+' 筆申報':checked===rows.length?'當天沒有新申報':'查核範圍內沒有新申報'}</strong>
            <p className="md-sub">已查核 {checked} / {rows.length} 檔 · {localDate(report.start)} – {localDate(day)} 收錄 {recent.length} 筆</p>
            {recent.map(eventRow)}
            {!recent.length&&report.complete&&<div className="md-footnote">近七日已查核，沒有新增申報。</div>}
            {retryCoverage}</>}
          </section>
          <details className="md-panel md-progress"><summary>研究進度與批次資料</summary>
            {daily.captured?<><div className="md-head"><h2>每日研究任務</h2><b>{daily.assigned?daily.complete+' / '+daily.assigned+' 已完成':'本日未指派任務'}</b></div>
            {daily.assigned>0&&<><p className="md-sub">這是當天指派的研究進度，持倉價格觸及門檻的檔數另列於上方。</p>
            <div className="md-meter" aria-hidden="true">{Array.from({length:daily.assigned},(_,i)=><i key={i} className={i<daily.complete?'done':i<daily.complete+daily.awaiting?'wait':''}/>)}</div>
            <p className="md-sub">待補證據 {daily.awaiting} 檔　·　其餘待複核 {Math.max(0,daily.assigned-daily.complete-daily.awaiting)} 檔</p></>}
            <div className="md-divider"/><h3>入選研究報告　{daily.reports} 篇</h3>
            <p className="md-sub">{daily.reports?'此處只顯示已入選的報告篇數。':'當日沒有入選報告。自選申報另行列出。'}</p></>:<p>當日研究批次尚未建立，請稍後再查看。</p>}
            {data.online&&<a className="md-link" href={workspaceHref('zh-hant','daily-action',new URLSearchParams({classic:'1',editionDay:day}))}>查看研究報告與任務 <ArrowRight/></a>}
          </details>
        </div>
        <section className="md-panel md-notes">
          <div className="md-head"><h2><NotebookPen/> 研究筆記</h2><span className="md-sub"><LockKeyhole/> {storageError?'本次開啟有效':'自動儲存於此瀏覽器'}</span></div>
          <textarea value={draft.notes[day]||''} aria-label="當日研究筆記" maxLength={600} onChange={e=>save({notes:{...draft.notes,[day]:e.target.value}})} placeholder="記下今天的判斷，或下次想核對的問題…"/>
          <div className="md-sub">{(draft.notes[day]||'').length} / 600</div>
        </section>
      </div>}
      <footer><span><LockKeyhole/>{data.online?'試算、補填成本與筆記只留在此瀏覽器':'本機版 · 變更不會同步至正式帳號'}</span><button onClick={()=>setModal({type:'profile'})}>快照與儲存設定 <ChevronRight/></button></footer>
    </main>
    {notice&&<div role="status" className="md-toast"><CircleCheck/>{notice}</div>}
    {modal&&<Dialog key={modal.type} title={panelTitle} close={close}>
      {modal.type==='add'&&<>
        <label className="md-search"><Search/><input type="search" autoFocus aria-label="尋找新標的" placeholder="輸入代號或名稱，如 2330、輝達" value={query} onChange={e=>{setChoicePage(1);setQuery(e.target.value)}}/></label>
        <p className="md-sub">從站內目錄加入本機清單。僅原始自選標的附有申報快照。</p>
        {rows.length>=limit?<p>已達 {limit} 檔上限。</p>:<><div key={options.page} className="md-choose">{(options.rows as string[]).map(s=><button className="md-choice" key={s} onClick={()=>{
          save({list:[s,...draft.list]},s+' 已加入本機清單');setSearch('');setFilter('全部');close();
        }}><Badge symbol={s}/><span>{company(s)}</span><Plus/></button>)}{!choices.length&&<p>找不到可新增的標的，請確認名稱或是否已加入。</p>}</div><PageControls page={options.page} pages={options.pages} go={setChoicePage}/></>}
      </>}
      {modal.type==='remove'&&<>
        <p>將 {modal.symbol} 移出本機清單，仍保留已讀紀錄。帳號追蹤與實際持倉不受影響。</p>
        <div className="md-actions"><button className="md-btn" onClick={close}>取消</button><button className="md-btn danger" onClick={()=>{
          save({list:draft.list.filter(s=>s!==modal.symbol),pins:draft.pins.filter(s=>s!==modal.symbol)},'已移除 '+modal.symbol);close();
        }}>確認移除</button></div>
      </>}
      {modal.type==='instrument'&&selected&&<>
        <Badge symbol={selected.symbol}/><h3>{company(selected.symbol)}</h3>
        {instrument?<><p className="md-sub">{instrument.session&&instrument.close>0?instrument.session+' 收盤 '+money(instrument,instrument.close):'收盤價待確認'}</p>
         {(!selectedFund||instrument.fund)&&<Valuation x={instrument}/>}</>:<p className="md-sub">{profiles.get(selected.symbol)?.summary?.['zh-hant']}</p>}
        {selectedFund&&<p className="md-sub">ETF 請參考基金資料與追蹤指數，個股估值不適用。</p>}
        <div className="md-divider"/>
        {selected.source?<><h3>近 7 天 {selected.checked===7?'':'已收錄 '}{selected.inWeek.length} 筆　{selected.before===7?'前 7 天 '+selected.previous+' 筆':''}</h3>
          <p className="md-sub">已查核 {selected.checked} / 7 天 · 最後成功查核申報 {selected.source.last} 台北</p>
          {selected.matches.map(eventRow)}</>:<p>尚無申報查核紀錄，暫時無法確認是否有新申報。</p>}
        <a className="md-link md-ext" href={'https://quantpathlabs.com/zh-hant/assets/'+encodeURIComponent(selected.symbol)+'/'} target="_blank" rel="noreferrer">前往 QuantPath 公開標的頁 <ArrowUpRight/></a>
      </>}
      {modal.type==='event'&&<>
        <span className="md-sub">美國證券交易委員會 · SEC</span>
        <h3 className="md-eventtitle">{modal.item.title}</h3>
        <p className="md-sub">來源日期 {modal.item.original}<br/>台北收錄 {modal.item.seen}</p>
        <div className="md-guide"><b>閱讀重點</b><p>{description(modal.item)}</p></div>
        {draft.notes[day]?.includes(reference(modal.item))?<a className="md-link md-ext" href={workspaceHref('zh-hant','daily-action',new URLSearchParams({editionDay:day}))} onClick={close}>已加入 {localDate(day)} 研究筆記 <ArrowRight/></a>
          :appendReference(modal.item)==='筆記空間不足'?<p className="md-sub">筆記空間不足，請先整理當日筆記。</p>
          :<button className="md-link md-ext" onClick={()=>save({notes:{...draft.notes,[day]:appendReference(modal.item)}},'閱讀重點已加入本機筆記')}><NotebookPen/>將閱讀重點加入 {localDate(day)} 筆記</button>}
        <div className="md-actions">
          <button className="md-btn" onClick={()=>{mark(modal.item);close()}}>{draft.read.includes(modal.item.id)?'改為未讀':'標為已讀'}</button>
          {sourceURL(modal.item.url)&&<a className="md-btn solid" href={sourceURL(modal.item.url)} target="_blank" rel="noreferrer">查看 SEC 原文 <ArrowUpRight/></a>}
        </div>
      </>}
      {modal.type==='export'&&<>
        <p>匯出檔會包含 {day} 自選清單、申報、稍後讀與本機筆記。若有當日庫存，也會列出股數、占比和可用均價，包含補填的本機成本。</p>
        <p>檔案會留在下載位置，清除網站資料不會刪除它。</p>
        <div className="md-actions"><button className="md-btn" onClick={close}>取消</button><button className="md-btn solid" onClick={()=>{exportDay();close()}}>確認下載</button></div>
      </>}
      {modal.type==='profile'&&<>
        <h3>{data.label}　{plan}</h3><p>會員快照 {data.asOf}（台北）</p>
        <p className="md-sub">原始自選 {data.watchlist.length} 檔，查核紀錄從 {data.coverage[0]?.dates[0]||'—'} 起。{data.online?'開啟頁面或回到前景時更新。':'這是當時的資料，不會自動更新。'}</p>
        <p className="md-sub">帳號 · 持倉帳冊和帳號追蹤隨登入同步。研究工具依有效資格開放，離線或到期時請先確認資料狀態。</p>
        <p className="md-sub">本機 · 研究清單、置頂、已讀、稍後讀、補填均價及筆記按帳號分開。換裝置不會帶過去。清除網站資料會移除本機紀錄，也會移除未合併的訪客追蹤。</p>
        <p className="md-sub">此分頁 · 最近研究與比較草稿。匯出檔獨立保存。還原快照會重設本機研究清單、置頂、已讀及筆記，保留補填均價與稍後讀。</p>
        {data.online&&<div className="md-actions" style={{marginBottom:16,justifyContent:'flex-start'}}>
          <a className="md-btn" href="/zh-hant/">公開首頁</a>
          <a className="md-btn" href={workspaceHref('zh-hant','portfolio')}>管理庫存</a>
          <a className="md-btn" href={workspaceHref('zh-hant','account')}>會員方案</a>
          <a className="md-btn" href={workspaceHref('zh-hant','dashboard','classic=1')}>原工作台</a>
          <button className="md-btn" onClick={logout}>登出</button>
        </div>}
        <button className="md-btn" onClick={()=>setModal({type:'restore'})}><RotateCcw/>還原本機快照</button>
      </>}
      {modal.type==='restore'&&<>
        <p>會清除此瀏覽器的本機筆記、已讀與置頂紀錄，並還原原始 {data.watchlist.length} 檔標的。已填均價和稍後讀會保留。這項操作無法復原。</p>
        <div className="md-actions"><button className="md-btn" onClick={close}>取消</button><button className="md-btn danger" onClick={()=>{save(makeDraft(data,null),'本機快照已還原');setFilter('全部');setSearch('');close()}}>確認還原</button></div>
      </>}
    </Dialog>}
  </div>
}
