/**
 * ZERO DAY — Zero-Maintenance Auto-Updating Service Worker
 *
 * Strategy:
 *  - Navigations & HTML / manifest: Network-First (cache: 'no-cache') so every deploy is
 *    picked up automatically on Android phones & tablets without manual cache bumps or reinstalls.
 *    Falls back to cached app shell when offline.
 *  - Vite content-hashed /assets/* bundles: Cache-First (immutable per build hash).
 *  - Icons, SVGs & Google Fonts: Stale-While-Revalidate.
 */

const SHELL_CACHE = 'zero-day-shell';
const ASSET_CACHE = 'zero-day-assets';
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSET_CACHE]);

const SHELL_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !ACTIVE_CACHES.has(key)).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isFont =
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

  if (!isSameOrigin && !isFont) return;

  // 1. Network-First for HTML navigations and manifest — guarantees fresh deploys immediately
  const isNavigation =
    request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/manifest.webmanifest');

  if (isSameOrigin && isNavigation) {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-cache' }))
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((hit) => hit || caches.match('./index.html') || caches.match('./'))
        )
    );
    return;
  }

  // 2. Cache-First for immutable Vite content-hashed assets (/assets/*)
  if (isSameOrigin && url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(ASSET_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  // 3. Stale-While-Revalidate for icons, SVGs, and web fonts
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkPromise = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(ASSET_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkPromise;
    })
  );
});
