const en = {
 title: 'My investment dashboard', date: 'Taipei date', shortcuts: 'Today’s shortcuts',
 pending: 'Pending reviews', reports: 'Reports available today', data: 'Data status',
 calendar: 'Official event calendar', period: 'Calendar and scenario period',
 today: 'Today', ten: 'Next 10 days', month: 'Next month',
 scope: 'Event scope', mine: 'Related events first', all: 'All calendar markets',
 US: 'United States', TW: 'Taiwan', taipei: 'Taipei time', macro: 'Macro research',
 scenario: 'Scenario assessment', holdings: 'Related holdings', watch: 'Related watchlist',
 moreHoldings: n => `Show ${n} more related holdings`, moreWatch: n => `Show ${n} more related watchlist listings`,
 fewerHoldings: 'Show fewer related holdings', fewerWatch: 'Show fewer related watchlist listings',
 fewer: 'Show fewer', comparison: 'Matched by listing market or known ETF exposure.',
};

const dictionaries = {
 en,
 'zh-hant': {
  title: '我的投資總覽', date: '台北日期', shortcuts: '今日捷徑',
  pending: '待複核', reports: '今日可讀報告', data: '資料狀態',
  calendar: '官方事件日曆', period: '日曆與情境期間',
  today: '今天', ten: '未來 10 天', month: '未來 1 個月',
  scope: '事件範圍', mine: '優先顯示相關事件', all: '日曆的所有市場',
  US: '美國', TW: '台灣', taipei: '台北時間', macro: '總經研究',
  scenario: '情境研判', holdings: '相關持倉', watch: '相關觀察',
  moreHoldings: n => `查看其餘 ${n} 檔相關持倉`, moreWatch: n => `查看其餘 ${n} 檔相關觀察`,
  fewerHoldings: '收合相關持倉', fewerWatch: '收合相關觀察',
  fewer: '收合', comparison: '依上市市場或已知 ETF 曝險比對。',
 },
 ja: {
  title: '投資ダッシュボード', date: '台北の日付', shortcuts: '今日のショートカット',
  pending: '未確認の保有銘柄', reports: '本日閲覧できるレポート', data: 'データの状況',
  calendar: '公式イベントカレンダー', period: 'カレンダーとシナリオの期間',
  today: '今日', ten: '今後10日間', month: '今後1か月',
  scope: 'イベントの範囲', mine: '関連イベントを優先', all: 'カレンダーの全市場',
  US: '米国', TW: '台湾', taipei: '台北時間', macro: 'マクロ経済調査',
  scenario: 'シナリオ分析', holdings: '関連する保有銘柄', watch: '関連する監視銘柄',
  moreHoldings: n => `関連する保有銘柄をあと${n}件表示`, moreWatch: n => `関連する監視銘柄をあと${n}件表示`,
  fewerHoldings: '関連する保有銘柄を折りたたむ', fewerWatch: '関連する監視銘柄を折りたたむ',
  fewer: '折りたたむ', comparison: '上場市場または既知のETFエクスポージャーに基づいて照合しています。',
 },
 ko: {
  title: '내 투자 대시보드', date: '타이베이 날짜', shortcuts: '오늘의 바로가기',
  pending: '검토 대기 종목', reports: '오늘 읽을 수 있는 보고서', data: '데이터 상태',
  calendar: '공식 일정', period: '일정 및 시나리오 기간',
  today: '오늘', ten: '향후 10일', month: '향후 1개월',
  scope: '일정 범위', mine: '관련 일정 우선', all: '일정의 모든 시장',
  US: '미국', TW: '대만', taipei: '타이베이 시간', macro: '거시경제 리서치',
  scenario: '시나리오 분석', holdings: '관련 보유 종목', watch: '관련 관심 종목',
  moreHoldings: n => `관련 보유 종목 ${n}개 더 보기`, moreWatch: n => `관련 관심 종목 ${n}개 더 보기`,
  fewerHoldings: '관련 보유 종목 접기', fewerWatch: '관련 관심 종목 접기',
  fewer: '접기', comparison: '상장 시장 또는 확인된 ETF 익스포저를 기준으로 연결합니다.',
 },
 es: {
  title: 'Mi panel de inversiones', date: 'Fecha en Taipéi', shortcuts: 'Accesos de hoy',
  pending: 'Revisiones pendientes', reports: 'Informes disponibles hoy', data: 'Estado de los datos',
  calendar: 'Calendario de eventos oficiales', period: 'Periodo del calendario y de los escenarios',
  today: 'Hoy', ten: 'Próximos 10 días', month: 'Próximo mes',
  scope: 'Alcance del calendario', mine: 'Primero los eventos relacionados', all: 'Todos los mercados del calendario',
  US: 'Estados Unidos', TW: 'Taiwán', taipei: 'Hora de Taipéi', macro: 'Análisis macroeconómico',
  scenario: 'Análisis de escenarios', holdings: 'Posiciones relacionadas', watch: 'Activos seguidos relacionados',
  moreHoldings: n => `Mostrar ${n} posiciones relacionadas más`, moreWatch: n => `Mostrar ${n} activos seguidos relacionados más`,
  fewerHoldings: 'Mostrar menos posiciones relacionadas', fewerWatch: 'Mostrar menos activos seguidos relacionados',
  fewer: 'Mostrar menos', comparison: 'Coincidencia por mercado de cotización o exposición conocida del ETF.',
 },
};

export function memberDashboardCopy(locale) {
 return Object.hasOwn(dictionaries,locale)?dictionaries[locale]:en;
}
