const usLabels=['IVV','VTI'];
const twLabels=['2021','2022','2023','2024','2025'];

export const coreEtfFigures = {
 us:{
  en:{title:'Published annual fund expense ratios',unit:'Annual rate',labels:usLabels,note:'Current issuer disclosures for IVV and VTI. Brokerage, spreads, taxes and FX conversion costs are separate.'},
  'zh-hant':{title:'兩檔美股 ETF 公開年度費用率',unit:'年率',labels:usLabels,note:'採 IVV 和 VTI 發行機構公布的費用率。券商手續費、買賣價差、稅費及匯兌成本另計。'},
  ja:{title:'公表年間経費率',unit:'年率',labels:usLabels,note:'IVVとVTIの発行体開示値です。証券手数料、売買スプレッド、税金、為替手数料は別途確認してください。'},
  ko:{title:'공시 연간 총비용률',unit:'연율',labels:usLabels,note:'IVV와 VTI 운용사 공시 기준입니다. 중개 수수료, 호가 차이, 세금 및 환전 비용은 별도입니다.'},
  es:{title:'Ratios de gastos anuales publicados',unit:'Tasa anual',labels:usLabels,note:'Cifras publicadas por los emisores de IVV y VTI. Comisiones, diferenciales, impuestos y costes de cambio se consideran por separado.'},
 },
 taiwan:{
  en:{title:'006208 historical annual expense ratios',unit:'Percentage of average net assets',labels:twLabels,note:'Fubon’s realized expenses by calendar year. Use Yuanta’s financial reports to find 0050’s realized expenses for the same year.'},
  'zh-hant':{title:'006208 歷年實際費用率',unit:'占平均基金淨資產的比率',labels:twLabels,note:'富邦投信公布的曆年實際費用率。與 0050 比較時，請查元大同一年度的財務報告及實際費用口徑。'},
  ja:{title:'006208の過去の年間実績経費率',unit:'平均純資産に対する割合',labels:twLabels,note:'富邦投信が公表した暦年ごとの実績です。0050と比較する際は、元大投信の同じ年度の財務報告書で実績経費を確認します。'},
  ko:{title:'006208의 연도별 실제 비용률',unit:'평균 순자산 대비 비율',labels:twLabels,note:'푸본투신이 공시한 역년별 실제 비용률입니다. 0050과 비교할 때는 위안다투신의 같은 연도 재무보고서에서 실제 비용을 확인하세요.'},
  es:{title:'Ratios históricos de gastos efectivos de 006208',unit:'Porcentaje del patrimonio neto medio',labels:twLabels,note:'Gastos efectivos por año natural publicados por Fubon. Para comparar con 0050, busca los gastos efectivos de ese mismo año en los informes financieros de Yuanta.'},
 },
};

export const coreEtfFigureData = {
 us:{values:[0.03,0.03],decimals:2,percent:true},
 taiwan:{values:[0.35,0.24,0.25,0.23,0.23],decimals:2,percent:true},
};

