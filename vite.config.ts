import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { gameServer } from './server/dev';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), gameServer(loadEnv(mode, process.cwd(), 'ADMIN').ADMIN_PASSWORD, loadEnv(mode, process.cwd(), 'ADMIN').ADMIN_PIN || (mode === 'development' ? 'DV00' : undefined))],
  // The dev server answers the whole local network: keep secrets and the database out of it.
  server: { watch: { ignored: ['**/.data/**'] }, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/.backup/**'] } },
  esbuild: { drop: mode === 'production' && process.env.VITE_APP_ENV !== 'staging' ? ['console', 'debugger'] : [] },
  build: { chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
}));
