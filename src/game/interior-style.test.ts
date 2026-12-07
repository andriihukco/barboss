import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DEFAULT_INTERIOR_CONFIG, sanitizeInteriorConfig } from './interior-style';
import { DEFAULT_LAYOUTS } from './floor-designs';
import { buildPlan, layoutProblems, sanitizeLayout } from './floor-layout';

test('interior furniture is present in the bundled low-poly source catalog', () => {
  const catalog = JSON.parse(readFileSync(new URL('../../scripts/models.json', import.meta.url), 'utf8')) as { assets: Record<string, unknown> };
  for (const floor of ['upper', 'basement'] as const) for (const prop of DEFAULT_LAYOUTS[floor].props) assert.ok(Object.hasOwn(catalog.assets, prop.model), `${prop.id} references missing model ${prop.model}`);
});

test('the built-in floor plans can be walked and furnished as drawn', () => {
  for (const floor of ['upper', 'basement'] as const) assert.deepEqual(layoutProblems(floor, DEFAULT_LAYOUTS[floor]), [], floor);
});

test('every doorway has wall beside it, so a door never stands in an empty gap', () => {
  for (const floor of ['upper', 'basement'] as const) {
    const plan = buildPlan(floor, DEFAULT_LAYOUTS[floor]);
    for (const door of plan.doors) {
      const side = (k: number) => plan.walls.some((w) => (door.axis === 'x' ? Math.abs(w.z - door.at) < 0.01 && Math.abs(w.x - (door.center + k * 0.9)) < 0.5 : Math.abs(w.x - door.at) < 0.01 && Math.abs(w.z - (door.center + k * 0.9)) < 0.5));
      assert.ok(side(-1) && side(1), `${floor}: doorway at ${door.axis} ${door.at}, ${door.center} has no wall beside it`);
    }
  }
});

test('settings round-trip, and the old version 1 settings get the built-in plans', () => {
  assert.deepEqual(sanitizeInteriorConfig(JSON.parse(JSON.stringify(DEFAULT_INTERIOR_CONFIG))), DEFAULT_INTERIOR_CONFIG);
  const old = sanitizeInteriorConfig({ version: 1, floors: DEFAULT_INTERIOR_CONFIG.floors, furniture: { 'upper-1-3-0': 'armchair' } });
  assert.equal(old.version, 2);
  assert.deepEqual(old.layouts, DEFAULT_LAYOUTS);
});

test('a layout with a bad prop, link or name is refused', () => {
  const ok = JSON.parse(JSON.stringify(DEFAULT_LAYOUTS.upper));
  assert.doesNotThrow(() => sanitizeLayout(ok));
  for (const wrong of [
    { ...ok, props: [{ ...ok.props[0], model: 'bank-vault' }] },
    { ...ok, props: [{ ...ok.props[0], col: 9 }] },
    { ...ok, props: [{ ...ok.props[0], shift: 5 }] },
    { ...ok, links: { '6,0,e': 'door' } },
    { ...ok, links: { '0,0,e': 'wall' } },
    { ...ok, names: { '9,9': 'x' } },
    { ...ok, props: [ok.props[0], ok.props[0]] },
  ]) assert.throws(() => sanitizeLayout(wrong), /bad_interior_settings/);
});

test('problems are found: furniture in a doorway, on a missing wall, and a sealed room', () => {
  const base = JSON.parse(JSON.stringify(DEFAULT_LAYOUTS.upper)), prop = (o: object) => ({ id: 'x1', model: 'armchair', col: 4, row: 1, side: 'c', shift: 0, inward: -1.4, turn: 0, ...o });
  assert.ok(layoutProblems('upper', { ...base, props: [prop({})] }).some((p) => p.includes('заважає проходу в двері')));
  assert.ok(layoutProblems('upper', { ...base, props: [prop({ col: 2, row: 0, side: 'e', inward: 0, shift: 0 })] }).some((p) => p.includes('немає стіни')));
  // The music room's two doors (from the library and from the gallery) walled up.
  const sealed = { ...base, links: Object.fromEntries(Object.entries(base.links).filter(([k]) => k !== '1,2,s' && k !== '1,3,s')) };
  assert.ok(layoutProblems('upper', sealed).some((p) => p.includes('не можна дійти')));
});
