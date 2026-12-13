// Cache the application only. Never store a document, download or arbitrary URL.
const scope = self.registration.scope;
const prefix = 'leafpdf:' + scope + ':';
const cacheName = prefix + '78462e823b1777421fb253e01bca9c22e55a31dffe54d57df3d704d9c5bfd983';
const assets = ['index.html', 'manifest.webmanifest', 'leaf-192.png', 'leaf-512.png']
  .map(name => new URL(name,scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(url => new Request(url,{cache:'reload',redirect:'error'})));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url === scope ? assets[0] : event.request.url;
  if (!assets.includes(url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(url) || fetch(event.request);
  })());
});
