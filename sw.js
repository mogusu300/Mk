/* ═══════════════════════════════════════════════
   MK SYSTEM — SERVICE WORKER v1.0
   Strategy: Cache-first for assets, network-first
   for navigation, with offline fallback
═══════════════════════════════════════════════ */

const CACHE_NAME    = 'mk-system-v1';
const DYNAMIC_CACHE = 'mk-dynamic-v1';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192x192.png',
  './icons/icon-512x512.png',
  'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Syne:wght@400;600;700;800&family=Space+Mono:wght@400;700&display=swap',
];

/* ── INSTALL: precache shell ── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Cache what we can, don't fail install if some resources are unavailable
      return Promise.allSettled(
        PRECACHE_ASSETS.map(url =>
          cache.add(url).catch(err => console.warn('[SW] Failed to cache:', url, err))
        )
      );
    }).then(() => self.skipWaiting())
  );
});

/* ── ACTIVATE: prune old caches ── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== DYNAMIC_CACHE)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/* ── FETCH: smart routing ── */
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET, chrome-extension, or devtools
  if (request.method !== 'GET') return;
  if (url.protocol === 'chrome-extension:') return;

  // Google Fonts — cache-first with fallback
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, DYNAMIC_CACHE));
    return;
  }

  // Navigation requests — network-first, fall back to cached index
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(c => c.put(request, clone));
          return response;
        })
        .catch(() => caches.match('./index.html') || caches.match('./'))
    );
    return;
  }

  // Everything else — cache-first
  event.respondWith(cacheFirst(request, CACHE_NAME));
});

/* ── HELPERS ── */
async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    // Return a minimal offline response for non-navigation requests
    return new Response('', { status: 503, statusText: 'Offline' });
  }
}

/* ── BACKGROUND SYNC: queue contact attempts ── */
self.addEventListener('sync', event => {
  if (event.tag === 'sync-contact') {
    event.waitUntil(syncContact());
  }
});

async function syncContact() {
  // Placeholder for future contact form sync
  console.log('[SW] Background sync: contact');
}

/* ── PUSH: future notification support ── */
self.addEventListener('push', event => {
  if (!event.data) return;
  const data = event.data.json();
  self.registration.showNotification(data.title || 'MK System', {
    body: data.body || '',
    icon: './icons/icon-192x192.png',
    badge: './icons/icon-72x72.png',
    tag: 'mk-notification',
    renotify: false,
  });
});
