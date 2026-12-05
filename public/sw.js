/* Tom service worker: installable, and usable offline once opened.
   - The app shell (page, script, styles, art, icons) is cached on install.
   - Recipes come from the cache straight away and refresh in the background.
   - Profiles, ratings, the plan and the shopping list try the network first and fall back to the last copy.
   - Photos are cached as you browse, capped so they don't grow forever.
   Bump VERSION whenever the app's files change so phones pick up the new version. */
const VERSION = 'tom-2026-12-05d';
const SHELL = `${VERSION}-shell`;
const DATA = 'tom-data';
const IMG = 'tom-img';
const FONTS = 'tom-fonts';
const SHELL_FILES = ['/', '/app.css', '/js/app.js', '/js/lib.js', '/manifest.webmanifest',
  '/art/tomato.webp', '/art/garlic.webp', '/art/chilli.webp', '/art/onion.webp', '/art/carrot.webp',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png', '/icons/favicon-64.png'];
const MAX_IMAGES = 500;
const CODE = new Set(['/app.css', '/js/app.js', '/js/lib.js', '/manifest.webmanifest']);
const NETWORK_FIRST = new Set(['/api/profiles', '/api/state', '/api/shop', '/api/plan', '/api/myrecipes', '/api/activity']);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    // clear old app shells, and everything left over from the Two Plates days
    await Promise.all(keys.filter(k => (k.endsWith('-shell') && k !== SHELL) || k.startsWith('tp-')).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function networkFirst(req, cacheName, key) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(key || req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(key || req);
    if (hit) return hit;
    throw err;
  }
}
async function staleWhileRevalidate(req, cacheName, e) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const fresh = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
  if (hit) { e.waitUntil(fresh); return hit; }
  return (await fresh) || new Response('', { status: 504 });
}
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}
async function cacheFirstImage(req, e) {
  const cache = await caches.open(IMG);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok) { await cache.put(req, res.clone()); e.waitUntil(trim(IMG, MAX_IMAGES)); }
    return res;
  } catch (err) { return new Response('', { status: 504 }); }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') { e.respondWith(networkFirst(req, SHELL, '/')); return; }
    // page code: always fetch the latest when online, so fixes show up straight away; cached copy for offline
    if (CODE.has(url.pathname)) { e.respondWith(networkFirst(new Request(url.pathname, { cache: 'no-cache' }), SHELL, url.pathname)); return; }
    if (url.pathname === '/api/recipes') { e.respondWith(staleWhileRevalidate(req, DATA, e)); return; }
    if (NETWORK_FIRST.has(url.pathname)) { e.respondWith(networkFirst(new Request(url.pathname, { credentials: 'same-origin', cache: 'no-store' }), DATA, url.pathname)); return; }
    if (url.pathname.startsWith('/api/img/') || url.pathname.startsWith('/.netlify/images')) { e.respondWith(cacheFirstImage(req, e)); return; }
    if (url.pathname.startsWith('/api/')) return;
    e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(staleWhileRevalidate(req, FONTS, e));
});
