// Measures the built game in a real browser: draws, triangles, CPU per frame, the longest task while loading, live GPU buffers.
//   npm run build (with VITE_APP_ENV=staging so the test panel exists) and put public/models.pack into dist/, then:
//   node scripts/perf.mjs [--cpu=4] [--guests=0,24,80] [--cycles=0] [--json=file] [--check=scripts/perf.json] [--port=3195]
// Every number is the median of the frames over a few seconds. Frames per second are not reported: the browser decides how often it asks for a frame.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism, loadavg } from 'node:os';
import { chromium } from 'playwright';

const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const CPU = Number(arg('cpu', 1)), GUESTS = arg('guests', '0,24,80').split(',').map(Number), CYCLES = Number(arg('cycles', 0)), PORT = Number(arg('port', 3195)), SECONDS = Number(arg('seconds', 6));
const URL = `http://127.0.0.1:${PORT}`;
// Other work on this computer makes every timing several times slower; draws, triangles and bytes stay the same.
const CORES = availableParallelism(), loadBefore = loadavg()[0];
if (!existsSync('build/server.js') || !existsSync('dist/models.pack')) { console.error('Build first (VITE_APP_ENV=staging npm run build) and copy public/models.pack to dist/'); process.exit(2); }

const server = spawn('node', ['build/server.js'], { env: { ...process.env, PORT: String(PORT), DATABASE_URL: '', APP_ENV: '', RAILWAY_ENVIRONMENT_ID: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
const stop = () => server.kill();
process.on('exit', stop);
await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('the server did not start')), 30000); server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); ok(); } }); server.on('exit', () => no(new Error('the server stopped'))); });

/** Runs in the page before anything else: counts draws, triangles and live buffers, times every animation frame and long tasks. */
const probe = () => {
  const m = { draws: 0, tris: 0, buffers: 0, frames: [], long: [], firstDraw: 0, t0: performance.now() };
  window.__perf = m;
  const per = (n, mode) => (mode === 4 ? n / 3 : mode === 5 || mode === 6 ? n - 2 : 0);
  for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
    const p = C.prototype, wrap = (name, f) => { const o = p[name]; if (o) p[name] = function (...a) { f(a); return o.apply(this, a); }; };
    const draw = (n, mode, inst = 1) => { if (!m.firstDraw) m.firstDraw = performance.now() - m.t0; m.draws++; m.tris += per(n, mode) * inst; };
    wrap('drawElements', (a) => draw(a[1], a[0])); wrap('drawArrays', (a) => draw(a[2], a[0])); wrap('drawElementsInstanced', (a) => draw(a[1], a[0], a[4])); wrap('drawArraysInstanced', (a) => draw(a[2], a[0], a[3]));
    const make = p.createBuffer, kill = p.deleteBuffer;
    p.createBuffer = function () { m.buffers++; return make.call(this); }; p.deleteBuffer = function (b) { if (b) m.buffers--; return kill.call(this, b); };
  }
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => { const s = performance.now(), d0 = m.draws, t0 = m.tris; cb(t); m.frames.push({ ms: performance.now() - s, draws: m.draws - d0, tris: m.tris - t0 }); if (m.frames.length > 4000) m.frames.shift(); });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.long.push({ at: e.startTime, ms: e.duration }); }).observe({ entryTypes: ['longtask'] });
};

