import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({
 plugins:[react({jsxImportSource:'@qpl/ui'})],
 resolve:{alias:{'@qpl/ui':fileURLToPath(new URL('./app/localized-ui',import.meta.url))},extensions:['.mjs','.js','.ts','.jsx','.tsx','.json']},
 build:{ssr:'app/public-site.tsx',outDir:'cloudflare-dist/prerender',emptyOutDir:true},
});
