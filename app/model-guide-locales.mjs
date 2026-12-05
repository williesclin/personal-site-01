export const modelGuideLocales = {
 ja:{
  title:'同じ条件でモデルを比較する',
  summary:'独立した再現に必要な条件を確認し、レポート審査と実験の再実行を区別します。',
  sections:[
   ['比較条件を事前に固定する','候補モデルを比較する前に、課題、データセットの版、分割日、比較基準、評価規則、予算、試行回数を記録します。モデルの選択に使わない評価用データを確保します。'],
   ['結果を再現できるようにする','コードとモデルの版、乱数シード、入力、評価設定と結果を保存し、指標の定義と不確実性を報告します。良好なバックテストは、偶然、データ漏洩、繰り返しのモデル選択でも生じ得ます。'],
   ['ワークスペースで確認できること','JSONレポートを取り込み、比較できます。検証操作は管理者の審査を記録します。モデルの再実行は別途行います。公開操作は参照する版を切り替えます。実運用の推論サービスの配備は別の作業です。デモの結果は合成データで作成しています。'],
  ],
 },
 ko:{
  title:'같은 조건에서 모델을 비교하는 방법',
  summary:'보고서 승인과 독립적인 실험 재현을 구분하고 결과를 다시 확인하는 데 필요한 항목을 살펴봅니다.',
  sections:[
   ['비교 조건을 미리 고정한다','후보 모델을 비교하기 전에 과제, 데이터 버전, 분할 날짜, 기준 모델, 평가 규칙, 예산과 시도 횟수를 기록합니다. 모델 선택에 사용하지 않는 검증용 데이터를 따로 둡니다.'],
   ['결과를 재현할 수 있도록 기록한다','코드와 모델 버전, 난수 시드, 입력, 평가 설정 및 결과를 보관하고 지표의 정의와 불확실성을 보고합니다. 좋은 백테스트는 우연, 데이터 누출 또는 반복된 모델 선택에서 나올 수도 있습니다.'],
   ['작업 공간의 기능을 확인한다','JSON 보고서를 불러와 비교할 수 있습니다. 검증 동작은 관리자의 검토를 기록합니다. 모델 재실행은 별도로 진행합니다. 게시 동작은 참조하는 버전을 바꿉니다. 운영 추론 서비스 배포와는 별개입니다. 시연 결과는 합성 데이터로 만든 것입니다.'],
  ],
 },
 es:{
  title:'Cómo comparar modelos en las mismas condiciones',
  summary:'Distingue la aprobación de un informe de la reproducción independiente del experimento y comprueba qué datos necesitas para repetirlo.',
  sections:[
   ['Fija las condiciones antes de comparar','Registra la tarea, la versión de los datos, las fechas de partición, la referencia, las reglas de evaluación, el presupuesto y el número de pruebas antes de comparar modelos. Reserva un conjunto de evaluación independiente de la selección.'],
   ['Conserva lo necesario para reproducir el resultado','Guarda las versiones del código y del modelo, las semillas aleatorias, las entradas, la configuración de evaluación y los resultados. Documenta la definición de las métricas y su incertidumbre. Un buen resultado retrospectivo puede deberse al azar, a fugas de información o a una selección repetida.'],
   ['Comprueba qué operaciones ofrece el área de trabajo','El área de trabajo importa y compara informes JSON. La verificación registra la revisión de un administrador. Volver a ejecutar el modelo es una operación aparte. Publicar cambia la versión de referencia. El despliegue de un servicio de inferencia en producción es independiente. Los resultados de demostración son sintéticos.'],
  ],
 },
};
