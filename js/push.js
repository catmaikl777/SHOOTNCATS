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
  const PREF_KEY = 'dustyard.push.notify.v1';

  const cfg = { vapidKey: '', workerUrl: '', workerFallbackUrls: [] };
  let db = null;
  let fcm = null;
  let reg = null;
  let token = null;
  let tokenHandler = null;
  let initing = null;
  let subPromise = null;
  let enabledPref = true;
  let lastErr = '';
  let nativePerm = 'default';
  let nativeWaiters = [];
  let nativeInited = false;
  let tokenSaved = false;
  let tokenSavedErr = '';
  let saveRetryT = null;
  let subRetryT = null;
  let subFails = 0;
  let wakeBound = false;

  function $(id) { return document.getElementById(id); }

  // выбор игрока «уведомления вкл/выкл» переживает перезагрузку страницы и приложения
  function loadPref() {
    try {
      const v = localStorage.getItem(PREF_KEY);
      if (v === '0') return false;
      if (v === '1') return true;
    } catch (e) { }
    return true;
  }
  function savePref(v) {
    try { localStorage.setItem(PREF_KEY, v ? '1' : '0'); } catch (e) { }
  }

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
  function hasWorker() { return !!(cfg.workerUrl || cfg.workerFallbackUrls.length); }
  function isActive() {
    if (isNativeApp()) return !!(token && tokenSaved && nativePerm === 'granted');
    return !!(token && tokenSaved && hasVapid() && notifyPerm() === 'granted');
  }

  // единственный источник настроек — код (js/push-config.js)
  function loadCodeConfig() {
    const p = window.PUSH_CONFIG || {};
    cfg.vapidKey = String(p.vapidKey || '').trim();
    cfg.workerUrl = String(p.workerUrl || '').trim().replace(/\/+$/, '');
    const fb = Array.isArray(p.workerFallbackUrls) ? p.workerFallbackUrls :
      (p.workerFallbackUrl ? [p.workerFallbackUrl] : []);
    cfg.workerFallbackUrls = fb.map(function (u) { return String(u || '').trim().replace(/\/+$/, ''); })
      .filter(function (u) { return !!u; });
  }
  function pushEndpoints() {
    const out = [];
    if (cfg.workerUrl) out.push(cfg.workerUrl + '/push');
    cfg.workerFallbackUrls.forEach(function (u) {
      const full = u + '/push';
      if (out.indexOf(full) < 0) out.push(full);
    });
    return out;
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
      if (token && tokenSaved) return { text: 'FCM (приложение) активен · push придут, даже когда приложение закрыто', kind: 'ok' };
      if (token) {
        return { text: tokenSavedErr ? ('FCM: токен не сохранён — ' + tokenSavedErr) : 'FCM: сохраняю токен в базе…', kind: tokenSavedErr ? 'bad' : 'wait' };
      }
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
    if (token && tokenSaved) {
      return {
        text: 'FCM активен · push придут, даже если браузер закрыт' + (hasWorker() ? '' : ' (отправка пока не настроена)'),
        kind: hasWorker() ? 'ok' : 'wait'
      };
    }
    if (token) {
      return { text: tokenSavedErr ? ('FCM: токен не сохранён — ' + tokenSavedErr) : 'FCM: сохраняю токен в базе…', kind: tokenSavedErr ? 'bad' : 'wait' };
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

  function scheduleSaveRetry() {
    if (saveRetryT) return;
    saveRetryT = setTimeout(function () {
      saveRetryT = null;
      if (token && nativePerm !== 'denied') {
        saveToken(token).then(function (ok) { updateUi(); if (!ok) scheduleSaveRetry(); });
      }
    }, 4000);
  }

  function saveToken(t) {
    const u = myUid();
    if (!db || !u || !t) { scheduleSaveRetry(); return Promise.resolve(false); }
    const data = { token: t, ts: Date.now(), ua: String(navigator.userAgent || '').slice(0, 160) };
    if (isNativeApp()) data.native = true;
    return db.ref(BASE + '/' + u + '/' + tokenKey(t)).set(data).then(function () {
      if (token === t) { tokenSaved = true; tokenSavedErr = ''; lastErr = ''; }
      return true;
    }).catch(function (e) {
      tokenSaved = false;
      tokenSavedErr = String(e && e.message || e);
      lastErr = tokenSavedErr;
      scheduleSaveRetry();
      return false;
    });
  }

  function removeTokenEntry(t) {
    const u = myUid();
    if (!db || !u || !t) return Promise.resolve();
    if (token === t) { tokenSaved = false; tokenSavedErr = ''; }
    return db.ref(BASE + '/' + u + '/' + tokenKey(t)).remove().catch(function () { });
  }

  // Всплывающее уведомление внутри открытого приложения/вкладки
  let lastNoteText = '';
  let lastNoteAt = 0;
  function showInAppNote(title, body, data) {
    try {
      const t = String(title || 'SHOOT\'N\'CATS');
      const b = String(body || '');
      const key = t + '\n' + b;
      if (key === lastNoteText && Date.now() - lastNoteAt < 5000) return;
      lastNoteText = key; lastNoteAt = Date.now();
      const old = document.getElementById('pushToast');
      if (old && old.parentNode) old.parentNode.removeChild(old);
      const d = data || {};
      const el = document.createElement('div');
      el.id = 'pushToast';
      el.style.cssText = 'position:fixed;z-index:99999;left:50%;top:10px;transform:translateX(-50%);max-width:min(92vw,420px);' +
        'box-sizing:border-box;padding:10px 14px;border-radius:12px;border:1px solid rgba(255,157,46,.65);' +
        'background:rgba(12,16,22,.96);color:#f3efe6;font:600 13px/1.35 system-ui,Segoe UI,Arial,sans-serif;' +
        'box-shadow:0 10px 30px rgba(0,0,0,.55);cursor:pointer;';
      el.innerHTML = '<div style="color:#ffb347;font-size:11px;letter-spacing:.06em;margin-bottom:2px"></div><div style="font-weight:500"></div>';
      el.firstChild.textContent = t;
      el.lastChild.textContent = b;
      el.addEventListener('click', function () {
        try { el.remove(); } catch (e) { }
        try { if (window.Social && Social.open) Social.open(); } catch (e) { }
      });
      document.body.appendChild(el);
      setTimeout(function () { try { el.remove(); } catch (e) { } }, 6500);
    } catch (e) { }
  }

  function setupNativeListeners() {
    const p = nativePlugin();
    if (!p || nativeInited) return;
    nativeInited = true;
    try {
      // звук не указываем: плагин ждёт имя raw-файла, а "default" ломает звук канала
      p.createChannel({
        id: 'shootncats_v2', name: 'Уведомления игры', description: 'Приглашения сыграть и сообщения',
        importance: 4, visibility: 1, vibration: true, lights: true, lightColor: '#FF9D2E'
      }).catch(function () { });
    } catch (e) { }
    addNativeListener(p, 'registration', function (t) {
      const v = t && t.value;
      if (!v) return;
      token = v; lastErr = ''; tokenSaved = false; tokenSavedErr = '';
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
    addNativeListener(p, 'pushNotificationReceived', function (ev) {
      // Capacitor присылает объект уведомления напрямую (title/body/data),
      // а не в обёртке {notification: ...} — поддерживаем оба варианта
      const n = (ev && (ev.notification || ev)) || {};
      const d = n.data || (ev && ev.data) || {};
      showInAppNote(n.title || d.title || 'SHOOT\'N\'CATS', n.body || d.body || '', d);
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
            tokenSaved = false;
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
      subFails++;
      scheduleSubRetry();
      return false;
    }).then(function (r) {
      subPromise = null;
      if (r) subFails = 0;
      updateUi();
      return r;
    });
    return subPromise;
  }

  // периодический повтор получения токена, если сеть/сервис FCM были недоступны
  function scheduleSubRetry() {
    if (subRetryT || !enabledPref) return;
    if (subFails >= 5) return;
    const delay = Math.min(60000, 8000 * subFails);
    subRetryT = setTimeout(function () {
      subRetryT = null;
      if (!enabledPref || isNativeApp() || subPromise || token) return;
      if (notifyPerm() !== 'granted') return;
      doSubscribe();
    }, delay);
  }

  // попросить service worker перезагрузить Firebase-скрипты, если при его старте не было сети
  function pingSw() {
    try {
      if (reg && reg.active && reg.active.postMessage) reg.active.postMessage({ t: 'FCM_INIT' });
      else if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ t: 'FCM_INIT' });
      }
    } catch (e) { }
  }

  // при возврате на вкладку или появлении сети переподписываемся, если токена нет
  function bindWake() {
    if (wakeBound || isNativeApp()) return;
    wakeBound = true;
    const onWake = function () {
      if (!enabledPref || !hasVapid() || notifyPerm() !== 'granted') return;
      pingSw();
      if (!token && !subPromise) doSubscribe();
    };
    try { document.addEventListener('visibilitychange', function () { if (!document.hidden) onWake(); }); } catch (e) { }
    try { window.addEventListener('online', onWake); } catch (e) { }
  }

  function doUnsubscribe() {
    const old = token;
    token = null;
    tokenSaved = false;
    tokenSavedErr = '';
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
  // explicit=true — осознанный выбор игрока: сохраняем его между запусками.
  // Фоновая синхронизация при старте (explicit=false) не должна затирать настройку,
  // если разрешение ещё не успело определиться.
  function sync(want, explicit) {
    const granted = isNativeApp() ? (nativePerm === 'granted') : (notifyPerm() === 'granted');
    enabledPref = !!want;
    if (explicit && (want || granted)) savePref(enabledPref);
    if (explicit) subFails = 0;
    if (!enabledPref) {
      if (subRetryT) { clearTimeout(subRetryT); subRetryT = null; }
      if (explicit && saveRetryT) { clearTimeout(saveRetryT); saveRetryT = null; }
    }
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
    enabledPref = loadPref();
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
          // уважаем прошлый выбор игрока (выключенные уведомления не включаем сами)
          if (loadPref() === false) { enabledPref = false; return true; }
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
        if (!payload) return;
        const d = payload.data || {};
        if (document.hidden) showForeground(payload);
        else showInAppNote(d.title || 'SHOOT\'N\'CATS', d.body || '', d);
      });
      return getReg();
    }).then(function () {
      bindWake();
      pingSw();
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
    const urls = pushEndpoints();
    if (!urls.length || !toUid || !validUid(toUid)) return Promise.resolve(false);
    if (!payload || typeof payload !== 'object') return Promise.resolve(false);
    const body = Object.assign({ to: String(toUid) }, payload);
    const raw = JSON.stringify(body);
    function tryOne(i) {
      if (i >= urls.length) return Promise.resolve(false);
      let ctrl = null;
      try { if (typeof AbortController !== 'undefined') ctrl = new AbortController(); } catch (e) { }
      const tm = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) { } }, 20000) : null;
      try {
        const opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw };
        if (ctrl) opts.signal = ctrl.signal;
        return fetch(urls[i], opts).then(function (r) { if (tm) clearTimeout(tm); return r.ok ? true : tryOne(i + 1); })
          .catch(function () { if (tm) clearTimeout(tm); return tryOne(i + 1); });
      } catch (e) { if (tm) clearTimeout(tm); return tryOne(i + 1); }
    }
    return tryOne(0).then(function (ok) {
      if (ok) return true;
      // повтор через 1.6 с: релей мог «просыпаться» после простоя
      return new Promise(function (resolve) {
        setTimeout(function () { tryOne(0).then(resolve); }, 1600);
      });
    });
  }

  return {
    init: init,
    sync: sync,
    sendTo: sendTo,
    showNote: showInAppNote,
    isSupported: isSupported,
    isActive: isActive,
    isConfigured: function () { return isNativeApp() || hasVapid(); },
    hasWorker: hasWorker,
    isNativePlatform: isNativeApp,
    getPerm: getPerm,
    askPerm: askPerm,
    get token() { return token; },
    get config() { return { vapidKey: cfg.vapidKey, workerUrl: cfg.workerUrl, workerFallbackUrls: cfg.workerFallbackUrls.slice() }; },
    _debug: function () {
      return { cfg: { vapidKey: cfg.vapidKey ? cfg.vapidKey.slice(0, 12) + '…' : '', workerUrl: cfg.workerUrl, fallbacks: cfg.workerFallbackUrls.length }, token: token ? token.slice(0, 12) + '…' : null, saved: tokenSaved, saveErr: tokenSavedErr, err: lastErr, perm: notifyPerm(), enabled: enabledPref, retries: subFails };
    }
  };
})();
