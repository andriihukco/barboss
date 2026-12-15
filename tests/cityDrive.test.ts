import assert from 'node:assert/strict';
import test from 'node:test';
import { CAP, CAPS, COOL_S, DASH_S, DRIVES, Dash, pace, topSpeed, turnRate } from '../src/game/cityDrive';
import { VEHICLES, type Kind } from '../src/scene/vehicles';

const run = (d = DRIVES.moto, s = 10, on = {}) => { let v = 0; for (let t = 0; t < s; t += 1 / 60) v = pace(v, 1, topSpeed(d, on), d, 1 / 60); return v; };

test('every vehicle has its own speed in the city, the motorcycle the highest, and reaches it', () => {
  for (const k of Object.keys(VEHICLES) as Kind[]) { const d = DRIVES[k]; assert.ok(d, k); assert.ok(d.kmh / 3.6 > VEHICLES[k].top, `${k} is faster than in the bar's street`); assert.ok(run(d) > (d.kmh / 3.6) * 0.98, k); }
  assert.equal(Math.max(...Object.values(DRIVES).map((d) => d.kmh)), DRIVES.moto.kmh);
});
test('the button, the nitro and the flight work together, never above the limit', () => {
  const d = DRIVES.bicycle, one = topSpeed(d, { nitro: 1 }), two = topSpeed(d, { nitro: 1, dash: true }), three = topSpeed(d, { nitro: 1, dash: true, fly: true });
  assert.ok(topSpeed(d) < topSpeed(d, { dash: true }) && topSpeed(d, { dash: true }) < one && one < two && two < three);
  for (const v of Object.values(DRIVES)) assert.ok(topSpeed(v, { nitro: 1, dash: true, fly: true }) <= CAP);
});
test('each bottle of nitro makes it faster, up to three, and every vehicle feels it', () => {
  for (const [k, d] of Object.entries(DRIVES)) { const [a, b, c] = [1, 2, 3].map((nitro) => topSpeed(d, { nitro })); assert.ok(a < b && b < c && c <= CAPS[3], k); }
  assert.equal(Math.round(topSpeed(DRIVES.moto, { nitro: 3, dash: true, fly: true }) * 3.6), 380);
});
test('back brakes to a stop before it goes backwards, and backwards is slow', () => {
  const d = DRIVES.moto; let v = 30, t = 0; while (v > 0 && t < 5) { v = pace(v, -1, topSpeed(d), d, 1 / 60); t += 1 / 60; assert.ok(v >= 0); }
  assert.ok(t > 1 && t < 2.5, `${t}`); for (let i = 0; i < 300; i++) v = pace(v, -1, topSpeed(d), d, 1 / 60); assert.ok(v < -2 && v >= -3);
  v = 5; for (let i = 0; i < 600; i++) v = pace(v, 0, topSpeed(d), d, 1 / 60); assert.equal(v, 0, 'comes to rest');
});
test('turns are tight when slow and wide when fast', () => { assert.equal(turnRate(3), 2.2); assert.ok(turnRate(30) < 0.8 && turnRate(CAP) >= 0.5); });

test('the button works for its time, then cools down and is full again', () => {
  const d = new Dash(); assert.equal(d.update(0.1, true), 'start'); assert.ok(d.on);
  let t = 0.1; while (d.on && t < 10) { const e = d.update(0.1, true); t += 0.1; if (!d.on) assert.equal(e, 'empty'); }
  assert.ok(Math.abs(t - DASH_S) < 0.25, `${t}`); d.update(0.1, true); assert.equal(d.on, false, 'holding on does not help');
  for (let i = 0; i < COOL_S * 10 + 2; i++) d.update(0.1, false); assert.equal(d.cool, 0); assert.equal(d.charge, 1); assert.equal(d.update(0.1, true), 'start');
  d.update(1, true); const c = d.charge; d.update(0.5, false); assert.equal(d.on, false); assert.ok(d.charge > c && d.charge < 1, 'fills slowly when let go early'); assert.equal(d.cool, 0);
});
