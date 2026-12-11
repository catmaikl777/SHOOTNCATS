/* ============================================================
   SHOOT'N'CATS — сеть без своего сервера и без WebRTC
   Транспорт: MQTT 3.1.1 поверх WebSocket (публичные брокеры).
   Свой сервер не нужен, WebRTC не используется, NAT не важен:
   все сообщения релеятся открытым брокером.

   Реализован минимальный MQTT-клиент (CONNECT/SUBSCRIBE/PUBLISH/
   PINGREQ), чтобы не тянуть внешние библиотеки.
   ============================================================ */
window.NetMQTT = (function () {
  'use strict';

  const BROKERS = [
    { url: 'wss://broker.hivemq.com:8884/mqtt', name: 'HiveMQ' },
    { url: 'wss://broker.emqx.io:8084/mqtt', name: 'EMQX' },
    { url: 'wss://public.cloud.shiftr.io', name: 'Shiftr', user: 'public', pass: 'public' },
    { url: 'wss://test.mosquitto.org:8081/mqtt', name: 'Mosquitto' },
    { url: 'wss://mqtt.eclipseprojects.io:443/mqtt', name: 'Eclipse' }
  ];

  // какой брокер уже работал и какие не отвечают — помним между запусками
  const PREF_KEY = 'dustyard.net.v1';
  let pref = { lastGood: '', dead: {} };
  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (raw) { const s = JSON.parse(raw); if (s && typeof s === 'object') pref = s; }
  } catch (e) { }
  if (!pref.dead) pref.dead = {};
  function savePref() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(pref)); } catch (e) { }
  }
  function markDead(url) {
    pref.dead[url] = (pref.dead[url] || 0) + 1;
    savePref();
  }
  function markGood(url) {
    pref.lastGood = url;
    pref.dead[url] = 0;
    savePref();
  }
  function brokerOrder() {
    const list = BROKERS.slice();
    list.sort(function (a, b) { return (pref.dead[a.url] || 0) - (pref.dead[b.url] || 0); });
    if (pref.lastGood) {
      const i = list.findIndex(function (b) { return b.url === pref.lastGood; });
      if (i > 0) list.unshift(list.splice(i, 1)[0]);
    }
    return list;
  }

  const enc = new TextEncoder();
  const dec = new TextDecoder();

  // ---------------- кодирование пакетов ----------------
  function strBytes(s) {
    const b = enc.encode(s);
    const out = new Uint8Array(b.length + 2);
    out[0] = b.length >> 8; out[1] = b.length & 0xff;
    out.set(b, 2);
    return out;
  }
  function varLen(n) {
    const out = [];
    do {
      let d = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) d |= 0x80;
      out.push(d);
    } while (n > 0);
    return new Uint8Array(out);
  }
  function concat(parts) {
    let len = 0;
    for (const p of parts) len += p.length;
    const out = new Uint8Array(len);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  function packet(type, flags, body) {
    return concat([new Uint8Array([(type << 4) | flags]), varLen(body.length), body]);
  }
  function connectPacket(clientId, broker) {
    const user = broker && broker.user;
    const pass = broker && broker.pass;
    let flags = 0x02;                 // clean session
    if (user) flags |= 0x80;
    if (pass) flags |= 0x40;
    const parts = [
      strBytes('MQTT'),
      new Uint8Array([4, flags, 0x00, 45]),
      strBytes(clientId)
    ];
    if (user) parts.push(strBytes(user));
    if (pass) parts.push(strBytes(pass));
    return packet(1, 0, concat(parts));
  }
  function subscribePacket(filter, pid) {
    return packet(8, 0x02, concat([
      new Uint8Array([pid >> 8, pid & 0xff]),
      strBytes(filter),
      new Uint8Array([0])
    ]));
  }
  function publishPacket(topic, payload) {
    return packet(3, 0, concat([strBytes(topic), payload]));
  }

  // общий идентификатор на вкладку: переживает выбор транспорта
  function clientId() {
    try {
      let id = sessionStorage.getItem('dustyard.cid.v1');
      if (!id) {
        id = Math.random().toString(36).slice(2, 7).toUpperCase();
        sessionStorage.setItem('dustyard.cid.v1', id);
      }
      return id;
    } catch (e) {
      return Math.random().toString(36).slice(2, 7).toUpperCase();
    }
  }

  // ---------------- состояние ----------------
  const net = {
    id: clientId(),
    name: 'БОЕЦ',
    room: '',
    topic: '',
    ws: null,
    connected: false,
    suback: false,
    brokerIndex: 0,
    brokerName: '',
    peers: new Map(),
    hostId: null,
    rtt: 0,
    dbg: [],
    rx: 0,
    rooms: [],
    searching: false,
    activity: {},
    onMessage: null,
    onPeers: null,
    onStatus: null,
    _buf: new Uint8Array(0),
    _pingTimer: null,
    _helloTimer: null,
    _reconnectTimer: null,
    _subTimer: null,
    _watchTimer: null,
    _subTry: 0,
    _switching: false
  };

  function log(s) {
    net.dbg.push(Math.round(performance.now()) + ' ' + s);
    if (net.dbg.length > 60) net.dbg.shift();
  }

  function status(text, kind) {
    if (net.onStatus) net.onStatus(text, kind || 'info');
  }

  function peersList() {
    const arr = [{ id: net.id, name: net.name, me: true, host: net.hostId === net.id }];
    net.peers.forEach(function (p) {
      arr.push({ id: p.id, name: p.name, me: false, host: net.hostId === p.id, rtt: p.rtt || 0 });
    });
    return arr;
  }

  function firePeers() { if (net.onPeers) net.onPeers(peersList()); }

  function isHost() { return net.hostId === net.id || net.hostId === null; }

  function electHost() {
    let best = net.id;
    net.peers.forEach(function (p) { if (p.id < best) best = p.id; });
    net.hostId = best;
    firePeers();
  }

  // ---------------- подключение ----------------
  function connect(room, name) {
    stopTimers();
    net.room = String(room || '').toUpperCase();
    net.name = name || 'БОЕЦ';
    net.topic = 'dustyard/v1/' + net.room;
    net.rooms = [net.topic];
    net.searching = false;
    net.activity = {};
    net.brokerIndex = 0;
    net.cycle = 0;
    net.order = brokerOrder();
    net.peers.clear();
    net.hostId = null;
    net.rtt = 0;
    net.dbg.length = 0;
    log('connect ' + net.topic);
    openSocket();
  }

  // Быстрый подбор: одно подключение, подписка сразу на несколько комнат.
  // Клиент публикует hello во все комнаты и считает активность в каждой.
  function connectRooms(rooms, name) {
    stopTimers();
    net.name = name || 'БОЕЦ';
    net.rooms = (rooms || []).map(function (r) { return 'dustyard/v1/' + String(r).toUpperCase(); });
    if (!net.rooms.length) net.rooms = ['dustyard/v1/Q7X2'];
    net.room = net.rooms[0].split('/').pop();
    net.topic = net.rooms[0];
    net.searching = true;
    net.activity = {};
    net.brokerIndex = 0;
    net.cycle = 0;
    net.order = brokerOrder();
    net.peers.clear();
    net.hostId = null;
    net.rtt = 0;
    net.dbg.length = 0;
    log('search ' + net.rooms.length);
    openSocket();
  }

  // Переключение активной комнаты без переподключения.
  function setRoom(room) {
    net.room = String(room || '').toUpperCase();
    net.topic = 'dustyard/v1/' + net.room;
    net.searching = false;
    net.activity = {};
    net.peers.clear();
    net.hostId = null;
    net._subTry = 0;
    firePeers();
    log('room ' + net.room);
    subscribeNow();      // на случай, если подписка на поиске не прошла
    startSession();
    return net.room;
  }

  function activityFor(room) {
    return net.activity['dustyard/v1/' + String(room).toUpperCase()] || 0;
  }

  function stopTimers() {
    clearInterval(net._pingTimer);
    clearInterval(net._helloTimer);
    clearTimeout(net._reconnectTimer);
    clearTimeout(net._subTimer);
    clearTimeout(net._watchTimer);
    clearTimeout(net._connackTimer);
    clearTimeout(net._sessionTimer);
  }

  function openSocket() {
    clearTimeout(net._reconnectTimer);
    if (!net.order || !net.order.length) net.order = brokerOrder();
    const b = net.order[net.brokerIndex % net.order.length];
    status('Подключение к брокеру ' + b.name + '…', 'wait');

    net.connected = false;
    net.suback = false;
    net._subTry = 0;

    let ws;
    try {
      ws = new WebSocket(b.url);
    } catch (e) {
      nextBroker('исключение WebSocket');
      return;
    }
    net._broker = b;
    ws.binaryType = 'arraybuffer';
    net.ws = ws;
    net.brokerName = b.name;
    net._buf = new Uint8Array(0);

    let opened = false;

    const failTimer = setTimeout(function () {
      if (ws !== net.ws) return;
      if (!opened) {
        log('open timeout ' + b.name);
        abandon(ws);
        nextBroker('таймаут открытия');
      }
    }, 9000);

    ws.onopen = function () {
      if (ws !== net.ws) return;
      opened = true;
      clearTimeout(failTimer);
      const cid = 'dy_' + net.id + '_' + Math.random().toString(36).slice(2, 7);
      try { ws.send(connectPacket(cid, b)); } catch (e) { nextBroker('ошибка CONNECT'); return; }
      log('cnt sent');
      net._connackTimer = setTimeout(function () {
        if (ws !== net.ws || net.connected) return;
        log('connack timeout');
        abandon(ws);
        nextBroker('нет CONNACK');
      }, 8000);
    };

    ws.onmessage = function (ev) {
      if (ws !== net.ws) return;
      net.rx++;
      try {
        appendBuf(new Uint8Array(ev.data));
        pump();
      } catch (e) {
        log('parse ' + (e && e.message));
      }
    };

    ws.onerror = function () {
      if (ws !== net.ws) return;
      if (!net.connected) nextBroker('сеть недоступна');
    };

    ws.onclose = function (ev) {
      if (ws !== net.ws) return;
      clearTimeout(failTimer);
      const was = net.connected;
      log('close code=' + (ev && ev.code) + ' reason=' + (ev && ev.reason) + ' was=' + was);
      net.connected = false;
      net.suback = false;
      clearInterval(net._pingTimer);
      clearInterval(net._helloTimer);
      clearTimeout(net._subTimer);
      clearTimeout(net._watchTimer);
      clearTimeout(net._sessionTimer);
      if (was) {
        status('Связь потеряна, переподключение…', 'bad');
        net._reconnectTimer = setTimeout(openSocket, 1500);
      }
    };
  }

  // Аккуратно закрываем сокет, который ещё не открылся — иначе браузер
  // пишет в консоль «WebSocket is closed before the connection is established».
  function abandon(ws) {
    if (!ws) return;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;
    if (ws.readyState === 1) {
      try { ws.close(); } catch (e) { }
    } else if (ws.readyState === 0) {
      ws.onopen = function () { try { ws.close(); } catch (e) { } };
    }
  }

  function nextBroker(reason) {
    if (net._switching) return;
    net._switching = true;
    log('next broker: ' + reason);
    if (net._broker) markDead(net._broker.url);
    net.brokerIndex++;
    net.connected = false;
    net.suback = false;
    clearInterval(net._pingTimer);
    clearInterval(net._helloTimer);
    abandon(net.ws);
    net.ws = null;
    setTimeout(function () {
      net._switching = false;
      const len = net.order ? net.order.length : BROKERS.length;
      if (net.brokerIndex >= len) {
        // полный круг не удался: дальше пробуем реже, чтобы не забивать консоль
        net.cycle = (net.cycle || 0) + 1;
        net.brokerIndex = 0;
        net.order = brokerOrder();
        if (net.cycle > 0 && net.cycle % 3 !== 0) {
          net.order = [net.order[0]];
        }
        const wait = Math.min(30000, 4000 * Math.pow(1.7, Math.min(net.cycle, 6)));
        status((net.cycle >= 3 ? 'Нет связи с брокерами. ' : 'Брокеры недоступны. ') +
          'Повтор через ' + Math.round(wait / 1000) + ' с…', 'bad');
        net._reconnectTimer = setTimeout(openSocket, wait);
      } else {
        status(net.order[net.brokerIndex % net.order.length].name + ' — пробую…', 'wait');
        openSocket();
      }
    }, 300);
  }

  // ---------------- разбор ----------------
  function appendBuf(chunk) {
    if (!chunk || !chunk.length) return;
    const out = new Uint8Array(net._buf.length + chunk.length);
    out.set(net._buf, 0);
    out.set(chunk, net._buf.length);
    net._buf = out;
  }

  function pump() {
    let guard = 0;
    while (guard++ < 64) {
      const buf = net._buf;
      if (buf.length < 2) return;
      let mult = 1, len = 0, i = 1, byte;
      do {
        if (i >= buf.length) return;
        byte = buf[i++];
        len += (byte & 0x7f) * mult;
        mult *= 128;
        if (mult > 2097152) { net._buf = new Uint8Array(0); return; }
      } while (byte & 0x80);
      if (buf.length < i + len) return;
      const type = buf[0] >> 4;
      const body = buf.subarray(i, i + len);
      net._buf = buf.subarray(i + len);
      handlePacket(type, buf[0] & 0x0f, body);
    }
  }

  function handlePacket(type, flags, body) {
    if (type === 2) {
      clearTimeout(net._connackTimer);
      const rc = body.length > 1 ? body[1] : 1;
      if (rc !== 0) { nextBroker('CONNACK rc=' + rc); return; }
      onConnected();
    } else if (type === 3) {
      parsePublish(flags, body);
    } else if (type === 9) {
      net.suback = true;
      log('suback');
      if (!net._sessionStarted) startSession();
    }
  }

  function parsePublish(flags, body) {
    if (body.length < 2) return;
    const qos = (flags >> 1) & 3;
    const tlen = (body[0] << 8) | body[1];
    if (2 + tlen > body.length) return;
    const topic = dec.decode(body.subarray(2, 2 + tlen));
    let off = 2 + tlen;
    if (qos > 0) off += 2;
    if (off >= body.length) return;
    let msg;
    try { msg = JSON.parse(dec.decode(body.subarray(off))); } catch (e) { return; }
    if (!msg) return;
    if (msg.f === net.id) return;

    // чужая комната: только считаем активность для быстрого подбора
    if (topic !== net.topic) {
      net.activity[topic] = (net.activity[topic] || 0) + 1;
      return;
    }
    if (msg.t !== 'state' && msg.t !== 'ping' && msg.t !== 'pong') {
      log('rx ' + msg.t + ' from ' + msg.f);
    }
    onMessage(msg);
  }

  function onConnected() {
    if (net.connected) return;
    net.connected = true;
    net.suback = false;
    net._sessionStarted = false;
    net.cycle = 0;
    if (net._broker) markGood(net._broker.url);
    log('connack');
    status('Брокер ' + net.brokerName + ' на связи, вход в комнату…', 'wait');

    net._subTry = 0;
    subscribeNow();

    // брокер иногда теряет SUBACK — сессию всё равно запускаем,
    // иначе связь рвётся на ровном месте
    clearTimeout(net._sessionTimer);
    net._sessionTimer = setTimeout(function () {
      if (net.connected) startSession();
    }, 1200);

    // подписку повторяем спокойно, не переключая брокер
    clearTimeout(net._subTimer);
    const retry = function () {
      if (net.suback || !net.connected) return;
      net._subTry++;
      if (net._subTry < 6) {
        log('resub ' + net._subTry);
        subscribeNow();
        net._subTimer = setTimeout(retry, Math.min(15000, 3000 * net._subTry));
      }
    };
    net._subTimer = setTimeout(retry, 3000);
  }

  function subscribeNow() {
    if (!net.ws || net.ws.readyState !== 1) return;
    const list = (net.searching && net.rooms.length) ? net.rooms : [net.topic];
    list.forEach(function (t, i) {
      try {
        net.ws.send(subscribePacket(t, 1 + i));
      } catch (e) {
        log('sub err ' + e.message);
      }
    });
    log('sub sent x' + list.length + ' #' + net._subTry);
  }

  function startSession() {
    if (!net.connected) return;
    if (!net._sessionStarted) {
      net._sessionStarted = true;
      clearInterval(net._pingTimer);
      clearInterval(net._helloTimer);
      status('В комнате · ' + net.brokerName, 'ok');
      net._helloTimer = setInterval(sendHello, 6000);
      net._pingTimer = setInterval(ping, 4000);
      if (!net.searching) status('В комнате · ' + net.brokerName, 'ok');
      firePeers();
    }
    sendHello();
    ping();
  }

  function sendHello() {
    if (!net.connected) return;
    const msg = {
      t: 'hello', f: net.id, n: net.name, ts: Date.now(),
      h: (net.hostId === net.id || net.hostId === null) ? 1 : 0
    };
    if (net.searching && net.rooms.length) {
      net.rooms.forEach(function (t) { publishTo(t, msg); });
    } else {
      publish(msg);
    }
  }

  function publishTo(topic, obj) {
    if (!net.connected || !net.ws || net.ws.readyState !== 1) return false;
    try {
      net.ws.send(publishPacket(topic, enc.encode(JSON.stringify(obj))));
      return true;
    } catch (e) { return false; }
  }

  function ping() {
    publish({ t: 'ping', f: net.id, n: net.name, ts: Date.now() });
  }

  function publish(obj) {
    if (!net.connected || !net.ws || net.ws.readyState !== 1) return false;
    try {
      const p = publishPacket(net.topic, enc.encode(JSON.stringify(obj)));
      net.ws.send(p);
      if (obj.t !== 'state') log('pub ' + obj.t + ' ' + p.length + 'B');
      return true;
    } catch (e) {
      log('pub err ' + e.message);
      return false;
    }
  }

  // ---------------- сообщения ----------------
  function onMessage(msg) {
    const now = Date.now();

    if (msg.t === 'ping') {
      publish({ t: 'pong', f: net.id, n: net.name, ts: msg.ts, to: msg.f });
      return;
    }
    if (msg.t === 'pong') {
      if (msg.to === net.id && msg.ts) {
        net.rtt = Math.max(0, now - msg.ts);
        const pp = net.peers.get(msg.f);
        if (pp) pp.rtt = net.rtt;
      }
      return;
    }
    if (msg.t === 'hello') {
      const isNew = !net.peers.has(msg.f);
      const pp = net.peers.get(msg.f) || { id: msg.f, name: msg.n };
      pp.name = msg.n || pp.name;
      pp.last = now;
      net.peers.set(msg.f, pp);
      if (msg.h && net.hostId === null) net.hostId = msg.f;
      if (isNew) {
        firePeers();
        setTimeout(sendHello, 80 + Math.random() * 150);
        if (isHost()) {
          net.hostId = net.hostId || net.id;
          publish({ t: 'roster', f: net.id, n: net.name, players: peersList(), h: 1, ts: now });
        }
      }
      return;
    }
    if (msg.t === 'roster') {
      if (msg.h) net.hostId = msg.f;
      (msg.players || []).forEach(function (pl) {
        if (pl.id === net.id) return;
        const pp = net.peers.get(pl.id) || { id: pl.id, name: pl.name };
        pp.name = pl.name; pp.last = now; pp.rtt = pp.rtt || 0;
        net.peers.set(pl.id, pp);
      });
      firePeers();
      return;
    }
    if (msg.t === 'bye') {
      net.peers.delete(msg.f);
      if (net.hostId === msg.f) { net.hostId = null; electHost(); }
      firePeers();
      return;
    }

    const pp = net.peers.get(msg.f);
    if (pp) { pp.last = now; pp.name = msg.n || pp.name; }
    else if (msg.n) {
      net.peers.set(msg.f, { id: msg.f, name: msg.n, last: now, rtt: 0 });
      firePeers();
    }
    if (net.onMessage) net.onMessage(msg);
  }

  // ---------------- уборка и выборы хоста ----------------
  setInterval(function () {
    if (!net.connected) return;
    const now = Date.now();
    let changed = false;
    net.peers.forEach(function (p, id) {
      if (now - (p.last || 0) > 15000) { net.peers.delete(id); changed = true; }
    });
    if (changed) firePeers();

    const hostAlive = net.hostId === net.id || net.peers.has(net.hostId);
    if (!hostAlive) { net.hostId = null; electHost(); }

    if (isHost() && net.peers.size > 0 && now - (net._lastRoster || 0) > 3000) {
      net._lastRoster = now;
      publish({ t: 'roster', f: net.id, n: net.name, players: peersList(), h: 1, ts: now });
    }
  }, 2000);

  // ---------------- публичный API ----------------
  return {
    connect: connect,
    connectRooms: connectRooms,
    setRoom: setRoom,
    activityFor: activityFor,
    publish: publish,
    send: function (obj) {
      obj.f = net.id;
      obj.n = net.name;
      obj.ts = Date.now();
      return publish(obj);
    },
    stop: function () {
      publish({ t: 'bye', f: net.id, n: net.name });
      stopTimers();
      net._sessionStarted = false;
      net.connected = false;
      net.suback = false;
      net.peers.clear();
      net.hostId = null;
      try { if (net.ws) { net.ws.onclose = null; net.ws.close(); } } catch (e) { }
      net.ws = null;
      net.onMessage = null;
      net.onPeers = null;
      net.onStatus = null;
    },
    setHandlers: function (h) {
      net.onMessage = h.onMessage || null;
      net.onPeers = h.onPeers || null;
      net.onStatus = h.onStatus || null;
    },
    peers: peersList,
    isHost: isHost,
    get id() { return net.id; },
    get name() { return net.name; },
    set name(v) { net.name = v; },
    get rtt() { return net.rtt; },
    get connected() { return net.connected; },
    get room() { return net.room; },
    get rx() { return net.rx; },
    get suback() { return net.suback; },
    get dbg() { return net.dbg; },
    get socket() { return net.ws; },
    get topic() { return net.topic; }
  };
})();

// по умолчанию — MQTT; game.js может переключить на Firebase
window.Net = window.NetMQTT;
