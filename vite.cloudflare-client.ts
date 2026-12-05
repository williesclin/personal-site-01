import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({
 plugins:[react({jsxImportSource:'@qpl/ui'})],
 resolve:{alias:{
  '@':fileURLToPath(new URL('.',import.meta.url)),
  '@qpl/ui':fileURLToPath(new URL('./app/localized-ui',import.meta.url)),
 }},
 build:{outDir:'cloudflare-dist/client',emptyOutDir:true,assetsInlineLimit:10000},
});
