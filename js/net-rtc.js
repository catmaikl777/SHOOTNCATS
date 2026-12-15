// ============================================================
//  ПРЯМОЙ КАНАЛ МЕЖДУ ИГРОКАМИ (WebRTC)
//  Firebase остаётся для лобби и рукопожатия, игровой трафик
//  идёт напрямую между компьютерами.
//
//  Два канала на каждого игрока:
//   - rel  : надёжный упорядоченный — события (hit, died, round, sync...)
//   - fast : ненадёжный неупорядоченный — частые state/shot и пинг,
//            чтобы потеря пакета не стопорила очередь.
//  Отправка по-пирово: у кого канал открыт — P2P, кому нет — через Firebase
//  с тем же id сообщения (_m), на приёме дубли отбрасываются.
// ============================================================
window.RTC = (function () {
  const STORE_KEY = 'dustyard.net.v1';
  const FAST_TYPES = { state: 1, shot: 1 };

  const ICE = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ]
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
  const rttList = [];
  const stats = { sent: 0, recv: 0, fallback: 0, rtt: 0, raw: 0, jitter: 0, ok: false };

  function loadPref() {
    try {
      const v = localStorage.getItem(STORE_KEY);
      if (v === 'fb') enabled = false;
      if (v === 'rtc') enabled = true;
    } catch (e) { }
  }

  function setEnabled(on) {
    enabled = !!on;
    try { localStorage.setItem(STORE_KEY, enabled ? 'rtc' : 'fb'); } catch (e) { }
    if (!enabled) closeAll();
    else syncAll();
  }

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
  // возвращает { sent, failed }: сколько пиров получили по каналу и сколько нет
  function channelSend(obj) {
    const kind = FAST_TYPES[obj.t] ? 'fast' : 'rel';
    const text = JSON.stringify(obj);
    let sent = 0, failed = 0;
    peers.forEach(function (e) {
      const dc = kind === 'fast' ? e.dcFast : e.dcRel;
      if (dc && dc.readyState === 'open') {
        try { dc.send(text); sent++; }
        catch (err) { failed++; }
      } else {
        failed++;
      }
    });
    if (sent) stats.sent++;
    return { sent: sent, failed: failed };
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
    dc.onopen = function () { stats.ok = true; };
    dc.onclose = function () {
      if (kind === 'fast' && e.dcFast === dc) e.dcFast = null;
      if (kind === 'rel' && e.dcRel === dc) e.dcRel = null;
      stats.ok = !!(e.dcRel && e.dcRel.readyState === 'open');
      if (enabled && !e.dcRel && !e.dcFast) scheduleRetry();
    };
    dc.onmessage = function (ev) { onChannel(peerId, dc, ev); };
  }

  function closePeer(id) {
    const e = peers.get(id);
    if (!e) return;
    try { if (e.dcRel) e.dcRel.close(); } catch (x) { }
    try { if (e.dcFast) e.dcFast.close(); } catch (x) { }
    try { if (e.pc) e.pc.close(); } catch (x) { }
    peers.delete(id);
    if (window.Voice) Voice.onPeerGone(id);
    stats.ok = anyOpen();
  }

  function closeAll() {
    Array.from(peers.keys()).forEach(closePeer);
    stats.ok = false;
  }

  function createPeer(peerId, initiator) {
    const e = { pc: null, dcRel: null, dcFast: null, state: 'new', ice: [] };
    const pc = new RTCPeerConnection(ICE);
    e.pc = pc;
    peers.set(peerId, e);

    pc.onicecandidate = function (ev) {
      if (!ev.candidate) return;
      signal(peerId, 'ice', {
        cand: ev.candidate.candidate,
        mid: ev.candidate.sdpMid,
        idx: ev.candidate.sdpMLineIndex
      });
    };

    pc.onconnectionstatechange = function () {
      const s = pc.connectionState;
      if (s === 'failed' || s === 'closed') {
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
        .then(function () { if (pc.localDescription) signal(peerId, 'offer', { sdp: pc.localDescription.sdp }); })
        .catch(function () { });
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
    const from = msg.f;
    if (!from) return;
    if (String(myId()) < String(from)) return;
    let e = peers.get(from);
    if (!e) e = createPeer(from, false);
    const pc = e.pc;
    pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp })
      .then(function () { flushIce(e); return pc.createAnswer(); })
      .then(function (a) { return pc.setLocalDescription(a); })
      .then(function () { if (pc.localDescription) signal(from, 'answer', { sdp: pc.localDescription.sdp }); })
      .catch(function () { });
  }

  function onAnswer(msg) {
    const e = peers.get(msg.f);
    if (!e || !e.pc) return;
    e.pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp })
      .then(function () { flushIce(e); })
      .catch(function () { });
  }

  function onIceMsg(msg) {
    const e = peers.get(msg.f);
    if (!e || !e.pc || !msg.cand) return;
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
    if (msg && msg.t === 'rtc') {
      if (msg.to && msg.to !== myId()) return;
      if (msg.k === 'offer') onOffer(msg);
      else if (msg.k === 'answer') onAnswer(msg);
      else if (msg.k === 'ice') onIceMsg(msg);
      return;
    }
    if (msg && isDup(msg.f, msg._m)) return;
    if (gameOnMessage) gameOnMessage(msg);
  }

  function syncAll() {
    if (!enabled) return;
    const ids = others();
    ids.forEach(function (id) { if (!peers.has(id)) connectTo(id); });
    Array.from(peers.keys()).forEach(function (id) {
      if (ids.indexOf(id) < 0) closePeer(id);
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
    const now = Date.now();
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
      if (!enabled) return origSend(obj);
      const list = others();
      if (!list.length) return origSend(obj);
      obj._m = ++seq;
      const r = channelSend(obj);
      if (r.sent > 0 && r.failed === 0) return true;
      stats.fallback++;
      return origSend(obj);
    };

    N.stop = function () {
      closeAll();
      if (window.Voice) Voice.stopAll();
      if (retryT) { clearTimeout(retryT); retryT = null; }
      return origStop.call(N);
    };

    setInterval(tick, 500);
  }

  loadPref();
  // транспорт выбирается в boot(): ловим подмену window.Net
  setInterval(function () { if (window.Net && !window.Net.__rtcPatched) patch(window.Net); }, 400);

  return {
    patch: patch,
    setEnabled: setEnabled,
    refresh: refresh,
    get enabled() { return enabled; },
    get active() { return active(); },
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
          pc: e.pc ? e.pc.connectionState : 'none'
        });
      });
      return out;
    },
    supported: supported
  };
})();
