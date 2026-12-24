/* ==========================================================
   sw.js · v32.0 精品智能论坛版 Service Worker（PWA 离线外壳）
   ----------------------------------------------------------
   策略：
     · /api/* 一律走网络，绝不缓存（数据必须实时）
     · 页面导航：网络优先，断网回落到缓存的 index.html
     · 静态资源（js/css/svg/png）：先给缓存，同时后台更新（stale-while-revalidate）
   ========================================================== */
var CACHE = 'yandan-v32.0-301';
var CORE = [
  './', './index.html', './manifest.webmanifest?v=301', './icon.svg?v=301',
  './app.css?v=301', './css/v15.css?v=301', './css/v23.css?v=301',
  './css/ai-tech.css?v=301', './css/ai-dashboard.css?v=301', './css/ai-compose.css?v=301', './css/edu-studio.css?v=301',
  './css/v31-live.css?v=301', './css/v32-polish.css?v=301', './js/v31-live.js?v=301', './js/v32-ai-forum.js?v=301', './js/v32-polish.js?v=301',
  './js/ai-dashboard.js?v=301', './js/ai-tech.js?v=301', './js/ai-compose.js?v=301', './js/edu-studio.js?v=301'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return; /* 接口不缓存 */
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(function () { return caches.match('./index.html'); }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) {
    var net = fetch(req).then(function (res) {
      if (res && res.ok && /\.(js|css|svg|png|jpg|woff2?)$/i.test(url.pathname)) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () { return hit; });
    return hit || net;
  }));
});
