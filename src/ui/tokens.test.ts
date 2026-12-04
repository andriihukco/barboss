import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { color, font } from './tokens';

test('design tokens equal the theme in index.css', () => {
  const css = readFileSync('src/index.css', 'utf8'), theme = Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]+);/g)].map(([, k, v]) => [k, v]));
  const ours = Object.fromEntries(Object.entries(color).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/(\d)$/, '-$1'), v]));
  assert.deepEqual(ours, theme);
  assert.ok(css.includes(`--font-sans: ${font.family};`));
});
