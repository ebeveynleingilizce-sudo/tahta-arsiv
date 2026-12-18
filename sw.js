const SHELL_CACHE = 'tahta-arsiv-shell-v3';
const MATERIAL_CACHE = 'tahta-arsiv-materials-v1';
const RAW_BASE = 'https://raw.githubusercontent.com/ebeveynleingilizce-sudo/tahta-arsiv/main';
const MIME_TYPES = {
  '.pdf': 'application/pdf',
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.zip': 'application/zip'
};

function getMimeTypeFromPath(pathname) {
  const dot = pathname.lastIndexOf('.');
  if (dot === -1) return 'application/octet-stream';
  return MIME_TYPES[pathname.slice(dot).toLowerCase()] || 'application/octet-stream';
}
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

  // Cache-first with network fallback (and raw.githubusercontent.com fallback for brand-new pushes)
  const isMaterial = url.pathname.includes('/dosyalar/');
  const targetCache = isMaterial ? MATERIAL_CACHE : SHELL_CACHE;
  event.respondWith(
    caches.match(event.request).then(async (cached) => {
      if (cached) return cached;
      try {
        const response = await fetch(event.request);
        if (response.ok && response.status === 200) {
          const copy = response.clone();
          caches.open(targetCache).then((cache) => cache.put(event.request, copy));
          return response;
        }
        if (isMaterial) {
          const idx = url.pathname.indexOf('/dosyalar/');
          const relPath = url.pathname.slice(idx);
          const rawRes = await fetch(`${RAW_BASE}${relPath}?t=${Date.now()}`, { cache: 'no-store' });
          if (rawRes.ok) {
            const buf = await rawRes.arrayBuffer();
            const fixed = new Response(buf, {
              status: 200,
              headers: { 'Content-Type': getMimeTypeFromPath(url.pathname) }
            });
            const copy = fixed.clone();
            caches.open(MATERIAL_CACHE).then((cache) => cache.put(event.request, copy));
            return fixed;
          }
        }
        return response;
      } catch (err) {
        if (isMaterial) {
          const idx = url.pathname.indexOf('/dosyalar/');
          const relPath = url.pathname.slice(idx);
          const rawRes = await fetch(`${RAW_BASE}${relPath}?t=${Date.now()}`, { cache: 'no-store' });
          if (rawRes.ok) {
            const buf = await rawRes.arrayBuffer();
            const fixed = new Response(buf, {
              status: 200,
              headers: { 'Content-Type': getMimeTypeFromPath(url.pathname) }
            });
            const copy = fixed.clone();
            caches.open(MATERIAL_CACHE).then((cache) => cache.put(event.request, copy));
            return fixed;
          }
        }
        throw err;
      }
    })
  );
});
