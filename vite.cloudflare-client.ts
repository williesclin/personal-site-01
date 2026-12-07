import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({
 plugins:[react({jsxImportSource:'@qpl/ui'})],
 resolve:{alias:{
  '@':fileURLToPath(new URL('.',import.meta.url)),
  '@qpl/ui':fileURLToPath(new URL('./app/localized-ui',import.meta.url)),
 }},
 build:{
  outDir:'cloudflare-dist/client',
  emptyOutDir:true,
  assetsInlineLimit:10000,
  rolldownOptions:{output:{codeSplitting:{groups:[
   {name:'react-runtime',test:/node_modules[\\/].pnpm[\\/](?:react|react-dom|scheduler)@/,priority:30,maxSize:450*1024},
   {name:'ui-vendor',test:/node_modules[\\/]/,priority:20,maxSize:450*1024},
   {name:'content-catalog',test:/app[\\/](?:localized-ui[\\/]|.*(?:articles|catalog|translations|copy|locales|december-2026)\.(?:mjs|js)$)/,priority:10,maxSize:450*1024},
  ]}}},
 },
});
