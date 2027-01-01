// ============================================================
//  ПРЯМОЙ КАНАЛ МЕЖДУ ИГРОКАМИ (WebRTC)
//  Firebase остаётся только для лобби, списка игроков и рукопожатия;
//  игровые сообщения идут напрямую между компьютерами и через Firebase
//  не отправляются и не принимаются.
//
//  Два канала на каждого игрока:
//   - rel  : надёжный упорядоченный — события (hit, died, round, sync...)
//   - fast : ненадёжный неупорядоченный — частые state/shot и пинг,
//            чтобы потеря пакета не стопорила очередь; если fast закрыт,
//            сообщение уходит по rel того же игрока.
//  Надёжные сообщения, не заставшие канал открытым, ждут в локальной
//  очереди (3 с) и уходят при открытии rel; частые — отбрасываются.
// ============================================================
window.RTC = (function () {
  const FAST_TYPES = { state: 1, shot: 1 };
  // Резервные WebSocket-релеи (только если прямой P2P не открылся):
  // сначала Serv00 (js/relay-config.js), при ошибке/таймауте/обрыве — Layero.
  const WS_RELAY_URLS = (function () {
    const out = [];
    try {
      const list = (window.RELAY_CONFIG && Array.isArray(window.RELAY_CONFIG.wsUrls)) ? window.RELAY_CONFIG.wsUrls : [];
      list.forEach(function (u) {
        u = String(u || '').trim();
        // пустой адрес и незаполненный шаблон «wss://<логин>...» пропускаем
        if (/^wss?:\/\//i.test(u) && u.indexOf('<') < 0 && u.indexOf('>') < 0) out.push(u);
      });
    } catch (e) { }
    if (!out.length) out.push('wss://shootncats-relay.layero.app/ws');
    return out;
  })();
  const PENDING_TTL = 3000;
  const PENDING_MAX = 120;
  const SIG_RETRY_MS = 2200;
  const STUCK_MS = 20000;
  const EARLY_ICE_TTL = 15000;
  const EARLY_ICE_MAX = 24;
  // Если прямой P2P-канал не открылся за это время, включается резервный релей.
  // 9 с дают медленному NAT шанс собрать ICE-кандидатов и открыть прямой канал;
  // после включения релея попытки P2P продолжаются в фоне (см. STUCK_MS).
  const FALLBACK_MS = 9000;
  const FORCE_RELAY = (function () {
    try { return /[?&]relay=1(?:&|$)/.test(String(location.search || '')); } catch (e) { return false; }
  })();

  const ICE = {
    iceServers: [
      // Cloudflare и Google отдают и IPv4, и IPv6-адреса: прямой канал чаще
      // получается, даже если у одного из игроков IPv4 спрятан за CGNAT.
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      // Российский STUN — на случай, если зарубежные недоступны
      { urls: 'stun:stun.sipnet.ru:3478' }
    ],
    iceCandidatePoolSize: 1
  };

  let enabled = true;
  let gameOnMessage = null;
  let gameOnPeers = null;
  let peers = new Map();
  let origSend = null;
  let origStop = null;
  let pingT = 0;
  let retryT = null;
  let seq = 0;

  const seen = new Map();      // peerId -> Set(id сообщений)
  const pending = new Map();   // peerId -> [{ text, ts }] надёжные сообщения в ожидании канала
  const earlyIce = new Map();  // peerId -> ICE-кандидаты, пришедшие раньше оффера
  const relayFallback = new Map(); // peerId -> время включения резервного релея
  let relayWs = null;
  let relayWsOpen = false;
  let relayWsNextTry = 0;
  let relayWsAt = 0;
  let relayRtt = 0;
  let relayPingAt = 0;
  let relayBest = ''; // выбранный по RTT резервный релей: 'ws' | 'fb'
  let relayUrlIdx = 0; // индекс текущего адреса из WS_RELAY_URLS
  const rttList = [];
  const stats = { sent: 0, recv: 0, dropped: 0, queued: 0, relayed: 0, rtt: 0, raw: 0, jitter: 0, ok: false };

  function supported() {
    return typeof RTCPeerConnection === 'function';
  }

  function myId() { return (window.Net && Net.id) || null; }

  function others() {
    const out = [];
    if (!window.Net) return out;
    Net.peers().forEach(function (p) { if (p && p.id && p.id !== Net.id) out.push(p.id); });
    return out;
  }

  function anyOpen() {
    let n = 0;
    peers.forEach(function (e) {
      if (e.dcRel && e.dcRel.readyState === 'open') n++;
    });
    return n > 0;
  }

  function active() {
    return !!(enabled && anyOpen());
  }

  function directOpen(id) {
    const e = peers.get(id);
    return !!(e && e.dcRel && e.dcRel.readyState === 'open');
  }

  function fbRelayAvailable() {
    return !!(origSend && window.Net && Net.connected);
  }

  function relayWsConnected() {
    return !!(relayWs && relayWs.readyState === 1 && relayWsOpen);
  }

  function relayAvailable() {
    return relayWsConnected() || fbRelayAvailable();
  }

  // RTT резервного релея Firebase RTDB (net-fb.js меряет его по ping/pong)
  function fbRelayRtt() {
    try {
      const r = window.Net && window.Net.rtt;
      return (r && isFinite(r) && r > 0) ? Number(r) : 0;
    } catch (e) { return 0; }
  }

  // Какой релей сейчас быстрее: WebSocket-релей ('ws') или Firebase RTDB ('fb').
  // Пока RTT WebSocket неизвестен, предпочитаем его — обычно он заметно быстрее.
  // Переключаемся только при существенной разнице (запас 25% + 10 мс),
  // чтобы случайный всплеск не вызывал постоянную смену транспорта.
  function pickRelay() {
    const wsOk = relayWsConnected();
    const fbOk = fbRelayAvailable();
    if (wsOk && !fbOk) return 'ws';
    if (!wsOk && fbOk) return 'fb';
    if (!wsOk && !fbOk) return '';
    const w = relayRtt || 0;
    const f = fbRelayRtt();
    if (!w || !f) return 'ws';
    if (relayBest === 'fb') return (w * 1.25 + 10 < f) ? 'ws' : 'fb';
    return (f * 1.25 + 10 < w) ? 'fb' : 'ws';
  }

  function closeRelayWs() {
    const ws = relayWs;
    relayWs = null;
    relayWsOpen = false;
    relayWsAt = 0;
    relayRtt = 0;
    relayPingAt = 0;
    relayBest = '';
    if (ws) {
      try { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; ws.close(); } catch (e) { }
    }
  }

  function onRelayWsMessage(raw) {
    let msg = null;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    if (msg.t === '__pong') {
      if (msg.ts) {
        const r = Math.max(0, Date.now() - msg.ts);
        relayRtt = relayRtt ? Math.round(relayRtt * 0.6 + r * 0.4) : r;
      }
      return;
    }
    if (!enabled || msg.f === myId()) return;
    if (isDup(msg.f, msg._m)) return;
    if (!msg.ts) msg.ts = Date.now();
    stats.recv++;
    if (gameOnMessage) gameOnMessage(msg);
  }

  function relayUrlNow() {
    return WS_RELAY_URLS[relayUrlIdx % WS_RELAY_URLS.length] || WS_RELAY_URLS[0];
  }

  // Ошибка/таймаут/обрыв текущего релея: переключаемся на следующий
  // адрес из списка и пробуем переподключиться.
  function failoverRelay(ws, delayMs) {
    if (relayWs !== ws) return;
    try { ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null; } catch (e) { }
    try { ws.close(); } catch (e) { }
    relayWs = null;
    relayWsOpen = false;
    relayWsAt = 0;
    relayRtt = 0;
    relayPingAt = 0;
    if (WS_RELAY_URLS.length > 1) relayUrlIdx = (relayUrlIdx + 1) % WS_RELAY_URLS.length;
    relayWsNextTry = Date.now() + (delayMs || 300);
  }

  function ensureRelayWs() {
    const now = Date.now();
    if (relayWs) {
      if (relayWs.readyState === 1) return;
      if (relayWs.readyState === 0) {
        // не даём зависшему соединению блокировать переподключение
        if (now - relayWsAt < 6000) return;
        // таймаут подключения к текущему адресу — переходим к следующему
        failoverRelay(relayWs, 300);
      } else {
        failoverRelay(relayWs, 300);
      }
    }
    if (typeof WebSocket !== 'function') return;
    const room = String((window.Net && Net.room) || '').toUpperCase();
    const me = myId();
    if (!room || !me) return;
    if (now < relayWsNextTry) return;
    const base = relayUrlNow();
    if (!base) return;
    let ws;
    try {
      ws = new WebSocket(base + (base.indexOf('?') >= 0 ? '&' : '?') + 'room=' + encodeURIComponent(room) + '&id=' + encodeURIComponent(String(me)));
    } catch (e) {
      if (WS_RELAY_URLS.length > 1) relayUrlIdx = (relayUrlIdx + 1) % WS_RELAY_URLS.length;
      relayWsNextTry = now + 500;
      return;
    }
    relayWs = ws;
    relayWsOpen = false;
    relayWsAt = now;
    ws.onopen = function () {
      if (relayWs !== ws) return;
      relayWsOpen = true;
      relayWsAt = 0;
      relayWsNextTry = 0;
      relayRtt = 0;
      relayPingAt = 0;
    };
    ws.onmessage = function (ev) {
      if (relayWs !== ws) return;
      onRelayWsMessage(ev.data);
    };
    ws.onerror = function () {
      failoverRelay(ws, 400);
    };
    ws.onclose = function () {
      failoverRelay(ws, 800);
    };
  }

  function markRelay(id) {
    if (!id || relayFallback.has(id)) return false;
    relayFallback.set(id, Date.now());
    ensureRelayWs();
    return true;
  }

  // есть ли игрок, с которым прямой P2P-канал не открыт и включён резервный релей
  function relayNeeded() {
    const ids = others();
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (!directOpen(id) && relayFallback.has(id)) return true;
    }
    return false;
  }

  // готов ли канал ко всем игрокам комнаты (P2P или резервный релей Firebase)
  function ready() {
    if (!enabled) return false;
    const ids = others();
    if (!ids.length) return false;
    const canRelay = relayAvailable();
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (directOpen(id)) continue;
      if (canRelay && relayFallback.has(id)) continue;
      return false;
    }
    return true;
  }

  // ---------- дедупликация ----------
  function isDup(from, id) {
    if (id === undefined || id === null) return false;
    let s = seen.get(from);
    if (!s) { s = new Set(); seen.set(from, s); }
    if (s.has(id)) return true;
    s.add(id);
    if (s.size > 256) {
      const first = s.values().next().value;
      s.delete(first);
    }
    return false;
  }

  // ---------- отправка ----------
  function queuePending(id, text) {
    let q = pending.get(id);
    if (!q) { q = []; pending.set(id, q); }
    q.push({ text: text, ts: Date.now() });
    while (q.length > PENDING_MAX) { q.shift(); stats.dropped++; }
    stats.queued++;
  }

  function flushPending(id) {
    const e = peers.get(id);
    const dc = e && e.dcRel;
    const q = pending.get(id);
    if (!q || !q.length) return;
    pending.delete(id);
    if (!dc || dc.readyState !== 'open') return;
    const now = Date.now();
    for (let i = 0; i < q.length; i++) {
      if (now - q[i].ts > PENDING_TTL) { stats.dropped++; continue; }
      try { dc.send(q[i].text); stats.sent++; }
      catch (err) { stats.dropped++; }
    }
  }

  function dropStalePending() {
    const now = Date.now();
    pending.forEach(function (q, id) {
      const e = peers.get(id);
      if (!e) { pending.delete(id); stats.dropped += q.length; return; }
      while (q.length && now - q[0].ts > PENDING_TTL) { q.shift(); stats.dropped++; }
      if (!q.length) pending.delete(id);
    });
  }

  // Отправка всем игрокам строго по P2P, без публикации в Firebase.
  //   sent   — ушло сразу по каналу
  //   queued — надёжное сообщение ждёт открытия rel (уйдёт при onopen)
  //   failed — потеряно (для state/shot канала нет)
  function channelSend(obj) {
    const kind = FAST_TYPES[obj.t] ? 'fast' : 'rel';
    const text = JSON.stringify(obj);
    const ids = others();
    peers.forEach(function (e, id) { if (ids.indexOf(id) < 0) ids.push(id); });
    let sent = 0, queued = 0, failed = 0;
    ids.forEach(function (id) {
      const e = peers.get(id);
      let dc = null;
      if (kind === 'fast') {
        // быстрый канал неупорядоченный; если он закрыт — идём по тому же
        // P2P-соединению надёжным каналом, но не через Firebase
        dc = e && (e.dcFast && e.dcFast.readyState === 'open' ? e.dcFast
          : (e.dcRel && e.dcRel.readyState === 'open' ? e.dcRel : null));
      } else {
        dc = e && e.dcRel && e.dcRel.readyState === 'open' ? e.dcRel : null;
      }
      if (dc) {
        try { dc.send(text); sent++; return; }
        catch (err) { /* ниже поставим в очередь или потеряем */ }
      }
      if (kind === 'rel') { queuePending(id, text); queued++; }
      else { failed++; stats.dropped++; }
    });
    if (sent) stats.sent++;
    return { sent: sent, queued: queued, failed: failed };
  }

  function signal(to, k, data) {
    if (!origSend) return;
    const msg = { t: 'rtc', k: k, to: to };
    if (data && data.sdp) msg.sdp = data.sdp;
    if (data && data.cand) {
      msg.cand = data.cand;
      msg.mid = data.mid || null;
      msg.idx = data.idx || 0;
    }
    origSend(msg);
  }

  // ---------- соединения ----------
  function bindChannel(peerId, kind, dc) {
    const e = peers.get(peerId);
    if (!e) return;
    if (kind === 'fast') e.dcFast = dc; else e.dcRel = dc;
    dc.onopen = function () {
      stats.ok = true;
      if (e._sigT) { clearTimeout(e._sigT); e._sigT = null; }
      earlyIce.delete(peerId);
      if (kind === 'rel') flushPending(peerId);
    };
    dc.onclose = function () {
      if (kind === 'fast' && e.dcFast === dc) e.dcFast = null;
      if (kind === 'rel' && e.dcRel === dc) e.dcRel = null;
      stats.ok = !!(e.dcRel && e.dcRel.readyState === 'open');
      if (!enabled) return;
      if (kind === 'rel') schedulePeerRefresh(peerId, e);
      else if (!e.dcRel && !e.dcFast) scheduleRetry();
    };
    dc.onmessage = function (ev) { onChannel(peerId, dc, ev); };
  }

  function schedulePeerRefresh(id, e) {
    if (e._revT) clearTimeout(e._revT);
    e._revT = setTimeout(function () {
      e._revT = null;
      if (peers.get(id) !== e) return;
      if (e.dcRel && e.dcRel.readyState === 'open') return;
      closePeer(id);
      if (enabled) syncAll();
    }, 1200);
  }

  function closePeer(id) {
    const e = peers.get(id);
    if (!e) return;
    if (e._revT) { clearTimeout(e._revT); e._revT = null; }
    if (e._sigT) { clearTimeout(e._sigT); e._sigT = null; }
    try { if (e.dcRel) e.dcRel.close(); } catch (x) { }
    try { if (e.dcFast) e.dcFast.close(); } catch (x) { }
    try { if (e.pc) e.pc.close(); } catch (x) { }
    peers.delete(id);
    if (window.Voice) Voice.onPeerGone(id);
    stats.ok = anyOpen();
  }

  function closeAll() {
    Array.from(peers.keys()).forEach(closePeer);
    pending.clear();
    earlyIce.clear();
    relayFallback.clear();
    closeRelayWs();
    relayUrlIdx = 0;
    relayWsNextTry = 0;
    relayBest = '';
    stats.ok = false;
  }

  function createPeer(peerId, initiator) {
    const e = {
      pc: null, dcRel: null, dcFast: null, state: 'new', ice: [], createdAt: Date.now(),
      _revT: null, _sigT: null, _answerPending: false,
      localIce: [], offerSdp: null, answerSdp: null, lastRemoteSdp: null
    };
    const pc = new RTCPeerConnection(ICE);
    e.pc = pc;
    peers.set(peerId, e);

    pc.onicecandidate = function (ev) {
      if (!ev.candidate) return;
      const cand = {
        cand: ev.candidate.candidate,
        mid: ev.candidate.sdpMid,
        idx: ev.candidate.sdpMLineIndex
      };
      e.localIce.push(cand);
      if (e.localIce.length > 40) e.localIce.shift();
      signal(peerId, 'ice', cand);
    };

    pc.oniceconnectionstatechange = function () {
      try {
        if (pc.iceConnectionState === 'failed') markRelay(peerId);
      } catch (x) { }
    };

    pc.onconnectionstatechange = function () {
      const s = pc.connectionState;
      if (s === 'failed' || s === 'closed') {
        if (s === 'failed') markRelay(peerId);
        closePeer(peerId);
        if (enabled) scheduleRetry();
      }
    };

    // голос: аудиотрансивер создаётся всегда, — тогда микрофон можно
    // включать и выключать в бою без пересогласования соединения
    try {
      e.audioTx = pc.addTransceiver('audio', { direction: 'sendrecv' });
      if (window.Voice && Voice.stream) e.audioTx.sender.replaceTrack(Voice.stream.getAudioTracks()[0] || null);
    } catch (x) { }
    pc.ontrack = function (ev) {
      if (window.Voice) Voice.onTrack(peerId, ev);
    };

    if (initiator) {
      bindChannel(peerId, 'rel', pc.createDataChannel('rel', { ordered: true }));
      bindChannel(peerId, 'fast', pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }));
    } else {
      pc.ondatachannel = function (ev) {
        bindChannel(peerId, ev.channel.label === 'fast' ? 'fast' : 'rel', ev.channel);
      };
    }
    return e;
  }

  function earlyIceFor(id) {
    const q = earlyIce.get(id);
    earlyIce.delete(id);
    if (!q || !q.length) return [];
    const now = Date.now();
    const out = [];
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      if (now - c.ts > EARLY_ICE_TTL) continue;
      out.push({ candidate: c.cand, sdpMid: c.mid, sdpMLineIndex: c.idx });
    }
    return out;
  }

  function resendIce(peerId, e) {
    if (!e || !e.localIce) return;
    for (let i = 0; i < e.localIce.length; i++) signal(peerId, 'ice', e.localIce[i]);
  }

  function resendAnswer(peerId, e) {
    if (!e || !e.answerSdp) return;
    signal(peerId, 'answer', { sdp: e.answerSdp });
    resendIce(peerId, e);
  }

  function resendOffer(peerId, e) {
    if (!e || !e.offerSdp) return;
    if (e.dcRel && e.dcRel.readyState === 'open') return;
    signal(peerId, 'offer', { sdp: e.offerSdp });
    resendIce(peerId, e);
  }

  function armOfferRetry(peerId, e) {
    if (e._sigT) clearTimeout(e._sigT);
    e._sigT = setTimeout(function () {
      e._sigT = null;
      if (!enabled || peers.get(peerId) !== e) return;
      if (e.dcRel && e.dcRel.readyState === 'open') return;
      resendOffer(peerId, e);
      armOfferRetry(peerId, e);
    }, SIG_RETRY_MS);
  }

  function connectTo(peerId) {
    if (!enabled || !supported()) return;
    if (peers.has(peerId)) return;
    const me = myId();
    if (!me) return;
    const initiator = String(me) < String(peerId);
    const e = createPeer(peerId, initiator);
    const pc = e.pc;
    if (initiator) {
      pc.createOffer()
        .then(function (o) { return pc.setLocalDescription(o); })
        .then(function () {
          if (peers.get(peerId) !== e || !pc.localDescription) return;
          e.offerSdp = pc.localDescription.sdp;
          signal(peerId, 'offer', { sdp: e.offerSdp });
          armOfferRetry(peerId, e);
        })
        .catch(function () {
          if (peers.get(peerId) !== e) return;
          closePeer(peerId);
          scheduleRetry();
        });
    }
  }

  // включить/выключить микрофон на уже открытых соединениях:
  // replaceTrack не требует нового согласования, бой не прерывается
  function refresh() {
    const track = (window.Voice && Voice.stream) ? (Voice.stream.getAudioTracks()[0] || null) : null;
    peers.forEach(function (e) {
      try { if (e.audioTx) e.audioTx.sender.replaceTrack(track); } catch (x) { }
    });
  }

  function flushIce(e) {
    if (!e || !e.pc || !e.pc.remoteDescription) return;
    const list = e.ice;
    e.ice = [];
    list.forEach(function (c) {
      try { e.pc.addIceCandidate(new RTCIceCandidate(c)); } catch (x) { }
    });
  }

  function onOffer(msg) {
    if (FORCE_RELAY) return;
    const from = msg.f;
    if (!from || !msg.sdp) return;
    if (String(myId()) < String(from)) return;
    let e = peers.get(from);
    if (e && e.dcRel && e.dcRel.readyState === 'open') return;
    // повтор того же оффера: возвращаем сохранённый ответ и свои кандидаты
    if (e && e.lastRemoteSdp === msg.sdp && e.answerSdp) {
      resendAnswer(from, e);
      return;
    }
    // новый оффер после пересоздания соединения у инициатора — начинаем с чистого листа
    if (e && e.lastRemoteSdp && e.lastRemoteSdp !== msg.sdp) {
      closePeer(from);
      e = null;
    }
    if (!e) e = createPeer(from, false);
    e.lastRemoteSdp = msg.sdp;
    e.answerSdp = null;
    const pc = e.pc;
    pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp })
      .then(function () {
        const early = earlyIceFor(from);
        if (early.length) e.ice = early.concat(e.ice);
        flushIce(e);
        return pc.createAnswer();
      })
      .then(function (a) { return pc.setLocalDescription(a); })
      .then(function () {
        if (peers.get(from) !== e || !pc.localDescription) return;
        e.answerSdp = pc.localDescription.sdp;
        signal(from, 'answer', { sdp: e.answerSdp });
      })
      .catch(function () {
        if (peers.get(from) !== e) return;
        if (e.dcRel && e.dcRel.readyState === 'open') return;
        closePeer(from);
        scheduleRetry();
      });
  }

  function onAnswer(msg) {
    if (FORCE_RELAY) return;
    const from = msg.f;
    const e = peers.get(from);
    if (!from || !e || !e.pc || !msg.sdp) return;
    if (e.dcRel && e.dcRel.readyState === 'open') return;
    if (e.pc.remoteDescription) { flushIce(e); return; }
    if (e._answerPending) return;
    e._answerPending = true;
    e.pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp })
      .then(function () {
        e._answerPending = false;
        if (peers.get(from) !== e) return;
        flushIce(e);
      })
      .catch(function () {
        e._answerPending = false;
        if (peers.get(from) !== e) return;
        if (e.dcRel && e.dcRel.readyState === 'open') return;
        closePeer(from);
        scheduleRetry();
      });
  }

  function onIceMsg(msg) {
    if (FORCE_RELAY) return;
    const from = msg.f;
    if (!from || !msg.cand) return;
    const e = peers.get(from);
    if (!e || !e.pc) {
      // кандидат мог прийти раньше оффера/создания пира — придержим до соединения
      let q = earlyIce.get(from);
      if (!q) { q = []; earlyIce.set(from, q); }
      const now = Date.now();
      while (q.length && now - q[0].ts > EARLY_ICE_TTL) q.shift();
      q.push({ cand: msg.cand, mid: msg.mid || null, idx: msg.idx || 0, ts: now });
      while (q.length > EARLY_ICE_MAX) q.shift();
      return;
    }
    const cand = { candidate: msg.cand, sdpMid: msg.mid || null, sdpMLineIndex: msg.idx || 0 };
    if (e.pc.remoteDescription) {
      try { e.pc.addIceCandidate(new RTCIceCandidate(cand)); } catch (x) { }
    } else {
      e.ice.push(cand);
    }
  }

  // ---------- приём ----------
  function pushRtt(ms) {
    if (!isFinite(ms) || ms < 0) return;
    rttList.push(ms);
    if (rttList.length > 7) rttList.shift();
    const sorted = rttList.slice().sort(function (a, b) { return a - b; });
    stats.raw = Math.round(ms);
    stats.rtt = Math.round(sorted[Math.floor(sorted.length / 2)]);
    stats.jitter = Math.round(sorted[sorted.length - 1] - sorted[0]);
  }

  function onChannel(peerId, dc, ev) {
    let msg = null;
    try { msg = JSON.parse(ev.data); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;

    if (msg.t === 'rtc-ping') {
      try {
        if (dc.readyState === 'open') dc.send(JSON.stringify({ t: 'rtc-pong', ts: msg.ts }));
      } catch (x) { }
      return;
    }
    if (msg.t === 'rtc-pong') {
      pushRtt(Date.now() - (msg.ts || 0));
      return;
    }
    if (isDup(peerId, msg._m)) return;
    msg.f = peerId;
    if (!msg.ts) msg.ts = Date.now();
    stats.recv++;
    if (gameOnMessage) gameOnMessage(msg);
  }

  function onNetMessage(msg) {
    if (!msg || typeof msg.t !== 'string') return;
    if (msg.t === 'rtc') {
      if (msg.to && msg.to !== myId()) return;
      if (msg.k === 'offer') onOffer(msg);
      else if (msg.k === 'answer') onAnswer(msg);
      else if (msg.k === 'ice') onIceMsg(msg);
      return;
    }
    // Резервный релей: игровые сообщения, опубликованные в комнату Firebase.
    // Дедупликация по _m общая с P2P, поэтому дубли при параллельной работе не страшны.
    if (!enabled || msg.f === myId()) return;
    if (isDup(msg.f, msg._m)) return;
    if (!msg.ts) msg.ts = Date.now();
    stats.recv++;
    if (gameOnMessage) gameOnMessage(msg);
  }

  function syncAll() {
    if (!enabled) return;
    const ids = others();
    const now = Date.now();
    ids.forEach(function (id) {
      const e = peers.get(id);
      if (!e) {
        if (!supported() || FORCE_RELAY) { markRelay(id); return; }
        connectTo(id);
        if (!peers.has(id)) markRelay(id);
        return;
      }
      const relOpen = e.dcRel && e.dcRel.readyState === 'open';
      if (relOpen) return;
      if (FORCE_RELAY) { markRelay(id); return; }
      if (now - e.createdAt >= FALLBACK_MS) markRelay(id);
      if (now - e.createdAt > STUCK_MS) {
        closePeer(id);
        if (!FORCE_RELAY) connectTo(id);
      }
    });
    relayFallback.forEach(function (ts, id) {
      if (ids.indexOf(id) < 0) relayFallback.delete(id);
    });
    Array.from(peers.keys()).forEach(function (id) {
      if (ids.indexOf(id) < 0) { pending.delete(id); earlyIce.delete(id); closePeer(id); }
    });
  }

  function onNetPeers(list) {
    syncAll();
    if (gameOnPeers) gameOnPeers(list);
  }

  function scheduleRetry() {
    if (retryT) return;
    retryT = setTimeout(function () {
      retryT = null;
      if (enabled) syncAll();
    }, 2000);
  }

  // пинг раз в секунду по быстрому каналу; на приёме копится медиана
  function tick() {
    if (!enabled) return;
    dropStalePending();
    const now = Date.now();
    // выбор резервного релея по RTT (с гистерезисом)
    const chosen = pickRelay();
    if (chosen) relayBest = chosen;
    // включаем бесплатный релей, если прямой канал так и не открылся
    if (relayAvailable()) {
      const ids = others();
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i];
        if (directOpen(id) || relayFallback.has(id)) continue;
        const e = peers.get(id);
        if (!e) {
          if (!supported() || FORCE_RELAY) markRelay(id);
        } else if (FORCE_RELAY || now - e.createdAt >= FALLBACK_MS) {
          markRelay(id);
        }
      }
    }
    if (relayNeeded()) {
      ensureRelayWs();
      if (relayWsConnected() && now - relayPingAt > 2000) {
        relayPingAt = now;
        try { relayWs.send(JSON.stringify({ t: '__ping', ts: now })); } catch (x) { }
      }
    } else if (relayWs) {
      // P2P восстановился или игрок остался один — сервер больше не нужен
      const idsNow = others();
      let allDirect = true;
      for (let j = 0; j < idsNow.length; j++) {
        if (!directOpen(idsNow[j])) { allDirect = false; break; }
      }
      if (allDirect) closeRelayWs();
    }
    if (now - pingT < 1000) return;
    pingT = now;
    const text = JSON.stringify({ t: 'rtc-ping', ts: now });
    peers.forEach(function (e) {
      const dc = e.dcFast || e.dcRel;
      if (dc && dc.readyState === 'open') {
        try { dc.send(text); } catch (x) { }
      }
    });
  }

  // Отправка игрового сообщения через резервный релей, выбранный по RTT.
  // Если выбранный транспорт недоступен или дал сбой — сразу пробуем второй.
  function sendViaRelay(obj) {
    const pick = pickRelay();
    if (!pick) return false;
    const text = JSON.stringify(obj);
    if (pick === 'ws') {
      if (relayWsConnected()) {
        try { relayWs.send(text); stats.relayed++; return true; }
        catch (e) { failoverRelay(relayWs, 400); }
      }
      if (fbRelayAvailable()) {
        try { if (origSend(obj)) { stats.relayed++; return true; } } catch (e) { }
      }
      return false;
    }
    if (fbRelayAvailable()) {
      try { if (origSend(obj)) { stats.relayed++; return true; } } catch (e) { }
    }
    if (relayWsConnected()) {
      try { relayWs.send(text); stats.relayed++; return true; }
      catch (e) { failoverRelay(relayWs, 400); }
    }
    return false;
  }

  // ---------- патч Net ----------
  // транспорт выбирается позже, в boot(), поэтому патчим тот объект,
  // который сейчас лежит в window.Net, и следим за подменой
  function patch(target) {
    const N = target || window.Net;
    if (!N || N.__rtcPatched) return;
    N.__rtcPatched = true;
    closeAll();
    const origSetHandlers = N.setHandlers;
    origSend = N.send;
    origStop = N.stop;

    N.setHandlers = function (h) {
      gameOnMessage = (h && h.onMessage) || null;
      gameOnPeers = (h && h.onPeers) || null;
      return origSetHandlers.call(N, {
        onMessage: onNetMessage,
        onPeers: onNetPeers,
        onStatus: (h && h.onStatus) || null
      });
    };

    N.send = function (obj) {
      obj.f = N.id;
      obj.n = N.name;
      obj.ts = Date.now();
      obj._m = ++seq;
      // Сначала пробуем прямой P2P-канал. Если хотя бы с одним игроком
      // P2P не поднялся, отправляем через резервный релей, который сейчас быстрее по RTT.
      const r = channelSend(obj);
      let relayed = false;
      if (relayNeeded()) relayed = sendViaRelay(obj);
      return r.sent > 0 || r.queued > 0 || relayed;
    };

    N.stop = function () {
      closeAll();
      if (window.Voice) Voice.stopAll();
      if (retryT) { clearTimeout(retryT); retryT = null; }
      return origStop.call(N);
    };

    setInterval(tick, 500);
  }

  // транспорт выбирается в boot(): ловим подмену window.Net
  setInterval(function () { if (window.Net && !window.Net.__rtcPatched) patch(window.Net); }, 400);

  return {
    patch: patch,
    refresh: refresh,
    get enabled() { return enabled; },
    get active() { return active(); },
    get ready() { return ready(); },
    get relay() { return relayNeeded(); },
    get relayRtt() {
      if (!relayNeeded()) return 0;
      if (pickRelay() === 'fb') return Math.round(fbRelayRtt());
      return relayWsConnected() ? Math.round(relayRtt) : 0;
    },
    get relayKind() {
      if (!relayNeeded()) return '';
      return pickRelay() === 'fb' ? 'firebase' : 'ws';
    },
    get relayUrl() { return relayWsConnected() ? relayUrlNow() : ''; },
    get relayName() {
      if (relayNeeded() && pickRelay() === 'fb') return 'firebase';
      if (!relayWsConnected()) return '';
      const u = relayUrlNow();
      if (u.indexOf('serv00') >= 0) return 'serv00';
      if (u.indexOf('layero') >= 0) return 'layero';
      return 'ws';
    },
    get rtt() { return stats.rtt; },
    get jitter() { return stats.jitter; },
    get stats() { return stats; },
    peers: function () { return Array.from(peers.keys()); },
    info: function () {
      const out = [];
      peers.forEach(function (e, id) {
        out.push({
          id: id,
          rel: e.dcRel ? e.dcRel.readyState : 'none',
          fast: e.dcFast ? e.dcFast.readyState : 'none',
          pc: e.pc ? e.pc.connectionState : 'none',
          relay: relayFallback.has(id),
          relayKind: relayFallback.has(id) ? (pickRelay() === 'fb' ? 'firebase' : 'ws') : ''
        });
      });
      return out;
    },
    supported: supported
  };
})();
