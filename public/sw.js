/**
 * ZERO DAY — Zero-Maintenance, Shared-Origin-Safe Auto-Updating Service Worker
 *
 * Isolation guarantee:
 *  - Every cache key starts with CACHE_PREFIX ('zero-day-').
 *  - On activate, ONLY stale caches with CACHE_PREFIX are pruned, so sibling apps hosted on the
 *    same origin (e.g. https://mlenarz1983.github.io/<other-app>/) never have their caches touched.
 *  - Cache lookups always target this app's own caches (never global caches.match()).
 *
 * Update strategy:
 *  - Navigations, HTML & manifest: Network-First (cache: 'no-cache') with offline fallback.
 *  - Vite content-hashed /assets/* bundles: Cache-First (immutable per build hash).
 *  - Icons, SVGs & Google Fonts: Stale-While-Revalidate.
 */

const CACHE_PREFIX = 'zero-day-';
const SHELL_CACHE = `${CACHE_PREFIX}shell`;
const ASSET_CACHE = `${CACHE_PREFIX}assets`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, ASSET_CACHE]);

const SHELL_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './apple-touch-icon.png',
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
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const inScope = request.url.startsWith(self.registration.scope);
  const isFont =
    url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

  if (!inScope && !isFont) return;

  // 1. Network-First for HTML navigations and manifest — guarantees fresh deploys immediately
  const isNavigation =
    request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/manifest.webmanifest');

  if (inScope && isNavigation) {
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
          caches
            .open(SHELL_CACHE)
            .then((cache) =>
              cache
                .match(request)
                .then((hit) => hit || cache.match('./index.html') || cache.match('./'))
            )
        )
    );
    return;
  }

  // 2. Cache-First for immutable Vite content-hashed assets (/assets/*)
  if (inScope && url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.open(ASSET_CACHE).then((cache) =>
        cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          });
        })
      )
    );
    return;
  }

  // 3. Stale-While-Revalidate for icons, SVGs, and web fonts
  event.respondWith(
    caches.open(ASSET_CACHE).then((cache) =>
      cache.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              cache.put(request, response.clone());
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    )
  );
});
