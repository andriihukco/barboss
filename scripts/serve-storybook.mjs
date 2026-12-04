// Serves storybook-static/ behind the staging password.
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const ROOT = 'storybook-static', auth = process.env.STAGING_AUTH;
if (!auth) throw new Error('Set STAGING_AUTH to user:password');
const want = Buffer.from(`Basic ${Buffer.from(auth).toString('base64')}`);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

createServer(async (req, res) => {
  const got = Buffer.from(req.headers.authorization ?? '');
  if (got.length !== want.length || !timingSafeEqual(got, want)) { res.writeHead(401, { 'www-authenticate': 'Basic realm="storybook"' }); return void res.end(); }
  try {
    // A leading slash keeps normalize() from ever climbing above the folder.
    const path = normalize(`/${decodeURIComponent((req.url ?? '/').split('?')[0])}`), file = path.endsWith('/') ? `${path}index.html` : path;
    const data = await readFile(join(ROOT, file));
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' });
    res.end(data);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(Number(process.env.PORT ?? 6007), () => console.log('Storybook is open'));
