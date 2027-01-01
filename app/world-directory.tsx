import React,{useEffect,useState} from 'react';
import {readingPublicLocale} from './localized-ui/scope.mjs';
import {directoryTitle,marketDirectory,markets,marketName,translate,listingName,listingRows,assetLink} from './world-listings.mjs';
import './world-directory.css';

const starter=['US-NVDA','EU-ASML','JP-7203','KR-005930','TW-2330','US-IVV','TW-0050','US-QQQM'];
const size=8;
const numberTags:Record<string,string>={'zh-hant':'zh-TW',en:'en-US',ja:'ja-JP',ko:'ko-KR',es:'es-ES'};
function readFilters(){
 const p=new URLSearchParams(typeof window==='undefined'?'':window.location.search);
 const type=p.get('type'),market=p.get('market'),page=Number(p.get('page'));
 return {type:type==='stock'||type==='etf'?type:'all',query:(p.get('q')||'').slice(0,120),
  market:markets.includes(market||'')?market||'':'',symbol:p.get('symbol')||'',
  page:Number.isSafeInteger(page)&&page>0?page:1};
}
export function WorldDirectory({locale:base}:{locale:string}){
 const locale=readingPublicLocale(base);
 const t=(...args:string[])=>translate(locale,...args);
 const [filters,set]=useState(readFilters);
 const {market,query,type,symbol}=filters;
 useEffect(()=>{
  const restore=()=>set(readFilters());
  window.addEventListener('popstate',restore);
  return ()=>window.removeEventListener('popstate',restore);
 },[]);
 function update(change:Partial<typeof filters>){
  const next={...filters,page:1,symbol:'',...change};
  const p=new URLSearchParams(location.search);
  for(const [k,v] of Object.entries({q:next.query,market:next.market,type:next.type==='all'?'':next.type,page:next.page===1?'':String(next.page),symbol:next.symbol})){
   if(v)p.set(k,v);else p.delete(k);
  }
  history.replaceState(history.state,'',location.pathname+(p.size?'?'+p:'')+location.hash);
  set(next);
  window.dispatchEvent(new Event('qpl-search-change'));
 }
 const rows=listingRows({market,query,type});
 const priority=(key:string)=>starter.includes(key)?starter.indexOf(key):starter.length;
 if(!market&&!query&&type==='all')rows.sort((a,b)=>priority(a.key)-priority(b.key));
 const pages=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(filters.page,pages),first=(page-1)*size;
 const focus=rows.find(x=>x.symbol===symbol&&x.market===market);
 const stock=t('Stock','股票','株式','주식','Acción');
 const label=(item:any)=>[marketName(locale,item.market),item.venue,item.currency,item.type==='etf'?'ETF':stock].filter(Boolean).join(' · ');
 const sales=focus?.sales;
 const deep=focus&&assetLink(locale,focus);
 const nativeUnits=['zh-hant','ko','ja'].includes(locale);
 const divisor=nativeUnits&&sales&&sales.amount>=1000?1000:1;
 const unit=divisor===1000?t('trillion','兆','兆','조','billones'):t('billion','億','億','억','mil millones');
 const fmt=new Intl.NumberFormat(numberTags[locale],{maximumFractionDigits:6});
 const name=t('Stock & ETF directory','股票與 ETF 目錄','株式・ETF一覧','주식 및 ETF 목록','Directorio de acciones y ETF');
 return <section id="instrument-directory" className="instrument-directory" aria-labelledby="instrument-directory-heading">
  <div className="public-section-head instrument-directory-heading">
   <h2 id="instrument-directory-heading">{name}</h2>
   <a className="btn primary" href="#comparison">{t('Open comparison tools','直接比較標的','比較ツール','비교 도구','Abrir comparación')} ↓</a>
  </div>
  <div className="eq-controls instrument-directory-controls">
   <label>{t('Find an instrument','搜尋標的','銘柄を検索','종목 검색','Buscar valor')}<input type="search" maxLength={120} value={query}
    onChange={e=>update({query:e.target.value})} placeholder={t('Ticker or company name','代號或公司名稱','コードまたは会社名','종목 코드 또는 회사명','Símbolo o empresa')}/></label>
   <label>{t('Asset type','標的類型','資産タイプ','자산 유형','Tipo de activo')}<select value={type} onChange={e=>update({type:e.target.value})}>
    <option value="all">{t('Stocks & ETFs','股票與 ETF','株式とETF','주식 및 ETF','Acciones y ETF')}</option><option value="stock">{t('Stocks','股票','株式','주식','Acciones')}</option><option value="etf">ETF</option>
   </select></label>
   <label>{t('Listing market','上市市場','上場市場','상장 시장','Mercado de cotización')}<select value={market} onChange={e=>update({market:e.target.value})}>
    <option value="">{t('All markets','全部市場','全市場','전체 시장','Todos los mercados')}</option>
    {markets.map(m=><option key={m} value={m}>{marketName(locale,m)}</option>)}
   </select></label>
  </div>
  {focus&&<article className="world-focus" aria-label={listingName(locale,focus)}>
   <div><small>{label(focus)}</small><h3>{focus.symbol} · {listingName(locale,focus)}</h3>
    {focus.names[0]!==listingName(locale,focus)&&<p>{focus.names[0]}</p>}
    {focus.symbol==='TSM'&&<p>NYSE · ADS</p>}
    {focus.source&&<a href={focus.source} target="_blank" rel="noopener noreferrer">{t('Listing reference','掛牌參考資料','上場情報','상장 정보','Referencia de cotización')} ↗</a>}
    {deep&&<a href={deep}>{t('Full profile','查看個股或基金','詳細を見る','상세 정보','Ver ficha completa')}{!deep.startsWith('/'+locale+'/')?' (EN)':''} →</a>}
   </div>
   {sales&&<div className="world-annual"><small>{t('Annual revenue · fiscal end','年度營收 · 財年截止','年間売上高 · 決算月','연간 매출 · 결산월','Ingresos anuales · cierre')} {sales.period}</small>
    <strong>{sales.currency} {fmt.format(sales.amount*(nativeUnits&&divisor===1?10:1)/divisor)} {unit}</strong>
    {focus.symbol==='6758'&&<small>{t('Continuing operations','持續營業部門','継続事業','계속영업','Operaciones continuadas')}</small>}
    <a href={sales.source} target="_blank" rel="noopener noreferrer">{t('Company disclosure','公司原始揭露','企業開示資料','기업 공시','Informe de la empresa')} ↗</a>
   </div>}
   <p>{t('Listing details and issuer disclosures only. No closing quote or valuation is shown here.','此處列掛牌資訊與公司揭露，不提供收盤報價或估值。','上場情報と企業開示のみです。終値や評価額は表示していません。','상장 정보와 기업 공시만 표시합니다. 종가와 평가액은 제공하지 않습니다.','Solo se muestran datos de cotización e informes de la empresa. No se incluye precio de cierre ni valoración.')}</p>
   <button type="button" className="btn" onClick={()=>update({symbol:'',page})}>{t('Close details','收合詳情','詳細を閉じる','상세 닫기','Cerrar detalles')}</button>
  </article>}
  {!focus&&symbol&&<p role="status">{t('Listing not found in this market.','本市場找不到這筆掛牌。','この市場に銘柄がありません。','이 시장에 해당 종목이 없습니다.','No se encontró el valor en este mercado.')}</p>}
  {rows.length>0?<>
   <div id="instrument-results" className="instrument-grid instrument-directory-results">
    {rows.slice(first,first+size).map(item=>{
     const p=new URLSearchParams({market:item.market,symbol:item.symbol});
     if(query)p.set('q',query);
     if(type!=='all')p.set('type',type);
     if(market&&page>1)p.set('page',String(page));
     const original=assetLink(locale,item);
     const href=!item.sales&&original?.startsWith('/'+locale+'/')?original:'/'+locale+'/research/?'+p+'#instrument-directory';
     return <a key={item.key} href={href} aria-current={focus?.key===item.key?'true':undefined}>
      <strong>{item.symbol}</strong><span>{listingName(locale,item)}</span>
      <small>{label(item)}</small>
     </a>;
    })}
   </div>
   <div className="instrument-directory-footer">
    <p role="status">{first+1}–{Math.min(first+size,rows.length)} / {rows.length} · {t('Listed here','已收錄掛牌','収録銘柄','수록 종목','Valores incluidos')}</p>
    {pages>1&&<nav className="instrument-directory-pagination" aria-label={name}>
     <button className="btn" type="button" aria-controls="instrument-results" disabled={page===1} onClick={()=>update({page:page-1})}>{t('Previous','上一頁','前へ','이전','Anterior')}</button>
     <button className="btn" type="button" aria-controls="instrument-results" disabled={page===pages} onClick={()=>update({page:page+1})}>{t('Next','下一頁','次へ','다음','Siguiente')}</button>
    </nav>}
   </div>
  </>:<div className="public-note" role="status">{t('No profiles match these filters.','找不到符合條件的標的。','該当する銘柄はありません。','조건에 맞는 종목이 없습니다.','No hay resultados con estos filtros.')} <button className="btn" onClick={()=>update({query:'',market:'',type:'all'})}>{t('Clear filters','清除篩選','絞り込みを解除','필터 초기화','Quitar filtros')}</button></div>}
  <nav className="instrument-directory-topics" aria-label={t('Related investment research','相關投資研究','関連調査','관련 리서치','Análisis relacionados')}>
   <a href="#research-preview">{t('Public research preview','公開研究預覽','公開調査プレビュー','공개 리서치 미리보기','Vista previa del análisis')} ↓</a>
   <a href={'/'+locale+'/library/biotech-etf-comparison/'}>{t('Biotech ETF comparison','生技 ETF 比較','バイオETF比較','바이오 ETF 비교','Comparativa de ETF biotecnológicos')} →</a>
   <a href={'/'+locale+'/digital/'}>{t('Digital asset research','加密資產研究','デジタル資産調査','디지털 자산 분석','Análisis de activos digitales')} →</a>
  </nav>
 </section>;
}

export function WorldLinks({locale:base}:{locale:string}){
 const locale=readingPublicLocale(base);
 return <nav className="world-nav" aria-label={directoryTitle(locale)}>
  <a href={marketDirectory(locale)}>{directoryTitle(locale)}</a>
  {markets.map(m=><a key={m} href={marketDirectory(locale,m)}>{marketName(locale,m)}</a>)}
 </nav>;
}
