import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import {
  recordHeatmapPosition,
  aggregateHeatmaps,
  createReplayEvent,
  createSessionReplay,
  addReplayEvent,
  compressReplay,
} from './heatmap';

test('heatmap: positions are aggregated into cells', () => {
  const h1 = recordHeatmapPosition('hall1', 0, 0);
  const h2 = recordHeatmapPosition('hall1', 1, 1);
  const h3 = recordHeatmapPosition('hall1', 10, 10);

  assert.equal(h1.cellX, 0);
  assert.equal(h1.cellY, 0);
  assert.equal(h2.cellX, 0);
  assert.equal(h2.cellY, 0);
  assert.equal(h3.cellX, 5);
  assert.equal(h3.cellY, 5);
});

test('heatmap: visits are summed per cell', () => {
  const heatmaps = [
    recordHeatmapPosition('hall1', 0, 0),
    recordHeatmapPosition('hall1', 1, 1),
    recordHeatmapPosition('hall1', 10, 10),
    recordHeatmapPosition('hall1', 11, 11),
  ];

  const aggregated = aggregateHeatmaps(heatmaps);
  assert.equal(aggregated.get('hall1:0,0'), 2);
  assert.equal(aggregated.get('hall1:5,5'), 2);
});

test('replay: events can be recorded and replayed', () => {
  const replay = createSessionReplay('hall1');
  assert.equal(replay.events.length, 0);
  assert.equal(replay.playerCount, 0);

  const event1 = createReplayEvent('join', 'player1', { name: 'Alice' });
  addReplayEvent(replay, event1);

  const event2 = createReplayEvent('move', 'player1', { x: 10, y: 20 });
  addReplayEvent(replay, event2);

  assert.equal(replay.events.length, 2);
  assert.equal(replay.events[0].type, 'join');
  assert.equal(replay.events[1].type, 'move');
});

test('replay: compression removes redundant moves', () => {
  const replay = createSessionReplay('hall1');

  // Add multiple small moves (should be compressed)
  for (let i = 0; i < 10; i++) {
    const event = createReplayEvent('move', 'player1', { x: i * 0.1, y: i * 0.1 });
    addReplayEvent(replay, event);
  }

  // Add a large move (should be kept)
  const event = createReplayEvent('move', 'player1', { x: 100, y: 100 });
  addReplayEvent(replay, event);

  assert(replay.events.length > 1); // Not all compressed

  const compressed = compressReplay(replay);
  assert(compressed.events.length < replay.events.length); // Some events removed
  assert(compressed.events.some((e) => e.data.x === 100)); // Large move kept
});

test('replay: different players do not compress each other', () => {
  const replay = createSessionReplay('hall1');

  const e1 = createReplayEvent('move', 'player1', { x: 0, y: 0 });
  addReplayEvent(replay, e1);

  const e2 = createReplayEvent('move', 'player2', { x: 0.1, y: 0.1 });
  addReplayEvent(replay, e2);

  const compressed = compressReplay(replay);
  assert.equal(compressed.events.length, 2); // Both kept
});
