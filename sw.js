// La compilación rellena versión y archivos (ver vite.config.ts).
const CACHE = 'carasol-18cc39752d1c';
const FILES = ["./","apple-touch-icon.png","assets/bricolage-grotesque-extra-wght-normal-C_duwAv3.woff2","assets/bricolage-grotesque-latin-ext-wght-normal-C9D8_D4y.woff2","assets/bricolage-grotesque-latin-wght-normal-icZdXV1O.woff2","assets/bricolage-grotesque-vietnamese-wght-normal-Cu4hhym5.woff2","assets/index-B7kWZoVp.css","assets/index-CsdIK0au.js","icon-192.png","icon-512.png","icon.svg","manifest.webmanifest"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('carasol-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = e.request.mode === 'navigate' ? './' : e.request;
    return (await cache.match(key, { ignoreSearch: true, ignoreVary: true })) ?? fetch(e.request);
  })());
});
