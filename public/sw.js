// Service worker minimal agar Lumora bisa dipasang sebagai aplikasi (PWA).
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
