import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';

export interface Who { uid?: string; admin?: boolean }
type Query = (sql: string, args?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
export interface Db {
  query: Query;
  /** Runs one database function on behalf of somebody. */
  call: <T>(who: Who, fn: string, args: Record<string, unknown>) => Promise<T>;
  close: () => Promise<void>;
}
const DIR = 'server/migrations';
const MIGRATION_ALIASES: Record<string, string> = { '018_email.sql': '015_email.sql', '023_onboarding.sql': '022_onboarding.sql' };

/** Railway gives DATABASE_URL. Without it a small built-in Postgres runs in `dir`, or in memory. */
export async function openDb(url = process.env.DATABASE_URL, dir?: string): Promise<Db> {
  let query: Query, script: (sql: string) => Promise<unknown>, close: () => Promise<void>, tx: (job: (q: Query) => Promise<unknown>) => Promise<unknown>;
  if (url) {
    const { default: pg } = await import('pg'), pool = new pg.Pool({ connectionString: url, max: 12 });
    pool.on('error', (e) => console.error('database:', e.message));
    query = (q, a) => pool.query(q, a); script = (q) => pool.query(q); close = () => pool.end();
    tx = async (job) => {
      const c = await pool.connect();
      try {
        await c.query('begin');
        const r = await job((q, a) => c.query(q, a));
        await c.query('commit');
        return r;
      } catch (e) { await c.query('rollback').catch(() => undefined); throw e; } finally { c.release(); }
    };
  } else {
    if (dir) mkdirSync(dir, { recursive: true });
    const { PGlite } = await import('@electric-sql/pglite'), db = new PGlite(dir);
    query = (q, a) => db.query(q, a); script = (q) => db.exec(q); close = () => db.close();
    tx = (job) => db.transaction((c) => job((q, a) => c.query(q, a)));
  }
  await script('create table if not exists public.migrations (name text primary key)');
  if (!existsSync(DIR)) throw new Error(`${DIR} is missing`);
  for (const f of readdirSync(DIR).sort()) {
    if ((await query('select 1 from public.migrations where name = $1', [f])).rows.length) continue;
    const alias = MIGRATION_ALIASES[f];
    if (alias && (await query('select 1 from public.migrations where name = $1', [alias])).rows.length) {
      await query('insert into public.migrations (name) values ($1) on conflict do nothing', [f]);
      continue;
    }
    await script(`begin; ${readFileSync(`${DIR}/${f}`, 'utf8')}; insert into public.migrations values ('${f}'); commit`);
  }
  return {
    query, close,
    call: <T>(who: Who, fn: string, args: Record<string, unknown>) => tx(async (q) => {
      const names = Object.keys(args);
      // The function's name and first argument tell the ledger why money moved.
      await q(`select set_config('app.uid', $1, true), set_config('app.admin', $2, true), set_config('app.fn', $3, true), set_config('app.note', $4, true)`, [who.uid ?? '', who.admin ? 'yes' : '', fn, names.length && typeof args[names[0]] !== 'object' ? String(args[names[0]] ?? '').slice(0, 60) : '']);
      const { rows } = await q(`select to_jsonb(public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})) r`, names.map((n) => { const v = args[n]; return v && typeof v === 'object' ? JSON.stringify(v) : v; }));
      return rows[0].r;
    }) as Promise<T>,
  };
}
