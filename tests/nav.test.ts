import assert from 'node:assert/strict';
import test from 'node:test';
import { POSES } from '../src/models/Animator';
import { STEPS } from '../src/ui/Onboard';

test('the hero has a pose for looking at his phone', () => assert.ok(POSES.includes('phone')));
test('signing up is four steps with icons (who, companion, likes, where), and then the passport', () => {
  assert.deepEqual([...STEPS], ['Хто ти', 'Супутник', 'Захоплення', 'Де ти', 'Паспорт']);
});
