import React,{useState} from 'react';
import {newsReaderHref} from './news-reader-state.mjs';

type Article={id:string;topics?:readonly string[];observed?:string;published:string;symbols:readonly string[]};
export function HistoricalNote({item,locale}:{item:Article;locale:string}){
 if(!item.topics?.includes('entry'))return null;
 const zh=locale==='zh-hant';
 const note=item.id==='sgov-30-day-sec-yield-vs-trailing-yield'?
  (zh?'當時比較兩種收益率。利率或配息改變後須重新查核。':'The two yield windows describe that date. Recheck after rate or distribution changes.'):
  item.id==='0050-006208-entry-watch-december-2026'?
  (zh?'當時收盤未守住突破，須用下一次收盤與交易成本重算。':'The breakout failed at the close. Recheck the next close and costs.'):
  (zh?'原判斷只適用當時資料，價格更新後須重算。':'Reassess after any price change.');
 return <aside className="qp-history"><strong>{zh?'歷史案例 · 截至':'Historical case · as of'} {item.observed||item.published}</strong> {note}
  {item.symbols.map(symbol=><a key={symbol} href={newsReaderHref(locale,{group:'official',q:symbol})}>{symbol} {zh?'查近期公告':'Recent disclosures'} →</a>)}
 </aside>;
}

export function LookupInfo({values,locale}:{values:string[];locale:string}){
 const [state,setState]=useState<'ready'|'copied'|'manual'>('ready');
 const zh=locale==='zh-hant';
 const text=values.filter(Boolean).join(' · ');
 async function copy(){
  try{await navigator.clipboard.writeText(text);setState('copied')}catch{setState('manual')}
 }
 return <div className="qp-lookup"><small>{text}</small>
  <button type="button" onClick={copy}>{zh?'複製查詢資料':'Copy lookup details'}</button>
  <span role="status">{state==='copied'?(zh?'已複製':'Copied'):state==='manual'?(zh?'請選取上方文字複製':'Select the text above and copy it'):''}</span>
 </div>;
}
