import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { WebSocket } from 'ws';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { LIB_BASE, facts, sniffAudio } from '../server/library';
import { isSynced, linesOf, parseLrc, plainRows, spread, toLrc } from '../src/game/lrc';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb('');
  app = createApp(db, { adminPassword: 'test-only', adminPin: 'ab12', limits: false, testMoney: true });
  server = createServer((q, r) => void app.http(q, r).then((ok) => { if (!ok) { r.statusCode = 404; r.end(); } }));
  server.on('upgrade', (q, socket, head) => { if (!app.upgrade(q, socket, head)) socket.destroy(); });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

class Browser {
  cookie = '';
  async raw(path: string, init: RequestInit = {}) {
    const r = await fetch(`http://${base}${path}`, { ...init, headers: { cookie: this.cookie, ...(init.headers as object) } }), set = r.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    return r;
  }
  async post(path: string, data: unknown = {}): Promise<Any> { const r = await this.raw(`/api/${path}`, { method: 'POST', body: data instanceof Buffer ? data : JSON.stringify(data) }), j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j; }
  async get(path: string): Promise<Any> { const r = await this.raw(`/api/${path}`), j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j; }
  rpc(fn: string, args = {}) { return this.post(`rpc/${fn}`, args); }
}
const mp3 = () => Buffer.concat([Buffer.from('ID3'), Buffer.alloc(2000, 7)]);

test('lyrics: stamps, plain rows and the even spread', () => {
  const lrc = '[00:10.50]Перший\n[00:20.00]Другий\n[01:05.25]Третій\n[01:30.00]Четвертий';
  assert.equal(isSynced(lrc), true);
  assert.deepEqual(parseLrc(lrc).map((l) => l.t), [10.5, 20, 65.25, 90]);
  assert.equal(toLrc(parseLrc(lrc)), '[00:10.50]Перший\n[00:20.00]Другий\n[01:05.25]Третій\n[01:30.00]Четвертий');
  assert.equal(isSynced('просто\nтекст'), false);
  assert.deepEqual(plainRows('[Приспів]\n  а \n\nб'), ['а', 'б'], 'section marks and blanks are dropped');
  assert.deepEqual(spread(['a', 'b', 'c', 'd'], 100).map((l) => l.t), [0, 25, 50, 75]);
  assert.equal(linesOf('а\nб', 10).synced, false);
  assert.equal(linesOf('', 10).lines.length, 0);
});

test('files are told apart by their bytes, not their names', () => {
  assert.equal(sniffAudio(mp3()), 'audio/mpeg');
  assert.equal(sniffAudio(Buffer.concat([Buffer.from('OggS'), Buffer.alloc(40)])), 'audio/ogg');
  assert.equal(sniffAudio(Buffer.concat([Buffer.alloc(4), Buffer.from('ftypM4A '), Buffer.alloc(20)])), 'audio/mp4');
  assert.equal(sniffAudio(Buffer.from('<html><script>alert(1)</script></html>')), null);
  assert.equal(sniffAudio(Buffer.alloc(4)), null);
  assert.equal(facts({ title: '  ' }), null);
  assert.equal(facts({ title: 'Пісня', year: 1850 })!.year, null);
  assert.equal(facts({ title: 'Пісня', for_karaoke: 'false' })!.for_karaoke, false);
});

