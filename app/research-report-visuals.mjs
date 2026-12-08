const flashVisuals = {
 'aws-bedrock-gateway-preview-december-2026': {
  en:['Bedrock Gateway preview',['Controls','Model access and spending by caller'],['Routing','Model selection by task'],['Availability','Limited preview']],
  'zh-hant':['Bedrock Gateway 預覽',['控管','依呼叫者控管模型存取與支出'],['路由','依工作需求選擇模型'],['開放範圍','限量預覽']],
  ja:['Bedrock Gatewayのプレビュー',['管理','呼び出し元ごとにモデル利用と支出を管理'],['ルーティング','処理内容に応じてモデルを選択'],['提供範囲','限定プレビュー']],
  ko:['Bedrock Gateway 프리뷰',['제어','호출자별 모델 접근과 지출 관리'],['라우팅','작업에 맞는 모델 선택'],['이용 범위','제한 프리뷰']],
  es:['Vista previa de Bedrock Gateway',['Controles','Acceso a modelos y gasto por solicitante'],['Enrutamiento','Selección de modelo según la tarea'],['Disponibilidad','Vista previa limitada']],
 },
 'tsmc-arizona-fifth-fab-december-2026': {
  en:['TSMC’s fifth Arizona fab',['Construction','Groundbreaking in Phoenix'],['Campus','Expanded South Campus opened'],['Production','Volume production timing to confirm']],
  'zh-hant':['台積電亞利桑那第五座晶圓廠',['施工','第五座廠於鳳凰城動工'],['園區','擴建後的南園區啟用'],['投產','量產時程待確認']],
  ja:['TSMCのアリゾナ第5工場',['建設','フェニックスで起工式'],['拠点','拡張したサウスキャンパスが開所'],['生産','量産開始時期は今後確認']],
  ko:['TSMC 애리조나 다섯 번째 팹',['건설','피닉스에서 착공식'],['부지','확장한 사우스 캠퍼스 개소'],['생산','양산 시기는 추가 확인']],
  es:['La quinta fábrica de TSMC en Arizona',['Construcción','Inicio de las obras en Phoenix'],['Recinto','Apertura del campus sur ampliado'],['Producción','Calendario de producción en volumen por confirmar']],
 },
 'fda-velexbru-regulatory-decision-december-2026': {
  en:['Velexbru regulatory decision',['Decision','Accelerated FDA approval'],['Scope','Adults with primary CNS lymphoma meeting prior-treatment criteria'],['Follow-up','Confirmatory trial underway']],
  'zh-hant':['Velexbru 法規決定',['決定','美國 FDA 加速核准'],['適用範圍','符合先前治療條件的成人原發性中樞神經系統淋巴瘤'],['後續','確認性試驗進行中']],
  ja:['Velexbruの承認判断',['判断','米FDAが迅速承認'],['対象','所定の前治療歴がある成人の原発性中枢神経系リンパ腫'],['今後','検証試験が進行中']],
  ko:['Velexbru 승인 결정',['결정','미 FDA 가속 승인'],['대상','치료 이력 기준을 충족한 성인 원발성 중추신경계 림프종'],['후속 절차','확인 시험 진행 중']],
  es:['Decisión regulatoria sobre Velexbru',['Decisión','Aprobación acelerada de la FDA'],['Alcance','Adultos con linfoma primario del SNC que cumplan los criterios de tratamiento previo'],['Seguimiento','Ensayo confirmatorio en curso']],
 },
 'circle-nairobi-market-mou-december-2026': {
  en:['Circle and Nairobi Securities Exchange',['Stage','Exploratory memorandum'],['Infrastructure','USDC and Arc under study'],['Potential uses','Funding, settlement and distributions']],
  'zh-hant':['Circle 與奈洛比證券交易所',['階段','探索性合作備忘錄'],['基礎設施','研究 USDC 與 Arc'],['可能用途','入金、結算與款項發放']],
  ja:['Circleとナイロビ証券取引所',['段階','実現可能性を検討する覚書'],['基盤','USDCとArcの活用を検討'],['想定用途','入金、決済、配当などの支払い']],
  ko:['서클과 나이로비증권거래소',['단계','활용 가능성을 검토하는 양해각서'],['인프라','USDC와 Arc 활용 검토'],['검토 용도','자금 납입, 결제, 배당금 등 지급']],
  es:['Circle y la Bolsa de Nairobi',['Etapa','Memorando de exploración'],['Infraestructura','USDC y Arc en estudio'],['Posibles usos','Financiación, liquidación y distribución de pagos']],
 },
};

export function reportAnnouncementVisual(report, locale) {
 const copy = flashVisuals[report.id]?.[locale];
 if (!copy) return null;
 const [title,...items] = copy;
 return {title,items,source:report.sources[0]};
}

export function researchReportShare(report, locale) {
 const copy = report.translations[locale];
 if (report.status !== 'published' || !copy) return null;
 const announcement = reportAnnouncementVisual(report,locale);
 const chart = report.chart;
 if (!announcement && !chart?.points.length) return null;
 const format = new Intl.NumberFormat(locale,{maximumFractionDigits:12});
 const alt = announcement
  ? `${announcement.title}. ${announcement.items.map(([label,value])=>`${label} — ${value}`).join('. ')}.`
  : `${copy.chartTitle}. ${copy.unitLabel || chart.unit}. ${chart.points.map((point,index)=>
   `${copy.pointLabels?.[index] || point.label} ${format.format(point.value)}${chart.unit==='%'?'%':''}`).join('. ')}.`;
 return {src:`/images/reports/reference/${report.id}-share.webp`,alt,width:1200,height:630};
}
