import test from 'node:test';
import assert from 'node:assert/strict';
import {annualComparison,metricValue,draftFilters} from '../app/study-history.mjs';
import {safeReturnPath} from '../app/return-path.mjs';
import {initialJourney,validateJourney} from '../app/research-journey.mjs';
const years=[2025,2024,2023,2022].map(year=>({end:year+'-06-30',revenue:{value:2e9},grossProfit:{value:1e9}}));
const data=[{symbol:'A',years},{symbol:'B',years:[{end:'2024-12-31',revenue:{value:0}}]}];
test('annual view uses actual fiscal ends and leaves gaps empty',()=>{
 const result=annualComparison(data,['B','A'],'revenue','2023-2024');
 assert.deepEqual(result.rows.map(r=>[r.symbol,r.end,r.value]),[['B','2024-12-31',0],['A','2024-06-30',2],['B',null,null],['A','2023-06-30',2]]);
 assert.equal(annualComparison(data,['A'],'grossMargin','2024-2023').rows.length,3);
 assert.equal(metricValue(years[0],'grossMargin'),50);
 assert.equal(metricValue({revenue:{value:20},grossProfit:{value:null}},'grossMargin'),null);
 assert.equal(annualComparison(data,['C'],'revenue','2023-2024').rows.length,0);
});
test('old and new drafts preserve the original account schema',()=>{
 const original=initialJourney(),allowed=['revenue','grossMargin'];
 const draft=JSON.parse(JSON.stringify({...original,metric:'grossMargin',years:'2023-2024'}));
 assert.deepEqual(validateJourney(draft),original);
 assert.deepEqual(draftFilters(draft,allowed),{metric:'grossMargin',years:'2023-2024'});
 assert.deepEqual(draftFilters(original,allowed),{metric:'revenue',years:''});
});
test('only the study route retains the year filter, never notes',()=>{
 const path='/en/study/?metric=grossMargin&years=2023-2024';
 assert.equal(safeReturnPath(path+'&notes=hello'),path);
 assert.equal(safeReturnPath('/en/study/?years=invalid'),'/en/study/');
 assert.equal(safeReturnPath('/en/news/?years=2023-2024'),'/en/news/');
});
test('wait for membership before choosing the study dataset',async()=>{
 const {studyScope}=await import('../app/study-history.mjs');
 assert.equal(studyScope({status:'loading'}),null);
 for(const plan of ['research','pro'])assert.equal(studyScope({status:'ready',access:{plan}}),'full');
 for(const status of ['error','anonymous','loading-expired','ready'])assert.equal(studyScope({status,access:{plan:'free'}}),'preview');
});
