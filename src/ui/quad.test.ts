import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, quad } from './quad';

const near = (a: [number, number], b: [number, number]) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6, `${a} vs ${b}`);
test('the corners of the box land on the corners of the quad', () => {
  const p: [number, number][] = [[100, 50], [300, 80], [280, 260], [90, 200]], m = quad(p, 640, 480);
  near(apply(m, 0, 0), p[0]!); near(apply(m, 640, 0), p[1]!); near(apply(m, 640, 480), p[2]!); near(apply(m, 0, 480), p[3]!);
});
test('a plain rectangle is a move and a stretch', () => {
  const m = quad([[10, 20], [110, 20], [110, 95], [10, 95]], 200, 150);
  near(apply(m, 100, 75), [60, 57.5]);
});
