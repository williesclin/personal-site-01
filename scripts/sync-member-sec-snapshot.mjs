import {createHash, randomUUID} from 'node:crypto';
import {rename, rm, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseSecCompanyIdentities, parseSecFundIdentities} from '../cloudflare/member-market-identities.mjs';
import {parseSecDailyDirectory, parseSecDailyMaster} from '../cloudflare/member-market-announcements.mjs';

const userAgent = 'QuantPath Labs official filings contact@quantpathlabs.com';
const sec = 'https://www.sec.gov/';
const archive = `${sec}Archives/edgar/daily-index/`;
const dayMillis = 86_400_000;
const indexCount = 3;
const tickerPattern = /^[A-Z0-9][A-Z0-9.-]{0,11}$/;
const companyFields = ['cik', 'name', 'ticker', 'exchange'];
const fundFields = ['cik', 'seriesId', 'classId', 'symbol'];
const newYorkDay = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/New_York', dateStyle: 'short'});

function quarterFor(day) {
 return `${day.slice(0,4)}/QTR${Math.ceil(Number(day.slice(5,7))/3)}/`;
}

async function download(url, accept, maxBytes) {
 const response = await fetch(url, {
  headers: {Accept: accept, 'User-Agent': userAgent},
  redirect: 'error',
  signal: AbortSignal.timeout(15000),
 });
 if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxBytes) {
  throw Error(`SEC source ${response.status}: ${url}`);
 }
 const reader = response.body.getReader();
 const digest = createHash('sha256');
 const decoder = new TextDecoder();
 let count = 0;
 let text = '';
 try {
  for (;;) {
   const {value, done} = await reader.read();
   if (done) break;
   count += value.byteLength;
   if (count > maxBytes) {
    await reader.cancel();
    throw Error(`SEC source exceeded the size limit: ${url}`);
   }
   digest.update(value);
   text += decoder.decode(value, {stream: true});
  }
 } finally {
  reader.releaseLock();
 }
 return {text: text + decoder.decode(), source: {url, checkedAt: new Date().toISOString(), sha256: digest.digest('hex')}};
}

function directoryRows(raw, fields, normalize, parse) {
 if (!Array.isArray(raw?.fields) || !Array.isArray(raw?.data) || raw.data.length > 100_000) {
  throw Error('Invalid SEC ticker directory');
 }
 const positions = fields.map(field => raw.fields.indexOf(field));
 if (positions.includes(-1)) throw Error('Missing SEC ticker directory fields');
 const data = raw.data.flatMap(row => {
  if (!Array.isArray(row)) return [];
  const normalized = normalize(positions.map(index => row[index]));
  return normalized ? [normalized] : [];
 });
 const compact = {fields, data};
 if (parse(compact).size < 1000) throw Error('Incomplete SEC ticker directory');
 return compact;
}

function ticker(value) {
 const cleaned = typeof value === 'string' ? value.trim().toUpperCase() : '';
 return tickerPattern.test(cleaned) ? cleaned : null;
}

function cik(value) {
 return /^\d{1,10}$/.test(String(value)) && Number(value) > 0 ? Number(value) : null;
}

function label(value) {
 return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/gu, ' ').trim().slice(0, 200) : '';
}

async function readCompanies() {
 const {text, source} = await download(`${sec}files/company_tickers_exchange.json`, 'application/json', 2_000_000);
 const directory = directoryRows(JSON.parse(text), companyFields, ([id, name, symbol, exchange]) => {
  const row = [cik(id), label(name), ticker(symbol), label(exchange)];
  return row.every(Boolean) ? row : null;
 }, parseSecCompanyIdentities);
 return {directory, source};
}

async function readFunds() {
 const {text, source} = await download(`${sec}files/company_tickers_mf.json`, 'application/json', 4_000_000);
 const directory = directoryRows(JSON.parse(text), fundFields, ([id, series, classId, symbol]) => {
  const tickerSymbol = ticker(symbol);
  const fundCik = cik(id);
  return tickerSymbol && fundCik && /^S\d{9}$/.test(series) && /^C\d{9}$/.test(classId)
   ? [fundCik, series, classId, tickerSymbol] : null;
 }, parseSecFundIdentities);
 return {directory, source};
}

async function readFilings(today) {
 const earlierDay = newYorkDay.format(Date.parse(`${today}T12:00:00Z`) - 10*dayMillis);
 const quarters = [...new Set([quarterFor(today), quarterFor(earlierDay)])];
 const directories = await Promise.all(quarters.map(async quarter => {
  const {text, source} = await download(`${archive}${quarter}index.json`, 'application/json', 3_000_000);
  return {days:parseSecDailyDirectory(JSON.parse(text), quarter, today), source};
 }));
 const days = [...new Set(directories.flatMap(directory => directory.days))].sort().reverse().slice(0, indexCount);
 if (days.length !== indexCount) throw Error('Could not verify three published SEC daily indexes');
 if (Date.parse(today) - Date.parse(days[0]) > 4*dayMillis) throw Error('SEC daily directory is stale');
 const indexes = await Promise.all(days.map(async day => {
  const {text, source} = await download(`${archive}${quarterFor(day)}master.${day.replaceAll('-', '')}.idx`, 'text/plain', 3_000_000);
  return {records:parseSecDailyMaster(text, day), source:{...source, day}};
 }));
 const unique = new Map();
 for (const index of indexes) for (const record of index.records) {
  if (record.publishedOn < days.at(-1) || record.publishedOn > days[0]) continue;
  const previous = unique.get(record.url);
  if (previous && JSON.stringify(previous) !== JSON.stringify(record)) throw Error('Conflicting SEC filing rows');
  unique.set(record.url, record);
 }
 return {days, records:[...unique.values()], sources:{directories:directories.map(item => item.source), indexes:indexes.map(item => item.source)}};
}

const today = newYorkDay.format(Date.now());
const [companies, funds, filings] = await Promise.all([readCompanies(), readFunds(), readFilings(today)]);
const sources = {companies:companies.source, funds:funds.source, ...filings.sources};
const retrievedAt = [sources.companies, sources.funds, ...sources.directories, ...sources.indexes]
 .map(source => source.checkedAt).sort().at(-1);
const snapshot = {schemaVersion:1, retrievedAt, companies:companies.directory, funds:funds.directory,
 days:filings.days, records:filings.records, sources};
const output = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../data/member-sec-snapshot.json', import.meta.url));
const temporary = `${output}.${randomUUID()}.tmp`;
try {
 await writeFile(temporary, JSON.stringify(snapshot)+'\n', {flag:'wx'});
 await rename(temporary, output);
} finally {
 await rm(temporary, {force:true});
}
console.log(JSON.stringify({retrievedAt, companyRows:snapshot.companies.data.length, fundRows:snapshot.funds.data.length,
 filingDays:snapshot.days, filings:snapshot.records.length}));
