import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CELL, DAY_STARS, FIND, around, catStash, catWay, cellAt, cellCenter, depthOf, doorsOf, findById, findsIn, lensWalls, mazeBlocked, mazeDay, mazeSeed, propsOf, roomKind, DOOR, DOOR_TOP, MAZE_MIRROR, MAZE_START, type Cell } from './maze';
import { mirrorAt, navForFloor, nearStairs } from './interior';

const SEED = 123456;
const key = (c: Cell) => `${c.i},${c.j}`;
/** Every room reachable from the entrance within `r` rooms, walking through open doors only. */
function reach(seed: number, r: number): Set<string> {
  const seen = new Set([key({ i: 0, j: 0 })]), todo: Cell[] = [{ i: 0, j: 0 }];
  while (todo.length) {
    const c = todo.pop()!, o = doorsOf(seed, c);
    for (const [open, di, dj] of [[o.n, 0, -1], [o.s, 0, 1], [o.w, -1, 0], [o.e, 1, 0]] as const) {
      const n = { i: c.i + di, j: c.j + dj };
      if (open && Math.abs(n.i) <= r && Math.abs(n.j) <= r && !seen.has(key(n))) { seen.add(key(n)); todo.push(n); }
    }
  }
  return seen;
}

test('the same seed builds the same rooms; another day another maze', () => {
  for (const c of around({ i: 3, j: -4 }, 3)) {
    assert.deepEqual(doorsOf(SEED, c), doorsOf(SEED, c));
    assert.equal(roomKind(SEED, c), roomKind(SEED, c));
    assert.deepEqual(findsIn(SEED, c), findsIn(SEED, c));
  }
  const day = Date.UTC(2026, 11, 8, 10);
  assert.equal(mazeSeed(day), mazeSeed(day + 3600_000));
  assert.notEqual(mazeSeed(day), mazeSeed(day + 86_400_000));
  // The day turns at 06:00 Kyiv (04:00 UTC in winter), not at midnight.
  assert.equal(mazeDay(Date.UTC(2026, 11, 8, 3, 59)), mazeDay(Date.UTC(2026, 11, 7, 12)));
  assert.notEqual(mazeDay(Date.UTC(2026, 11, 8, 4, 1)), mazeDay(Date.UTC(2026, 11, 7, 12)));
});

test('a door is the same seen from both sides, and a wall stands where it is shut', () => {
  for (const c of around({ i: 0, j: 0 }, 6)) {
    const o = doorsOf(SEED, c);
    assert.equal(o.e, doorsOf(SEED, { i: c.i + 1, j: c.j }).w);
    assert.equal(o.s, doorsOf(SEED, { i: c.i, j: c.j + 1 }).n);
    const { x, z } = cellCenter(c);
    // The middle of the east side: free through an open doorway, a wall otherwise.
    assert.equal(mazeBlocked(SEED, x + CELL / 2, z), !o.e, `room ${key(c)} east`);
  }
});

test('nearly every room near the entrance can be reached, on any day', () => {
  for (const seed of [1, 99, SEED, 2 ** 30]) {
    const r = 12, got = reach(seed, r).size, all = (2 * r + 1) ** 2;
    assert.ok(got / all > 0.93, `seed ${seed}: ${got} of ${all}`);
  }
});

test('the entrance is open on every side and the hero arrives on a free spot', () => {
  assert.equal(roomKind(SEED, { i: 0, j: 0 }), 'entry');
  assert.deepEqual(doorsOf(SEED, { i: 0, j: 0 }), { n: true, s: true, w: true, e: true });
  assert.ok(!mazeBlocked(SEED, MAZE_START.x, MAZE_START.z));
  assert.deepEqual(cellAt(MAZE_START.x, MAZE_START.z), { i: 0, j: 0 });
});

test('finds lie on free floor, are found again by id, and only the seed\'s own count', () => {
  let n = 0;
  for (const c of around({ i: 0, j: 0 }, 15)) for (const f of findsIn(SEED, c)) {
    n++;
    assert.ok(!mazeBlocked(SEED, f.x, f.z, 0.25), `find ${f.id} in a wall`);
    assert.deepEqual(findById(SEED, f.id), f);
    assert.deepEqual(cellAt(f.x, f.z), c);
  }
  assert.ok(n > 300, `only ${n} finds`);
  assert.equal(findById(SEED, '0,0,0'), null, 'the entrance holds nothing');
  assert.equal(findById(SEED, '1,1,9'), null);
  assert.equal(findById(SEED, 'x'), null);
  assert.equal(findById(SEED, '9999999,0,0'), null, 'too far is refused before any work');
});

