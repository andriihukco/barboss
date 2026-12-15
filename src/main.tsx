/** Tiny on purpose: the poster in index.html only covers the page while the game (React, 3D) is fetched. There is no start screen before the game's own. */
import { loading } from './loading';
import { packFile } from './models/download';
import './net/pwa';

const admin = /^\/admin\/?$/.test(location.pathname);
if (admin) document.getElementById('poster')?.remove(); else { loading.show(); packFile().catch(() => undefined); } // a failure is told by the game, which asks again
void import('./boot').catch(() => loading.fail());

// An installed copy needs a service worker to count as an app on Android and Chrome. It caches nothing (see public/sw.js).
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => undefined));
