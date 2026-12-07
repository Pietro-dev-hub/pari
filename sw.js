/* Pari: service worker. Salva i file in cache per usare l'app senza rete.
   Per pubblicare una nuova versione cambia il numero qui sotto. */
const CACHE = 'pari-v1';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'fonts/bricolage-grotesque.woff2',
  'fonts/figtree.woff2',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

/* Installazione: scarica ogni file saltando la cache del browser.
   GitHub Pages tiene i file in cache per 10 minuti: senza "reload"
   si rischia di salvare una copia vecchia. */
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => {
        if (!r.ok) throw new Error(u + ' ' + r.status);
        return c.put(u, r);
      }))))
      .then(() => self.skipWaiting())
  );
});

/* Attivazione: elimina le cache delle versioni precedenti. */
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Prima la rete (massimo 3 secondi), cosi vedi sempre l'ultima versione.
   Se manca la rete o e lenta, usa la copia salvata. */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fromCache = () => cache.match(req, { ignoreSearch: true });
    try {
      const res = await Promise.race([
        fetch(req, { cache: 'no-cache' }),
        new Promise((_, no) => setTimeout(() => no(new Error('lento')), 3000))
      ]);
      if (res && res.ok) { cache.put(req, res.clone()); return res; }
      return (await fromCache()) || res;
    } catch (err) {
      const hit = await fromCache();
      if (hit) return hit;
      if (req.mode === 'navigate') return (await cache.match('index.html')) || Response.error();
      return Response.error();
    }
  })());
});
