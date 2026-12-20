// Two holes in the parent issuer's Companyfacts series. Read the filed iXBRL
// rather than borrowing figures from the operating partnership or a segment.
const archives=[
 ['2026-06-30','2026-07-31','0001104659-26-089296'],
 ['2026-09-30','2026-10-30','0001104659-26-120710']
];
const tags = ['Revenues','OperatingIncomeLoss','NetIncomeLoss','NetCashProvidedByUsedInOperatingActivities','PaymentsToDevelopRealEstateAssets'];
const attr=(s,k)=>s.match(new RegExp('(?:^|\\s)'+k+'="([^"]+)"','i'))?.[1];
export function readDlrFiling(html,[end,filed,accn]){
 const result=new Map(), periods=new Map(), units=new Set();
 for(const [,attrs,body] of html.matchAll(/<xbrli:unit\b([^>]*)>([\s\S]*?)<\/xbrli:unit>/gi)){
  const id=attr(attrs,'id');
  if(id&&/^<xbrli:measure>iso4217:USD<\/xbrli:measure>$/i.test(body.replace(/\s/g,'')))units.add(id);
 }
 const quarter=end==='2026-06-30'?'2026-04-01':'2026-07-01';
 for(const [,attrs,body] of html.matchAll(/<xbrli:context\b([^>]*)>([\s\S]*?)<\/xbrli:context>/gi)){
  const m=body.replace(/>\s+</g,'><').trim().match(/^<xbrli:entity><xbrli:identifier[^>]*>0001297996<\/xbrli:identifier><\/xbrli:entity><xbrli:period><xbrli:startDate>([\d-]+)<\/xbrli:startDate><xbrli:endDate>([\d-]+)<\/xbrli:endDate><\/xbrli:period>$/i);
  const id=attr(attrs,'id');
  if(id&&m&&m[2]===end&&[quarter,'2026-01-01'].includes(m[1])) periods.set(id,m[1]);
 }
 for(const [,attrs,body] of html.matchAll(/<ix:nonFraction\b([^>]*)>([^<]+)<\/ix:nonFraction>/gi)){
  const name=attr(attrs,'name'),start=periods.get(attr(attrs,'contextRef'));
  if(!start||!units.has(attr(attrs,'unitRef'))||!name?.startsWith('us-gaap:'))continue;
  const tag=name.slice(8);
  if(!tags.includes(tag)||attr(attrs,'scale')!=='3'||attr(attrs,'format')!=='ixt:num-dot-decimal'||!/^(?:\d{1,3}(?:,\d{3})+|\d+)$/.test(body.trim()))continue;
  const val=Number(body.replaceAll(',',''))*1000*(attr(attrs,'sign')==='-'?-1:1);
  const key=tag+'/'+start;
  if(!Number.isSafeInteger(val)||(result.has(key)&&result.get(key).val!==val))throw Error('Ambiguous DLR filing');
  result.set(key,{tag,start,end,filed,accn,form:'10-Q',val});
 }
 if(!tags.every((t,i)=>result.has(t+'/2026-01-01')&&(i>=3||result.has(t+'/'+quarter))))throw Error('DLR consolidated facts incomplete');
 return [...result.values()];
}

export async function supplementDlr(raw,asOf,download){
 if(Number(raw.cik)!==1297996)throw Error('Wrong archive issuer');
 const data=raw.facts['us-gaap'];
 for(const entry of archives){
  const [end,filed,accn]=entry;
  if(filed>asOf||tags.every(tag=>data[tag]?.units?.USD?.some(f=>f.end===end&&f.start==='2026-01-01'&&f.filed<=asOf&&Number.isFinite(f.val))))continue;
  const url='https://www.sec.gov/Archives/edgar/data/1297996/'+accn.replaceAll('-','')+'/dlr-'+end.replaceAll('-','')+'x10q.htm';
  const additions=readDlrFiling(await download(url),entry);
  for(const {tag,...fact} of additions){
   data[tag]??={units:{}}; const series=data[tag].units.USD??=[];
   if(series.some(f=>f.accn===accn&&f.start===fact.start&&f.end===end&&f.val!==fact.val))throw Error('DLR conflict with SEC Companyfacts');
   if(!series.some(f=>f.start===fact.start&&f.end===end&&f.filed>=filed&&f.filed<=asOf))series.push({...fact,archive:url});
  }
 }
}
