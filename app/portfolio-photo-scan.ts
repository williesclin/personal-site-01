import {createWorker, OEM, PSM} from 'tesseract.js';
import {findPhotoColumns, photoImportRow} from './portfolio-photo.mjs';

function preparedImage(image: ImageBitmap) {
 const scale = Math.min(2, 4100 / Math.max(image.width, image.height), Math.sqrt(9_000_000 / (image.width * image.height)));
 const canvas = document.createElement('canvas');
 canvas.width = Math.max(1, Math.round(image.width * scale));
 canvas.height = Math.max(1, Math.round(image.height * scale));
 const context = canvas.getContext('2d', {willReadFrequently: true});
 if (!context) throw Error('canvas');
 context.fillStyle = '#fff';
 context.fillRect(0, 0, canvas.width, canvas.height);
 context.drawImage(image, 0, 0, canvas.width, canvas.height);
 const data = context.getImageData(0, 0, canvas.width, canvas.height);
 const gray = (i: number) => data.data[i] * .299 + data.data[i + 1] * .587 + data.data[i + 2] * .114;
 let dark = 0, samples = 0;
 for (let i = 0; i < data.data.length; i += 1604) {
  samples++;
  if (gray(i) < 115) dark++;
 }
 const invert = dark > samples / 2;
 for (let i = 0; i < data.data.length; i += 4) {
  const level = (invert ? 255 - gray(i) : gray(i)) > 135 ? 255 : 0;
  data.data[i] = data.data[i + 1] = data.data[i + 2] = level;
 }
 context.putImageData(data, 0, 0);
 return canvas;
}

export async function scanPortfolioPhoto(file: Blob, market: string, signal: AbortSignal, onProgress: (progress: number) => void) {
 const image = await createImageBitmap(file);
 let canvas;
 try { canvas = preparedImage(image); }
 finally { image.close(); }
 signal.throwIfAborted();
 const worker = await createWorker('eng', OEM.LSTM_ONLY, {
  workerPath: '/ocr/worker.min.js',
  corePath: '/ocr/tesseract-core-lstm.wasm.js',
  langPath: '/ocr',
  workerBlobURL: false,
  logger: event => { if (event.status === 'recognizing text') onProgress(Math.floor(event.progress * 85)); }
 });
 try {
  signal.throwIfAborted();
  await worker.setParameters({tessedit_pageseg_mode: PSM.SPARSE_TEXT});
  const scan = await worker.recognize(canvas, {}, {blocks: true});
  signal.throwIfAborted();
  const words = (scan.data.blocks ?? []).flatMap(block => block.paragraphs.flatMap(p => p.lines.flatMap(line => line.words)));
  const columns = findPhotoColumns(words, market);
  if (!columns) return [];
  const lowerCase = /[a-z]/;
  const needsRefinement = columns.rows.some(({ticker}) => !ticker || ticker.confidence < 83 || lowerCase.test(ticker.text));
  if (needsRefinement) await worker.setParameters({tessedit_pageseg_mode: PSM.SINGLE_LINE, tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-'});
  const result = [];
  for (const {ticker, quantity} of columns.rows) {
   signal.throwIfAborted();
   let row = photoImportRow(ticker, quantity, market);
   if (quantity && (!ticker || ticker.confidence < 83 || lowerCase.test(ticker.text))) {
    const left = Math.max(0, Math.floor(columns.tickerX - columns.height * .2));
    const top = Math.max(0, Math.floor((ticker ?? quantity).bbox.y0 - columns.height * .22));
    const width = Math.min(canvas.width - left, Math.max(Math.ceil(columns.height * 3.8), (ticker?.bbox.x1 ?? left) - left + 5));
    const height = Math.min(canvas.height - top, Math.ceil(columns.height * 1.65));
    const reread = await worker.recognize(canvas, {rectangle: {left, top, width, height}}, {blocks: true});
    const revised = photoImportRow(reread.data, quantity, market);
    if (revised.symbol && (!row.symbol || !revised.needsReview)) row = revised;
   }
   result.push(row);
  }
  return result.map(row => result.filter(other => other.symbol === row.symbol).length > 1 ? {...row, needsReview: true, include: false} : row);
 } finally {
  await worker.terminate();
 }
}
