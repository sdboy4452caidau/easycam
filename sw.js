// EasyCAM service worker — offline app shell (stale-while-revalidate), 3D library cached after first load
const V = 'easycam-v3.16.0';
const ASSETS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./app.core.min.js", "./app.lazy.min.js"];
const CDN = ["https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js", "https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/controls/OrbitControls.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(ASSETS).catch(() => null).then(() => Promise.all(CDN.map(u => fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => null)))))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('easycam-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url), mine = url.origin === location.origin, lib = CDN.includes(req.url) || /fonts\.(googleapis|gstatic)\.com/.test(url.host);
  if (!mine && !lib) return;
  if (mine && /version\.json$/.test(url.pathname)) return; // update check always goes to the network
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(req, { ignoreSearch: mine });
    const net = fetch(mine ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const r = await net; return r || (req.mode === 'navigate' ? c.match('./index.html') : new Response('', { status: 504 }));
  }));
});
