/* SHOOT'N'CATS — офлайн-кеш оболочки + фоновая часть Firebase Cloud Messaging */
const CACHE = 'shootncats-v86';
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
try {
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
  if (self.firebase && self.firebase.messaging) {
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
  }
} catch (e) {
  /* нет сети при обновлении SW — офлайн-кэш и обычные уведомления работают без FCM */
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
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

/* клик по системному уведомлению о приглашении сыграть:
   фокусируем открытую вкладку и передаём ей действие, либо открываем игру */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  const data = e.notification.data || {};
  const action = e.action || 'open';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      let target = null;
      for (let i = 0; i < list.length; i++) {
        if (list[i].url && list[i].url.indexOf(self.location.origin) === 0) { target = list[i]; break; }
      }
      if (target) {
        return target.focus().then(function () {
          try {
            target.postMessage({
              t: 'invite', action: action, from: data.from || '',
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








