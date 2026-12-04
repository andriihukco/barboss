import type { Plugin } from 'vite';
import { createApp, type App } from './app';
import { openDb } from './db';

const global = globalThis as { barboss?: Promise<{ app: App; close: () => Promise<void> }> };

/** `npm run dev` runs the real server too, with a small Postgres in .data, so nothing has to be installed or signed up for. */
export function gameServer(adminPassword?: string, adminPin?: string): Plugin {
  return {
    name: 'barboss-server', apply: 'serve',
    async configureServer(vite) {
      // Vite starts the next server before it closes the old one. Two must never open the same folder, so each waits for the one before it.
      const before = global.barboss;
      global.barboss = (async () => {
        await (await before?.catch(() => undefined))?.close();
        const db = await openDb(process.env.DATABASE_URL, `.data/${vite.config.server.port ?? 5173}`), app = createApp(db, { adminPassword, adminPin, testMoney: true, limits: false });
        return { app, close: async () => { app.close(); await db.close(); } };
      })();
      const { app } = await global.barboss;
      vite.watcher.on('add', (f) => { if (f.includes('server/migrations')) void vite.restart(); });
      vite.middlewares.use((req, res, next) => void app.http(req, res).then((ok) => { if (!ok) next(); }));
      vite.httpServer?.on('upgrade', (req, socket, head) => { app.upgrade(req, socket, head); });
    },
  };
}
