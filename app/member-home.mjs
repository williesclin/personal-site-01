import {workspaceHref,memberPublicHref} from './workspace-locale.mjs';
import {screenParams} from './value-screen.mjs';

const labels={
 'zh-hant':['從公開研究開始','持倉尚待確認','尚無持倉，可直接開始選股','檢視我的持倉','公開報告','標的目錄','持倉管理','每日研究','自選清單','台股','美股','低估','高估','估值與收盤資料待確認','持倉待檢視'],
 en:['Explore public research','Holdings not yet confirmed','Screen stocks without adding holdings','Review my holdings','Public reports','Stock directory','Manage holdings','Daily research','Watchlist','Taiwan','US','Undervalued','Overvalued','Checking valuations and closing prices','Holdings to review'],
 ja:['公開調査を見る','保有情報の確認待ち','保有銘柄なしでも検索可能','保有銘柄を確認','公開レポート','銘柄一覧','保有銘柄管理','日次調査','お気に入り','台湾','米国','割安','割高','評価と終値の確認待ち','要確認'],
 ko:['공개 리서치 보기','보유 정보 확인 중','보유 종목 없이도 검색 가능','보유 종목 확인','공개 보고서','종목 목록','보유 종목 관리','일일 리서치','관심 종목','대만','미국','저평가','고평가','평가와 종가 확인 중','검토 필요'],
 es:['Explora el análisis público','Posiciones por confirmar','Filtra sin añadir posiciones','Revisar mi cartera','Informes públicos','Directorio','Gestionar cartera','Análisis diario','Seguimiento','Taiwán','EE. UU.','Infravaloradas','Sobrevaloradas','Valoración y cierre por confirmar','Posiciones por revisar']
};
export function homePaths(locale,plan,positions,reviewCount=null){
 const t=labels[locale]||labels.en;
 const paid=['pro','research'].includes(plan);
 const held=Array.isArray(positions)?new Set(positions.map(x=>x.market+':'+x.symbol)).size:null;
 const title=held===null?t[1]:!held?(paid?t[2]:t[0]):t[3]+' · '+held;
 const hint=paid&&held>0?(reviewCount===null?t[13]:reviewCount>0?t[14]+' · '+reviewCount:''):'';
 const portfolio=[t[6],workspaceHref(locale,'portfolio')];
 const reports=[t[4],memberPublicHref(locale,'/reports/')];
 const directory=[t[5],memberPublicHref(locale,'/research/')];
 const daily=[t[7],workspaceHref(locale,'daily-action')];
 const watch=[t[8],workspaceHref(locale,'watchlist')];
 const markets=['TW','US'].flatMap((market,i)=>['discount','premium'].map((kind,j)=>[
  t[9+i]+' · '+t[11+j],workspaceHref(locale,'daily-action',screenParams(kind,{market}))]));
 const links=!paid?(held?[portfolio,reports,directory]:[reports,directory,portfolio]):
  held?[daily,portfolio,watch,...markets,reports]:[...markets,daily,watch,reports,portfolio];
 return {title,hint,links,held};
}

// Incomplete receipts must not be interpreted as zero results or crash the dashboard.
export function usableHomeJournal(data){
 if(!data||data.day!==null&&typeof data.day!=='string')return false;
 const batch=data.valuations;
 if(!batch)return true;
 const run=batch.run;
 if(run&&![run.listings,run.ready,run.withCurrentQuotes].every(n=>Number.isSafeInteger(n)&&n>=0))return false;
 return Array.isArray(batch.listings)&&batch.listings.every(v=>v&&typeof v.symbol==='string'&&
   Array.isArray(v.evidence)&&Array.isArray(v.inputs)&&Array.isArray(v.missingDetails));
}
