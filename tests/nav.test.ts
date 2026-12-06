import assert from 'node:assert/strict';
import test from 'node:test';
import { POSES } from '../src/models/Animator';
import { STEPS } from '../src/ui/Onboard';

test('the hero has a pose for looking at his phone', () => assert.ok(POSES.includes('phone')));
test('signing up asks name with gender, look, pet, pet clothes, hobbies, goals, character, age and city, a short bio with contacts, and then shows the passport', () => {
  assert.deepEqual([...STEPS], ['Нікнейм і стать', 'Образ', 'Улюбленець', 'Одяг друга', 'Захоплення', 'Мета', 'Характер', 'Вік і місто', 'Про тебе', 'Паспорт']);
});
