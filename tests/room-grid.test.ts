import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_GRID, ROOM_GRID, buildPlan, layoutProblems, roomExit, sanitizeLayout } from '../src/game/floor-layout';
import { DEFAULT_LAYOUTS } from '../src/game/floor-designs';
import { STARTER, sanitizeRoom } from '../src/game/room';
import { DEFAULT_INTERIOR_CONFIG } from '../src/game/interior-style';

test('a player room is 5 by 4 cells with no stairwell, and its exit is inside the south wall', () => {
  const plan = buildPlan('upper', STARTER, ROOM_GRID, false);
  assert.equal(plan.rooms.length, 20);
  assert.equal(plan.doors.length, 0);
  assert.ok(plan.walls.every((w) => Math.abs(w.x) <= 7.6 && w.z >= -6.1 && w.z <= 6.1), 'every wall is inside the 15 by 12 m room');
  assert.deepEqual(plan.entry, roomExit(ROOM_GRID));
  assert.deepEqual(layoutProblems('upper', STARTER, ROOM_GRID, false), []);
});

test('the admin floors are drawn exactly as before', () => {
  for (const id of ['upper', 'basement'] as const) {
    const plan = buildPlan(id, DEFAULT_LAYOUTS[id]);
    assert.equal(plan.rooms.length, ADMIN_GRID.cols * ADMIN_GRID.rows);
    assert.ok(plan.doors.some((d) => d.axis === 'x' && d.center === 0 && d.at === ADMIN_GRID.z0), 'the stairwell door is there');
  }
});

test('a drawing for the old, larger grid is refused as a room, and a wall drawn across the exit is caught', () => {
  assert.throws(() => sanitizeLayout({ ...STARTER, props: [{ id: 'a', model: 'armchair', col: 5, row: 0, side: 'c', shift: 0, inward: 0, turn: 0 }] }, ROOM_GRID), /bad_interior_settings/);
  assert.throws(() => sanitizeLayout({ ...STARTER, links: { '4,0,e': 'open' } }, ROOM_GRID), /bad_interior_settings/);
  assert.throws(() => sanitizeRoom(DEFAULT_LAYOUTS.upper, DEFAULT_INTERIOR_CONFIG.floors.upper));
  const exit = roomExit(ROOM_GRID), blocker = { id: 'b', model: 'lobby-sofa', col: 2, row: 3, side: 'c' as const, shift: 0, inward: 0.3, turn: 0 };
  assert.ok(layoutProblems('upper', { ...STARTER, props: [...STARTER.props, blocker] }, ROOM_GRID, false).some((p) => /виходом/.test(p)), `nothing may stand on the exit at ${exit.x},${exit.z}`);
});
