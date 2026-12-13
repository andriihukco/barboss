import assert from 'node:assert/strict';
import test from 'node:test';

type Any = any; // eslint-disable-line
(globalThis as Any).addEventListener ??= () => undefined;
(globalThis as Any).removeEventListener ??= () => undefined;

test('at a game table voices come only from the table, from any distance; the rest of the bar is refused', async () => {
  const { Voice } = await import('../src/net/voice');
  const sent: Any[] = [], bar = new Map([['stranger', 2], ['mate', 40]]);
  const v = new Voice((m: Any) => sent.push(m), () => bar, () => undefined) as Any;
  try {
    assert.deepEqual([...v.reach().keys()], ['stranger', 'mate'], 'in the bar, everybody is by distance');
    v.setCircle(['mate', 'friend']);
    assert.deepEqual([...v.reach().entries()], [['mate', 1.5], ['friend', 1.5]], 'at the table, only the table, at full volume');
    await v.receive({ from: 'stranger', kind: 'offer', dir: 'out', sdp: 'x' });
    assert.deepEqual(sent.map((m) => [m.to, m.kind]), [['stranger', 'bye']], 'a call from outside is refused');
    // A refusal by a table mate who has not yet sat down is retried soon, not in a minute.
    await v.receive({ from: 'mate', kind: 'bye', dir: 'in', sdp: '' });
    assert.ok(v.wait.get('mate') - performance.now() < 5000);
    v.setCircle(null);
    assert.deepEqual([...v.reach().keys()], ['stranger', 'mate'], 'leaving the table brings the bar back');
  } finally { v.close(); }
});
