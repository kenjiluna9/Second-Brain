// Network first, cache as offline fallback (app files and the Firebase SDK).
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || ![location.host, 'www.gstatic.com'].includes(url.host) || url.pathname.startsWith('/__/')) return;
  e.respondWith(caches.open('v1').then(async cache => {
    try {
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(e.request);
      if (hit) return hit;
      throw err;
    }
  }));
});
