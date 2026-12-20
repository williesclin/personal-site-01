// Pin all three files, including quarterly financials, as one release.
import {readFile,writeFile} from 'node:fs/promises';
import {validateEquities} from '../app/equity-engine.mjs';
import {validateQuarterly} from '../app/quarterly-engine.mjs';
import {buildResearchManifest} from '../app/research-reconciliation.mjs';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const rawEquities=await readFile(new URL('../data/equities.json',import.meta.url),'utf8');
const rawQuarterly=await readFile(new URL('../data/quarterly.json',import.meta.url),'utf8');
const rawFeed=await readFile(new URL('../data/research-feed.json',import.meta.url),'utf8');
const equities=validateEquities(JSON.parse(rawEquities)),feed=JSON.parse(rawFeed);
const quarter=validateQuarterly(JSON.parse(rawQuarterly));
if(quarter.asOf!==equities.asOf||quarter.retrievedAt!==equities.retrievedAt||
 quarter.companies.length!==equities.companies.length||
 !equities.companies.every(c=>quarter.companies.some(q=>q.symbol===c.symbol&&q.cik===c.cik&&q.ttm&&q.quarters.length>=8)))
 throw Error('Unmatched financial snapshots');
if(hash(JSON.stringify(equities.companies))!==equities.hash)throw Error('Invalid financial hash');
if(feed.version!==1||!Array.isArray(feed.documents)||feed.documents.some(d=>!equities.companies.some(i=>d.symbols.includes(i.symbol))||!d.url.startsWith('https://www.sec.gov/Archives/')))throw Error('Invalid feed');
const manifest=buildResearchManifest(rawEquities,rawFeed);
manifest.quarterlySha256=hash(rawQuarterly);
await writeFile(new URL('../data/research-sync.json',import.meta.url),JSON.stringify(manifest)+'\n');console.log(JSON.stringify({...manifest,companies:equities.companies.length,documents:feed.documents.length}));
