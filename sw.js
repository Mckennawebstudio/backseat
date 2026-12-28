// Bump VERSION whenever any file changes, so phones pick up the update.
const VERSION = 'backseat-1';
const FILES = ['./', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'data/imposter.js', 'data/rather.js', 'data/ladder.js', 'data/ladder-accept.js',
  ...['colorsort', 'solitaire', 'ladder', 'code', 'twenty', 'four', 'dots', 'imposter', 'rather', 'timer'].map(g => `games/${g}.js`)];

// addAll is all-or-nothing: a half-downloaded update never replaces a working copy.
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('backseat-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    if (e.request.mode === 'navigate') return (await c.match('index.html')) || fetch(e.request);
    return fetch(e.request);
  }));
});
