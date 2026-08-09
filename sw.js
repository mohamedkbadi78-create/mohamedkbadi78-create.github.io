const CACHE = 'm7badii-v8';
const ASSETS = [
  './',
  './index.html',
  './admin.html',
  './assets/style.css',
  './assets/main.js',
  './assets/admin.js',
  './gallery.json',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './assets/sounds/nature.wav',
  './assets/sounds/coffee.wav',
  './assets/sounds/street.wav',
  './assets/sounds/night.wav'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function networkFirst(req) {
  return fetch(req).then(res => {
    const clone = res.clone();
    caches.open(CACHE).then(c => c.put(req, clone)).catch(() => {});
    return res;
  }).catch(() => caches.match(req));
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) return;

  /* لا تعترض أبداً طلب تحديث الـ SW نفسه */
  if (url.pathname.endsWith('/sw.js') || url.pathname.endsWith('sw.js')) return;

  /* الصفحة والملفات الأساسية: شبكة أولاً حتى تصل التحديثات فوراً */
  if (e.request.mode === 'navigate' || /\.(js|css|json|html)$/.test(url.pathname)) {
    e.respondWith(networkFirst(e.request));
    return;
  }

  /* الصور والأصوات: شبكة أولاً مع الرجوع للكاش عند عدم الاتصال */
  if (url.pathname.includes('/photos/') || url.pathname.includes('/assets/sounds/')) {
    e.respondWith(networkFirst(e.request));
    return;
  }

  e.respondWith(
    caches.match(e.request).then(cached =>
      cached || networkFirst(e.request)
    )
  );
});
