const issuerUrl = 'https://www.ishares.com/us/products/239561/ishares-gold-trust';
const fxUrl = 'https://www.federalreserve.gov/releases/h10/hist/dat00_ta.htm';

export const iauSources = [
 {url:issuerUrl,label:'iShares IAU · product facts and Data Download Excel (Historical tab)',labelZh:'iShares IAU · 產品資料與 Data Download Excel（Historical 工作表）'},
 {url:fxUrl,label:'Federal Reserve H.10 · historical Taiwan dollar rates',labelZh:'聯準會 H.10 · 新台幣歷史匯率'},
];

export const iauEvidence = {
 start:{date:'2026-11-23',nav:68.908111,fx:32.87},
 end:{date:'2026-11-27',nav:68.285213,fx:32.94},
 snapshot:{date:'2026-12-04',nav:69.99,close:71.13,annualFee:0.0025,medianSpread:0.0001},
};

const {start,end,snapshot} = iauEvidence;
export const iauCalculations = {
 usdReturn:end.nav/start.nav-1,
 twdReturn:(end.nav*end.fx)/(start.nav*start.fx)-1,
 closePremium:snapshot.close/snapshot.nav-1,
};

export const iauArticle = {
 en:{
  title:'IAU gold trust: calculate USD and TWD NAV returns',
  summary:'Use dated iShares and Federal Reserve figures to reproduce IAU’s USD and TWD returns and distinguish its net asset value from the price you pay.',
  sections:[
   ['What a share of IAU represents','iShares Gold Trust holds physical gold bullion and seeks to reflect the price of bullion. Each share represents a fractional interest in the trust. Gold produces no operating earnings or bond coupon. A gold-mining fund also takes on the operating and equity-market risks of its holdings.'],
   ['How the sponsor fee and the trading price affect cost','iShares discloses a 0.25% annual sponsor fee. Ongoing trust expenses can reduce the amount of gold represented by each share. To assess a trade, compare the price with the same day’s NAV and check the bid–ask spread and commissions. The premium below uses the issuer’s published rounded closing price divided by its rounded NAV, minus one. The 30-day median spread summarizes past quotes.'],
   ['Reproduce the return using matching dates','Download the Historical worksheet from the iShares product page and look up NAV per Share on November 23 and 27. Match those dates in the Federal Reserve H.10 Taiwan dollar table, using TWD per USD. USD NAV return = ending NAV ÷ starting NAV − 1. TWD NAV return = (ending NAV × ending FX) ÷ (starting NAV × starting FX) − 1. Both calculations use the published NAV, which already reflects the trust’s expenses. These reference returns exclude execution costs and taxes. The actual result depends on your execution price and exchange rate.'],
  ],
  figure:{title:'IAU closing price and NAV on December 4, 2026',unit:'USD per share',labels:['Net asset value','Closing price'],note:'Same-day issuer figures, rounded to cents. The period return below uses NAV on November 23 and 27.'},
  evidence:{title:'Reproduce the NAV return',metric:'Metric',nav:'NAV (USD/share)',fx:'USD/TWD (TWD per USD)',usd:'USD NAV return',twd:'TWD NAV return',snapshot:'Trading figures',fee:'Annual sponsor fee',spread:'30-day median bid–ask spread',premium:'Close-to-NAV premium, calculated'},
 },
 'zh-hant':{
  title:'IAU 黃金信託：重算美元與台幣淨值報酬',
  summary:'用 iShares 和聯準會的具日期資料重算 IAU 美元及台幣報酬，並分辨每單位淨值與成交價格。',
  sections:[
   ['每單位 IAU 代表什麼','iShares Gold Trust 持有實體金條，以反映金條價格表現為目標。每單位代表信託的部分權益。黃金本身沒有企業營業獲利或債券票息。金礦股基金還會承擔成分股的營運及股市風險。'],
   ['信託費用與成交價格如何影響成本','iShares 公布的年度贊助人費用率為 0.25%。信託持續支出可能讓每單位對應的黃金量逐步減少。交易前可用同日淨值核對市價，再查看買賣價差與手續費。下方溢價用發行人公布、四捨五入至小數點後兩位的收盤價除以同日淨值，再減一。30 日買賣價差中位數反映歷史報價。'],
   ['以相同起訖日重算淨值報酬','從 iShares 產品頁下載 Excel，打開 Historical 工作表，找出 11 月 23 日與 27 日的每單位淨值，再用聯準會 H.10 台幣表查同兩天每美元可兌換的台幣金額。美元淨值報酬＝期末淨值 ÷ 期初淨值 − 1。台幣淨值報酬＝（期末淨值 × 期末匯率）÷（期初淨值 × 期初匯率）− 1。公布的淨值已反映信託費用。這裡的參考報酬未計入交易成本與稅費，實際報酬會隨成交價格及換匯匯率而變動。'],
  ],
  figure:{title:'2026 年 12 月 4 日 IAU 收盤價與淨值',unit:'美元／單位',labels:['每單位淨值','收盤價'],note:'數字為發行人同日公布、四捨五入至美分的數值。下方期間報酬使用 11 月 23 日與 27 日的淨值。'},
  evidence:{title:'重算淨值報酬',metric:'指標',nav:'淨值（美元／單位）',fx:'USD/TWD（台幣／美元）',usd:'美元淨值報酬',twd:'台幣淨值報酬',snapshot:'交易參考數據',fee:'年度贊助人費用率',spread:'30 日買賣價差中位數',premium:'收盤價相對淨值溢價（計算值）'},
 },
 ja:{
  title:'IAU金信託のリターンを米ドルと台湾ドルで計算する',
  summary:'iSharesと米連邦準備制度の公表値を使って、IAUの米ドル建て・台湾ドル建てリターンを再計算し、純資産価値と取引価格の違いを確認します。',
  sections:[
   ['IAUの1口が表すもの','iShares Gold Trustは金地金を保有し、金地金価格の値動きを反映することを目指します。1口は信託の持分を表します。金自体は企業の営業利益や債券の利息を生みません。金鉱株ファンドには、組入企業の事業リスクや株式市場のリスクもあります。'],
   ['スポンサー報酬と取引価格が費用に与える影響','iSharesが公表する年間スポンサー報酬率は0.25%です。継続的な費用により、1口に対応する金の量は減少することがあります。取引時は同日のNAVと市場価格を比べ、売買スプレッドと手数料も確認します。下記のプレミアムは、公表されたセント単位の終値を同日のNAVで割り、1を引いた値です。30日間のスプレッド中央値は過去の気配値に基づきます。'],
   ['開始日と終了日をそろえてリターンを再計算する','iSharesの商品ページからExcelを取得し、Historicalシートで11月23日と27日の1口当たりNAVを確認します。米連邦準備制度のH.10で同じ日付の対米ドル台湾ドル相場を調べます。米ドル建てNAVリターン＝終了時NAV÷開始時NAV−1。台湾ドル建てNAVリターン＝（終了時NAV×終了時為替レート）÷（開始時NAV×開始時為替レート）−1。公表NAVには信託費用が反映されています。この参考リターンには取引費用や税金を含めていません。実際のリターンは約定価格や適用為替レートで変わります。'],
  ],
  sourceLabels:['iShares IAU｜商品情報とExcelデータ（Historicalシート）','米連邦準備制度 H.10｜台湾ドルの過去の為替レート'],
  figure:{title:'2026年12月4日のIAU終値とNAV',unit:'米ドル／口',labels:['純資産価値（NAV）','終値'],note:'同日の発行体公表値をセント単位で表示しています。期間リターンには11月23日と27日のNAVを使用しています。'},
  evidence:{title:'NAVリターンを再計算する',metric:'指標',nav:'NAV（米ドル／口）',fx:'USD/TWD（台湾ドル／米ドル）',usd:'米ドル建てNAVリターン',twd:'台湾ドル建てNAVリターン',snapshot:'取引の参考値',fee:'年間スポンサー報酬率',spread:'売買スプレッドの30日中央値',premium:'終値の対NAVプレミアム（計算値）'},
 },
 ko:{
  title:'IAU 금 신탁의 미국 달러·대만 달러 수익률 계산',
  summary:'iShares와 미국 연방준비제도의 공시 자료로 IAU의 미국 달러 및 대만 달러 수익률을 재계산하고, 순자산가치와 거래 가격을 구분합니다.',
  sections:[
   ['IAU 한 주가 나타내는 것','iShares Gold Trust는 실물 금괴를 보유하며 금괴 가격의 움직임을 반영하는 것을 목표로 합니다. 각 주는 신탁의 지분을 나타냅니다. 금 자체에는 기업의 영업이익이나 채권 이자가 발생하지 않습니다. 금광주 펀드는 편입 기업의 사업 위험과 주식시장 위험도 부담합니다.'],
   ['스폰서 수수료와 거래 가격이 비용에 미치는 영향','iShares가 공시한 연간 스폰서 수수료율은 0.25%입니다. 신탁의 지속적인 비용으로 주당 금 보유량은 줄어들 수 있습니다. 거래 시 같은 날의 순자산가치(NAV)와 시장 가격을 비교하고, 호가 차이와 수수료를 확인합니다. 아래 프리미엄은 발행사가 센트 단위로 공시한 종가를 같은 날의 NAV로 나누고 1을 뺀 값입니다. 30일 호가 스프레드 중앙값은 과거 호가를 요약한 수치입니다.'],
   ['시작일과 종료일을 맞춰 수익률 재계산','iShares 상품 페이지에서 엑셀을 내려받아 Historical 시트에서 11월 23일과 27일의 주당 NAV를 확인합니다. 연준 H.10 대만 달러 표에서 같은 두 날짜의 미국 달러당 대만 달러 환율을 찾습니다. 미국 달러 기준 NAV 수익률 = 기말 NAV ÷ 기초 NAV − 1. 대만 달러 기준 NAV 수익률 = (기말 NAV × 기말 환율) ÷ (기초 NAV × 기초 환율) − 1. 공시 NAV에는 신탁 비용이 이미 반영되어 있습니다. 이 참고 수익률에는 거래 비용과 세금이 포함되지 않으며 실제 수익률은 체결 가격과 환전 환율에 따라 달라집니다.'],
  ],
  sourceLabels:['iShares IAU · 상품 정보 및 Excel 데이터(Historical 시트)','미국 연방준비제도 H.10 · 대만 달러 과거 환율'],
  figure:{title:'2026년 12월 4일 IAU 종가와 NAV',unit:'미국 달러/주',labels:['순자산가치(NAV)','종가'],note:'발행사가 같은 날 공시한 센트 단위 값입니다. 아래 기간 수익률은 11월 23일과 27일의 NAV를 사용합니다.'},
  evidence:{title:'NAV 수익률 재계산',metric:'지표',nav:'NAV(미국 달러/주)',fx:'USD/TWD(대만 달러/미국 달러)',usd:'미국 달러 기준 NAV 수익률',twd:'대만 달러 기준 NAV 수익률',snapshot:'거래 참고 수치',fee:'연간 스폰서 수수료율',spread:'30일 매수·매도 스프레드 중앙값',premium:'종가의 NAV 대비 프리미엄(계산값)'},
 },
 es:{
  title:'Fideicomiso de oro IAU: calcula la rentabilidad en USD y TWD',
  summary:'Usa cifras fechadas de iShares y de la Reserva Federal para reproducir la rentabilidad de IAU en USD y TWD y distinguir su valor liquidativo del precio de negociación.',
  sections:[
   ['Qué representa una participación de IAU','iShares Gold Trust mantiene lingotes de oro físico y busca reflejar la evolución de su precio. Cada participación representa una fracción del fideicomiso. El oro no genera beneficios operativos ni cupones de bonos. Un fondo de mineras de oro también asume los riesgos empresariales y bursátiles de sus posiciones.'],
   ['Cómo inciden la comisión y el precio de negociación','iShares publica una comisión anual del patrocinador del 0,25 %. Los gastos corrientes pueden reducir la cantidad de oro que representa cada participación. Al evaluar una operación, compara el precio con el valor liquidativo del mismo día y revisa el diferencial de compra y venta y las comisiones. La prima de abajo se obtiene al dividir el cierre publicado, redondeado a céntimos, entre el valor liquidativo del día y restar uno. La mediana del diferencial de 30 días resume las cotizaciones pasadas.'],
   ['Reproduce la rentabilidad con las mismas fechas','Descarga el Excel de la ficha de iShares y busca el valor liquidativo por participación del 23 y el 27 de noviembre en la hoja Historical. Consulta en la tabla H.10 de la Reserva Federal los TWD por USD de esas mismas fechas. Rentabilidad en USD = valor liquidativo final ÷ valor liquidativo inicial − 1. Rentabilidad en TWD = (valor liquidativo final × tipo de cambio final) ÷ (valor liquidativo inicial × tipo de cambio inicial) − 1. El valor liquidativo publicado ya refleja los gastos del fideicomiso. Estas rentabilidades de referencia excluyen costes de ejecución e impuestos. El resultado real depende del precio de ejecución y del tipo de cambio aplicado.'],
  ],
  sourceLabels:['iShares IAU · ficha del producto y descarga Excel (hoja Historical)','Reserva Federal H.10 · tipos históricos del dólar taiwanés'],
  figure:{title:'Cierre y valor liquidativo de IAU el 4 de diciembre de 2026',unit:'USD por participación',labels:['Valor liquidativo','Precio de cierre'],note:'Cifras del emisor del mismo día, redondeadas a céntimos. La rentabilidad del período usa los valores liquidativos del 23 y el 27 de noviembre.'},
  evidence:{title:'Reproduce la rentabilidad del valor liquidativo',metric:'Indicador',nav:'Valor liquidativo (USD por participación)',fx:'USD/TWD (TWD por USD)',usd:'Rentabilidad del valor liquidativo en USD',twd:'Rentabilidad del valor liquidativo en TWD',snapshot:'Datos de negociación',fee:'Comisión anual del patrocinador',spread:'Mediana del diferencial de compra y venta a 30 días',premium:'Prima del cierre sobre el valor liquidativo, calculada'},
 },
};
