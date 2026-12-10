/* The app moved to /leader/. This worker exists only to move already-installed
   copies over and then remove itself. */
const TARGET = 'https://desha0779.github.io/leader/';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    try {
      const cs = await self.clients.matchAll({ type: 'window' });
      cs.forEach(c => { try { c.navigate(TARGET); } catch (_) { } });
      await self.registration.unregister();
    } catch (_) { }
  })());
});

self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') {
    e.respondWith(Response.redirect(TARGET, 302));
  }
});
