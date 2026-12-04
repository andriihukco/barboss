/** Tiny on purpose: the poster in index.html is the first screen, and the game (React, 3D) is fetched only once it is needed. */
import { loading } from './loading';

const admin = /^\/admin\/?$/.test(location.pathname);
const mount = () => void import('./boot').catch(() => loading.fail());
const seen = (() => { try { return localStorage.getItem('bb-played') === '1'; } catch { return false; } })();

// A first-time visitor gets the poster at once; the 3D bar loads only when they show up (move, touch, press a key or the button).
// Players who already have a hero, the admin and developers skip the wait.
if (admin || seen || /[?&]screen=/.test(location.search)) {
  if (admin) document.getElementById('poster')?.remove(); else loading.show();
  mount();
} else {
  const events = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'] as const;
  const start = () => { for (const e of events) removeEventListener(e, start); mount(); };
  for (const e of events) addEventListener(e, start, { passive: true, once: true });
  document.getElementById('go')?.addEventListener('click', () => {
    try { sessionStorage.setItem('bb-go', '1'); } catch { /* no storage: the title screen shows instead */ }
    loading.show();
    start();
  });
}
