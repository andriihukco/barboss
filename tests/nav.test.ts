import assert from 'node:assert/strict';
import test from 'node:test';
import { POSES } from '../src/models/Animator';
import { STEPS } from '../src/ui/Onboard';

test('the hero has a pose for looking at his phone', () => assert.ok(POSES.includes('phone')));
test('signing up is three steps: name, look, and the door', () => {
  assert.deepEqual([...STEPS], ['Нікнейм', 'Образ', 'Вхід']);
});