const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0), pct = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0);
const browser = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), result = { cpu: CPU, load: {}, guests: {}, cycles: [] };
try {
  const ctx = await browser.newContext({ viewport: CPU > 1 ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: CPU > 1, isMobile: CPU > 1 }), page = await ctx.newPage();
  // A player with everything the title screen asks for, made through the same API the game uses.
  const api = async (path, body = {}) => { const r = await ctx.request.post(`${URL}/api/${path}`, { data: body }); if (!r.ok()) throw new Error(`${path}: ${r.status()} ${await r.text()}`); return r.json(); };
  await api('session'); await api('rpc/my_profile'); await api('rpc/set_nick', { nick: `Perf${Math.floor(Math.random() * 9000 + 1000)}` });
  await api('rpc/confirm_adult');
  await api('rpc/save_passport', { age: 30, city: 'Київ', trait: 'soul' }).catch(() => undefined);
  await api('rpc/save_appearance', { look: { name: 'Perf', gender: 'male' } }).catch(() => undefined);
  await api('rpc/finish_welcome').catch(() => undefined);
  await page.addInitScript(probe);
  // --tier=low|high forces the graphics tier (the setting `bb-graphics`); without it the game picks by itself, as it does for a player.
  if (arg('tier', '')) await page.addInitScript((t) => localStorage.setItem('bb-graphics', t), arg('tier', ''));
  const cdp = await ctx.newCDPSession(page);
  if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await page.goto(`${URL}/?test`, { waitUntil: 'commit' });
  // Loaded: the scene draws a real picture (more than 30 draws in one frame).
  await page.waitForFunction(() => window.__perf.frames.some((f) => f.draws > 30), null, { timeout: 90000 });
  const load = await page.evaluate(() => { const m = window.__perf, f = m.frames.findIndex((x) => x.draws > 30); return { firstDraw: Math.round(m.firstDraw), longest: Math.round(Math.max(0, ...m.long.map((l) => l.ms))), longSum: Math.round(m.long.reduce((a, l) => a + l.ms, 0)), ready: Math.round(performance.now() - m.t0), framesBefore: f }; });
  result.load = load;
  const enter = page.getByRole('button', { name: /Увійти як|Зайти в бар/ });
  if (await enter.count()) { await enter.first().click().catch(() => undefined); await page.waitForTimeout(2000); const rules = page.getByRole('button', { name: 'Погоджуюсь' }); if (await rules.count()) await rules.first().click(); await page.waitForTimeout(3000); }
  const sample = async (seconds) => {
    await page.evaluate(() => { window.__perf.frames.length = 0; });
    await page.waitForTimeout(seconds * 1000);
    return page.evaluate(() => window.__perf.frames.slice(-1000).map((f) => [f.ms, f.draws, f.tris]));
  };
  const note = (frames) => ({ cpuP50: +median(frames.map((f) => f[0])).toFixed(1), cpuP95: +pct(frames.map((f) => f[0]), 0.95).toFixed(1), draws: median(frames.map((f) => f[1])), triangles: Math.round(median(frames.map((f) => f[2])) / 1000), frames: frames.length });
  const test = page.locator('aside[aria-label="Тест"]');
  const setGuests = async (n) => { if (await test.count()) await test.getByRole('button', { name: String(n), exact: true }).first().click().catch(() => undefined); await page.waitForTimeout(n > 30 ? 12000 : 6000); };
  for (const n of GUESTS) {
    if (n > 0) await setGuests(n);
    result.guests[n] = { ...note(await sample(SECONDS)), buffers: await page.evaluate(() => window.__perf.buffers) };
  }
  // 10 -> 80 -> 10 guests, again and again: the number of live buffers should come back to where it was.
  for (let i = 0; i < CYCLES; i++) { await setGuests(80); await setGuests(10); result.cycles.push(await page.evaluate(() => window.__perf.buffers)); }
  const bundle = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\.js(\?|$)/.test(e.name)).reduce((a, e) => a + (e.encodedBodySize || 0), 0));
  result.firstScreenJs = Math.round(bundle / 1000);
} finally { await browser.close(); stop(); }

const load = Math.max(loadBefore, loadavg()[0]), busy = load > CORES;
if (busy) console.error(`The computer is busy (load ${load.toFixed(1)} on ${CORES} cores): CPU and load times are not reliable${arg('check') ? ' and are not compared' : ''}.`);
console.log(JSON.stringify(result, null, 2));
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(result, null, 2));
const stored = arg('check');
if (stored && existsSync(stored)) {
  const base = JSON.parse(readFileSync(stored, 'utf8'))[CPU > 1 ? 'phone' : 'desktop'], bad = [];
  // Worse by more than the slack AND by more than `floor`: a 3 ms frame that takes 3.5 ms is noise, not a regression.
  const worse = (label, now, was, slack = 1.2, floor = 0) => { if (was && now > was * slack && now - was > floor) bad.push(`${label}: ${now} is more than ${Math.round((slack - 1) * 100)}% above ${was}`); };
  worse('first-screen JS (kB)', result.firstScreenJs, base.firstScreenJs, 1.05);
  if (!busy) worse('longest load task (ms)', result.load.longest, base.longest, 1.2, 100);
  for (const n of GUESTS) { const b = base.guests?.[n], r = result.guests[n]; if (b && r) { worse(`${n} guests: draws`, r.draws, b.draws); worse(`${n} guests: triangles (k)`, r.triangles, b.triangles); if (!busy) worse(`${n} guests: CPU p50 (ms)`, r.cpuP50, b.cpuP50, 1.5, 2); } }
  if (bad.length) { console.error(`Worse than ${stored}:\n- ${bad.join('\n- ')}`); process.exit(1); }
}
