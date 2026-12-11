import assert from 'node:assert/strict';
import test from 'node:test';
import { Halls, type Member } from '../server/halls';

const member = (id: string, onSend?: (text: string) => void): Member => ({
  card: { nick: null, aura: 0, owned: [] },
  id,
  uid: id,
  look: {},
  last: null,
  hall: 0,
  send: onSend ?? (() => undefined),
  budget: 12,
  at: Date.now(),
});

/** Make two members share hall 0 (the default after join). */
function makeHall(cityOn: boolean): { h: Halls; m1: Member; m2: Member; sent: string[] } {
  const sent: string[] = [];
  const h = new Halls();
  h.raidBots = false;
  h.cityOn = cityOn;
  const m1 = member('u1');
  const m2 = member('u2', (t) => sent.push(t));
  h.join(m1);
  h.join(m2);
  return { h, m1, m2, sent };
}

test('cityOn=false: floor:city messages are dropped, no broadcast to peers', () => {
  const { h, m1, sent } = makeHall(false);
  h.receive(m1, JSON.stringify({ t: 's', x: 1, z: 1, tx: 1, tz: 1, yaw: 0, h: 0, floor: 'city', pose: 'away', held: '' }));
  const cityMsgs = sent.filter((s) => { try { const p = JSON.parse(s) as { t: string; floor?: string }; return p.t === 's' && p.floor === 'city'; } catch { return false; } });
  assert.equal(cityMsgs.length, 0, 'no broadcast when cityOn is false');
});

test('cityOn=true: floor:city is accepted and broadcast with pose=away', () => {
  const { h, m1, sent } = makeHall(true);
  h.receive(m1, JSON.stringify({ t: 's', x: 2, z: 3, tx: 2, tz: 3, yaw: 0, h: 0, floor: 'city', pose: 'away', held: '' }));
  const cityMsgs = sent.filter((s) => { try { const p = JSON.parse(s) as { t: string }; return p.t === 's'; } catch { return false; } });
  assert.ok(cityMsgs.length > 0, 'broadcast sent when cityOn is true');
  const msg = JSON.parse(cityMsgs[0]) as { pose: string };
  assert.equal(msg.pose, 'away', 'city player is broadcast with pose=away so peers hide them');
});

test('cityOn=true: floor:city transition does not count as an achievements floor change', () => {
  let actions: string[] = [];
  const h = new Halls();
  h.raidBots = false;
  h.cityOn = true;
  h.onAct = (_uid, name) => { actions.push(name); };
  const m1 = member('u1');
  h.join(m1);

  // First send ground so "was" is populated
  h.receive(m1, JSON.stringify({ t: 's', x: 0, z: 0, tx: 0, tz: 0, yaw: 0, h: 0, floor: 'ground', pose: 'idle', held: '' }), Date.now());
  actions = [];

  // Then send city floor well past the 60 s gate
  h.receive(m1, JSON.stringify({ t: 's', x: 0, z: 0, tx: 0, tz: 0, yaw: 0, h: 0, floor: 'city', pose: 'away', held: '' }), Date.now() + 70_000);

  assert.ok(!actions.some((a) => a.startsWith('floor_')), 'city floor transition must not fire a floor_ achievement');
});