test('the library: an admin uploads, players list, hear and sing it, and order it', async () => {
  const guest = new Browser(); await guest.post('session'); await guest.rpc('my_profile');
  const admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  await assert.rejects(() => guest.get('admin/library'), /not_admin/, 'players cannot see the admin list');
  const q = new URLSearchParams({ title: 'Ніч яка місячна', artist: 'Народна', year: '1900', country: 'Україна', category: 'Фольк', duration: '95' });
  await assert.rejects(() => admin.post(`admin/library/upload?${q}`, Buffer.from('not audio at all, just text')), /bad_audio/);
  const { id } = await admin.post(`admin/library/upload?${q}`, mp3());
  assert.ok(id > 0);
  assert.equal((await admin.get('admin/library')).length, 1);
  assert.equal((await guest.get('library'))[0].title, 'Ніч яка місячна');
  assert.equal(typeof (await guest.get('library'))[0].id, 'number', 'ids are numbers, so 100000 + id stays a number');
  assert.equal(typeof (await admin.get('admin/library'))[0].id, 'number');

  const lrc = '[00:01.00]а\n[00:02.00]б\n[00:03.00]в\n[00:04.00]г';
  await admin.post('admin/library/update', { id, title: 'Ніч яка місячна', artist: 'Народна', year: 1900, country: 'Україна', category: 'Фольк', lyrics: lrc });
  const words = await guest.get(`library/${id}/lyrics`);
  assert.equal(words.synced, true); assert.equal(words.lines.length, 4);

  const whole = await guest.raw(`/api/library/${id}/audio`);
  assert.equal(whole.status, 200); assert.equal(whole.headers.get('content-type'), 'audio/mpeg'); assert.equal((await whole.arrayBuffer()).byteLength, 2003);
  const part = await guest.raw(`/api/library/${id}/audio`, { headers: { range: 'bytes=10-19' } });
  assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), 'bytes 10-19/2003'); assert.equal((await part.arrayBuffer()).byteLength, 10);
  assert.equal((await new Browser().raw(`/api/library/${id}/audio`)).status, 401, 'no stranger gets the file');

  // In the hall, the song is paid like a hit and joins the playlist with its own file.
  const ws = new WebSocket(`ws://${base}/ws`, { headers: { cookie: guest.cookie } }), got: Any[] = [];
  ws.on('message', (d) => got.push(JSON.parse(String(d))));
  await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
  ws.send(JSON.stringify({ a: { name: 'x' } }));
  for (let i = 0; i < 400 && !got.some((m) => m.t === 'j'); i++) await new Promise((r) => setTimeout(r, 10));
  await guest.rpc('order_song', { hit: LIB_BASE + id });
  for (let i = 0; i < 100 && !got.some((m) => m.t === 'j' && m.now?.src === 'paid'); i++) await new Promise((r) => setTimeout(r, 10));
  const playing = got.filter((m) => m.t === 'j').at(-1).now;
  assert.equal(playing.src, 'paid'); assert.equal(playing.url, `/api/library/${id}/audio`); assert.equal(playing.title, 'Ніч яка місячна');
  ws.close();
  await assert.rejects(() => guest.rpc('order_song', { hit: LIB_BASE + id + 99 }), /song_gone/);

  // Switched off, a song leaves the players' lists and cannot be ordered.
  await admin.post('admin/library/update', { id, title: 'Ніч яка місячна', enabled: false });
  assert.equal((await guest.get('library')).length, 0);
  await assert.rejects(() => guest.rpc('order_song', { hit: LIB_BASE + id }), /song_gone/);
  await admin.post('admin/library/delete', { id });
  assert.equal((await admin.get('admin/library')).length, 0);
});

test('the music machine plays the library when nobody has paid', async () => {
  const { Playlist } = await import('../server/songs');
  const p = new Playlist(() => 0.99); p.library = () => [{ id: 'lib-1', title: 'Своя', artist: 'Ми', url: '/api/library/1/audio', duration: 100 }];
  p.tick(0);
  assert.equal(p.now!.track.key, 'lib-1');
  assert.equal(p.now!.track.url, '/api/library/1/audio');
});

test('the bar playlist: the admin\'s list plays in order, one song loops, paid songs still cut in', async () => {
  const { Playlist } = await import('../server/songs');
  const t = (n: number) => ({ id: `lib-${n}`, title: `s${n}`, artist: '', url: `/api/library/${n}/audio`, duration: 10 });
  const p = new Playlist(); p.library = () => [t(7)];
  let bar: { mode: 'all' | 'list' | 'loop'; tracks: ReturnType<typeof t>[] } = { mode: 'list', tracks: [t(1), t(2), t(3)] }; p.bar = () => bar;
  const titles: string[] = [];
  for (let i = 0; i < 4; i++) { p.tick(p.now?.end ?? 0); titles.push(p.now!.track.title); }
  assert.deepEqual(titles, ['s1', 's2', 's3', 's1']);
  p.add({ id: 9, uid: 'u', by: 'u', hit: 1, title: 'paid', artist: '', apple: 1 }, p.now!.start + 1);
  assert.equal(p.now!.track.src, 'paid', 'money beats the bar playlist');
  bar = { mode: 'loop', tracks: [t(5)] };
  p.tick(p.now!.end); const a = p.now!.track.key; p.tick(p.now!.end);
  assert.equal(p.now!.track.title, 's5'); assert.notEqual(p.now!.track.key, a, 'each repeat is a new play, so browsers start it again');
  bar = { mode: 'all', tracks: [] }; assert.ok(p.restart(p.now!.start + 1)); assert.equal(p.now!.track.title, 's7', 'back to the library shuffle');
});

