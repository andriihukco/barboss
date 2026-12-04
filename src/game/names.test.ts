import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nickProblem } from './names';

test('nicknames follow the rules', () => {
  for (const ok of ['Andrii', 'vyshnia_77', 'asuka_langley', 'CharlesDickens', 'Scunthorpe', 'grape_soda', 'Taras1814', 'x_x_x_x', 'sobaka', 'Nigeria', 'cocktail_boss', 'Hubert', 'Оксана', 'марія2024', 'кот#кот', 'м@м@', 'друг_мен\'', 'ник?ник']) assert.equal(nickProblem(ok), null, ok);
  for (const no of ['abc', '_olena', 'a'.repeat(26), 'with space', 'a-b-c', '', null, 42, '#maria', '@ivan', '?user', '0lena']) assert.equal(nickProblem(no), 'nick_form', String(no));
  for (const no of ['fuck_you', 'f_u_c_k', 'FUUUCK', 'xuylo', 'suka', 'suka228', 'SukaMax', 's_u_k_a', 'p1zdets', 'pidor4ik', 'b1yat', 'n1gger', 'hitler88', 'ultra1488', 'kurva_max', 'sh1t', 'na_huy']) assert.equal(nickProblem(no), 'nick_rude', no);
  for (const no of ['Admin', 'admin_1', 'BarBoss']) assert.equal(nickProblem(no), 'nick_reserved', no);
});

test('Cyrillic nicknames work, in any letter case, and rude ones do not', async () => {
  const { ALL_NICKS, randomNick } = await import('./nickname');
  for (const ok of ['Тарас', 'вишня_77', 'ВЕСЕЛИЙБОРЩ', 'Олена#1', 'Їжак', 'Ґанок', 'Кошеня']) assert.equal(nickProblem(ok), null, ok);
  for (const no of ['Хуйло', 'ПІЗДА', 'Сука228', 'підор', 'Єбан', 'хуйня', 'Гандон']) assert.equal(nickProblem(no), 'nick_rude', no);
  for (const no of ['Адмін', 'БАРБОС', 'Бармен_1']) assert.equal(nickProblem(no), 'nick_reserved', no);
  assert.equal(nickProblem('Ab'), 'nick_form');
  const bad = ALL_NICKS.filter((n) => nickProblem(n) !== null);
  assert.deepEqual(bad, [], 'every generated name must be allowed');
  assert.ok(ALL_NICKS.every((n) => n.length <= 25));
  for (let i = 0; i < 50; i++) assert.equal(nickProblem(randomNick()), null);
});
