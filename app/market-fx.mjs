export const fxFields=/** @type {const} */ ([
 {key:'usdTwd',pair:'USD/TWD',unit:'TWD'},
 {key:'usdJpy',pair:'USD/JPY',unit:'JPY'},
 {key:'jpyTwd',pair:'JPY/TWD',unit:'TWD',formula:'USD/TWD ÷ USD/JPY'},
 {key:'eurUsd',pair:'EUR/USD',unit:'USD'},
 {key:'eurTwd',pair:'EUR/TWD',unit:'TWD',formula:'EUR/USD × USD/TWD'},
]);

export const fxSeries=[
 ...fxFields.map(field=>({...field,id:'h10-'+field.key,source:'h10'})),
 {...fxFields[3],id:'ecb-eurUsd',source:'ecb'},
 {...fxFields[1],id:'ecb-usdJpy',source:'ecb',formula:'EUR/JPY ÷ EUR/USD'},
];

const defaultFxSeries=fxSeries[0].id;

export function readFxSelection(search=''){
 const params=new URLSearchParams(search);
 const requested=params.get('fx');
 const seriesId=fxSeries.find(series=>series.id===requested)?.id??defaultFxSeries;
 return {seriesId,range:params.get('fxRange')==='last30'?'last30':'all'};
}

export function writeFxSelection(params,{seriesId,range}){
 if(seriesId!==defaultFxSeries&&fxSeries.some(series=>series.id===seriesId))params.set('fx',seriesId);
 else params.delete('fx');
 if(range==='last30')params.set('fxRange','last30');
 else params.delete('fxRange');
 return params;
}

export function fxSelectionQuery(selection){
 const params=writeFxSelection(new URLSearchParams(),selection);
 return params.size?'?'+params.toString():'';
}