test('the bar playlist API: only admins, a list needs a song, the choice is kept', async () => {
  const guest = new Browser(); await guest.post('session'); await guest.rpc('my_profile');
  const admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  assert.deepEqual(await admin.get('admin/library/playlist'), { mode: 'all', songs: [], playlist: null, playing: true, volume: 100 });
  await assert.rejects(() => guest.post('admin/library/playlist', { mode: 'all', songs: [] }), /not_admin/);
  await assert.rejects(() => admin.post('admin/library/playlist', { mode: 'list', songs: [] }), /bad_playlist/);
  const q = new URLSearchParams({ title: 'Своя', duration: '60' }), { id } = await admin.post(`admin/library/upload?${q}`, mp3());
  assert.deepEqual(await admin.post('admin/library/playlist', { mode: 'loop', songs: [id, 999] }), { mode: 'loop', songs: [id], playlist: null, playing: true, volume: 100 });
  assert.equal(app.halls.bar.mode, 'loop'); assert.equal(app.halls.bar.tracks[0].title, 'Своя');
  await admin.post('admin/library/delete', { id });
  assert.equal(app.halls.bar.mode, 'all', 'a deleted song leaves the shuffle playing');
  await admin.post('admin/library/playlist', { mode: 'all', songs: [] });
});

test('playlists: the admin makes, orders and removes them; players see only songs they may use; the bar can follow one', async () => {
  const guest = new Browser(); await guest.post('session'); await guest.rpc('my_profile');
  const admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  const up = async (title: string) => (await admin.post(`admin/library/upload?${new URLSearchParams({ title, duration: '40' })}`, mp3())).id as number;
  const a = await up('Щедрик'), b = await up('Добрий вечір');
  await assert.rejects(() => guest.post('admin/library/playlists/save', { name: 'x', songs: [] }), /not_admin/);
  await assert.rejects(() => admin.post('admin/library/playlists/save', { name: ' ', songs: [a] }), /bad_playlist/);
  const { id: xmas } = await admin.post('admin/library/playlists/save', { name: 'Різдво', songs: [b, a, b] });
  const { id: chill } = await admin.post('admin/library/playlists/save', { name: 'Спокійне', songs: [a] });
  assert.deepEqual((await admin.get('admin/library/playlists')).map((p: Any) => [p.name, p.songs]), [['Різдво', [b, a]], ['Спокійне', [a]]]);
  await admin.post('admin/library/playlists/order', { ids: [chill, xmas] });
  assert.deepEqual((await guest.get('library/playlists')).map((p: Any) => p.name), ['Спокійне', 'Різдво'], 'the admin\'s order, pinned');
  // A switched-off song leaves the playlist players see; a playlist left empty is not shown.
  await admin.post('admin/library/update', { id: a, title: 'Щедрик', enabled: false });
  assert.deepEqual((await guest.get('library/playlists')).map((p: Any) => [p.name, p.songs]), [['Різдво', [b]]]);
  await admin.post('admin/library/update', { id: a, title: 'Щедрик', enabled: true });
  // The bar follows a playlist in its order; deleting the playlist falls back to the shuffle.
  await assert.rejects(() => admin.post('admin/library/playlist', { mode: 'playlist', playlist: null }), /bad_playlist/);
  await admin.post('admin/library/playlist', { mode: 'playlist', playlist: xmas });
  assert.equal(app.halls.bar.mode, 'list'); assert.deepEqual(app.halls.bar.tracks.map((t: Any) => t.title), ['Добрий вечір', 'Щедрик']);
  await admin.post('admin/library/playlists/delete', { id: xmas });
  assert.equal(app.halls.bar.mode, 'all');
  await admin.post('admin/library/playlists/delete', { id: chill });
  await admin.post('admin/library/playlist', { mode: 'all', songs: [] });
  await admin.post('admin/library/delete', { id: a }); await admin.post('admin/library/delete', { id: b });
});

