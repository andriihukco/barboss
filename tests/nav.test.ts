import assert from 'node:assert/strict';
import test from 'node:test';
import { POSES } from '../src/models/Animator';
import { STEPS } from '../src/ui/Onboard';

test('the hero has a pose for looking at his phone', () => assert.ok(POSES.includes('phone')));
test('signing up asks name, look, hobbies, character, age and city, a short bio, and then the door', () => {
  assert.deepEqual([...STEPS], ['Нікнейм', 'Образ', 'Захоплення', 'Характер', 'Вік і місто', 'Про тебе', 'Вхід']);
});
