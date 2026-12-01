'use client';

import {useEffect, useId, useMemo, useRef, useState} from 'react';
import type {PointerEvent} from 'react';
import './portfolio-price-chart.css';

const periods = {'1M': 1, '3M': 3, '6M': 6, '1Y': 12} as const;
const averageWindows = [20, 50, 200] as const;
type Period = keyof typeof periods;
type AverageWindow = typeof averageWindows[number];
type PriceBar = {date: string; close: number; open?: number; high?: number; low?: number; volume?: number};
type Reference = {date: string; close: number};
type Trade = {date: string; side: 'buy' | 'sell'; price: number; quantity: number};
type ChartResponse = {
 bars: PriceBar[];
 references: Reference[];
 trades: Trade[];
 currency: 'USD' | 'TWD';
 through: string;
 from?: string;
 sessions?: string[];
 source?: string;
 priceBasis?: 'as-traded' | 'unadjusted' | 'split-adjusted' | 'reference';
};
type ChartPoint = {
 date: string;
 bar?: PriceBar;
 reference?: Reference;
 trades: Trade[];
 averages: Partial<Record<AverageWindow, number>>;
};
type Candle = PriceBar & {open: number; high: number; low: number};

const averageColors = {20: '#925500', 50: '#7546a2', 200: '#576778'} as const;
const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
const dayMs = 86_400_000;
const dateOnly = (millis: number) => new Date(millis).toISOString().slice(0, 10);
const validDate = (value: unknown): value is string => {
 if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
 const millis = Date.parse(value);
 return Number.isFinite(millis) && dateOnly(millis) === value;
};
function monthsEarlier(day: string, months: number) {
 const end = new Date(day);
 const firstOfTarget = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - months, 1));
 const endOfTarget = new Date(Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0));
 firstOfTarget.setUTCDate(Math.min(end.getUTCDate(), endOfTarget.getUTCDate()));
 return dateOnly(firstOfTarget.getTime());
}

function chartPoints(data: ChartResponse, from: string, through: string) {
 const inWindow = (date: string) => validDate(date) && date >= from && date <= through;
 const bars = new Map((data.bars ?? []).filter(bar => inWindow(bar.date) && positive(bar.close)).map(bar => [bar.date, bar]));
 const references = new Map((data.references ?? []).filter(ref => inWindow(ref.date) && positive(ref.close)).map(ref => [ref.date, ref]));
 const trades = new Map<string, Trade[]>();
 for (const trade of data.trades ?? []) {
  if (!inWindow(trade.date) || !positive(trade.price) || !positive(trade.quantity) || !['buy', 'sell'].includes(trade.side)) continue;
  const fills = trades.get(trade.date) ?? [];
  fills.push(trade);
  trades.set(trade.date, fills);
 }

 const tradingDays = new Set((data.sessions ?? []).filter(inWindow));
 if (!tradingDays.size) {
  // A missing weekday conservatively interrupts the trend and any rolling average.
  for (let day = Date.parse(from); day <= Date.parse(through); day += dayMs) {
   const weekday = new Date(day).getUTCDay();
   if (weekday !== 0 && weekday !== 6) tradingDays.add(dateOnly(day));
  }
 }
 for (const date of bars.keys()) tradingDays.add(date);

 const dates = [...new Set([...tradingDays, ...references.keys(), ...trades.keys()])].sort();
 const closes: number[] = [];
 return dates.map(date => {
  const bar = bars.get(date);
  const averages: ChartPoint['averages'] = {};
  if (bar) {
   closes.push(bar.close);
   if (closes.length > 200) closes.shift();
   for (const window of averageWindows) {
    if (closes.length >= window) averages[window] = closes.slice(-window).reduce((sum, close) => sum + close, 0) / window;
   }
  } else if (tradingDays.has(date)) {
   closes.length = 0;
  }
  return {date, bar, reference: references.get(date), trades: trades.get(date) ?? [], averages};
 });
}

function realCandle(bar?: PriceBar): bar is Candle {
 return !!bar && positive(bar.open) && positive(bar.high) && positive(bar.low)
  && bar.high >= Math.max(bar.open, bar.close) && bar.low <= Math.min(bar.open, bar.close);
}