const copy={
 'ivv-fund-research':{
  ja:{
   title:'IVVとVTIの違い：S&P 500と米国株式市場全体',
   summary:'IVVの大型株への投資、年率0.03%の経費率、VTIとの組入銘柄の重複を確認します。',
   sections:[
    ['IVVでは米国の大型株が中心になる','IVVはS&P 500指数への連動を目指します。規模の大きい企業ほど比率が高く、複数の業種に分散されていても一部の大型株の影響を受けます。VTIは米国株式市場をより広くカバーし、中型株や小型株も組み入れます。'],
    ['保有時の経費と売買時の費用を確認する','iSharesが公表するIVVの経費率は年率0.03%です。売買スプレッド、証券会社の手数料、為替手数料も確認します。台湾ドルで評価する場合は、米ドル建てのファンドリターンとUSD/TWDの変動の両方が結果に影響します。'],
    ['同じ基準日の組入比率で重複を確認する','同一日付の組入銘柄を取得し、共通の上位銘柄が各ファンドで占める比率を照合します。運用成績を比べる場合は、分配金再投資の扱いをそろえ、純資産価値または市場価格のどちらか同じ基準を選び、同じ通貨で比較します。'],
   ],
   sourceLabels:['iShares IVV · ファンド情報と資料','Vanguard VTI · ファンド情報と資料'],
  },
  ko:{
   title:'IVV와 VTI 비교: S&P 500과 미국 전체 주식시장',
   summary:'IVV가 제공하는 대형주 익스포저와 연 0.03% 비용률, VTI와 겹치는 보유 종목을 살펴봅니다.',
   sections:[
    ['IVV는 미국 대형주를 중심으로 구성된다','IVV는 S&P 500 지수를 추종합니다. 규모가 큰 기업일수록 비중이 높아 여러 업종을 담아도 소수 대형주의 영향이 클 수 있습니다. VTI는 미국 주식시장을 더 넓게 추종하므로 중형주와 소형주도 포함합니다.'],
    ['보유 비용과 매매 비용을 구분한다','iShares가 공시한 IVV의 연간 총비용률은 0.03%입니다. 실제 거래에서 발생하는 매수·매도 호가 차이, 중개 수수료, 환전 비용도 확인합니다. 대만 달러로 수익을 측정하면 미국 달러 기준 펀드 수익률과 USD/TWD 환율 변동이 함께 반영됩니다.'],
    ['같은 날짜의 보유 비중으로 중복을 확인한다','같은 기준일의 두 펀드 보유 내역에서 공통 상위 종목이 각 펀드에서 차지하는 비중을 비교합니다. 성과를 비교할 때는 분배금 재투자 방식, 순자산가치 또는 시장가격 기준과 통화를 통일합니다.'],
   ],
   sourceLabels:['iShares IVV · 펀드 정보 및 자료','Vanguard VTI · 펀드 정보 및 자료'],
  },
  es:{
   title:'IVV frente a VTI: S&P 500 y mercado estadounidense total',
   summary:'Revisa la exposición de IVV a grandes empresas, su ratio de gastos del 0,03 % y el solapamiento con VTI.',
   sections:[
    ['Las grandes empresas estadounidenses dominan IVV','IVV busca replicar el S&P 500. Las mayores empresas tienen más peso, por lo que una cartera que abarca varios sectores puede seguir dependiendo de unas pocas compañías. VTI abarca una parte más amplia del mercado estadounidense e incorpora empresas medianas y pequeñas.'],
    ['Separa los gastos del fondo de los costes de operar','iShares publica un ratio de gastos anual del 0,03 % para IVV. Revisa también el diferencial de compra y venta, el corretaje y el coste de cambiar de divisa. Si mides la inversión en TWD, influyen tanto la rentabilidad del fondo en USD como la variación del tipo USD/TWD.'],
    ['Comprueba los pesos compartidos en la misma fecha','Usa las carteras de ambos fondos en una misma fecha y compara el peso de sus principales posiciones comunes. Para comparar la rentabilidad, aplica el mismo tratamiento a las distribuciones reinvertidas, elige una base común de valor liquidativo o precio de mercado y usa la misma divisa.'],
   ],
   sourceLabels:['iShares IVV · Información y documentos del fondo','Vanguard VTI · Información y documentos del fondo'],
  },
 },
 'vti-fund-research':{
  ja:{
   title:'VTIの投資範囲：米国株式市場全体と指数名の確認',
   summary:'S&P 500に加えて投資する銘柄と、Vanguardのファンド名称変更後に旧資料を確認する方法を整理します。',
   sections:[
    ['大型株から小型株までを時価総額で加重する','VanguardはVTIのベンチマークをMorningstar US Total Market Indexとしています。ファンドはサンプリングを通じて大型・中型・小型株、成長株・割安株に投資します。2026年7月のVanguardの補足資料によると、ファンド名称変更後も投資目的と戦略は維持されます。'],
    ['年率0.03%の経費と為替コストを確認する','公表経費率は0.03%です。米国株式市場が下落するリスクがあり、最大の組入銘柄が運用成績に大きく影響する場合があります。台湾ドルで資産を評価する場合は、USD/TWDの変動と両替費用も考慮します。'],
    ['比較の目的に合う指数と期間を使う','IVVとの比較では中型株と小型株の比率に注目します。ITOTとの比較では全米株式指数の採用基準も確認します。旧資料にCRSPの名称がある場合は、指数、組入の基準日、分配金の扱いを確認してから時系列をつなぎます。'],
   ],
   sourceLabels:['Vanguard VTI · ファンド情報と資料','Vanguard · 2026年7月のファンド名称に関する補足資料','iShares ITOT · ファンド情報と資料'],
  },
  ko:{
   title:'VTI는 무엇을 담나: 미국 전체 주식시장과 지수명 확인',
   summary:'S&P 500보다 넓은 투자 범위와 Vanguard 펀드명 변경 이후 과거 자료를 비교하는 방법을 설명합니다.',
   sections:[
    ['시가총액 가중으로 대형주에서 소형주까지 담는다','Vanguard는 VTI의 벤치마크를 Morningstar US Total Market Index로 공시합니다. 펀드는 표본추출로 대·중·소형주와 성장주·가치주에 투자합니다. Vanguard의 2026년 7월 보충 자료에 따르면 펀드명이 바뀐 뒤에도 투자 목적과 전략은 유지됐습니다.'],
    ['연 0.03%의 비용률에 거래·환율 비용도 고려한다','공시 총비용률은 0.03%입니다. 미국 주식시장이 하락할 수 있으며 비중이 큰 종목이 펀드 변동을 주도할 수 있습니다. 대만 달러로 평가할 때는 USD/TWD 변동과 환전 비용도 확인합니다.'],
    ['비교 목적에 맞는 지수와 기간을 선택한다','IVV와 비교할 때는 중소형주 비중을 살펴보고, ITOT와 비교할 때는 두 전체시장 지수의 편입 기준을 확인합니다. 과거 자료에 CRSP 명칭이 나온다면 지수의 정체, 보유 종목의 기준일과 분배금 처리 기준을 확인한 뒤 시계열을 연결합니다.'],
   ],
   sourceLabels:['Vanguard VTI · 펀드 정보 및 자료','Vanguard · 2026년 7월 펀드명 변경 보충 자료','iShares ITOT · 펀드 정보 및 자료'],
  },
  es:{
   title:'VTI: cobertura del mercado estadounidense y nombre del índice',
   summary:'Descubre qué añade VTI al S&P 500 y cómo leer los documentos anteriores al cambio de nombre del fondo.',
   sections:[
    ['Pondera por capitalización desde grandes hasta pequeñas empresas','Vanguard identifica el Morningstar US Total Market Index como índice de referencia de VTI. El fondo usa muestreo para incluir empresas grandes, medianas y pequeñas, tanto de crecimiento como de valor. El suplemento de julio de 2026 indica que el cambio de nombre del fondo mantuvo su objetivo y sus estrategias.'],
    ['Considera el 0,03 % de gastos y los efectos del cambio de divisa','Vanguard publica un ratio de gastos del 0,03 %. El fondo asume el riesgo de caídas del mercado estadounidense y sus mayores posiciones pueden dominar su evolución. Si mides el valor en TWD, ten en cuenta las variaciones del tipo USD/TWD y los costes de conversión.'],
    ['Elige el índice y las fechas para cada comparación','Compara con IVV para identificar el peso adicional de medianas y pequeñas empresas. Frente a ITOT, revisa las reglas de los índices. Si un documento antiguo usa el nombre de CRSP, comprueba el índice, la fecha de las posiciones y el tratamiento de las distribuciones antes de enlazar las series.'],
   ],
   sourceLabels:['Vanguard VTI · Información y documentos del fondo','Vanguard · Suplemento de julio de 2026 sobre el nombre del fondo','iShares ITOT · Información y documentos del fondo'],
  },
 },
 '0050-fund-research':{
  ja:{
   title:'台湾ETF 0050：台湾50指数、費用、銘柄集中リスク',
   summary:'50銘柄の指数でも上位企業に集中し得る理由と、006208との費用・追跡差の比べ方を確認します。',
   sections:[
    ['台湾の上場大型株に投資する','元大の0050はFTSE TWSE台湾50指数への連動を目指します。時価総額で加重するため、TSMCのような大型株がポートフォリオの大きな割合を占めることがあります。半導体への集中度は、発行体が公表する最新の組入比率で確認します。'],
    ['段階料率と実績経費率を分けて読む','元大は資産規模に応じて運用報酬と保管費用を段階別に示しています。各料率は対応する資産部分に適用されます。下図は富邦の006208の年間実績です。比較するには同じ年度の0050の財務報告書を確認し、自分の売買にかかる費用も別に調べます。'],
    ['0050と006208は期間をそろえて比較する','両ファンドは台湾50指数に連動します。同一年度の費用、分配金を再投資した純資産価値ベースの総リターンと指数の差、売買スプレッドを比較します。取引価格の履歴を使う場合は受益権の分割も調整します。'],
   ],
   sourceLabels:['元大投信 0050 · ファンド情報と資料','富邦投信 006208 · ファンド情報と資料','富邦投信 · 過去の年間実績経費率','台湾証券取引所 · 0050のファンド資料と財務報告書'],
  },
  ko:{
   title:'대만 ETF 0050: 대만 50 지수, 비용과 종목 집중도',
   summary:'50종목 지수에서 상위 기업의 비중이 커지는 이유와 006208에 대한 비용 및 추적 차이 비교 방법을 살펴봅니다.',
   sections:[
    ['대만 상장 대형주를 중심으로 투자한다','위안다 0050은 FTSE TWSE 대만 50 지수를 추종합니다. 시가총액 가중 방식이므로 TSMC와 같은 대형주가 높은 비중을 차지할 수 있습니다. 반도체 집중도는 운용사가 공시하는 최신 보유 비중으로 확인합니다.'],
    ['구간별 요율과 실제 비용률을 나눠 확인한다','위안다는 자산 규모에 따라 운용보수와 수탁보수를 구간별로 공시합니다. 각 요율은 해당 구간의 자산에 적용됩니다. 아래 그래프는 푸본 006208의 연도별 실제 비용률입니다. 같은 연도의 0050 재무보고서를 확인하고 투자자가 부담하는 매매 비용도 별도로 검토합니다.'],
    ['0050과 006208의 비교 기간을 맞춘다','두 펀드는 대만 50 지수를 추종합니다. 같은 연도의 비용, 분배금 재투자를 반영한 순자산가치 총수익률과 지수의 차이, 호가 차이를 비교합니다. 과거 시장가격을 사용한다면 수익증권 분할도 조정합니다.'],
   ],
   sourceLabels:['위안다투신 0050 · 펀드 정보 및 자료','푸본투신 006208 · 펀드 정보 및 자료','푸본투신 · 연도별 실제 비용률','대만증권거래소 · 0050 자료 및 재무보고서'],
  },
  es:{
   title:'ETF taiwanés 0050: índice Taiwan 50, costes y concentración',
   summary:'Comprueba por qué un índice de 50 empresas puede concentrarse en pocas posiciones y cómo comparar 0050 con 006208.',
   sections:[
    ['La cartera se concentra en grandes empresas cotizadas en Taiwán','0050 de Yuanta busca replicar el FTSE TWSE Taiwan 50. Como pondera por valor de mercado, una empresa grande como TSMC puede representar una parte importante de la cartera. Consulta los pesos más recientes del emisor para evaluar la concentración en semiconductores.'],
    ['Distingue las tarifas por tramos de los gastos efectivos','Yuanta publica comisiones de gestión y custodia por tamaño del patrimonio. Cada tarifa se aplica al tramo de activos correspondiente. La figura muestra los gastos anuales efectivos de 006208 publicados por Fubon. Consulta los estados financieros de 0050 del mismo año para comparar y revisa por separado los costes de operar.'],
    ['Compara 0050 y 006208 en fechas comunes','Ambos siguen el índice Taiwan 50. Compara los gastos del mismo año, la desviación de la rentabilidad total del valor liquidativo respecto del índice con las distribuciones reinvertidas y el diferencial de negociación. Ajusta los precios históricos por desdoblamientos de participaciones.'],
   ],
   sourceLabels:['Yuanta 0050 · Información y documentos del fondo','Fubon 006208 · Información y documentos del fondo','Fubon · Gastos anuales efectivos históricos','Bolsa de Taiwán · Documentos y estados financieros de 0050'],
  },
 },
 '0050-006208-how-to-compare-same-index-etfs':{
  ja:{
   title:'0050と006208の比較：台湾50 ETFの経費、追跡差、売買スプレッド',
   summary:'同じ台湾50指数を追う元大0050と富邦006208。費用、純資産価値ベースのリターン、取引費用を同じ基準で確認します。',
   sections:[
    ['まずベンチマークを確認する','台湾証券取引所によると、元大の0050と富邦の006208はFTSE TWSE台湾50指数に連動し、台湾の大型株への投資対象は近くなります。同じ日付のファンドの組入明細を使って重複と集中度を確認します。組入比率や現金残高はファンドごとに異なります。'],
    ['比較する費用の定義をそろえる','元大は純資産の規模に応じた段階料率を公表しています。富邦の006208の2025年の実績経費率は0.23%で、運用報酬以外の費用も含みます。両ファンドの同じ完了年度の実績経費率を比較するか、同日に同じ費用項目の料率を確認します。証券会社を通じた売買の費用は別に記録します。'],
    ['追跡差と取引費用を別々に測る','同じ開始日と終了日、分配金再投資の扱いを用いて、ファンドの純資産価値ベースの総リターンと指数の総リターンを比較します。実際の取引では売買気配値と純資産価値に対する市場価格の乖離を確認します。過去の価格を使う際は受益権分割も調整します。'],
   ],
   sourceLabels:['台湾証券取引所 · 元大台湾50 ETF','台湾証券取引所 · 富邦台湾50 ETF','元大投信 · 指数と資産規模別の料率','富邦投信 · 年間実績経費率とリターン','台湾証券取引所 · ETFのリスクと追跡差'],
  },
  ko:{
   title:'0050과 006208 비교: 대만 50 ETF 비용, 추적 차이, 호가 차이',
   summary:'대만 50 지수를 추종하는 위안다 0050과 푸본 006208의 비용, 순자산가치 총수익률과 거래 비용을 같은 기준으로 비교합니다.',
   sections:[
    ['먼저 추종 지수를 확인한다','대만증권거래소에 따르면 위안다 0050과 푸본 006208은 FTSE TWSE 대만 50 지수를 추종하므로 대만 대형주 익스포저가 비슷합니다. 같은 날짜의 보유 내역으로 중복과 집중도를 확인합니다. 같은 지수를 추종해도 각 펀드의 보유 비중과 현금 잔고는 다를 수 있습니다.'],
    ['비용 계산의 기준을 맞춘다','위안다는 순자산 규모에 따른 구간별 요율을 공시합니다. 푸본 006208의 2025년 실제 비용률 0.23%에는 운용보수 외의 비용도 포함됩니다. 두 펀드의 같은 회계연도 실제 비용률을 확인하거나 같은 날짜에 동일한 비용 항목의 요율을 비교합니다. 중개사를 통한 매매 비용은 별도로 기록합니다.'],
    ['지수 추적과 거래 비용을 각각 측정한다','같은 시작일과 종료일 및 분배금 재투자 기준으로 펀드의 순자산가치 기준 총수익률과 지수 총수익률을 비교합니다. 실제 거래에서는 호가 차이와 순자산가치 대비 시장가격의 괴리를 확인합니다. 과거 가격에는 수익증권 분할을 반영합니다.'],
   ],
   sourceLabels:['대만증권거래소 · 위안다 대만 50 ETF','대만증권거래소 · 푸본 대만 50 ETF','위안다투신 · 지수 및 자산 규모별 요율','푸본투신 · 연간 실제 비용률 및 수익률','대만증권거래소 · ETF 위험과 추적 차이'],
  },
  es:{
   title:'0050 frente a 006208: gastos, seguimiento y diferenciales de los ETF del Taiwan 50',
   summary:'Alinea las fechas y los criterios para comparar los gastos, la rentabilidad del valor liquidativo y los costes de negociación de dos ETF del Taiwan 50.',
   sections:[
    ['Empieza por el índice de referencia','La Bolsa de Taiwán indica que 0050 de Yuanta y 006208 de Fubon siguen el FTSE TWSE Taiwan 50, por lo que tienen una exposición similar a las grandes empresas taiwanesas. Usa las posiciones de ambos en la misma fecha para medir su solapamiento y concentración. Los pesos y el efectivo de los fondos pueden diferir.'],
    ['Alinea las definiciones de gastos','Yuanta publica tarifas por tramos de patrimonio neto. Fubon comunicó un ratio de gastos efectivos del 0,23 % para 006208 en 2025, que abarca más conceptos que la gestión. Compara los gastos efectivos de ambos para el mismo ejercicio completo, o conceptos equivalentes de las tarifas vigentes en una fecha común. Registra por separado los costes de negociar con un intermediario.'],
    ['Mide por separado el seguimiento y el coste de ejecución','Compara la rentabilidad total del valor liquidativo del fondo y la del índice con las mismas fechas y reglas de reinversión de distribuciones. Para una operación, comprueba el diferencial de cotización y la prima o descuento sobre el valor liquidativo. Ajusta los precios históricos para reflejar desdoblamientos de participaciones.'],
   ],
   sourceLabels:['Bolsa de Taiwán · Ficha del ETF Taiwan 50 de Yuanta','Bolsa de Taiwán · Ficha del ETF Taiwan 50 de Fubon','Yuanta · Índice y tarifas por tamaño del patrimonio','Fubon · Gastos efectivos y rentabilidades históricas','Bolsa de Taiwán · Riesgos y desviación de seguimiento de los ETF'],
  },
 },
 '006208-fund-research':{
  ja:{
   title:'富邦台湾50 ETF（006208）：0050との費用・追跡差の比べ方',
   summary:'同じ台湾50指数を追う2本のETFについて、期間と費用指標をそろえ、分配金と売買スプレッドを確認します。',
   sections:[
    ['同じ指数を追う2本は上位銘柄が重なりやすい','富邦の006208は台湾50指数への連動を目指し、台湾の上場大型株に投資します。最大の構成銘柄の比率が高くなる場合があります。運用会社が異なっても、0050を一緒に持つと指数への主な投資対象が重なります。'],
    ['最新の料率表と年間実績経費率を確認する','富邦は段階別の運用報酬と保管費用に加え、過去の年間実績経費率を公表しています。現在の料率表と図に示す過去の年間実績は測定対象が異なります。同じ会計年度を選び、料率変更の発効日も確認します。'],
    ['純資産価値と取引時の費用をそれぞれ比べる','純資産価値と市場価格には差が生じます。追跡差には分配金再投資後の純資産価値ベースの総リターンを用います。取引費用には売買スプレッド、純資産価値に対する割高・割安、証券手数料を含めます。市場価格を比べる前に日付と受益権分割の調整をそろえます。'],
   ],
   sourceLabels:['富邦投信 006208 · ファンド情報と資料','富邦投信 · 過去の年間実績経費率','元大投信 0050 · ファンド情報と資料'],
  },
  ko:{
   title:'푸본 대만 50 ETF 006208: 0050과 비용 및 추적 차이 비교',
   summary:'대만 50 지수를 공유하는 두 ETF의 기간과 비용 기준을 맞추고 분배금과 호가 차이를 살펴봅니다.',
   sections:[
    ['같은 지수는 상위 보유 종목이 겹치기 쉽다','푸본 006208은 대만 50 지수를 추종하고 대만 상장 대형주에 투자합니다. 지수의 대형 구성 종목 비중이 높아질 수 있습니다. 운용사가 달라도 0050을 함께 보유하면 주요 지수 익스포저가 겹칩니다.'],
    ['최신 요율표와 연도별 실제 비용률을 확인한다','푸본은 구간별 운용·수탁보수와 별도로 연도별 실제 비용률을 공시합니다. 현재 적용되는 요율표와 아래 그래프의 연간 실적은 측정 대상이 다릅니다. 같은 회계연도의 실제 비용을 확인하고 요율 변경의 효력 발생일도 살펴봅니다.'],
    ['순자산가치와 거래 비용을 각각 비교한다','시장가격은 순자산가치보다 높거나 낮을 수 있습니다. 추적 차이는 분배금을 재투자한 순자산가치 기준 총수익률로 비교합니다. 매수·매도 호가 차이, 순자산가치 대비 괴리와 중개 수수료는 별도로 확인합니다. 과거 시장가격을 비교할 때는 날짜를 맞추고 수익증권 분할을 반영합니다.'],
   ],
   sourceLabels:['푸본투신 006208 · 펀드 정보 및 자료','푸본투신 · 연도별 실제 비용률','위안다투신 0050 · 펀드 정보 및 자료'],
  },
  es:{
   title:'Fubon Taiwan 50 ETF (006208): costes y seguimiento frente a 0050',
   summary:'Alinea los períodos y las medidas de gastos de dos ETF que siguen el Taiwan 50 y revisa sus distribuciones y diferenciales.',
   sections:[
    ['Los fondos del mismo índice comparten concentración','006208 de Fubon busca replicar el Taiwan 50 e invierte en grandes cotizadas taiwanesas. Las mayores empresas pueden concentrar buena parte de la cartera. Combinarlo con 0050 repite gran parte de la exposición al índice, aunque sus gestoras sean distintas.'],
    ['Verifica las comisiones por tramos y los gastos efectivos','Fubon publica comisiones de gestión y custodia por tramos y, por separado, los ratios anuales de gastos efectivos. La tabla vigente y los gastos históricos de la figura miden conceptos diferentes. Para comparar, verifica el mismo ejercicio y la fecha de entrada en vigor de los cambios de tarifas.'],
    ['Compara el valor liquidativo y los costes de negociación por separado','El precio de mercado puede cotizar con prima o descuento sobre el valor liquidativo. Para el seguimiento utiliza la rentabilidad total del valor liquidativo con las distribuciones reinvertidas. Revisa también el diferencial y el corretaje. Alinea las fechas y ajusta por desdoblamientos antes de comparar precios históricos.'],
   ],
   sourceLabels:['Fubon 006208 · Información y documentos del fondo','Fubon · Gastos anuales efectivos históricos','Yuanta 0050 · Información y documentos del fondo'],
  },
 },
};

export const coreEtfArticlePair = {
 'ivv-fund-research':'us','vti-fund-research':'us',
 '0050-fund-research':'taiwan','006208-fund-research':'taiwan',
 '0050-006208-how-to-compare-same-index-etfs':'taiwan',
};

export const coreEtfArticleTranslations = Object.fromEntries(Object.entries(copy).map(([id,languages])=>[
 id,Object.fromEntries(Object.entries(languages).map(([locale,article])=>[
  locale,{...article,figure:coreEtfFigures[coreEtfArticlePair[id]][locale]},
 ])),
]));
