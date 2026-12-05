import {researchLocaleTags} from './research-edition-public.mjs';

const figures = [
 ['2025-10',367.47], ['2026-09',511.86], ['2026-10',586.89],
] as const;

const labels = {
 ja:['TSMCの月次連結売上高','単位：10億台湾ドル'],
 ko:['TSMC 월간 연결 매출','단위: 10억 대만 달러'],
 es:['Ingresos mensuales consolidados de TSMC','Miles de millones de dólares taiwaneses'],
};
export function MonthlyRevenueChart({locale}:{locale:keyof typeof labels}){
 const copy=labels[locale];
 const date=new Intl.DateTimeFormat(researchLocaleTags[locale],{year:'numeric',month:'short',timeZone:'UTC'});
 const number=new Intl.NumberFormat(researchLocaleTags[locale],{minimumFractionDigits:2,maximumFractionDigits:2});
 return <figure className="news-article-figure monthly-revenue-chart" data-visual-role="evidence">
  <figcaption><strong>{copy[0]}</strong><span>{copy[1]}</span></figcaption>
  <ul>
   {figures.map(([month,value])=><li key={month}>
    <time dateTime={month}>{date.format(new Date(month+'-01T00:00:00Z'))}</time>
    <strong>{number.format(value)}</strong>
    <div className="monthly-revenue-track" aria-hidden="true"><span style={{width:(value/600*100)+'%'}}/></div>
   </li>)}
  </ul>
 </figure>;
}
