/* مسار — service worker: يخلّي التطبيق يفتح من غير نت.
   لو نزلت نسخة جديدة من ملفات التطبيق، غيّر الرقم في SHELL_CACHE عشان الكاش القديم يتمسح. */
var SHELL_CACHE = 'masar-shell-v7';
var PACK_HOST = 'raw.githubusercontent.com';
var PARTS = 9;
var SHELL = ['./', './index.html', './site.webmanifest', './icon-192.png', './icon-512.png',
             './apple-touch-icon-180.png', './favicon.ico', './favicon-32.png', './favicon-16.png'];
for (var i = 1; i <= PARTS; i++) SHELL.push('./app_part' + i + '.txt');

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(SHELL_CACHE)
      .then(function (c) {
        return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          if (k !== SHELL_CACHE && k.indexOf('masar-') === 0) return caches.delete(k);
          return null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }

  /* محتوى الدروس (الباك): من النت الأول دايمًا عشان النسخة الجديدة، ومن الكاش لو مفيش نت */
  if (url.hostname === PACK_HOST) {
    e.respondWith(
      caches.open(SHELL_CACHE).then(function (c) {
        return fetch(req).then(function (res) {
          if (res && res.ok) c.put(req.url, res.clone());
          return res;
        }).catch(function (err) {
          return c.match(req.url).then(function (hit) { if (hit) return hit; throw err; });
        });
      })
    );
    return;
  }

  /* أي سيرفر تاني (زي خلاصة الأخبار): سيبها للنت */
  if (url.origin !== self.location.origin) return;

  /* ملفات التطبيق نفسها: من الكاش الأول، وبعدين النت */
  e.respondWith(
    caches.open(SHELL_CACHE).then(function (c) {
      return c.match(req.url).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok && res.type === 'basic') c.put(req.url, res.clone());
          return res;
        }).catch(function (err) {
          if (req.mode === 'navigate') {
            return c.match('./index.html').then(function (x) { return x || c.match('./') || Promise.reject(err); });
          }
          throw err;
        });
      });
    })
  );
});
