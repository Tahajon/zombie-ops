/* ZOMBIE OPS service worker — نسخه 2026.12.01-2210-085e819b */
const VERSION = "2026.12.01-2210-085e819b";
const CACHE = 'zombie-ops-' + VERSION;
const CORE = ['./', './index.html', './manifest.webmanifest', './version.json', './icon-192.png', './icon-512.png'];

// هر فایل با پارامتر نسخه گرفته می‌شود تا کش CDN (گیت‌هاب/نتلیفای) نسخه‌ی کهنه تحویل ندهد؛
// ولی در کش با کلید تمیز ذخیره می‌شود تا ناوبری آفلاین کار کند.
const CORE_KEYED = [
  ['./', './?v=' + encodeURIComponent(VERSION)],
  ['./index.html', './index.html?v=' + encodeURIComponent(VERSION)],
  ['./manifest.webmanifest', './manifest.webmanifest?v=' + encodeURIComponent(VERSION)],
  ['./version.json', './version.json?v=' + encodeURIComponent(VERSION)],
  ['./icon-192.png', './icon-192.png?v=' + encodeURIComponent(VERSION)],
  ['./icon-512.png', './icon-512.png?v=' + encodeURIComponent(VERSION)],
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CORE_KEYED.map(async ([key, url]) => {
      try {
        const res = await fetch(url, { cache: 'no-store', redirect: 'follow' });
        if (res && res.ok) await c.put(key, res.clone());
      } catch (err) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data === 'VERSION' && e.source) e.source.postMessage({ version: VERSION });
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // نسخه همیشه از شبکه (برای تشخیص آپدیت)، با فالبک کش
  if (url.pathname.endsWith('/version.json')) {
    e.respondWith(fetch(req, { cache: 'no-store' }).catch(() => caches.match(req)));
    return;
  }

  // درخواست‌های ناوبری: همیشه index.html کش‌شده (آفلاین کامل)
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cached = await caches.match('./index.html');
      if (cached) return cached;
      try { return await fetch(req); } catch (err) { return Response.error(); }
    })());
    return;
  }

  // بقیه: cache-first + به‌روزرسانی کش
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        const c = await caches.open(CACHE);
        c.put(req, res.clone());
      }
      return res;
    } catch (err) {
      return (await caches.match('./index.html')) || Response.error();
    }
  })());
});
