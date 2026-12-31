import assert from 'node:assert/strict';
import test from 'node:test';
import {publishedNews} from '../app/news-articles.mjs';
import {
 HOME_RESEARCH_TOPICS, filterHomeResearchArticles, homeResearchQuery, homeResearchTickerOptions,
 homeResearchTopicIds, readHomeResearchFilters,
} from '../app/home-research-topics.mjs';

const byId = id => publishedNews.find(article => article.id === id);
const fixture = (id, title, overrides = {}) => ({
 id, status:'published', published:'2026-12-04', updated:'2026-12-04', category:'industry-analysis', market:'US',
 en:{title}, 'zh-hant':{title}, ...overrides,
});

test('home research separates AI and semiconductors and preserves their combined archive', () => {
 assert.deepEqual(HOME_RESEARCH_TOPICS.map(topic => topic.id), ['etf','ai','semiconductors','earnings','market-trends','biotech','crypto']);
 assert.deepEqual(homeResearchTopicIds(byId('sgov-30-day-sec-yield-vs-trailing-yield')), ['etf']);
 assert.deepEqual(homeResearchTopicIds(byId('nvda-fy27-q3-extra-week-and-margins')), ['semiconductors','earnings','ai-semiconductors']);
 assert.deepEqual(homeResearchTopicIds(byId('jpx-690a-691a-listing-2026')), ['etf','semiconductors','ai-semiconductors']);
 assert.deepEqual(homeResearchTopicIds(byId('wday-stock-research')), ['earnings']);
 assert.ok(homeResearchTopicIds(byId('japan-korea-currency-swap-2026')).includes('market-trends'));
 assert.ok(homeResearchTopicIds(byId('hyundai-ulsan-ev-ramp-2026')).includes('market-trends'));
 const ai=fixture('ai-demand','Artificial intelligence adoption');
 const legacy=fixture('legacy','Market outlook',{topics:['ai-semiconductors']});
 const articles=[ai,legacy,byId('jpx-690a-691a-listing-2026')];
 assert.deepEqual(filterHomeResearchArticles(articles,{topic:'ai'}).map(item=>item.id),[ai.id]);
 assert.deepEqual(filterHomeResearchArticles(articles,{topic:'semiconductors'}).map(item=>item.id),['jpx-690a-691a-listing-2026']);
 assert.equal(filterHomeResearchArticles(articles,{topic:'ai-semiconductors'}).length,3);
});

test('biotech and crypto use explicit editorial tags and primary topics', () => {
 const incidental = fixture('market-outlook','Healthcare services and market demand', {
  en:{title:'Healthcare services and market demand',summary:'Also mentions a biotech firm and a crypto platform.'},
 });
 const biotech = fixture('biotech-funds','Comparing two biotech ETFs');
 const crypto = fixture('stablecoin','An introduction to stablecoin reserve disclosures');
 const tagged = fixture('sector-note','How to check issuer documentation',{homeTopics:['biotech']});
 const draft = fixture('unreleased','Ethereum protocol activity',{status:'draft'});
 const all = [incidental,biotech,crypto,tagged,draft];
 assert.deepEqual(homeResearchTopicIds(incidental),[]);
 assert.deepEqual(homeResearchTopicIds(biotech),['etf','biotech']);
 assert.deepEqual(filterHomeResearchArticles(all,{topic:'biotech'}).map(item=>item.id),['biotech-funds','sector-note']);
 assert.deepEqual(filterHomeResearchArticles(all,{topic:'crypto'}).map(item=>item.id),['stablecoin']);
});

test('ticker searches respect market-qualified listings and explicit Asian ticker subjects', () => {
 const matches = filters => filterHomeResearchArticles(publishedNews,filters).map(item => item.id);
 assert.ok(matches({symbol:'2330.TW'}).includes('tsmc-october-2026-revenue'));
 assert.ok(matches({symbol:'TSM',market:'US'}).includes('tsmc-october-2026-revenue'));
 assert.deepEqual(matches({symbol:'TSM',market:'TW'}),[]);
 assert.deepEqual(matches({symbol:'006208.TW',market:'US'}),[]);
 assert.deepEqual(matches({symbol:'690A.T'}),['jpx-690a-691a-listing-2026']);
 assert.deepEqual(matches({symbol:'005380.KS'}),['hyundai-ulsan-ev-ramp-2026']);
 assert.ok(matches({symbol:'006208'}).includes('006208-fund-research'));
 assert.deepEqual(homeResearchTickerOptions(publishedNews,{market:'JP'}).map(item=>item.symbol),['690A','691A']);
});

test('home URLs round-trip topic, type, view and ticker without altering calendar state', () => {
 const search = '?newsMarket=KR&newsTopic=biotech&newsView=symbol&newsType=research&newsSymbol=005380.ks&calMarket=JP';
 const filters = readHomeResearchFilters(search);
 assert.deepEqual(filters,{view:'symbol',type:'research',market:'KR',topic:'biotech',symbol:'005380.KS'});
 const changed = homeResearchQuery({...filters,view:'topic',type:'latest'},search);
 assert.equal(changed.get('calMarket'),'JP');
 assert.equal(changed.has('newsView'),false);
 assert.equal(changed.has('newsType'),false);
 assert.equal(readHomeResearchFilters(changed).symbol,'005380.KS');
 assert.deepEqual(readHomeResearchFilters('?newsMarket=ZZ&newsTopic=nope&newsSymbol=%3Cscript%3E'),
  {view:'topic',type:'latest',market:'',topic:'',symbol:''});
});

test('announcement topics use source text and sector, independent of displayed language',async()=>{
 const {matchesAnnouncementTopic:matches}=await import('../app/home-research-topics.mjs');
 const filings=[
  {symbols:['QQQ'],titles:{en:'QQQ filed SEC Form N-CEN'}},
  {symbols:['AMAT'],titles:{en:'Applied Materials filed SEC Form 10-K'}},
  {symbols:['000660'],title:{en:'SK hynix presents AI memory technologies'}},
  {symbols:[],titles:{zh:'新藥臨床試驗結果'}},
  {symbols:[],titles:{en:'New disclosure'},summaries:{zh:'比特幣持倉更新'}},
 ];
 for(const [topic,indices] of [['',[0,1,2,3,4]],['ai',[2]],['semiconductors',[1]],['biotech',[3]],['crypto',[4]]]){
  assert.deepEqual(filings.flatMap((item,i)=>matches(item,topic)?[i]:[]),indices);
 }
 assert.ok(!matches(filings[0],'invalid'));
});
