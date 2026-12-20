// Service worker Lumora: bisa dipasang sebagai aplikasi, tetap terbuka saat offline, klik notifikasi membuka aplikasi.
const V = 'lumora-v26';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(['/', '/icon-192.png', '/icon-512.png', '/manifest.json']).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.apk') || u.pathname.startsWith('/api/') || u.pathname.startsWith('/admin')) return;
  e.respondWith(fetch(r).then(x => {
    if (x.ok) { const c = x.clone(); caches.open(V).then(h => h.put(r.mode === 'navigate' ? '/' : r, c)); }
    return x;
  }).catch(() => caches.match(r.mode === 'navigate' ? '/' : r).then(h => h || Response.error())));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.length ? l[0].focus() : clients.openWindow('/')));
});
