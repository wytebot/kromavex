// KromaVex offline service worker. Vite fills __VERSION__ and __FILES__ at build time and writes dist/sw.js.
// Only same-origin GET requests are handled. Calls to AI providers (other origins) are never touched.
const CACHE = 'kromavex-__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('kromavex-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  const url = new URL(r.url);
  // Never cache authenticated or user-specific API responses (usage, billing, subscription state).
  if (r.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (r.mode === 'navigate') {
    // App shell: serve the cached page instantly, refresh it in the background.
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match('/index.html');
      const net = fetch(r).then((res) => { if (res.ok) c.put('/index.html', res.clone()); return res; });
      if (hit) { net.catch(() => {}); return hit; }
      try { return await net; } catch { return Response.error(); }
    })());
    return;
  }
  e.respondWith((async () => {
    const hit = await caches.match(r);
    if (hit) return hit;
    try {
      const res = await fetch(r);
      if (res.ok) { const c = await caches.open(CACHE); c.put(r, res.clone()); }
      return res;
    } catch { return Response.error(); }
  })());
});
