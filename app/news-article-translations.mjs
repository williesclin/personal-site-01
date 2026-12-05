import {iauArticle,iauEvidence} from './iau-research.mjs';

// Editorial translations share the original article's dates, source URLs and figures.
export const newsArticleTranslations = {
 'iau-fund-research':{ja:iauArticle.ja,ko:iauArticle.ko,es:iauArticle.es},
 'nvda-fy27-q3-extra-week-and-margins': {
  ja: {
   title:'NVIDIAの2027年度第3四半期決算と、第4四半期に加わる1週間',
   summary:'NVIDIAの売上高は1,158億米ドルでした。第4四半期の1週間延長、粗利益率見通しの低下、顧客集中を踏まえて、1,300億米ドルの売上高見通しを読み解きます。',
   sections:[
    ['データセンター事業が売上高の約93%を占めた','NVIDIAは11月17日、2026年10月25日に終了した第3四半期の決算を発表しました。売上高は前四半期比20%増の1,158億米ドル。データセンター事業は同21%増の1,076億米ドルで、公表された丸め後の数値では全体の約93%です。米国会計基準（GAAP）の粗利益率は前四半期の75.0%から74.8%となりました。データセンターの売上が大きく伸びる一方で、全社の粗利益率は小幅に低下しました。'],
    ['四半期の長さと粗利益率を併せて比較する','第4四半期の売上高見通しの中央値は1,300億米ドルで、公表値ベースでは第3四半期比約12.3%増です。経営陣によると、第4四半期は1週間長く、中国向けデータセンター用コンピューティングの売上は見通しに含まれていません。GAAP粗利益率の見通しは71.0〜72.0%で、第3四半期より2.8〜3.8ポイント低い水準です。増収率とともに1週間当たりの売上高を確認し、利益の伸びを見積もる前に営業費用の見通しを確認します。'],
    ['直接顧客への集中と次の四半期の粗利益率を確認する','NVIDIAの補足開示によると、直接顧客3社が第3四半期の売上高の14%、11%、11%をそれぞれ占めました。直接顧客が最終利用者に代わって購入する場合もあるため、開示資料で直接顧客と間接顧客の定義を確認します。次回決算では、売上の伸びが少数の顧客に集中したままか、粗利益率が見通しの範囲に収まったか、四半期の長さをそろえても増収が続いたかを確認できます。'],
   ],
   sourceLabels:['NVIDIAの2027年度第3四半期決算と第4四半期見通し','SEC Form 8-K · 補足財務情報'],
   figure:{title:'NVIDIAの四半期売上高',unit:'10億米ドル',labels:['2026年度Q3 実績','2027年度Q2 実績','2027年度Q3 実績','2027年度Q4 見通し中央値'],note:'第4四半期の売上高見通しは中央値の上下3%で、期間は1週間長くなります。'},
  },
  ko: {
   title:'NVIDIA 2027 회계연도 3분기 실적과 4분기에 추가되는 1주',
   summary:'NVIDIA 매출은 1,158억 달러였습니다. 4분기 매출 전망 1,300억 달러를 해석할 때 추가 1주, 낮아진 매출총이익률 전망, 고객 집중도를 함께 봐야 합니다.',
   sections:[
    ['데이터센터가 매출의 약 93%를 차지했다','NVIDIA는 2026년 10월 25일에 종료된 회계연도 3분기 실적을 11월 17일 발표했습니다. 매출은 전 분기 대비 20% 증가한 1,158억 달러였습니다. 데이터센터 매출은 21% 증가한 1,076억 달러로, 반올림된 공시 수치 기준 전체 매출의 약 93%였습니다. 미국 회계기준(GAAP) 매출총이익률은 전 분기 75.0%에서 74.8%로 내려갔습니다. 데이터센터 매출의 큰 폭 증가와 전체 매출총이익률의 소폭 하락은 같은 분기에 발생했습니다.'],
    ['두 분기의 기간과 매출총이익률을 함께 비교한다','4분기 매출 전망치의 중간값인 1,300억 달러는 반올림된 수치 기준 3분기보다 약 12.3% 높습니다. 경영진은 4분기에 1주가 더 포함되며, 전망에는 중국 데이터센터 컴퓨팅 매출을 반영하지 않았다고 밝혔습니다. GAAP 매출총이익률 전망은 71.0~72.0%로 3분기보다 2.8~3.8%포인트 낮습니다. 매출 증가율과 주당 매출을 함께 살피고, 매출 성장으로 이익 성장을 추정하기 전에 영업비용 전망을 확인합니다.'],
    ['직접 고객 집중도와 다음 분기의 마진을 확인한다','NVIDIA의 보충 공시에 따르면 직접 고객 세 곳이 3분기 매출의 14%, 11%, 11%를 각각 차지했습니다. 직접 고객이 최종 사용자를 대신해 구매할 수 있으므로 공시에서 직접 고객과 간접 고객의 정의를 확인할 수 있습니다. 다음 실적 발표에서는 성장이 여전히 일부 고객에 집중됐는지, 매출총이익률이 전망 범위에 들어왔는지, 분기 길이를 보정한 뒤에도 매출 증가가 이어졌는지를 살펴볼 수 있습니다.'],
   ],
   sourceLabels:['NVIDIA 2027 회계연도 3분기 실적 및 4분기 전망','SEC 양식 8-K · 보충 재무 정보'],
   figure:{title:'NVIDIA 분기 매출',unit:'십억 달러',labels:['2026 회계연도 3분기 실적','2027 회계연도 2분기 실적','2027 회계연도 3분기 실적','2027 회계연도 4분기 전망 중간값'],note:'4분기 전망 범위는 중간값 기준 ±3%이며, 해당 분기는 1주 더 깁니다.'},
  },
  es: {
   title:'NVIDIA: resultados del tercer trimestre fiscal de 2027 y una semana adicional en el cuarto',
   summary:'NVIDIA registró ingresos de 115.800 millones de USD. La semana adicional, la previsión de un menor margen bruto y la concentración de clientes ayudan a interpretar la previsión de ingresos de 130.000 millones.',
   sections:[
    ['Centros de datos aportó cerca del 93 % de los ingresos','NVIDIA publicó el 17 de noviembre los resultados del trimestre fiscal cerrado el 25 de octubre de 2026. Los ingresos crecieron un 20 % frente al trimestre anterior, hasta 115.800 millones de USD. Centros de datos creció un 21 %, hasta 107.600 millones, cerca del 93 % del total según las cifras redondeadas publicadas. El margen bruto según los principios contables de EE. UU. (GAAP) fue del 74,8 %, frente al 75,0 % del trimestre anterior. El fuerte aumento en centros de datos coincidió con una leve caída del margen bruto total.'],
    ['Compara la duración y los márgenes de los dos trimestres','El punto medio de la previsión del cuarto trimestre, 130.000 millones de USD, supera al tercero en aproximadamente un 12,3 % según las cifras redondeadas. La dirección señaló que el cuarto trimestre incluye una semana más y que su previsión excluye ingresos en China por computación para centros de datos. El margen bruto GAAP previsto es del 71,0 % al 72,0 %, entre 2,8 y 3,8 puntos porcentuales menos que el trimestre publicado. Compara también los ingresos por semana y revisa la previsión de gastos operativos antes de estimar cuánto crecerá el beneficio.'],
    ['Sigue la concentración de clientes directos y el próximo margen','En su documento suplementario, NVIDIA indicó que tres clientes directos aportaron el 14 %, el 11 % y el 11 % de los ingresos del tercer trimestre. Un comprador directo puede actuar en nombre de usuarios finales, por lo que conviene revisar la definición de cliente directo e indirecto en el documento. Los próximos resultados permitirán ver si el crecimiento siguió concentrado, si el margen bruto quedó dentro de la previsión y cuánto persistió el aumento de ingresos tras ajustar la duración del trimestre.'],
   ],
   sourceLabels:['Resultados del tercer trimestre fiscal de 2027 y previsión de NVIDIA','Formulario 8-K de la SEC · Información financiera suplementaria'],
   figure:{title:'Ingresos trimestrales de NVIDIA',unit:'Miles de millones de USD',labels:['3T fiscal 2026, observado','2T fiscal 2027, observado','3T fiscal 2027, observado','4T fiscal 2027, punto medio de la previsión'],note:'La previsión del cuarto trimestre tiene un rango de ±3 % respecto al punto medio e incluye una semana adicional.'},
  },
 },
 'qqqm-fund-research': {
  ja: {
   title:'QQQMとQQQを比較：同じNasdaq-100、異なる保有コスト',
   summary:'インベスコの2つのETFについて、Nasdaq-100の投資対象と公表経費、実際の取引費用を比較します。',
   sections:[
    ['両ファンドはNasdaq-100への連動を目指す','QQQMが追うNasdaq-100は、Nasdaqに上場する大型の非金融企業で構成されます。テクノロジー、通信、消費関連など複数の業種を含みますが、一部の超大型企業が大きな比率を占めることがあります。'],
    ['年間経費と取引時の費用を分けて比較する','インベスコが示す総経費率はQQQMが0.15%、QQQが0.18%です。これは保有中にかかるファンド経費の差です。実際の売買では、売買気配値の差、注文規模に対して利用できる流動性、証券手数料や為替費用も確認します。'],
    ['銘柄コードの数より組入銘柄の重複を確認する','同じ基準日の指数とファンドの組入銘柄を照合します。QQQとQQQMは同じ指数を追うため、両方を保有すると投資先の多くが重複します。指数に対するリターンの差は、両ファンドの設定日以降の共通期間、同じ通貨とトータルリターンの定義で比較します。'],
   ],
   sourceLabels:['インベスコ QQQM · ファンド情報と資料','インベスコ QQQ · ファンド情報と資料'],
   figure:{title:'QQQMとQQQの総経費率',unit:'年率',labels:['QQQM','QQQ'],note:'インベスコの公表値。売買スプレッド、取引手数料、為替費用は別途確認します。'},
  },
  ko: {
   title:'QQQM과 QQQ 비교: 같은 나스닥 100, 다른 보유 비용',
   summary:'인베스코의 두 ETF가 추종하는 나스닥 100의 범위와 공시 비용, 실제 매매 비용을 비교합니다.',
   sections:[
    ['두 펀드는 나스닥 100 지수를 추종한다','QQQM이 따르는 나스닥 100은 나스닥에 상장된 대형 비금융 기업으로 구성됩니다. 기술, 통신, 소비재 등 여러 업종을 포함하지만 소수의 초대형 기업 비중이 높을 수 있습니다.'],
    ['보유 비용과 매매 비용을 따로 비교한다','인베스코가 공시한 총비용률은 QQQM 0.15%, QQQ 0.18%입니다. 이 차이는 펀드를 보유할 때 부과되는 비용에 해당합니다. 실제 주문을 낼 때는 매수·매도 호가 차이, 주문 규모에 맞는 유동성, 증권사 수수료와 환전 비용도 확인합니다.'],
    ['종목 코드 개수보다 보유 종목의 중복을 확인한다','같은 기준일의 지수 구성 종목과 펀드 보유 종목을 비교합니다. 두 ETF는 같은 지수를 추종하므로 함께 보유하면 투자 노출이 대부분 겹칩니다. 추적 차이는 두 펀드의 설정 이후 공통 기간을 사용해 통화와 총수익률 산정 기준을 맞춘 뒤 비교합니다.'],
   ],
   sourceLabels:['인베스코 QQQM · 펀드 정보 및 자료','인베스코 QQQ · 펀드 정보 및 자료'],
   figure:{title:'QQQM과 QQQ 총비용률',unit:'연율',labels:['QQQM','QQQ'],note:'인베스코 공시 기준입니다. 호가 차이, 중개 수수료 및 환전 비용은 별도로 확인합니다.'},
  },
  es: {
   title:'QQQM frente a QQQ: mismo Nasdaq-100, distintos gastos',
   summary:'Compara la cobertura del Nasdaq-100, los gastos publicados y los costes de negociación de los dos ETF de Invesco.',
   sections:[
    ['El Nasdaq-100 determina la exposición de ambos fondos','QQQM sigue el Nasdaq-100, un índice de grandes empresas no financieras cotizadas en Nasdaq. Abarca tecnología, comunicaciones, consumo y otros sectores. Unas pocas empresas de enorme capitalización pueden dominar la cartera aunque incluya varios sectores.'],
    ['Separa los gastos de mantenimiento de los costes de ejecución','Invesco publica ratios de gastos totales del 0,15 % para QQQM y del 0,18 % para QQQ. Esa diferencia corresponde a los gastos corrientes del fondo. Para una operación concreta, compara también el diferencial de compra y venta, la liquidez para el tamaño de la orden y las comisiones de corretaje o cambio de divisa.'],
    ['Revisa las posiciones comunes antes de combinar los dos ETF','Compara las posiciones del índice y de cada fondo en la misma fecha. Como QQQ y QQQM siguen el mismo índice, mantener los dos duplica gran parte de la exposición. Para comparar sus diferencias de seguimiento, usa un período posterior al lanzamiento de ambos fondos, la misma moneda y un criterio común de rentabilidad total.'],
   ],
   sourceLabels:['Invesco QQQM · Información y documentos del fondo','Invesco QQQ · Información y documentos del fondo'],
   figure:{title:'Ratio de gastos totales de QQQM y QQQ',unit:'Anual',labels:['QQQM','QQQ'],note:'Cifras publicadas por Invesco. Los diferenciales, las comisiones y el cambio de divisa se evalúan por separado.'},
  },
 },
 'qqq-fund-research': {
  ja: {
   title:'Nasdaq-100 ETFのQQQ：投資対象、改定後の経費率とQQQMとの比較',
   summary:'指数の組入対象、古い資料と現行の経費率が異なる理由、2つのファンドを比較する際の費用を確認します。',
   sections:[
    ['Nasdaq上場の大型非金融企業が組入対象','QQQは、Nasdaqに上場する大型の非金融企業で構成されるNasdaq-100指数を追います。条件を満たす米国外の企業も含まれます。大型株の比重が高いため、米国株式市場全体に投資するETFと組入銘柄が大きく重なることがあります。Nasdaq上場の小型株や金融企業は、この指数の主な投資対象から外れます。'],
    ['発行体が開示している現行の経費率は0.18%','インベスコは2025年12月のファンド形態の変更に伴い、QQQの経費率を0.20%から0.18%に引き下げました。連動する指数は変わっていません。古い資料の費用を比較に使う前に、資料の日付と最新の商品開示を確認します。'],
    ['期間と注文規模をそろえてQQQMと比較する','QQQMもNasdaq-100を追い、公表されている総経費率は0.15%です。売買気配値の差と流動性は、同じ時間帯と注文規模で確認します。長期の運用成績は、両ファンドに共通する期間について、分配金を再投資した基準価額ベースのトータルリターンで比較します。'],
   ],
   sourceLabels:['インベスコ QQQ · ファンド情報と資料','インベスコ QQQM · ファンド情報と資料','インベスコ · 2025年12月のQQQのファンド形態変更'],
   figure:{title:'QQQの経費率改定とQQQMの公表経費率',unit:'年率',labels:['QQQ 改定前','QQQ 改定後','QQQM'],note:'インベスコ公表の総経費率。QQQの改定は2025年12月です。売買気配値の差や取引手数料は別途確認します。'},
  },
  ko: {
   title:'나스닥 100 ETF QQQ: 구성 종목, 변경된 비용률, QQQM과의 비교',
   summary:'지수에 포함되는 종목과 오래된 자료의 비용률이 다른 이유를 확인하고 두 펀드의 비용을 비교합니다.',
   sections:[
    ['나스닥에 상장된 대형 비금융 기업이 편입 대상이다','QQQ는 나스닥 상장 대형 비금융 기업으로 구성된 나스닥 100 지수를 추종합니다. 요건을 충족하는 미국 및 해외 기업이 포함됩니다. 대형주 비중이 높아 미국 주식시장 전반에 투자하는 ETF와 보유 종목이 상당 부분 겹칠 수 있습니다. 나스닥에 상장된 소형주와 금융 기업은 이 지수의 주요 편입 대상에서 제외됩니다.'],
    ['운용사가 공시한 현행 총비용률은 0.18%다','인베스코는 2025년 12월 펀드 구조를 바꾸면서 QQQ의 총비용률을 0.20%에서 0.18%로 낮췄습니다. 추종 지수는 그대로 유지했습니다. 이전 자료에 적힌 수치로 비용을 비교하기 전에 문서 날짜와 최신 상품 공시를 확인합니다.'],
    ['같은 기간과 주문 규모로 QQQM과 비교한다','QQQM도 나스닥 100 지수를 추종하며 공시 총비용률은 0.15%입니다. 매수·매도 호가 차이와 유동성은 같은 거래 시간대와 주문 규모에서 비교합니다. 장기 성과는 두 펀드에 공통으로 해당하는 기간에 분배금을 재투자한 순자산가치 기준 총수익률로 비교합니다.'],
   ],
   sourceLabels:['인베스코 QQQ · 펀드 정보 및 자료','인베스코 QQQM · 펀드 정보 및 자료','인베스코 · 2025년 12월 QQQ 펀드 구조 변경'],
   figure:{title:'QQQ 총비용률 변경과 QQQM 공시 총비용률',unit:'연율',labels:['QQQ 변경 전','QQQ 변경 후','QQQM'],note:'인베스코가 공시한 총비용률입니다. QQQ 비용률은 2025년 12월에 변경됐습니다. 호가 차이와 거래 수수료는 별도로 확인합니다.'},
  },
  es: {
   title:'QQQ, ETF del Nasdaq-100: posiciones, gastos actualizados y comparación con QQQM',
   summary:'Revisa qué abarca el índice, por qué las fuentes antiguas muestran otros gastos y cómo comparar los costes de ambos fondos.',
   sections:[
    ['El índice incluye grandes empresas no financieras cotizadas en Nasdaq','QQQ sigue el índice Nasdaq-100, compuesto por grandes empresas no financieras cotizadas en Nasdaq. Pueden entrar emisores de EE. UU. y de otros países que cumplan los requisitos. El peso de las grandes compañías puede producir una coincidencia considerable con ETF que cubren el mercado estadounidense en sentido amplio. Las empresas financieras y las compañías de menor tamaño cotizadas en Nasdaq quedan fuera de la exposición principal del índice.'],
    ['Invesco publica un ratio de gastos vigente del 0,18 %','Al cambiar la estructura del fondo en diciembre de 2025, Invesco redujo el ratio de gastos de QQQ del 0,20 % al 0,18 %. El fondo siguió replicando el mismo índice. Si consultas un documento antiguo, comprueba su fecha y la información más reciente del producto antes de usar ese porcentaje en una comparación.'],
    ['Compara QQQ y QQQM en el mismo período y con el mismo tamaño de orden','QQQM también sigue el Nasdaq-100 y publica un ratio de gastos totales del 0,15 %. Compara el diferencial entre compra y venta y la liquidez en la misma franja horaria y para un mismo tamaño de orden. Para evaluar el rendimiento a más largo plazo, compara la rentabilidad total sobre el valor liquidativo con las distribuciones reinvertidas durante un período común.'],
   ],
   sourceLabels:['Invesco QQQ · Información y documentos del fondo','Invesco QQQM · Información y documentos del fondo','Invesco · Cambio de estructura de QQQ en diciembre de 2025'],
   figure:{title:'Cambio de gastos de QQQ y gastos publicados de QQQM',unit:'Anual',labels:['QQQ antes del cambio','QQQ después del cambio','QQQM'],note:'Ratios de gastos totales publicados por Invesco. El cambio de QQQ se aplicó en diciembre de 2025. Consulta por separado los diferenciales y comisiones de negociación.'},
  },
 },
 'smh-fund-research': {
  ja: {
   title:'半導体ETFのSMH：銘柄集中と国別リスクの見方',
   summary:'半導体指数の組入銘柄を確認し、業種への投資とサプライチェーン上のリスクを分けて評価します。',
   sections:[
    ['半導体メーカーと製造装置企業への投資','米国上場のSMHはMVIS US Listed Semiconductor 25 Indexに連動します。半導体の製造や製造装置を手がける企業が対象で、米国に上場する外国企業も含まれ得ます。どの国へのエクスポージャーが大きいかは、上場先、法人の所在地、主な生産拠点のどれを見るかによって変わります。'],
    ['0.35%の経費率と半導体サイクルを併せて見る','VanEckが公表する米国ファンドの総経費率は0.35%です。特定業種に集中しているため、在庫の調整局面、半導体工場や装置への投資の増減、輸出規制の影響を受けます。これらの変化は半導体メーカーだけでなく、その取引先にも波及します。'],
    ['保有銘柄の重複を確認し、供給網をたどる','同じ基準日で、QQQや保有中の他のファンドと上位銘柄を比較します。事業リスクを評価する際は、半導体の設計、製造、製造装置を区別します。SMHと同じコードを使う別の商品を調べる場合は、上場先とISINを確認します。米国ファンドは同名の外国上場商品とは運用方針が異なります。'],
   ],
   sourceLabels:['VanEck SMH · ファンド情報と資料','インベスコ QQQ · ファンド情報と資料'],
   figure:{title:'SMHの公表経費率',unit:'年率',labels:['米国上場のSMH'],note:'VanEckの公表値。半導体業種への集中や供給網に関わるリスクは、経費率とは別に確認します。'},
  },
  ko: {
   title:'반도체 ETF SMH: 종목 집중도와 국가 위험을 보는 법',
   summary:'반도체 지수의 구성 종목을 살펴보고 업종 익스포저와 공급망 위험을 구분합니다.',
   sections:[
    ['반도체 기업과 제조 장비 업체에 투자한다','미국 상장 SMH는 MVIS US Listed Semiconductor 25 Index를 추종합니다. 반도체 생산 및 제조 장비 기업이 대상이며 미국에 상장된 외국 기업도 포함될 수 있습니다. 상장 국가, 법인 소재지, 주요 생산 거점 중 무엇을 보는지에 따라 국가별 익스포저가 달라질 수 있습니다.'],
    ['0.35% 비용률과 업황 사이클을 함께 확인한다','반에크가 공시한 미국 상장 펀드의 총비용률은 0.35%입니다. 업종 집중도가 높아 재고 사이클, 반도체 생산 및 장비 투자 변화, 수출 제한의 영향을 받을 수 있습니다. 이러한 요인은 반도체 기업과 관련 공급업체에 모두 영향을 줄 수 있습니다.'],
    ['보유 종목의 중복을 확인한 뒤 공급망을 살핀다','기준일을 맞춰 QQQ나 이미 보유한 펀드의 상위 종목과 비교합니다. 사업 위험을 평가할 때는 반도체 설계, 생산, 장비를 구분하세요. 같은 SMH 코드를 쓰는 다른 상품을 조사할 때는 거래소와 ISIN을 확인합니다. 미국 상장 펀드는 이름이 비슷한 해외 상장 상품과 운용 범위가 다릅니다.'],
   ],
   sourceLabels:['반에크 SMH · 펀드 정보 및 자료','인베스코 QQQ · 펀드 정보 및 자료'],
   figure:{title:'SMH 공시 총비용률',unit:'연율',labels:['미국 상장 SMH'],note:'반에크 공시 기준입니다. 반도체 업종 집중도와 공급망 위험은 비용률과 별도로 확인합니다.'},
  },
  es: {
   title:'ETF de semiconductores SMH: concentración y riesgo geográfico',
   summary:'Revisa las posiciones del índice de semiconductores y distingue la exposición sectorial de la exposición a la cadena de suministro.',
   sections:[
    ['Empresas de semiconductores y fabricantes de equipos','SMH cotiza en EE. UU. y sigue el MVIS US Listed Semiconductor 25 Index. Incluye empresas de producción de semiconductores y de equipos para fabricarlos, entre ellas empresas extranjeras cotizadas en EE. UU. El país de cotización, el domicilio social y la ubicación de las principales plantas pueden dar respuestas distintas sobre la exposición geográfica.'],
    ['El ciclo sectorial importa junto con el gasto del 0,35 %','VanEck publica un ratio de gastos totales del 0,35 % para el fondo estadounidense. La concentración sectorial puede aumentar la sensibilidad a los ciclos de inventarios, a los cambios de inversión en plantas y equipos y a las restricciones a la exportación. Estos factores pueden afectar a fabricantes de chips y a sus proveedores.'],
    ['Mide la coincidencia de posiciones y revisa la cadena de suministro','Compara las principales posiciones de SMH con las de QQQ u otros fondos de tu cartera en la misma fecha. Para evaluar el riesgo empresarial, distingue el diseño de chips, la fabricación y los equipos. Si estudias otro producto con el símbolo SMH, comprueba la bolsa y el ISIN. El fondo estadounidense sigue un mandato distinto de otros productos extranjeros con nombres similares.'],
   ],
   sourceLabels:['VanEck SMH · Información y documentos del fondo','Invesco QQQ · Información y documentos del fondo'],
   figure:{title:'Ratio de gastos publicado de SMH',unit:'Anual',labels:['SMH cotizado en EE. UU.'],note:'Cifra publicada por VanEck. La concentración sectorial y el riesgo de la cadena de suministro se evalúan por separado.'},
  },
 },
 'msft-stock-research': {
  ja: {
   title:'MicrosoftのAzure成長率とクラウド粗利益率が異なる動きをする理由',
   summary:'Azureの利用動向とMicrosoft Cloud全体の粗利益率を併せて、需要増が利益にどうつながるかを確認します。',
   sections:[
    ['Azureとクラウド全体の集計範囲を区別する','Microsoftは2027年度第1四半期にAzureが前年同期比48%成長し、Microsoft Cloudの売上高は同30%増の639億米ドルだったと発表しました。AzureはMicrosoft Cloudの一部で、この指標には法人向けMicrosoft 365なども含まれます。Azureの成長率と、クラウド全体の売上高・粗利益率は区別して読みます。'],
    ['需要を満たすためのコストを確認する','Microsoft Cloudの粗利益率は、前年同期の68%に対して66%でした。利用が伸びる一方で、粗利益率が低下することもあります。この粗利益率には複数事業の構成と費用が反映されます。Azure固有の寄与を判断するには、同社の開示資料を確認します。'],
    ['次の決算で確認する項目','Azureの公表成長率と為替影響を除いた成長率を、同じ前年同期を基準に確認します。利用量と供給能力に関する説明を読み、Microsoft Cloudの粗利益率や公表された設備投資、リースの状況と併せて確認すると、増加する需要への対応コストがどう変わっているかを検討できます。'],
   ],
   sourceLabels:['Microsoftの2027年度第1四半期決算','Microsoftのクラウド・事業指標'],
   figure:{title:'Microsoft Cloudの粗利益率',unit:'%',labels:['前年同期','2027年度第1四半期'],note:'Microsoft Cloud全体の指標です。Azure固有の粗利益率は、この数値からは分かりません。'},
  },
  ko: {
   title:'Microsoft Azure 성장률과 클라우드 매출총이익률이 엇갈리는 이유',
   summary:'Azure 사용량과 Microsoft Cloud 전체 매출총이익률을 함께 확인해 클라우드 수요 증가가 이익으로 이어지는 과정을 살펴봅니다.',
   sections:[
    ['Azure와 클라우드 전체의 집계 범위를 구분한다','Microsoft는 2027 회계연도 1분기에 Azure가 전년 동기 대비 48% 성장했고, Microsoft Cloud 매출은 30% 증가한 639억 달러라고 발표했습니다. Azure는 Microsoft Cloud의 일부이며, 이 지표에는 Microsoft 365 Commercial 같은 클라우드 서비스도 포함됩니다. Azure 성장률과 클라우드 전체 매출 및 매출총이익률을 구분해서 봅니다.'],
    ['수요에 대응하는 데 드는 비용을 확인한다','Microsoft Cloud 매출총이익률은 전년 동기 68%에서 66%로 하락했습니다. 사용량 증가와 매출총이익률 하락은 동시에 발생할 수 있습니다. 이 수치는 여러 사업의 구성과 비용을 반영합니다. Azure만의 기여도를 확인하려면 회사 공시를 살펴봐야 합니다.'],
    ['다음 실적 발표에서 확인할 항목','Azure 공시 성장률과 환율 영향을 제외한 성장률을 같은 전년 동기 기준으로 비교하고, 사용량과 공급 능력에 대한 설명을 확인합니다. 여기에 Microsoft Cloud 매출총이익률과 공개된 설비·리스 투자를 함께 보면 늘어난 수요를 처리하는 비용이 안정적인지 파악할 수 있습니다.'],
   ],
   sourceLabels:['Microsoft 2027 회계연도 1분기 실적','Microsoft 클라우드 및 사업 지표'],
   figure:{title:'Microsoft Cloud 매출총이익률',unit:'%',labels:['전년 동기','2027 회계연도 1분기'],note:'Microsoft Cloud 전체 지표입니다. 이 수치만으로 Azure의 매출총이익률을 확인할 수 없습니다.'},
  },
  es: {
   title:'Por qué el crecimiento de Azure y el margen de Microsoft Cloud pueden divergir',
   summary:'Relaciona el consumo de Azure con el margen bruto de Microsoft Cloud para entender cómo el crecimiento de la nube se traduce en beneficios.',
   sections:[
    ['Distingue Azure del conjunto de Microsoft Cloud','En el primer trimestre fiscal de 2027, Microsoft comunicó un crecimiento interanual de Azure del 48 % e ingresos de Microsoft Cloud de 63.900 millones de USD, un 30 % más. Azure forma parte de Microsoft Cloud, que también incluye servicios como Microsoft 365 Commercial. Distingue el crecimiento de Azure de las series de ingresos y margen bruto del conjunto.'],
    ['Revisa el coste de atender esa demanda','El margen bruto de Microsoft Cloud fue del 66 %, frente al 68 % del mismo trimestre del año anterior. Un mayor uso puede coincidir con un menor margen bruto. Ese margen refleja la combinación de negocios y sus costes. Para atribuir un cambio a Azure en particular, revisa los documentos de Microsoft.'],
    ['Qué revisar en la próxima publicación de resultados','Compara el crecimiento publicado de Azure y el crecimiento a tipo de cambio constante frente al mismo período del año anterior. Lee también los comentarios sobre consumo y capacidad. Contrástalos con el margen bruto de Microsoft Cloud y la inversión declarada en equipos y arrendamientos para evaluar si cambia el coste de atender la demanda creciente.'],
   ],
   sourceLabels:['Resultados de Microsoft del primer trimestre fiscal de 2027','Métricas de nube y de negocio de Microsoft'],
   figure:{title:'Margen bruto de Microsoft Cloud',unit:'%',labels:['Mismo trimestre del año anterior','Primer trimestre fiscal de 2027'],note:'La métrica corresponde al conjunto de Microsoft Cloud. Estas cifras no permiten calcular el margen bruto de Azure.'},
  },
 },
};

// Values are from the linked source articles, in their stated units and order.
export const articleFigureValues = {
 'iau-fund-research': {values:[iauEvidence.snapshot.nav,iauEvidence.snapshot.close],decimals:2},
 'nvda-fy27-q3-extra-week-and-margins': {values:[57,96.2,115.8,130],decimals:1,guidanceIndex:3},
 'qqqm-fund-research': {values:[0.15,0.18],decimals:2,percent:true},
 'qqq-fund-research': {values:[0.20,0.18,0.15],decimals:2,percent:true},
 'smh-fund-research': {values:[0.35],decimals:2,percent:true},
 'msft-stock-research': {values:[68,66],decimals:0,percent:true},
};
