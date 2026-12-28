// Interior Dezign Studio OS — service worker (v2)
// • Opens like an app even with no internet: the app and its libraries are kept on the device.
// • Always loads the newest version when online (network first), the saved copy only when offline.
// • Shows notifications and opens the app when one is tapped.
const CACHE = 'ids-app-v6';
const CORE = ['./', './index.html', './v2/', './classic.html', './engine/ids-engine.js', './manifest.json', './icon-192.png', './icon-512.png', './room.jpg'];
const LIB_HOSTS = ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter(k => k.startsWith('ids-app-') && k !== CACHE).map(k => caches.delete(k)));
  await self.clients.claim();
})()));

const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  // app pages (index, sign, work): newest from the network, saved copy when offline or very slow
  if (sameOrigin && (req.mode === 'navigate' || /\.(html|json|png|jpg|js|css|gs)$/.test(url.pathname) || url.pathname.endsWith('/'))) {
    if (url.pathname.endsWith('/sw.js')) return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await withTimeout(fetch(req), req.mode === 'navigate' ? 6000 : 10000);
        if (res && res.ok) cache.put(req.mode === 'navigate' ? new Request(url.origin + url.pathname) : req, res.clone()).catch(() => {});
        return res;
      } catch (err) {
        const hit = await cache.match(req.mode === 'navigate' ? url.origin + url.pathname : req, { ignoreSearch: true })
          // a page of the new design falls back to the saved new design (never to the front page, which only forwards here)
          || (req.mode === 'navigate' ? (/\/v2\//.test(url.pathname) ? await cache.match('./v2/') : await cache.match('./index.html') || await cache.match('./')) : null);
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }
  // PDF / Excel / ZIP libraries and fonts: use the saved copy, refresh it in the background
  if (LIB_HOSTS.includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(req);
      const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {}); return res; });
      if (hit) { net.catch(() => {}); return hit; }
      return net;
    })());
  }
  // everything else (Google, Drive, Apps Script helpers) goes straight to the network
});

// a new lead from the studio's helper (Web Push): show it, even with the app closed.
// If the app is open on screen, it shows its own pop-up instead, so only tell it to look now.
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { title: event.data ? event.data.text() : '' }; }
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const onScreen = all.find(c => c.visibilityState === 'visible' && c.focused);
    if (onScreen && d.tag !== 'ids-test') { onScreen.postMessage({ type: 'push', data: d.data || {} }); return; }
    await self.registration.showNotification(d.title || 'New lead', { body: d.body || '', tag: d.tag || 'ids-new-lead', renotify: true, icon: 'icon-192.png', badge: 'icon-192.png', data: d.data || { tab: 'leads' } });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = event.notification.data || {};
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const scope = self.registration.scope;
    // the studio app is in v2/ (the old one, classic.html, is only a backup)
    let win = all.find(c => c.url.startsWith(scope + 'v2/')) || all.find(c => c.url.startsWith(scope));
    if (win) { try { await win.focus(); } catch (e) { /* ignore */ } }
    else { win = await self.clients.openWindow(scope + 'v2/'); }
    if (win) setTimeout(() => win.postMessage({ type: 'open', data }), win.url ? 300 : 1500);
  })());
});
