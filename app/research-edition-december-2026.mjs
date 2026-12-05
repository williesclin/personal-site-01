const releaseDay = '2026-12-05';

function flashCopy(title, summary, sections, nextCheck) {
 return {title,summary,sections:sections.map(([title,body])=>({title,body})),nextCheck};
}

function briefCopy(title, summary, chartTitle, chartCaption, unitLabel, pointLabels, sections, nextCheck) {
 return {...flashCopy(title,summary,sections,nextCheck),chartTitle,chartCaption,unitLabel,pointLabels};
}

function evidence(id,name,url,asOf,publishedOn=asOf) {
 return {id,name,url,asOf,publishedOn};
}

function points(unit,sourceId,series) {
 return {unit,min:0,points:series.map(([label,value])=>({label,value,sourceId}))};
}

const aws = evidence('aws-preview','AWS · Bedrock Gateway and smart routing preview',
 'https://aws.amazon.com/about-aws/whats-new/2026/12/amazon-bedrock-gateway-smart-routing-gated-preview/','2026-12-01');
const tsmcArizona = evidence('tsmc-arizona','TSMC · Arizona expansion announcement',
 'https://pr.tsmc.com/english/news/3358','2026-12-04');
const fda = evidence('fda-decision','FDA · Velexbru approval announcement',
 'https://www.fda.gov/news-events/press-announcements/fda-approval-delivers-new-treatment-option-adults-rare-brain-cancer','2026-12-03');
const circle = evidence('circle-nse','Circle · Nairobi Securities Exchange memorandum',
 'https://www.circle.com/pressroom/nairobi-securities-exchange-and-circle-collaborate-to-explore-onchain-infrastructure-for-capital-markets-in-kenya','2026-12-03');
const microsoft = evidence('msft-q1','Microsoft · FY2027 first-quarter results',
 'https://www.microsoft.com/en-us/Investor/earnings/FY-2027-Q1/press-release-webcast','2026-09-30','2026-10-28');
const microsoftPrior = evidence('msft-q1-prior','Microsoft · FY2026 first-quarter results',
 'https://www.microsoft.com/en-us/Investor/earnings/FY-2026-Q1/press-release-webcast','2025-09-30','2025-10-29');
const tsmcResults = evidence('tsmc-q3','TSMC · 2026 third-quarter results',
 'https://investor.tsmc.com/english/encrypt/files/encrypt_file/reports/2026-10/526b65af7305df2dde6b9ece6812b1fdf1e49f9b/3Q26%20EarningsRelease.pdf','2026-09-30','2026-10-15');
const vertex = evidence('vertex-q3','Vertex Pharmaceuticals · 2026 third-quarter results',
 'https://investors.vrtx.com/news-releases/news-release-details/vertex-reports-third-quarter-2026-financial-results','2026-09-30','2026-11-02');
const coinbase = evidence('coinbase-deck','Coinbase · Q3 2026 earnings deck, page 22',
 'https://investor.coinbase.com/files/content_files/Q3_26-Earnings-Deck.pdf#page=22','2026-09-30','2026-10-29');

const flash = {format:'flash',status:'published',publishedOn:releaseDay};
const brief = {format:'brief',status:'published',publishedOn:releaseDay};

