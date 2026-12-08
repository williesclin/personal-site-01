import {spawnSync} from 'node:child_process';
import {copyFileSync,mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
for(const script of ['scripts/build-news-preview.mjs','scripts/build-news-reference-visuals.mjs','scripts/build-research-report-visuals.mjs']){
 const result=spawnSync(process.execPath,[script],{stdio:'inherit'});
 if(result.status!==0)process.exit(result.status??1);
}
for(const config of ['vite.cloudflare-client.ts','vite.cloudflare-worker.ts','vite.public-ssr.ts']){
 const r=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--config',config],{stdio:'inherit'});if(r.status!==0)process.exit(r.status??1);
}

const pages=spawnSync(process.execPath,['scripts/prerender-public.mjs'],{stdio:'inherit'});if(pages.status!==0)process.exit(pages.status??1);

const resolve = createRequire(import.meta.url).resolve;
const engine = dirname(resolve('tesseract.js/package.json'));
const core = dirname(createRequire(join(engine, 'package.json')).resolve('tesseract.js-core/package.json'));
const language = dirname(resolve('@tesseract.js-data/eng/package.json'));
const ocr = 'cloudflare-dist/client/ocr';
mkdirSync(ocr, {recursive: true});
copyFileSync(join(engine, 'dist/worker.min.js'), join(ocr, 'worker.min.js'));
copyFileSync(join(engine, 'dist/worker.min.js.LICENSE.txt'), join(ocr, 'worker.min.js.LICENSE.txt'));
copyFileSync(join(core, 'tesseract-core-lstm.wasm.js'), join(ocr, 'tesseract-core-lstm.wasm.js'));
copyFileSync(join(language, '4.0.0_best_int/eng.traineddata.gz'), join(ocr, 'eng.traineddata.gz'));
copyFileSync(join(core, 'LICENSE'), join(ocr, 'LICENSE.txt'));
