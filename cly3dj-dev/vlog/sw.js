// Vlog's own small service worker (#1004). Scope = /vlog/ only, so the phone never installs or updates the
// DirroDJ app's big sw.js (about 52 MB precache) when it opens the vlog page. Nothing is downloaded ahead:
// files are kept the first time the page uses them.
//  - vendor/ (MediaPipe, three.js): served from the phone's copy, never re-checked (they never change)
//  - models/ (avatars, glasses, turntable, slipmat): the phone's copy at once, refreshed quietly behind it
//  - the vlog page and its code: network first (re-checked), the phone's copy if the network is slow or gone
// Bump VLOG_CACHE only to throw everything away (e.g. a broken file got kept).
const VLOG_CACHE = 'vlog-v1';
const NET_WAIT = 2500;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('vlog-') && k !== VLOG_CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const keep = async (cache, req, res) => {
  if (res && res.ok && res.status === 200 && res.type !== 'opaque') { try { await cache.put(req, res.clone()); } catch (e) {} }
  return res;
};

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // CDN fallbacks go straight out
  if (req.headers.has('range') || /\.(mp3|m4a|wav|flac|ogg|mp4|webm|mov)$/i.test(url.pathname)) return;   // media: never kept here
  const p = url.pathname;
  const kind = /\/vendor\//.test(p) ? 'vendor' : /\/models\//.test(p) ? 'model' : 'code';
  e.respondWith((async () => {
    const cache = await caches.open(VLOG_CACHE);
    const hit = await cache.match(req, { ignoreSearch: kind !== 'code' });
    if (kind === 'vendor' && hit) return hit;
    if (kind === 'model' && hit) { e.waitUntil(fetch(req, { cache: 'no-cache' }).then(r => keep(cache, req, r)).catch(() => {})); return hit; }
    const net = fetch(req, { cache: kind === 'code' ? 'no-cache' : 'default' }).then(r => keep(cache, req, r));
    if (!hit) return net;
    let timer;
    const late = new Promise(res => { timer = setTimeout(res, NET_WAIT, 'late'); });
    try {
      const first = await Promise.race([net, late]);
      clearTimeout(timer);
      if (first === 'late') { e.waitUntil(net.catch(() => {})); return hit; }
      return first.ok ? first : hit;
    } catch (err) { clearTimeout(timer); return hit; }
  })());
});
