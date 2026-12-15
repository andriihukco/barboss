// Measures the built game in a real browser: draws, triangles, CPU per frame, the longest task while loading, live GPU buffers.
//   npm run build (with VITE_APP_ENV=staging so the test panel exists) and put public/models.pack into dist/, then:
//   node scripts/perf.mjs [--cpu=4] [--guests=0,24,80] [--cycles=0] [--json=file] [--check=scripts/perf.json] [--port=3195]
//   node scripts/perf.mjs --scenario=city [--cpu=4] [--json=file] [--check=scripts/perf.json] [--port=3195]
//     (city build: VITE_CITY_ON=1 VITE_APP_ENV=staging npm run build)
// Every number is the median of the frames over a few seconds. Frames per second are not reported: the browser decides how often it asks for a frame.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism, loadavg } from 'node:os';
import { chromium } from 'playwright';

const arg = (name, fallback) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const CPU = Number(arg('cpu', 1)), GUESTS = arg('guests', '0,24,80').split(',').map(Number), CYCLES = Number(arg('cycles', 0)), PORT = Number(arg('port', 3195)), SECONDS = Number(arg('seconds', 6));
const SCENARIO = arg('scenario', 'bar'); // 'bar' | 'city'
const URL = `http://127.0.0.1:${PORT}`;
// Other work on this computer makes every timing several times slower; draws, triangles and bytes stay the same.
const CORES = availableParallelism(), loadBefore = loadavg()[0];
if (!existsSync('build/server.js') || !existsSync('dist/models.pack')) { console.error('Build first (VITE_APP_ENV=staging npm run build) and copy public/models.pack to dist/'); process.exit(2); }

// City scenario: server needs CITY_ON=1 to accept floor:'city' WebSocket messages.
// OSM_PREBUILT_DIR defaults to server/osm-prebuilt (relative to CWD = worktree root), which holds real Kyiv tiles.
const serverEnv = { ...process.env, PORT: String(PORT), DATABASE_URL: '', APP_ENV: '', RAILWAY_ENVIRONMENT_ID: '' };
if (SCENARIO === 'city') serverEnv.CITY_ON = '1';

const server = spawn('node', ['build/server.js'], { env: serverEnv, stdio: ['ignore', 'pipe', 'pipe'] });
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
  window.requestAnimationFrame = (cb) => raf((t) => { const s = performance.now(), d0 = m.draws, t0 = m.tris; cb(t); const f = m.frames.at(-1), n = { t, ms: performance.now() - s, draws: m.draws - d0, tris: m.tris - t0 };
    // The scene and each instrument of the HUD ask for frames on their own; all that runs in one refresh of the screen is one frame.
    if (f?.t === t) { f.ms += n.ms; f.draws += n.draws; f.tris += n.tris; } else m.frames.push(n); if (m.frames.length > 4000) m.frames.shift(); });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) m.long.push({ at: e.startTime, ms: e.duration }); }).observe({ entryTypes: ['longtask'] });
};

const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0), pct = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0);
const browser = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), result = { cpu: CPU, scenario: SCENARIO, load: {}, guests: {}, cycles: [] };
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

  if (SCENARIO === 'city') {
    // ---- City-ride scenario ------------------------------------------------
    // 0. The bar warms up its other screens in small jobs after the start, and not while the player is in the city. They add buffers that stay, so they finish first.
    const jobs = () => page.evaluate(() => window.__engine?.current?.chores.length ?? 0), waiting = await jobs(), before = await page.evaluate(() => window.__perf.buffers);
    await page.waitForFunction(() => !window.__engine?.current?.chores.length, null, { timeout: 60000 }).catch(() => console.error('The bar did not finish warming up in a minute: buffer numbers are not reliable.'));
    result.warmup = { jobs: waiting, buffers: (await page.evaluate(() => window.__perf.buffers)) - before };
    // 1. Enter city via the engine handle (exposed in staging + dev builds, accessed via the React ref).
    await page.evaluate(() => window.__engine?.current?.enterCityDev());
    // 2. Wait for city mode to be active and the first tiles to load.
    await page.waitForFunction(
      () => { const e = window.__engine?.current; return e && e.cityLoadedTileCount() > 0 && e.cityInflightTileCount() === 0; },
      null, { timeout: 30000 }
    );
    // 3. Record buffers before riding. Tiles reach the GPU some frames after they load, later on a busy computer, so wait until the count stands still;
    //    and leave and come back once first, because the first visit fills caches that stay.
    const settled = async () => { let last = -1, same = 0; for (let i = 0; i < 60 && same < 10; i++) { await page.waitForTimeout(300); const n = await page.evaluate(() => window.__perf.buffers); same = n === last ? same + 1 : 0; last = n; } return last; };
    const loaded = () => page.waitForFunction(() => { const e = window.__engine?.current; return e && e.cityLoadedTileCount() > 0 && e.cityInflightTileCount() === 0; }, null, { timeout: 30000 });
    await settled(); await page.evaluate(() => window.__engine?.current?.exitCity()); await page.waitForTimeout(1000);
    await page.evaluate(() => window.__engine?.current?.enterCityDev()); await loaded();
    const buffersAtEntry = await settled();
    // 4. Hold ArrowUp: inject a keydown on window, same event the game listens on.
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowUp', key: 'ArrowUp', bubbles: true })));
    // 5. Sample frames while riding forward across at least one tile border.
    const sample = async (seconds) => {
      await page.evaluate(() => { window.__perf.frames.length = 0; });
      await page.waitForTimeout(seconds * 1000);
      return page.evaluate(() => window.__perf.frames.slice(-600).map((f) => [f.ms, f.draws, f.tris]));
    };
    const frames = await sample(SECONDS);
    // Release key.
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp', key: 'ArrowUp', bubbles: true })));
    const note = (fs) => ({ cpuP50: +median(fs.map((f) => f[0])).toFixed(1), cpuP95: +pct(fs.map((f) => f[0]), 0.95).toFixed(1), draws: median(fs.map((f) => f[1])), triangles: Math.round(median(fs.map((f) => f[2])) / 1000), frames: fs.length });
    result.city = { ...note(frames), buffers: buffersAtEntry };

    // 6. Memory leak check: exit and re-enter 3 times; buffer count must return to entry baseline.
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.__engine?.current?.exitCity());
      await page.waitForTimeout(1000);
      await page.evaluate(() => window.__engine?.current?.enterCityDev());
      await page.waitForFunction(
        () => { const e = window.__engine?.current; return e && e.cityLoadedTileCount() > 0 && e.cityInflightTileCount() === 0; },
        null, { timeout: 30000 }
      );
      await page.waitForTimeout(500); // let renderer process pending disposes
    }
    result.city.buffersAfterCycles = await settled();

    // 7. Teleport test: ride far, confirm distant tiles are disposed, return, confirm buffers settle.
    await page.evaluate(() => window.__engine?.current?.teleportRider(1000, 0));
    await page.waitForTimeout(2000); // load new tiles; dispose old tiles (Chebyshev > 3)
    const buffersAtFar = await page.evaluate(() => window.__perf.buffers);
    await page.evaluate(() => window.__engine?.current?.teleportRider(0, 0));
    await page.waitForTimeout(2000); // return to origin tiles; dispose far tiles
    const buffersAfterReturn = await settled();
    result.city.teleport = { buffersAtFar, buffersAfterReturn, drift: buffersAfterReturn - buffersAtEntry };

    const bundle = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\.js(\?|$)/.test(e.name)).reduce((a, e) => a + (e.encodedBodySize || 0), 0));
    result.firstScreenJs = Math.round(bundle / 1000);
  } else {
    // ---- Bar scenario (original) -------------------------------------------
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
  }
} finally { await browser.close(); stop(); }

