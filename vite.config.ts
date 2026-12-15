import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { gameServer } from './server/dev';

/** The page itself asks for all of the game's code at once (src/main.tsx asks for the models). Without this each part is found only after the one before it has arrived and run. */
const early = (): Plugin => ({
  name: 'early', apply: 'build',
  transformIndexHtml: { order: 'post', handler: (_html, { bundle }) => [
    ...Object.values(bundle ?? {}).filter((f) => f.type === 'chunk' && ['boot', 'App', 'three'].includes(f.name)).map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `/${f.fileName}` }, injectTo: 'head' as const })),
  ] },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), early(), gameServer(loadEnv(mode, process.cwd(), 'ADMIN').ADMIN_PASSWORD, loadEnv(mode, process.cwd(), 'ADMIN').ADMIN_PIN || (mode === 'development' ? 'DV00' : undefined))],
  // The dev server answers the whole local network: keep secrets and the database out of it.
  server: { watch: { ignored: ['**/.data/**'] }, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/.backup/**'] } },
  esbuild: { drop: mode === 'production' && process.env.VITE_APP_ENV !== 'staging' ? ['console', 'debugger'] : [] },
  build: { chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
}));
