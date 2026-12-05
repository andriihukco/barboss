import assert from 'node:assert/strict';
import test from 'node:test';
import { POSES } from '../src/models/Animator';
import { STEPS } from '../src/ui/Onboard';

test('the hero has a pose for looking at his phone', () => assert.ok(POSES.includes('phone')));
test('onboarding asks for the microphone, then offers to save the hero, before the passport', () => {
  assert.equal(STEPS.indexOf('Голос'), STEPS.indexOf('Пошта') - 1);
  assert.equal(STEPS.indexOf('Пошта'), STEPS.indexOf('Паспорт') - 1);
  assert.equal(STEPS.at(-1), 'Паспорт');
});
