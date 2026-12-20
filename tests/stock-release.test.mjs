import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readDlrFiling} from '../scripts/sec-archive-supplement.mjs';
import {normalizeQuarterly,validateQuarterly} from '../app/quarterly-engine.mjs';
import {collectPortfolioDaily,collectPortfolioAiHistory} from '../cloudflare/portfolio-daily-collection.mjs';
const fixture=(symbol,values)=>{
 const us={};
 for(const [k,v] of Object.entries(values))us[k]={units:{USD:[{start:'2026-01-01',end:'2026-03-31',val:v,filed:'2026-05-01',form:'10-Q',accn:'0000000001-26-000001'}]}};
 const c={cik:1,symbol};
 return normalizeQuarterly({...c,facts:{'us-gaap':us}},c,'2026-06-01');
};
test('broad purchases remain distinct from PP&E and are never added',()=>{
 const base={Revenues:100,PaymentsToAcquireProductiveAssets:14};
 const a=fixture('NVDA',base).quarters[0],b=fixture('FTNT',{...base,PaymentsToAcquirePropertyPlantAndEquipment:7}).quarters[0];
 assert.equal(a.capitalExpenditure,null);assert.equal(a.productiveAssetPurchases.value,14);
 assert.equal(b.capitalExpenditure.value,7);assert.equal(b.productiveAssetPurchases.value,14);
 assert.equal(fixture('DLR',{Revenues:100,PaymentsToDevelopRealEstateAssets:42}).quarters[0].capitalExpenditure,null);
});
test('only complete, same filing inputs can produce a separate subtotal',()=>{
 const data={Revenues:100,CostOfRevenue:28,SellingGeneralAndAdministrativeExpense:20};
 assert.equal(fixture('IBM',data).quarters[0].operatingSubtotal,null);
 const c=fixture('IBM',{...data,ResearchAndDevelopmentExpense:12});
 assert.equal(c.quarters[0].operatingSubtotal.value,40);assert.equal(c.quarters[0].operatingIncome,null);
 const release={version:1,asOf:'2026-06-01',retrievedAt:'2026-06-01T00:00:00Z',companies:[c]};
 validateQuarterly(release);
 c.quarters[0].costOfRevenue.accession='0000000001-26-000002';
 assert.throws(()=>validateQuarterly(release),/subtotal/);
});
test('parent-only archive parser handles USD scale and rejects conflicting or wrong issuer data',()=>{
 const end='2026-09-30', entry=[end,'2026-10-30','0001104659-26-120710'];
 const context=(id,start,extra='')=>'<xbrli:context id="'+id+'"><xbrli:entity><xbrli:identifier>0001297996</xbrli:identifier>'+extra+'</xbrli:entity><xbrli:period><xbrli:startDate>'+start+'</xbrli:startDate><xbrli:endDate>'+end+'</xbrli:endDate></xbrli:period></xbrli:context>';
 const tags=['Revenues','OperatingIncomeLoss','NetIncomeLoss','NetCashProvidedByUsedInOperatingActivities','PaymentsToDevelopRealEstateAssets'];
 const fact=(id,tag,num='1,200')=>'<ix:nonFraction contextRef="'+id+'" unitRef="usd" name="us-gaap:'+tag+'" format="ixt:num-dot-decimal" scale="3">'+num+'</ix:nonFraction>';
 const raw='<xbrli:unit id="usd"><xbrli:measure>iso4217:USD</xbrli:measure></xbrli:unit>'+
  context('q','2026-07-01')+context('y','2026-01-01')+context('segment','2026-01-01','<xbrli:segment/>')+
  tags.map(t=>fact('y',t)).join('')+tags.slice(0,3).map(t=>fact('q',t)).join('')+fact('segment','Revenues','999');
 assert.equal(readDlrFiling(raw,entry)[0].val,1200000);
 assert.throws(()=>readDlrFiling(raw+fact('y','Revenues','999'),entry),/Ambiguous/);
 assert.throws(()=>readDlrFiling(raw.replaceAll('0001297996','0000000001'),entry),/incomplete/);
});
test('quarterly bytes match the annual release',async()=>{
 const get=file=>readFile(new URL('../data/'+file+'.json',import.meta.url),'utf8');
 const q=await get('quarterly'),a=JSON.parse(await get('equities')),m=JSON.parse(await get('research-sync'));
 assert.equal(createHash('sha256').update(q).digest('hex'),m.quarterlySha256);
 const data=validateQuarterly(JSON.parse(q));assert.equal(a.retrievedAt,data.retrievedAt);
 assert.equal(data.companies.length,50);
 for(const c of data.companies)assert.ok(c.quarters.length>=8&&a.companies.some(i=>i.symbol===c.symbol&&i.cik===c.cik));
});
const env={SUPABASE_URL:'https://db.example',PORTFOLIO_COLLECTION_DB_KEY:'fixture',PORTFOLIO_MARKET_DATA_TOKEN:'fixture',PORTFOLIO_MARKET_DATA_RIGHTS:'commercial-display-storage'};
const scope={session:'2026-12-18',day:'2026-12-20',cutoff_at:'2026-12-20T10:00:00Z',symbols:['AMD']};
const now=new Date('2026-12-20T09:35:00Z');
test('an empty response or a missing write never reports a complete collection',async()=>{
 for(const reply of [{s:'no_data'},{s:'ok',symbol:['AMD'],t:[Date.parse('2026-12-18T05:00Z')/1000],c:[55]}]){
  const r=await collectPortfolioDaily(env,async u=>Response.json(u.hostname==='api.marketdata.app'?reply:u.pathname.endsWith('scope')?scope:{closes:0}),now);
  assert.equal(r.status,'partial');assert.equal(r.closes,0);
 }
 const out=await collectPortfolioAiHistory(env,async u=>Response.json(u.hostname==='api.marketdata.app'?
  {s:'ok',symbol:['AMD'],t:[Date.parse('2026-12-18T05:00Z')/1000],c:[55],l:[51],h:[58]}:
  u.pathname.endsWith('scope')?{anchor:scope.session,targets:[{session_date:scope.session,symbols:['AMD']}]}:0));
 assert.equal(out.status,'partial');
});
