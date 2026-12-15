import { readFile } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createApp } from './app';
import { resendMailer } from './mail';
import { openDb } from './db';
import { createBot } from './bot';
import type { Keys } from './alerts';
import { ROBOTS, SITEMAP, inviteCard, tableCard, withAnalytics, withCard } from './seo';

/** Production server: the game's files, its API and its live connections, all in one process. */
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.pack': 'application/octet-stream', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
const ROOT = 'dist', files = new Map<string, { data: Buffer; gzip: boolean; tag: string }>();

async function start() {
  // Without this check a forgotten database would quietly lose everybody's money on each restart.
  if (process.env.RAILWAY_ENVIRONMENT_ID && !process.env.DATABASE_URL) throw new Error('Add a Postgres database to the project and set DATABASE_URL');
  const db = await openDb();
  let notify: (t: string, b?: Keys) => void = () => undefined;
  const app = createApp(db, { sendMail: resendMailer(), geo: process.env.APP_ENV !== 'staging' && process.env.GEO !== 'off', salt: process.env.IP_SALT ?? process.env.TELEGRAM_BOT_TOKEN ?? process.env.ADMIN_PIN, notify: (t, b) => notify(t, b), adminPassword: process.env.ADMIN_PASSWORD, adminPin: process.env.ADMIN_PIN, testMoney: process.env.APP_ENV === 'staging', // The login bot is a different bot from the owner's alert bot (TELEGRAM_BOT_TOKEN): players open a chat with it and press Start. Only one server may poll a bot: give staging its own login bot, or set TELEGRAM_LOGIN_POLL=off there.
    telegram: process.env.TELEGRAM_LOGIN_BOT_TOKEN && process.env.TELEGRAM_BOT_NAME ? { token: process.env.TELEGRAM_LOGIN_BOT_TOKEN, bot: process.env.TELEGRAM_BOT_NAME.replace(/^@/, ''), poll: process.env.TELEGRAM_LOGIN_POLL !== 'off' } : undefined });
  const bot = process.env.TELEGRAM_BOT_TOKEN && process.env.APP_ENV !== 'staging' ? createBot(db, { token: process.env.TELEGRAM_BOT_TOKEN, chat: process.env.TELEGRAM_CHAT_ID, online: () => app.halls.list().reduce((a, h) => a + h.people, 0) }) : null;
  if (bot) notify = bot.notify;
  // Staging only: a shared login keeps strangers and search engines out (set STAGING_AUTH to user:password).
  const gate = process.env.APP_ENV === 'staging' ? process.env.STAGING_AUTH : undefined;
  const open = (req: IncomingMessage) => { if (!gate) return true; const got = Buffer.from(req.headers.authorization ?? ''), want = Buffer.from(`Basic ${Buffer.from(gate).toString('base64')}`); return got.length === want.length && timingSafeEqual(got, want); };
  if (process.env.APP_ENV === 'staging' && !gate) throw new Error('Set STAGING_AUTH on staging');
  const server = createServer((req, res) => void (async () => {
  if (!open(req)) { res.writeHead(401, { 'www-authenticate': 'Basic realm="staging"' }); return void res.end(); }
  if (await app.http(req, res)) return;
  const asked = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const text = (body: string, type: string) => { res.writeHead(200, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'public, max-age=3600' }); res.end(body); };
  if (asked === '/robots.txt') return text(ROBOTS, 'text/plain');
  if (asked === '/sitemap.xml') return text(SITEMAP, 'application/xml');
  // The picture of a friend's link card, drawn by the friend's own browser (see src/ui/inviteArt.ts).
  const cardPng = /^\/i\/([a-z0-9]{4,16})\.png$/i.exec(asked);
  if (cardPng) {
    const png = (await db.query(`select c.png from public.invite_cards c join public.profiles p on p.user_id = c.user_id where p.invite_code = $1 and not p.blocked`, [cardPng[1].toLowerCase()]).catch(() => ({ rows: [] }))).rows[0]?.png as Uint8Array | undefined;
    if (!png) { res.statusCode = 404; return void res.end('Not found'); }
    res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' });
    return void res.end(Buffer.from(png));
  }
  const page = async (c: Parameters<typeof withCard>[1]) => {
    const html = withAnalytics(withCard(await readFile(join(ROOT, 'index.html'), 'utf8').catch(() => ''), c));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-encoding': 'gzip', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin' });
    res.end(gzipSync(html));
  };
  const invite = /^\/i\/([a-z0-9]{4,16})$/i.exec(asked);
  if (invite) {
    // A friend's link: the page is the same game, but its link card names who invited them and shows their hero and pet.
    const who = (await db.query(`select coalesce(p.nick, p.appearance->>'name') as name, p.aura, p.appearance->>'pet' as pet, p.appearance->>'petName' as "petName", (select count(*) from public.profiles f where f.invited_by = p.user_id)::int as joined, extract(epoch from c.updated_at)::bigint as card from public.profiles p left join public.invite_cards c on c.user_id = p.user_id where p.invite_code = $1 and not p.blocked`, [invite[1].toLowerCase()]).catch(() => ({ rows: [] }))).rows[0] as Parameters<typeof inviteCard>[1];
    return page(inviteCard(invite[1].toLowerCase(), who));
  }
  // A game link: the picture the host's browser drew, then the page with the game's card.
  const tablePng = /^\/t\/([a-z0-9]{6,12})\.png$/i.exec(asked), tablePic = tablePng && app.tableCard(tablePng[1].toLowerCase());
  if (tablePng) {
    if (!tablePic) { res.statusCode = 404; return void res.end('Not found'); }
    res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' });
    return void res.end(tablePic);
  }
  const table = /^\/t\/([a-z0-9]{6,12})\/?$/i.exec(asked);
  if (table) { const code = table[1].toLowerCase(); return page(tableCard(code, app.tableLink(code), !!app.tableCard(code))); }
  const path = /^\/(admin\/?)?$/.test(asked) ? '/index.html' : normalize(asked), ext = extname(path);
  let f = files.get(path);
  if (!f) {
    if (!TYPES[ext] || path.includes('..')) { res.statusCode = 404; return void res.end('Not found'); }
    const data = await readFile(join(ROOT, path)).catch(() => null);
    if (!data) { res.statusCode = 404; return void res.end('Not found'); }
    const gzip = /\.(html|js|css|svg)$/.test(path), page = path === '/index.html' ? Buffer.from(withAnalytics(data.toString())) : data;
    files.set(path, (f = { data: gzip ? gzipSync(page) : page, gzip, tag: `"${createHash('sha1').update(page).digest('hex').slice(0, 16)}"` }));
  }
  // The browser already has this very file (the models, 1.7 MB, above all): say so instead of sending it again.
  if (!req.headers.range && req.headers['if-none-match']?.includes(f.tag)) { res.writeHead(304, { etag: f.tag, 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }); return void res.end(); }
  // Safari plays sound only from servers that can send a part of a file.
  const part = f.gzip ? null : /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? ''), size = f.data.length, from = part ? Number(part[1]) : 0, to = part?.[2] ? Math.min(Number(part[2]), size - 1) : size - 1;
  if (part && from > to) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return void res.end(); }
  res.writeHead(part ? 206 : 200, {
    ...(part ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}), ...(f.gzip ? {} : { 'accept-ranges': 'bytes' }),
    'content-type': TYPES[ext], 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : /^\/(loading-(?:wide|tall)\.(?:webp|mp4)|og\.png|favicon\.svg|apple-touch-icon\.png|logo-barboss\.webp|logo-bb\.webp|icon-192\.png|icon-512\.png|icon-512-maskable\.png)$/.test(path) ? 'public, max-age=86400' : 'no-cache',
    etag: f.tag, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', ...(f.gzip ? { 'content-encoding': 'gzip' } : {}),
  });
  res.end(part ? f.data.subarray(from, to + 1) : f.data);
})().catch((e: Error) => { console.error(e.message); if (!res.headersSent) res.statusCode = 500; res.end(); }));
  // No shared-login check here: browsers (Safari above all) do not send it on a WebSocket, and the socket itself needs the session cookie, which only the gated pages hand out.
  server.on('upgrade', (req, socket, head) => { if (!app.upgrade(req, socket, head)) socket.destroy(); });
  const port = Number(process.env.PORT ?? 3000);
  server.listen(port, () => console.log(`BarBoss is open on port ${port}`));
  process.on('SIGTERM', () => { bot?.close(); app.close(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); });
}

export default {
  fetch: (_req: Request) => new Promise<Response>(() => {}),
};

start().catch((e: Error) => {
  console.error('Failed to start:', e.message);
  process.exit(1);
});
