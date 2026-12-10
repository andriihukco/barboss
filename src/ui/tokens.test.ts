import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { color, font, layer, raid } from './tokens';

test('design tokens equal the theme in index.css', () => {
  const css = readFileSync('src/index.css', 'utf8'), theme = Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]+);/g)].map(([, k, v]) => [k, v]));
  const ours = Object.fromEntries(Object.entries(color).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/(\d)$/, '-$1'), v]));
  assert.deepEqual(ours, theme);
  assert.ok(css.includes(`--font-sans: ${font.family};`));
});

test('raid.css repeats the raid tokens and layers', () => {
  const css = readFileSync('src/ui/raid.css', 'utf8'), vars = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
  const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  for (const [k, v] of Object.entries(raid)) assert.equal(vars[`raid-${kebab(k)}`], v, `--raid-${kebab(k)}`);
  for (const [k, v] of Object.entries(layer)) assert.equal(vars[`layer-${k}`], String(v), `--layer-${k}`);
});
