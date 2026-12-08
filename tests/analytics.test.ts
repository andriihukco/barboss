import test from 'node:test';
import assert from 'node:assert/strict';
import { withAnalytics } from '../server/seo';

test('Umami is loaded on the game’s pages and never on /admin', () => {
  const html = withAnalytics('<head></head>', 'https://stats.example', '00000000-0000-0000-0000-000000000000');
  const loader = /<script>(.*)<\/script>/.exec(html)![1];
  const counted = (pathname: string) => { let n = 0; new Function('location', 'addEventListener', loader)({ pathname }, () => n++); return n > 0; };
  for (const p of ['/', '/i/abcd1234', '/t/abcdef', '/administrator']) assert.ok(counted(p), p);
  for (const p of ['/admin', '/admin/']) assert.ok(!counted(p), p);
});
