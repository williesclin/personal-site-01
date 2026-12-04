import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname, resolve} from 'node:path';
import {findInstrument} from '../app/instrument-catalog.mjs';
import {newsArticles} from '../app/news-articles.mjs';
import {newsReferenceHeadings, newsReferenceImage} from '../app/news-reference-visuals.mjs';

// Miniflare already pins the same image encoder used by the build environment.
const require = createRequire(import.meta.url);
const wranglerRequire = createRequire(require.resolve('wrangler/package.json'));
const miniflareRequire = createRequire(wranglerRequire.resolve('miniflare'));
const sharp = miniflareRequire('sharp');

const sectorColors = {
 chips: '#236652', equipment: '#6B4825', infrastructure: '#215478', cloud: '#3B4D89',
 software: '#604875', security: '#884B47', funds: '#456333',
};
const ink = '#152A36';
const paper = '#FBFAF5';
const muted = '#4D5A64';
const border = '#C4CDC8';

const xml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[char]);
const rect = (x, y, w, h, fill, radius=0, stroke='none') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}"/>`;
const line = (x1, y1, x2, y2, color, width=1) => `<path d="M ${x1} ${y1} L ${x2} ${y2}" stroke="${color}" stroke-width="${width}"/>`;
const label = (text, x, y, size, color=ink, weight=400, anchor='start') => `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${xml(text)}</text>`;

function estimateWidth(value, size) {
 return [...value].reduce((width, char) => {
  if (/[ ilI.,'’!|:]/.test(char)) return width + 0.41;
  if (/[MWmw@%&]/.test(char)) return width + 1;
  if (/[A-Z]/.test(char)) return width + 0.85;
  return width + 0.74;
 }, 0) * size;
}

function wrapLines(value, size, maxWidth) {
 const lines = [''];
 for (const word of value.split(/\s+/)) {
  const previous = lines.at(-1);
  const candidate = previous ? `${previous} ${word}` : word;
  if (previous && estimateWidth(candidate, size) > maxWidth) lines.push(word);
  else lines[lines.length-1] = candidate;
 }
 return lines;
}

function wrapped(value, x, y, size, maxWidth, maxLines, color=ink, weight=600) {
 let lines = wrapLines(value, size, maxWidth);
 while (size > 14 && (lines.length > maxLines || lines.some(text => estimateWidth(text, size) > maxWidth))) {
  size -= 1;
  lines = wrapLines(value, size, maxWidth);
 }
 return lines.slice(0, maxLines).map((text, i) => {
  const clipped = estimateWidth(text, size) > maxWidth || i === maxLines-1 && lines.length > maxLines;
  const suffix = clipped ? '…' : '';
  while (estimateWidth(text + suffix, size) > maxWidth && text.length) text = text.slice(0, -1);
  return label(text + suffix, x, y + size * 1.2 * i, size, color, weight);
 }).join('');
}

function reviewStack(headings, accent) {
 const step = 300 / headings.length;
 const rounds = headings.map((heading, index) => {
  const y = 246 + step * index;
  return [
   `<circle cx="67" cy="${y+31}" r="10" fill="${accent}"/>`,
   rect(94, y, 1056, step - 12, '#FFFFFF', 7, border),
   wrapped(heading, 120, y + 37, 28, 980, headings.length > 3 ? 1 : 2),
  ].join('');
 });
 return line(67, 277, 67, 277+step*(headings.length-1), accent, 2) + rounds.join('');
}

function researchGrid(headings, accent) {
 const gap = 16;
 const width = (1100-gap*(headings.length-1))/headings.length;
 return headings.map((heading, index) => {
  const x = 50 + (width + gap) * index;
  const size = headings.length > 3 ? 25 : 29;
  return [
   rect(x, 247, width, 282, '#FFFFFF', 7, border),
   line(x+23, 280, x+74, 280, accent, 6),
   wrapped(heading, x+23, 337, size, width-53, 6),
  ].join('');
 }).join('');
}

function fundComparison(headings, accent) {
 const axes = ['INDEX & EXPOSURE', 'COSTS OR RISKS', 'WHAT TO COMPARE'];
 return headings.slice(0, 3).map((heading, index) => {
  const y = 246 + 100 * index;
  return [
   rect(50, y, 1100, 86, '#FFFFFF', 7, border),
   rect(50, y, 232, 86, accent, 7),
   label(axes[index], 75, y+50, 18, '#FFFFFF', 700),
   wrapped(heading, 310, y+36, 27, 780, 2),
  ].join('');
 }).join('');
}

function valuationBars(table, accent) {
 const values = table.rows.map(row => Number(row.at(-1).replace(/[^0-9.]/g, '')));
 const max = Math.max(...values);
 return label('ILLUSTRATIVE SCENARIOS  ·  IMPLIED VALUE IN USD PER SHARE', 50, 246, 18, muted, 700) +
  table.rows.map((row, i) => {
   const y = 277 + i*85;
   const width = 685 * values[i] / max;
   return [
    wrapped(row[0], 50, y+32, 28, 200, 1, ink, 700),
    rect(271, y, 685, 43, '#E8ECEA', 5),
    rect(271, y, width, 43, accent, 5),
    label(row.at(-1), 275+width+16, y+31, 29, ink, 700),
   ].join('');
  }).join('');
}

function visualSvg(article) {
 const content = article.en;
 const instrument = findInstrument(article.symbols?.[0]);
 const sector = instrument?.sector;
 const accent = sectorColors[sector] || '#365A67';
 const headings = newsReferenceHeadings(article, 'en');
 const identity = article.symbols?.join(' / ') || 'QuantPath Labs';
 const category = article.category === 'fund-research' ? 'FUND RESEARCH' : 'INVESTMENT RESEARCH';
 const table = content.valuationTable;
 const graphic = table ? valuationBars(table, accent) : sector === 'funds' ? fundComparison(headings, accent)
  : ['software', 'cloud', 'security'].includes(sector) ? researchGrid(headings, accent) : reviewStack(headings, accent);
 const issuer = article.sources[0].label;
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" font-family="DejaVu Sans, sans-serif">
 ${rect(0, 0, 1200, 630, paper)}
 ${rect(0, 0, 1200, 9, accent)}
 ${wrapped(identity, 50, 71, 36, 760, 1, accent, 700)}
 ${label(category, 1150, 66, 19, muted, 700, 'end')}
 ${wrapped(content.title, 50, 134, 43, 1060, 2, ink, 700)}
 ${line(50, 214, 1150, 214, border)}
 ${graphic}
 ${line(50, 555, 1150, 555, border)}
 ${wrapped(`Primary source: ${issuer}`, 50, 591, 19, 850, 1, muted, 400)}
 ${label('QuantPath Labs', 1150, 591, 20, accent, 700, 'end')}
 </svg>`;
}

let generated = 0;
for (const article of newsArticles.filter(item => item.status === 'published')) {
 const image = newsReferenceImage(article);
 if (!image) continue;
 const path = resolve('public', `.${image}`);
 await mkdir(dirname(path), {recursive: true});
 await sharp(Buffer.from(visualSvg(article))).webp({quality: 85}).toFile(path);
 generated += 1;
}
console.log(`Generated ${generated} news research WebP figures.`);
