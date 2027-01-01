/* SHOOT'N'CATS — офлайн-кеш оболочки + фоновая часть Firebase Cloud Messaging */
const CACHE = 'shootncats-v118';
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/textures.js',
  './js/audio.js',
  './js/map.js',
  './js/models.js',
  './js/postfx.js',
  './js/weather.js',
  './js/net.js',
  './js/net-fb.js',
  './js/relay-config.js',
  './js/net-rtc.js',
  './js/voice.js',
  './js/skins.js',
  './js/profile.js',
  './js/auth.js',
  './js/cloud-sync.js',
  './js/push-config.js',
  './js/push.js',
  './js/social.js',
  './js/missions.js',
  './js/cases.js',
  './js/game.js',
  './js/market.js',
  './js/update.js',
  './vendor/three.min.js',
  './vendor/behavior3.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

/* ============ Firebase Cloud Messaging (фон) ============
   Тот же service worker обслуживает и офлайн-кэш, и push.
   FCM-сообщения приходят data-only (без блока notification),
   поэтому уведомление собираем сами — с вибрацией и кнопками. */
let fcmReady = false;
let fcmTrying = false;
function setupFcm() {
  if (fcmReady || fcmTrying) return;
  fcmTrying = true;
  try {
    // при плохой сети один из скриптов мог не загрузиться — пробуем догрузить по отдельности
    if (!(self.firebase && self.firebase.messaging)) {
      try { importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js'); } catch (e) { }
      try { importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js'); } catch (e) { }
    }
    if (!(self.firebase && self.firebase.messaging)) { fcmTrying = false; return; }
    if (!self.firebase.apps || !self.firebase.apps.length) {
      self.firebase.initializeApp({
        apiKey: 'AIzaSyCCLbjeWlF1slxcoqjPo5yd6lyv6fuJEIY',
        authDomain: 'shootncats.firebaseapp.com',
        databaseURL: 'https://shootncats-default-rtdb.europe-west1.firebasedatabase.app',
        projectId: 'shootncats',
        storageBucket: 'shootncats.firebasestorage.app',
        messagingSenderId: '340495548322',
        appId: '1:340495548322:web:668b8bf304cde3db013cfb'
      });
    }
    const fcmMessaging = self.firebase.messaging();
    fcmMessaging.onBackgroundMessage(function (payload) {
      const d = (payload && payload.data) || {};
      const kind = d.kind || 'invite';
      const title = d.title || (kind === 'invite' ? 'Приглашение сыграть' : 'SHOOT\'N\'CATS');
      const opts = {
        body: d.body || '',
        icon: 'icons/icon-192.png',
        badge: 'icons/icon-192.png',
        tag: d.tag || ('sc-' + (d.sender || Date.now())),
        renotify: true,
        vibrate: [180, 90, 180, 90, 260],
        data: { from: d.sender || '', room: d.room || '', kind: kind, ts: d.ts || Date.now() }
      };
      if (kind === 'invite' && d.room) {
        opts.actions = [
          { action: 'accept', title: 'ПРИНЯТЬ' },
          { action: 'decline', title: 'ОТКЛОНИТЬ' }
        ];
      }
      return self.registration.showNotification(title, opts);
    });
    fcmReady = true;
  } catch (e) {
    /* нет сети при старте SW — попробуем ещё раз по сообщению FCM_INIT от страницы */
  }
  fcmTrying = false;
}
setupFcm();

/* страховка: если Firebase SDK так и не загрузился, показываем хотя бы общее уведомление,
   а для следующих сообщений пробуем догрузить SDK */
self.addEventListener('push', function (e) {
  if (fcmReady) return;
  try {
    e.waitUntil(self.registration.showNotification('SHOOT\'N\'CATS', {
      body: 'Есть новое уведомление — откройте игру',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      tag: 'sc-generic',
      renotify: true,
      data: { kind: 'notify', t: 'invite' }
    }));
  } catch (err) { }
  setupFcm();
});

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      // cache: 'reload' — чтобы новый воркер не взял старую копию из HTTP-кэша
      return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  let replaced = false;
  e.waitUntil(
    caches.keys().then(function (keys) {
      const old = keys.filter(function (k) { return k !== CACHE; });
      replaced = old.some(function (k) { return k.indexOf('shootncats-') === 0; });
      return Promise.all(old.map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }).then(function () {
      if (!replaced) return;
      // сообщаем открытым вкладкам, что оболочка в кэше уже обновлена
      return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
        list.forEach(function (c) {
          try { c.postMessage({ t: 'sw-update' }); } catch (err) { }
        });
      });
    })
  );
});

/* страница может попросить немедленно активировать ожидающий воркер
   или повторить загрузку Firebase SDK, если при старте воркера не было сети */
self.addEventListener('message', function (e) {
  if (e.data && e.data.t === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.t === 'FCM_INIT') setupFcm();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  e.respondWith(
    caches.match(e.request).then(function (hit) {
      if (hit) return hit;
      return fetch(e.request).then(function (resp) {
        if (resp && resp.status === 200) {
          const copy = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return resp;
      }).catch(function () {
        return caches.match('./index.html');
      });
    })
  );
});

/* клик по системному уведомлению:
   для приглашения — фокусируем вкладку и передаём действие;
   для обновления — перезагружаем игру на актуальную версию. */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  const data = e.notification.data || {};
  const action = e.action || 'open';
  const isUpdate = data.kind === 'update' || data.t === 'update' || action === 'update';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      let target = null;
      for (let i = 0; i < list.length; i++) {
        if (list[i].url && list[i].url.indexOf(self.location.origin) === 0) { target = list[i]; break; }
      }
      if (target) {
        // фокус окна может быть запрещён (например, фоновой вкладке) —
        // действие всё равно доставляем странице
        const focused = (typeof target.focus === 'function')
          ? target.focus().catch(function () { })
          : Promise.resolve();
        if (isUpdate) {
          return focused.then(function () {
            // navigate обновляет даже старую вкладку, где ещё нет модуля Update
            if (typeof target.navigate === 'function') {
              return target.navigate(target.url).catch(function () {
                try { target.postMessage({ t: 'update', action: 'update', kind: 'update' }); } catch (err) { }
              });
            }
            try { target.postMessage({ t: 'update', action: 'update', kind: 'update' }); } catch (err) { }
          });
        }
        return focused.then(function () {
          try {
            target.postMessage({
              t: data.t || 'invite', action: action, from: data.from || '',
              room: data.room || '', kind: data.kind || ''
            });
          } catch (err) { }
        });
      }
      const url = (action === 'accept' && data.room)
        ? ('./?room=' + encodeURIComponent(data.room))
        : './';
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});








