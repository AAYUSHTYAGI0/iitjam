/* BioPrep JAM 2027 BT — Offline-Capable PWA Service Worker (v9) */
const CACHE_NAME = 'bioprep-jam-v9';
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './js/chapters.js',
  './js/utils.js',
  './js/data-bank.js',
  './js/data-notes.js',
  './js/pyq-index.js',
  './js/app.js',
  './js/calc.js',
  './js/search.js',
  './js/mock.js',
  './js/pyqs.js',
  './js/insights.js',
  './js/sync.js',
  './js/pyqs/bt-2026.js',
  './js/pyqs/bt-2025.js',
  './js/pyqs/bt-2024.js',
  './js/pyqs/bt-2023.js',
  './js/pyqs/bt-2022.js',
  './js/pyqs/bt-2018.js',
  './js/pyqs/bt-2016.js',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .catch(() => {})
  );
  // Wait for explicit SKIP_WAITING from the one-tap Update Now banner
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Never cache Firebase Auth/Firestore, Vercel Analytics, or non-HTTP requests
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('identitytoolkit.googleapis.com') ||
    url.hostname.includes('securetoken.googleapis.com') ||
    url.hostname.includes('firebaseapp.com') ||
    url.hostname.includes('vercel-insights.com')
  ) {
    return;
  }

  // Cache-first for Google Fonts & Firebase static CDN assets (immutable versions)
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    url.hostname === 'www.gstatic.com'
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached || new Response('Offline', { status: 503, statusText: 'Offline' }));
      })
    );
    return;
  }

  // Same-origin app shell & lazy JS data chunks: network-first, offline fallback from cache
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req, { ignoreSearch: true });
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        })
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
