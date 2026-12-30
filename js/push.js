/* ============================================================
   SHOOT'N'CATS — Firebase Cloud Messaging (push на телефон).
   FCM бесплатен; отправку приглашений делает бесплатный
   Cloudflare Worker из папки push-worker/ (см. README).
   Клиент получает FCM-токен, хранит его в push/<uid> (ветка закрыта:
   владелец пишет/читает только свой узел, воркер читает через сервисный аккаунт)
   и просит воркер отправить push другу при приглашении/сообщении.
   Настройки (VAPID-ключ и URL воркера) задаются ТОЛЬКО в коде —
   в js/push-config.js; игроки ничего не настраивают и не меняют.
   ============================================================ */
window.Push = (function () {
  'use strict';

  const BASE = 'push';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const UID_KEY = 'dustyard.market.uid.v1';

  const cfg = { vapidKey: '', workerUrl: '' };
  let db = null;
  let fcm = null;
  let reg = null;
  let token = null;
  let tokenHandler = null;
  let initing = null;
  let subPromise = null;
  let enabledPref = false;
  let lastErr = '';
  let nativePerm = 'default';
  let nativeWaiters = [];
  let nativeInited = false;

  function $(id) { return document.getElementById(id); }

  // Нативный APK (Capacitor): уведомления идут через нативный FCM-плагин,
  // а не через service worker/веб-пуш, который в WebView не работает.
  // В онлайн-режиме (server.url на сайт) мост Capacitor и методы плагина
  // внедряет сам WebView, поэтому берём Capacitor.Plugins.PushNotifications;
  // в офлайн-сборке (www внутри APK) есть ещё и глобальный UMD-плагин.
  function nativePlugin() {
    try {
      if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
        const cp = window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications;
        if (cp) return cp;
        const p = window.capacitorPushNotifications && window.capacitorPushNotifications.PushNotifications;
        if (p) return p;
      }
    } catch (e) { }
    return null;
  }
  function isNativeApp() { return !!nativePlugin(); }
  // addListener в нативном мосте возвращает {remove}, а в UMD-плагине — Promise;
  // безопасно проглатываем оба варианта
  function addNativeListener(p, ev, cb) {
    try {
      const r = p.addListener(ev, cb);
      if (r && typeof r.catch === 'function') r.catch(function () { });
    } catch (e) { }
  }
  function mapNativePerm(r) {
    const v = r && r.receive;
    if (v === 'granted') return 'granted';
    if (v === 'denied') return 'denied';
    return 'default';
  }

  function notifyPerm() {
    if (isNativeApp()) return nativePerm;
    try {
      if (typeof Notification === 'undefined') return 'unsupported';
      return Notification.permission || 'default';
    } catch (e) { return 'unsupported'; }
  }
  function getPerm() { return notifyPerm(); }
  function askPerm() {
    if (isNativeApp()) {
      const p = nativePlugin();
      return Promise.resolve(p.requestPermissions()).then(function (res) {
        nativePerm = mapNativePerm(res);
        updateUi();
        return nativePerm;
      }).catch(function () { return nativePerm; });
    }
    return new Promise(function (resolve) {
      try {
        if (typeof Notification === 'undefined' || !Notification.requestPermission) { resolve('unsupported'); return; }
        const r = Notification.requestPermission(function (res) { resolve(res || Notification.permission); });
        if (r && typeof r.then === 'function') {
          r.then(function (res) { resolve(res || Notification.permission); }, function () { resolve(Notification.permission); });
        }
      } catch (e) { resolve(notifyPerm()); }
    });
  }

  function isSupported() {
    if (isNativeApp()) return true;
    return typeof navigator !== 'undefined' && 'serviceWorker' in navigator &&
      typeof Notification !== 'undefined';
  }

  function hasVapid() { return !!cfg.vapidKey; }
  function hasWorker() { return !!cfg.workerUrl; }
  function isActive() {
    if (isNativeApp()) return !!(token && nativePerm === 'granted');
    return !!(token && hasVapid() && notifyPerm() === 'granted');
  }

  // единственный источник настроек — код (js/push-config.js)
  function loadCodeConfig() {
    const p = window.PUSH_CONFIG || {};
    cfg.vapidKey = String(p.vapidKey || '').trim();
    cfg.workerUrl = String(p.workerUrl || '').trim().replace(/\/+$/, '');
  }

  function validUid(id) {
    return /^u\d{8}$/.test(String(id || '')) || /^[A-Za-z0-9_-]{20,64}$/.test(String(id || ''));
  }

  function myUid() {
    try { if (window.Auth && Auth.uid) return Auth.uid; } catch (e) { }
    try { if (window.Social && Social.uid) return Social.uid; } catch (e) { }
    try { if (window.Market && Market.uid) return Market.uid; } catch (e) { }
    try {
      const v = localStorage.getItem(UID_KEY);
      if (v && /^u\d{8}$/.test(v)) return v;
    } catch (e) { }
    return null;
  }

  function hashStr(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function tokenKey(t) {
    const tail = String(t).slice(-10).replace(/[^A-Za-z0-9_-]/g, '');
    return 't_' + hashStr(t) + '_' + (tail || 'x');
  }

  function ensureDb() {
    if (db) return Promise.resolve(db);
    if (!window.NetFB || !NetFB.ensureDb) return Promise.reject(new Error('Firebase недоступен'));
    return NetFB.ensureDb().then(function (database) { db = database; return db; });
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Не загрузился ' + src)); };
      document.head.appendChild(s);
    });
  }

  function ensureSdk() {
    if (window.firebase && window.firebase.messaging) return Promise.resolve();
    if (window.firebase && window.firebase.apps && window.firebase.apps.length) {
      // приложение уже создано (NetFB), нужен только модуль messaging
      return loadScript(SDK + 'firebase-messaging-compat.js');
    }
    return loadScript(SDK + 'firebase-app-compat.js')
      .then(function () { return loadScript(SDK + 'firebase-messaging-compat.js'); });
  }

  function ensureApp() {
    if (!window.firebase) throw new Error('Firebase SDK не загружен');
    if (!window.firebase.apps || !window.firebase.apps.length) {
      const c = (window.NetFB && NetFB.getConfig) ? NetFB.getConfig() : (window.PUSH_CONFIG || {});
      window.firebase.initializeApp(c);
    }
    return window.firebase.app();
  }

  function getReg() {
    if (!('serviceWorker' in navigator)) return Promise.reject(new Error('Service Worker не поддерживается'));
    return navigator.serviceWorker.ready.catch(function () {
      return navigator.serviceWorker.register('sw.js');
    }).then(function (r) {
      reg = r;
      return r;
    });
  }

  function statusLine() {
    if (isNativeApp()) {
      if (nativePerm === 'denied') return { text: 'Уведомления запрещены в настройках телефона', kind: 'bad' };
      if (nativePerm !== 'granted') return { text: 'Нажмите «ВКЛЮЧИТЬ УВЕДОМЛЕНИЯ», чтобы подключить push', kind: 'wait' };
      if (token) return { text: 'FCM (приложение) активен · push придут, даже когда приложение закрыто', kind: 'ok' };
      if (lastErr && /FIS_AUTH_ERROR|API key|PERMISSION_DENIED|SERVICE_NOT_AVAILABLE/i.test(lastErr)) {
        return { text: 'FCM не настроен: google-services.json не от проекта shootncats или не совпадает SHA‑1 подписи', kind: 'bad' };
      }
      if (lastErr) return { text: 'FCM: ошибка подключения — ' + lastErr, kind: 'bad' };
      return { text: 'FCM: подключение…', kind: 'wait' };
    }
    if (!isSupported()) return { text: 'Push-уведомления: не поддерживаются браузером', kind: 'bad' };
    const perm = notifyPerm();
    if (!hasVapid()) {
      return { text: 'Push-уведомления (FCM): не подключены в этой сборке', kind: '' };
    }
    if (perm === 'denied') return { text: 'Уведомления запрещены в настройках браузера', kind: 'bad' };
    if (perm !== 'granted') return { text: 'Нажмите «ВКЛЮЧИТЬ УВЕДОМЛЕНИЯ», чтобы подключить push', kind: 'wait' };
    if (token) {
      return {
        text: 'FCM активен · push придут, даже если браузер закрыт' + (hasWorker() ? '' : ' (отправка пока не настроена)'),
        kind: hasWorker() ? 'ok' : 'wait'
      };
    }
    if (lastErr) return { text: 'FCM: ошибка подключения — ' + lastErr, kind: 'bad' };
    return { text: 'FCM: подключение…', kind: 'wait' };
  }

  function updateUi() {
    const st = statusLine();
    const b = $('frPushStatus');
    if (b) {
      b.textContent = st.text;
      b.className = 'fr-sub' + (st.kind === 'ok' ? ' ok' : st.kind === 'bad' ? ' bad' : '');
    }
    if (window.Social && Social.refreshNotifyUi) {
      try { Social.refreshNotifyUi(); } catch (e) { }
    }
  }

  function saveToken(t) {
    const u = myUid();
    if (!db || !u || !t) return Promise.resolve(false);
    const data = { token: t, ts: Date.now(), ua: String(navigator.userAgent || '').slice(0, 160) };
    if (isNativeApp()) data.native = true;
    return db.ref(BASE + '/' + u + '/' + tokenKey(t)).set(data).then(function () {
      return true;
    }).catch(function (e) {
      lastErr = String(e && e.message || e);
      return false;
    });
  }

  function removeTokenEntry(t) {
    const u = myUid();
    if (!db || !u || !t) return Promise.resolve();
    return db.ref(BASE + '/' + u + '/' + tokenKey(t)).remove().catch(function () { });
  }

  function setupNativeListeners() {
    const p = nativePlugin();
    if (!p || nativeInited) return;
    nativeInited = true;
    try {
      p.createChannel({
        id: 'shootncats', name: 'Уведомления игры', description: 'Приглашения сыграть и сообщения',
        importance: 5, visibility: 1, vibration: true, lights: true, lightColor: '#FF9D2E', sound: 'default'
      }).catch(function () { });
    } catch (e) { }
    addNativeListener(p, 'registration', function (t) {
      const v = t && t.value;
      if (!v) return;
      token = v; lastErr = '';
      saveToken(v).then(updateUi);
      updateUi();
      const ws = nativeWaiters; nativeWaiters = [];
      ws.forEach(function (fn) { try { fn(true); } catch (e) { } });
    });
    addNativeListener(p, 'registrationError', function (e) {
      lastErr = String((e && (e.error || e.message)) || e || 'ошибка FCM');
      updateUi();
      const ws = nativeWaiters; nativeWaiters = [];
      ws.forEach(function (fn) { try { fn(false); } catch (err) { } });
    });
    addNativeListener(p, 'pushNotificationActionPerformed', function (ev) {
      const n = ev && ev.notification;
      const d = (n && n.data) || {};
      try {
        window.dispatchEvent(new CustomEvent('nativePushAction', { detail: d }));
      } catch (e) { }
    });
    addNativeListener(p, 'pushNotificationReceived', function () {
      if (window.Social && Social.refreshNotifyUi) { try { Social.refreshNotifyUi(); } catch (e) { } }
    });
  }

  function doSubscribeNative() {
    const p = nativePlugin();
    if (!p) return Promise.resolve(false);
    setupNativeListeners();
    return ensureDb().then(function () {
      return p.requestPermissions();
    }).then(function (res) {
      nativePerm = mapNativePerm(res);
      updateUi();
      if (nativePerm !== 'granted') throw new Error('Уведомления не разрешены');
      const wait = new Promise(function (resolve) {
        if (token) { resolve(true); return; }
        nativeWaiters.push(resolve);
        setTimeout(function () { resolve(!!token); }, 9000);
      });
      return Promise.resolve(p.register()).then(function () { return wait; });
    }).then(function () {
      if (token) return saveToken(token);
      return !!token;
    }).then(function (ok) {
      if (!ok && !lastErr) lastErr = 'Не удалось получить FCM-токен';
      return !!ok;
    }).catch(function (e) {
      lastErr = String(e && e.message || e);
      return false;
    }).then(function (r) { updateUi(); return r; });
  }

  function doSubscribe() {
    if (isNativeApp()) {
      if (subPromise) return subPromise;
      subPromise = doSubscribeNative().then(function (r) { subPromise = null; return r; });
      return subPromise;
    }
    if (subPromise) return subPromise;
    if (!fcm || !hasVapid()) return Promise.resolve(false);
    if (notifyPerm() !== 'granted') return Promise.resolve(false);
    const vapid = cfg.vapidKey;
    subPromise = getReg().then(function (r) {
      reg = r;
      const opts = { vapidKey: vapid };
      try { opts.serviceWorkerRegistration = r; } catch (e) { }
      return fcm.getToken(opts);
    }).then(function (t) {
      if (!t) throw new Error('Пустой FCM-токен');
      token = t;
      lastErr = '';
      return saveToken(t);
    }).then(function () {
      if (!tokenHandler && fcm) {
        try {
          tokenHandler = function (t) {
            if (!t) return;
            token = t;
            saveToken(t).then(updateUi);
            updateUi();
          };
          fcm.onTokenRefresh(tokenHandler);
        } catch (e) { }
      }
      return true;
    }).catch(function (e) {
      lastErr = String(e && e.message || e);
      token = null;
      return false;
    }).then(function (r) {
      subPromise = null;
      updateUi();
      return r;
    });
    return subPromise;
  }

  function doUnsubscribe() {
    const old = token;
    token = null;
    updateUi();
    const jobs = [];
    if (old) jobs.push(removeTokenEntry(old));
    if (isNativeApp()) {
      try {
        const p = nativePlugin();
        const pr = p && p.unregister();
        if (pr && pr.catch) jobs.push(pr.catch(function () { }));
      } catch (e) { }
      return Promise.all(jobs).then(function () { updateUi(); return true; });
    }
    if (fcm) {
      try {
        const p = fcm.deleteToken(old || undefined);
        if (p && p.catch) jobs.push(p.catch(function () { }));
      } catch (e) { }
    }
    return Promise.all(jobs).then(function () { updateUi(); return true; });
  }

  // включить/выключить подписку (вызывается из social.js при переключении уведомлений)
  function sync(want) {
    enabledPref = !!want;
    updateUi();
    if (isNativeApp()) {
      if (!initing) init();
      return Promise.resolve(initing).then(function () {
        if (!enabledPref) return doUnsubscribe();
        return doSubscribe();
      });
    }
    if (!isSupported()) return Promise.resolve(false);
    if (!enabledPref) return doUnsubscribe();
    if (!hasVapid()) return Promise.resolve(false);
    if (!initing) {
      return init().then(function () { return sync(enabledPref); });
    }
    return initing.then(function () {
      if (!enabledPref) return false;
      return doSubscribe();
    });
  }

  function init() {
    if (initing) return initing;
    loadCodeConfig();
    if (isNativeApp()) {
      setupNativeListeners();
      initing = Promise.resolve(window.Auth && Auth.whenReady ? Auth.whenReady() : null).then(function () {
        return ensureDb().catch(function () { return null; });
      }).then(function () {
        return nativePlugin().checkPermissions();
      }).then(function (res) {
        nativePerm = mapNativePerm(res);
        lastErr = '';
        updateUi();
        if (nativePerm === 'granted') {
          enabledPref = true;
          return doSubscribe();
        }
        return true;
      }).catch(function (e) {
        lastErr = String(e && e.message || e);
        updateUi();
        return false;
      });
      return initing;
    }
    initing = Promise.resolve(window.Auth && Auth.whenReady ? Auth.whenReady() : null).then(function () {
      return ensureDb();
    }).then(function () {
      return ensureSdk();
    }).then(function () {
      ensureApp();
      if (window.firebase.messaging && firebase.messaging.isSupported && !firebase.messaging.isSupported()) {
        throw new Error('FCM не поддерживается этим браузером');
      }
      fcm = window.firebase.messaging();
      fcm.onMessage(function (payload) {
        // вкладка открыта: при видимой странице хватает баннера/локального уведомления,
        // при свёрнутой — показываем системное, если FCM не успел сам
        if (document.hidden && payload) showForeground(payload);
      });
      return getReg();
    }).then(function () {
      lastErr = '';
      updateUi();
      if (enabledPref && hasVapid() && notifyPerm() === 'granted') return doSubscribe();
      return true;
    }).catch(function (e) {
      lastErr = String(e && e.message || e);
      updateUi();
      return false;
    });
    return initing;
  }

  function showForeground(payload) {
    const d = (payload && payload.data) || {};
    if (notifyPerm() !== 'granted') return;
    const title = d.title || 'SHOOT\'N\'CATS';
    const kind = d.kind || 'invite';
    const opts = {
      body: d.body || '',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      tag: d.tag || ('sc-' + (d.from || Date.now())),
      vibrate: [180, 90, 180, 90, 260],
      data: { from: d.from || '', room: d.room || '', kind: kind }
    };
    if (kind === 'invite' && d.room) {
      opts.actions = [{ action: 'accept', title: 'ПРИНЯТЬ' }, { action: 'decline', title: 'ОТКЛОНИТЬ' }];
    }
    try { if (navigator.vibrate) navigator.vibrate(opts.vibrate); } catch (e) { }
    try {
      if (reg && reg.showNotification) reg.showNotification(title, opts).catch(function () { });
      else if (self.registration) self.registration.showNotification(title, opts);
    } catch (e) { }
  }

  function sendTo(toUid, payload) {
    if (!hasWorker() || !toUid || !validUid(toUid)) return Promise.resolve(false);
    if (!payload || typeof payload !== 'object') return Promise.resolve(false);
    const body = Object.assign({ to: String(toUid) }, payload);
    const url = cfg.workerUrl.replace(/\/+$/, '') + '/push';
    try {
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) { return r.ok; }).catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  return {
    init: init,
    sync: sync,
    sendTo: sendTo,
    isSupported: isSupported,
    isActive: isActive,
    isConfigured: function () { return isNativeApp() || hasVapid(); },
    hasWorker: hasWorker,
    isNativePlatform: isNativeApp,
    getPerm: getPerm,
    askPerm: askPerm,
    get token() { return token; },
    get config() { return { vapidKey: cfg.vapidKey, workerUrl: cfg.workerUrl }; },
    _debug: function () {
      return { cfg: { vapidKey: cfg.vapidKey ? cfg.vapidKey.slice(0, 12) + '…' : '', workerUrl: cfg.workerUrl }, token: token ? token.slice(0, 12) + '…' : null, err: lastErr, perm: notifyPerm(), enabled: enabledPref };
    }
  };
})();
