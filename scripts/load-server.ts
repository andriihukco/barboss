/** The real game server for the load test, in a process of its own so that its CPU and memory can be read alone. Talks to scripts/loadtest.ts over IPC. */
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../server/app';
import { openDb } from '../server/db';

const db = await openDb(''), app = createApp(db, { adminPassword: 'load-only', limits: false });
const server = createServer((q, r) => void app.http(q, r).then((ok) => { if (!ok) { r.statusCode = 404; r.end(); } }));
server.on('upgrade', (q, s, h) => { if (!app.upgrade(q, s, h)) s.destroy(); });
const lag = monitorEventLoopDelay({ resolution: 5 }); lag.enable();
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
process.send?.({ port: (server.address() as AddressInfo).port });
process.on('message', (m: { ask?: string }) => {
  if (m.ask !== 'stats') return;
  const h = app.halls, cpu = process.cpuUsage(), mem = process.memoryUsage();
  process.send?.({ stats: { cpuUser: cpu.user / 1000, cpuSystem: cpu.system / 1000, rss: mem.rss, heap: mem.heapUsed, lagMean: lag.mean / 1e6, lagP99: lag.percentile(99) / 1e6, lagMax: lag.max / 1e6, sent: h.sent, received: h.received, ticks: h.ticks, tickMs: h.tickMs, tickMax: h.tickMax, halls: h.list().length, people: h.list().reduce((a, x) => a + x.people, 0) } });
  lag.reset();
});
