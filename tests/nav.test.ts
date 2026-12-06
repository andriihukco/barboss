import assert from 'node:assert/strict';
import test from 'node:test';
import { POSES } from '../src/models/Animator';
import { STEPS } from '../src/ui/Onboard';

test('the hero has a pose for looking at his phone', () => assert.ok(POSES.includes('phone')));
test('signing up asks name, gender, look, hobbies, character, age and city, a short bio with contacts, and then shows the passport', () => {
  assert.deepEqual([...STEPS], ['Нікнейм', 'Стать', 'Образ', 'Захоплення', 'Характер', 'Вік і місто', 'Про тебе', 'Паспорт']);
});
