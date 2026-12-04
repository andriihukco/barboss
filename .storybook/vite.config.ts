import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** Stories need neither the game server of the main Vite config nor the models and music in public/. */
export default defineConfig({ plugins: [react(), tailwindcss()], publicDir: false });
