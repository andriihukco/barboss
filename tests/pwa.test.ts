import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { STEPS, installWay } from '../src/net/pwa';

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0 Mobile/15E148 Safari/604.1',
  ipadAsMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 320.0',
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
  androidWebview: 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0 Mobile Safari/537.36',
  macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
  winChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0',
};
const way = (ua: string, o: Partial<{ standalone: boolean; touch: number; canPrompt: boolean }> = {}) => installWay({ ua, standalone: false, touch: 0, canPrompt: false, ...o });

test('each system gets its own way to the home screen', () => {
  assert.equal(way(UA.iphone, { touch: 5 }), 'ios');
  assert.equal(way(UA.iphoneChrome, { touch: 5 }), 'ios');
  assert.equal(way(UA.ipadAsMac, { touch: 5 }), 'ios', 'an iPad that says it is a Mac');
  assert.equal(way(UA.macSafari), 'mac-safari');
  assert.equal(way(UA.androidChrome, { touch: 5 }), 'android');
  assert.equal(way(UA.winChrome), 'desktop');
  assert.equal(way(UA.firefox), 'none', 'nothing to offer where the browser cannot install');
});
test('the browser\'s own install window wins, an installed copy shows nothing, and a messenger browser is told to leave', () => {
  assert.equal(way(UA.androidChrome, { canPrompt: true }), 'prompt');
  assert.equal(way(UA.winChrome, { canPrompt: true }), 'prompt');
  assert.equal(way(UA.iphone, { standalone: true, canPrompt: true }), 'installed');
  assert.equal(way(UA.instagram, { touch: 5 }), 'in-app');
  assert.equal(way(UA.androidWebview, { touch: 5 }), 'in-app');
});
test('every way that shows steps has steps', () => { for (const w of ['ios', 'android', 'desktop', 'mac-safari', 'in-app'] as const) assert.ok(STEPS[w].length >= 2, w); });

test('the app can be installed: manifest, icons and worker exist and agree', () => {
  const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  assert.equal(m.display, 'standalone'); assert.equal(m.start_url.startsWith('/'), true);
  for (const i of m.icons) assert.ok(readFileSync(`public${i.src}`).length > 1000, i.src);
  assert.ok(m.icons.some((i: { sizes: string; purpose: string }) => i.sizes === '512x512' && i.purpose === 'maskable'));
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  assert.doesNotMatch(html, /id="go"/, 'no start screen in front of the game\'s own');
  assert.match(readFileSync('public/sw.js', 'utf8'), /addEventListener\('fetch'/);
});