test('rarer finds lie deeper, and stars are about one room in ten', () => {
  const from: Record<string, number> = { 'star-cherry': 0, star: 2, 'silver-mint': 3, 'night-lime': 8, 'fire-pepper': 15, 'gold-honey': 30, chest: 12 };
  for (const f of around({ i: 0, j: 0 }, 20).flatMap((c) => findsIn(SEED, c))) assert.ok(depthOf(f.cell) >= from[f.kind], `${f.kind} at depth ${depthOf(f.cell)}`);
  const far = around({ i: 40, j: 0 }, 6).flatMap((c) => findsIn(SEED, c));
  assert.ok(far.some((f) => f.kind === 'gold-honey'), 'golden honey deep in');
  const rooms = around({ i: 20, j: 20 }, 10), stars = rooms.flatMap((c) => findsIn(SEED, c)).filter((f) => f.kind === 'star').length;
  assert.ok(stars / rooms.length > 0.04 && stars / rooms.length < 0.15, `${stars} stars in ${rooms.length} rooms`);
  assert.ok(FIND.chest.stars <= DAY_STARS);
});

test('rare rooms are rare and never by the entrance; machines can be reached', () => {
  const counts: Record<string, number> = {};
  for (const c of around({ i: 0, j: 0 }, 40)) counts[roomKind(SEED, c)] = (counts[roomKind(SEED, c)] ?? 0) + 1;
  const all = 81 * 81;
  assert.ok((counts.golden ?? 0) > 0 && (counts.golden ?? 0) / all < 0.006, `golden ${counts.golden}`);
  assert.ok((counts.flip ?? 0) > 0 && (counts.cat ?? 0) > 0);
  for (const c of around({ i: 0, j: 0 }, 2)) assert.ok(!['golden', 'flip'].includes(roomKind(SEED, c)));
  for (const c of around({ i: 0, j: 0 }, 12)) for (const p of propsOf(SEED, c)) if (p.spot) assert.ok(!mazeBlocked(SEED, p.spot.x, p.spot.z, 0.15), `${p.model} in ${key(c)}: its spot is blocked`);
});

test('a cat leads through open doors to a stash two or three rooms on', () => {
  let cats = 0;
  for (const c of around({ i: 0, j: 0 }, 30)) {
    if (roomKind(SEED, c) !== 'cat') continue;
    const way = catWay(SEED, c), s = catStash(SEED, c);
    if (!s) continue;
    cats++;
    assert.ok(way.length >= 2 && way.length <= 4);
    for (let k = 1; k < way.length; k++) {
      const a = way[k - 1], b = way[k], o = doorsOf(SEED, a);
      assert.ok(b.i - a.i === 1 ? o.e : b.i - a.i === -1 ? o.w : b.j - a.j === 1 ? o.s : o.n, 'the cat walks through an open door');
    }
    assert.ok(!mazeBlocked(SEED, s.x, s.z, 0.25));
    assert.deepEqual(findById(SEED, s.id), s);
  }
  assert.ok(cats > 3);
});

test('the mirror in the first room hangs on solid wall beside the doorway, and the hero walks out of it to the start', () => {
  assert.ok(Math.abs(MAZE_MIRROR.x) - 0.6 > DOOR / 2, 'the glass (with its frame) clears the doorway');
  assert.ok(Math.abs(MAZE_MIRROR.x) + 0.6 < CELL / 2, 'and the corner');
  assert.equal(MAZE_START.x, MAZE_MIRROR.x);
  assert.ok(!mazeBlocked(SEED, MAZE_START.x, MAZE_START.z));
});
test('the camera stops at walls and at the strip over each doorway, not at the room it is in', () => {
  const walls = lensWalls(SEED, { i: 0, j: 0 });
  assert.ok(walls.some((w) => w.y0 === DOOR_TOP), 'the strips over the doorways');
  assert.ok(walls.every((w) => w.y0 === 0 || w.y0 === DOOR_TOP));
  // The first room's doorways are all open: nothing stops the lens at the height of a head in the middle of its north doorway.
  assert.ok(!walls.some((w) => w.y0 === 0 && Math.abs(w.x) < w.w / 2 && Math.abs(w.z + CELL / 2) < w.d / 2 + 0.01));
});
test('the mirrors upstairs and in the cellar stand against a wall, off the way to the stairs, with room to stand in front', () => {
  for (const floor of ['upper', 'basement'] as const) {
    const m = mirrorAt(floor), nav = navForFloor(floor), stand = { x: m.x + Math.sin(m.yaw) * 1.1, z: m.z + Math.cos(m.yaw) * 1.1 };
    assert.ok(nav.isFree(m.x, m.z) && nav.isFree(stand.x, stand.z), floor);
    assert.ok(!nav.isFree(m.x - Math.sin(m.yaw) * 0.35, m.z - Math.cos(m.yaw) * 0.35), `${floor}: a wall behind`);
    assert.ok(!nearStairs(m, floor), floor);
  }
});
