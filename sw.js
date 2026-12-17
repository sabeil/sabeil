// Service worker: the site's own files are kept for offline use.
// Data from other sites (Quran, hadith, articles) is cached by the pages
// themselves in "sabeil-data-v1"; this worker never touches cross-site requests.
const VERSION = 'sabeil-site-v5';
const SHELL = [
  './', 'index.html', 'quran.html', 'hadith.html', 'adhkar.html', 'masbaha.html', 'calendar.html', 'duas.html',
  'prophets.html', 'sahaba.html', 'seerah.html', 'read.html', 'contact.html', 'privacy.html', 'sources.html', '404.html',
  'assets/css/sabeil.css', 'assets/css/themes.css', 'assets/js/core.js', 'assets/js/prayer.js', 'assets/js/home.js', 'assets/js/hadith-data.js', 'assets/js/hadith.js', 'assets/js/hijri.js', 'assets/js/zmalet.js',
  'assets/js/quran.js', 'assets/js/adhkar.js', 'assets/js/masbaha.js', 'assets/js/calendar.js', 'assets/js/duas.js',
  'assets/js/stories.js', 'assets/js/stories-data.js', 'assets/js/contact.js', 'assets/js/static.js', 'assets/js/themes.js', 'assets/js/themes-data.js',
  'assets/data/adhkar.json', 'assets/data/hadith-sections.json',
  'assets/img/icon-192.png', 'assets/img/icon-32.png', 'assets/img/bg1.jpg', 'assets/img/bg2.jpg', 'assets/img/bg3.jpg', 'assets/img/bg4.jpg', 'manifest.webmanifest',
  'assets/img/themes/zellige.svg', 'assets/img/themes/arches.svg', 'assets/img/themes/marble.svg', 'assets/img/themes/stars.svg',
  'assets/img/themes/stars-gold.svg', 'assets/img/themes/dunes.svg', 'assets/img/themes/lanterns.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sabeil-site-') && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Same-origin GET only: network first (fresh pages), cache when offline.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    try {
      // 'no-cache' revalidates with the server, so an old copy in the browser's
      // HTTP cache is never served after an update.
      const res = req.mode === 'navigate' ? await fetch(req) : await fetch(req, { cache: 'no-cache' });
      if (res.ok && res.type === 'basic') {
        const c = await caches.open(VERSION);
        await c.put(req, res.clone());
      }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') return (await caches.match('index.html')) || Response.error();
      throw err;
    }
  })());
});