export const decemberResearchEditions = [
 {
  ...flash,id:'aws-bedrock-gateway-preview-december-2026',topic:'ai',focus:'stock',market:'US',
  primary:{market:'US',symbol:'AMZN'},related:[],asOf:aws.asOf,sources:[aws],
  translations:{
   'zh-hant':flashCopy('AWS 開放 Bedrock Gateway 限量預覽',
    'AWS 於 2026 年 12 月 1 日公布 Bedrock Gateway 和智慧路由的限量預覽。企業可管理模型存取與推論預算。',
    [['公告內容','閘道可依使用者或應用程式控管可用模型和支出。智慧路由依工作需求選擇模型。'],['可用範圍','目前須申請預覽。正式供應、區域及實際成本仍待核對。']],
    '查核正式供應時程，並用相同工作負載比較推論成本與回應品質。'),
   en:flashCopy('AWS opens a limited preview of Bedrock Gateway',
    'On December 1, 2026, AWS announced a limited preview of Bedrock Gateway and smart routing for organizations managing model access and inference spending.',
    [['Announcement','The gateway can apply access and spending controls by caller. Smart routing selects a model for each task.'],['Availability','Access is limited to preview participants. General availability, regions and realized costs need separate verification.']],
    'Watch for general availability and compare inference cost and response quality on equivalent workloads.'),
   ja:flashCopy('AWSがBedrock Gatewayの限定プレビューを開始',
    'AWSは2026年12月1日、モデルへのアクセスと推論費用の管理に使うBedrock Gatewayとスマートルーティングの限定プレビューを発表した。',
    [['発表内容','ゲートウェイでは呼び出し元ごとに利用できるモデルと支出を制御できる。スマートルーティングは処理内容に応じてモデルを選ぶ。'],['提供範囲','対象はプレビュー参加者に限られる。一般提供、対象地域、実際の費用は別途確認する。']],
    '一般提供の日程を確認し、同じ処理で推論費用と応答品質を比べる。'),
   ko:flashCopy('AWS, Bedrock Gateway 제한 프리뷰 공개',
    'AWS는 2026년 12월 1일 모델 접근과 추론 지출을 관리하는 Bedrock Gateway 및 스마트 라우팅의 제한 프리뷰를 발표했다.',
    [['발표 내용','게이트웨이는 호출자별로 모델 접근과 지출을 제어한다. 스마트 라우팅은 작업에 맞는 모델을 고른다.'],['이용 범위','프리뷰 참가자만 이용할 수 있다. 정식 출시 일정, 지원 지역과 실제 비용은 별도로 확인한다.']],
    '정식 출시 일정을 확인하고 같은 작업에서 추론 비용과 응답 품질을 비교한다.'),
   es:flashCopy('AWS abre una vista previa limitada de Bedrock Gateway',
    'El 1 de diciembre de 2026, AWS anunció una vista previa limitada de Bedrock Gateway y del enrutamiento inteligente para gestionar el acceso a modelos y el gasto en inferencia.',
    [['Anuncio','La pasarela puede controlar el acceso y el gasto por usuario o aplicación. El enrutamiento inteligente elige un modelo para cada tarea.'],['Disponibilidad','El acceso se limita a participantes de la vista previa. Quedan por comprobar el lanzamiento general, las regiones y los costes reales.']],
    'Seguir el lanzamiento general y comparar el coste y la calidad de respuesta con cargas equivalentes.'),
  },
 },
 {
  ...flash,id:'tsmc-arizona-fifth-fab-december-2026',topic:'semiconductors',focus:'stock',market:'TW',
  primary:{market:'TW',symbol:'2330'},related:[{market:'US',symbol:'TSM'}],asOf:tsmcArizona.asOf,sources:[tsmcArizona],
  translations:{
   'zh-hant':flashCopy('台積電宣布亞利桑那第五座晶圓廠動工',
    '台積電於 2026 年 12 月 4 日在鳳凰城舉行第五座先進晶圓廠動工典禮，同時啟用擴建後的南園區。',
    [['進度','本次公告記錄建廠與園區進展。第五座廠的量產日程需要後續確認。'],['觀察項目','建設進度、裝機、製程認證與量產代表不同階段，分開核對較能判斷產能何時到位。']],
    '核對後續法說會的裝機、量產和美國資本支出更新。'),
   en:flashCopy('TSMC breaks ground on its fifth Arizona fab',
    'TSMC announced the groundbreaking of its fifth advanced fab in Phoenix and the dedication of its expanded South Campus on December 4, 2026.',
    [['Project milestone','The announcement records progress on construction and the campus. The fifth fab’s production timetable requires follow-up.'],['Operating milestones','Track construction, equipment installation, process qualification and volume production separately to assess when capacity becomes available.']],
    'Check the next investor update for installation, production timing and US capital spending.'),
   ja:flashCopy('TSMC、アリゾナの第5工場を着工',
    'TSMCは2026年12月4日、フェニックスで第5先端工場の起工式を開き、拡張したサウスキャンパスの開所を発表した。',
    [['今回の進捗','建設と拠点拡張に関する発表。第5工場の量産時期は今後の公表で確認する。'],['操業までの節目','建設、装置搬入、工程認定、量産を分けて追うと、供給能力が立ち上がる時期を把握しやすい。']],
    '次の投資家向け開示で装置搬入、量産時期、米国での設備投資を確認する。'),
   ko:flashCopy('TSMC, 애리조나 다섯 번째 팹 착공',
    'TSMC는 2026년 12월 4일 피닉스에서 다섯 번째 첨단 팹의 착공식을 열고 확장한 사우스 캠퍼스의 개소를 알렸다.',
    [['사업 진척','공장 건설과 부지 확장에 관한 발표다. 다섯 번째 팹의 양산 일정은 후속 공시를 확인해야 한다.'],['가동 단계','건설, 장비 설치, 공정 인증, 양산을 구분해 보면 생산 능력이 확보되는 시점을 판단하기 쉽다.']],
    '다음 투자자 자료에서 장비 설치, 양산 일정, 미국 설비 투자를 확인한다.'),
   es:flashCopy('TSMC inicia la construcción de su quinta fábrica en Arizona',
    'El 4 de diciembre de 2026, TSMC anunció el inicio de las obras de su quinta fábrica avanzada en Phoenix y la inauguración del campus sur ampliado.',
    [['Hito del proyecto','El anuncio documenta avances en la construcción y el recinto. Queda por comprobar el calendario de producción de la quinta fábrica.'],['Hitos operativos','Conviene seguir por separado la construcción, la instalación de equipos, la cualificación de procesos y la producción en volumen.']],
    'Revisar la próxima comunicación a inversores sobre equipos, producción e inversión en Estados Unidos.'),
  },
 },
 {
  ...flash,id:'fda-velexbru-regulatory-decision-december-2026',topic:'biotech',focus:'market',market:'US',
  primary:null,related:[],asOf:fda.asOf,sources:[fda],
  translations:{
   'zh-hant':flashCopy('美國 FDA 公布 Velexbru 加速核准',
    '美國 FDA 於 2026 年 12 月 3 日公布 Velexbru 加速核准，核准範圍為符合先前治療條件的成人原發性中樞神經系統淋巴瘤。',
    [['法規里程碑','核准授予 Deciphera Pharmaceuticals。FDA 表示確認性試驗仍在進行。'],['後續披露','持續核准可能取決於臨床效益的確認。監管里程碑與實際銷售可分開追蹤。']],
    '查閱 FDA 更新與業者對上市進度的正式披露。'),
   en:flashCopy('US FDA announces accelerated approval for Velexbru',
    'On December 3, 2026 the FDA announced accelerated approval for Velexbru in adults with primary central nervous system lymphoma who meet prior-treatment criteria.',
    [['Regulatory milestone','The approval was granted to Deciphera Pharmaceuticals. The FDA said a confirmatory trial was underway.'],['Follow-up disclosures','Continued approval may depend on confirmation of clinical benefit. Track the regulatory milestone and commercial sales separately.']],
    'Check FDA updates and the company’s formal disclosures about launch progress.'),
   ja:flashCopy('米FDA、Velexbruの迅速承認を発表',
    '米FDAは2026年12月3日、所定の前治療歴を持つ成人の原発性中枢神経系リンパ腫を対象に、Velexbruの迅速承認を発表した。',
    [['規制上の節目','承認先はDeciphera Pharmaceuticals。FDAによると、検証試験が進行中。'],['今後の開示','承認の維持には臨床的有用性の確認が必要になる場合がある。規制上の進捗と商業売上を分けて追う。']],
    'FDAの更新と、商業化の進捗に関する企業の公式開示を確認する。'),
   ko:flashCopy('미 FDA, Velexbru 가속 승인 발표',
    '미 FDA는 2026년 12월 3일 치료 이력 기준을 충족한 성인 원발성 중추신경계 림프종 환자를 대상으로 Velexbru를 가속 승인했다고 발표했다.',
    [['규제 절차','승인은 Deciphera Pharmaceuticals에 부여됐다. FDA는 확인 시험이 진행 중이라고 밝혔다.'],['후속 공시','승인 유지에는 임상적 이점의 확인이 필요할 수 있다. 규제 진행과 상업 매출은 구분해서 살핀다.']],
    'FDA 갱신과 판매 개시에 관한 회사의 공식 공시를 확인한다.'),
   es:flashCopy('La FDA de EE. UU. anuncia la aprobación acelerada de Velexbru',
    'El 3 de diciembre de 2026, la FDA anunció la aprobación acelerada de Velexbru para adultos con linfoma primario del sistema nervioso central que cumplan los requisitos de tratamiento previo.',
    [['Hito regulatorio','La aprobación se concedió a Deciphera Pharmaceuticals. La FDA indicó que está en marcha un ensayo confirmatorio.'],['Información posterior','La continuidad de la aprobación puede depender de la confirmación del beneficio clínico. Conviene seguir por separado la regulación y las ventas.']],
    'Consultar las actualizaciones de la FDA y las comunicaciones oficiales sobre el lanzamiento.'),
  },
 },
 {
  ...flash,id:'circle-nairobi-market-mou-december-2026',topic:'crypto',focus:'stock',market:'GLOBAL',
  primary:{market:'US',symbol:'CRCL'},related:[],asOf:circle.asOf,sources:[circle],
  translations:{
   'zh-hant':flashCopy('Circle 與奈洛比證券交易所探索鏈上結算',
    '2026 年 12 月 3 日，雙方公布合作備忘錄，探索 USDC 和 Arc 用於肯亞資本市場跨境資金流動的可能性。',
    [['合作範圍','雙方將研究入金、結算與向符合條件的投資人發放股息或其他款項。'],['導入條件','這是探索性合作。實際上線範圍、時程與適用法規須看後續公告。']],
    '等候試辦範圍、交易量口徑及主管機關要求的正式披露。'),
   en:flashCopy('Circle and Nairobi Securities Exchange explore onchain settlement',
    'On December 3, 2026, the parties announced a memorandum to explore USDC and Arc for cross-border flows in Kenya’s capital markets.',
    [['Scope','The parties will explore investment funding, settlement and distribution of dividends or other proceeds to eligible investors.'],['Implementation','The agreement describes exploratory work. Operating scope, timing and regulatory requirements depend on subsequent disclosures.']],
    'Check for a pilot description, how any volumes would be measured and the applicable regulatory requirements.'),
   ja:flashCopy('Circleとナイロビ証券取引所、オンチェーン決済を検討',
    '両社は2026年12月3日、ケニア資本市場の国境を越える資金移動へのUSDCとArcの活用を検討する覚書を発表した。',
    [['検討範囲','投資資金の入金、決済、対象投資家への配当などの支払いを検討する。'],['導入条件','覚書は実現可能性の調査を示す。提供範囲、時期、適用される規制は今後の開示で確認する。']],
    '実証の範囲、取引量の算定方法、規制要件に関する開示を確認する。'),
   ko:flashCopy('서클과 나이로비증권거래소, 온체인 결제 검토',
    '양측은 2026년 12월 3일 케냐 자본시장의 국경 간 자금 흐름에 USDC와 Arc를 활용할 수 있는지 검토하는 양해각서를 발표했다.',
    [['협력 범위','투자 자금 납입, 결제, 자격을 갖춘 투자자에 대한 배당금 등의 지급을 검토한다.'],['도입 조건','양해각서는 활용 가능성을 살피는 단계다. 실제 운영 범위, 일정, 규제 요건은 후속 발표에서 확인한다.']],
    '시범 사업 범위, 거래량 집계 방식과 적용 규제에 관한 공식 자료를 확인한다.'),
   es:flashCopy('Circle y la Bolsa de Nairobi exploran la liquidación en cadena',
    'El 3 de diciembre de 2026, las partes anunciaron un memorando para estudiar el uso de USDC y Arc en flujos transfronterizos del mercado de capitales de Kenia.',
    [['Alcance','Se estudiarán la financiación de inversiones, la liquidación y el pago de dividendos u otros importes a inversores elegibles.'],['Implementación','El acuerdo plantea una exploración. El alcance operativo, el calendario y los requisitos regulatorios dependen de anuncios posteriores.']],
    'Buscar información formal sobre una prueba piloto, la medición de volúmenes y los requisitos regulatorios.'),
  },
 },
 {
  ...brief,id:'microsoft-cloud-revenue-fy2027-q1',topic:'ai',focus:'stock',market:'US',
  primary:{market:'US',symbol:'MSFT'},related:[],asOf:microsoft.asOf,sources:[microsoftPrior,microsoft],
  chart:{unit:'USD billion',min:0,points:[
   {label:'FY2026 Q1',value:49.1,sourceId:microsoftPrior.id},
   {label:'FY2027 Q1',value:63.9,sourceId:microsoft.id},
  ]},
  translations:{
   'zh-hant':briefCopy('Microsoft Cloud 首季營收年增約三成',
    '2027 財年第一季 Microsoft Cloud 營收為 639 億美元，比前一年的同一財季增加 148 億美元。',
    'Microsoft Cloud 同季營收','財季截止日分別為 2025 與 2026 年 9 月 30 日。','十億美元',['2026 財年第一季','2027 財年第一季'],
    [['比較口徑','用公布的 491 億美元和 639 億美元計算，年增約 30.1%。'],['指標範圍','Microsoft Cloud 合計涵蓋 Azure 與其他商用雲端服務。單看此數值無法拆出 AI 業務的個別營收及獲利。']],
    '下次財報同時核對雲端營收、分部獲利與資本支出。'),
   en:briefCopy('Microsoft Cloud revenue expands about 30% year over year',
    'Microsoft Cloud revenue reached $63.9 billion in fiscal Q1 2027, $14.8 billion above the same quarter a year earlier.',
    'Microsoft Cloud revenue by comparable fiscal quarter','Each quarter ended September 30 in its respective calendar year.','USD billions',['FY2026 Q1','FY2027 Q1'],
    [['Comparison','The published figures of $49.1 billion and $63.9 billion imply growth of about 30.1%.'],['Metric scope','Microsoft Cloud combines Azure and other commercial cloud services. The aggregate cannot isolate AI revenue or profitability.']],
    'Compare cloud revenue, segment profit and capital spending in the next release.'),
   ja:briefCopy('Microsoft Cloudの第1四半期売上高は前年同期比約30%増',
    '2027年度第1四半期のMicrosoft Cloud売上高は639億米ドルで、前年同期を148億米ドル上回った。',
    'Microsoft Cloudの第1四半期売上高','各四半期の期末はそれぞれ2025年と2026年の9月30日。','10億米ドル',['2026年度第1四半期','2027年度第1四半期'],
    [['比較方法','公表値の491億米ドルと639億米ドルから計算すると、増加率は約30.1%。'],['指標の範囲','Microsoft CloudにはAzureとその他の商用クラウドサービスが含まれる。この合計値からAI単独の売上高や利益は分離できない。']],
    '次回の開示でクラウド売上高、部門利益、設備投資を合わせて確認する。'),
   ko:briefCopy('마이크로소프트 클라우드 1분기 매출, 전년 동기 대비 약 30% 증가',
    '2027 회계연도 1분기 Microsoft Cloud 매출은 639억 달러로, 전년 같은 분기보다 148억 달러 늘었다.',
    '마이크로소프트 클라우드 동일 분기 매출','각 분기는 각각 2025년과 2026년 9월 30일에 끝났다.','십억 달러',['2026 회계연도 1분기','2027 회계연도 1분기'],
    [['비교 기준','공개 수치 491억 달러와 639억 달러로 계산한 증가율은 약 30.1%다.'],['지표의 범위','Microsoft Cloud에는 Azure와 다른 상업용 클라우드 서비스가 포함된다. 합계에서 AI 사업만의 매출이나 수익성을 분리할 수 없다.']],
    '다음 실적 발표에서 클라우드 매출, 부문 이익과 자본 지출을 함께 확인한다.'),
   es:briefCopy('Los ingresos de Microsoft Cloud crecen cerca del 30% interanual',
    'Microsoft Cloud registró 63,9 mil millones de USD en el primer trimestre fiscal de 2027, 14,8 mil millones más que en el mismo trimestre del ejercicio anterior.',
    'Ingresos de Microsoft Cloud por trimestre fiscal comparable','Los trimestres terminaron el 30 de septiembre de 2025 y de 2026.','Miles de millones de USD',['1.er trim. fiscal 2026','1.er trim. fiscal 2027'],
    [['Comparación','Los importes publicados de 49,1 y 63,9 mil millones de USD implican un crecimiento aproximado del 30,1%.'],['Alcance','Microsoft Cloud combina Azure y otros servicios comerciales de nube. El agregado no permite aislar los ingresos ni la rentabilidad de IA.']],
    'Comparar los ingresos de nube, el beneficio por segmento y el gasto de capital en la próxima publicación.'),
  },
 },
 {
  ...brief,id:'tsmc-advanced-node-mix-q3-2026',topic:'semiconductors',focus:'stock',market:'TW',
  primary:{market:'TW',symbol:'2330'},related:[{market:'US',symbol:'TSM'}],asOf:tsmcResults.asOf,sources:[tsmcResults],
  chart:points('%',tsmcResults.id,[['2 nm',8],['3 nm',33],['5 nm',28],['7 nm',10]]),
  translations:{
   'zh-hant':briefCopy('台積電 3 奈米佔第三季晶圓營收三分之一',
    '台積電 2026 年第三季，7 奈米及更先進製程合占晶圓營收 79%。其中 3 奈米貢獻 33%，2 奈米貢獻 8%。',
    '台積電第三季先進節點營收比重','同一分母為當季晶圓營收。四個節點合計為 79%。','占晶圓營收（%）',['2 奈米','3 奈米','5 奈米','7 奈米'],
    [['哪個節點權重最高','3 奈米比 5 奈米高 5 個百分點，兩者合計占晶圓營收 61%。'],['指標限度','這是營收組合。各節點價格及產品組合不同，不能由此反推出貨量、良率或個別製程獲利。']],
    '下一季核對 2 奈米比重、整體毛利率和產能利用率。'),
   en:briefCopy('TSMC’s 3 nm process accounts for a third of Q3 wafer revenue',
    'In Q3 2026, 7 nm and more advanced processes made up 79% of TSMC wafer revenue. The 3 nm and 2 nm shares were 33% and 8%.',
    'TSMC advanced-node wafer revenue mix','All percentages use quarterly wafer revenue as the denominator. The four nodes add up to 79%.','Share of wafer revenue (%)',['2 nm','3 nm','5 nm','7 nm'],
    [['Largest share','The 3 nm node was 5 percentage points ahead of 5 nm. Together they accounted for 61% of wafer revenue.'],['Metric scope','Revenue mix reflects pricing and product mix as well as volumes. The figures do not establish shipment volumes, yields or node-specific profitability.']],
    'Check the 2 nm share, companywide gross margin and capacity utilization in the next quarter.'),
   ja:briefCopy('TSMCの3nm、2026年第3四半期のウエハー売上高の3分の1に',
    'TSMCの2026年第3四半期は、7nmとそれより先端のプロセスがウエハー売上高の79%を占めた。3nmは33%、2nmは8%だった。',
    'TSMCの先端プロセス別ウエハー売上高構成','分母は当四半期のウエハー売上高。4世代の合計は79%。','ウエハー売上高構成比（%）',['2nm','3nm','5nm','7nm'],
    [['最も比率の高い世代','3nmは5nmより5ポイント高かった。両者の合計はウエハー売上高の61%。'],['指標の範囲','売上構成には数量に加えて価格と製品構成が影響する。この値から出荷量、歩留まり、世代別利益を特定することはできない。']],
    '次の四半期に2nmの比率、全社の売上総利益率、稼働率を確認する。'),
   ko:briefCopy('TSMC 3나노, 2026년 3분기 웨이퍼 매출의 약 3분의 1',
    'TSMC의 2026년 3분기 웨이퍼 매출에서 7나노 이하 선단 공정이 79%였다. 3나노는 33%, 2나노는 8%였다.',
    'TSMC 선단 공정별 웨이퍼 매출 비중','분모는 같은 분기의 웨이퍼 매출이며, 네 공정의 비중 합계는 79%다.','웨이퍼 매출 비중(%)',['2나노','3나노','5나노','7나노'],
    [['가장 큰 비중','3나노는 5나노보다 5%포인트 높았다. 두 공정을 합하면 웨이퍼 매출의 61%다.'],['지표의 범위','매출 구성에는 판매량뿐 아니라 가격과 제품 구성도 영향을 준다. 이 수치로 출하량, 수율, 공정별 수익성을 산출할 수 없다.']],
    '다음 분기의 2나노 매출 비중, 회사 전체 매출총이익률과 설비 가동률을 확인한다.'),
   es:briefCopy('El nodo de 3 nm suma un tercio de los ingresos de obleas de TSMC',
    'En el tercer trimestre de 2026, los nodos de 7 nm y más avanzados aportaron el 79% de los ingresos de obleas de TSMC. Los de 3 nm y 2 nm aportaron el 33% y el 8%.',
    'Mezcla de ingresos de obleas por nodo avanzado','Todos los porcentajes usan los ingresos trimestrales de obleas como denominador. Los cuatro nodos suman el 79%.','Porcentaje de ingresos de obleas',['2 nm','3 nm','5 nm','7 nm'],
    [['Mayor aportación','El nodo de 3 nm superó al de 5 nm en cinco puntos porcentuales. Juntos sumaron el 61% de los ingresos de obleas.'],['Alcance','En la mezcla de ingresos influyen el volumen, el precio y el tipo de producto. Las cifras no permiten determinar los envíos, el rendimiento de fabricación ni la rentabilidad de cada nodo.']],
    'Revisar el peso de 2 nm, el margen bruto del grupo y la utilización de capacidad en el próximo trimestre.'),
  },
 },
 {
  ...brief,id:'vertex-guidance-midpoint-q3-2026',topic:'biotech',focus:'stock',market:'US',
  primary:{market:'US',symbol:'VRTX'},related:[],asOf:vertex.asOf,sources:[vertex],
  chart:points('USD billion',vertex.id,[['Previous midpoint',13.15],['Revised midpoint',13.20]]),
  translations:{
   'zh-hant':briefCopy('Vertex 上調財測，營收指引中位數增加 5,000 萬美元',
    'Vertex 於 2026 年 11 月 2 日更新全年營收指引。區間由 131 至 132 億美元調為 131.5 至 132.5 億美元。',
    'Vertex 2026 年營收指引中位數','中位數為公司披露區間上下限的平均。','十億美元',['調整前','調整後'],
    [['變動量','中位數由 131.5 億美元升至 132 億美元，增加 5,000 萬美元，幅度約 0.38%。'],['比較口徑','指引是公司預估。評估年度結果時，分開檢查既有業務的增長、匯率與併購貢獻。']],
    '下一份財報核對實際全年營收，並與兩版指引區間比較。'),
   en:briefCopy('Vertex raises the midpoint of its 2026 revenue outlook by $50 million',
    'On November 2, 2026, Vertex revised its full-year revenue outlook from $13.1–13.2 billion to $13.15–13.25 billion.',
    'Midpoint of Vertex’s 2026 revenue guidance','Each midpoint is the average of the two ends of the range disclosed by the company.','USD billions',['Previous midpoint','Revised midpoint'],
    [['Size of the change','The midpoint rose from $13.15 billion to $13.20 billion, or about 0.38%.'],['Basis of comparison','The outlook is a company estimate. Check existing business growth, exchange rates and acquisition contributions separately when assessing reported results.']],
    'Compare actual full-year revenue with both guidance ranges in the next earnings release.'),
   ja:briefCopy('Vertex、2026年売上高見通しの中央値を5,000万ドル引き上げ',
    'Vertexは2026年11月2日、通期売上高見通しを131～132億米ドルから131.5～132.5億米ドルへ改定した。',
    'Vertexの2026年売上高見通しの中央値','会社が公表したレンジの上限と下限の平均。','10億米ドル',['改定前','改定後'],
    [['改定幅','中央値は131.5億米ドルから132億米ドルへ約0.38%上昇した。'],['比較条件','見通しは会社による予測。実績を評価するときは既存事業の成長、為替、買収の寄与を分けて確認する。']],
    '次回の開示で通期売上高の実績を確認し、改定前後の両レンジと照合する。'),
   ko:briefCopy('버텍스, 2026년 매출 전망 중간값을 5,000만 달러 상향',
    '버텍스는 2026년 11월 2일 연간 매출 전망을 131억~132억 달러에서 131.5억~132.5억 달러로 조정했다.',
    '버텍스 2026년 매출 전망의 중간값','회사가 공시한 범위의 상한과 하한을 평균했다.','십억 달러',['조정 전','조정 후'],
    [['변화 폭','중간값은 131.5억 달러에서 132억 달러로 약 0.38% 높아졌다.'],['비교 기준','전망은 회사 추정치다. 실제 결과를 평가할 때는 기존 사업 성장, 환율, 인수 효과를 각각 확인한다.']],
    '다음 실적에서 연간 실제 매출을 두 전망 범위와 비교한다.'),
   es:briefCopy('Vertex eleva 50 millones de USD el punto medio de su previsión de 2026',
    'El 2 de noviembre de 2026, Vertex elevó su intervalo de ingresos anuales de 13,1–13,2 a 13,15–13,25 mil millones de USD.',
    'Punto medio de la previsión de ingresos de Vertex para 2026','Cada punto medio es el promedio de ambos extremos del intervalo comunicado por la empresa.','Miles de millones de USD',['Estimación anterior','Estimación revisada'],
    [['Magnitud del cambio','El punto medio pasó de 13,15 a 13,20 mil millones de USD, un aumento aproximado del 0,38%.'],['Base de comparación','El intervalo es una estimación de la empresa. Al evaluar las cifras reales, conviene separar el crecimiento del negocio existente, el efecto de las divisas y las adquisiciones.']],
    'Comparar los ingresos anuales reales con los dos intervalos en la próxima publicación.'),
  },
 },
 {
  ...brief,id:'coinbase-stablecoin-revenue-q3-2026',topic:'crypto',focus:'stock',market:'US',
  primary:{market:'US',symbol:'COIN'},related:[],asOf:coinbase.asOf,sources:[coinbase],
  chart:points('USD million',coinbase.id,[['2025 Q3',325],['2026 Q2',292],['2026 Q3',307]]),
  translations:{
   'zh-hant':briefCopy('Coinbase 穩定幣營收季增、年減',
    'Coinbase 2026 年第三季的穩定幣營收為 3.07 億美元，前季為 2.92 億美元，一年前同季為 3.25 億美元。',
    'Coinbase 穩定幣營收三期對照','公司財報簡報中的同一營收分類，單位為百萬美元。','百萬美元',['2025 第三季','2026 第二季','2026 第三季'],
    [['兩種比較','當季比前季約增 5.1%，較一年前同季約減 5.5%。'],['驅動因素','Coinbase 將季增與平台上的平均 USDC 餘額及利率連在一起。解讀下一季時，可分開檢查平台內外的餘額和利率環境。']],
    '下次財報同時比較穩定幣營收、平均餘額與相關利率條件。'),
   en:briefCopy('Coinbase stablecoin revenue rises quarter over quarter and falls year over year',
    'Coinbase reported $307 million in stablecoin revenue in Q3 2026, versus $292 million in Q2 and $325 million in the year-earlier quarter.',
    'Coinbase stablecoin revenue across three reference quarters','The same revenue category from the company’s earnings deck, expressed in millions of US dollars.','USD millions',['2025 Q3','2026 Q2','2026 Q3'],
    [['Two comparisons','The reported values imply about 5.1% quarter-over-quarter growth and a 5.5% year-over-year decline.'],['Drivers','Coinbase linked the quarterly increase to average USDC balances on its products and higher interest rates. Check platform and off-platform balances alongside the interest-rate environment.']],
    'Compare revenue, average balances and relevant interest-rate conditions in the next release.'),
   ja:briefCopy('Coinbaseのステーブルコイン収益、前期比で増加し前年同期比で減少',
    'Coinbaseの2026年第3四半期のステーブルコイン収益は3.07億米ドル。前期は2.92億米ドル、前年同期は3.25億米ドルだった。',
    'Coinbaseのステーブルコイン収益の3時点比較','決算資料の同じ収益区分。単位は100万米ドル。','100万米ドル',['2025年第3四半期','2026年第2四半期','2026年第3四半期'],
    [['2通りの比較','公表値から、前期比では約5.1%増、前年同期比では約5.5%減となる。'],['変動要因','Coinbaseは自社製品上の平均USDC残高と金利を前期比増収の要因に挙げた。プラットフォーム内外の残高と金利環境を併せて確認する。']],
    '次回の開示で収益、平均残高、関連する金利条件を比較する。'),
   ko:briefCopy('코인베이스 스테이블코인 매출, 전분기보다 늘고 전년 동기보다 줄어',
    '코인베이스의 2026년 3분기 스테이블코인 매출은 3.07억 달러였다. 직전 분기는 2.92억 달러, 전년 같은 분기는 3.25억 달러였다.',
    '코인베이스 스테이블코인 매출의 세 시점 비교','회사 실적 자료의 같은 매출 항목을 백만 달러 단위로 비교했다.','백만 달러',['2025년 3분기','2026년 2분기','2026년 3분기'],
    [['두 가지 비교','공개 수치상 전분기 대비 약 5.1% 증가했고, 전년 동기 대비 약 5.5% 감소했다.'],['변동 요인','코인베이스는 직전 분기 대비 증가 요인으로 자사 제품의 평균 USDC 잔액과 금리를 들었다. 플랫폼 안팎의 잔액과 금리 환경을 함께 확인한다.']],
    '다음 실적 자료에서 매출, 평균 잔액 및 관련 금리 조건을 비교한다.'),
   es:briefCopy('Los ingresos de Coinbase por monedas estables suben frente al trimestre anterior',
    'Coinbase declaró 307 millones de USD en ingresos por monedas estables en el tercer trimestre de 2026, frente a 292 millones en el segundo trimestre y 325 millones un año antes.',
    'Ingresos por monedas estables de Coinbase en tres trimestres','La misma categoría de ingresos de la presentación de resultados, en millones de dólares estadounidenses.','Millones de USD',['3.er trim. 2025','2.º trim. 2026','3.er trim. 2026'],
    [['Dos comparaciones','Las cifras publicadas implican un avance trimestral de alrededor del 5,1% y una caída interanual del 5,5%.'],['Factores','Coinbase atribuyó parte de la mejora trimestral a los saldos medios de USDC en sus productos y a los tipos de interés. Conviene revisar tanto los saldos en la plataforma como los externos.']],
    'Comparar los ingresos, saldos medios y tipos de interés pertinentes en los próximos resultados.'),
  },
 },
];

