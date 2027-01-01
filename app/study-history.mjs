export function metricValue(period,key){
 const raw=period?.[key]?.value;
 if(key!=='grossMargin')return Number.isFinite(raw)?raw/1e9:null;
 const sales=period?.revenue?.value, profit=period?.grossProfit?.value;
 return Number.isFinite(sales)&&sales>0&&Number.isFinite(profit)?100*profit/sales:null;
}
export function fiscalRange(value){
 const match=/^(\d{4})-(\d{4})$/.exec(value);
 return match&&match[1]<=match[2]?match[0]:'';
}
export function annualComparison(companies,symbols,metric,range){
 const bySymbol=symbols.map(symbol=>companies?.find(c=>c.symbol===symbol)?.years??[]);
 const years=[...new Set(bySymbol.flat().map(row=>row.end?.slice(0,4)).filter(y=>/^\d{4}$/.test(y)))].sort();
 const [start,end]=fiscalRange(range).split('-');
 const from=years.includes(start)&&years.includes(end)?start:years.at(-3)??years[0];
 const to=years.includes(start)&&years.includes(end)?end:years.at(-1);
 const rows=years.filter(y=>y>=from&&y<=to).reverse().flatMap(year=>symbols.flatMap((symbol,index)=>{
  const periods=bySymbol[index].filter(row=>row.end?.slice(0,4)===year);
  if(!periods.length)return [{year,symbol,end:null,value:null}];
  return periods.map(row=>({year,symbol,end:row.end,value:metricValue(row,metric)}));
 }));
 return {years,from,to,rows};
}
export function draftFilters(draft,metrics){
 return {metric:metrics.includes(draft?.metric)?draft.metric:'revenue',years:fiscalRange(draft?.years)};
}
export function studyScope(member){
 if(member.status==='loading')return null;
 return member.status==='ready'&&['research','pro'].includes(member.access?.plan)?'full':'preview';
}
