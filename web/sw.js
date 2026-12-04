// Cache do app: abre rapido e funciona 100% sem internet (Android, iPhone e computador).
const VERSION = 'biblia-v2';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'fonts/fonts.css',
  'fonts/CormorantGaramond-500-latin.woff2',
  'fonts/CormorantGaramond-500-latin-ext.woff2',
  'fonts/CormorantGaramond-500i-latin.woff2',
  'fonts/CormorantGaramond-500i-latin-ext.woff2',
  'fonts/CormorantGaramond-600-latin.woff2',
  'fonts/CormorantGaramond-600-latin-ext.woff2',
  'fonts/Literata-400-latin.woff2',
  'fonts/Literata-400-latin-ext.woff2',
  'fonts/Literata-400i-latin.woff2',
  'fonts/Literata-400i-latin-ext.woff2',
  'fonts/Literata-600-latin.woff2',
  'fonts/Literata-600-latin-ext.woff2',
  'icons/icon.svg',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'data/indice.js',
  'data/plano.js',
  'data/conforto.js',
  'data/versoes.js',
  'data/arc.js'
];
const LIVROS = Array.from({ length: 66 }, (_, i) => `data/l${String(i + 1).padStart(2, '0')}.js`);

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION).then(async c => {
      await c.addAll(SHELL);
      // pre-cacheia os 66 livros para funcionar 100% offline mesmo sem abrir antes
      await Promise.allSettled(LIVROS.map(u => c.add(u)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro (pega atualizacoes); cache como reserva sem internet.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./')))
  );
});
