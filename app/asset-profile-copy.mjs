import {additionalPublicLanguages} from './public-locales.mjs';

const profiles = {
 AMD: [
  ['アドバンスト・マイクロ・デバイセズ','AMD｜データセンター、EPYC、Instinctの調べ方','AMDの公式発表と決算資料から、サーバー向けCPUのEPYC、アクセラレーターのInstinct、データセンター部門の業績を確認できます。'],
  ['어드밴스드 마이크로 디바이시스','AMD | 데이터센터, EPYC 및 Instinct 리서치','AMD 공식 발표와 실적 자료에서 서버 CPU인 EPYC, 가속기인 Instinct, 데이터센터 부문 실적을 확인하세요.'],
  ['Advanced Micro Devices','AMD | Centros de datos, EPYC e Instinct','Consulta los comunicados y resultados de AMD sobre los procesadores EPYC para servidores, los aceleradores Instinct y el desempeño del segmento de centros de datos.'],
 ],
 ASML: [
  ['ASMLホールディング','ASML｜露光装置の出荷と既設装置のサービス','米国上場のASMLについて、会社資料からEUV・DUV露光装置の新規出荷、既設装置のサービスとアップグレード、業績見通しを確認できます。'],
  ['ASML 홀딩','ASML | 노광 장비 출하와 설치 장비 서비스','미국 상장 ASML의 공시를 통해 EUV·DUV 노광 장비의 신규 출하, 설치 장비의 서비스와 업그레이드, 실적 전망을 확인하세요.'],
  ['ASML Holding','ASML | Entregas de equipos litográficos y servicios para la base instalada','Consulta las publicaciones de ASML, que cotiza en Estados Unidos, sobre entregas de equipos de litografía EUV y DUV, servicios y mejoras de equipos instalados y previsiones de resultados.'],
 ],
 VTI: [
  ['Vanguard 米国株式市場ETF','VTI｜米国株式市場全体・経費・IVVとの比較','米国株式市場に幅広く投資するETFです。Vanguardの開示資料で追跡指数と経費率を確認し、米国大型株中心のIVVと比較できます。'],
  ['Vanguard 미국 전체시장 ETF','VTI | 미국 전체 주식시장·비용 및 IVV 비교','미국 주식시장에 폭넓게 투자하는 ETF입니다. Vanguard 공시에서 추종 지수와 비용률을 확인하고 미국 대형주 위주의 IVV와 비교하세요.'],
  ['Vanguard ETF del mercado estadounidense total','VTI | Mercado estadounidense total, gastos y comparación con IVV','ETF con exposición amplia a las acciones de EE. UU. Consulta su índice y gastos en los documentos de Vanguard y compáralo con IVV, centrado en grandes empresas.'],
 ],
 '7203': [
  ['トヨタ自動車','トヨタ自動車（7203）｜公式発表・配当・日程','東京証券取引所に上場し、日本円で取引されるトヨタ自動車の普通株です。公式発表、決算日程、確認済みの配当情報を掲載しています。'],
  ['토요타자동차','토요타자동차(7203) | 공식 발표·배당·일정','도쿄증권거래소에 상장되어 일본 엔으로 거래되는 토요타자동차 보통주입니다. 공식 발표, 실적 일정 및 확인된 배당 정보를 확인하세요.'],
  ['Toyota Motor','Toyota Motor (7203) | Comunicados, dividendos y calendario','Acciones ordinarias de Toyota Motor cotizadas en la Bolsa de Tokio en yenes japoneses. Consulta sus comunicados, fechas de resultados y datos de dividendos verificados.'],
 ],
 '005930': [
  ['サムスン電子','サムスン電子（005930）｜公式発表・配当・日程','韓国取引所に上場し、韓国ウォンで取引されるサムスン電子の普通株です。公式発表、決算日程、確認済みの配当情報を掲載しています。'],
  ['삼성전자','삼성전자(005930) | 공식 공시·배당·일정','한국거래소에 상장되어 원화로 거래되는 삼성전자 보통주입니다. 공식 공시, 실적 일정 및 확인된 배당 정보를 확인하세요.'],
  ['Samsung Electronics','Samsung Electronics (005930) | Comunicados, dividendos y calendario','Acciones ordinarias de Samsung Electronics cotizadas en la Bolsa de Corea en wones surcoreanos. Consulta sus comunicados, fechas de resultados y datos de dividendos verificados.'],
 ],
 '000660': [
  ['SKハイニックス','SKハイニックス（000660）｜公式発表・配当・日程','韓国取引所に上場し、韓国ウォンで取引されるSKハイニックスの普通株です。公式発表、決算日程、確認済みの配当情報を掲載しています。'],
  ['SK하이닉스','SK하이닉스(000660) | 공식 공시·배당·일정','한국거래소에 상장되어 원화로 거래되는 SK하이닉스 보통주입니다. 공식 공시, 실적 일정 및 확인된 배당 정보를 확인하세요.'],
  ['SK hynix','SK hynix (000660) | Comunicados, dividendos y calendario','Acciones ordinarias de SK hynix cotizadas en la Bolsa de Corea en wones surcoreanos. Consulta sus comunicados, fechas de resultados y datos de dividendos verificados.'],
 ],
 QQQM: [
  ['インベスコ Nasdaq-100 ETF','QQQM｜Nasdaq-100 ETFの経費とQQQとの比較','QQQMとQQQはともにNasdaq-100指数への連動を目指します。インベスコの開示資料をもとに、経費率、取引コスト、投資対象の重複を確認できます。'],
  ['인베스코 나스닥 100 ETF','QQQM | 나스닥 100 ETF 비용 및 QQQ 비교','QQQM과 QQQ는 모두 나스닥 100 지수를 추종합니다. 인베스코 공시를 바탕으로 총비용률, 거래 비용 및 투자 종목의 중복을 확인하세요.'],
  ['Invesco Nasdaq-100 ETF','QQQM | Costes del ETF Nasdaq-100 y comparación con QQQ','QQQM y QQQ siguen el índice Nasdaq-100. Consulta los documentos de Invesco para comparar los gastos del fondo, los costes de negociación y la exposición compartida.'],
 ],
 QQQ: [
  ['インベスコQQQ','QQQ｜Nasdaq-100 ETFの経費とQQQMとの比較','米国上場のインベスコQQQはNasdaq-100指数に連動します。発行体資料で経費を確認し、同じ指数に連動するQQQMと比較できます。'],
  ['인베스코 QQQ','QQQ | 나스닥 100 ETF 비용 및 QQQM 비교','미국에 상장된 인베스코 QQQ는 나스닥 100 지수를 추종합니다. 운용사 자료에서 비용을 확인하고 같은 지수를 추종하는 QQQM과 비교하세요.'],
  ['Invesco QQQ','QQQ | Costes del ETF Nasdaq-100 y comparación con QQQM','Invesco QQQ cotiza en Estados Unidos y sigue el Nasdaq-100. Revisa sus gastos en los documentos del emisor y compáralos con los de QQQM, que sigue el mismo índice.'],
 ],
 SMH: [
  ['ヴァンエック半導体ETF','SMH 半導体ETF｜指数・経費率・リスク','米国に上場する半導体・製造装置企業への投資を目的とするETFです。対象指数、経費率、銘柄集中リスクを発行体資料とともに確認できます。'],
  ['반에크 반도체 ETF','SMH 반도체 ETF | 지수·총비용률·위험','미국에 상장된 반도체 및 제조 장비 기업에 투자하는 ETF입니다. 추종 지수, 총비용률 및 종목 집중 위험을 운용사 자료와 함께 확인하세요.'],
  ['VanEck Semiconductor ETF','SMH, ETF de semiconductores | Índice, gastos y riesgos','ETF con exposición a empresas de semiconductores y equipos cotizadas en EE. UU. Consulta su índice, ratio de gastos y riesgo de concentración junto con los documentos del emisor.'],
 ],
 MSFT: [
  ['マイクロソフト','マイクロソフト（MSFT）｜決算・配当・公式発表','マイクロソフトの公式発表、決算日程と確認済みの配当情報を掲載しています。年度別財務表とグラフは有効なResearchまたはProプランで閲覧できます。'],
  ['마이크로소프트','마이크로소프트(MSFT) | 실적·배당·공시','마이크로소프트의 공식 공시, 실적 일정 및 확인된 배당 정보를 확인하세요. 연간 재무표와 차트는 유효한 Research 또는 Pro 권한으로 이용할 수 있습니다.'],
  ['Microsoft','Microsoft (MSFT) | Resultados, dividendos y comunicados','Consulta los comunicados de Microsoft, sus fechas de resultados y los datos de dividendos verificados. Las tablas y gráficos financieros anuales requieren acceso activo a Research o Pro.'],
 ],
 IAU: [
  ['iShares ゴールド・トラスト','IAU iShares ゴールド・トラスト｜金現物、費用、為替リスク','米ドルで取引される上場信託を通じて金現物に投資します。発行体資料で信託の仕組み、費用、金価格と為替のリスクを確認できます。'],
  ['iShares 골드 트러스트','IAU iShares 골드 트러스트 | 실물 금, 비용 및 환율 위험','미국 달러로 거래되는 상장 신탁을 통해 실물 금에 투자합니다. 발행사 자료에서 신탁 구조, 비용, 금 가격과 환율 위험을 확인하세요.'],
  ['iShares Gold Trust','IAU iShares Gold Trust | Oro físico, gastos y riesgo cambiario','Exposición al oro físico mediante un fideicomiso cotizado en dólares estadounidenses. Consulta los documentos del emisor para revisar su estructura, sus gastos y los riesgos del oro y del cambio de divisa.'],
 ],
};

