/* ============================================================
   SHOOT'N'CATS — транспорт Firebase Realtime Database
   Тот же API, что у NetMQTT: connect / connectRooms / setRoom /
   send / peers / isHost. Своего сервера нет — используется
   бесплатный проект Firebase (Realtime Database).
   ============================================================ */
window.NetFB = (function () {
  'use strict';

  const SDK_BASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const CFG_KEY = 'dustyard.fbconfig.v1';
  const CID_KEY = 'dustyard.cid.v1';

  // рабочий проект по умолчанию (ключ публичный, это норма для Firebase Web)
  const DEFAULT_CONFIG = {
    apiKey: 'AIzaSyCCLbjeWlF1slxcoqjPo5yd6lyv6fuJEIY',
    authDomain: 'shootncats.firebaseapp.com',
    databaseURL: 'https://shootncats-default-rtdb.europe-west1.firebasedatabase.app',
    projectId: 'shootncats',
    storageBucket: 'shootncats.firebasestorage.app',
    messagingSenderId: '340495548322',
    appId: '1:340495548322:web:668b8bf304cde3db013cfb'
  };

  function clientId() {
    try {
      let id = sessionStorage.getItem(CID_KEY);
      if (!id) {
        id = Math.random().toString(36).slice(2, 7).toUpperCase();
        sessionStorage.setItem(CID_KEY, id);
      }
      return id;
    } catch (e) {
      return Math.random().toString(36).slice(2, 7).toUpperCase();
    }
  }

  const st = {
    id: clientId(),
    name: 'БОЕЦ',
    room: '',
    rooms: [],
    searching: false,
    connected: false,
    suback: false,
    peers: new Map(),
    hostId: null,
    rtt: 0,
    activity: {},
    rx: 0,
    dbg: [],
    app: null,
    db: null,
    cfgUrl: '',
    listeners: {},
    onMessage: null,
    onPeers: null,
    onStatus: null
  };

  function log(s) {
    st.dbg.push(Math.round(performance.now()) + ' ' + s);
    if (st.dbg.length > 60) st.dbg.shift();
  }

  function status(text, kind) {
    if (st.onStatus) st.onStatus(text, kind || 'info');
  }

  // ---------------- конфиг ----------------
  function getConfig() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (raw) {
        const cfg = JSON.parse(raw);
        if (cfg && cfg.databaseURL) return cfg;
      }
    } catch (e) { }
    // локальный эмулятор RTDB: ?emulator=... в адресе страницы
    try {
      const emu = new URLSearchParams(location.search).get('emulator');
      if (emu) {
        return {
          apiKey: 'demo-key',
          authDomain: 'demo-shootncats.firebaseapp.com',
          databaseURL: 'http://' + emu + '?ns=demo-shootncats-default-rtdb',
          projectId: 'demo-shootncats',
          appId: '1:1:web:1'
        };
      }
    } catch (e) { }
    return Object.assign({}, DEFAULT_CONFIG);
  }

  function setConfig(cfg) {
    try {
      if (!cfg) localStorage.removeItem(CFG_KEY);
      else localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    } catch (e) { }
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('не загрузился ' + src)); };
      document.head.appendChild(s);
    });
  }

  function ensureSdk() {
    if (window.firebase && window.firebase.database) return Promise.resolve();
    return loadScript(SDK_BASE + 'firebase-app-compat.js')
      .then(function () { return loadScript(SDK_BASE + 'firebase-database-compat.js'); });
  }

  function initApp(cfg) {
    if (!window.firebase) throw new Error('SDK не загружен');
    if (st.app && st.cfgUrl === cfg.databaseURL) return st.app;
    // Приложение могло быть создано раньше другими модулями (Auth/Push):
    // переиспользуем его, иначе delete() сломает уже выданные auth/messaging.
    if (window.firebase.apps && window.firebase.apps.length) {
      try {
        const cur = window.firebase.app();
        const o = cur.options || {};
        if (o.databaseURL === cfg.databaseURL && o.apiKey === cfg.apiKey) {
          st.app = cur;
          st.cfgUrl = cfg.databaseURL;
          return cur;
        }
      } catch (e) { }
      try { window.firebase.app().delete(); } catch (e) { }
    }
    st.app = window.firebase.initializeApp(cfg);
    st.cfgUrl = cfg.databaseURL;
    return st.app;
  }

  // ---------------- данные ----------------
  function peersList() {
    const arr = [{ id: st.id, name: st.name, me: true, host: st.hostId === st.id }];
    st.peers.forEach(function (p) {
      arr.push({ id: p.id, name: p.name, me: false, host: st.hostId === p.id, rtt: p.rtt || 0 });
    });
    return arr;
  }

  function firePeers() { if (st.onPeers) st.onPeers(peersList()); }

  // Любое сообщение от пира продлевает его присутствие в комнате.
  // Раньше ping/pong возвращались до обновления last, и через 15 с
  // хост забывал игрока, а вместе с этим закрывался P2P-канал.
  function touchPeer(msg, now) {
    if (!msg || !msg.f || msg.f === st.id) return null;
    let p = st.peers.get(msg.f);
    if (!p) {
      if (!msg.n) return null;
      p = { id: msg.f, name: msg.n, last: now, rtt: 0 };
      st.peers.set(msg.f, p);
      firePeers();
    } else {
      if (msg.n) p.name = msg.n;
      p.last = now;
    }
    return p;
  }

  function isHost() { return st.hostId === st.id || st.hostId === null; }

  function electHost() {
    let best = st.id;
    st.peers.forEach(function (p) { if (p.id < best) best = p.id; });
    st.hostId = best;
    firePeers();
  }

  // ---------------- подписка ----------------
  // Двухуровневая подписка: msg/<sender>/<msgId>.
  // Верхний child_added ловит появление нового отправителя,
  // внутренний — сами сообщения (включая уже существующие).
  function subscribe(room) {
    if (!st.db || st.listeners[room]) return;

    const root = st.db.ref('rooms/' + room + '/msg');
    const senderRefs = {};

    const onMsg = function (snap) {
      const msg = snap.val();
      if (!msg || !msg.f) return;
      // Firebase при подписке отдаёт историю: старое игнорируем,
      // иначе в лобби появляются «призраки», а старый hit бьёт по hp
      if (msg.ts && Date.now() - msg.ts > 20000) return;
      st.rx++;
      if (msg.f === st.id) return;
      // во время поиска считаем активность, после выбора комнаты — доставляем
      if (st.searching || room !== st.room) {
        st.activity[room] = (st.activity[room] || 0) + 1;
        return;
      }
      onMessage(msg);
    };

    const errCb = function (err) {
      log('sub err ' + (err && err.code));
      status('Нет доступа к базе: ' + (err && err.code) + '. Проверьте правила.', 'bad');
    };

    const onSender = function (sSnap) {
      const key = sSnap.key;
      // свои сообщения не скачиваем — экономия трафика Firebase (важно для бесплатного тарифа)
      if (!key || senderRefs[key] || key === st.id) return;
      const sref = root.child(key);
      senderRefs[key] = sref;
      sref.on('child_added', onMsg, errCb);
    };

    root.on('child_added', onSender, errCb);
    st.listeners[room] = { root: root, onSender: onSender, senderRefs: senderRefs };
    log('sub ' + room);
  }

  function unsubscribe(room) {
    const l = st.listeners[room];
    if (!l) return;
    try { l.root.off('child_added', l.onSender); } catch (e) { }
    Object.keys(l.senderRefs || {}).forEach(function (k) {
      try { l.senderRefs[k].off(); } catch (e) { }
    });
    delete st.listeners[room];
  }

  function subscribeAll() {
    st.rooms.forEach(function (r) {
      subscribe(r, st.searching);
    });
    // отметка готовности: первый снапшот по нашей комнате
    if (st.db) {
      st.db.ref('rooms/' + st.room).once('value').then(function () {
        st.suback = true;
      }).catch(function (e) {
        log('once err ' + (e && e.code));
        status('Firebase: ' + (e && e.code), 'bad');
      });
    }
  }

  // ---------------- подключение ----------------
  function connect(room, name) {
    st.name = name || 'БОЕЦ';
    st.room = String(room || '').toUpperCase();
    st.rooms = [st.room];
    st.searching = false;
    st.activity = {};
    st.peers.clear();
    st.hostId = null;
    st.suback = false;
    st.dbg.length = 0;
    if (!st.connected) openBackend(true);
    else { subscribeAll(); startTimers(); sendHello(); ping(); }
  }

  function connectRooms(rooms, name) {
    st.name = name || 'БОЕЦ';
    st.rooms = (rooms || []).map(function (r) { return String(r).toUpperCase(); });
    if (!st.rooms.length) st.rooms = ['Q7X2'];
    st.room = st.rooms[0];
    st.searching = true;
    st.activity = {};
    st.peers.clear();
    st.hostId = null;
    st.suback = false;
    st.dbg.length = 0;
    openBackend(true);
  }

  function setRoom(room) {
    const next = String(room || '').toUpperCase();
    Object.keys(st.listeners).forEach(function (r) {
      if (r !== next) unsubscribe(r);
    });
    st.room = next;
    st.searching = false;
    st.activity = {};
    st.peers.clear();
    st.hostId = null;
    st.rooms = [next];
    if (!st.listeners[next]) subscribe(next, false);
    firePeers();
    startTimers();
    sendHello();
    ping();
    log('room ' + next);
    return next;
  }

  // Доступ к базе для рынка: SDK и приложение Firebase без подключения к комнате.
  function ensureDb() {
    const cfg = getConfig();
    if (!cfg) return Promise.reject(new Error('Firebase не настроен'));
    return ensureSdk().then(function () {
      initApp(cfg);
      if (!st.db) st.db = window.firebase.database();
      return st.db;
    });
  }

  function openBackend(reset) {
    const cfg = getConfig();
    if (!cfg) {
      status('Firebase не настроен: вставьте firebaseConfig в настройках', 'bad');
      return;
    }
    status('Подключение к Firebase…', 'wait');
    ensureSdk().then(function () {
      initApp(cfg);
      st.db = window.firebase.database();
      st.connected = false;
      const infoRef = st.db.ref('.info/connected');
      try { infoRef.off(); } catch (e) { }
      infoRef.on('value', function (snap) {
        const ok = snap.val() === true;
        if (ok && !st.connected) {
          st.connected = true;
          st.suback = false;
          status('Firebase на связи', 'ok');
          subscribeAll();
          startTimers();
          sendHello();
        } else if (!ok && st.connected) {
          st.connected = false;
          status('Firebase: связь потеряна…', 'bad');
        }
      });
      // подписку вешаем из .info/connected: так она гарантированно
      // встаёт уже на живое соединение
    }).catch(function (e) {
      log('sdk err ' + e.message);
      status('Firebase SDK не загрузился (нет интернета?)', 'bad');
    });
  }

  // ---------------- сообщения ----------------
  function publish(obj) {
    if (!st.db || !st.room) return false;
    try {
      st.db.ref('rooms/' + st.room + '/msg/' + st.id).push(obj);
      if (obj.t !== 'state') log('pub ' + obj.t);
      return true;
    } catch (e) {
      log('pub err ' + e.message);
      return false;
    }
  }

  function onMessage(msg) {
    const now = Date.now();

    if (msg.t === 'ping') {
      touchPeer(msg, now);
      publish({ t: 'pong', f: st.id, n: st.name, ts: msg.ts, to: msg.f });
      return;
    }
    if (msg.t === 'pong') {
      const pp = touchPeer(msg, now);
      if (pp && msg.to === st.id && msg.ts) {
        st.rtt = Math.max(0, now - msg.ts);
        pp.rtt = st.rtt;
      }
      return;
    }
    if (msg.t === 'hello') {
      const isNew = !st.peers.has(msg.f);
      const p = st.peers.get(msg.f) || { id: msg.f, name: msg.n };
      p.name = msg.n || p.name;
      p.last = now;
      st.peers.set(msg.f, p);
      if (msg.h && st.hostId === null) st.hostId = msg.f;
      if (isNew) {
        firePeers();
        setTimeout(sendHello, 80 + Math.random() * 150);
        if (isHost()) {
          st.hostId = st.hostId || st.id;
          publish({ t: 'roster', f: st.id, n: st.name, players: peersList(), h: 1, ts: now });
        }
      }
      return;
    }
    if (msg.t === 'roster') {
      if (msg.h) st.hostId = msg.f;
      (msg.players || []).forEach(function (pl) {
        if (pl.id === st.id) return;
        const p = st.peers.get(pl.id) || { id: pl.id, name: pl.name };
        p.name = pl.name; p.last = now; p.rtt = p.rtt || 0;
        st.peers.set(pl.id, p);
      });
      firePeers();
      return;
    }
    if (msg.t === 'bye') {
      st.peers.delete(msg.f);
      if (st.hostId === msg.f) { st.hostId = null; electHost(); }
      firePeers();
      return;
    }

    touchPeer(msg, now);
    if (st.onMessage) st.onMessage(msg);
  }

  function sendHello() {
    if (!st.db) return;
    publish({
      t: 'hello', f: st.id, n: st.name, ts: Date.now(),
      h: (st.hostId === st.id || st.hostId === null) ? 1 : 0
    });
  }

  function ping() {
    publish({ t: 'ping', f: st.id, n: st.name, ts: Date.now() });
  }

  // ---------------- таймеры ----------------
  // ============================================================
  //  АВТОУДАЛЕНИЕ ЗАБРОШЕННЫХ КОМНАТ
  //  Без серверных функций чистит любой подключённый клиент:
  //  смотрит время последнего сообщения и убирает старое.
  //  Свою комнату не трогает никогда.
  // ============================================================
  const ROOM_TTL_MS = 3 * 60 * 60 * 1000;

  function sweepRooms(ttlMs) {
    if (!st.db) return Promise.resolve(0);
    const ttl = ttlMs || ROOM_TTL_MS;
    const now = Date.now();
    return st.db.ref('rooms').once('value').then(function (snap) {
      const rooms = snap.val() || {};
      const del = {};
      let count = 0;
      Object.keys(rooms).forEach(function (rid) {
        if (rid === st.room || rid === '__selftest__') return;
        const msg = (rooms[rid] && rooms[rid].msg) || {};
        let newest = 0, any = false;
        Object.keys(msg).forEach(function (sid) {
          const bag = msg[sid] || {};
          Object.keys(bag).forEach(function (mid) {
            any = true;
            const ts = Number(bag[mid] && bag[mid].ts) || 0;
            if (ts > newest) newest = ts;
          });
        });
        const stale = !any || (now - newest > ttl);
        if (!stale) return;
        count++;
        Object.keys(msg).forEach(function (sid) {
          Object.keys(msg[sid] || {}).forEach(function (mid) {
            del['rooms/' + rid + '/msg/' + sid + '/' + mid] = null;
          });
        });
      });
      if (!count) return 0;
      const keys = Object.keys(del);
      if (!keys.length) {
        // пустые комнаты: убираем сами узлы
        const empty = {};
        Object.keys(rooms).forEach(function (rid) {
          if (rid === st.room || rid === '__selftest__') return;
          const msg = (rooms[rid] && rooms[rid].msg) || {};
          if (!Object.keys(msg).length) empty['rooms/' + rid] = null;
        });
        if (!Object.keys(empty).length) return 0;
        return st.db.ref().update(empty).then(function () { return count; });
      }
      return st.db.ref().update(del).then(function () { return count; });
    }).catch(function () { return 0; });
  }

  // ручная зачистка всей базы комнат (только для отладки)
  function wipeRooms() {
    if (!st.db) return Promise.resolve(false);
    return st.db.ref('rooms').remove().then(function () { return true; })
      .catch(function () { return false; });
  }

  function startTimers() {
    if (st._t1) return;
    st._t1 = setInterval(function () {
      if (!st.connected) return;
      const now = Date.now();
      let changed = false;
      st.peers.forEach(function (p, id) {
        if (now - (p.last || 0) > 30000) { st.peers.delete(id); changed = true; }
      });
      if (changed) firePeers();
      const hostAlive = st.hostId === st.id || st.peers.has(st.hostId);
      if (!hostAlive) { st.hostId = null; electHost(); }
      if (isHost() && st.peers.size > 0 && now - (st._lastRoster || 0) > 3000) {
        st._lastRoster = now;
        publish({ t: 'roster', f: st.id, n: st.name, players: peersList(), h: 1, ts: now });
      }
    }, 2000);

    st._t2 = setInterval(function () {
      if (st.connected) ping();
    }, 4000);

    // чистка своего узла, чтобы база не пухла
    st._t3 = setInterval(function () {
      if (!st.db || !st.room) return;
      const ref = st.db.ref('rooms/' + st.room + '/msg/' + st.id);
      ref.once('value').then(function (snap) {
        const val = snap.val();
        if (!val) return;
        const keys = Object.keys(val);
        if (keys.length <= 40) return;
        const del = {};
        keys.slice(0, keys.length - 30).forEach(function (k) { del[k] = null; });
        ref.update(del);
      }).catch(function () { });
    }, 15000);

    // заброшенные комнаты: раз в 10 минут, первый проход через полминуты
    st._t5 = setTimeout(function () { sweepRooms(); }, 30000);
    st._t4 = setInterval(function () {
      if (st.connected) sweepRooms();
    }, 10 * 60 * 1000);
  }

  function stopTimers() {
    clearInterval(st._t1); st._t1 = null;
    clearInterval(st._t2); st._t2 = null;
    clearInterval(st._t3); st._t3 = null;
    clearInterval(st._t4); st._t4 = null;
    clearTimeout(st._t5); st._t5 = null;
  }

  // ---------------- API ----------------
  return {
    connect: connect,
    connectRooms: connectRooms,
    setRoom: setRoom,
    activityFor: function (room) { return st.activity[String(room).toUpperCase()] || 0; },
    publish: publish,
    ensureDb: ensureDb,
    sweepRooms: sweepRooms,
    wipeRooms: wipeRooms,
    send: function (obj) {
      obj.f = st.id;
      obj.n = st.name;
      obj.ts = Date.now();
      return publish(obj);
    },
    stop: function () {
      publish({ t: 'bye', f: st.id, n: st.name, ts: Date.now() });
      stopTimers();
      Object.keys(st.listeners).forEach(unsubscribe);
      st.connected = false;
      st.suback = false;
      st.peers.clear();
      st.hostId = null;
      st.onMessage = null;
      st.onPeers = null;
      st.onStatus = null;
    },
    setHandlers: function (h) {
      st.onMessage = h.onMessage || null;
      st.onPeers = h.onPeers || null;
      st.onStatus = h.onStatus || null;
    },
    peers: peersList,
    isHost: isHost,
    getConfig: getConfig,
    setConfig: setConfig,
    selfTest: function () {
      const cfg = getConfig();
      if (!cfg) return Promise.reject(new Error('нет конфига'));
      const work = ensureSdk().then(function () {
        initApp(cfg);
        const db = window.firebase.database();
        const ref = db.ref('rooms/__selftest__/probe');
        return ref.set({ at: Date.now(), by: st.id }).then(function () {
          return ref.once('value');
        }).then(function (snap) {
          const v = snap.val();
          if (!v || !v.at) throw new Error('запись не прочиталась');
          return true;
        });
      });
      const timeout = new Promise(function (_, rej) {
        setTimeout(function () {
          rej(new Error('таймаут 12 с: проверьте databaseURL, интернет и правила базы'));
        }, 12000);
      });
      return Promise.race([work, timeout]);
    },
    get id() { return st.id; },
    get name() { return st.name; },
    set name(v) { st.name = v; },
    get rtt() { return st.rtt; },
    get connected() { return st.connected; },
    get suback() { return st.suback; },
    get room() { return st.room; },
    get rx() { return st.rx; },
    get dbg() { return st.dbg; },
    get debug() {
      const l = st.listeners[st.room];
      return {
        searching: st.searching,
        room: st.room,
        rooms: st.rooms.slice(),
        listeners: Object.keys(st.listeners),
        senders: l ? Object.keys(l.senderRefs || {}) : [],
        peers: Array.from(st.peers.keys())
      };
    }
  };
})();
