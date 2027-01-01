/* ============================================================
   SHOOT'N'CATS — друзья, переписка и приглашения сыграть.
   Работает поверх Firebase Realtime Database в ветке social.
   Личные ветки закрыты правилами: аккаунт пишет только свои данные
   (auth.uid == uid), гостевые ID u12345678 сохранены для гостевого режима.
   ============================================================ */
window.Social = (function () {
  'use strict';

  const UID_KEY = 'dustyard.market.uid.v1';
  const LOCAL_KEY = 'dustyard.social.v1';
  const BASE = 'social';
  const ONLINE_MS = 45000;
  const HEART_MS = 12000;
  const INVITE_TTL = 120000;
  const MAX_MSG = 300;

  let uid = null;
  let db = null;
  let connected = false;
  let connecting = false;
  let ready = false;
  let started = false;
  let initialized = false;
  let connectPromise = null;
  let publishT = null;
  let heartT = null;
  let inviteT = null;
  let activeChatOff = null;
  let lastInviteKey = '';
  let ppUid = null;
  let ppCard = null;
  let ppPresence = null;

  const state = {
    friends: {},       // fid -> { id, since }
    cards: {},         // fid -> публичная карточка
    presence: {},      // fid -> { t, n, st }
    requests: {},      // uid -> { from, name, ts } (входящие)
    outgoing: {},      // uid -> { to, name, ts } (исходящие)
    chats: {},         // fid -> { msgs, last, unread, loaded }
    active: null,
    invites: {},       // from -> { from, name, room, ts }
    found: null,
    lastRead: {},
    notify: true       // системные уведомления на телефон (при разрешении браузера)
  };
  // уже показанные приглашения, чтобы не уведомлять повторно об одном и том же
  const notifiedInvites = {};

  // подписки на друзей: fid -> { cardOff, presOff, chatOff }
  const friendSubs = {};

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ui() { if (window.Snd && Snd.ui) Snd.ui(); }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && s.lastRead && typeof s.lastRead === 'object') state.lastRead = s.lastRead;
        if (s && s.notify === false) state.notify = false;
      }
    } catch (e) { }
  }
  function saveLocal() {
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify({ lastRead: state.lastRead, notify: state.notify !== false }));
    } catch (e) { }
  }

  // ============================================================
  //  СИСТЕМНЫЕ УВЕДОМЛЕНИЯ НА ТЕЛЕФОН
  // ============================================================
  function notifyPerm() {
    if (window.Push && Push.isNativePlatform && Push.isNativePlatform()) {
      try { return Push.getPerm(); } catch (e) { }
    }
    try {
      if (typeof Notification === 'undefined') return 'unsupported';
      return Notification.permission || 'default';
    } catch (e) { return 'unsupported'; }
  }

  function askNotifyPerm() {
    if (window.Push && Push.isNativePlatform && Push.isNativePlatform()) {
      try { return Promise.resolve(Push.askPerm()).then(function (r) { return r === 'granted' || r === 'denied' ? r : 'default'; }); } catch (e) { }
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

  // показать системное уведомление (через service worker, иначе обычным Notification)
  function systemNotify(title, body, data) {
    if (notifyPerm() !== 'granted' || state.notify === false) return false;
    data = data || {};
    // В нативном APK service worker не регистрируется — показываем баннер внутри приложения
    if (window.Push && Push.isNativePlatform && Push.isNativePlatform() && Push.showNote) {
      try { Push.showNote(title, body, data); return true; } catch (e) { }
    }
    const opts = {
      body: body || '',
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      tag: data.tag || ('sc-' + (data.from || Date.now())),
      renotify: true,
      vibrate: [180, 90, 180, 90, 260],
      data: data
    };
    if (data.room) {
      opts.actions = [
        { action: 'accept', title: 'ПРИНЯТЬ' },
        { action: 'decline', title: 'ОТКЛОНИТЬ' }
      ];
    } else if (data.kind === 'update') {
      opts.actions = [{ action: 'update', title: 'ОБНОВИТЬ' }];
    }
    try {
      const canVibrate = !navigator.userActivation || navigator.userActivation.hasBeenActive;
      if (navigator.vibrate && canVibrate) navigator.vibrate(opts.vibrate);
    } catch (e) { }
    function fallback() {
      try {
        const n = new Notification(title, { body: opts.body, icon: opts.icon, tag: opts.tag, vibrate: opts.vibrate, data: data });
        n.onclick = function () {
          try { window.focus(); } catch (e) { }
          try { n.close(); } catch (e) { }
        };
      } catch (e) { }
    }
    function viaSw(reg) {
      const o1 = Object.assign({}, opts);
      try {
        const p = reg.showNotification(title, o1);
        if (p && typeof p.catch === 'function') {
          p.catch(function () {
            // некоторые браузеры не понимают actions — пробуем без них
            try {
              const o2 = Object.assign({}, opts);
              delete o2.actions;
              reg.showNotification(title, o2).catch(fallback);
            } catch (e) { fallback(); }
          });
        }
      } catch (e) {
        try {
          const o2 = Object.assign({}, opts);
          delete o2.actions;
          reg.showNotification(title, o2).catch(fallback);
        } catch (e2) { fallback(); }
      }
    }
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration().then(function (reg) {
          if (reg && reg.showNotification) viaSw(reg);
          else fallback();
        }).catch(fallback);
      } else fallback();
    } catch (e) { fallback(); }
    return true;
  }

  function updateNotifyUi() {
    const b = $('frNotifyBtn');
    const h = $('frNotifyHint');
    if (!b) return;
    const perm = notifyPerm();
    if (perm === 'unsupported') {
      b.disabled = true;
      b.classList.remove('on');
      b.textContent = '🔔 УВЕДОМЛЕНИЯ НЕДОСТУПНЫ';
      if (h) h.textContent = 'Браузер не поддерживает системные уведомления';
      return;
    }
    b.disabled = false;
    if (perm === 'denied') {
      b.classList.remove('on');
      b.textContent = '🔔 УВЕДОМЛЕНИЯ ЗАПРЕЩЕНЫ';
      const nat = !!(window.Push && Push.isNativePlatform && Push.isNativePlatform());
      if (h) h.textContent = nat ? 'Разрешите уведомления в настройках телефона' : 'Разрешите уведомления для сайта в настройках браузера';
      return;
    }
    const on = perm === 'granted' && state.notify !== false;
    b.classList.toggle('on', on);
    b.textContent = on ? '🔔 УВЕДОМЛЕНИЯ ВКЛ' : '🔔 ВКЛЮЧИТЬ УВЕДОМЛЕНИЯ';
    if (h) {
      const fcmOn = !!(window.Push && Push.isActive && Push.isActive());
      const fcmCfg = !!(window.Push && Push.isConfigured && Push.isConfigured());
      h.textContent = perm === 'granted'
        ? (on
          ? (fcmOn ? 'FCM активен: push придут, даже когда браузер закрыт'
            : (fcmCfg ? 'Подключаю FCM…' : 'Придут, пока игра открыта в фоне'))
          : 'Выключены — нажмите, чтобы включить снова')
        : 'Нажмите, чтобы разрешить уведомления о приглашениях сыграть';
    }
  }

  // синхронизировать подписку FCM с текущим состоянием уведомлений
  // explicit=true — пользователь сам переключил тумблер (тогда выбор сохраняется навсегда)
  function syncPush(explicit) {
    if (window.Push && Push.sync) {
      try { Push.sync(state.notify !== false && notifyPerm() === 'granted', !!explicit); } catch (e) { }
    }
  }

  function toggleNotify() {
    const perm = notifyPerm();
    if (perm === 'unsupported') { toast('Браузер не поддерживает уведомления', true); updateNotifyUi(); return; }
    if (perm === 'denied') { toast('Уведомления запрещены в настройках браузера', true); updateNotifyUi(); return; }
    if (perm === 'granted') {
      state.notify = state.notify === false;
      saveLocal();
      updateNotifyUi();
      syncPush(true);
      ui();
      toast(state.notify ? 'Уведомления включены' : 'Уведомления выключены');
      return;
    }
    askNotifyPerm().then(function (res) {
      state.notify = res === 'granted';
      saveLocal();
      updateNotifyUi();
      syncPush(true);
      if (res === 'granted') {
        ui();
        toast('Уведомления включены');
        systemNotify('SHOOT\'N\'CATS', 'Уведомления включены — сюда придёт приглашение сыграть от друга', { tag: 'sc-test' });
      } else {
        toast('Уведомления не разрешены', true);
      }
    });
  }

  function notifyNewInvites() {
    const list = validInvites();
    const now = Date.now();
    Object.keys(notifiedInvites).forEach(function (k) {
      if (now - notifiedInvites[k] > INVITE_TTL * 2) delete notifiedInvites[k];
    });
    list.forEach(function (iv) {
      const key = iv.from + '|' + iv.ts + '|' + iv.room;
      if (notifiedInvites[key]) return;
      notifiedInvites[key] = now;
      const name = iv.name || cardOf(iv.from).name || 'ДРУГ';
      systemNotify('Приглашение сыграть', name + ' зовёт в комнату ' + iv.room, {
        from: iv.from, room: iv.room, ts: iv.ts, tag: 'invite-' + iv.from
      });
    });
  }

  function pairKey(a, b) {
    return [a, b].sort().join('_');
  }

  function chatOf(fid) {
    if (!state.chats[fid]) state.chats[fid] = { msgs: [], last: null, unread: 0, loaded: false };
    return state.chats[fid];
  }

  function myName() {
    if (window.Profile && Profile.data && Profile.data.name) {
      const pn = String(Profile.data.name).trim().slice(0, 24);
      if (pn) return pn;
    }
    const inp = $('nameInput');
    const n = inp ? String(inp.value || '').trim().slice(0, 24) : '';
    return n || 'КОТ';
  }

  function myCat() {
    const c = (window.Profile && Profile.data && Profile.data.cat) | 0;
    return c;
  }

  function statusText() {
    const G = window.Game;
    if (!G) return 'В сети';
    if (G.state === 'play') return G.matchActive ? 'В бою' : 'В игре';
    if (G.state === 'lobby') return 'В лобби';
    if (G.state === 'summary') return 'Смотрит итоги';
    return 'В сети';
  }

  function cardOf(fid) {
    const c = state.cards[fid];
    if (c) return c;
    const f = state.friends[fid];
    return { uid: fid, name: (f && f.name) || 'ИГРОК', lvl: 1 };
  }

  function isOnline(fid) {
    const p = state.presence[fid];
    return !!(p && p.t && Date.now() - p.t < ONLINE_MS);
  }

  function unreadOf(fid) {
    if (state.active === fid) return 0;
    const c = state.chats[fid];
    if (!c || !c.last) return 0;
    const lr = state.lastRead[fid] || 0;
    if (c.last.f === uid) return 0;
    return (c.last.ts || 0) > lr ? Math.max(1, c.unread || 1) : 0;
  }

  function totalUnread() {
    let n = 0;
    Object.keys(state.friends).forEach(function (fid) { n += unreadOf(fid); });
    return n;
  }

  function validInvites() {
    const now = Date.now();
    return Object.keys(state.invites || {}).map(function (k) { return state.invites[k]; })
      .filter(function (iv) { return iv && iv.from && iv.room && (now - (iv.ts || 0) < INVITE_TTL); });
  }

  // ============================================================
  //  ИДЕНТИФИКАТОР И ПОДКЛЮЧЕНИЕ
  // ============================================================
  function initUid() {
    // в аккаунте публичный ID — это Firebase Auth uid; у гостя прежний u12345678
    if (window.Auth && Auth.uid) { uid = Auth.uid; return uid; }
    let saved = null;
    try { saved = localStorage.getItem(UID_KEY); } catch (e) { }
    if (saved && /^u\d{8}$/.test(saved)) { uid = saved; return uid; }
    if (window.Market && Market.uid && /^[A-Za-z0-9_-]{6,64}$/.test(Market.uid)) {
      uid = Market.uid;
    } else {
      uid = 'u' + Math.floor(10000000 + Math.random() * 90000000);
    }
    try { localStorage.setItem(UID_KEY, uid); } catch (e) { }
    return uid;
  }

  // ID друга: гостевой u12345678 (можно без u) или Firebase uid (20+ символов)
  function parseSearchId(raw) {
    const s = String(raw || '').trim();
    if (/^\d{8}$/.test(s)) return 'u' + s;
    if (/^u\d{8}$/i.test(s)) return s.toLowerCase();
    if (/^[A-Za-z0-9_-]{20,64}$/.test(s)) return s;
    return '';
  }

  function safeAvatar(c) {
    const v = c && c.avatar;
    if (window.Profile && Profile.cleanAvatar) return Profile.cleanAvatar(v);
    if (typeof v !== 'string' || v.length > 60000) return '';
    return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '';
  }

  function favaHtml(c) {
    const av = safeAvatar(c);
    const tint = catTint(c && c.cat);
    if (av) return '<span class="fr-fava has-avatar" style="--ac:' + tint + ';background-image:url(' + av + ')"></span>';
    return '<span class="fr-fava" style="--ac:' + tint + '">' + (((c && c.cat) | 0)) + '</span>';
  }

  function buildCard() {
    const li = window.Profile ? Profile.levelInfo() : { level: 1, total: 0 };
    const d = window.Profile ? Profile.data : {};
    const kd = window.Profile ? Profile.kd() : 0;
    const card = {
      uid: uid,
      name: myName(),
      lvl: li.level || 1,
      xp: li.total || 0,
      cat: myCat(),
      bio: String(d.bio || '').slice(0, 80),
      kills: d.kills || 0,
      deaths: d.deaths || 0,
      hs: d.headshots || 0,
      wins: d.wins || 0,
      matches: d.matches || 0,
      kd: Math.round(kd * 100) / 100,
      updatedAt: Date.now()
    };
    const av = safeAvatar(d);
    // пустую строку avatar правило базы не принимает: без аватара просто не шлём поле
    if (av) card.avatar = av;
    if (!card.bio) delete card.bio;
    return card;
  }

  function publishProfile() {
    if (!db || !uid || !connected) return;
    try {
      db.ref(BASE + '/users/' + uid).set(buildCard()).catch(function () { });
    } catch (e) { }
  }

  // обновить карточку с небольшой задержкой (при вводе имени/статуса)
  function syncSoon() {
    clearTimeout(publishT);
    publishT = setTimeout(publishProfile, 500);
  }

  function setStatus(text, kind) {
    const el = $('frStatus');
    if (!el) return;
    el.textContent = text;
    el.className = 'mk-status ' + (kind || 'wait');
  }

  function startPresence() {
    if (!db || !uid) return;
    const ref = db.ref(BASE + '/presence/' + uid);
    try { ref.onDisconnect().remove(); } catch (e) { }
    const beat = function () {
      const c = buildCard();
      try {
        ref.set({ t: Date.now(), n: c.name, lvl: c.lvl, cat: c.cat, st: statusText() }).catch(function () { });
      } catch (e) { }
    };
    beat();
    clearInterval(heartT);
    heartT = setInterval(beat, HEART_MS);
    window.addEventListener('beforeunload', function () {
      try { ref.remove(); } catch (e) { }
    });
  }

  function on(ref, event, cb) {
    ref.on(event, cb, function () { });
    return function () { try { ref.off(event, cb); } catch (e) { } };
  }

  function attachListeners() {
    // друзья
    on(db.ref(BASE + '/friends/' + uid), 'value', function (snap) {
      state.friends = snap.val() || {};
      syncFriendSubs();
      renderAll();
    });
    // входящие заявки
    on(db.ref(BASE + '/requests/' + uid), 'value', function (snap) {
      state.requests = snap.val() || {};
      renderAll();
    });
    // исходящие заявки
    on(db.ref(BASE + '/outgoing/' + uid), 'value', function (snap) {
      state.outgoing = snap.val() || {};
      renderAll();
    });
    // приглашения сыграть
    on(db.ref(BASE + '/invites/' + uid), 'value', function (snap) {
      state.invites = snap.val() || {};
      notifyNewInvites();
      refreshInviteBanner();
      updateBadge();
    });
  }

  function detachFriend(fid) {
    const s = friendSubs[fid];
    if (!s) return;
    try { s.cardOff && s.cardOff(); } catch (e) { }
    try { s.presOff && s.presOff(); } catch (e) { }
    try { s.chatOff && s.chatOff(); } catch (e) { }
    delete friendSubs[fid];
    delete state.cards[fid];
    delete state.presence[fid];
  }

  function syncFriendSubs() {
    const ids = Object.keys(state.friends || {});
    Object.keys(friendSubs).forEach(function (fid) {
      if (ids.indexOf(fid) < 0) {
        if (state.active === fid) { state.active = null; if (activeChatOff) { activeChatOff(); activeChatOff = null; } }
        detachFriend(fid);
      }
    });
    ids.forEach(function (fid) {
      if (friendSubs[fid]) return;
      const sub = { cardOff: null, presOff: null, chatOff: null };
      friendSubs[fid] = sub;
      sub.cardOff = on(db.ref(BASE + '/users/' + fid), 'value', function (snap) {
        const v = snap.val();
        if (v) {
          state.cards[fid] = v;
          renderFriends();
          if (state.active === fid) renderChat();
          return;
        }
        // карточка могла не записаться раньше — подставляем имя из заявки/аккаунта рынка
        const f = state.friends[fid];
        if (!state.cards[fid] && f && f.name) {
          state.cards[fid] = { uid: fid, name: f.name, lvl: 1, cat: 0 };
        }
        db.ref('market/users/' + fid).once('value').then(function (s2) {
          const mu = s2.val();
          if (!mu || !mu.name) return;
          const cur = state.cards[fid];
          if (cur && cur.name && cur.name !== 'ИГРОК') return;
          state.cards[fid] = Object.assign({ uid: fid, lvl: 1, cat: 0 }, cur || {}, { name: mu.name });
          renderFriends();
          if (state.active === fid) renderChat();
        }).catch(function () { });
        renderFriends();
        if (state.active === fid) renderChat();
      });
      sub.presOff = on(db.ref(BASE + '/presence/' + fid), 'value', function (snap) {
        state.presence[fid] = snap.val() || null;
        renderFriends();
        if (state.active === fid) renderChat();
      });
      // превью переписки: последние 20 сообщений (для счётчика непрочитанных)
      const chat = chatOf(fid);
      const ref = db.ref(BASE + '/chats/' + pairKey(uid, fid) + '/m').limitToLast(20);
      sub.chatOff = on(ref, 'value', function (snap) {
        const val = snap.val() || {};
        const arr = Object.keys(val).map(function (k) { return val[k]; })
          .filter(function (m) { return m && typeof m.t === 'string'; });
        arr.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
        const prevLast = chat.last;
        chat.last = arr.length ? arr[arr.length - 1] : null;
        const lr = state.lastRead[fid] || 0;
        let unread = 0;
        arr.forEach(function (m) { if (m.f !== uid && (m.ts || 0) > lr) unread++; });
        chat.unread = unread;
        if (state.active !== fid && chat.last && chat.last.f !== uid &&
            (!prevLast || (chat.last.ts || 0) > (prevLast.ts || 0)) &&
            (chat.last.ts || 0) > lr && ready) {
          ui();
          // если вкладка свёрнута/экран телефона погашен — показать системное уведомление
          if (document.hidden) {
            const nm = cardOf(fid).name || 'ДРУГ';
            systemNotify('Сообщение от ' + nm, String(chat.last.t || '').slice(0, 120), {
              from: fid, tag: 'msg-' + fid, kind: 'msg'
            });
          }
        }
        renderFriends();
        updateBadge();
      });
    });
  }

  function start() {
    if (started || connecting) return connectPromise || Promise.resolve(false);
    started = true;
    connecting = true;
    setStatus('ПОДКЛЮЧЕНИЕ К СЕРВЕРУ ДРУЗЕЙ…', 'wait');
    connectPromise = Promise.resolve(window.Auth && Auth.whenReady ? Auth.whenReady() : null)
      .then(function () { return (window.NetFB && NetFB.ensureDb ? NetFB.ensureDb() : Promise.reject(new Error('no fb'))); })
      .then(function (database) {
        db = database;
        initUid();
        connected = true;
        connecting = false;
        ready = true;
        const myIdEl = $('frMyId');
        if (myIdEl) myIdEl.textContent = uid || '—';
        attachListeners();
        publishProfile();
        startPresence();
        clearInterval(inviteT);
        inviteT = setInterval(function () {
          refreshInviteBanner();
          updateBadge();
          renderFriends();
        }, 3000);
        renderAll();
        setStatus('НА СВЯЗИ · ВАШ ID: ' + uid, 'ok');
        // если уведомления разрешены — синхронизируем подписку FCM
        syncPush();
        return true;
      })
      .catch(function () {
        connecting = false;
        connected = false;
        started = false;
        setStatus('НЕТ СВЯЗИ С СЕРВЕРОМ ДРУЗЕЙ · ПРОВЕРЬТЕ ИНТЕРНЕТ', 'bad');
        return false;
      });
    return connectPromise;
  }

  // ============================================================
  //  ДЕЙСТВИЯ
  // ============================================================
  function toast(text, bad) {
    const el = $('frToast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.classList.toggle('bad', !!bad);
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.add('hidden'); }, 3000);
  }

  function showFound(card) {
    state.found = card;
    renderFound();
  }

  function search() {
    const inp = $('frAddInput');
    const raw = inp ? String(inp.value || '').trim() : '';
    if (!raw) { toast('Введите ID или позывной', true); return; }
    if (!db) { start(); toast('Нет связи с сервером', true); return; }
    const id = parseSearchId(raw);
    if (id) {
      if (id === uid) { toast('Это ваш собственный ID', true); return; }
      if (state.friends[id]) { toast('Этот игрок уже у вас в друзьях'); return; }
      db.ref(BASE + '/users/' + id).once('value').then(function (snap) {
        const c = snap.val();
        if (c) { showFound(Object.assign({ uid: id }, c)); return; }
        // карточки может не быть — проверяем аккаунт рынка
        return db.ref('market/users/' + id).once('value').then(function (s2) {
          const u = s2.val();
          if (u) showFound({ uid: id, name: u.name || 'ИГРОК', lvl: 1 });
          else { state.found = null; renderFound(); toast('Игрок с ID ' + id + ' не найден', true); }
        });
      }).catch(function () { toast('Ошибка сети', true); });
      return;
    }
    // поиск по позывному
    const q = raw.toLowerCase();
    db.ref(BASE + '/users').once('value').then(function (snap) {
      const all = snap.val() || {};
      const hits = [];
      Object.keys(all).forEach(function (k) {
        const c = all[k];
        if (!c || k === uid || state.friends[k]) return;
        if (c.name && String(c.name).toLowerCase().indexOf(q) >= 0) hits.push(Object.assign({ uid: k }, c));
      });
      hits.sort(function (a, b) { return (b.kills || 0) - (a.kills || 0); });
      if (!hits.length) { state.found = null; renderFound(); toast('Никого не найдено', true); }
      else showFound(hits[0]);
    }).catch(function () { toast('Ошибка сети', true); });
  }

  function sendRequest(fid) {
    if (!db || !connected || !uid) { toast('Нет связи', true); return; }
    if (!fid || fid === uid) { toast('Нельзя добавить себя', true); return; }
    if (state.friends[fid]) { toast('Уже в друзьях'); return; }
    if (state.outgoing[fid]) { toast('Заявка уже отправлена'); return; }
    if (state.requests[fid]) { acceptRequest(fid); return; }
    const card = state.found && state.found.uid === fid ? state.found : { name: fid };
    const now = Date.now();
    const upd = {};
    upd[BASE + '/requests/' + fid + '/' + uid] = { from: uid, name: myName(), ts: now };
    upd[BASE + '/outgoing/' + uid + '/' + fid] = { to: fid, name: (card && card.name) || fid, ts: now };
    db.ref().update(upd).then(function () {
      toast('Заявка в друзья отправлена');
    }).catch(function () { toast('Не удалось отправить заявку', true); });
  }

  function acceptRequest(from) {
    if (!db || !from) return;
    const now = Date.now();
    const req = (state.requests && state.requests[from]) || {};
    const upd = {};
    upd[BASE + '/friends/' + uid + '/' + from] = { id: from, since: now, name: req.name || cardOf(from).name || 'ИГРОК' };
    upd[BASE + '/friends/' + from + '/' + uid] = { id: uid, since: now, name: myName() };
    upd[BASE + '/requests/' + uid + '/' + from] = null;
    upd[BASE + '/outgoing/' + from + '/' + uid] = null;
    // если заявки были взаимными — убираем и встречную
    upd[BASE + '/requests/' + from + '/' + uid] = null;
    upd[BASE + '/outgoing/' + uid + '/' + from] = null;
    db.ref().update(upd).then(function () {
      ui();
      toast('Теперь вы друзья!');
    }).catch(function () { toast('Ошибка сети', true); });
  }

  function declineRequest(from) {
    if (!db || !from) return;
    const upd = {};
    upd[BASE + '/requests/' + uid + '/' + from] = null;
    upd[BASE + '/outgoing/' + from + '/' + uid] = null;
    db.ref().update(upd).then(function () { ui(); }).catch(function () { });
  }

  function cancelOutgoing(to) {
    if (!db || !to) return;
    const upd = {};
    upd[BASE + '/outgoing/' + uid + '/' + to] = null;
    upd[BASE + '/requests/' + to + '/' + uid] = null;
    db.ref().update(upd).then(function () { ui(); }).catch(function () { });
  }

  function removeFriend(fid) {
    if (!db || !fid) return;
    const upd = {};
    upd[BASE + '/friends/' + uid + '/' + fid] = null;
    upd[BASE + '/friends/' + fid + '/' + uid] = null;
    db.ref().update(upd).then(function () {
      if (state.active === fid) {
        state.active = null;
        if (activeChatOff) { activeChatOff(); activeChatOff = null; }
      }
      toast('Игрок удалён из друзей');
    }).catch(function () { });
  }

  function openChat(fid) {
    if (!db || !fid || !state.friends[fid]) return;
    state.active = fid;
    const chat = chatOf(fid);
    chat.unread = 0;
    state.lastRead[fid] = Date.now();
    saveLocal();
    if (activeChatOff) { activeChatOff(); activeChatOff = null; }
    const ref = db.ref(BASE + '/chats/' + pairKey(uid, fid) + '/m').limitToLast(100);
    const cb = ref.on('value', function (snap) {
      const val = snap.val() || {};
      const arr = Object.keys(val).map(function (k) { return val[k]; })
        .filter(function (m) { return m && typeof m.t === 'string'; });
      arr.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
      chat.msgs = arr;
      chat.loaded = true;
      chat.last = arr.length ? arr[arr.length - 1] : null;
      if (arr.length) {
        const lastTs = arr[arr.length - 1].ts || 0;
        if (lastTs > (state.lastRead[fid] || 0)) { state.lastRead[fid] = lastTs; saveLocal(); }
      }
      if (state.active === fid) renderChat();
      renderFriends();
      updateBadge();
    }, function () { });
    activeChatOff = function () { try { ref.off('value', cb); } catch (e) { } };
    ui();
    renderAll();
  }

  function sendMessage() {
    const fid = state.active;
    const inp = $('frChatInput');
    if (!fid || !inp || !db || !connected) return;
    const text = String(inp.value || '').replace(/\s+/g, ' ').trim().slice(0, MAX_MSG);
    if (!text) return;
    const msg = { f: uid, n: myName(), t: text, ts: Date.now() };
    state.lastRead[fid] = msg.ts;
    saveLocal();
    inp.value = '';
    db.ref(BASE + '/chats/' + pairKey(uid, fid) + '/m').push(msg).then(function () {
      ui();
      // push получателю, если приложение у него закрыто (через бесплатный воркер)
      if (window.Push && Push.sendTo) {
        Push.sendTo(fid, { kind: 'msg', from: uid, name: myName(), text: text.slice(0, 120) });
      }
    }).catch(function () { toast('Не удалось отправить сообщение', true); });
  }

  function sendInvite(fid) {
    if (!fid || !state.friends[fid]) return;
    if (!db || !connected) { toast('Нет связи с сервером', true); return; }
    if (!window.Game || !Game._socialPrepareRoom) { toast('Приглашения недоступны', true); return; }
    let room = '';
    try { room = Game._socialPrepareRoom(); } catch (e) { room = ''; }
    if (!room) { toast('Не удалось создать комнату', true); return; }
    const iv = { from: uid, name: myName(), room: room, ts: Date.now() };
    db.ref(BASE + '/invites/' + fid + '/' + uid).set(iv).then(function () {
      toast('Приглашение отправлено · комната ' + room);
      // push получателю через бесплатный воркер (FCM)
      if (window.Push && Push.sendTo) {
        Push.sendTo(fid, { kind: 'invite', from: uid, name: iv.name, room: room });
      }
    }).catch(function () { toast('Не удалось отправить приглашение', true); });
  }

  function acceptInviteRoom(from, room) {
    if (!room) return;
    if (from && db) db.ref(BASE + '/invites/' + uid + '/' + from).remove().catch(function () { });
    if (from && state.invites) state.invites[from] = null;
    refreshInviteBanner();
    updateBadge();
    if (window.Game && Game._socialJoinRoom) {
      Game._socialJoinRoom(room);
    } else {
      toast('Комната: ' + room);
    }
  }

  function acceptInvite(from) {
    const iv = state.invites && state.invites[from];
    if (!iv || !iv.room) return;
    acceptInviteRoom(from, iv.room);
  }

  function declineInvite(from) {
    if (db) db.ref(BASE + '/invites/' + uid + '/' + from).remove().catch(function () { });
    if (state.invites) state.invites[from] = null;
    refreshInviteBanner();
    updateBadge();
    ui();
  }

  function refreshInviteBanner() {
    const box = $('inviteBanner');
    if (!box) return;
    const list = validInvites();
    const inPlay = window.Game && Game.state === 'play';
    if (!list.length || inPlay) {
      box.classList.add('hidden');
      lastInviteKey = '';
      return;
    }
    list.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    const iv = list[0];
    const key = iv.from + '|' + iv.room + '|' + iv.ts;
    if (key !== lastInviteKey) {
      lastInviteKey = key;
      const f = $('ibFrom');
      const r = $('ibRoom');
      if (f) f.textContent = iv.name || cardOf(iv.from).name || 'ДРУГ';
      if (r) r.textContent = iv.room;
      if (window.Snd && Snd.ui) Snd.ui();
      box.dataset.from = iv.from;
      box.classList.remove('hidden');
    }
  }

  // ============================================================
  //  ОТРИСОВКА
  // ============================================================
  function updateBadge() {
    const dot = $('friendsDot');
    if (!dot) return;
    const n = Object.keys(state.requests || {}).length + totalUnread() + validInvites().length;
    dot.classList.toggle('hidden', n <= 0);
  }

  function catTint(cat) {
    const cols = ['#ff9d2e', '#3a3f47', '#9aa3ad', '#f1efe8'];
    return cols[((cat | 0) % cols.length + cols.length) % cols.length];
  }

  function renderStatus() {
    const myIdEl = $('frMyId');
    if (myIdEl) myIdEl.textContent = uid || '—';
    if (connected) setStatus('НА СВЯЗИ · ВАШ ID: ' + uid, 'ok');
  }

  function renderFriends() {
    const box = $('frFriends');
    if (!box) return;
    const ids = Object.keys(state.friends || {});
    ids.sort(function (a, b) {
      const oa = isOnline(a) ? 0 : 1, ob = isOnline(b) ? 0 : 1;
      if (oa !== ob) return oa - ob;
      return (cardOf(a).name || '').localeCompare(cardOf(b).name || '', 'ru');
    });
    const cnt = $('frFriendCount');
    if (cnt) cnt.textContent = ids.length;
    const onlineN = ids.filter(isOnline).length;
    const sub = $('frFriendsSub');
    if (sub) sub.textContent = ids.length ? (onlineN + ' в сети из ' + ids.length) : '';
    if (!ids.length) {
      box.innerHTML = '<div class="fr-empty">Пока нет друзей. Найдите игрока по ID или позывному выше и отправьте заявку.</div>';
      return;
    }
    box.innerHTML = ids.map(function (fid) {
      const c = cardOf(fid);
      const on = isOnline(fid);
      const p = state.presence[fid] || {};
      const un = unreadOf(fid);
      const chat = state.chats[fid];
      const lastTxt = chat && chat.last ? (chat.last.f === uid ? 'Вы: ' : '') + chat.last.t : '';
      const fname = c.name || (state.friends[fid] && state.friends[fid].name) || 'ИГРОК';
      return '<div class="fr-friend' + (state.active === fid ? ' on' : '') + (on ? ' online' : '') + '" data-act="chat" data-id="' + esc(fid) + '">' +
        favaHtml(c) +
        '<span class="fr-fmain">' +
          '<span class="fr-fname">' + esc(fname) + '<em>ур. ' + (c.lvl || 1) + '</em>' +
            '<span class="fr-fdot' + (on ? ' on' : '') + '"></span>' +
            (on ? '<span class="fr-fst">' + esc(p.st || 'В сети') + '</span>' : '<span class="fr-fst off">Не в сети</span>') +
          '</span>' +
          '<span class="fr-flast">' + esc(lastTxt || (c.bio ? c.bio : 'Нет сообщений')) + '</span>' +
        '</span>' +
        (un ? '<span class="fr-unread">' + un + '</span>' : '') +
        '<span class="fr-fbtns">' +
          '<button class="fr-mini" data-act="profile" data-id="' + esc(fid) + '" title="Открыть профиль">ПРОФИЛЬ</button>' +
          '<button class="fr-mini" data-act="invite" data-id="' + esc(fid) + '" title="Позвать сыграть">ПОЗВАТЬ</button>' +
          '<button class="fr-mini fr-del" data-act="remove" data-id="' + esc(fid) + '" title="Удалить из друзей">✕</button>' +
        '</span>' +
      '</div>';
    }).join('');
  }

  function renderRequests() {
    const box = $('frRequests');
    if (!box) return;
    const inc = Object.keys(state.requests || {});
    const out = Object.keys(state.outgoing || {});
    const cnt = $('frReqCount');
    if (cnt) cnt.textContent = inc.length + out.length;
    let html = '';
    inc.forEach(function (from) {
      const r = state.requests[from] || {};
      html += '<div class="fr-req">' +
        '<span class="fr-reqname">' + esc(r.name || from) + ' <em>хочет добавить в друзья</em></span>' +
        '<span class="fr-reqbtns">' +
          '<button class="fr-mini" data-act="profile" data-id="' + esc(from) + '">ПРОФИЛЬ</button>' +
          '<button class="fr-mini ok" data-act="accept" data-id="' + esc(from) + '">ПРИНЯТЬ</button>' +
          '<button class="fr-mini" data-act="decline" data-id="' + esc(from) + '">ОТКЛОНИТЬ</button>' +
        '</span></div>';
    });
    out.forEach(function (to) {
      const r = state.outgoing[to] || {};
      html += '<div class="fr-req">' +
        '<span class="fr-reqname">' + esc(r.name || to) + ' <em>заявка отправлена · ждём ответа</em></span>' +
        '<span class="fr-reqbtns"><button class="fr-mini" data-act="cancel" data-id="' + esc(to) + '">ОТМЕНИТЬ</button></span></div>';
    });
    if (!html) html = '<div class="fr-empty">Заявок нет.</div>';
    box.innerHTML = html;

    const fbox = $('frFound');
    if (fbox) renderFound();
  }

  function renderFound() {
    const fbox = $('frFound');
    if (!fbox) return;
    const c = state.found;
    if (!c) { fbox.innerHTML = ''; return; }
    const isFriend = !!state.friends[c.uid];
    const isOut = !!state.outgoing[c.uid];
    const isIn = !!state.requests[c.uid];
    let btn;
    if (isFriend) btn = '<button class="fr-mini" disabled>УЖЕ В ДРУЗЬЯХ</button>';
    else if (isOut) btn = '<button class="fr-mini" disabled>ЗАЯВКА ОТПРАВЛЕНА</button>';
    else if (isIn) btn = '<button class="fr-mini ok" data-act="accept" data-id="' + esc(c.uid) + '">ПРИНЯТЬ ЗАЯВКУ</button>';
    else btn = '<button class="fr-mini ok" data-act="addreq" data-id="' + esc(c.uid) + '">ДОБАВИТЬ В ДРУЗЬЯ</button>';
    fbox.innerHTML = '<div class="fr-found">' +
      favaHtml(c) +
      '<span class="fr-fmain">' +
        '<span class="fr-fname">' + esc(c.name || 'ИГРОК') + '<em>ID ' + esc(c.uid) + ' · ур. ' + (c.lvl || 1) + '</em></span>' +
        '<span class="fr-flast">' + (c.bio ? esc(c.bio) : ('Убийств: ' + (c.kills || 0) + ' · Побед: ' + (c.wins || 0))) + '</span>' +
      '</span>' +
      '<span class="fr-fbtns">' +
        '<button class="fr-mini" data-act="profile" data-id="' + esc(c.uid) + '">ПРОФИЛЬ</button>' +
        btn +
      '</span></div>';
  }

  function renderChat() {
    const who = $('frChatWho');
    const st = $('frChatState');
    const log = $('frChatLog');
    const inp = $('frChatInput');
    const send = $('frChatSend');
    if (!who || !log) return;
    const fid = state.active;
    if (!fid || !state.friends[fid]) {
      who.textContent = 'ВЫБЕРИТЕ ДРУГА';
      st.textContent = '';
      log.innerHTML = '<div class="fr-empty">Выберите друга слева, чтобы открыть переписку.<br>Кнопка «ПОЗВАТЬ» отправит приглашение сыграть.</div>';
      if (inp) { inp.disabled = true; inp.value = ''; }
      if (send) send.disabled = true;
      return;
    }
    const c = cardOf(fid);
    const on = isOnline(fid);
    const p = state.presence[fid] || {};
    who.textContent = c.name || fid;
    st.textContent = on ? (p.st || 'В сети') : 'Не в сети';
    st.className = 'fr-chat-state' + (on ? ' on' : '');
    const chat = chatOf(fid);
    const msgs = chat.msgs || [];
    if (!msgs.length) {
      log.innerHTML = '<div class="fr-empty">' + (chat.loaded ? 'Сообщений пока нет. Напишите первым!' : 'Загрузка переписки…') + '</div>';
    } else {
      log.innerHTML = msgs.map(function (m) {
        const mine = m.f === uid;
        const tm = new Date(m.ts || 0);
        const hh = (tm.getHours() < 10 ? '0' : '') + tm.getHours();
        const mm = (tm.getMinutes() < 10 ? '0' : '') + tm.getMinutes();
        return '<div class="fr-msg' + (mine ? ' mine' : '') + '">' +
          '<span class="fr-msg-text">' + esc(m.t) + '</span>' +
          '<span class="fr-msg-time">' + hh + ':' + mm + '</span></div>';
      }).join('');
    }
    if (inp) { inp.disabled = false; }
    if (send) send.disabled = false;
    log.scrollTop = log.scrollHeight;
  }

  // ============================================================
  //  ПРОФИЛЬ ДРУГОГО ИГРОКА
  // ============================================================
  function ppActionsHtml(id) {
    const eid = esc(id);
    if (id === uid) return '<button class="fr-mini" data-pp-act="close">ЗАКРЫТЬ</button>';
    if (state.friends && state.friends[id]) {
      return '<button class="fr-mini ok" data-pp-act="chat" data-id="' + eid + '">НАПИСАТЬ</button>' +
        '<button class="fr-mini" data-pp-act="invite" data-id="' + eid + '">ПОЗВАТЬ СЫГРАТЬ</button>';
    }
    if (state.requests && state.requests[id]) {
      return '<button class="fr-mini ok" data-pp-act="accept" data-id="' + eid + '">ПРИНЯТЬ ЗАЯВКУ</button>' +
        '<button class="fr-mini" data-pp-act="decline" data-id="' + eid + '">ОТКЛОНИТЬ</button>';
    }
    if (state.outgoing && state.outgoing[id]) {
      return '<span class="fr-mini" style="opacity:.6;cursor:default">ЗАЯВКА ОТПРАВЛЕНА</span>';
    }
    return '<button class="fr-mini ok" data-pp-act="addreq" data-id="' + eid + '">ДОБАВИТЬ В ДРУЗЬЯ</button>';
  }

  function renderPlayerProfile(c, pres, loading) {
    const box = $('playerProfile');
    if (!box || !c) return;
    const id = c.uid || ppUid || '';
    const ava = $('ppAva'), nm = $('ppName'), sub = $('ppSub'), st = $('ppStatus');
    const bio = $('ppBio'), stats = $('ppStats'), actions = $('ppActions');
    if (ava) {
      const av = safeAvatar(c);
      ava.className = 'pp-ava' + (av ? ' has-avatar' : '');
      ava.textContent = av ? '' : String((c.cat | 0));
      ava.style.setProperty('--ac', catTint(c.cat));
      ava.style.backgroundImage = av ? 'url(' + av + ')' : '';
    }
    if (nm) nm.textContent = c.name || 'ИГРОК';
    if (sub) sub.textContent = 'ID ' + id + ' · УР. ' + (c.lvl || 1) + ' · ' + (c.xp || 0) + ' XP';
    if (st) {
      const online = isOnline(id) || !!(pres && pres.t && (Date.now() - pres.t < ONLINE_MS));
      st.textContent = loading ? 'ЗАГРУЗКА…' : (online ? ((pres && pres.st) || 'В сети') : 'Не в сети');
      st.className = 'pp-status' + (online ? '' : ' off');
    }
    if (bio) {
      if (c.bio) { bio.textContent = c.bio; bio.className = 'pp-bio'; }
      else { bio.textContent = loading ? 'Загружаем профиль игрока…' : 'Без статуса'; bio.className = 'pp-bio empty'; }
    }
    if (stats) {
      const kills = c.kills || 0, deaths = c.deaths || 0, matches = c.matches || 0, wins = c.wins || 0;
      const kd = (typeof c.kd === 'number' && isFinite(c.kd)) ? c.kd : (deaths ? kills / deaths : kills);
      const wr = matches ? Math.round(wins / matches * 100) : 0;
      stats.innerHTML = loading ? '' :
        '<div><span>УБИЙСТВА</span><b>' + kills + '</b></div>' +
        '<div><span>СМЕРТИ</span><b>' + deaths + '</b></div>' +
        '<div><span>K/D</span><b>' + Number(kd).toFixed(2) + '</b></div>' +
        '<div><span>ХЕДШОТЫ</span><b>' + (c.hs || 0) + '</b></div>' +
        '<div><span>МАТЧИ</span><b>' + matches + '</b></div>' +
        '<div><span>ПОБЕДЫ</span><b>' + wins + '</b></div>' +
        '<div><span>ВИНРЕЙТ</span><b>' + wr + '%</b></div>' +
        '<div><span>УРОВЕНЬ</span><b>' + (c.lvl || 1) + '</b></div>' +
        '<div><span>ОПЫТ</span><b>' + (c.xp || 0) + '</b></div>';
    }
    if (actions) actions.innerHTML = loading ? '' : ppActionsHtml(id);
  }

  function showPlayerProfile(id) {
    if (!id) return;
    const box = $('playerProfile');
    if (!box) return;
    ppUid = id;
    ppCard = (state.cards && state.cards[id]) || null;
    ppPresence = (state.presence && state.presence[id]) || null;
    if (window.Snd && Snd.resume) Snd.resume();
    box.classList.remove('hidden');
    if (ppCard) {
      renderPlayerProfile(Object.assign({ uid: id }, ppCard), ppPresence, false);
    } else {
      renderPlayerProfile({ uid: id, name: 'ЗАГРУЗКА…', cat: 0, lvl: 1, xp: 0, kills: 0, deaths: 0, hs: 0, wins: 0, matches: 0, bio: '' }, ppPresence, true);
    }

    function load() {
      if (!db) {
        renderPlayerProfile({ uid: id, name: 'НЕТ СВЯЗИ', cat: 0, lvl: 1, xp: 0, kills: 0, deaths: 0, hs: 0, wins: 0, matches: 0, bio: 'Не удалось подключиться к серверу' }, null, false);
        return;
      }
      Promise.all([
        db.ref(BASE + '/users/' + id).once('value').catch(function () { return null; }),
        db.ref(BASE + '/presence/' + id).once('value').catch(function () { return null; }),
        db.ref('market/users/' + id).once('value').catch(function () { return null; })
      ]).then(function (res) {
        if (ppUid !== id) return;
        const c = res[0] && res[0].val();
        const pres = res[1] && res[1].val();
        const mu = res[2] && res[2].val();
        if (c) {
          ppCard = Object.assign({ uid: id }, c);
          ppPresence = pres || null;
          renderPlayerProfile(ppCard, ppPresence, false);
        } else {
          renderPlayerProfile({
            uid: id, name: (mu && mu.name) || 'ИГРОК', cat: 0, lvl: 1, xp: 0,
            kills: 0, deaths: 0, hs: 0, wins: 0, matches: 0, bio: '', avatar: ''
          }, pres || null, false);
        }
      }).catch(function () {
        if (ppUid !== id) return;
        renderPlayerProfile({ uid: id, name: (ppCard && ppCard.name) || 'ИГРОК', cat: 0, lvl: 1, xp: 0, kills: 0, deaths: 0, hs: 0, wins: 0, matches: 0, bio: 'Профиль сейчас недоступен' }, null, false);
      });
    }
    if (db) load();
    else { start().then(load, load); }
  }

  function closePlayerProfile() {
    const box = $('playerProfile');
    if (box) box.classList.add('hidden');
    ppUid = null;
    ppCard = null;
    ppPresence = null;
  }

  function renderAll() {
    renderStatus();
    renderFriends();
    renderRequests();
    renderChat();
    updateBadge();
    refreshInviteBanner();
    updateNotifyUi();
  }

  function open() {
    const scr = $('friends');
    if (!scr) return;
    ['menu', 'lobby', 'profile', 'summary', 'settings', 'tutorial', 'missions', 'market'].forEach(function (id) {
      const e = $(id);
      if (e) e.classList.add('hidden');
    });
    scr.classList.remove('hidden');
    if (window.Snd && Snd.resume) Snd.resume();
    start().then(function () { renderAll(); });
    renderAll();
  }

  function close() {
    const scr = $('friends');
    if (scr) scr.classList.add('hidden');
    if (window.Game && Game._showScreen) Game._showScreen('menu');
    else { const m = $('menu'); if (m) m.classList.remove('hidden'); }
    updateBadge();
  }

  // ============================================================
  //  СОБЫТИЯ
  // ============================================================
  function init() {
    if (initialized) return;
    initialized = true;
    loadLocal();

    const scr = $('friends');
    if (scr) {
      scr.addEventListener('click', function (e) {
        if (window.Snd && Snd.resume) Snd.resume();
        const b = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
        if (!b) return;
        const act = b.getAttribute('data-act');
        const id = b.getAttribute('data-id');
        if (act !== 'chat' && act !== 'invite' && act !== 'remove' && act !== 'profile') ui();
        if (act === 'chat') openChat(id);
        else if (act === 'profile') showPlayerProfile(id);
        else if (act === 'invite') { sendInvite(id); }
        else if (act === 'remove') removeFriend(id);
        else if (act === 'accept') acceptRequest(id);
        else if (act === 'decline') declineRequest(id);
        else if (act === 'cancel') cancelOutgoing(id);
        else if (act === 'addreq') sendRequest(id);
      });
    }

    // модальное окно профиля другого игрока
    const ppBox = $('playerProfile');
    if (ppBox) {
      ppBox.addEventListener('click', function (e) {
        if (e.target === ppBox) { closePlayerProfile(); return; }
        const b = e.target && e.target.closest ? e.target.closest('[data-pp-act]') : null;
        if (!b) return;
        const act = b.getAttribute('data-pp-act');
        const id = b.getAttribute('data-id') || ppUid;
        if (window.Snd && Snd.ui) Snd.ui();
        if (act === 'close') { closePlayerProfile(); return; }
        closePlayerProfile();
        if (act === 'chat') openChat(id);
        else if (act === 'invite') sendInvite(id);
        else if (act === 'addreq') sendRequest(id);
        else if (act === 'accept') acceptRequest(id);
        else if (act === 'decline') declineRequest(id);
      });
    }
    const ppClose = $('ppClose');
    if (ppClose) ppClose.addEventListener('click', function () { if (window.Snd && Snd.ui) Snd.ui(); closePlayerProfile(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ppBox && !ppBox.classList.contains('hidden')) closePlayerProfile();
    });
    const chatWho = $('frChatWho');
    if (chatWho) chatWho.addEventListener('click', function () {
      if (state.active) { if (window.Snd && Snd.resume) Snd.resume(); showPlayerProfile(state.active); }
    });
    const back = $('btnFriendsBack');
    if (back) back.addEventListener('click', function () { ui(); close(); });
    const addBtn = $('frAddBtn');
    if (addBtn) addBtn.addEventListener('click', function () { ui(); search(); });
    const addInp = $('frAddInput');
    if (addInp) addInp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); search(); }
    });
    const copy = $('frCopyId');
    if (copy) copy.addEventListener('click', function () {
      ui();
      const id = uid || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(id).then(function () {
          copy.textContent = 'СКОПИРОВАНО';
          setTimeout(function () { copy.textContent = 'КОПИРОВАТЬ'; }, 1500);
        }).catch(function () { copy.textContent = id; });
      } else {
        copy.textContent = id;
      }
    });
    const sendBtn = $('frChatSend');
    if (sendBtn) sendBtn.addEventListener('click', function () { sendMessage(); });
    const chatInp = $('frChatInput');
    if (chatInp) chatInp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendMessage(); }
    });

    // баннер приглашения сыграть
    const ibAccept = $('ibAccept');
    if (ibAccept) ibAccept.addEventListener('click', function () {
      const box = $('inviteBanner');
      const from = box && box.dataset.from;
      if (from) acceptInvite(from);
    });
    const ibDecline = $('ibDecline');
    if (ibDecline) ibDecline.addEventListener('click', function () {
      const box = $('inviteBanner');
      const from = box && box.dataset.from;
      if (from) declineInvite(from);
    });

    // кнопка системных уведомлений на телефон
    const notifyBtn = $('frNotifyBtn');
    if (notifyBtn) notifyBtn.addEventListener('click', function () { toggleNotify(); });

    // действия из системного уведомления (service worker -> страница)
    if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
      navigator.serviceWorker.addEventListener('message', function (ev) {
        const d = ev && ev.data;
        if (!d || d.t !== 'invite') return;
        if (d.action === 'accept' && d.room) acceptInviteRoom(d.from || '', d.room);
        else if (d.action === 'decline' && d.from) declineInvite(d.from);
        else if ((d.action === 'open' || !d.action) && d.kind === 'msg' && d.from) {
          open();
          setTimeout(function () {
            if (state.friends && state.friends[d.from]) openChat(d.from);
          }, 700);
        }
      });
    }
    // действия из системного уведомления нативного приложения (Capacitor FCM → JS)
    window.addEventListener('nativePushAction', function (ev) {
      const d = (ev && ev.detail) || {};
      const from = d.sender || d.from || '';
      if (d.kind === 'invite' && d.room) acceptInviteRoom(from, d.room);
      else if (d.kind === 'msg' && from) {
        open();
        setTimeout(function () {
          if (state.friends && state.friends[from]) openChat(from);
        }, 700);
      }
    });
    document.addEventListener('visibilitychange', function () { updateNotifyUi(); });

    // подключаемся в фоне, чтобы ловить приглашения и сообщения с любого экрана
    updateNotifyUi();
    if (window.Push && Push.init) {
      try { Push.init(); } catch (e) { }
    }
    setTimeout(function () { start(); }, 900);
  }

  return {
    init: init,
    open: open,
    close: close,
    start: start,
    refreshProfile: publishProfile,
    openProfile: showPlayerProfile,
    syncSoon: syncSoon,
    systemNotify: systemNotify,
    refreshNotifyUi: updateNotifyUi,
    get uid() { return uid; },
    get online() { return connected; },
    _debug: function () {
      return {
        uid: uid, connected: connected, ready: ready,
        friends: Object.keys(state.friends || {}),
        requests: Object.keys(state.requests || {}),
        outgoing: Object.keys(state.outgoing || {}),
        active: state.active,
        invites: validInvites()
      };
    }
  };
})();
