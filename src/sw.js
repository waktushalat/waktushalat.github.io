const CACHE = 'waktu-sholat-v16';
const ASSETS = [
  './', './index.html', './cities.js', './hijriah.js', './hisab.js',
  './notifications.js', './settings.js', './settings-page.js', './settings.html',
  './city-page.js',
  './vendor/ASTRONOMY-ENGINE-LICENSE.txt',
  './vendor/astronomy.browser.min.js',
  './solar/sun-dome.js',
  './solar/sun-events.js',
  './solar/sun-position.js',
  './posisi-matahari.css',
  './posisi-matahari.html', './style.css',
  './manifest.webmanifest', './icon.svg',
  './privacy.html', './metode-hisab.html',
  './jakarta/', './cilacap/', './banda-aceh/', './makassar/', './jayapura/',
  './bandung/', './semarang/', './surabaya/', './yogyakarta/', './malang/',
  './medan/', './padang/', './pekanbaru/', './palembang/', './bengkulu/',
  './bandar-lampung/', './denpasar/', './mataram/', './kupang/', './pontianak/',
  './banjarmasin/', './samarinda/', './balikpapan/', './manado/', './ambon/',
  './sorong/'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
