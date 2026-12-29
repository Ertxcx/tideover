// Network first, so updates arrive at once; the cache is there for when you're offline.
const CACHE = 'tideover-1';
const FILES = ['./', 'index.html', 'css/app.css', 'icon.svg', 'manifest.webmanifest', 'fonts/franklin.woff2', 'fonts/franklin-italic.woff2',
  ...['app', 'core', 'store', 'ui', 'chart', 'dialogs', 'views/today', 'views/activity', 'views/plan', 'views/goals', 'views/insights', 'views/settings', 'views/start'].map(f => `js/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('tideover-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
