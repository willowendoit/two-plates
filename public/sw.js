/* Two Plates service worker: makes the site installable and usable offline.
   - The app shell (page, icons, manifest) is cached on install.
   - Recipes come from the cache straight away and refresh in the background.
   - Ratings and the shopping list try the network first and fall back to the last copy.
   - Recipe photos are cached as you browse (capped so they don't grow forever).
   Bump VERSION whenever public/index.html changes so phones pick up the new page. */
const VERSION = 'tp-2026-12-03b';
const SHELL = `${VERSION}-shell`;
const DATA = 'tp-data';
const IMG = 'tp-img';
const FONTS = 'tp-fonts';
const SHELL_FILES = ['/', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png', '/icons/favicon-32.png'];
const MAX_IMAGES = 400;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.endsWith('-shell') && k !== SHELL).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function networkFirst(req, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(fallbackUrl || req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(fallbackUrl || req);
    if (hit) return hit;
    throw err;
  }
}

async function staleWhileRevalidate(req, cacheName, e) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const fresh = fetch(req).then(res => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
  if (hit) { e.waitUntil(fresh); return hit; }
  const res = await fresh;
  return res || new Response('', { status: 504 });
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
  } catch (err) {
    return new Response('', { status: 504 });
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin) {
    if (req.mode === 'navigate') { e.respondWith(networkFirst(req, SHELL, '/')); return; }
    if (url.pathname === '/api/recipes') { e.respondWith(staleWhileRevalidate(req, DATA, e)); return; }
    if (url.pathname === '/api/state' || url.pathname === '/api/shop') {
      // An explicit no-store fetch (pull to refresh the list) still falls back offline.
      e.respondWith(networkFirst(new Request(url.pathname, { credentials: 'same-origin', cache: 'no-store' }), DATA, url.pathname));
      return;
    }
    if (url.pathname.startsWith('/api/')) return;
    if (url.pathname.startsWith('/.netlify/images')) { e.respondWith(cacheFirstImage(req, e)); return; }
    e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(staleWhileRevalidate(req, FONTS, e));
  }
});