export function PortfolioPriceChart({symbol, market = 'US', locale, through}: {symbol: string; market?: string; locale: string; through?: string}) {
 const t = (en: string, zh: string) => locale === 'zh-hant' ? zh : en;
 const [period, setPeriod] = useState<Period>('1M');
 const [mode, setMode] = useState<'line' | 'candles'>('line');
 const [average, setAverage] = useState<AverageWindow | null>(null);
 const [selectedDate, setSelectedDate] = useState('');
 const [attempt, retry] = useState(0);
 const [result, setResult] = useState<{query: string; data?: ChartResponse} | null>(null);
 const id = useId();
 const viewport = useRef<HTMLDivElement>(null);
 const [width, setWidth] = useState(560);
 const query = new URLSearchParams({symbol, market, period, ...(through ? {through} : {})}).toString();

 useEffect(() => {
  const abort = new AbortController();
  fetch('/api/portfolio-journal?' + query, {cache: 'no-store', signal: abort.signal})
   .then(async response => {
    if (!response.ok) throw Error();
    const data: ChartResponse = await response.json();
    if (!data || !validDate(data.through) || !Array.isArray(data.bars) || !Array.isArray(data.references) || !Array.isArray(data.trades)) throw Error();
    if (!abort.signal.aborted) setResult({query, data});
   })
   .catch(() => { if (!abort.signal.aborted) setResult({query}); });
  return () => abort.abort();
 }, [query, attempt]);

 const current = result?.query === query ? result : null;
 const data = current?.data;
 const end = data && (validDate(through) && through < data.through ? through : data.through);
 const periodStart = end && monthsEarlier(end, periods[period]);
 const from = data && end && periodStart && (validDate(data.from) && data.from <= end && data.from >= periodStart ? data.from : periodStart);
 const points = useMemo(() => data && from && end ? chartPoints(data, from, end) : [], [data, from, end]);
 const dataIndices = points.map((point, index) => point.bar || point.reference || point.trades.length ? index : -1).filter(index => index >= 0);
 const hasPlot = !!dataIndices.length;
 useEffect(() => {
  const target = viewport.current;
  if (!hasPlot || !target) return;
  const resize = () => setWidth(Math.max(220, Math.floor(target.clientWidth)));
  resize();
  if (typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(resize);
  observer.observe(target);
  return () => observer.disconnect();
 }, [hasPlot]);

 const periodsLabel = {'1M': t('1M', '1 月'), '3M': t('3M', '3 月'), '6M': t('6M', '6 月'), '1Y': t('1Y', '1 年')};
 const closeLabel = t('Daily close', '日收盤');
 const currency = data?.currency === 'TWD' || market === 'TW' ? 'TWD' : 'USD';
 const number = new Intl.NumberFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-US', {maximumFractionDigits: 4});
 const money = (amount: number) => currency + ' ' + number.format(amount);
 const candles = points.filter(point => realCandle(point.bar)).length;
 const barPoints = points.filter(point => point.bar);
 const bars = barPoints.length;
 const firstBar = barPoints[0]?.bar;
 const lastBar = barPoints.at(-1)?.bar;
 const observedChange = bars > 1 && firstBar && lastBar ? lastBar.close / firstBar.close - 1 : null;
 const references = points.filter(point => point.reference).length;
 const showCandles = mode === 'candles' && candles > 0;
 const shareCount = points.reduce((count, point) => count + point.trades.length, 0);
 const plotExecutionPrices = data?.priceBasis === 'as-traded' || data?.priceBasis === 'unadjusted';
 const hasVolume = points.some(point => typeof point.bar?.volume === 'number' && Number.isFinite(point.bar.volume) && point.bar.volume >= 0);
 const availableAverages = averageWindows.filter(window => points.some(point => point.averages[window] !== undefined));
 const activeAverage = average && availableAverages.includes(average) ? average : null;
 const selectedIndex = points.findIndex(point => point.date === selectedDate && (point.bar || point.reference || point.trades.length));
 const active = selectedIndex < 0 ? dataIndices.at(-1) : selectedIndex;
 const point = active === undefined ? undefined : points[active];
 const selected = Math.max(0, dataIndices.indexOf(active ?? -1));

 const left = width < 400 ? 52 : 74;
 const right = width - 18;
 const top = 14;
 const bottom = width < 480 ? 179 : 224;
 const tradeY = bottom + 12;
 const labelY = (shareCount && !plotExecutionPrices ? tradeY : bottom) + 22;
 const volumeTop = labelY + 13;
 const height = hasVolume ? volumeTop + 40 : labelY + 8;
 const chartWidth = Math.max(1, right - left);
 const x = (index: number) => left + (index + 0.5) / Math.max(1, points.length) * chartWidth;
 const candleWidth = Math.max(1, Math.min(12, chartWidth / Math.max(1, points.length) * 0.62));

 const amounts: number[] = [];
 for (const item of points) {
  if (item.bar) amounts.push(item.bar.close);
  if (showCandles && realCandle(item.bar)) amounts.push(item.bar.low, item.bar.high);
  if (item.reference) amounts.push(item.reference.close);
  if (activeAverage && item.averages[activeAverage] !== undefined) amounts.push(item.averages[activeAverage]!);
  if (plotExecutionPrices || !bars && !references) for (const trade of item.trades) amounts.push(trade.price);
 }
 const min = amounts.length ? Math.min(...amounts) : 0;
 const max = amounts.length ? Math.max(...amounts) : 1;
 const padding = (max - min) * .12 || Math.max(.01, max * .025);
 const floor = Math.max(0, min - padding);
 const ceiling = max + padding;
 const y = (price: number) => bottom - (price - floor) / (ceiling - floor) * (bottom - top);
 const ticks = Array.from({length: 5}, (_, index) => floor + (ceiling - floor) * index / 4);
 const axisNumber = new Intl.NumberFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-US', {
  notation: max >= 10000 ? 'compact' : 'standard', maximumFractionDigits: max - min < .5 ? 3 : 1
 });
 const axisIndices = points.length > 3 && width >= 480 ? [0, Math.floor(points.length / 2), points.length - 1]
  : points.length > 1 ? [0, points.length - 1] : points.length ? [0] : [];
 const volumeMax = Math.max(1, ...points.map(item => item.bar?.volume ?? 0).filter(v => Number.isFinite(v) && v >= 0));

 function linePath(value: (item: ChartPoint) => number | undefined) {
  let previous = false;
  return points.map((item, index) => {
   const price = value(item);
   if (price === undefined) { previous = false; return ''; }
   const command = previous ? 'L' : 'M';
   previous = true;
   return command + x(index).toFixed(2) + ',' + y(price).toFixed(2);
  }).join(' ');
 }
 function pick(event: PointerEvent<SVGSVGElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const position = (event.clientX - rect.left) * width / rect.width;
  const nearest = dataIndices.reduce((found, index) => Math.abs(x(index) - position) < Math.abs(x(found) - position) ? index : found, dataIndices[0]);
  if (nearest !== undefined) setSelectedDate(points[nearest].date);
 }
 const buy = t('Buy', '買進');
 const sell = t('Sell', '賣出');

 return <section className="qp-price-chart" aria-labelledby={id}>
  <header className="qp-price-chart-header">
   <h3 id={id}>{symbol} · {t('Price and trades', '股價與成交')}</h3>
   <div role="group" aria-label={t('Chart period', '圖表期間')} className="qp-price-chart-controls">
    {(Object.keys(periods) as Period[]).map(value => <button key={value} type="button" aria-pressed={period === value} onClick={() => {setSelectedDate(''); setPeriod(value);}}>{periodsLabel[value]}</button>)}
   </div>
  </header>
  {!current ? <p role="status">{t('Loading price history…', '正在讀取股價歷史…')}</p> : !data
   ? <p role="alert">{t('Price history could not be loaded.', '無法讀取股價歷史。')} <button type="button" className="text-link" onClick={() => {setResult(null); retry(attempt + 1);}}>{t('Retry','重試')}</button></p>
   : <>
    <p className="qp-price-chart-meta">{from} – {end} · {currency} · {t(`${bars} daily closes`, `日收盤 ${bars} 日`)} · {t(`${references} saved research references`, `已存研究參考價 ${references} 筆`)}</p>
    {observedChange!==null&&firstBar&&lastBar&&<p className="qp-price-chart-meta">
     {t('Change between observed closes', '已存收盤首末變動')} {new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'}).format(observedChange)}
     {' · '}{firstBar.date} – {lastBar.date}
    </p>}
    {!hasPlot ? <p className="qp-price-chart-empty">{t('No daily prices, saved research references, or recorded trades in this period.', '這段期間沒有日線行情、已存參考價或成交紀錄。')}</p> : <>
     <div className="qp-price-chart-options">
      <div role="group" aria-label={t('Chart type', '圖表類型')} className="qp-price-chart-controls">
       <button type="button" aria-pressed={!showCandles} onClick={() => setMode('line')}>{bars ? closeLabel : references ? t('References', '參考價') : t('Trades', '成交')}</button>
       <button type="button" aria-pressed={showCandles} disabled={!candles} onClick={() => setMode('candles')}>{t('Candles', 'K 線')}</button>
      </div>
      {!!availableAverages.length && <label>{t('SMA', '移動平均')} <select value={activeAverage ?? ''} onChange={event => setAverage(event.target.value ? Number(event.target.value) as AverageWindow : null)}>
       <option value="">{t('Off', '關閉')}</option>
       {availableAverages.map(window => <option key={window} value={window}>{t(`${window} sessions`, `${window} 日`)}</option>)}
      </select></label>}
     </div>
     <div className="qp-price-chart-plot" ref={viewport}>
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false" onPointerDown={pick} onPointerMove={event => {if (event.pointerType === 'mouse') pick(event);}}>
       {ticks.map(price => <g key={price}>
        <line x1={left} x2={right} y1={y(price)} y2={y(price)} className="qp-price-chart-grid" />
        <text x={left - 8} y={y(price)} dominantBaseline="middle" textAnchor="end">{axisNumber.format(price)}</text>
       </g>)}
       {active !== undefined && <line x1={x(active)} x2={x(active)} y1={top} y2={bottom} className="qp-price-chart-cursor" />}
       {!showCandles && <path d={linePath(item => item.bar?.close)} className="qp-price-chart-line" />}
       {activeAverage && <path d={linePath(item => item.averages[activeAverage])} fill="none" stroke={averageColors[activeAverage]} strokeWidth={1.7} />}
       {points.map((item, index) => {
        const at = x(index);
        const bar = item.bar;
        const isCandle = showCandles && realCandle(bar);
        const volume = bar?.volume;
        return <g key={item.date}>
         {isCandle ? <g className={bar.close >= bar.open ? 'qp-price-chart-up' : 'qp-price-chart-down'}>
          <line x1={at} x2={at} y1={y(bar.high)} y2={y(bar.low)} />
          <rect x={at - candleWidth / 2} width={candleWidth} y={y(Math.max(bar.open, bar.close))} height={Math.max(1, Math.abs(y(bar.open) - y(bar.close)))} />
         </g> : bar && <circle cx={at} cy={y(bar.close)} r={index === active || bars <= 45 || showCandles ? 2.8 : 1.05} className="qp-price-chart-close" />}
         {item.reference && <circle cx={at} cy={y(item.reference.close)} r={3.4} className="qp-price-chart-reference" />}
         {item.trades.map((trade, tradeIndex) => {
          const tradeAt = plotExecutionPrices || !bars && !references ? y(trade.price) : tradeY;
          const sign = trade.side === 'buy' ? 1 : -1;
          const marker = at + (tradeIndex - (item.trades.length - 1) / 2) * 5;
          return <path key={tradeIndex} className={trade.side === 'buy' ? 'qp-price-chart-up' : 'qp-price-chart-down'}
           d={`M${marker},${tradeAt - 5 * sign} l5,${10 * sign} h-10Z`} />;
         })}
         {typeof volume === 'number' && Number.isFinite(volume) && volume > 0 && <rect className="qp-price-chart-volume" x={at - candleWidth / 2} y={height - 5 - 29 * volume / volumeMax} width={candleWidth} height={29 * volume / volumeMax} />}
        </g>;
       })}
       {axisIndices.map((index, label) => <text key={index} x={label === 0 ? left : label === axisIndices.length - 1 ? right : x(index)}
        y={labelY} textAnchor={label === 0 ? 'start' : label === axisIndices.length - 1 ? 'end' : 'middle'}>{points[index].date}</text>)}
       {hasVolume && <text x={left - 8} y={volumeTop + 17} textAnchor="end">{t('Vol.', '成交量')}</text>}
      </svg>
     </div>
     {point && <div className="qp-price-chart-point">
      {dataIndices.length > 1 && <input type="range" min={0} max={dataIndices.length - 1} value={selected}
       aria-label={t('Inspect an available chart date', '查看有資料的日期')} aria-valuetext={point.date}
       onChange={event => setSelectedDate(points[dataIndices[Number(event.target.value)]].date)} />}
      <div className="qp-price-chart-values">
       <strong><time dateTime={point.date}>{point.date}</time></strong>
       {point.bar && <span>{closeLabel} {money(point.bar.close)}</span>}
       {showCandles && realCandle(point.bar) && <span>{t('O / H / L', '開／高／低')} {number.format(point.bar.open)} / {number.format(point.bar.high)} / {number.format(point.bar.low)}</span>}
       {point.reference && <span className="qp-price-chart-ref-value">{t('Research reference', '研究參考價')} {money(point.reference.close)}</span>}
       {activeAverage && point.averages[activeAverage] !== undefined && <span>MA{activeAverage} {money(point.averages[activeAverage]!)}</span>}
       {typeof point.bar?.volume === 'number' && Number.isFinite(point.bar.volume) && point.bar.volume >= 0 && <span>{t('Volume', '成交量')} {number.format(point.bar.volume)}</span>}
       {point.trades.map((trade, index) => <span key={index}>{trade.side === 'buy' ? '▲ ' + buy : '▼ ' + sell} {money(trade.price)} × {number.format(trade.quantity)}</span>)}
      </div>
     </div>}
    </>}
    {bars > 0 && <p className="qp-price-chart-meta">{data.source || t('Verified daily market data', '已驗證日線行情')}{data.priceBasis === 'split-adjusted' ? ' · ' + t('Split-adjusted', '拆股調整') : ''}</p>}
    {!!references && <p className="qp-price-chart-meta">{t('Hollow dots mark saved research references. Missing days stay blank.', '空心點是已存研究參考價，缺資料的日期留空。')}</p>}
    {!candles && <p className="qp-price-chart-meta">{t('Candles require verified open, high, low and close for each session.', 'K 線須有同一交易日經驗證的開、高、低、收。')}</p>}
    {!!candles && candles < bars && <p className="qp-price-chart-meta">{t('Sessions without complete OHLC appear as closing dots.', '缺少完整開高低收的交易日只顯示收盤點。')}</p>}
    {hasPlot && !shareCount && <p className="qp-price-chart-meta">{t('No recorded trades in this period.', '這段期間沒有成交紀錄。')}</p>}
    {!!shareCount && <details className="qp-price-chart-trades">
     <summary>{t(`Recorded trades (${shareCount})`, `已記錄成交（${shareCount}）`)}</summary>
     {!!(bars || references) && !plotExecutionPrices && <p className="qp-price-chart-meta">{t('Trade markers show execution dates. Fill prices are reported below.', '箭頭標示成交日期，實際成交價列在下方。')}</p>}
     <ul>{points.flatMap(item => item.trades.map((trade, index) => <li key={item.date + ':' + index}>
      <time dateTime={trade.date}>{trade.date}</time> · {trade.side === 'buy' ? '▲ ' + buy : '▼ ' + sell} · {money(trade.price)} × {number.format(trade.quantity)}
     </li>))}</ul>
    </details>}
   </>}
 </section>;
}
