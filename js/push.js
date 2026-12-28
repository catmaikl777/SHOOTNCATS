/* ============================================================
   SHOOT'N'CATS — Firebase Cloud Messaging (push на телефон).
   FCM бесплатен; отправку приглашений делает бесплатный
   Cloudflare Worker из папки push-worker/ (см. README).
   Клиент получает FCM-токен, хранит его в market/social/push/<uid>
   и просит воркер отправить push другу при приглашении/сообщении.
   ============================================================ */
window.Push = (function () {
  'use strict';

  const LOCAL_KEY = 'dustyard.push.v1';
  const BASE = 'market/social';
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
  let bound = false;

  function $(id) { return document.getElementById(id); }

  function notifyPerm() {
    try {
      if (typeof Notification === 'undefined') return 'unsupported';
      return Notification.permission || 'default';
    } catch (e) { return 'unsupported'; }
  }

  function isSupported() {
    return typeof navigator !== 'undefined' && 'serviceWorker' in navigator &&
      typeof Notification !== 'undefined';
  }

  function hasVapid() { return !!cfg.vapidKey; }
  function hasWorker() { return !!cfg.workerUrl; }
  function isActive() { return !!(token && hasVapid() && notifyPerm() === 'granted'); }

  function loadDefaults() {
    const p = window.PUSH_CONFIG || {};
    if (p.vapidKey) cfg.vapidKey = String(p.vapidKey).trim();
    if (p.workerUrl) cfg.workerUrl = String(p.workerUrl).trim().replace(/\/+$/, '');
  }
  function loadLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (!raw) return;
      const s = JSON.parse(raw);
      if (s && typeof s.vapidKey === 'string' && s.vapidKey.trim()) cfg.vapidKey = s.vapidKey.trim();
      if (s && typeof s.workerUrl === 'string' && s.workerUrl.trim()) cfg.workerUrl = s.workerUrl.trim().replace(/\/+$/, '');
    } catch (e) { }
  }
  function saveLocal() {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify({ vapidKey: cfg.vapidKey, workerUrl: cfg.workerUrl })); } catch (e) { }
  }

  function myUid() {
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

  function loadRemoteCfg() {
    if (!db) return Promise.resolve();
    return db.ref(BASE + '/config/push').once('value').then(function (snap) {
      const v = snap.val();
      if (!v || typeof v !== 'object') return;
      let changed = false;
      if (typeof v.vapidKey === 'string' && v.vapidKey.trim() && v.vapidKey.trim() !== cfg.vapidKey) {
        cfg.vapidKey = v.vapidKey.trim(); changed = true;
      }
      if (typeof v.workerUrl === 'string' && v.workerUrl.trim().replace(/\/+$/, '') !== cfg.workerUrl) {
        cfg.workerUrl = v.workerUrl.trim().replace(/\/+$/, ''); changed = true;
      }
      if (changed) saveLocal();
    }).catch(function () { });
  }

  function syncInputs() {
    const a = $('pushVapidInput');
    if (a && document.activeElement !== a) a.value = cfg.vapidKey || '';
    const b = $('pushWorkerInput');
    if (b && document.activeElement !== b) b.value = cfg.workerUrl || '';
  }

  function statusLine() {
    if (!isSupported()) return { text: 'FCM: браузер не поддерживает push', kind: 'bad' };
    const perm = notifyPerm();
    if (!hasVapid()) {
      return { text: 'FCM: не настроено — нужен публичный VAPID-ключ (и URL push-воркера) из инструкции README', kind: '' };
    }
    if (perm === 'denied') return { text: 'FCM: уведомления запрещены в настройках браузера', kind: 'bad' };
    if (perm !== 'granted') return { text: 'FCM: настроено — нажмите «ВКЛЮЧИТЬ УВЕДОМЛЕНИЯ» во вкладке «Друзья»', kind: 'wait' };
    if (token) {
      return {
        text: 'FCM активен · push придут, даже если браузер закрыт' + (hasWorker() ? '' : ' (для отправки укажите URL push-воркера)'),
        kind: hasWorker() ? 'ok' : 'wait'
      };
    }
    if (lastErr) return { text: 'FCM: ошибка — ' + lastErr, kind: 'bad' };
    return { text: 'FCM: подключение…', kind: 'wait' };
  }

  function updateUi() {
    syncInputs();
    const st = statusLine();
    const a = $('pushStatus');
    if (a) { a.textContent = st.text; a.className = 'fb-status ' + st.kind; }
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
    return db.ref(BASE + '/push/' + u + '/' + tokenKey(t)).set(data).then(function () {
      return true;
    }).catch(function (e) {
      lastErr = String(e && e.message || e);
      return false;
    });
  }

  function removeTokenEntry(t) {
    const u = myUid();
    if (!db || !u || !t) return Promise.resolve();
    return db.ref(BASE + '/push/' + u + '/' + tokenKey(t)).remove().catch(function () { });
  }

  function doSubscribe() {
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
    cfg.vapidKey = '';
    cfg.workerUrl = '';
    loadDefaults();
    loadLocal();
    bindUi();
    initing = ensureDb().then(function () {
      return loadRemoteCfg();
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

  function bindUi() {
    if (bound) return;
    bound = true;
    const btn = $('pushSaveBtn');
    if (btn) btn.addEventListener('click', function () {
      if (window.Snd && Snd.ui) Snd.ui();
      const v = $('pushVapidInput') ? $('pushVapidInput').value : '';
      const w = $('pushWorkerInput') ? $('pushWorkerInput').value : '';
      saveConfig(v, w).then(function () {
        const st = statusLine();
        if ($('pushStatus')) { $('pushStatus').textContent = st.text; $('pushStatus').className = 'fb-status ' + st.kind; }
      });
    });
    const va = $('pushVapidInput');
    if (va) va.addEventListener('change', function () {
      cfg.vapidKey = String(va.value || '').trim();
      saveLocal();
      updateUi();
    });
    const wa = $('pushWorkerInput');
    if (wa) wa.addEventListener('change', function () {
      cfg.workerUrl = String(wa.value || '').trim().replace(/\/+$/, '');
      saveLocal();
      updateUi();
    });
  }

  function saveConfig(vapidKey, workerUrl) {
    cfg.vapidKey = String(vapidKey || '').trim();
    cfg.workerUrl = String(workerUrl || '').trim().replace(/\/+$/, '');
    saveLocal();
    syncInputs();
    updateUi();
    const jobs = [];
    if (db) {
      jobs.push(db.ref(BASE + '/config/push').set({
        vapidKey: cfg.vapidKey,
        workerUrl: cfg.workerUrl,
        updatedAt: Date.now()
      }).catch(function () { }));
    }
    return Promise.all(jobs).then(function () {
      updateUi();
      if (enabledPref && hasVapid() && notifyPerm() === 'granted') {
        return doSubscribe().then(function () { updateUi(); return true; });
      }
      return true;
    });
  }

  function sendTo(toUid, payload) {
    if (!hasWorker() || !toUid || !/^u\d{8}$/.test(String(toUid))) return Promise.resolve(false);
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
    saveConfig: saveConfig,
    updateUi: updateUi,
    isSupported: isSupported,
    isActive: isActive,
    isConfigured: hasVapid,
    hasWorker: hasWorker,
    get token() { return token; },
    get config() { return { vapidKey: cfg.vapidKey, workerUrl: cfg.workerUrl }; },
    _debug: function () {
      return { cfg: { vapidKey: cfg.vapidKey ? cfg.vapidKey.slice(0, 12) + '…' : '', workerUrl: cfg.workerUrl }, token: token ? token.slice(0, 12) + '…' : null, err: lastErr, perm: notifyPerm(), enabled: enabledPref };
    }
  };
})();
