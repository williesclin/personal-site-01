import {createServer} from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,extname} from 'node:path';
import {readResearch} from './member-research-store.mjs';

const dir = fileURLToPath(new URL('../.member-preview/', import.meta.url));
const port = Number(process.env.QPL_PREVIEW_PORT || 4176);
const host = '127.0.0.1:' + port;
if (!existsSync(join(dir, 'client/index.html')) || !existsSync(join(dir, 'account.json'))) {
  throw Error('需要本機會員快照及預覽版組建。');
}
const allowed = {'html':'text/html; charset=utf-8','css':'text/css','js':'text/javascript','svg':'image/svg+xml','woff2':'font/woff2'};
const server = createServer((req, res) => {
  const end = (code, body='',type='text/plain') => {
    res.writeHead(code, {
      'Content-Type':type, 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex'
    });
    res.end(body);
  };
  if (req.headers.host !== host || (req.headers.origin && req.headers.origin!=='http://'+host)) return end(403);
  if (!['GET','HEAD'].includes(req.method)) return end(405);
  const path = req.url.split('?')[0];
  try {
    if (path==='/api/local-member') {
      if (req.headers['sec-fetch-site']!=='same-origin' || req.headers['x-qpl-preview']!=='1') return end(403);
      const account=JSON.parse(readFileSync(join(dir,'account.json'),'utf8'));
      if(!account.enabled||account.plan!=='pro')return end(403);
      const research=readResearch(account.namespace);
      const member=research?.member;
      if(research)delete research.member;
      return end(200,JSON.stringify({...account,...member,research}),'application/json');
    }
    const file = ['/','/zh-hant/','/index.html'].includes(path)?'/index.html':path;
    if (!['/index.html','/favicon.svg'].includes(file) && !/^\/assets\/[a-zA-Z0-9_.-]+\.(css|js|woff2|svg)$/.test(file)) return end(404);
    return end(200,readFileSync(join(dir,'client',file)),allowed[extname(file).slice(1)]);
  } catch { return end(404); }
});
server.listen(port,'127.0.0.1',()=>console.log('QuantPath 本機會員預覽 http://'+host+'/zh-hant/#dashboard'));
