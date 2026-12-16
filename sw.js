const SHELL_CACHE = 'tahta-arsiv-shell-v2';
const MATERIAL_CACHE = 'tahta-arsiv-materials-v1';
const SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, MATERIAL_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => !keep.has(key)).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first for files.json and HTML/JS/CSS so updates appear quickly
  const isDynamic =
    url.pathname.endsWith('files.json') ||
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css');

  if (isDynamic && !url.pathname.includes('/dosyalar/')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            const cacheKey = url.pathname.endsWith('files.json') ? './files.json' : event.request;
            caches.open(SHELL_CACHE).then((cache) => cache.put(cacheKey, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request, { ignoreSearch: true }))
    );
    return;
  }

  // Cache-first with network fallback for uploaded materials and icons
  const targetCache = url.pathname.includes('/dosyalar/') ? MATERIAL_CACHE : SHELL_CACHE;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok && response.status === 200) {
          const copy = response.clone();
          caches.open(targetCache).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
