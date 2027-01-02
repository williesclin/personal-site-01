import {changeSummary} from './action-guide.mjs';
import {ArrowRight,BookOpen,Star} from 'lucide-react';
import {workspaceHref} from '../workspace-locale.mjs';
import {marketLinks,memberOverview} from './member-start.mjs';
import './member-start.css';

type Props={coverage?:{action:string;detail:string}|null;reload?:()=>Promise<boolean>;overview:ReturnType<typeof memberOverview>;day:string;batch?:string;threshold:number;
  watched:number;unread:number;add:()=>void};

export function MemberStart({overview:v,day,batch,threshold,watched,unread,add,coverage,reload}:Props){
 return <section className="ms-start" aria-label="本期研究重點">
  <div className="ms-lead">
   <div>
    <div className="ms-time"><span>研究日 {day}</span> · <span>{batch?'估值資料日 '+batch:'尚無估值批次'}</span></div>
    <h2>{coverage?coverage.action:v.title}</h2>
    {coverage?<div role="status" className="rv-callout wp07-gap">
     <p>{coverage.detail.split('。')[0]}</p>
     {coverage.detail.includes('。')&&<details><summary>查看缺件原因</summary>{coverage.detail.split('。').slice(1).join('。')}</details>}
     <button className="md-link" onClick={()=>void reload?.()}>重新讀取</button></div>:<>
    <p>{v.detail}</p>
    {v.changes.length>0&&<ul>{v.changes.map(x=><li key={x.market+':'+x.symbol}>
     <strong>{x.market} · {x.symbol}</strong> {x.removed?'本日已無庫存':changeSummary(x.row).join('，')}
    </li>)}</ul>}
    {v.noCoverage&&<p className="ms-missing">{!batch?'尚未收到個人估值資料。':!v.current?'本期估值未更新。':'這批資料缺少可比較的收盤或估值。'}市場清單另列可用資料。</p>}</>}
   </div>
   <div className="ms-links">
    <a href="/zh-hant/reports/"><BookOpen/>研究報告 <ArrowRight/></a>
    {watched?<a href={workspaceHref('zh-hant','watchlist')}><Star/>自選 {watched} 檔 · {unread} 筆未讀申報</a>:
     <button onClick={add}><Star/>加入第一檔，建立自選清單</button>}
    {!!v.holdings&&<a href={workspaceHref('zh-hant',v.current?'positions':'portfolio')}>查看持倉 {v.holdings} 檔 <ArrowRight/></a>}
   </div>
  </div>
  <div className="ms-markets">
   {v.market.map(m=>{
    const links=marketLinks(m.code,threshold);
    const market=m.code==='TW'?'台股':'美股';
    return <section key={m.code} aria-label={market+'選股'}>
     <h3>{market} <small>{m.code==='TW'?'TWD':'USD'}</small></h3>
     <p>{m.session?'採用收盤日 '+m.session+(m.session===day?'':' · 沿用'):'交易日期待補'}{m.summary?' · '+m.summary:''}</p>
     <div><a aria-label={market+'低估'} href={links.low}>找低估股 <ArrowRight/></a>
      <a aria-label={market+'高估'} href={links.high}>找高估股 <ArrowRight/></a></div>
    </section>
   })}
  </div>
  <p className="ms-tip">全市場選股不受個人持倉限制。門檻為基準折價或溢價至少 {threshold}%。進入市場可調整條件，查看缺件原因。</p>
 </section>;
}

export function PageControls({page,pages,go}:{page:number;pages:number;go:(n:number)=>void}){
 return pages<=1?null:<nav className="ms-pages" aria-label="清單分頁">
  <button disabled={page<=1} onClick={()=>go(page-1)}>上一頁</button>
  <span aria-live="polite">{page} / {pages}</span>
  <button disabled={page>=pages} onClick={()=>go(page+1)}>下一頁</button>
 </nav>;
}