const load = Math.max(loadBefore, loadavg()[0]), busy = load > CORES;
if (busy) console.error(`The computer is busy (load ${load.toFixed(1)} on ${CORES} cores): CPU and load times are not reliable${arg('check') ? ' and are not compared' : ''}.`);
console.log(JSON.stringify(result, null, 2));
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(result, null, 2));
const stored = arg('check');
if (stored && existsSync(stored)) {
  const data = JSON.parse(readFileSync(stored, 'utf8'));
  const bad = [];
  // Worse by more than the slack AND by more than `floor`: a 3 ms frame that takes 3.5 ms is noise, not a regression.
  const worse = (label, now, was, slack = 1.2, floor = 0) => { if (was && now > was * slack && now - was > floor) bad.push(`${label}: ${now} is more than ${Math.round((slack - 1) * 100)}% above ${was}`); };
  if (SCENARIO === 'city') {
    // City gate: p50 < 33 ms at CPU ×4 on phone viewport; 20 % tolerance on draws and triangles.
    const base = data.city?.[CPU > 1 ? 'phone' : 'desktop'];
    if (CPU > 1 && result.city.cpuP50 > 33) bad.push(`city cpuP50: ${result.city.cpuP50} ms > 33 ms hard gate (CPU ×${CPU})`);
    if (base) {
      worse('city draws', result.city.draws, base.draws);
      worse('city triangles (k)', result.city.triangles, base.triangles);
      if (!busy) worse('city CPU p50 (ms)', result.city.cpuP50, base.cpuP50, 1.5, 2);
    }
    // Buffer leak: after 3 enter/exit cycles the count must be within 60 of entry baseline.
    // (Browser-internal WebGL caching adds up to ~25 buffers; a real tile leak would be 100+.)
    if (result.city.buffersAfterCycles !== undefined) {
      const drift = result.city.buffersAfterCycles - result.city.buffers;
      if (drift > 60) bad.push(`city buffer leak: ${drift} extra buffers after 3 enter/exit cycles (baseline ${result.city.buffers})`);
    }
    // Teleport return: buffers must settle back within 60 of entry baseline.
    if (result.city.teleport) {
      const { drift } = result.city.teleport;
      if (Math.abs(drift) > 60) bad.push(`city teleport buffer drift: ${drift} (entry ${result.city.buffers} → return ${result.city.teleport.buffersAfterReturn})`);
    }
  } else {
    const base = data[CPU > 1 ? 'phone' : 'desktop'];
    worse('first-screen JS (kB)', result.firstScreenJs, base.firstScreenJs, 1.05);
    if (!busy) worse('longest load task (ms)', result.load.longest, base.longest, 1.2, 100);
    for (const n of GUESTS) { const b = base.guests?.[n], r = result.guests[n]; if (b && r) { worse(`${n} guests: draws`, r.draws, b.draws); worse(`${n} guests: triangles (k)`, r.triangles, b.triangles); if (!busy) worse(`${n} guests: CPU p50 (ms)`, r.cpuP50, b.cpuP50, 1.5, 2); } }
  }
  if (bad.length) { console.error(`Worse than ${stored}:\n- ${bad.join('\n- ')}`); process.exit(1); }
}
