/* Service worker: makes the app work offline once it has been opened. Pages (navigation) go to the network first so a new
   version is picked up, and so are the manifest and the icons (their names never change, so cache-first kept the old logo and colours on
   phones: v3); the built files in assets/ (their names change with every build) are cached when first used. */
const CACHE = 'tactus-v3';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['./', 'manifest.webmanifest', 'icon-192.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const store = (response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  };
  const fixedName = request.mode === 'navigate' || !new URL(request.url).pathname.includes('/assets/');
  if (fixedName) {
    event.respondWith(fetch(request).then(store).catch(() => caches.match(request).then((hit) => hit || caches.match('./'))));
  } else {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then(store)));
  }
});
