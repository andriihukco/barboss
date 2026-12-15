// Films the loop behind the loading screen from the game itself: the hall with busy guests and no advertising boards, for a wide and a tall screen.
// Build first (VITE_APP_ENV=staging npm run build, with public/models.pack in place); needs ffmpeg and cwebp.
// Usage: node scripts/loading-loop.mjs <work folder> [still]   "still" only takes one picture of each view; without it public/ gets the new files.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const out = process.argv[2], still = process.argv[3] === 'still', PORT = 3461, FPS = 24, LOOP = 6, BLEND = 0.5; // seconds; the end melts into the start
if (!out) { console.error('Usage: node scripts/loading-loop.mjs <work folder> [still]'); process.exit(2); }
const VIEWS = {
  wide: { w: 1280, h: 720, fov: 46, at: [-2.2, 1.7, 4.5], to: [0.45, 0.75, -1.6] },
  tall: { w: 540, h: 960, fov: 62, at: [0.05, 1.75, 3.9], to: [0.05, 0.55, -1] },
};
const server = spawn('node', ['build/server.js'], { env: { ...process.env, PORT: String(PORT), DATABASE_URL: '', APP_ENV: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => server.kill());
await new Promise((ok) => server.stdout.on('data', (d) => String(d).includes(String(PORT)) && ok()));
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
for (const [name, v] of Object.entries(VIEWS)) {
  const page = await (await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', (e) => console.error(e.message));
  await page.addInitScript(() => localStorage.setItem('bb-graphics', 'high'));
  await page.route('**/api/theme', (r) => r.fulfill({ json: { christmas: false } })); // the picture serves the whole year
  await page.goto(`http://127.0.0.1:${PORT}/`); await page.waitForFunction(() => !document.getElementById('poster'), null, { timeout: 60000 });
  await page.evaluate((v) => {
    const PI = Math.PI, e = window.__engine.current, crowd = e.crowd;
    // Who does what: x, z, where they look, what they do (a>b: changes halfway), seat (none: standing), drink.
    const roles = [
      // At the bar.
      [0.5, -2.2, PI, 'drink', 'bar', 'mojito'], [1.5, -2.2, PI - 0.7, 'talk', 'bar'], [2.5, -2.2, PI + 0.9, 'laugh', 'bar'], [-0.6, -2.2, PI, 'drink', 'bar', 'beer'], [-1.6, -2.2, PI + 0.6, 'talk', 'bar'], [-2.6, -2.2, PI - 0.6, 'clap', 'bar'],
      // In the armchairs, facing us.
      [-0.9, 1.8, 0, 'drink', 'table', 'beer'], [0.9, 1.8, 0, 'wave>laugh', 'table'], [2.4, 1.8, 0, 'clap', 'table'], [-3.5, 0.2, 0.9, 'wave'],
      // Dancing between the tables.
      [0.05, 0.75, 0.1, 'dance>cheer'], [-0.75, 0.55, 0.3, 'cheer>dance'], [0.95, 0.65, -0.3, 'clap>dance'], [3.5, 0.3, -0.8, 'dance'], [-2.5, 1.8, 0, 'talk>cheer', 'table'],
    ];
    e.renderer.setAnimationLoop(null);
    crowd.size = roles.length + 1; crowd.rush = true;
    for (let i = 0; i <= roles.length; i++) { crowd.spawnIn = 0; crowd.update(0.01, e.camera.position); }
    const cast = [...crowd.sims.values()].filter((s) => !crowd.isKeeper(s.id)), seats = [];
    for (let k; (k = crowd.freeSeat()); seats.push(k)) crowd.claimed.set(`film${seats.length}`, k);
    for (const s of cast) if (s.seat) seats.push(s.seat);
    for (const s of crowd.claimed.values()) seats.push(s);
    roles.forEach(([x, z, yaw, pose, kind, drink], i) => {
      const s = cast[i], seat = kind && seats.find((c) => Math.hypot(c.x - x, c.z - z) < 0.25);
      s.stop(); s.place({ x: seat?.x ?? x, z: seat?.z ?? z }, yaw);
      if (seat) { s.sit(seat); s.yaw = yaw; s.place(seat, yaw); }
      if (drink) s.hold(drink);
      s.act(pose.split('>')[0], 1e6);
    });
    const walker = cast.at(-1), path = [{ x: 4.9, z: -1.2 }, { x: -6, z: -1.2 }]; // one more guest walks past the bar
    const keeper = crowd.keepers[0]; keeper.place({ x: 0, z: -3.6 }, 0); keeper.act('mix', 1e6);
    e.player.holder.visible = false;
    for (const m of e.stage.room.adMeshes) m.visible = false; // no advertising, the big screen over the stage too
    e.scene.traverse((o) => { if (Math.abs(o.position.x - 0.5) < 0.01 && Math.abs(o.position.y - 2.8) < 0.01 && o.position.z < -4.5) o.visible = false; }); // the sign over the bar: the screen's own logo hangs there
    e.renderer.setPixelRatio(1); e.renderer.setSize(v.w, v.h);
    const cam = e.camera.clone(); cam.fov = v.fov; cam.aspect = v.w / v.h; cam.position.set(...v.at); cam.lookAt(...v.to); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    window.__pose = (half) => roles.forEach((r, i) => { const p = r[3].split('>')[half]; if (p) cast[i].act(p, 1e6); });
    window.__start = () => { walker.stop(); walker.place(path[0], -Math.PI / 2); walker.stroll(path.slice(1)); };
    window.__shoot = (dt) => {
      for (const s of [...cast, keeper]) { s.update(dt, 0); s.person.group.visible = true; s.holder.traverse((o) => { if (o.isSprite) o.visible = false; }); }
      e.renderer.shadowMap.needsUpdate = true; e.renderer.setRenderTarget(null); e.renderer.render(e.scene, cam);
      return e.renderer.domElement.toDataURL('image/png');
    };
    for (let i = 0; i < 60; i++) window.__shoot(1 / 24);
    window.__start();
    return cast.length;
  }, v).then((n) => console.log(name, n, 'guests'));
  const dir = `${out}/${name}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const frames = still ? 1 : Math.round(FPS * (LOOP + BLEND));
  for (let i = 0; i < frames; i++) {
    if (i === FPS * LOOP / 2) await page.evaluate(() => window.__pose(1)); else if (i === FPS * (LOOP - 1)) await page.evaluate(() => window.__pose(0)); // back in the first pose before the loop closes
    writeFileSync(`${dir}/${String(i).padStart(4, '0')}.png`, Buffer.from((await page.evaluate((d) => window.__shoot(d), 1 / FPS)).split(',')[1], 'base64'));
  }
  await page.close();
  if (still) continue;
  // The last half second melts into the first, so the loop has no seam; then a silent H.264 film every phone can play, and its first picture.
  const cut = `[0:v]split[a][b];[a]trim=0:${LOOP},setpts=PTS-STARTPTS[m];[b]trim=${LOOP}:${LOOP + BLEND},setpts=PTS-STARTPTS,format=yuva444p,fade=t=out:st=0:d=${BLEND}:alpha=1[t];[m][t]overlay=eof_action=pass,format=yuv420p[v]`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%04d.png`, '-filter_complex', cut, '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'animation', '-crf', name === 'wide' ? '34' : '33', '-movflags', '+faststart', `public/loading-${name}.mp4`]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `public/loading-${name}.mp4`, '-frames:v', '1', `${dir}/first.png`]);
  execFileSync('cwebp', ['-quiet', '-q', '62', '-m', '6', `${dir}/first.png`, '-o', `public/loading-${name}.webp`]);
}
await browser.close();
process.exit(0);
