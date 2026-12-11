import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { createApp, type App } from '../server/app';
import { openDb, type Db } from '../server/db';
import { OUTFITS } from '../src/models/look';
import { WEAR, freeFirst, has } from '../src/game/wear';
import { GOALS, HOBBIES, HOBBY_GROUPS, MAX_GOALS, cityUk, normalizePassport, normalizeProfileDetails, passportReady } from '../src/models/profile';

type Any = any; // eslint-disable-line
let app: App, db: Db, server: Server, base = '';
before(async () => {
  db = await openDb(''); app = createApp(db, { limits: false });
  server = createServer((q, r) => void app.http(q, r));
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { app.close(); server.closeAllConnections(); server.close(); await db.close(); });

async function player() {
  let cookie = '';
  const post = async (path: string, data: object = {}): Promise<Any> => {
    const r = await fetch(`http://${base}/api/${path}`, { method: 'POST', headers: { cookie }, body: JSON.stringify(data) });
    cookie = r.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    const j = await r.json() as Any; if (!r.ok) throw new Error(j.error); return j;
  };
  const free = async (n: string): Promise<Any> => (await fetch(`http://${base}/api/nick-free?n=${encodeURIComponent(n)}`, { headers: { cookie } })).json();
  await post('session');
  return { rpc: (fn: string, args = {}) => post(`rpc/${fn}`, args), free };
}

test('the nickname check says free, taken, or why not', async () => {
  const a = await player(), b = await player();
  await a.rpc('my_profile'); await b.rpc('my_profile');
  assert.deepEqual(await b.free('ВеселаВишня'), { free: true, why: null });
  await a.rpc('set_nick', { nick: 'ВеселаВишня' });
  assert.deepEqual(await b.free('веселавишня'), { free: false, why: 'nick_taken' });
  assert.deepEqual(await a.free('ВеселаВишня'), { free: true, why: null }, 'your own name is free for you');
  assert.equal((await b.free('ab')).why, 'nick_form');
});

test('a passport is checked by the database, and a new profile still owes the welcome', async () => {
  const p = await player(), first = await p.rpc('my_profile');
  assert.equal(first.welcomed, false);
  await assert.rejects(p.rpc('save_passport', { age: 17, city: 'Київ', trait: 'soul' }), /bad_passport_age/);
  await assert.rejects(p.rpc('save_passport', { age: 30, city: '<b>', trait: 'soul' }), /bad_passport_city/);
  await assert.rejects(p.rpc('save_passport', { age: 30, city: 'Київ', trait: 'god' }), /bad_passport_trait/);
  const saved = await p.rpc('save_passport', { age: 30, city: 'Івано-Франківськ', trait: 'joker' });
  assert.deepEqual([saved.age, saved.city, saved.trait], [30, 'Івано-Франківськ', 'joker']);
  assert.equal((await p.rpc('finish_welcome')).welcomed, true);
});

test('paid things come last in every list, and a passport must be whole', () => {
  const list = freeFirst('outfit', OUTFITS.male, []), paid = list.map(([id]) => !has([], `outfit:${id}`));
  assert.ok(paid.indexOf(true) > 0 && !paid.slice(paid.indexOf(true)).includes(false), 'free first, then paid');
  const prices = list.filter(([id]) => WEAR[`outfit:${id}`]).map(([id]) => WEAR[`outfit:${id}`].price);
  assert.deepEqual(prices, [...prices].sort((x, y) => x - y));
  assert.equal(passportReady({ age: 18, city: 'Львів', trait: 'boss' }), true);
  assert.equal(passportReady({ age: 17, city: 'Львів', trait: 'boss' }), false);
  assert.equal(passportReady({ age: 30, city: '', trait: '' }), true);
  assert.deepEqual(normalizePassport({ age: 'x', city: '<script>', trait: 'nope' }), { age: null, city: '', trait: '', place: null });
  assert.equal(normalizePassport({ age: 20, city: 'Буча', place_id: 711350 }).place, 711350);
  assert.equal(normalizePassport({ age: 20, city: '', place_id: 711350 }).place, null, 'a place needs its name');
});

test('a city is kept by id from the list, and an id that is not in the list is refused', async () => {
  const p = await player(); await p.rpc('my_profile');
  const ok = await p.rpc('save_passport', { age: 25, city: 'що завгодно', trait: '', place_id: 711350 });
  assert.deepEqual([ok.city, ok.place_id], ['Буча', 711350], 'the name on file wins over what the browser wrote');
  await assert.rejects(p.rpc('save_passport', { age: 25, city: 'Київ', trait: '', place_id: 999999999 }), /bad_passport_city/);
  const cleared = await p.rpc('save_passport', { age: 25, city: '', trait: '' });
  assert.deepEqual([cleared.city, cleared.place_id], ['', null]);
});

test('only an age is required: city, character, hobbies and goals can be skipped', async () => {
  const p = await player(); await p.rpc('my_profile');
  const saved = await p.rpc('save_passport', { age: 25, city: '', trait: '' });
  assert.deepEqual([saved.age, saved.city, saved.trait, saved.adult], [25, '', '', true]);
  const none = await p.rpc('save_profile_details', { bio: '', hobbies: [], socials: [], share_socials: false });
  assert.deepEqual([none.hobbies, none.goals], [[], []]);
  const some = await p.rpc('save_profile_details', { bio: '', hobbies: ['dice', 'wine'], socials: [], share_socials: false, goals: ['friends', 'dating'] });
  assert.deepEqual([some.hobbies, some.goals], [['dice', 'wine'], ['friends', 'dating']]);
  await assert.rejects(p.rpc('save_profile_details', { bio: '', hobbies: [], socials: [], share_socials: false, goals: ['friends', 'company', 'talk'] }), /bad_profile_goals/);
  await assert.rejects(p.rpc('save_profile_details', { bio: '', hobbies: [], socials: [], share_socials: false, goals: ['money'] }), /bad_profile_goals/);
});

test('hobbies come in titled groups, every id is unique, and the client and the database agree on the list', async () => {
  assert.ok(HOBBY_GROUPS.length >= 4 && HOBBY_GROUPS.every(([title, list]) => title && list.length > 0));
  const ids = HOBBIES.map(([id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  const p = await player(); await p.rpc('my_profile');
  for (let i = 0; i < ids.length; i += 5) await p.rpc('save_profile_details', { bio: '', hobbies: ids.slice(i, i + 5), socials: [], share_socials: false });
  assert.deepEqual(normalizeProfileDetails({ goals: GOALS.map(([id]) => id), hobbies: ['nope', 'dice'] }).goals.length, MAX_GOALS);
});

test('a city seen from an address is matched to the list, in English or Ukrainian', () => {
  assert.equal(cityUk('Kyiv'), 'Київ');
  assert.equal(cityUk('Dnipro'), 'Дніпро');
  assert.equal(cityUk('  львів '), 'Львів');
  assert.equal(cityUk('Warsaw'), '');
  assert.equal(cityUk(undefined), '');
});
