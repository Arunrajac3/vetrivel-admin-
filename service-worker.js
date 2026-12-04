// Vetrivel Exams — Service Worker (v4, complete site)
// NETWORK-FIRST: live files first; cache is only the offline fallback.
// Firebase / Google / formsubmit requests are never intercepted.
const CACHE_NAME = 'vetrivel-exams-v4';
const APP_SHELL = [
  '/', '/practice/tnpsc/', '/exams/', '/practice/', '/mock/', '/current-affairs/', '/about/',
  '/dashboard/', '/auth/login/', '/auth/register/', '/404.html', '/quiz.html', '/manifest.json',
  '/assets/css/tokens.css', '/assets/css/components.css', '/assets/css/pages.css',
  '/assets/js/layout.js', '/assets/img/logo/logo.png', '/assets/logo.png'
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    Promise.all(APP_SHELL.map(u => cache.add(u).catch(err => console.warn('SW: skip', u, err))))));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url;
  if (/googleapis\.com|gstatic\.com|firebaseio\.com|formsubmit\.co/.test(url)) return;
  event.respondWith(fetch(event.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(event.request, copy)); }
    return res;
  }).catch(() => caches.match(event.request)));
});
