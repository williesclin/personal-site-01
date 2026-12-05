const normalize = value => value.normalize('NFKD').toLowerCase().replace(/\p{Diacritic}/gu,'');
export const searchText = value => normalize(value.normalize('NFKC'));

const concepts = [
 ['semiconductor','semiconductores','semiconductors','半導体','반도체','半導體'],
 ['artificial intelligence','inteligencia artificial','人工知能','인공지능','人工智慧'],
 ['inflation','inflación','物価上昇','インフレ','인플레이션','通膨'],
 ['dividend','dividendo','dividendos','配当','배당','配息','分配金','분배금'],
 ['earnings','resultados financieros','決算','실적','財報'],
 ['gold','oro','金価格','금값','黃金'],
 ['interest rate','tipos de interés','金利','금리','利率'],
 ['bond','bonds','bono','bonos','債券','채권'],
 ['compare','comparison','比較','비교','comparar','comparación'],
 ['membership','会員','회원','membresía','suscripción','會員'],
];
const variants = new Map(concepts.flatMap(group=>{
 const alternatives=group.map(searchText);
 return alternatives.map(term=>[term,alternatives]);
}));

const instrumentNames = {
 NVDA:'エヌビディア 엔비디아',
 AMD:'エーエムディー 에이엠디',
 MSFT:'マイクロソフト 마이크로소프트',
 GOOGL:'アルファベット グーグル 알파벳 구글',
 AMZN:'アマゾン 아마존',
 AAPL:'アップル 애플',
 ORCL:'オラクル 오라클',
 INTC:'インテル 인텔',
 '2330':'台湾積体電路製造 台湾セミコンダクター 대만반도체제조회사 대만반도체',
 TSM:'台湾積体電路製造 台湾セミコンダクター 대만반도체제조회사 대만반도체',
 '7203':'トヨタ トヨタ自動車 도요타 토요타',
 '005930':'サムスン電子 삼성전자',
 '000660':'SKハイニックス SK하이닉스',
};
export const instrumentSearchNames = symbol => instrumentNames[symbol]??'';

const latinNextToCjk=/([a-z])(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])|([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])(?=[a-z])/gu;
const spanishConnectors=new Set(['de','del','el','la','los','las','y']);

export function searchTerms(query,locale) {
 if(!query)return [];
 const direct=variants.get(query);
 if(direct)return [direct];
 const split=locale==='ja'||locale==='ko'?query.replace(latinNextToCjk,'$1$2 '):query;
 const raw=split.split(/\s+/).filter(Boolean);
 const content=locale==='es'?raw.filter(token=>!spanishConnectors.has(token)):raw;
 return (content.length?content:raw).map(token=>variants.get(token)??[token]);
}