// These reviews preserve the pilot URL and earlier sections while adding the
// risk comparison used for this publication.
const reviewedPilots = {
 'nvda-ai-revenue-fy2027-q3':{
  'zh-hant':['兩種情境','若下季資料中心營收繼續成長且毛利率持平，新增營收能維持獲利的論點較有支持。若應收帳款增速高於營收且營運現金流轉弱，先核對現金回收與客戶集中度。'],
  en:['What would change the view','Continued Data Center growth and a stable gross margin would support the case that additional sales sustain profitability. Receivables growing faster than sales alongside weaker operating cash flow would warrant a closer look at collections and customer concentration.'],
  ja:['見方が変わる条件','データセンターの増収が続き、売上総利益率が維持されれば、増収と収益性の両立を裏付ける。売上債権の伸びが増収率を上回り、営業キャッシュフローが悪化する場合は、回収状況と顧客集中を確認する。'],
  ko:['판단을 바꿀 조건','데이터센터 매출 증가가 이어지고 매출총이익률이 유지되면 외형 확대와 수익성의 양립을 뒷받침한다. 매출채권 증가율이 매출 증가율을 웃돌고 영업현금흐름도 약해지면 대금 회수와 고객 집중도를 확인한다.'],
  es:['Qué cambiaría la lectura','El crecimiento sostenido del segmento con margen bruto estable respaldaría que las nuevas ventas mantienen la rentabilidad. Si las cuentas por cobrar crecen más que las ventas y disminuye el flujo operativo, conviene examinar los cobros y la concentración de clientes.'],
 },
 'samsung-device-solutions-q3-2026':{
  'zh-hant':['獲利對照','同一事業群的營業利益由 89.2 兆韓元增至 106.5 兆韓元，以公告值計算，營業利益率約由 70.0% 升至 72.4%。若下季營收繼續成長但利潤率回落，先查價格與產品組合。'],
  en:['Profit comparison','Divisional operating profit rose from KRW 89.2 trillion to KRW 106.5 trillion. Using the disclosed figures, the operating margin went from about 70.0% to 72.4%. If sales keep growing but margin retreats, check pricing and the product mix first.'],
  ja:['利益率の比較','同部門の営業利益は89.2兆ウォンから106.5兆ウォンに増え、公表値から求めた営業利益率は約70.0%から72.4%に上昇した。増収が続いて利益率が低下する場合は、価格と製品構成を先に確認する。'],
  ko:['이익 대조','같은 부문 영업이익은 89.2조 원에서 106.5조 원으로 늘었다. 공시액으로 구한 영업이익률은 약 70.0%에서 72.4%로 올랐다. 매출 증가에도 이익률이 떨어지면 가격과 제품 구성부터 확인한다.'],
  es:['Contraste con el beneficio','El beneficio operativo de la división pasó de 89,2 a 106,5 billones de wones. Con las cifras publicadas, el margen operativo subió del 70,0% al 72,4%. Si las ventas siguen creciendo con un margen menor, conviene revisar primero los precios y la mezcla de productos.'],
 },
 'xbi-ibb-biotech-expense-ratios':{
  'zh-hant':['比較的下一步','若在意單一公司曝險，先比對兩檔的最大單一權重和前十大集中度。交易成本也可能超過費用率差，可按同日買賣價差和預計持有期間一併估算。'],
  en:['Next comparison','If issuer exposure matters, compare the largest position and top-ten concentration first. Trading costs may exceed the fee difference, so compare same-day spreads over the intended holding period.'],
  ja:['次に比べる項目','特定企業への集中が重要なら、最大銘柄と上位10銘柄の比率を先に比べる。売買費用が経費率の差を上回る場合もあるため、同日のスプレッドと保有予定期間で比較する。'],
  ko:['다음 비교 항목','특정 기업 집중이 중요하면 최대 종목과 상위 10개 종목의 비중부터 비교한다. 거래 비용이 총경비율의 차이보다 클 수 있으므로 같은 날의 호가 차이와 예상 보유 기간을 함께 살핀다.'],
  es:['Siguiente comparación','Si importa la exposición a un emisor, conviene comparar primero la mayor posición y el peso de las diez mayores. Los costes de negociación pueden superar la diferencia de comisiones. Comparar los diferenciales del mismo día según el plazo de tenencia.'],
 },
 'tether-reserve-coverage-september-2026':{
  'zh-hant':['差額能說明什麼','用原始數字計算，該報告時點的資產比負債高約 4.3%。若贖回快速增加，仍須檢查有多少資產能在所需時限內按當時市價變現。'],
  en:['Interpreting the buffer','Using the unrounded values, assets exceeded liabilities by about 4.3% at the reporting date. If redemptions accelerate, investigate how much of the asset balance can be realized at prevailing prices within the required time.'],
  ja:['余剰幅の見方','丸め前の金額では、報告時点の資産は負債を約4.3%上回った。償還が急増する場合は、必要な期間内にその時点の市場価格で換金できる資産額を確認する。'],
  ko:['초과분을 보는 방법','반올림 전 금액으로 보면 보고 시점 자산은 부채보다 약 4.3% 많았다. 상환이 급증하면 필요한 시간 내 당시 시장가격으로 현금화할 수 있는 자산이 얼마나 되는지 확인한다.'],
  es:['Interpretar el excedente','Con los valores sin redondear, los activos superaban los pasivos en aproximadamente un 4,3% en la fecha de corte. Si aumentan los reembolsos, conviene comprobar qué parte de los activos podría liquidarse a los precios vigentes dentro del plazo necesario.'],
 },
};

export function reviewDecemberPilot(report) {
 const review = reviewedPilots[report.id];
 if (!review) return report;
 const translations = Object.fromEntries(Object.entries(report.translations).map(([locale,copy])=>{
  const [title,body] = review[locale];
  return [locale,{...copy,sections:[...copy.sections,{title,body}]}];
 }));
 return {...report,status:'published',publishedOn:releaseDay,translations};
}
