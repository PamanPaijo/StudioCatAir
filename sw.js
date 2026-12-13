// Service worker: simpan semua berkas aplikasi agar bisa dibuka tanpa internet.
const VERSION = 'cat-air-v1';
const CORE = ['./', 'index.html', 'app.css', 'app.js', 'wc-engine.js', 'palette.js', 'lessons.js', 'references.js',
  'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png',
  'ref/dasar.webp', 'ref/senja.webp', 'ref/sungai.webp', 'ref/semangka.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return;
  // Berkas aplikasi: coba jaringan dulu agar pembaruan cepat terlihat, cadangan dari cache.
  // Font: cache dulu, perbarui di latar belakang.
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req).then((r) => { if (r && (r.ok || r.type === 'opaque')) cache.put(req, r.clone()); return r; });
      if (isFont) { if (hit) { net.catch(() => {}); return hit; } return net; }
      try { return await net; } catch (_) { return hit || (req.mode === 'navigate' ? cache.match('index.html') : Response.error()); }
    })
  );
});
