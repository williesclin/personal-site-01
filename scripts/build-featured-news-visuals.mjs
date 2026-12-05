import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {editorialVisualFor} from '../app/news-editorial-images.mjs';
import {publishedNews} from '../app/news-articles.mjs';

const require = createRequire(import.meta.url);
const miniflareRequire = createRequire(createRequire(require.resolve('wrangler/package.json')).resolve('miniflare'));
const sharp = miniflareRequire('sharp');
const photo = process.argv[2];
const palette = {ink:'#152d37', muted:'#465a63', line:'#d7e1dc', paper:'#f5f8f4', green:'#00574e', blue:'#1b4d74', plum:'#613851'};
const photoSlug = 'hyundai-ulsan-ev-ramp-2026';
const noPhotoMessage = 'To regenerate the Hyundai photo variants, pass the original Wikimedia Commons JPEG as the first argument.';

function escapeXml(value) {
 return String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[character]));
}

function rect(x, y, width, height, fill, rx=0, stroke='none') {
 return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rx}" fill="${fill}" stroke="${stroke}"/>`;
}

function line(x1, y1, x2, y2, stroke, width=1) {
 return `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
}

function label(value, x, y, size, fill=palette.ink, weight=700) {
 return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}">${escapeXml(value)}</text>`;
}

function circle(x, y, radius, fill, stroke='none', width=1) {
 return `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
}

function svg(width, height, body, viewWidth=width, viewHeight=height) {
 return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${viewWidth} ${viewHeight}" font-family="Noto Sans CJK TC, DejaVu Sans, sans-serif">${body}</svg>`);
}

const coverSpecs = {
 'sgov-30-day-sec-yield-vs-trailing-yield': {
  ticker:'SGOV', upper:'#082f31', lower:'#094f4b', accent:'#75f0cd', motif:'yield',
  title:['Two yield measures','兩種收益率'],
 },
 '0050-006208-how-to-compare-same-index-etfs': {
  ticker:'0050 / 006208', upper:'#182d49', lower:'#244c66', accent:'#a6dbff', motif:'funds',
  title:['Compare fees like for like','同指數，怎麼比成本'],
 },
 'wday-stock-research': {
  ticker:'WDAY', upper:'#2f2640', lower:'#63354d', accent:'#ffc79f', motif:'scenarios',
  title:['Three valuation scenarios','三種估值情境'],
 },
 '0050-006208-entry-watch-december-2026': {
  ticker:'0050 / 006208', upper:'#3c2824', lower:'#704437', accent:'#ffd6ad', motif:'entry',
  title:['Trading watch','進場觀察'],
 },
};

function coverMotif(motif, x, y, accent, zh) {
 if (motif === 'yield') {
  return circle(x-32,y-20,95,'#c9fff426',accent,2) + circle(x+61,y+47,95,'#c9fff426',accent,2)
   + label('30',x-79,y-16,67,'#ffffff') + label(zh?'日':'DAYS',x-77,y+15,19,'#ffffff')
   + label('12',x+48,y+73,67,'#ffffff') + label(zh?'個月':'MONTHS',x+49,y+103,19,'#ffffff');
 }
 if (motif === 'funds') {
  return rect(x-126,y-95,169,198,'#f6fbff25',24,accent) + rect(x-10,y-27,172,194,'#f6fbff30',24,accent)
   + line(x-94,y-45,x-5,y-45,'#ffffff',7) + line(x+26,y+25,x+116,y+25,'#ffffff',7)
   + line(x+26,y+61,x+91,y+61,accent,7);
 }
 if (motif === 'scenarios') {
  return [155,196,234].map((value,i) => {
   const height=value*.84;
   return rect(x-118+i*77,y+125-height,54,height,i===1?accent:'#ffffff45',10);
  }).join('')
   + line(x-134,y+125,x+122,y+125,'#ffffff70',2);
 }
 return circle(x-9,y+28,122,'#ffffff11',accent,2) + circle(x-9,y+28,78,'none','#ffffff80',2)
  + circle(x-9,y+28,27,accent) + line(x-157,y+28,x+140,y+28,'#ffffff95',1)
  + line(x-9,y-121,x-9,y+176,'#ffffff95',1);
}

