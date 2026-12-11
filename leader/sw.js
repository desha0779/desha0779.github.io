const CACHE = 'zra3a-v29';
const SHELL = [
  './', './index.html', './install.html', './app.css', './app.js', './curriculum.json', './exams.json', './timetable.json', './theory.json', './books.json', './books/physiology.jpg', './books/soils.jpg', './books/horticulture.jpg', './books/insects.jpg', './books/biochem.jpg', './books/crops.jpg', './books/animal.jpg',
  './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', '../fonts.css'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => { })).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // network-first: always fresh when online, cached copy offline
  e.respondWith(fetch(req).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => { });
    return res;
  }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html'))));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(list => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    if (clients.openWindow) return clients.openWindow('./');
  }));
});
