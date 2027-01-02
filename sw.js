// App files are served from the cache, so opening never waits for the network.
// Bump VERSION on every release, or phones keep the old files.
const VERSION = 'app-10';
const FILES = ['./', 'style.css', 'app.js', 'config.js', 'habits.js', 'gym.js', 'uni.js', 'uni-view.js',
  'library.js', 'library-view.js', 'goals.js', 'goals-view.js', 'transfer.js', 'transfer-view.js', 'toast.js',
  'gym-view.js', 'manifest.json', 'icon-192.png', 'icon-512.png'];

// All files are fetched together, so one release never mixes with another.
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION)
  .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));

self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'sdk').map(k => caches.delete(k))))));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/__/')) return;
  // The Firebase SDK address includes its version, so a cached copy never goes stale.
  const sdk = url.host === 'www.gstatic.com';
  if (!sdk && url.host !== location.host) return;
  e.respondWith(caches.open(sdk ? 'sdk' : VERSION).then(async cache => {
    const hit = await cache.match(e.request, { ignoreSearch: !sdk });
    if (hit) return hit;
    const res = await fetch(e.request);
    if (sdk && res.ok) cache.put(e.request, res.clone());
    return res;
  }));
});
