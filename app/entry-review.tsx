// Only flag a reviewed historical edition. A new article requires its own dated assessment.
const archive:Record<string,Record<string,string>>={
 '0050-006208-entry-watch-december-2026':{
  en:'Check a subsequent official close and trading costs before reassessing the breakout.',
  ja:'次の公式終値と取引費用を確認するまでは、当時の条件を適用できません。',
  ko:'이후의 공식 종가와 거래 비용을 확인해 돌파 조건을 다시 평가해야 합니다.',
  es:'Para revisar la ruptura hacen falta un cierre oficial posterior y los costes de negociación.',
  'zh-hant':'重新評估突破條件前，請核對後續正式收盤價與交易成本。',
 },
 'sgov-30-day-sec-yield-vs-trailing-yield':{
  en:'Compare the latest issuer figures using the same definitions and reporting dates.',
  ja:'運用会社の最新利回りを、計算方法と基準日をそろえて比較してください。',
  ko:'발행사가 발표한 최신 수익률을 같은 산식과 기준일로 비교하세요.',
  es:'Contrasta las cifras más recientes del emisor con las mismas definiciones y fechas.',
  'zh-hant':'請先核對發行商最新公布的收益率、計算口徑與資料日期。',
 },
};
const labels:Record<string,string>={
 en:'Historical analysis','zh-hant':'歷史分析',ja:'過去の分析',ko:'과거 분석',es:'Análisis histórico',
};
export function EntryReview({item,locale,detail=false}:{item:{id:string;updated:string};locale:string;detail?:boolean}){
 const entry=Object.hasOwn(archive,item.id)&&archive[item.id];
 if(!entry||item.updated>'2026-12-04')return null;
 if(!detail)return <span className="entry-history">{labels[locale]??labels.en}</span>;
 const pending:Record<string,string>={
  'zh-hant':'歷史分析，進場條件尚未重新評估',ja:'過去の分析です。購入条件は再評価していません。',
  ko:'과거 분석입니다. 진입 조건은 재평가되지 않았습니다.',es:'Análisis histórico. Las condiciones de entrada siguen sin revisar.',
 };
 return <aside className="entry-review">
  <strong>{pending[locale]??'Historical analysis. Entry conditions have not been reassessed.'}</strong>
  <span>{entry[locale]??entry.en}</span>
 </aside>;
}
