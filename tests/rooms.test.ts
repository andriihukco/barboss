import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { DEFAULT_INTERIOR_CONFIG } from '../src/game/interior-style';
import { DEFAULT_LAYOUTS } from '../src/game/floor-designs';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false });
  server = createServer((q, r) => void app.http(q, r)); server.on('upgrade', (q, s, h) => { if (!app.upgrade(q, s, h)) s.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok)); base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

async function player(nick: string) {
  const res = await fetch(`http://${base}/api/session`, { method: 'POST', body: '{}' }), cookie = res.headers.get('set-cookie')!.split(';')[0], got: Any[] = [];
  const rpc = async (fn: string, args = {}) => { const r = await fetch(`http://${base}/api/rpc/${fn}`, { method: 'POST', headers: { cookie }, body: JSON.stringify(args) }), j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j; };
  await rpc('my_profile'); await rpc('set_nick', { nick });
  const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie } });
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  await new Promise((ok) => ws.once('open', ok)); ws.send('{"a":{}}');
  const wait = async (f: (m: Any) => boolean) => { for (let i = 0; i < 500; i++) { const k = got.findIndex(f); if (k >= 0) return got.splice(k, 1)[0]; await new Promise((r) => setTimeout(r, 10)); } throw new Error(`nothing came: ${f}`); };
  const me = (await wait((m) => m.t === 'hall')).me as string;
  return { rpc, ws, wait, me, got, say: (m: object) => ws.send(JSON.stringify({ t: 'p', ...m })), is: (k: string) => wait((m) => m.t === 'p' && m.is === k) };
}


const layout = { ...DEFAULT_LAYOUTS.upper, props: DEFAULT_LAYOUTS.upper.props.filter((p) => !['pa-speaker', 'back-shelf'].includes(p.model)).slice(0, 40) }, style = DEFAULT_INTERIOR_CONFIG.floors.upper;
const pro = (o: object) => JSON.parse(JSON.stringify(o));

test('a player makes one room, and the server holds the token of a private one', async () => {
  const a = await player('Оксана1');
  assert.equal(await a.rpc('my_room'), null);
  const made = await a.rpc('room_create', { name: '  Моя   кімната ', kind: 'private', layout, style, token_hash: 'forged' }) as Any;
  assert.equal(made.name, 'Моя кімната'); assert.equal(made.private, true); assert.ok(made.token.length >= 30);
  const { rows } = await db.query('select token_hash from public.rooms where id = $1', [made.id]);
  assert.notEqual(rows[0].token_hash, 'forged'); assert.match(String(rows[0].token_hash), /^[0-9a-f]{64}$/);
  await assert.rejects(a.rpc('room_create', { name: 'Друга', kind: 'public', layout, style }), /room_limit/);
  assert.equal(((await a.rpc('my_room')) as Any).token, undefined);
});

test('a room drawing the server cannot accept is refused, and the old one stays', async () => {
  const a = await player('Тарас01');
  await a.rpc('room_create', { name: 'Кімната', kind: 'public', layout, style });
  const chair = { id: 'x1', model: 'bistro-chair', col: 0, row: 0, side: 'c', shift: 0, inward: 0, turn: 0 };
  await assert.rejects(a.rpc('room_save', { layout: pro({ ...layout, props: [{ ...chair, model: 'pa-speaker' }] }), style }), /bad_prop/);
  await assert.rejects(a.rpc('room_save', { layout: pro({ ...layout, props: Array.from({ length: 81 }, (_, i) => ({ ...chair, id: `c${i}` })) }), style }), /too_many_props/);
  await assert.rejects(a.rpc('room_save', { layout: { ...layout, links: {} }, style }), /blocked_room/);
  await assert.rejects(a.rpc('room_save', { layout, style: { ...style, wall: 'red' } }), /bad_interior_settings/);
  await assert.rejects(a.rpc('room_create', { name: 'x', kind: 'public', layout, style }), /bad_room|room_limit/);
  const saved = await a.rpc('room_save', { layout: pro({ ...layout, props: [chair] }), style }) as Any;
  assert.equal(saved.layout.props.length, 1);
});

