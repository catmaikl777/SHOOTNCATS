// ============================================================
//  ПРЯМОЙ КАНАЛ МЕЖДУ ИГРОКАМИ (WebRTC)
//  Firebase остаётся для лобби и рукопожатия, игровой трафик
//  идёт напрямую между компьютерами: без сервера в Европе.
//  Если канал не поднялся — сообщения молча уходят через Firebase.
// ============================================================
window.RTC = (function () {
  const STORE_KEY = 'dustyard.net.v1';

  const ICE = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ]
  };

  let enabled = true;
  let patched = false;
  let gameOnMessage = null;
  let gameOnPeers = null;
  let peers = new Map();
  let origSend = null;
  let origStop = null;
  let pingT = 0;
  let retryT = null;

  const stats = { sent: 0, recv: 0, fallback: 0, rtt: 0, ok: false };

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

  function hasOpenChannel() {
    let n = 0, open = 0;
    peers.forEach(function (e) {
      n++;
      if (e.dc && e.dc.readyState === 'open') open++;
    });
    return n > 0 && open === n;
  }

  function active() {
    return !!(enabled && hasOpenChannel());
  }

  // ---------- отправка ----------
  function channelSend(obj) {
    if (!active()) return false;
    const text = JSON.stringify(obj);
    let ok = true;
    peers.forEach(function (e) {
      const dc = e.dc;
      if (!dc || dc.readyState !== 'open') { ok = false; return; }
      try { dc.send(text); } catch (err) { ok = false; }
    });
    if (ok) stats.sent++;
    return ok;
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
  function bindChannel(peerId, dc) {
    const e = peers.get(peerId);
    if (!e) return;
    e.dc = dc;
    dc.onopen = function () {
      e.state = 'open';
      stats.ok = true;
    };
    dc.onclose = function () {
      if (e.dc === dc) e.dc = null;
      stats.ok = false;
    };
    dc.onmessage = function (ev) { onChannel(peerId, ev); };
  }

  function closePeer(id) {
    const e = peers.get(id);
    if (!e) return;
    try { if (e.dc) e.dc.close(); } catch (x) { }
    try { if (e.pc) e.pc.close(); } catch (x) { }
    peers.delete(id);
  }

  function closeAll() {
    Array.from(peers.keys()).forEach(closePeer);
    stats.ok = false;
  }

  function connectTo(peerId) {
    if (!enabled || !supported()) return;
    if (peers.has(peerId)) return;
    const me = myId();
    if (!me) return;
    const initiator = String(me) < String(peerId);
    const e = { pc: null, dc: null, state: 'new', ice: [] };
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
        const wasOpen = !!(e.dc && e.dc.readyState === 'open');
        closePeer(peerId);
        if (!wasOpen) scheduleRetry();
      }
    };

    if (initiator) {
      const dc = pc.createDataChannel('game', { ordered: true });
      bindChannel(peerId, dc);
      pc.createOffer()
        .then(function (o) { return pc.setLocalDescription(o); })
        .then(function () { if (pc.localDescription) signal(peerId, 'offer', { sdp: pc.localDescription.sdp }); })
        .catch(function () { });
    } else {
      pc.ondatachannel = function (ev) { bindChannel(peerId, ev.channel); };
    }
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
    if (String(myId()) < String(from)) return; // оффер даёт только меньший id
    let e = peers.get(from);
    if (!e) {
      e = { pc: null, dc: null, state: 'new', ice: [] };
      e.pc = new RTCPeerConnection(ICE);
      peers.set(from, e);
      const pc = e.pc;
      pc.onicecandidate = function (ev) {
        if (!ev.candidate) return;
        signal(from, 'ice', {
          cand: ev.candidate.candidate,
          mid: ev.candidate.sdpMid,
          idx: ev.candidate.sdpMLineIndex
        });
      };
      pc.ondatachannel = function (ev) { bindChannel(from, ev.channel); };
      pc.onconnectionstatechange = function () {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') closePeer(from);
      };
    }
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
  function onChannel(peerId, ev) {
    let msg = null;
    try { msg = JSON.parse(ev.data); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    if (msg.t === 'rtc-ping') {
      const e = peers.get(peerId);
      if (e && e.dc && e.dc.readyState === 'open') {
        try { e.dc.send(JSON.stringify({ t: 'rtc-pong', ts: msg.ts })); } catch (x) { }
      }
      return;
    }
    if (msg.t === 'rtc-pong') {
      stats.rtt = Math.max(0, Date.now() - (msg.ts || 0));
      return;
    }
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
    }, 6000);
  }

  function tick() {
    if (!enabled || !active()) return;
    const now = Date.now();
    if (now - pingT < 2000) return;
    pingT = now;
    const text = JSON.stringify({ t: 'rtc-ping', ts: now });
    peers.forEach(function (e) {
      if (e.dc && e.dc.readyState === 'open') {
        try { e.dc.send(text); } catch (x) { }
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
    patched = true;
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
      if (enabled && channelSend(obj)) return true;
      if (enabled && others().length) stats.fallback++;
      return origSend(obj);
    };

    N.stop = function () {
      closeAll();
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
    get enabled() { return enabled; },
    get active() { return active(); },
    get rtt() { return stats.rtt; },
    get stats() { return stats; },
    peers: function () { return Array.from(peers.keys()); },
    supported: supported
  };
})();
