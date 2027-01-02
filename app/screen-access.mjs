const labels={
 'zh-hant':['需有效 Research 或 Pro，暫不開放申購。免費帳號不含此工具。','先看公開研究','已有資格，登入','選股'],
 en:['An active Research or Pro plan is required. Sales are paused. Free accounts do not include this tool.','Browse public research','Already eligible? Sign in','Screener'],
 ja:['有効な Research または Pro が必要です。新規販売は停止中です。無料アカウントは対象外です。','公開レポートを見る','対象の方はログイン','銘柄選択'],
 ko:['유효한 Research 또는 Pro가 필요합니다. 신규 판매는 중단되었으며 무료 계정은 이용할 수 없습니다.','공개 보고서 보기','이용 자격이 있으면 로그인','종목 검색'],
 es:['Se requiere un plan Research o Pro activo. Las ventas están suspendidas. Las cuentas gratuitas no incluyen esta herramienta.','Ver análisis públicos','Acceder con un plan activo','Filtro de acciones']
};
export const screenAccess=locale=>labels[locale]||labels.en;
