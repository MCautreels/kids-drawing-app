// Offline: app-bestanden bewaren in de cache. Verhoog VERSION na een wijziging.
const VERSION = 'kp-v1';
const FILES = ['./', 'index.html', 'css/style.css', 'js/store.js', 'js/drawings.js', 'js/app.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-512.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Netwerk eerst (altijd de nieuwste versie), cache als je offline bent.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => {
    const copy = r.clone();
    caches.open(VERSION).then((c) => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