test('only the owner and the holders of the token get into a private room; a public one is open', async () => {
  const owner = await player('Марія01'), guest = await player('Іван001');
  const made = await owner.rpc('room_create', { name: 'Тут свої', kind: 'private', layout, style }) as Any;
  guest.ws.send(JSON.stringify({ t: 'go', room: made.id }));
  assert.equal((await guest.wait((m) => m.t === 'go')).error, 'no_access');
  await new Promise((r) => setTimeout(r, 1100));
  guest.ws.send(JSON.stringify({ t: 'go', room: made.id, token: 'wrong' }));
  assert.equal((await guest.wait((m) => m.t === 'go')).error, 'no_access');
  await new Promise((r) => setTimeout(r, 1100));
  guest.ws.send(JSON.stringify({ t: 'go', room: made.id, token: made.token }));
  const hall = await guest.wait((m) => m.t === 'hall' && !!m.room);
  assert.equal(hall.room.id, made.id); assert.equal(hall.room.owner !== undefined, true); assert.equal(JSON.stringify(hall).includes('token'), false);
  owner.ws.send(JSON.stringify({ t: 'go', room: made.id }));
  assert.equal((await owner.wait((m) => m.t === 'hall' && !!m.room)).people, 2);
  // A new token shuts the guest out; the owner stays.
  const again = await owner.rpc('room_access', { kind: 'private' }) as Any;
  assert.equal((await guest.wait((m) => m.t === 'go')).error, 'closed');
  assert.ok(again.token && again.token !== made.token);
  // A saved drawing reaches everybody inside.
  await owner.rpc('room_save', { layout, style });
  assert.equal((await owner.wait((m) => m.t === 'room')).room.id, made.id);
  // Deleting the room sends the owner back to the main bar.
  await owner.rpc('room_delete');
  assert.equal((await owner.wait((m) => m.t === 'hall' && !m.room)).hall < 100000, true);
});

test('an unknown or malformed room is refused, and "main" brings a player back', async () => {
  const a = await player('Ганна01');
  a.ws.send(JSON.stringify({ t: 'go', room: 'not-a-room' }));
  assert.equal((await a.wait((m) => m.t === 'go')).error, 'no_room');
  await new Promise((r) => setTimeout(r, 1100));
  a.ws.send(JSON.stringify({ t: 'go', room: '00000000-0000-0000-0000-000000000000' }));
  assert.equal((await a.wait((m) => m.t === 'go')).error, 'no_room');
});

test('a player’s room never takes newcomers of the main bar, and an emptied room frees its hall', async () => {
  const { Halls, ROOM_BASE } = await import('../server/halls');
  const halls = new Halls(), card = { nick: null, aura: 0, owned: [] }, sent: Any[] = [];
  const mk = (id: string) => ({ card, id, uid: id, look: {}, last: null, hall: 0, send: (t: string) => void sent.push(JSON.parse(t)), budget: 12, at: Date.now() });
  const a = mk('a'), b = mk('b');
  halls.findRoom = () => Promise.resolve({ id: '11111111-1111-1111-1111-111111111111', name: 'Кімната', owner: 'a', kind: 'public', tokenHash: null, layout, style });
  halls.join(a); halls.receive(a, JSON.stringify({ t: 'go', room: '11111111-1111-1111-1111-111111111111' }));
  for (let i = 0; i < 100 && a.hall < ROOM_BASE; i++) await new Promise((r) => setTimeout(r, 10));
  assert.ok(a.hall >= ROOM_BASE);
  halls.join(b); assert.ok(b.hall < ROOM_BASE);
  halls.leave(a);
  assert.deepEqual(halls.list().map((h) => h.hall), [b.hall]);
});
