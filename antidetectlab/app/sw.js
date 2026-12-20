/* AntiDetectLab offline app shell.
 * Bump CACHE when changing index.html / app.js / styles.css / icon-180.png.
 */
const CACHE = 'antidetectlab-app-v1.0.1';
const ASSETS = ['./', './index.html', './app.js', './styles.css', './icon-180.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.indexOf('antidetectlab-app-') === 0 && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return resp;
        })
        .catch(() => {
          if (req.mode === 'navigate') {
            return caches.match('./index.html').then((fallback) => fallback || new Response('Offline', { status: 503 }));
          }
          return new Response('', { status: 504, statusText: 'Offline' });
        });
    })
  );
});
