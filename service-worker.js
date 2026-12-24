// Vetrivel Exams — network-first app shell; cache version bump expires prior shell.
const CACHE_NAME = 'vetrivel-tnpsc-v21';
const APP_SHELL = [
  '/', '/practice/tnpsc/', '/practice/', '/exams/', '/exams/tnpsc/', '/mock/', '/mock/tnpsc/', '/data/mock-tests/mock-test-01.json', '/data/mock-tests/mock-test-02.json', '/data/mock-tests/mock-test-03.json', '/data/mock-tests/mock-test-04.json', '/data/mock-tests/mock-test-05.json', '/data/mock-tests/mock-test-06.json', '/data/mock-tests/mock-test-07.json', '/data/mock-tests/mock-test-08.json', '/data/mock-tests/mock-test-09.json', '/data/mock-tests/mock-test-10.json', '/current-affairs/', '/about/',
  '/dashboard/', '/auth/login/', '/auth/register/', '/404.html', '/quiz.html', '/manifest.json',
  '/assets/css/tokens.css', '/assets/css/components.css', '/assets/css/pages.css',
  '/assets/js/layout.js', '/assets/js/auth.js', '/assets/js/firebase.js', '/assets/js/exam-practice.js?v=4',
  '/assets/img/logo/logo.png', '/assets/logo.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => Promise.all(APP_SHELL.map(url => cache.add(url).catch(error => console.warn('SW: skip', url, error))))));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url;
  if (/googleapis\.com|gstatic\.com|firebaseio\.com|formsubmit\.co/.test(url)) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)); }
    return response;
  }).catch(() => caches.match(event.request)));
});