function coverGraphic(spec, zh, width, height) {
 const basis=height/width*960;
 const title=spec.title[Number(zh)];
 const titleSize=title.length>19?35:42;
 const tickerSize=spec.ticker.length>7?61:98;
 const definitions=`<defs><linearGradient id="ground" x2="1" y2="1"><stop stop-color="${spec.upper}"/><stop offset="1" stop-color="${spec.lower}"/></linearGradient><pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#ffffff23"/></pattern></defs>`;
 const left=52;
 return svg(width,height,definitions + rect(0,0,960,basis,'url(#ground)') + rect(465,0,495,basis,'url(#grid)')
  + circle(795,basis*.49,188,'#ffffff09') + label('QUANTPATH LABS',left,70,22,'#f2fffa',700)
  + line(left,94,left+88,94,spec.accent,5) + label(spec.ticker,left,basis*.49,tickerSize,'#ffffff')
  + label(title,left,basis*.68,titleSize,'#e8f8f7',500) + coverMotif(spec.motif,751,basis*.47,spec.accent,zh),960,basis);
}

function evidenceFrame(title, subtitle, source, accent, body) {
 return svg(1200,760,rect(0,0,1200,760,palette.paper) + rect(0,0,1200,12,accent)
  + label('QUANTPATH LABS',54,66,24,accent) + label(title,54,143,58)
  + label(subtitle,56,198,32,palette.muted,500) + body + line(54,678,1146,678,palette.line,2)
  + label(source,54,723,28,palette.muted,500));
}

function pill(labelText, y, accent) {
 return rect(54,y,1092,65,'#edf3ef',14) + label(labelText,78,y+43,29,accent);
}

function metricCard({x, top, value, detail, foot, accent, valueSize=79}) {
 return rect(x,239,531,316,'#ffffff',18,palette.line) + rect(x+24,266,64,6,accent,3)
  + label(top,x+26,327,35) + label(value,x+24,429,valueSize,accent)
  + label(detail,x+26,483,29,palette.muted,500) + label(foot,x+26,530,27,palette.muted,500);
}

function sgovFigure(zh, article) {
 const date=article.observed;
 const green=palette.green;
 const cards=zh?[
  ['30 日 SEC 收益率','3.94%','最近 30 日淨投資收益','以監管規定的公式年化'],
  ['近 12 個月收益率','3.64%','過去 12 個月配息','回顧較長的歷史期間'],
 ]:[
  ['30-day SEC yield','3.94%','Recent net investment income','Standardized annualization'],
  ['Trailing 12-month yield','3.64%','Distributions over 12 months','Longer historical window'],
 ];
 const body=cards.map(([top,value,detail,foot],i)=>metricCard({x:54+i*561,top,value,detail,foot,accent:green})).join('');
 return evidenceFrame(zh?'SGOV 的兩種收益率':'SGOV’s two yield measures',zh?`觀測日 ${date}`:`As of ${date}`,
  zh?'資料來源為 iShares SGOV 基金資料':'Data from iShares SGOV fund facts',green,
  body + pill(zh?'公開說明書費用率 0.09%':'Prospectus expense ratio  0.09%',582,green));
}

function taiwan50Figure(zh) {
 const blue=palette.blue;
 const cards=zh?[
  ['元大 0050','0.0671%','估算經理費','2026 年 12 月 3 日'],
  ['富邦 006208','0.23%','總費用率','2025 年度'],
 ]:[
  ['Yuanta 0050','0.0671%','Estimated management fee','December 3, 2026'],
  ['Fubon 006208','0.23%','Total expense ratio','Calendar year 2025'],
 ];
 const body=cards.map(([top,value,detail,foot],i)=>metricCard({x:54+i*561,top,value,detail,foot,accent:blue})).join('');
 return evidenceFrame(zh?'0050 與 006208 基金成本':'0050 and 006208 fund costs',
  zh?'同一標的指數  ·  富時臺灣證交所臺灣 50':'Common benchmark  ·  FTSE TWSE Taiwan 50 Index',
  zh?'資料來源為元大及富邦投信':'Data from Yuanta and Fubon fund disclosures',blue,
  body + pill(zh?'比較前請對齊費用定義和期間':'Match fee definitions and periods before comparing.',582,blue));
}

