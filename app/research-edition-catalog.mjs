import {decemberResearchEditions,reviewDecemberPilot} from './research-edition-december-2026.mjs';

export const researchEditionLocales = ['zh-hant', 'en', 'ja', 'ko', 'es'];

function editionCopy(title, summary, chartTitle, chartCaption, unitLabel, sections, nextCheck, pointLabels) {
 return {
  title, summary, chartTitle, chartCaption, unitLabel, nextCheck,
  sections: sections.map(([title, body]) => ({title, body})),
  ...(pointLabels ? {pointLabels} : {}),
 };
}

const pilot = {format:'deep', status:'pilot', publishedOn:'2026-12-05'};

const pilotCatalog = [
 {
  ...pilot, id:'nvda-ai-revenue-fy2027-q3', topic:'ai', focus:'stock', market:'US',
  primary:{market:'US', symbol:'NVDA'}, related:[], asOf:'2026-10-25',
  sources:[{
   id:'nvda-q3', name:'NVIDIA · Fiscal 2027 third-quarter results',
   url:'https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2027/',
   asOf:'2026-10-25', publishedOn:'2026-11-17',
  }],
  chart:{unit:'USD billion', min:0, points:[
   {label:'FY2027 Q2', value:96.2, sourceId:'nvda-q3'},
   {label:'FY2027 Q3', value:115.8, sourceId:'nvda-q3'},
  ]},
  translations:{
   'zh-hant':editionCopy(
    'NVIDIA 營收增加，資料中心佔多大比重？',
    '2027 財年第三季合併營收為 1,158 億美元，高於前季的 962 億美元。當季資料中心營收佔約 93%。',
    'NVIDIA 相鄰兩季合併營收',
    '同一公司與會計口徑。第三季截止於 2026 年 10 月 25 日。圖中金額以十億美元計。',
    '十億美元', [
     ['收入集中程度', '第三季資料中心營收為 1,076 億美元，約佔合併營收的 93%。比例用 107.6 除以 115.8 計算，兩者都以十億美元為單位。'],
     ['閱讀範圍', '這組數字反映兩個財季的已報告銷售。評估獲利與現金轉換時，可再核對毛利率、營運現金流及應收帳款。'],
    ], '在下一份財報查核資料中心收入、毛利率及應收帳款的變化。',
    ['2027 財年第二季', '2027 財年第三季']),
   en:editionCopy(
    'NVIDIA revenue rose. How much came from Data Center?',
    'Fiscal 2027 third-quarter revenue reached $115.8 billion, up from $96.2 billion in the prior quarter. Data Center contributed about 93% of the latest total.',
    'NVIDIA consolidated quarterly revenue',
    'Adjacent fiscal quarters on a consolidated basis. The third quarter ended October 25, 2026.',
    'USD billions', [
     ['Revenue concentration', 'Data Center generated $107.6 billion in the third quarter. Dividing by consolidated revenue of $115.8 billion gives approximately 93%.'],
     ['Scope of the comparison', 'The figures describe reported sales for two fiscal quarters. Gross margin, operating cash flow and receivables provide additional context for profitability and cash conversion.'],
    ], 'Check Data Center revenue, gross margin and receivables in the next filing.'),
   ja:editionCopy(
    'NVIDIAの増収とデータセンターの売上構成比',
    '2027年1月期第3四半期の連結売上高は1,158億米ドルで、前四半期の962億米ドルを上回った。当四半期の約93%をデータセンターが占めた。',
    'NVIDIAの連結売上高',
    '同じ連結ベースで隣接する四半期を比較。第3四半期の期末は2026年10月25日。図の単位は10億米ドル。',
    '10億米ドル', [
     ['売上高の集中度', '第3四半期のデータセンター売上高は1,076億米ドル。連結売上高1,158億米ドルで割ると約93%となる。'],
     ['比較の範囲', '図は2四半期に報告された売上高を示す。収益性や現金化の状況を調べるには、売上総利益率、営業キャッシュフロー、売上債権も照合する。'],
    ], '次回の開示でデータセンター売上高、売上総利益率、売上債権の変化を確認する。',
    ['2027年1月期 第2四半期', '2027年1月期 第3四半期']),
   ko:editionCopy(
    '엔비디아 매출 증가와 데이터센터 비중',
    '2027 회계연도 3분기 연결 매출은 1,158억 달러로 직전 분기의 962억 달러를 웃돌았다. 데이터센터가 3분기 매출의 약 93%를 차지했다.',
    '엔비디아 분기 연결 매출',
    '같은 연결 기준으로 인접한 두 회계 분기를 비교했다. 3분기는 2026년 10월 25일에 끝났다.',
    '십억 달러', [
     ['매출 집중도', '3분기 데이터센터 매출은 1,076억 달러였다. 전체 연결 매출 1,158억 달러로 나누면 약 93%다.'],
     ['비교 범위', '두 분기에 공시한 매출을 비교한 것이다. 수익성과 현금 전환을 살필 때는 매출총이익률, 영업현금흐름, 매출채권도 함께 확인할 수 있다.'],
    ], '다음 공시에서 데이터센터 매출, 매출총이익률, 매출채권의 변화를 확인한다.',
    ['2027 회계연도 2분기', '2027 회계연도 3분기']),
   es:editionCopy(
    'Suben los ingresos de NVIDIA. ¿Qué peso tiene el centro de datos?',
    'Los ingresos consolidados del tercer trimestre fiscal de 2027 fueron de 115,8 mil millones de USD, frente a 96,2 mil millones en el trimestre anterior. El segmento de centros de datos aportó alrededor del 93% del total.',
    'Ingresos trimestrales consolidados de NVIDIA',
    'Dos trimestres fiscales consecutivos con el mismo criterio de consolidación. El tercero terminó el 25 de octubre de 2026.',
    'Miles de millones de USD', [
     ['Concentración de ingresos', 'El segmento de centros de datos registró 107,6 mil millones de USD en el tercer trimestre. Al dividir esa cifra por los ingresos consolidados de 115,8 mil millones, se obtiene aproximadamente el 93%.'],
     ['Alcance de la comparación', 'Las cifras corresponden a las ventas declaradas de dos trimestres fiscales. El margen bruto, el flujo de efectivo operativo y las cuentas por cobrar complementan el análisis de rentabilidad y generación de efectivo.'],
    ], 'Revisar los ingresos del centro de datos, el margen bruto y las cuentas por cobrar en el próximo informe.',
    ['2.º trim. fiscal de 2027', '3.er trim. fiscal de 2027']),
  },
 },
 {
  ...pilot, id:'samsung-device-solutions-q3-2026', topic:'semiconductors', focus:'stock', market:'KR',
  primary:{market:'KR', symbol:'005930'}, related:[], asOf:'2026-09-30',
  sources:[
   {id:'samsung-q2', name:'Samsung Electronics · Q2 2026 results',
    url:'https://news.samsung.com/global/samsung-electronics-announces-second-quarter-2026-results',
    asOf:'2026-06-30', publishedOn:'2026-07-30'},
   {id:'samsung-q3', name:'Samsung Electronics · Q3 2026 results',
    url:'https://news.samsung.com/global/samsung-electronics-announces-third-quarter-2026-results',
    asOf:'2026-09-30', publishedOn:'2026-10-29'},
  ],
  chart:{unit:'KRW trillion', min:0, points:[
   {label:'2026 Q2', value:127.5, sourceId:'samsung-q2'},
   {label:'2026 Q3', value:147.1, sourceId:'samsung-q3'},
  ]},
  translations:{
   'zh-hant':editionCopy(
    '三星電子半導體事業第三季收入增加多少？',
    '裝置解決方案事業群第三季營收為 147.1 兆韓元，較第二季增加 19.6 兆韓元。',
    '三星電子裝置解決方案事業群營收',
    '同一事業群、相鄰兩季。單位為兆韓元。',
    '兆韓元', [
     ['變動幅度', '第二季營收為 127.5 兆韓元，第三季為 147.1 兆韓元。用公告中的四捨五入數字計算，季增幅約 15.4%。'],
     ['收益來源', '三星將當季表現與記憶體業務連在一起。解讀趨勢時，應將產品價格、銷售組合及出貨量分開查核。這張圖只涵蓋裝置解決方案事業群。'],
    ], '查核下一季記憶體價格與產品組合是否延續，以及事業群營業利益的變化。',
    ['2026 年第二季', '2026 年第三季']),
   en:editionCopy(
    'How much did Samsung’s semiconductor division grow in Q3?',
    'Device Solutions recorded KRW 147.1 trillion in third-quarter revenue, KRW 19.6 trillion more than in the second quarter.',
    'Samsung Electronics Device Solutions revenue',
    'Same business division across two consecutive quarters. Amounts are in trillions of Korean won.',
    'KRW trillions', [
     ['Quarterly change', 'Revenue went from KRW 127.5 trillion in Q2 to KRW 147.1 trillion in Q3. The rounded disclosures imply growth of approximately 15.4%.'],
     ['What drove results', 'Samsung highlighted memory performance. To assess how durable the change is, check prices, sales mix and quantities shipped separately. The chart covers Device Solutions.'],
    ], 'Look for changes in memory pricing, sales mix and divisional operating profit in the next quarter.'),
   ja:editionCopy(
    'サムスン電子の半導体部門、第3四半期はどれだけ増収したか',
    'デバイスソリューション部門の第3四半期売上高は147.1兆ウォンで、第2四半期を19.6兆ウォン上回った。',
    'サムスン電子のデバイスソリューション部門売上高',
    '同一部門の連続する2四半期を比較。単位は兆ウォン。',
    '兆ウォン', [
     ['前四半期からの変化', '売上高は第2四半期の127.5兆ウォンから、第3四半期の147.1兆ウォンに増加した。丸められた開示値から計算した伸び率は約15.4%。'],
     ['増収要因の見方', 'サムスン電子はメモリー事業の好調を挙げた。継続性を検討するには、価格、製品構成、出荷数量を個別に確認する。図の対象はデバイスソリューション部門。'],
    ], '次の四半期は、メモリー価格、製品構成、部門営業利益を確認する。',
    ['2026年第2四半期', '2026年第3四半期']),
   ko:editionCopy(
    '삼성전자 반도체 부문, 3분기에 매출이 얼마나 늘었나',
    '디바이스솔루션 부문의 3분기 매출은 147.1조 원으로 2분기보다 19.6조 원 늘었다.',
    '삼성전자 디바이스솔루션 부문 매출',
    '같은 사업 부문의 연속 두 분기를 비교했다. 단위는 조 원이다.',
    '조 원', [
     ['직전 분기 대비 변화', '매출은 2분기 127.5조 원에서 3분기 147.1조 원으로 증가했다. 반올림한 공시액으로 계산한 증가율은 약 15.4%다.'],
     ['증가 요인 점검', '삼성전자는 메모리 사업의 실적을 강조했다. 지속성을 살필 때는 가격, 제품 구성, 출하량을 따로 확인한다. 그래프는 디바이스솔루션 부문을 다룬다.'],
    ], '다음 분기에는 메모리 가격, 제품 구성, 부문 영업이익의 변화를 점검한다.',
    ['2026년 2분기', '2026년 3분기']),
   es:editionCopy(
    '¿Cuánto creció la división de semiconductores de Samsung en el tercer trimestre?',
    'Device Solutions registró 147,1 billones de wones en ingresos en el tercer trimestre, 19,6 billones más que en el segundo.',
    'Ingresos de Device Solutions, Samsung Electronics',
    'La misma división en dos trimestres consecutivos. Las cantidades se expresan en billones de wones surcoreanos.',
    'Billones de KRW', [
     ['Variación trimestral', 'Los ingresos pasaron de 127,5 billones de wones en el segundo trimestre a 147,1 billones en el tercero. Con los datos redondeados, el crecimiento es de aproximadamente el 15,4%.'],
     ['Cómo interpretar el aumento', 'Samsung destacó el desempeño de memorias. Para evaluar su continuidad, conviene revisar precios, mezcla de productos y unidades despachadas por separado. El gráfico se limita a Device Solutions.'],
    ], 'Revisar los precios de memorias, la mezcla de productos y el beneficio operativo de la división en el próximo trimestre.',
    ['2.º trim. de 2026', '3.er trim. de 2026']),
  },
 },
 {
  ...pilot, id:'006208-taiwan-semiconductor-concentration', topic:'semiconductors', focus:'etf', market:'TW',
  primary:{market:'TW', symbol:'006208'},
  related:[{market:'TW', symbol:'2330'}, {market:'TW', symbol:'2454'}, {market:'TW', symbol:'3711'}],
  asOf:'2026-10-31',
  sources:[{
   id:'fubon-holdings', name:'Fubon Asset Management · 006208 portfolio holdings',
   url:'https://www.fubon.com/asset-management/fund/info/assets?Fd=40', asOf:'2026-10-31',
  }],
  chart:{unit:'%', min:0, max:100, points:[
   {label:'TSMC (2330)', value:57.54, sourceId:'fubon-holdings'},
   {label:'MediaTek (2454)', value:5.72, sourceId:'fubon-holdings'},
   {label:'ASE Technology (3711)', value:2.20, sourceId:'fubon-holdings'},
  ]},
  translations:{
   'zh-hant':editionCopy(
    '富邦台 50（006208）的半導體持股有多集中？',
    '富邦投信截至 2026 年 10 月 31 日的前十大持股資料中，三家列為半導體業的公司合計佔基金 65.46%。',
    '006208 前十大持股中的半導體公司',
    '三家公司權重來自同一日的基金前十大持股清單。',
    '基金比重（%）', [
     ['先看單一公司權重', '台積電佔 57.54%，聯發科佔 5.72%，日月光投控佔 2.20%。三檔股票加總為 65.46%，可用來檢查這三家公司的曝險。'],
     ['查核完整持股', '基金可能另有半導體持股。若要與其他臺灣 50 指數基金比較，應取得同一日期、同一產業分類的完整持股。'],
    ], '下一次揭露時重算這三家公司的權重總和，並查核完整持股。',
    ['台積電（2330）', '聯發科（2454）', '日月光投控（3711）']),
   en:editionCopy(
    'How concentrated are semiconductor holdings in 006208?',
    'Three semiconductor companies in Fubon Taiwan 50 ETF’s disclosed top ten accounted for a combined 65.46% of the fund on October 31, 2026.',
    'Semiconductor companies among 006208’s top ten',
    'Portfolio weights for three companies in the fund’s top-ten list on the same disclosure date.',
    'Portfolio weight (%)', [
     ['Largest company exposure', 'TSMC represented 57.54% of the fund, MediaTek 5.72% and ASE Technology 2.20%. The combined 65.46% measures exposure to those three holdings.'],
     ['Check the full portfolio', 'Other semiconductor holdings may be present. To compare with another Taiwan 50 fund, use both complete holdings lists for the same date and industry classification.'],
    ], 'Recalculate the combined weight when the next holdings report becomes available and check the full portfolio.'),
   ja:editionCopy(
    '富邦台湾50 ETF（006208）の半導体株はどの程度集中しているか',
    '2026年10月31日付の組入上位10銘柄のうち、半導体業に分類された3社の比率は合計65.46%だった。',
    '006208の組入上位10銘柄に含まれる半導体企業',
    '同じ開示日時点の組入上位10銘柄から、3社のファンド内比率を比較。',
    '組入比率（%）', [
     ['最大の組入銘柄を確認', 'TSMCは57.54%、メディアテックは5.72%、ASE Technologyは2.20%。65.46%は、この3銘柄を合計した比率。'],
     ['全組入銘柄の確認', '上位以外にも半導体銘柄が含まれる可能性がある。他の台湾50指数連動ファンドと比べる場合は、同日付かつ同じ業種分類の全銘柄データを用いる。'],
    ], '次の開示で3社の合計比率を再計算し、全銘柄を確認する。',
    ['TSMC（2330）', 'メディアテック（2454）', 'ASE Technology（3711）']),
   ko:editionCopy(
    '푸본 대만 50 ETF(006208)의 반도체 보유 비중은 얼마나 집중됐나',
    '2026년 10월 31일 기준 상위 10개 보유 종목 가운데 반도체로 분류된 세 회사의 합산 비중은 65.46%였다.',
    '006208의 상위 10개 보유 종목에 포함된 반도체 기업',
    '같은 공시일의 상위 보유 종목에서 세 회사의 펀드 내 비중을 비교했다.',
    '포트폴리오 비중(%)', [
     ['가장 큰 편입 종목', 'TSMC는 57.54%, 미디어텍은 5.72%, ASE 테크놀로지는 2.20%였다. 65.46%는 이 세 종목의 합계다.'],
     ['전체 보유 종목 확인', '상위 종목 이외에도 반도체 종목이 있을 수 있다. 다른 대만 50 지수 펀드와 비교하려면 기준일과 산업 분류가 같은 두 펀드의 전체 보유 목록을 사용한다.'],
    ], '다음 공시에서 세 회사의 합산 비중을 다시 계산하고 전체 보유 종목을 확인한다.',
    ['TSMC(2330)', '미디어텍(2454)', 'ASE 테크놀로지(3711)']),
   es:editionCopy(
    '¿Cuánta concentración en semiconductores tiene el ETF 006208?',
    'El 31 de octubre de 2026, tres compañías de semiconductores entre las diez mayores posiciones del ETF Fubon Taiwan 50 sumaban el 65,46% del fondo.',
    'Semiconductores entre las diez mayores posiciones de 006208',
    'Pesos de tres compañías incluidas en la lista de mayores posiciones para la misma fecha.',
    'Peso en cartera (%)', [
     ['La mayor posición individual', 'TSMC representaba el 57,54% del fondo, MediaTek el 5,72% y ASE Technology el 2,20%. La suma del 65,46% mide la exposición a estas tres posiciones.'],
     ['Comprobar toda la cartera', 'La cartera podría incluir otras compañías de semiconductores. Para comparar con otro fondo del índice Taiwan 50, se necesitan las carteras completas de la misma fecha y una clasificación sectorial equivalente.'],
    ], 'Recalcular el peso conjunto en la próxima publicación y revisar toda la cartera.'),
  },
 },
 {
  ...pilot, id:'xbi-ibb-biotech-expense-ratios', topic:'biotech', focus:'etf', market:'US',
  primary:{market:'US', symbol:'XBI'}, related:[{market:'US', symbol:'IBB'}], asOf:'2026-09-30',
  sources:[
   {id:'ssga-xbi', name:'State Street · XBI September 2026 fact sheet',
    url:'https://www.ssga.com/library-content/products/factsheets/etfs/us/factsheet-us-en-xbi.pdf',
    asOf:'2026-09-30'},
   {id:'ishares-ibb', name:'iShares · IBB September 2026 fact sheet',
    url:'https://www.ishares.com/us/literature/fact-sheet/ibb-ishares-biotechnology-etf-fund-fact-sheet-en-us.pdf',
    asOf:'2026-09-30'},
  ],
  chart:{unit:'%', min:0, points:[
   {label:'XBI', value:0.35, sourceId:'ssga-xbi'},
   {label:'IBB', value:0.44, sourceId:'ishares-ibb'},
  ]},
  translations:{
   'zh-hant':editionCopy(
    'XBI 和 IBB 的費用率與指數有何差異？',
    '2026 年 9 月底的基金資料表列 XBI 年費用率為 0.35%，IBB 為 0.44%。兩檔追蹤不同的生技指數。',
    '基金資料表列出的年費用率',
    '同一資料日期。XBI 資料表列總費用率與淨費用率皆為 0.35%。',
    '年費用率（%）', [
     ['費用差多少', '兩檔相差 0.09 個百分點，也就是 9 個基點。這是費用率的比較，成交價差、券商費用及稅另計。'],
     ['同產業，不同投資組合', 'XBI 追蹤採修正等權重方法的 S&P Biotechnology Select Industry Index。IBB 追蹤 NYSE Biotechnology Index。可再核對同日持股與集中度。'],
    ], '用下一份同日資料表核對費用率、前十大持股權重及指數方法。'),
   en:editionCopy(
    'How do XBI and IBB differ in fees and benchmarks?',
    'September 2026 fact sheets list a 0.35% annual expense ratio for XBI and 0.44% for IBB. The two funds track different biotechnology indexes.',
    'Annual expense ratios from fund fact sheets',
    'Both fact sheets use September 30, 2026. XBI’s gross and net expense ratios were both 0.35%.',
    'Annual expense ratio (%)', [
     ['Size of the fee difference', 'The difference is 0.09 percentage points, or 9 basis points. Trading spreads, commissions and taxes are separate from the expense ratio.'],
     ['Different index exposures', 'XBI uses the modified equal-weight S&P Biotechnology Select Industry Index. IBB tracks the NYSE Biotechnology Index. Review same-date holdings to understand differences in concentration.'],
    ], 'Check fees, concentration in the top ten holdings and index rules against the next pair of same-date disclosures.'),
   ja:editionCopy(
    'XBIとIBBの経費率と連動指数を比較',
    '2026年9月末の資料によると、年間経費率はXBIが0.35%、IBBが0.44%。両ファンドは異なるバイオテクノロジー指数に連動する。',
    'ファンド資料に記載された年間経費率',
    '両資料の基準日は2026年9月30日。XBIのグロスおよびネット経費率はともに0.35%。',
    '年間経費率（%）', [
     ['費用差', '差は0.09パーセントポイント、つまり9ベーシスポイント。売買スプレッド、取引手数料、税金は別途確認する。'],
     ['指数構成の違い', 'XBIは修正均等加重方式のS&P Biotechnology Select Industry Index、IBBはNYSE Biotechnology Indexに連動する。集中度は同日付の組入銘柄で確認する。'],
    ], '次の同日付資料で経費率、上位10銘柄の比率、指数の算出方法を確認する。'),
   ko:editionCopy(
    'XBI와 IBB의 비용과 추종 지수는 어떻게 다른가',
    '2026년 9월 말 자료상 연간 총경비율은 XBI가 0.35%, IBB가 0.44%다. 두 펀드는 서로 다른 바이오 지수를 추종한다.',
    '펀드 자료의 연간 총경비율',
    '두 자료의 기준일은 2026년 9월 30일이다. XBI의 총경비율과 순경비율은 모두 0.35%였다.',
    '연간 총경비율(%)', [
     ['비용 차이', '차이는 0.09%포인트로 9bp다. 매수·매도 호가 차이, 거래 수수료와 세금은 따로 살펴야 한다.'],
     ['지수 구성의 차이', 'XBI는 수정 동일가중 방식의 S&P Biotechnology Select Industry Index를, IBB는 NYSE Biotechnology Index를 추종한다. 집중도를 비교할 때는 같은 날짜의 보유 종목을 확인한다.'],
    ], '다음 공시에서 같은 날짜를 기준으로 총경비율, 상위 열 종목 비중과 지수 산정 규칙을 확인한다.'),
   es:editionCopy(
    '¿En qué se diferencian los gastos e índices de XBI e IBB?',
    'Las fichas de septiembre de 2026 indican gastos anuales del 0,35% para XBI y del 0,44% para IBB. Los fondos replican índices biotecnológicos distintos.',
    'Gastos anuales declarados en las fichas',
    'Ambas fichas se refieren al 30 de septiembre de 2026. Los gastos brutos y netos de XBI eran del 0,35%.',
    'Gastos anuales (%)', [
     ['Diferencia en gastos', 'La distancia es de 0,09 puntos porcentuales, o 9 puntos básicos. Los diferenciales de compraventa, las comisiones y los impuestos se revisan por separado.'],
     ['Diferencias de exposición', 'XBI sigue el S&P Biotechnology Select Industry Index de ponderación igualitaria modificada. IBB replica el NYSE Biotechnology Index. Las carteras de una misma fecha permiten comparar la concentración.'],
    ], 'En las siguientes fichas de una misma fecha, verificar los gastos, el peso de las diez mayores posiciones y las reglas de cada índice.'),
  },
 },
 {
  ...pilot, id:'fda-cder-novel-approval-counts', topic:'biotech', focus:'market', market:'US',
  primary:null, related:[], asOf:'2025-12-31',
  sources:[
   {id:'fda-2024', name:'FDA CDER · Novel drug approvals for 2024',
    url:'https://www.fda.gov/drugs/novel-drug-approvals-fda/novel-drug-approvals-2024',
    asOf:'2024-12-31'},
   {id:'fda-2025', name:'FDA CDER · Novel drug approvals for 2025',
    url:'https://www.fda.gov/drugs/novel-drug-approvals-fda/novel-drug-approvals-2025',
    asOf:'2025-12-31'},
  ],
  chart:{unit:'approvals', min:0, points:[
   {label:'2024', value:50, sourceId:'fda-2024'},
   {label:'2025', value:46, sourceId:'fda-2025'},
  ]},
  translations:{
   'zh-hant':editionCopy(
    'FDA 新藥核准件數，兩年之間差多少？',
    '美國 FDA 藥品評估暨研究中心（CDER）2024 年核准 50 件新藥，2025 年為 46 件。',
    'FDA CDER 新藥年度核准件數',
    '比較兩個完整曆年，以 FDA CDER 官方新藥清單為準。',
    '件', [
     ['資料的範圍', '這裡計算 CDER 歸入年度新藥清單的核准。既有藥品增加適應症等其他決策有自己的分類。'],
     ['如何解讀年對年變動', '核准時間與當年送件組成會影響總量。若要研究開發成功率，還需要適當的案件分母及逐案追蹤期間。'],
    ], '下一次年度清單公布時，比對同一口徑及已完成的曆年。'),
   en:editionCopy(
    'How did FDA novel drug approvals change over two years?',
    'The FDA’s Center for Drug Evaluation and Research counted 50 novel drug approvals in 2024 and 46 in 2025.',
    'Annual novel drug approvals reported by FDA CDER',
    'Two complete calendar years, using CDER’s official novel drug lists.',
    'Approvals', [
     ['Scope of the count', 'The series covers approvals listed by CDER as novel drugs. Other FDA decisions, including new indications for existing products, have separate classifications.'],
     ['Interpreting the annual change', 'Timing and the mix of submissions affect the total. A study of development success would also need an appropriate denominator and a follow-up period.'],
    ], 'When the next annual list appears, compare completed years under the same definition.'),
   ja:editionCopy(
    'FDAの新薬承認件数は2年間でどう変化したか',
    '米FDAの医薬品評価研究センター（CDER）が新薬として承認した件数は、2024年が50件、2025年が46件だった。',
    'FDA CDERの年間新薬承認件数',
    'CDERの公式新薬リストを使い、暦年2年分を比較した。',
    '件', [
     ['集計の範囲', 'CDERの年次新薬リストに掲載された承認を集計した。既存薬の適応追加など、他の承認には別の分類がある。'],
     ['前年比の読み方', '承認時期や申請内容の構成が件数に影響する。開発成功率を調べる場合は、適切な分母と追跡期間が必要になる。'],
    ], '次の年次リストの公表後、同じ定義で完了済みの暦年を比較する。'),
   ko:editionCopy(
    'FDA의 연간 신약 승인 건수는 어떻게 달라졌나',
    '미국 FDA 의약품평가연구센터(CDER)의 신약 승인 건수는 2024년 50건, 2025년 46건이었다.',
    'FDA CDER의 연간 신약 승인 건수',
    'CDER의 공식 신약 목록을 바탕으로 완료된 두 해를 비교했다.',
    '건', [
     ['집계 범위', 'CDER의 연간 신약 목록에 오른 승인을 집계했다. 기존 의약품의 적응증 추가와 같은 다른 결정은 별도로 분류된다.'],
     ['전년 대비 변화의 의미', '승인 시기와 신청 건의 구성은 연간 합계에 영향을 준다. 개발 성공률을 연구하려면 적절한 분모와 추적 기간이 필요하다.'],
    ], '다음 연간 목록이 나오면 같은 정의를 적용해 완료된 연도끼리 비교한다.'),
   es:editionCopy(
    '¿Cómo cambiaron las aprobaciones de nuevos medicamentos de la FDA?',
    'El Centro de Evaluación e Investigación de Medicamentos de la FDA (CDER) registró 50 aprobaciones de medicamentos novedosos en 2024 y 46 en 2025.',
    'Aprobaciones anuales de medicamentos novedosos del CDER',
    'Dos años naturales completos, según las listas oficiales del CDER.',
    'Aprobaciones', [
     ['Alcance del recuento', 'La serie incluye los productos que el CDER clasificó como medicamentos novedosos. Decisiones como aprobar una nueva indicación de un producto existente tienen otras clasificaciones.'],
     ['Interpretación de la variación', 'Los plazos y la composición de las solicitudes influyen en el total. Para estudiar el éxito del desarrollo también se necesitan un denominador adecuado y un período de seguimiento.'],
    ], 'Cuando se publique la próxima lista anual, comparar años completos con la misma definición.'),
  },
 },
 {
  ...pilot, id:'tether-reserve-coverage-september-2026', topic:'crypto', focus:'market', market:'GLOBAL',
  primary:null, related:[], asOf:'2026-09-30',
  sources:[{
   id:'tether-attestation', name:'Tether International · Financial Figures and Reserves Report with BDO report',
   url:'https://assets.ctfassets.net/vyse88cgwfbl/7nQYtcoP9GxIUFSyro2dGK/8d0521470b9e99c8c0831019cabea4ee/ISAE_3000R_-_Opinion_Tether_International_Financial_Figure_30-09-2026.pdf',
   asOf:'2026-09-30', publishedOn:'2026-10-30',
  }],
  chart:{unit:'USD billion', min:0, points:[
   {label:'Reserve assets', value:191.45, sourceId:'tether-attestation'},
   {label:'Company liabilities', value:183.50, sourceId:'tether-attestation'},
  ]},
  translations:{
   'zh-hant':editionCopy(
    'Tether 披露的儲備資產與負債相差多少？',
    '截至 2026 年 9 月 30 日，Tether International 披露儲備資產約 1,914.5 億美元，公司負債約 1,835.0 億美元。',
    'Tether International 期末資產與負債',
    '單一時點的報告數值，換算為十億美元並四捨五入至小數點後兩位。',
    '十億美元', [
     ['資產與負債的差額', '原始美元數值相減為 79.55 億美元左右。負債列採公司總負債口徑，包含已發行代幣相關負債。'],
     ['時點與估值範圍', '查核報告涵蓋 2026 年 9 月 30 日 23:59 UTC 的特定報表。分析贖回壓力時，還要核對資產期限、可變現性和估值假設。'],
    ], '下期查核同一公司、同一報表範圍內的資產、負債、資產到期結構與報告附註。',
    ['儲備資產', '公司總負債']),
   en:editionCopy(
    'What was the gap between Tether’s reported reserves and liabilities?',
    'At September 30, 2026, Tether International reported about $191.45 billion in reserve assets and $183.50 billion in total company liabilities.',
    'Tether International’s point-in-time assets and liabilities',
    'Balances from one reporting instant, converted to USD billions and rounded to two decimal places.',
    'USD billions', [
     ['Size of the difference', 'Subtracting the exact figures yields about $7.95 billion. The liability figure covers the company’s total liabilities, including liabilities related to issued tokens.'],
     ['Scope of the report', 'The assurance report concerns a statement as of September 30, 2026 at 23:59 UTC. Asset maturities, realizability and valuation assumptions matter when considering redemption pressure.'],
    ], 'In the next report, compare assets, liabilities, maturities and notes for the same company and reporting scope.'),
   ja:editionCopy(
    'テザーが開示した準備資産と負債の差はどの程度か',
    '2026年9月30日時点で、Tether Internationalの準備資産は約1,914.5億米ドル、会社の総負債は約1,835.0億米ドルだった。',
    'Tether Internationalの時点資産と負債',
    '同じ時点の開示額を10億米ドル単位に換算し、小数第2位に丸めた。',
    '10億米ドル', [
     ['開示額の差', '丸める前の数値の差は約79.55億米ドル。負債額は発行済みトークン関連の負債を含む会社全体の負債。'],
     ['報告の範囲', '保証報告書の対象は、2026年9月30日23時59分（UTC）時点の報告書。償還が集中する場合を検討する際は、資産の満期、換金可能性、評価前提も確認する。'],
    ], '次の報告では、同一会社と同じ報告範囲について資産、負債、満期構成、注記を比較する。',
    ['準備資産', '会社の総負債']),
   ko:editionCopy(
    '테더가 공시한 준비자산과 부채의 차이는 얼마인가',
    '2026년 9월 30일 기준 테더 인터내셔널은 준비자산 약 1,914.5억 달러와 회사 총부채 약 1,835.0억 달러를 보고했다.',
    '테더 인터내셔널의 기준일 자산과 부채',
    '같은 보고 시점의 금액을 십억 달러로 환산한 뒤 소수점 둘째 자리까지 반올림했다.',
    '십억 달러', [
     ['공시 금액의 차이', '반올림 전 금액을 빼면 약 79.55억 달러 차이가 난다. 총부채에는 발행 토큰 관련 부채가 포함된다.'],
     ['보고 범위', '인증 보고서는 2026년 9월 30일 23시 59분(UTC) 시점의 특정 보고서를 대상으로 한다. 상환 압력을 살필 때는 자산의 만기, 현금화 가능성과 평가 가정도 확인해야 한다.'],
    ], '다음 공개 자료에서 같은 회사와 보고 범위의 자산, 부채, 만기 구조 및 주석을 비교한다.',
    ['준비자산', '회사 총부채']),
   es:editionCopy(
    '¿Cuánto superaban las reservas declaradas de Tether a sus pasivos?',
    'Al 30 de septiembre de 2026, Tether International declaró reservas por unos 191,45 mil millones de USD y pasivos totales por 183,50 mil millones.',
    'Activos y pasivos de Tether International a la fecha de corte',
    'Saldos del mismo instante, convertidos a miles de millones de USD y redondeados a dos decimales.',
    'Miles de millones de USD', [
     ['Diferencia entre saldos', 'La resta de las cifras originales da aproximadamente 7,95 mil millones de USD. Los pasivos totales incluyen los relacionados con los tokens emitidos.'],
     ['Alcance del informe', 'El informe de aseguramiento abarca el estado de las reservas a las 23:59 UTC del 30 de septiembre de 2026. Para evaluar presiones de reembolso también importan los vencimientos, la posibilidad de convertir los activos en efectivo y los supuestos de valoración.'],
    ], 'Comparar activos, pasivos, vencimientos y notas en el próximo informe con la misma entidad y el mismo alcance.',
    ['Activos de reserva', 'Pasivos totales de la empresa']),
  },
 },
];

export const researchEditionCatalog = [
 ...decemberResearchEditions,
 ...pilotCatalog.map(reviewDecemberPilot),
];
