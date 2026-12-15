const CACHE_NAME = 'arena-static-v2';
const MAX_ENTRIES = 80;   // eski sürümlerin hash'li dosyaları cihazda sonsuza dek birikmesin
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_ENTRIES; i++) await cache.delete(keys[i]);   // en eskiler önce
}
async function fetchAndStore(request) {
  const response = await fetch(request);
  if (response.ok) { const copy = response.clone(); const cache = await caches.open(CACHE_NAME); await cache.put(request, copy); trim(cache); }
  return response;
}
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // /assets/ dosyaları içerik özetli adla gelir → önbellekte varsa ağa hiç çıkma (hızlı açılış + çevrimdışı).
  if (url.pathname.includes('/assets/')) {
    event.respondWith(caches.match(request).then(hit => hit || fetchAndStore(request)));
    return;
  }
  // Diğerleri (index.html, manifest): önce ağ, olmazsa önbellek.
  event.respondWith(fetchAndStore(request).catch(() => caches.match(request).then(cached => cached || Response.error())));
});
