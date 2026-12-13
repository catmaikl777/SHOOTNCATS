/* ============================================================
   SHOOT'N'CATS — процедурный звук (Web Audio API)
   Ни одного .wav: выстрелы, шаги, попадания, перезарядка и ветер
   синтезируются из шума и осцилляторов в момент воспроизведения.
   ============================================================ */
window.Snd = (function () {
  'use strict';

  const S = {
    ctx: null, master: null, comp: null, revIn: null, rev: null,
    noise: null, ambGain: null, ambOn: false,
    volume: 0.9, ready: false, voices: 0
  };

  const SPEED_OF_SOUND = 343;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ограничитель полифонии: на телефоне десятки одновременных голосов
  // (особенно реверберация) перегружают аудио-поток и звук начинает рваться
  function canPlay(limit) {
    if (S.voices >= (limit || 22)) return false;
    S.voices++;
    setTimeout(function () { S.voices = Math.max(0, S.voices - 1); }, 750);
    return true;
  }

  // ---------- инициализация ----------
  function init() {
    if (S.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    S.ctx = ctx;

    const master = ctx.createGain();
    master.gain.value = S.volume;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 22;
    comp.ratio.value = 3.6;
    comp.attack.value = 0.003;
    comp.release.value = 0.18;

    master.connect(comp);
    comp.connect(ctx.destination);

    // ---------- реверб: имитация открытого двора ----------
    const rev = ctx.createConvolver();
    rev.buffer = makeIR(ctx, 0.6, 2.6);
    const revIn = ctx.createGain();
    revIn.gain.value = 0.7;
    revIn.connect(rev);
    const revOut = ctx.createGain();
    revOut.gain.value = 0.2;
    rev.connect(revOut);
    revOut.connect(master);

    // ---------- шумовой буфер ----------
    const len = Math.floor(ctx.sampleRate * 2.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    S.noise = buf;

    S.master = master;
    S.comp = comp;
    S.revIn = revIn;
    S.rev = rev;
    S.ready = true;
    ctx.onstatechange = function () {
      if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    };
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) resume();
    });
  }
  if (typeof window !== 'undefined') {
    // любой тап по экрану чинит «заснувший» после звонка/сворачивания контекст
    window.addEventListener('pointerdown', function () { resume(); }, { passive: true });
  }

  function makeIR(ctx, seconds, decay) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    // моно: вдвое дешевле свёртка, для короткого «двора» этого хватает
    const buf = ctx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / len;
      // ранние отражения + затухающий шум
      let v = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      if (i < rate * 0.05) v *= 0.4;
      d[i] = v * 0.9;
    }
    return buf;
  }

  function resume() {
    init();
    if (S.ctx && S.ctx.state === 'suspended') S.ctx.resume();
  }

  function now() { return S.ctx ? S.ctx.currentTime : 0; }

  // ---------- утилиты ----------
  function panner(pan) {
    const ctx = S.ctx;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan || 0, -1, 1);
      return p;
    }
    const p = ctx.createPanner();
    p.panningModel = 'equalpower';
    p.setPosition(clamp(pan || 0, -1, 1), 0, 0);
    return p;
  }

  function noiseBurst(t0, dur, rate) {
    const src = S.ctx.createBufferSource();
    src.buffer = S.noise;
    src.playbackRate.value = rate || 1;
    src.loop = true;
    src.start(t0, Math.random() * 1.2);
    src.stop(t0 + dur + 0.02);
    return src;
  }

  function env(gainNode, t0, attack, decay, peak, curve) {
    const g = gainNode.gain;
    g.cancelScheduledValues(t0);
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + attack);
    g.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  // дистанционное затухание и «глухость»
  function distGain(dist) {
    return 1 / (1 + Math.pow(dist / 9, 1.35));
  }
  function distCutoff(dist) {
    return clamp(16000 / (1 + dist * 0.075), 700, 16000);
  }

  // ============================================================
  //  ВЫСТРЕЛ
  // ============================================================
  function shot(kind, dist, pan, isLocal) {
    if (!S.ready) return;
    if (!canPlay(18)) return;
    const ctx = S.ctx;
    dist = dist || 0;
    const delay = isLocal ? 0 : Math.min(dist / SPEED_OF_SOUND, 0.35);
    const t = now() + delay;
    const out = ctx.createGain();
    out.gain.value = distGain(dist) * (isLocal ? 1 : 0.95);
    const panNode = panner(pan);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = distCutoff(dist);
    out.connect(lp);
    lp.connect(panNode);
    panNode.connect(S.master);
    const revSend = ctx.createGain();
    revSend.gain.value = isLocal ? 0.22 : 0.45;
    lp.connect(revSend);
    revSend.connect(S.revIn);

    // параметры оружия
    let cfg = { crack: 2600, body: 900, boom: 92, punch: 1.0, len: 0.24 };
    if (kind === 'pistol') cfg = { crack: 3400, body: 1200, boom: 140, punch: 0.62, len: 0.17 };
    else if (kind === 'smg') cfg = { crack: 3000, body: 1050, boom: 120, punch: 0.7, len: 0.19 };
    else if (kind === 'shotgun') cfg = { crack: 1700, body: 470, boom: 58, punch: 1.75, len: 0.36 };
    else if (kind === 'sniper') cfg = { crack: 2200, body: 620, boom: 70, punch: 1.35, len: 0.42 };
    else if (kind === 'revolver') cfg = { crack: 2000, body: 640, boom: 78, punch: 1.85, len: 0.3 };
    else if (kind === 'lmg') cfg = { crack: 2300, body: 780, boom: 84, punch: 1.4, len: 0.3 };

    const v = 0.92 + Math.random() * 0.16;
    const rate = 0.92 + Math.random() * 0.16;

    // 1) щелчок-хлопок (высокие)
    {
      const n = noiseBurst(t, 0.055, rate * 1.1);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = cfg.crack;
      const g = ctx.createGain();
      env(g, t, 0.0015, 0.05, 0.85 * v);
      n.connect(hp); hp.connect(g); g.connect(out);
    }
    // 2) тело выстрела (свип вниз)
    {
      const n = noiseBurst(t, cfg.len + 0.05, rate);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.85;
      bp.frequency.setValueAtTime(cfg.crack * 1.05, t);
      bp.frequency.exponentialRampToValueAtTime(cfg.body, t + 0.11);
      bp.frequency.exponentialRampToValueAtTime(cfg.body * 0.55, t + cfg.len);
      const g = ctx.createGain();
      env(g, t, 0.002, cfg.len, 0.95 * v);
      n.connect(bp); bp.connect(g); g.connect(out);
    }
    // 3) низкая «пушка»
    {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(cfg.boom * 1.6, t);
      o.frequency.exponentialRampToValueAtTime(cfg.boom * 0.42, t + 0.16);
      const g = ctx.createGain();
      env(g, t, 0.002, 0.2, 0.55 * cfg.punch);
      const sat = ctx.createWaveShaper();
      sat.curve = softClip(2.2);
      o.connect(g); g.connect(sat); sat.connect(out);
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(cfg.boom * 0.75, t);
      sub.frequency.exponentialRampToValueAtTime(cfg.boom * 0.35, t + 0.3);
      const sg = ctx.createGain();
      env(sg, t, 0.004, 0.32, 0.4 * cfg.punch);
      sub.connect(sg); sg.connect(out);
      o.start(t); o.stop(t + 0.45);
      sub.start(t); sub.stop(t + 0.5);
    }
    // 4) «эхо двора» — короткий слэпбэк
    if (dist < 40) {
      const dly = ctx.createDelay(0.5);
      dly.delayTime.value = 0.085 + Math.random() * 0.03;
      const fb = ctx.createGain(); fb.gain.value = 0.16;
      const dg = ctx.createGain(); dg.gain.value = 0.22;
      const df = ctx.createBiquadFilter();
      df.type = 'lowpass'; df.frequency.value = 1800;
      out.connect(dly); dly.connect(df); df.connect(fb); fb.connect(dly);
      df.connect(dg); dg.connect(panNode);
    }

    // 5) гильза
    if (dist < 14) {
      const ct = t + 0.13 + Math.random() * 0.05;
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f = 2400 + Math.random() * 1400;
      o.frequency.setValueAtTime(f, ct);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, ct + 0.09);
      const g = ctx.createGain();
      env(g, ct, 0.001, 0.1, 0.055);
      o.connect(g); g.connect(panNode);
      o.start(ct); o.stop(ct + 0.14);
    }
  }

  function softClip(k) {
    const n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * k);
    }
    return curve;
  }

  // ============================================================
  //  ШАГИ
  // ============================================================
  function footstep(surface, dist, pan, isLocal) {
    if (!S.ready) return;
    if (!canPlay(14)) return;
    const ctx = S.ctx;
    dist = dist || 0;
    const t = now() + (isLocal ? 0 : Math.min(dist / SPEED_OF_SOUND, 0.2));
    const out = ctx.createGain();
    out.gain.value = distGain(dist) * (isLocal ? 0.34 : 0.5);
    const p = panner(pan);
    out.connect(p); p.connect(S.master);

    const cfg = surface === 'metal' ? { f: 1500, q: 2.2, len: 0.16 }
      : surface === 'wood' ? { f: 900, q: 1.4, len: 0.11 }
        : surface === 'concrete' ? { f: 1250, q: 1.1, len: 0.1 }
          : { f: 780, q: 0.9, len: 0.13 };

    const n = noiseBurst(t, cfg.len + 0.06, 0.85 + Math.random() * 0.35);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = cfg.f * (0.9 + Math.random() * 0.25); bp.Q.value = cfg.q;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 180;
    const g = ctx.createGain();
    env(g, t, 0.003, cfg.len, 0.8);
    n.connect(bp); bp.connect(hp); hp.connect(g); g.connect(out);

    // низкий удар подошвы
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.07);
    const og = ctx.createGain();
    env(og, t, 0.002, 0.09, 0.5);
    o.connect(og); og.connect(out);
    o.start(t); o.stop(t + 0.12);

    // скрип песка
    if (surface === 'sand' && Math.random() < 0.5) {
      const s2 = noiseBurst(t + 0.02, 0.09, 1.4);
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass'; f2.frequency.value = 3200; f2.Q.value = 0.8;
      const g2 = ctx.createGain();
      env(g2, t + 0.02, 0.004, 0.08, 0.22);
      s2.connect(f2); f2.connect(g2); g2.connect(out);
    }
  }

  // ============================================================
  //  ПЕРЕЗАРЯДКА (последовательность механических щелчков)
  // ============================================================
  function click(t, freq, peak, len, pan) {
    const ctx = S.ctx;
    const n = noiseBurst(t, len + 0.03, 1.2 + Math.random() * 0.5);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 6;
    const g = ctx.createGain();
    env(g, t, 0.001, len, peak);
    const p = panner(pan || 0.12);
    n.connect(bp); bp.connect(g); g.connect(p); p.connect(S.master);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq * 0.5;
    const og = ctx.createGain();
    env(og, t, 0.001, len * 0.7, peak * 0.16);
    o.connect(og); og.connect(p);
    o.start(t); o.stop(t + len + 0.05);
  }

  function reload(kind) {
    if (!S.ready) return;
    const t = now();
    if (kind === 'pistol') {
      click(t + 0.05, 2200, 0.35, 0.03);
      click(t + 0.32, 1400, 0.28, 0.05);
      click(t + 0.55, 2600, 0.4, 0.03);
    } else {
      click(t + 0.06, 2600, 0.32, 0.028);   // кнопка магазина
      click(t + 0.42, 1100, 0.34, 0.07);    // магазин вышел
      click(t + 0.90, 900, 0.30, 0.09);     // магазин вставлен
      click(t + 1.28, 3000, 0.42, 0.03);    // затвор
      click(t + 1.40, 1900, 0.30, 0.04);    // досылание
    }
  }

  function empty() {
    if (!S.ready) return;
    click(now(), 3200, 0.3, 0.02, 0.1);
  }

  // свист ножа: шумовой «фьюить» + тонкий металлический призвук
  function melee() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const n = noiseBurst(t, 0.16, 1.6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.8;
    bp.frequency.setValueAtTime(700, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 0.12);
    const ng = ctx.createGain();
    env(ng, t, 0.006, 0.13, 0.45);
    n.connect(bp); bp.connect(ng); ng.connect(S.master);
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1500, t);
    o.frequency.exponentialRampToValueAtTime(600, t + 0.14);
    env(og, t, 0.004, 0.12, 0.08);
    o.connect(og); og.connect(S.master);
    o.start(t); o.stop(t + 0.18);
  }

  // попадание ножом: глухой удар + короткий металлический звон
  function meleeHit() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.75;
    out.connect(S.master);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.12);
    const og = ctx.createGain();
    env(og, t, 0.002, 0.16, 0.7);
    o.connect(og); og.connect(out);
    o.start(t); o.stop(t + 0.2);
    const n = noiseBurst(t, 0.1, 1.1);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 1800;
    const ng = ctx.createGain();
    env(ng, t, 0.001, 0.09, 0.35);
    n.connect(hp); hp.connect(ng); ng.connect(out);
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(2400, t);
    ring.frequency.exponentialRampToValueAtTime(1500, t + 0.25);
    const rg = ctx.createGain();
    env(rg, t, 0.002, 0.28, 0.12);
    ring.connect(rg); rg.connect(out);
    ring.start(t); ring.stop(t + 0.32);
  }

  // достаём нож
  function knifeOut() {
    if (!S.ready) return;
    click(now(), 2400, 0.22, 0.03, 0.1);
    click(now() + 0.07, 900, 0.18, 0.05, 0.1);
  }
  function switchWeapon() {
    if (!S.ready) return;
    const t = now();
    click(t, 1800, 0.25, 0.04, 0.1);
    click(t + 0.18, 2600, 0.22, 0.03, 0.1);
  }

  // ============================================================
  //  ПОПАДАНИЯ / УРОН
  // ============================================================
  function hitmarker(head) {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = head ? 0.32 : 0.24;
    out.connect(S.master);
    const freqs = head ? [1750, 2600, 3900] : [1250, 1900];
    freqs.forEach(function (f, i) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + i * 0.012);
      const g = ctx.createGain();
      env(g, t + i * 0.012, 0.001, head ? 0.16 : 0.07, 0.55 / (i + 1));
      o.connect(g); g.connect(out);
      o.start(t + i * 0.012); o.stop(t + i * 0.012 + 0.22);
    });
  }

  function impact(dist, pan, metal) {
    if (!S.ready) return;
    if (!canPlay(16)) return;
    const ctx = S.ctx;
    dist = dist || 0;
    const t = now() + Math.min(dist / SPEED_OF_SOUND, 0.25);
    const out = ctx.createGain();
    out.gain.value = distGain(dist) * 0.7;
    const p = panner(pan);
    out.connect(p); p.connect(S.master);
    const n = noiseBurst(t, 0.09, 1.1 + Math.random() * 0.6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = metal ? 2800 + Math.random() * 1200 : 1500 + Math.random() * 900;
    bp.Q.value = metal ? 4.5 : 1.4;
    const g = ctx.createGain();
    env(g, t, 0.001, metal ? 0.12 : 0.06, 0.7);
    n.connect(bp); bp.connect(g); g.connect(out);
    if (metal) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(2100 + Math.random() * 900, t);
      const og = ctx.createGain();
      env(og, t, 0.001, 0.18, 0.12);
      o.connect(og); og.connect(out);
      o.start(t); o.stop(t + 0.25);
    }
  }

  function whizz(pan) {
    if (!S.ready) return;
    if (!canPlay(12)) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.5;
    const p = panner(pan);
    out.connect(p); p.connect(S.master);
    const n = noiseBurst(t, 0.22, 1);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(3600, t);
    bp.frequency.exponentialRampToValueAtTime(700, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    n.connect(bp); bp.connect(g); g.connect(out);
  }

  // сердцебиение при низком здоровье: два глухих удара
  function heartbeat(k) {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.28 + 0.22 * Math.max(0, Math.min(1, k || 0));
    out.connect(S.master);
    [0, 0.19].forEach(function (off, i) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(62, t + off);
      o.frequency.exponentialRampToValueAtTime(38, t + off + 0.13);
      const g = ctx.createGain();
      env(g, t + off, 0.006, 0.16, i ? 0.55 : 1);
      o.connect(g); g.connect(out);
      o.start(t + off); o.stop(t + off + 0.22);
    });
  }

  function hurt() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(S.master);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.18);
    const g = ctx.createGain();
    env(g, t, 0.002, 0.2, 1);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.24);
    const n = noiseBurst(t, 0.16, 0.7);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900;
    const ng = ctx.createGain();
    env(ng, t, 0.002, 0.14, 0.4);
    n.connect(lp); lp.connect(ng); ng.connect(out);
  }

  function death() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.6;
    out.connect(S.master);
    [220, 165, 110].forEach(function (f, i) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + i * 0.09);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + i * 0.09 + 0.5);
      const g = ctx.createGain();
      env(g, t + i * 0.09, 0.004, 0.6, 0.35);
      o.connect(g); g.connect(out);
      o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.7);
    });
  }

  function killConfirmed() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain(); out.gain.value = 0.3; out.connect(S.master);
    [880, 1320].forEach(function (f, i) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      env(g, t + i * 0.07, 0.004, 0.18, 0.6);
      o.connect(g); g.connect(out);
      o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.24);
    });
  }

  function spawn() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain(); out.gain.value = 0.22; out.connect(S.master);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(880, t + 0.2);
    const g = ctx.createGain();
    env(g, t, 0.01, 0.28, 0.6);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.34);
  }

  function ui() {
    if (!S.ready) return;
    click(now(), 1400, 0.12, 0.02, 0);
  }

  // тик удержания: закладка — глухой стук, разминирование — металлический щелчок
  function bombTick(kind, k) {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const p = Math.max(0, Math.min(1, k || 0));
    if (kind === 'defuse') {
      click(t, 1500 + p * 1100, 0.2, 0.022, 0.05);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(340 + p * 260, t);
      env(g, t, 0.002, 0.05, 0.05);
      o.connect(g); g.connect(S.master);
      o.start(t); o.stop(t + 0.06);
    } else {
      click(t, 760 + p * 620, 0.26, 0.03, 0.02);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(150 + p * 120, t);
      o.frequency.exponentialRampToValueAtTime(90, t + 0.06);
      env(g, t, 0.003, 0.07, 0.12);
      o.connect(g); g.connect(S.master);
      o.start(t); o.stop(t + 0.09);
    }
  }

  // писк рыбы-бомбы: чем ближе взрыв, тем чаще (частоту задаёт игра)
  function bombBeep(vol) {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const g = ctx.createGain();
    g.gain.value = Math.max(0.05, Math.min(0.5, vol === undefined ? 0.4 : vol));
    g.connect(S.master);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(1900, t);
    const og = ctx.createGain();
    env(og, t, 0.004, 0.07, 0.16);
    o.connect(og); og.connect(g);
    o.start(t); o.stop(t + 0.1);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(760, t);
    const og2 = ctx.createGain();
    env(og2, t, 0.003, 0.09, 0.12);
    o2.connect(og2); og2.connect(g);
    o2.start(t); o2.stop(t + 0.12);
  }

  // взрыв рыбы: низкий гул, шум и хвост
  function bombExplode() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 1.0;
    out.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.6; out.connect(rev); rev.connect(S.revIn);
    const n = noiseBurst(t, 0.9, 0.7);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + 0.8);
    const ng = ctx.createGain();
    env(ng, t, 0.004, 0.85, 0.9);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 1.1);
    const og = ctx.createGain();
    env(og, t, 0.006, 1.1, 0.8);
    o.connect(og); og.connect(out);
    o.start(t); o.stop(t + 1.2);
    const crack = ctx.createOscillator();
    crack.type = 'triangle';
    crack.frequency.setValueAtTime(420, t);
    crack.frequency.exponentialRampToValueAtTime(70, t + 0.3);
    const cg = ctx.createGain();
    env(cg, t, 0.002, 0.3, 0.5);
    crack.connect(cg); cg.connect(out);
    crack.start(t); crack.stop(t + 0.35);
  }

  // покупка в магазине: двойной «кассовый» щелчок
  function buy() {
    if (!S.ready) return;
    const t = now();
    click(t, 2400, 0.2, 0.03);
    click(t + 0.07, 1600, 0.18, 0.04);
    click(t + 0.16, 3200, 0.14, 0.02);
  }

  // наведение оптики: короткий щелчок и низкий гул
  function scopeIn() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    click(t, 2800, 0.16, 0.02);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    env(g, t, 0.004, 0.14, 0.05);
    o.connect(g); g.connect(S.master);
    o.start(t); o.stop(t + 0.18);
  }

  // ============================================================
  //  ЭМБИЕНТ (ветер)
  // ============================================================
  function ambient(on) {
    if (!S.ready) return;
    if (on && !S.ambOn) {
      const ctx = S.ctx;
      const src = ctx.createBufferSource();
      src.buffer = S.noise; src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.6;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 90;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      // медленное дыхание ветра
      const lfo = ctx.createOscillator();
      lfo.type = 'sine'; lfo.frequency.value = 0.06;
      const lg = ctx.createGain(); lg.gain.value = 0.032;
      lfo.connect(lg); lg.connect(g.gain);
      lfo.start();
      src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(S.master);
      src.start(0, Math.random());
      S.ambGain = g; S.ambOn = true;
    } else if (!on && S.ambOn && S.ambGain) {
      S.ambGain.gain.setTargetAtTime(0, now(), 0.4);
      S.ambOn = false;
    }
  }

  function setVolume(v) {
    S.volume = v;
    if (S.master) S.master.gain.setTargetAtTime(v, now(), 0.05);
  }

  return {
    init, resume, shot, footstep, reload, empty, switchWeapon, hitmarker,
    impact, whizz, hurt, heartbeat, death, killConfirmed, spawn, ui, buy, scopeIn, bombBeep, bombExplode, bombTick, ambient, setVolume, melee, meleeHit, knifeOut,
    get ctx() { return S.ctx; }
  };
})();