test('the built-in hits are gone: only library songs can be ordered', async () => {
  const guest = new Browser(); await guest.post('session'); await guest.rpc('my_profile');
  await assert.rejects(() => guest.rpc('order_song', { hit: 1 }), /song_gone/);
  await assert.rejects(() => guest.rpc('order_song', { hit: 101 }), /song_gone/);
});

test('the hall switches: music off is silence until somebody pays, volume reaches every browser, skip moves the bar on but never a paid song', async () => {
  const { Playlist } = await import('../server/songs');
  const t = (n: number) => ({ id: `lib-${n}`, title: `s${n}`, artist: '', url: `/api/library/${n}/audio`, duration: 10 });
  let bar = { mode: 'list' as const, tracks: [t(1), t(2)], playing: true, volume: 40 };
  const p = new Playlist(); p.bar = () => bar;
  p.tick(0); assert.equal(p.now!.track.title, 's1'); assert.equal(p.view(0, 'u').vol, 0.4);
  assert.ok(p.skip(1)); assert.equal(p.now!.track.title, 's2', 'skip plays the next of the list');
  bar = { ...bar, playing: false }; assert.ok(p.restart(2)); assert.equal(p.now, null); assert.equal(p.view(2, 'u').barOn, false);
  p.add({ id: 9, uid: 'u', by: 'u', hit: 1, title: 'paid', artist: '', apple: 1 }, 3);
  assert.equal(p.now!.track.src, 'paid', 'a paid song plays even with the bar music off');
  assert.equal(p.skip(4), false, 'a paid song is never skipped');
  p.tick(p.now!.end); assert.equal(p.now, null, 'back to silence after it');
});

test('the hall switches API: a partial change keeps the rest, bad values are refused, the in-game admin may use it', async () => {
  const admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  assert.deepEqual(await admin.post('admin/library/playlist', { volume: 30 }), { mode: 'all', songs: [], playlist: null, playing: true, volume: 30 });
  assert.deepEqual(await admin.post('admin/library/playlist', { playing: false }), { mode: 'all', songs: [], playlist: null, playing: false, volume: 30 });
  assert.equal(app.halls.bar.volume, 30); assert.equal(app.halls.bar.playing, false);
  await assert.rejects(() => admin.post('admin/library/playlist', { volume: 101 }), /bad_playlist/);
  await assert.rejects(() => admin.post('admin/library/playlist', { playing: 'yes' }), /bad_playlist/);
  assert.equal(typeof (await admin.post('admin/library/skip')).halls, 'number');
  const guest = new Browser(); await guest.post('session'); await guest.rpc('my_profile');
  await assert.rejects(() => guest.post('admin/library/skip'), /not_admin/);
  await admin.post('admin/library/playlist', { playing: true, volume: 100 });
});

test('several players at once: block, make admin, remove', async () => {
  const admin = new Browser(); await admin.post('admin/login', { password: 'test-only' });
  const people: Browser[] = []; for (let i = 0; i < 3; i++) { const b = new Browser(); await b.post('session'); await b.rpc('my_profile'); people.push(b); }
  const list = (await admin.rpc('admin_people', { search: '', kind: 'all', page: 0 })).rows as Any[];
  const ids = list.filter((p) => !p.is_admin).slice(0, 3).map((p) => p.id as string);
  assert.equal(ids.length, 3);
  assert.equal(await admin.rpc('admin_people_bulk', { ids, action: 'block' }), 3);
  assert.equal(((await admin.rpc('admin_people', { search: '', kind: 'blocked', page: 0 })).rows as Any[]).length, 3);
  assert.equal(await admin.rpc('admin_people_bulk', { ids, action: 'unblock' }), 3);
  assert.equal(await admin.rpc('admin_people_bulk', { ids: ids.slice(0, 2), action: 'admin' }), 2);
  assert.equal(await admin.rpc('admin_people_bulk', { ids, action: 'remove' }), 1, 'admins are never removed in bulk');
  await assert.rejects(() => admin.rpc('admin_people_bulk', { ids, action: 'nuke' }), /bad_role/);
  await assert.rejects(() => people[0].rpc('admin_people_bulk', { ids, action: 'block' }), /not_admin/);
});
