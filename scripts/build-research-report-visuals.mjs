import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {researchEditionCatalog} from '../app/research-edition-catalog.mjs';
import {reportAnnouncementVisual,researchReportShare} from '../app/research-report-visuals.mjs';

const require = createRequire(import.meta.url);
const wranglerRequire = createRequire(require.resolve('wrangler/package.json'));
const miniflareRequire = createRequire(wranglerRequire.resolve('miniflare'));
const sharp = miniflareRequire('sharp');

const ink = '#152c34';
const muted = '#4b6058';
const paper = '#f6f7f1';
const border = '#bdcec4';
const colors = {ai:'#145c51',semiconductors:'#285d78',biotech:'#5f4b78',crypto:'#725026'};

const xml = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[char]);
const rect = (x,y,w,h,fill,rx=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const text = (value,x,y,size,color=ink,weight=400,anchor='start') => `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${xml(value)}</text>`;

function estimatedWidth(value,size) {
 return [...value].reduce((width,character)=>{
  if (/[ ilI.,'’!|:]/.test(character)) return width+.41;
  if (/[MWmw@%&]/.test(character)) return width+1;
  if (/[A-Z]/.test(character)) return width+.85;
  return width+.74;
 },0)*size;
}

function wrapped(value,x,y,size,maxWidth,weight=600) {
 const words=value.split(/\s+/);
 const lines=[''];
 for(const word of words){
  const previous=lines.at(-1);
  const next=previous ? `${previous} ${word}` : word;
  if(previous && estimatedWidth(next,size)>maxWidth) lines.push(word);
  else lines[lines.length-1]=next;
 }
 return lines.map((line,index)=>text(line,x,y+size*1.25*index,size,ink,weight)).join('');
}

function officialFacts(announcement,accent) {
 return announcement.items.map(([label,value],index)=>{
  const x=52+370*index;
  return rect(x,238,356,280,'#e5ede6',10)+rect(x,238,356,5,accent,2)+
   text(label,x+23,286,24,accent,700)+wrapped(value,x+23,332,27,310);
 }).join('');
}

function evidenceChart(chart,accent) {
 const values=chart.points.map(point=>point.value);
 const min=Math.min(0,...values);
 const max=Math.max(0,...values);
 const extent=max-min || 1;
 const barLeft=350;
 const barWidth=620;
 const zero=barLeft+barWidth*(-min/extent);
 const step=275/values.length;
 const format=new Intl.NumberFormat('en',{maximumFractionDigits:12});
 const formatValue=value=>format.format(value)+(chart.unit==='%'?'%':'');
 const bars=chart.points.map((point,index)=>{
  const y=248+step*index;
  const length=barWidth*Math.abs(point.value)/extent;
  return wrapped(point.label,54,y+23,25,275)+rect(barLeft,y+9,barWidth,24,'#e1eae3',3)+
   rect(point.value<0?zero-length:zero,y+9,length,24,accent,3)+text(formatValue(point.value),1110,y+29,28,ink,700,'end');
 }).join('');
 const scale=text(formatValue(min),barLeft,552,18,muted)+text(formatValue(max),barLeft+barWidth,552,18,muted,400,'end');
 return text(chart.unit,52,226,23,muted,600)+bars+scale;
}

function shareSvg(report,share) {
 const accent=colors[report.topic] || colors.ai;
 const announcement=reportAnnouncementVisual(report,'en');
 const title=announcement?.title || report.translations.en.chartTitle;
 const date=announcement ? announcement.source.publishedOn || announcement.source.asOf : report.asOf;
 const source=[...new Set(report.sources.map(item=>item.name.split(' · ')[0]))].join(' / ');
 const figure=announcement ? officialFacts(announcement,accent) : evidenceChart(report.chart,accent);
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${share.width}" height="${share.height}" font-family="DejaVu Sans,sans-serif">
  ${rect(0,0,share.width,share.height,paper)}${rect(0,0,share.width,10,accent)}
  ${text(report.primary?`${report.primary.market} ${report.primary.symbol}`:'MARKET RESEARCH',52,66,23,accent,700)}
  ${text(`${announcement?'ANNOUNCED':'DATA THROUGH'} ${date}`,1148,66,21,muted,600,'end')}
  ${wrapped(title,52,126,43,1050,700)}
  ${rect(52,197,1096,2,border)}${figure}${rect(52,575,1096,2,border)}
  ${text(`Source: ${source}`,52,609,20,muted)}${text('QuantPath Labs',1148,609,21,accent,700,'end')}
 </svg>`;
}

let generated=0;
for(const report of researchEditionCatalog){
 const share=researchReportShare(report,'en');
 if(!share) continue;
 const target=resolve('public',`.${share.src}`);
 await mkdir(dirname(target),{recursive:true});
 await sharp(Buffer.from(shareSvg(report,share))).webp({quality:86}).toFile(target);
 generated+=1;
}
console.log(`Generated ${generated} sourced research report share images.`);
