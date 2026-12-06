// BarBoss is a live game: nothing is cached here, every request goes to the network.
// The file exists so that Chrome and Android treat the site as an installable app.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
