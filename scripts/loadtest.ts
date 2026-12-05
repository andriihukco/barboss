/**
 * Repeatable load test: starts the real server in its own process (scripts/load-server.ts, in-memory Postgres), connects N bots over WebSocket,
 * and reports what the server costs. Usage: npx tsx scripts/loadtest.ts 100 200 1000 [seconds-per-phase]
 * Phases per size: join (bots arrive), quiet (30% walk, the rest idle: a normal evening), busy (everybody walks all the time: far worse than real life).
 * The database here is a single in-process Postgres, so only the quiet and busy phases say anything about the game server; joining is dominated by it.
 */
import { fork } from 'node:child_process';
import { WebSocket } from 'ws';

interface Stats { cpuUser: number; cpuSystem: number; rss: number; heap: number; lagMean: number; lagP99: number; lagMax: number; sent: number; received: number; ticks: number; tickMs: number; tickMax: number; halls: number; people: number }
const sizes = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number), seconds = 20;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const child = fork(new URL('./load-server.ts', import.meta.url).pathname, [], { execArgv: ['--import', 'tsx'], stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
const port = await new Promise<number>((ok) => child.once('message', (m: { port: number }) => ok(m.port)));
const stats = () => new Promise<Stats>((ok) => { const f = (m: { stats?: Stats }) => { if (m.stats) { child.off('message', f); ok(m.stats); } }; child.on('message', f); child.send({ ask: 'stats' }); });

interface Bot { ws: WebSocket; x: number; z: number; walking: boolean; bytes: number; got: number }
let bytes = 0, got = 0;
async function connect(i: number): Promise<Bot> {
  const r = await fetch(`http://127.0.0.1:${port}/api/session`, { method: 'POST', body: '{}' }), cookie = (r.headers.get('set-cookie') ?? '').split(';')[0];
  await fetch(`http://127.0.0.1:${port}/api/rpc/my_profile`, { method: 'POST', headers: { cookie }, body: '{}' });
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { cookie } });
  ws.on('message', (d) => { bytes += (d as Buffer).length; got++; });
  await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
  ws.send(JSON.stringify({ a: { name: `Бот ${i}` } }));
  return { ws, x: 1 + Math.random() * 10, z: 6 + Math.random() * 3, walking: false, bytes: 0, got: 0 };
}
const step = (b: Bot) => { const tx = b.x + (Math.random() - 0.5) * 3, tz = b.z + (Math.random() - 0.5) * 2; b.ws.send(JSON.stringify({ t: 's', x: b.x, z: b.z, tx, tz, yaw: Math.random() * 6, h: 0, pose: 'walk', floor: 'ground' })); b.x = tx; b.z = tz; };

/** Runs a phase and prints what the server did during it. */
async function phase(name: string, bots: Bot[], walkers: (b: Bot, i: number) => boolean): Promise<void> {
  const a = await stats(), t0 = performance.now(); bytes = got = 0;
  const timers = bots.map((b, i) => walkers(b, i) ? setInterval(() => step(b), 300 + Math.random() * 20) : setInterval(() => step(b), 12000));
  await wait(seconds * 1000);
  timers.forEach(clearInterval);
  const z = await stats(), s = (performance.now() - t0) / 1000, cpu = (z.cpuUser + z.cpuSystem - a.cpuUser - a.cpuSystem) / 1000 / s * 100;
  console.log(`  ${name.padEnd(6)} cpu ${cpu.toFixed(0).padStart(3)}% of one core | rss ${(z.rss / 1048576).toFixed(0)} MB | loop lag p99 ${z.lagP99.toFixed(1)} ms max ${z.lagMax.toFixed(1)} ms | tick avg ${((z.tickMs - a.tickMs) / Math.max(1, z.ticks - a.ticks)).toFixed(3)} ms max ${z.tickMax.toFixed(2)} ms | in ${((z.received - a.received) / s).toFixed(0)} msg/s | out ${((z.sent - a.sent) / s).toFixed(0)} msg/s, ${(bytes / s / 1024).toFixed(0)} KB/s | bots got ${(got / s).toFixed(0)} msg/s`);
}

for (const n of sizes) {
  const bots: Bot[] = [], t0 = performance.now(), before = await stats();
  for (let i = 0; i < n; i += 50) bots.push(...await Promise.all(Array.from({ length: Math.min(50, n - i) }, (_, k) => connect(i + k))));
  await wait(500);
  const joined = await stats();
  console.log(`\n${n} players -> ${joined.halls} halls (${joined.people} people), joined in ${((performance.now() - t0) / 1000).toFixed(1)} s, ${((joined.cpuUser + joined.cpuSystem - before.cpuUser - before.cpuSystem) / n).toFixed(1)} ms server CPU per join (includes the test database), rss ${(joined.rss / 1048576).toFixed(0)} MB, heap ${(joined.heap / 1048576).toFixed(0)} MB`);
  await phase('quiet', bots, (_, i) => i % 10 < 3);
  await phase('busy', bots, () => true);
  await Promise.all(bots.map((b) => new Promise((ok) => { b.ws.once('close', ok); b.ws.close(); })));
  await wait(500);
}
child.kill(); process.exit(0);
