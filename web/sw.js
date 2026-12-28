const CACHE = 'coloman-khabar-v5';
const ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/assets/coloman-logo-trim.png',
  '/assets/coloman-photocard-frame.png',
  '/src/styles/app.css',
  '/src/js/app.js',
  '/src/js/i18n.js',
  '/src/js/state.js',
  '/src/js/qr.js',
  '/src/js/canvas-utils.js',
  '/src/js/views/home.js',
  '/src/js/views/studio.js',
  '/src/js/views/sports.js',
  '/src/js/views/live.js',
  '/src/js/views/news.js',
  '/src/js/views/camera.js',
  '/src/js/views/golive.js',
  '/src/js/views/camstudio.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.url.includes('/api/')) return;
  event.respondWith(
    fetch(request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE).then((cache) => cache.put(request, clone)).catch(() => undefined);
        return res;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match('/index.html')))
  );
});