const traditionalChineseProfiles = {
 AMD:['超微','AMD 超微｜資料中心、EPYC 與 Instinct','查閱 AMD 官方公告與財報，了解伺服器 CPU EPYC、加速器 Instinct 與資料中心部門的營運表現。'],
 ASML:['艾司摩爾','ASML 艾司摩爾｜微影設備出貨與已裝機服務','從 ASML 官方資料查閱美國上市標的，追蹤 EUV／DUV 設備出貨、既有設備的服務及升級，以及財務展望。'],
 VTI:['Vanguard 全美股市 ETF','VTI 全美股市 ETF｜追蹤指數、費用與 IVV 比較','查閱 Vanguard 全美股市 ETF 的追蹤指數與費用率，並和以美國大型股為主的 IVV 比較。'],
 SMH:['VanEck 半導體 ETF','SMH 半導體 ETF｜追蹤指數、費用與風險','SMH 投資在美國上市的半導體及設備公司。透過發行機構資料核對追蹤指數、費用率與持股集中風險。'],
 MSFT:['微軟','MSFT 微軟｜財報、股息與官方公告','查閱微軟的官方公告、財報日程與已核對的股息。年度財務表與圖表需有效的 Research 或 Pro 會員資格。'],
 IAU:['iShares 黃金信託','IAU iShares 黃金信託｜實體黃金、費用與匯率風險','透過以美元交易的上市信託取得實體黃金曝險。從發行機構資料查閱信託結構、費用、金價及匯率風險。'],
};

export function localizedInstrumentProfile(locale, symbol) {
 const row = locale==='zh-hant'
  ? Object.hasOwn(traditionalChineseProfiles,symbol)&&traditionalChineseProfiles[symbol]
  : Object.hasOwn(profiles,symbol)&&profiles[symbol][additionalPublicLanguages.indexOf(locale)];
 return row ? {name:row[0],title:row[1],description:row[2]} : undefined;
}
