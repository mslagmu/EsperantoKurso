const CACHE_NAME = 'esperanto-pwa-v31';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/tokens.css',
  './css/app.css',
  './js/app.js',
  './js/store.js',
  './js/data.js',
  './js/i18n.js',
  './js/markdown.js',
  './js/audio.js',
  './js/lesson-view.js',
  './js/revisions-view.js',
  './data/fr/lessons.json',
  './data/fr/vocabulary.json',
  './data/fr/guide.json',
  './data/en/lessons.json',
  './data/en/vocabulary.json',
  './data/en/guide.json',
  './data/de/lessons.json',
  './data/de/vocabulary.json',
  './data/de/guide.json',
  './data/ru/lessons.json',
  './data/ru/vocabulary.json',
  './data/ru/guide.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match('./index.html'));
    })
  );
});
