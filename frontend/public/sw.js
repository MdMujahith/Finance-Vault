const STATIC_CACHE = 'fv-static-v1';
const API_CACHE    = 'fv-api-v1';
const STATIC_ASSETS = ['/', '/index.html'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(STATIC_CACHE).then(c => c.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== STATIC_CACHE && k !== API_CACHE)
          .map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // API GET requests — stale while revalidate
  if (
    e.request.method === 'GET' && (
      url.pathname.startsWith('/assets') ||
      url.pathname.startsWith('/liabilities') ||
      url.pathname.startsWith('/investments') ||
      url.pathname.startsWith('/goals') ||
      url.pathname.startsWith('/income') ||
      url.pathname.startsWith('/expenses')
    )
  ) {
    e.respondWith(
      caches.open(API_CACHE).then(async cache => {
        const cached      = await cache.match(e.request);
        const fetchPromise = fetch(e.request)
          .then(res => { cache.put(e.request, res.clone()); return res; })
          .catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // Static assets — network first, fallback to cache
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});