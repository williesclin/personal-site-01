import {memberEditionHref} from './member-edition-links.mjs';
import {readResearchReportFilters,publicResearchReports} from './research-edition-public.mjs';
import {findPublicInstrument} from './instrument-catalog.mjs';
import {newsReaderHref,articleDirectoryHref} from './news-reader-state.mjs';

export function reportDestination(locale,symbol,market,day=""){
 const query=new URLSearchParams();
 if(['TW','US','JP','KR'].includes(market))query.set('market',market);
 const asset=symbol&&findPublicInstrument(symbol);
 if(asset&&(!query.has('market')||asset.market===market+'-listed'))query.set('symbol',asset.symbol);
 if(!asset&&symbol&&publicResearchReports(locale).some(item=>item.primary?.symbol===symbol&&(!market||item.primary.market===market)))query.set('symbol',symbol);
 const date=readResearchReportFilters(new URLSearchParams({day}).toString()).day;
 if(date)query.set('day',date);
 return '/'+locale+'/reports/' +(query.size?'?'+query:'');
}
export function readingLinks(locale,path,search){
 const id=path.match(/\/reports\/([a-z0-9-]+)\/$/)?.[1];
 const primary=id&&publicResearchReports(locale).find(item=>item.id===id)?.primary;
 const filter=readResearchReportFilters(search);
 const market=primary?.market||filter.market;
 const symbol=primary?.symbol||filter.symbol;
 const news={market:['TW','US','JP','KR'].includes(market)?market:'',q:symbol||'',from:filter.day,to:filter.day};
 return [newsReaderHref(locale,{...news,group:'official'}),articleDirectoryHref(locale,news),
  reportDestination(locale,symbol,market,id?'':filter.day),memberEditionHref(locale,'reports')];
}
export function reportResume(view,search){
 const p=new URLSearchParams(search);
 if(view!=='daily-action'||p.get('editionSection')!=='reports'||p.has('valueScreen'))return;
 const clean=new URLSearchParams({editionSection:'reports'});
 const type=p.get('reportType');
 if(['stock','fund','market'].includes(type))clean.set('reportType',type);
 return clean;
}