function workdayFigure(zh, article, locale) {
 const rows=article[locale].valuationTable.rows;
 const plum=palette.plum;
 const body=rows.map(([scenario,growth,, , ,multiple,value],i)=>{
  const amount=Number(value.replace(/[^0-9.]/g,''));
  const span=666*amount/250;
  const y=249+i*111;
  return label(scenario,54,y+38,36) + rect(267,y,666,53,'#eadfe5',6) + rect(267,y,span,53,plum,6)
   + label(`$${amount}`,283+span,y+39,34,plum)
   + label(zh?`EPS 年增 ${growth}  ·  FY28 本益比 ${multiple}`:`EPS growth ${growth}  ·  FY28 P/E ${multiple}`,267,y+87,26,palette.muted,500);
 }).join('');
 return evidenceFrame(zh?'Workday 估值情境':'Workday valuation scenarios',
  zh?'每股美元  ·  依假設推估':'USD per share  ·  Illustrative model assumptions',
  zh?'QuantPath Labs 依 Workday 財報與 SEC 申報推估':'QuantPath Labs analysis of Workday results and SEC filings',plum,
  body + pill(zh?'圖中估值源自模型假設，基準情境每股 196 美元':'Model estimates use the assumptions above. Base case $196 per share.',582,plum));
}

function hyundaiFigure(zh) {
 const blue=palette.blue;
 const cards=zh?[
  ['蔚山新電動車廠','20 萬','設計年產能上限（輛）','單一工廠  ·  年度'],
  ['現代汽車全公司','331,494','2026 年 11 月初步全球銷量（輛）','全部車款  ·  單月'],
 ]:[
  ['New Ulsan EV plant','200,000','EVs per year, design maximum','One plant  ·  Annual capacity'],
  ['Hyundai Motor global','331,494','Vehicles sold, November 2026','All models  ·  Preliminary month'],
 ];
 const body=cards.map(([top,value,detail,foot],i)=>metricCard({x:54+i*561,top,value,detail,foot,accent:blue})).join('');
 return evidenceFrame(zh?'蔚山電動車新廠與全公司銷量':'Ulsan EV capacity and Hyundai sales',
  zh?'分開解讀產能與需求':'Read capacity and sales in their own context',
  zh?'資料來源為現代汽車 12 月 3 日及 12 月 1 日公告':'Hyundai Motor releases, December 3 and December 1, 2026',blue,
  body + pill(zh?'這兩份公告未提供實際廠別產量及交車量':'These releases do not report plant-level output or deliveries.',582,blue));
}

async function writeGraphic(buffer, file) {
 await sharp(buffer).webp({quality:85}).toFile(resolve('public',`.${file.src}`));
}

async function writePhoto(image, zh, file) {
 const {width,height,src}=file;
 const scale=width/960;
 const title=zh?'蔚山廠存檔照片  ·  2006 年':'Ulsan assembly archive  ·  2006';
 const credit='Taneli Rajala (Anonyme)  ·  CC BY 2.5';
 const overlay=svg(width,height,
  rect(0,height-105*scale,width,105*scale,'#092426e8') + label(title,24*scale,height-61*scale,31*scale,'#ffffff')
   + label(credit,24*scale,height-26*scale,21*scale,'#e1f4ef',500));
 const crop=await sharp(image).rotate().resize(width,height,{fit:'cover',position:'centre'}).toBuffer();
 await sharp(crop).composite([{input:overlay}]).webp({quality:79}).toFile(resolve('public',`.${src}`));
}

const evidenceFigures = {
 'sgov-30-day-sec-yield-vs-trailing-yield':sgovFigure,
 '0050-006208-how-to-compare-same-index-etfs':taiwan50Figure,
 'wday-stock-research':workdayFigure,
 [photoSlug]:hyundaiFigure,
};

for (const article of publishedNews) for (const locale of ['en','zh-hant']) {
 const visual=editorialVisualFor(article,locale);
 if (!visual) continue;
 const zh=locale==='zh-hant';
 const compact={src:visual.cover.smallSrc,width:480,height:270};
 for (const file of [visual.cover,compact,visual.share]) {
  if (article.id===photoSlug) {
   if (photo) await writePhoto(photo,zh,file);
  } else {
   await writeGraphic(coverGraphic(coverSpecs[article.id],zh,file.width,file.height),file);
  }
 }
 if (visual.evidence) await writeGraphic(evidenceFigures[article.id](zh,article,locale),visual.evidence);
}

console.log(photo ? 'Generated featured news cover, share and evidence artwork for both locales.' : noPhotoMessage);
