import {listings} from './world-listings.mjs';
import {instruments} from './instrument-catalog.mjs';

export function listingStudyHref(locale,market,symbol,query=new URLSearchParams()){
 const params=new URLSearchParams(query);
 params.set('listingMarket',market);
 params.set('listingSymbol',symbol);
 return '/'+locale+'/study/?'+params;
}
export function studyListing(params){
 if(params.has('saved')||(!params.has('listingMarket')&&!params.has('listingSymbol')))return null;
 const item=listings.find(row=>row.market===params.get('listingMarket')&&row.symbol===params.get('listingSymbol'));
 const supported=!!item&&instruments.some(x=>x.symbol===item.symbol&&x.market===item.market+'-listed');
 return {item,supported};
}
export function addToStudy(base,symbol){
 if(base.symbols.includes(symbol))return {journey:base,replace:''};
 if(base.symbols.length>=6)return {journey:base,replace:symbol};
 return {journey:{...base,symbols:[...base.symbols,symbol]},replace:''};
}
