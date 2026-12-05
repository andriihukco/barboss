import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FURNITURE_SLOTS } from './interior-style';

test('interior furniture choices are all present in the bundled low-poly source catalog', () => {
  const catalog = JSON.parse(readFileSync(new URL('../../scripts/models.json', import.meta.url), 'utf8')) as { assets: Record<string, unknown> };
  for (const slot of FURNITURE_SLOTS) for (const model of slot.options) {
    assert.ok(Object.hasOwn(catalog.assets, model), `${slot.id} references missing model ${model}`);
  }
});
