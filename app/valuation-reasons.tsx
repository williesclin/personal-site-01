import React from 'react';
import {trialDiscount} from './value-screen.mjs';
import './valuation-reasons.css';

type Label={zh?:string;en?:string};
type Props={
 locale:string; symbol:string; price:number; currency:string; session:string; day:string;
 model:{bear:number;base:number;bull:number}; method?:string; mode?:string; threshold?:number;
 basis?:string; risk?:string; inputs?:{key:string;label?:Label;date?:string;value:number;url?:string}[];
};

function safeSource(href?:string){
 try{
  const url=new URL(href||'');
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:undefined;
 }catch{return undefined}
}

export function ValuationReasons({locale,symbol,price,currency,session,day,model,method,threshold,mode='all',basis,risk,inputs}:Props){
 const zh=locale==='zh-hant',lang=zh?'zh':'en';
 const t=(tw:string,en:string)=>zh?tw:en;
 const c=trialDiscount(price,{...model,session});
 if(!c||![model.bear,model.base,model.bull].every(n=>Number.isFinite(n)&&n>0)||!session||!day||session>day)return null;
 const selected=mode==='bear'?0:mode==='bull'?2:1;
 const premium=mode==='premium'||mode==='bull';
 const thresholdActive=threshold!=null&&['discount','bear','premium','bull'].includes(mode);
 const labels=zh?['保守','基準','樂觀']:['Bear','Base','Bull'];
 const values=[model.bear,model.base,model.bull];
 const gaps=[c.downsideCase,c.discount,c.upsideCase];
 const gap=(n:number)=>n===0?t('持平','At value'):(n>0?t('折價 ','Discount '):t('溢價 ','Premium '))+Math.abs(n).toFixed(2)+'%';
 const measure=(i:number)=>premium?-gaps[i]:gaps[i];
 const stress=premium?2:0;
 const max=Math.max(...values,price);
 const rate=thresholdActive?(1+(premium?1:-1)*threshold/100):1;
 const cutoff=price/rate;
 const eps=method==='equity-forward-eps'||method==='workday-forward-eps';
 const evidence=Array.isArray(inputs)?inputs.filter(input=>Number.isFinite(input.value)&&input.label?.[lang]&&input.date&&input.date<=day):[];
 return <section className="qp-rationale" aria-label={symbol+t(' 估值理由',' valuation rationale')}>
  <div className="qp-reason-title">
   <b>{thresholdActive&&measure(selected)>=threshold?t('為何入選','Why it qualifies'):t('估值比較','Valuation comparison')}</b>
   <span>{labels[selected]} · {gap(gaps[selected])}{thresholdActive?' '+(measure(selected)>=threshold?'≥':'<')+' '+threshold+'%':''}</span>
  </div>
  <p>{t('收盤','Close')} {currency} {price.toFixed(2)} · {session}{day!==session&&t('（沿用）',' (carried)')}</p>
  <div className="qp-scenarios">
   {values.map((value,i)=><div className="qp-scenario" key={i} data-selected={selected===i}>
    <div><span>{labels[i]}　{value.toFixed(2)}</span><b>{gap(gaps[i])}</b></div>
    <div className="qp-track" aria-hidden="true"><i style={{width:value/max*100+'%'}}/><span style={{left:price/max*100+'%'}}/></div>
   </div>)}
  </div>
  <small>{t('直線為收盤，橫條為每股估值。價差不代表報酬。','Line = close. Bars = per-share values. Gaps do not predict returns.')}</small>
  <p>{thresholdActive?labels[stress]+t('情境',' case ')+(measure(stress)>=threshold?t('仍達門檻','clears the screen'):t('未達門檻','misses the screen'))+t('。','. '):''}
   {eps?t(method==='workday-forward-eps'?'以調整後 EPS 試算。':'以遠期 EPS 與假設本益比試算。','Based on modeled earnings and an assumed multiple.'):t('採用當期模型試算。','Uses this edition’s model.')}
   {basis||t('目前未提供完整估值假設，需查證輸入值。','Full assumptions unavailable. Verify inputs.')}
  </p>
  <details><summary>{t('核對算法、失效條件與來源','Check assumptions, sensitivity and sources')}</summary>
   <p>{t('研究日','Research date')} {day} · {t('折價','Discount')} = 1 − {price.toFixed(2)} ÷ {values[selected].toFixed(2)}{t('，負值表示溢價。','. A negative result is a premium.')}</p>
   {thresholdActive&&<p>{t('若收盤不變，','At the same close, ')}{labels[selected]}{premium?t('估值高於約 ',' value above about '):t('估值低於約 ',' value below about ')}{currency} {cutoff.toFixed(2)}{t(' 就不符合 ',' misses the ')}{threshold}% {t('門檻。判定採未捨入數值。','screen. Eligibility uses unrounded values.')}</p>}
   <p>{risk||t('核對最新財報、獲利能否持續與現金流。模型假設改變時須重新計算。','Recheck earnings persistence and cash flow in the next filing. Recalculate after assumptions change.')}</p>
   {evidence.length>0?<ul>{evidence.map((input,i)=><li key={i}>{input.label?.[lang]} {input.value.toLocaleString()} · {input.date} {safeSource(input.url)&&<a href={safeSource(input.url)}>{t('來源','Source')} ↗</a>}</li>)}</ul>:
    <p>{t('本批未附可逐項核對的財務輸入值。','No itemized financial inputs in this batch.')}</p>}
   <a href={'/'+(zh?'zh-hant':'en')+'/news/?group=official&q='+encodeURIComponent(symbol)}>{t('查看公告','Disclosures')} →</a>
  </details>
 </section>;
}
