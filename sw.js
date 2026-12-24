// Ripworks service worker: keeps card pictures, fonts and card lists in the browser, so sets open fast on later visits.
// It never touches the page itself (index.html, ui.js, engine.js), so updates always arrive. Card lists carry ?v= in their
// address, so a new version is simply a new entry.
const DATA = 'rip-data-1', PICS = 'rip-pics-1', MAX_PICS = 6000, KEEP = [DATA, PICS];
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('rip-') && !KEEP.includes(k)) await caches.delete(k);
  // drop card lists from older versions: same file, different ?v=
  const c = await caches.open(DATA), seen = new Map(); for (const r of await c.keys()) { const u = new URL(r.url), base = u.origin + u.pathname, v = +(u.searchParams.get('v') || 0), o = seen.get(base); if (o && o[1] > v) await c.delete(r); else { if (o) await c.delete(o[0]); seen.set(base, [r, v]); } }
  await self.clients.claim();
})()));
const isData = u => u.origin === self.location.origin && /\/data\/.+\.js$/.test(u.pathname) && u.searchParams.has('v');
const isPic = (u, req) => u.origin !== self.location.origin && (req.destination === 'image' || req.destination === 'font' || u.hostname === 'fonts.googleapis.com');
let puts = 0;
async function trim(c) { const keys = await c.keys(); for (let i = 0; i < keys.length - MAX_PICS; i++) await c.delete(keys[i]); } // oldest first
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return; const u = new URL(req.url), name = isData(u) ? DATA : isPic(u, req) ? PICS : null; if (!name) return;
  e.respondWith((async () => {
    const c = await caches.open(name), hit = await c.match(req); if (hit) return hit;
    const res = await fetch(req); // pictures come back opaque (the card sites send no CORS headers); they still show fine
    if (res.ok || res.type === 'opaque') e.waitUntil(c.put(req, res.clone()).then(() => name === PICS && ++puts % 200 === 0 && trim(c)).catch(() => {})); // a full disk only means no caching
    return res;
  })());
});
