/* ============================================================
   SHOOT'N'CATS — процедурный звук (Web Audio API)
   Ни одного .wav: выстрелы, шаги, попадания, перезарядка и ветер
   синтезируются из шума и осцилляторов в момент воспроизведения.
   Мастер-цепочка: громкость → эквалайзер → компрессор → лимитер.
   Реверб — стерео-свёртка под конкретную карту (двор / склад / доки).
   ============================================================ */
window.Snd = (function () {
  'use strict';

  const S = {
    ctx: null, master: null, pre: null, comp: null, lim: null,
    revIn: null, rev: null, revOut: null, echoIn: null,
    noise: null, ambBus: null, ambNodes: null,
    ambOn: false, space: 'yard', wet: 0.22,
    volume: 0.9, ready: false, voices: 0
  };

  // освобождение узлов: без этого отработавшие графы копятся и аудио-поток «захлёбывается»
  function release(nodes, after) {
    const ms = Math.max(80, (after || 1) * 1000);
    setTimeout(function () {
      for (let i = 0; i < nodes.length; i++) {
        try { nodes[i].disconnect(); } catch (e) { /* уже отключён */ }
      }
    }, ms);
  }

  const SPEED_OF_SOUND = 343;

  // акустика карт: длина хвоста, затухание, влажность (уровень реверба), срез ВЧ
  const SPACES = {
    yard: { sec: 0.75, decay: 2.6, wet: 0.22, lp: 5200, early: [[0.011, 0.5], [0.024, 0.32], [0.043, 0.2], [0.072, 0.12]] },
    warehouse: { sec: 1.75, decay: 3.1, wet: 0.36, lp: 3400, early: [[0.007, 0.55], [0.018, 0.42], [0.034, 0.3], [0.061, 0.2], [0.113, 0.12]] },
    docks: { sec: 1.25, decay: 2.8, wet: 0.29, lp: 4000, early: [[0.014, 0.48], [0.031, 0.3], [0.055, 0.2], [0.09, 0.12]] }
  };

  // параметры выстрелов по типу оружия
  const SHOT = {
    pistol: { crack: 3400, body: 1250, boom: 150, punch: 0.68, len: 0.16, mech: 1300, tail: 0.22, loud: 1.0 },
    revolver: { crack: 2400, body: 760, boom: 88, punch: 1.9, len: 0.32, mech: 900, tail: 0.42, loud: 1.15 },
    smg: { crack: 3100, body: 1100, boom: 128, punch: 0.72, len: 0.15, mech: 1450, tail: 0.2, loud: 0.95 },
    rifle: { crack: 2700, body: 900, boom: 98, punch: 1.08, len: 0.26, mech: 1100, tail: 0.34, loud: 1.05 },
    lmg: { crack: 2350, body: 800, boom: 86, punch: 1.42, len: 0.3, mech: 1000, tail: 0.4, loud: 1.1 },
    sniper: { crack: 2200, body: 610, boom: 68, punch: 1.5, len: 0.5, mech: 1250, tail: 0.7, loud: 1.3 },
    shotgun: { crack: 1800, body: 480, boom: 60, punch: 1.8, len: 0.42, mech: 950, tail: 0.55, loud: 1.2 },
    rocket: { crack: 1500, body: 420, boom: 46, punch: 2.2, len: 0.5, mech: 800, tail: 0.6, loud: 1.25 }
  };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ограничитель полифонии: на телефоне десятки одновременных голосов
  // (особенно реверберация) перегружают аудио-поток и звук начинает рваться
  function canPlay(limit) {
    if (S.voices >= (limit || 22)) return false;
    S.voices++;
    setTimeout(function () { S.voices = Math.max(0, S.voices - 1); }, 750);
    return true;
  }

  function makeNoise(seconds) {
    const ctx = S.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  // стерео-импульсная характеристика зала: ранние отражения + затухающий хвост
  function makeIR(spaceName) {
    const ctx = S.ctx;
    const sp = SPACES[spaceName] || SPACES.yard;
    const rate = ctx.sampleRate;
    const len = Math.max(1, Math.floor(rate * sp.sec));
    const buf = ctx.createBuffer(2, len, rate);
    const early = sp.early || [];
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      const jitter = ch ? 0.0011 : 0.0006;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, sp.decay);
      }
      // ранние отражения — короткие всплески с задержками
      for (let k = 0; k < early.length; k++) {
        const ms = early[k][0] + (ch ? jitter : 0) + (Math.random() - 0.5) * 0.0016;
        const idx = Math.floor(ms * rate);
        if (idx > 0 && idx < len) d[idx] += early[k][1] * (ch ? 0.85 : 1);
      }
      // однополюсный ФНЧ: хвост мягче, без «металлического» шипения
      const fc = clamp(sp.lp / (rate * 0.5), 0.02, 0.95);
      const a = 1 - Math.exp(-2 * Math.PI * fc);
      let y = 0;
      for (let i = 0; i < len; i++) {
        y += a * (d[i] - y);
        const fade = i < rate * 0.012 ? i / (rate * 0.012) : 1;
        d[i] = y * fade * 0.85;
      }
    }
    return buf;
  }

  // ---------- инициализация ----------
  function init() {
    if (S.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let ctx;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
    S.ctx = ctx;

    // мастер-цепочка: громкость → срез низа → эквалайзер → компрессор → лимитер
    const master = ctx.createGain();
    master.gain.value = S.volume;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 28; hp.Q.value = 0.5;

    const loi = ctx.createBiquadFilter();
    loi.type = 'lowshelf'; loi.frequency.value = 80; loi.gain.value = -1.5;

    const hiShelf = ctx.createBiquadFilter();
    hiShelf.type = 'highshelf'; hiShelf.frequency.value = 6500; hiShelf.gain.value = 2.0;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -13;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;

    // лимитер на выходе: не даёт одновременным выстрелам уйти в клиппинг
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2;
    lim.knee.value = 2;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.08;

    master.connect(hp);
    hp.connect(loi);
    loi.connect(hiShelf);
    hiShelf.connect(comp);
    comp.connect(lim);
    lim.connect(ctx.destination);

    // ---------- реверб ----------
    const rev = ctx.createConvolver();
    rev.buffer = makeIR(S.space);
    const revIn = ctx.createGain();
    revIn.gain.value = 0.65;
    revIn.connect(rev);
    const revOut = ctx.createGain();
    revOut.gain.value = SPACES[S.space].wet;
    rev.connect(revOut);
    revOut.connect(master);

    // ---------- постоянная линия эха для выстрелов ----------
    // раньше задержка с обратной связью создавалась на каждый выстрел и
    // никогда не отключалась — после сотен выстрелов аудио-поток начинал
    // трещать и «проглатывать» звуки. Теперь одна линия на всё.
    const echoIn = ctx.createGain();
    echoIn.gain.value = 1;
    const echoD = ctx.createDelay(0.5);
    echoD.delayTime.value = 0.095;
    const echoFb = ctx.createGain();
    echoFb.gain.value = 0.15;
    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass'; echoLp.frequency.value = 1700;
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.2;
    echoIn.connect(echoD); echoD.connect(echoLp); echoLp.connect(echoFb); echoFb.connect(echoD);
    echoLp.connect(echoOut); echoOut.connect(master);

    // ---------- шумовой буфер ----------
    S.noise = makeNoise(2.2);

    S.master = master;
    S.pre = hp;
    S.comp = comp;
    S.lim = lim;
    S.revIn = revIn;
    S.rev = rev;
    S.revOut = revOut;
    S.echoIn = echoIn;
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

  function noiseBurst(t0, dur, rate, buf) {
    const src = S.ctx.createBufferSource();
    src.buffer = buf || S.noise;
    src.playbackRate.value = rate || 1;
    src.loop = true;
    src.start(t0, Math.random() * 1.4);
    src.stop(t0 + dur + 0.02);
    return src;
  }

  function env(gainNode, t0, attack, decay, peak) {
    const g = gainNode.gain;
    g.cancelScheduledValues(t0);
    g.setValueAtTime(0.0001, t0);
    g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + attack);
    g.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  function softClip(k) {
    const n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * k);
    }
    return curve;
  }

  // дистанционное затухание и «глухость»
  function distGain(dist) {
    return 1 / (1 + Math.pow(dist / 10, 1.35));
  }
  function distCutoff(dist) {
    return clamp(15000 / (1 + dist * 0.11), 520, 15000);
  }

  // ============================================================
  //  ВЫСТРЕЛ
  // ============================================================
  function shot(kind, dist, pan, isLocal) {
    if (!S.ready) return;
    if (!canPlay(24)) return;
    const ctx = S.ctx;
    dist = dist || 0;
    const cfg = SHOT[kind] || SHOT.rifle;
    const delay = isLocal ? 0 : Math.min(dist / SPEED_OF_SOUND, 0.4);
    const t = now() + delay;
    const far = clamp((dist - 16) / 34, 0, 1);

    const out = ctx.createGain();
    out.gain.value = distGain(dist) * (isLocal ? 1 : 0.95) * (0.92 + Math.random() * 0.16);
    const panNode = panner(pan);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = distCutoff(dist);
    lp.Q.value = 0.6;
    out.connect(lp);
    lp.connect(panNode);
    panNode.connect(S.master);

    // реверб-посыл: у чужих и далёких выстрелов больше хвоста
    const revSend = ctx.createGain();
    revSend.gain.value = isLocal ? 0.18 + S.wet * 0.4 : 0.42 + S.wet * 0.55;
    lp.connect(revSend);
    revSend.connect(S.revIn);

    const v = 0.92 + Math.random() * 0.16;
    const rate = 0.92 + Math.random() * 0.16;
    const cleanup = [out, lp, panNode, revSend];
    if (!S.clipCurve) S.clipCurve = softClip(2.2);

    // 1) щелчок-хлопок (высокие): короткая атака + быстрый спад
    {
      const n = noiseBurst(t, 0.06, rate * 1.15);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = cfg.crack;
      const g = ctx.createGain();
      env(g, t, 0.001, 0.048, 0.95 * v);
      n.connect(hp); hp.connect(g); g.connect(out);
    }
    // 3) тело выстрела (свип вниз)
    {
      const n = noiseBurst(t, cfg.len + 0.06, rate);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(cfg.crack * 1.05, t);
      bp.frequency.exponentialRampToValueAtTime(cfg.body, t + 0.11);
      bp.frequency.exponentialRampToValueAtTime(cfg.body * 0.5, t + cfg.len);
      const g = ctx.createGain();
      env(g, t, 0.002, cfg.len, 0.95 * v);
      n.connect(bp); bp.connect(g); g.connect(out);
    }
    // 4) низкая «пушка»
    {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(cfg.boom * 1.6, t);
      o.frequency.exponentialRampToValueAtTime(cfg.boom * 0.42, t + 0.16);
      const g = ctx.createGain();
      env(g, t, 0.002, 0.2, 0.55 * cfg.punch);
      const sat = ctx.createWaveShaper();
      sat.curve = S.clipCurve;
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
    // 5) лязг затвора (у автоматов слышен отчётливее)
    if (kind !== 'pistol' && kind !== 'revolver') {
      const mt = t + 0.028 + Math.random() * 0.01;
      const n = noiseBurst(mt, 0.05, 1.1);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = cfg.mech * (0.9 + Math.random() * 0.25); bp.Q.value = 5;
      const g = ctx.createGain();
      env(g, mt, 0.0015, 0.045, 0.16);
      n.connect(bp); bp.connect(g); g.connect(out);
    }
    // 6) длинный хвост: у далёких выстрелов он почти равен телу
    {
      const tl = cfg.tail * (1 + far * 1.6);
      const n = noiseBurst(t + 0.01, tl + 0.12, 0.8 + Math.random() * 0.2);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(clamp(cfg.body * 1.7, 300, 4000), t);
      f.frequency.exponentialRampToValueAtTime(clamp(cfg.body * 0.4, 140, 1500), t + tl);
      const g = ctx.createGain();
      env(g, t + 0.01, 0.012, tl, (0.25 + 0.2 * far) * cfg.loud);
      n.connect(f); f.connect(g); g.connect(out);
    }
    // 7) «эхо двора» — посылка в постоянную линию задержки (в помещении тише,
    // там хвост даёт реверб); никаких новых петель обратной связи на каждый выстрел
    if (dist < 46 && S.space !== 'warehouse') {
      const es = ctx.createGain();
      es.gain.value = clamp(1 - dist / 46, 0, 1) * (isLocal ? 0.85 : 0.95);
      out.connect(es);
      es.connect(S.echoIn);
      cleanup.push(es);
    }
    // 8) гильза
    if (dist < 14) {
      const ct = t + 0.13 + Math.random() * 0.06;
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
    release(cleanup, delay + cfg.tail * 2.2 + 1.2);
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
    out.gain.value = distGain(dist) * (isLocal ? 0.34 : 0.5) * (0.9 + Math.random() * 0.2);
    const p = panner(pan);
    out.connect(p); p.connect(S.master);

    const rev = ctx.createGain();
    rev.gain.value = 0.06 + S.wet * 0.12;
    out.connect(rev); rev.connect(S.revIn);

    const cfg = surface === 'metal' ? { f: 1500, q: 2.4, len: 0.16 }
      : surface === 'wood' ? { f: 780, q: 1.3, len: 0.12 }
        : surface === 'concrete' ? { f: 1150, q: 1.2, len: 0.1 }
          : { f: 720, q: 0.85, len: 0.13 };

    // 1) шлепок подошвы
    const n = noiseBurst(t, cfg.len + 0.06, 0.85 + Math.random() * 0.35);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = cfg.f * (0.88 + Math.random() * 0.28); bp.Q.value = cfg.q;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 180;
    const g = ctx.createGain();
    env(g, t, 0.003, cfg.len, 0.8);
    n.connect(bp); bp.connect(hp); hp.connect(g); g.connect(out);

    // 2) низкий удар
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150 + Math.random() * 20, t);
    o.frequency.exponentialRampToValueAtTime(68, t + 0.07);
    const og = ctx.createGain();
    env(og, t, 0.002, 0.09, 0.5);
    o.connect(og); og.connect(out);
    o.start(t); o.stop(t + 0.12);

    // 3) характер поверхности
    if (surface === 'sand') {
      const s2 = noiseBurst(t + 0.018, 0.1, 1.35 + Math.random() * 0.3);
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass'; f2.frequency.value = 3000 + Math.random() * 700; f2.Q.value = 0.8;
      const g2 = ctx.createGain();
      env(g2, t + 0.018, 0.005, 0.09, 0.24);
      s2.connect(f2); f2.connect(g2); g2.connect(out);
    } else if (surface === 'concrete') {
      const s2 = noiseBurst(t, 0.03, 1.7);
      const f2 = ctx.createBiquadFilter();
      f2.type = 'highpass'; f2.frequency.value = 2600;
      const g2 = ctx.createGain();
      env(g2, t, 0.001, 0.025, 0.3);
      s2.connect(f2); f2.connect(g2); g2.connect(out);
    } else if (surface === 'wood') {
      // глухой стук доски
      const k = ctx.createOscillator();
      k.type = 'triangle';
      k.frequency.setValueAtTime(170 + Math.random() * 35, t);
      k.frequency.exponentialRampToValueAtTime(85, t + 0.09);
      const kg = ctx.createGain();
      env(kg, t, 0.002, 0.11, 0.34);
      k.connect(kg); kg.connect(out);
      k.start(t); k.stop(t + 0.16);
    } else if (surface === 'metal') {
      // звенящая секция
      const r = ctx.createOscillator();
      r.type = 'triangle';
      r.frequency.setValueAtTime(620 + Math.random() * 180, t);
      r.frequency.exponentialRampToValueAtTime(520, t + 0.16);
      const rg = ctx.createGain();
      env(rg, t, 0.002, 0.17, 0.2);
      r.connect(rg); rg.connect(out);
      r.start(t); r.stop(t + 0.24);
      const r2 = ctx.createOscillator();
      r2.type = 'sine';
      r2.frequency.setValueAtTime(1720 + Math.random() * 320, t);
      const rg2 = ctx.createGain();
      env(rg2, t, 0.001, 0.09, 0.08);
      r2.connect(rg2); rg2.connect(out);
      r2.start(t); r2.stop(t + 0.14);
    }
    release([out, p, rev], 0.9 + (isLocal ? 0 : Math.min(dist / SPEED_OF_SOUND, 0.2)));
  }

  // ============================================================
  //  ПЕРЕЗАРЯДКА (последовательность механических щелчков)
  // ============================================================
  function click(t, freq, peak, len, pan, ring) {
    const ctx = S.ctx;
    const n = noiseBurst(t, len + 0.035, 1.2 + Math.random() * 0.5);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 7;
    const g = ctx.createGain();
    env(g, t, 0.001, len, peak);
    const p = panner(pan || 0.12);
    n.connect(bp); bp.connect(g); g.connect(p); p.connect(S.master);
    // тональная составляющая — металлический оттенок
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = freq * 0.5;
    const og = ctx.createGain();
    env(og, t, 0.001, len * 0.7, peak * 0.16);
    o.connect(og); og.connect(p);
    o.start(t); o.stop(t + len + 0.05);
    // короткий резонанс (звон пружины/затвора)
    const r = ctx.createOscillator();
    r.type = 'triangle';
    r.frequency.setValueAtTime((freq || 1800) * (ring || 1.3), t);
    r.frequency.exponentialRampToValueAtTime((freq || 1800) * (ring || 1.3) * 0.82, t + 0.05);
    const rg = ctx.createGain();
    env(rg, t, 0.001, 0.055, peak * 0.12);
    r.connect(rg); rg.connect(p);
    r.start(t); r.stop(t + 0.09);
    release([p, g, bp], len + 0.5);
  }

  function reload(kind) {
    if (!S.ready) return;
    const t = now();
    if (kind === 'pistol') {
      click(t + 0.05, 2200, 0.35, 0.03);
      click(t + 0.30, 1300, 0.26, 0.05);
      click(t + 0.58, 1400, 0.3, 0.06);
      click(t + 0.86, 2700, 0.4, 0.03);
    } else if (kind === 'shotgun' || kind === 'sniper') {
      // «перезарядка» по одному патрону/затвором: несколько циклов
      const reps = kind === 'shotgun' ? 3 : 1;
      for (let i = 0; i < reps; i++) {
        const b = t + 0.1 + i * 0.72;
        click(b, 1800, 0.3, 0.035);
        click(b + 0.16, 900, 0.32, 0.08);
        click(b + 0.34, 1400, 0.26, 0.05);
      }
      if (kind === 'sniper') {
        click(t + 1.4, 2200, 0.36, 0.04);
        click(t + 1.62, 2900, 0.34, 0.03);
        click(t + 1.85, 1500, 0.28, 0.05);
      }
    } else if (kind === 'lmg') {
      click(t + 0.06, 2000, 0.3, 0.03);
      click(t + 0.5, 1000, 0.32, 0.08);
      click(t + 1.2, 900, 0.3, 0.09);
      click(t + 1.9, 2100, 0.34, 0.05);
      click(t + 2.35, 1300, 0.32, 0.06);
      click(t + 2.9, 2800, 0.4, 0.035);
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
    const t = now();
    click(t, 3200, 0.3, 0.02, 0.1);
    click(t + 0.03, 1300, 0.14, 0.035, 0.1);
  }

  // свист ножа: шумовой «фьюить» + тонкий металлический призвук
  function melee() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const n = noiseBurst(t, 0.16, 1.6);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.9;
    bp.frequency.setValueAtTime(650, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + 0.11);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.45, t + 0.03);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    n.connect(bp); bp.connect(ng); ng.connect(S.master);
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1700, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.14);
    env(og, t, 0.004, 0.12, 0.09);
    o.connect(og); og.connect(S.master);
    o.start(t); o.stop(t + 0.18);
    const rev = ctx.createGain(); rev.gain.value = 0.1;
    og.connect(rev); rev.connect(S.revIn);
    release([ng, og, rev], 1);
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
    release([out], 0.8);
  }

  // достаём нож
  function knifeOut() {
    if (!S.ready) return;
    const t = now();
    click(t, 2400, 0.22, 0.03, 0.1);
    click(t + 0.07, 900, 0.18, 0.05, 0.1);
    // шорох ткани
    const n = noiseBurst(t, 0.14, 0.9);
    const f = S.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.7;
    const g = S.ctx.createGain();
    env(g, t, 0.02, 0.13, 0.06);
    n.connect(f); f.connect(g); g.connect(S.master);
    release([g, f], 0.6);
  }
  function switchWeapon() {
    if (!S.ready) return;
    const t = now();
    click(t, 1800, 0.25, 0.04, 0.1);
    const n = noiseBurst(t + 0.02, 0.12, 0.85);
    const f = S.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 950; f.Q.value = 0.7;
    const g = S.ctx.createGain();
    env(g, t + 0.02, 0.02, 0.11, 0.07);
    n.connect(f); f.connect(g); g.connect(S.master);
    release([g, f], 0.6);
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
      o.frequency.exponentialRampToValueAtTime(f * 0.985, t + i * 0.012 + 0.05);
      const g = ctx.createGain();
      env(g, t + i * 0.012, 0.001, head ? 0.16 : 0.07, 0.55 / (i + 1));
      o.connect(g); g.connect(out);
      o.start(t + i * 0.012); o.stop(t + i * 0.012 + 0.22);
    });
    const n = noiseBurst(t, 0.02, 1.8);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 3600;
    const ng = ctx.createGain();
    env(ng, t, 0.0006, 0.014, 0.35);
    n.connect(hp); hp.connect(ng); ng.connect(out);
    release([out], 0.6);
  }

  // урон взглядом: дерево, бетон, мешковина, металл
  function impact(dist, pan, metal, mat) {
    if (!S.ready) return;
    if (!canPlay(16)) return;
    const ctx = S.ctx;
    dist = dist || 0;
    const t = now() + Math.min(dist / SPEED_OF_SOUND, 0.25);
    const out = ctx.createGain();
    out.gain.value = distGain(dist) * 0.72;
    const p = panner(pan);
    out.connect(p); p.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.1 + S.wet * 0.2;
    out.connect(rev); rev.connect(S.revIn);

    const m = mat || '';
    const kind = (m === 'wood') ? 'wood'
      : (m === 'burlap' || m === 'sand') ? 'soft'
        : (metal || m === 'steel' || m.indexOf('metal') === 0) ? 'metal'
          : 'concrete';

    if (kind === 'metal') {
      const n = noiseBurst(t, 0.1, 1.1 + Math.random() * 0.6);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2800 + Math.random() * 1400;
      bp.Q.value = 5;
      const g = ctx.createGain();
      env(g, t, 0.001, 0.11, 0.7);
      n.connect(bp); bp.connect(g); g.connect(out);
      // звон металла: пара частичных тонов
      const f1 = 1900 + Math.random() * 1100;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(f1 * 0.94, t + 0.2);
      const og = ctx.createGain();
      env(og, t, 0.001, 0.2, 0.14);
      o.connect(og); og.connect(out);
      o.start(t); o.stop(t + 0.26);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(f1 * 1.62, t);
      const og2 = ctx.createGain();
      env(og2, t, 0.001, 0.1, 0.07);
      o2.connect(og2); og2.connect(out);
      o2.start(t); o2.stop(t + 0.14);
      // рикошет
      if (Math.random() < 0.34) {
        const rt = t + 0.03 + Math.random() * 0.03;
        const r = ctx.createOscillator();
        r.type = 'sine';
        r.frequency.setValueAtTime(2900 + Math.random() * 900, rt);
        r.frequency.exponentialRampToValueAtTime(1000 + Math.random() * 400, rt + 0.26);
        const rg = ctx.createGain();
        env(rg, rt, 0.01, 0.26, 0.045);
        r.connect(rg); rg.connect(out);
        r.start(rt); r.stop(rt + 0.34);
      }
    } else if (kind === 'wood') {
      const n = noiseBurst(t, 0.08, 1.0 + Math.random() * 0.4);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 500; bp.Q.value = 1.6;
      const g = ctx.createGain();
      env(g, t, 0.001, 0.075, 0.75);
      n.connect(bp); bp.connect(g); g.connect(out);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(260 + Math.random() * 90, t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.07);
      const og = ctx.createGain();
      env(og, t, 0.001, 0.08, 0.4);
      o.connect(og); og.connect(out);
      o.start(t); o.stop(t + 0.12);
    } else if (kind === 'soft') {
      const n = noiseBurst(t, 0.1, 0.75);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 700 + Math.random() * 250;
      const g = ctx.createGain();
      env(g, t, 0.004, 0.1, 0.6);
      n.connect(lp); lp.connect(g); g.connect(out);
    } else {
      const n = noiseBurst(t, 0.09, 1.1 + Math.random() * 0.6);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 900; bp.Q.value = 1.4;
      const g = ctx.createGain();
      env(g, t, 0.001, 0.06, 0.7);
      n.connect(bp); bp.connect(g); g.connect(out);
      const grit = noiseBurst(t + 0.02, 0.12, 1.6);
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass'; hpf.frequency.value = 3600;
      const gg = ctx.createGain();
      env(gg, t + 0.02, 0.006, 0.11, 0.18);
      grit.connect(hpf); hpf.connect(gg); gg.connect(out);
    }
    release([out, p, rev], 1.2 + Math.min(dist / SPEED_OF_SOUND, 0.25));
  }

  function whizz(pan) {
    if (!S.ready) return;
    if (!canPlay(12)) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.55;
    const p = panner(pan);
    out.connect(p); p.connect(S.master);
    const n = noiseBurst(t, 0.24, 1);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 3.4;
    bp.frequency.setValueAtTime(4200, t);
    bp.frequency.exponentialRampToValueAtTime(640, t + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.045);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    n.connect(bp); bp.connect(g); g.connect(out);
    // короткий резкий щелчок пролетающей пули
    const c = noiseBurst(t, 0.012, 1.8);
    const chp = ctx.createBiquadFilter();
    chp.type = 'highpass'; chp.frequency.value = 3200;
    const cg = ctx.createGain();
    env(cg, t, 0.0006, 0.012, 0.3);
    c.connect(chp); chp.connect(cg); cg.connect(out);
    release([out, p], 0.8);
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
    release([out], 0.8);
  }

  function hurt() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.12; out.connect(rev); rev.connect(S.revIn);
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
    release([out, rev], 1);
  }

  function death() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.6;
    out.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.3; out.connect(rev); rev.connect(S.revIn);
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
    const n = noiseBurst(t, 0.5, 0.6);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 500;
    const ng = ctx.createGain();
    env(ng, t, 0.02, 0.5, 0.22);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    release([out, rev], 1.6);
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
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * 2;
      const g2 = ctx.createGain();
      env(g2, t + i * 0.07, 0.003, 0.1, 0.18);
      o2.connect(g2); g2.connect(out);
      o2.start(t + i * 0.07); o2.stop(t + i * 0.07 + 0.14);
    });
    release([out], 0.9);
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
    const n = noiseBurst(t, 0.3, 0.8);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1600; bp.Q.value = 1.2;
    const ng = ctx.createGain();
    env(ng, t, 0.03, 0.26, 0.1);
    n.connect(bp); bp.connect(ng); ng.connect(out);
    release([out], 0.9);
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
      release([g], 0.3);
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
      release([g], 0.3);
    }
  }

  // писк рыбы-бомбы: чем ближе взрыв, тем чаще (частоту задаёт игра)
  function bombBeep(vol) {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const g = ctx.createGain();
    g.gain.value = Math.max(0.05, Math.min(0.5, vol === undefined ? 0.4 : vol));
    g.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.15; g.connect(rev); rev.connect(S.revIn);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(1900, t);
    o.frequency.setValueAtTime(1900, t + 0.05);
    o.frequency.exponentialRampToValueAtTime(1760, t + 0.09);
    const og = ctx.createGain();
    env(og, t, 0.004, 0.08, 0.16);
    o.connect(og); og.connect(g);
    o.start(t); o.stop(t + 0.11);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(760, t);
    o2.frequency.exponentialRampToValueAtTime(640, t + 0.1);
    const og2 = ctx.createGain();
    env(og2, t, 0.003, 0.1, 0.12);
    o2.connect(og2); og2.connect(g);
    o2.start(t); o2.stop(t + 0.14);
    const c = noiseBurst(t, 0.015, 1.8);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 3000;
    const cg = ctx.createGain();
    env(cg, t, 0.0006, 0.014, 0.12);
    c.connect(hp); hp.connect(cg); cg.connect(g);
    release([g, rev], 0.7);
  }

  // взрыв рыбы: удар, низкий гул, хвост и разлетающиеся обломки
  function bombExplode() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 1.0;
    out.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.7; out.connect(rev); rev.connect(S.revIn);
    const pan = panner(0);
    out.connect(pan);

    // 1) основной шумовой удар
    const n = noiseBurst(t, 1.1, 0.7);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, t);
    lp.frequency.exponentialRampToValueAtTime(150, t + 0.95);
    const ng = ctx.createGain();
    env(ng, t, 0.004, 1.05, 0.95);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    // 2) низкий саб
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(26, t + 1.2);
    const og = ctx.createGain();
    env(og, t, 0.006, 1.2, 0.85);
    o.connect(og); og.connect(out);
    o.start(t); o.stop(t + 1.3);
    // 3) раскатистый грохот
    const crack = ctx.createOscillator();
    crack.type = 'triangle';
    crack.frequency.setValueAtTime(420, t);
    crack.frequency.exponentialRampToValueAtTime(60, t + 0.35);
    const cg = ctx.createGain();
    env(cg, t, 0.002, 0.35, 0.55);
    crack.connect(cg); cg.connect(out);
    crack.start(t); crack.stop(t + 0.4);
    // 4) хвост с фильтром вниз
    const tail = noiseBurst(t + 0.05, 1.5, 0.55);
    const tf = ctx.createBiquadFilter();
    tf.type = 'lowpass';
    tf.frequency.setValueAtTime(1400, t);
    tf.frequency.exponentialRampToValueAtTime(160, t + 1.4);
    const tg = ctx.createGain();
    env(tg, t + 0.05, 0.03, 1.45, 0.42);
    tail.connect(tf); tf.connect(tg); tg.connect(out);
    // 5) обломки: серия коротких щелчков и шлепков
    const bits = 9 + Math.floor(Math.random() * 6);
    for (let i = 0; i < bits; i++) {
      const bt = t + 0.08 + Math.random() * 0.85;
      const bn = noiseBurst(bt, 0.06 + Math.random() * 0.06, 0.9 + Math.random() * 0.9);
      const bf = ctx.createBiquadFilter();
      bf.type = 'bandpass';
      bf.frequency.value = 700 + Math.random() * 2400;
      bf.Q.value = 1.2 + Math.random() * 2;
      const bg = ctx.createGain();
      env(bg, bt, 0.002, 0.05 + Math.random() * 0.07, 0.09 + Math.random() * 0.12);
      bn.connect(bf); bf.connect(bg); bg.connect(out);
    }
    release([out, rev, pan], 5);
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
    release([g], 0.5);
  }

  // ============================================================
  //  ЭМБИЕНТ ПО КАРТАМ
  //  двор — мягкое пение птиц, склад — гул приборов/холодильника,
  //  доки — сверчки. Всё тихо, с плавными атаками и редкими паузами,
  //  чтобы фон не раздражал и не перебивал стрельбу.
  // ============================================================
  let ambTimers = {};

  function clearAmbTimers() {
    for (const k in ambTimers) {
      clearTimeout(ambTimers[k]);
      delete ambTimers[k];
    }
  }

  function schedAmb(key, fn, minMs, maxMs) {
    if (ambTimers[key]) clearTimeout(ambTimers[key]);
    const delay = minMs + Math.random() * (maxMs - minMs);
    ambTimers[key] = setTimeout(function () {
      delete ambTimers[key];
      if (!S.ready || !S.ambOn) return;
      try { fn(); } catch (e) { /* звук фона не должен ломать игру */ }
      if (S.ambOn) schedAmb(key, fn, minMs, maxMs);
    }, delay);
  }

  function ambientOut(busKey, pan, revAmt) {
    const ctx = S.ctx;
    const out = ctx.createGain();
    out.gain.value = 1;
    const p = panner(pan || 0);
    out.connect(p);
    p.connect(S.ambNodes[busKey] || S.ambNodes.bus);
    const nodes = [out, p];
    if (revAmt && S.revIn) {
      const rs = ctx.createGain();
      rs.gain.value = revAmt;
      out.connect(rs);
      rs.connect(S.revIn);
      nodes.push(rs);
    }
    return { out: out, nodes: nodes };
  }

  // пение птиц: 0 — короткое чириканье, 1 — мелодичный свист, 2 — дальнее воркование
  function playBird(type, pan) {
    const ctx = S.ctx, t = now() + 0.02;
    const conn = ambientOut('yard', pan, 0.2);
    const out = conn.out;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = type === 2 ? 1200 : 4200;
    lp.Q.value = 0.35;
    lp.connect(out);
    const nodes = conn.nodes.concat([lp]);
    const rand = function (a, b) { return a + Math.random() * (b - a); };

    if (type === 0) {
      // чириканье: 2–4 коротких слога с плавным скольжением тона (мягче и тише)
      const n = 2 + Math.floor(Math.random() * 3);
      const base = rand(2300, 3100);
      const bend = rand(0.9, 1.08);
      for (let i = 0; i < n; i++) {
        const tt = t + i * rand(0.085, 0.12);
        const o = ctx.createOscillator();
        o.type = 'sine';
        const f0 = base * rand(0.92, 1.08);
        o.frequency.setValueAtTime(f0, tt);
        o.frequency.exponentialRampToValueAtTime(f0 * bend, tt + 0.04);
        o.frequency.exponentialRampToValueAtTime(f0 * 0.95, tt + 0.08);
        const g = ctx.createGain();
        const peak = rand(0.012, 0.022) * (i === 0 ? 1 : 0.8);
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.exponentialRampToValueAtTime(peak, tt + 0.022);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.085);
        o.connect(g); g.connect(lp);
        o.start(tt); o.stop(tt + 0.11);
        nodes.push(o, g);
      }
      release(nodes, 1.6);
      return;
    }
    if (type === 1) {
      // свист: две плавные ноты с мягкой атакой
      const base = rand(1600, 2100);
      const notes = [
        { dt: 0, from: base, to: base * rand(1.1, 1.22), dur: rand(0.14, 0.2) },
        { dt: 0.23, from: base * rand(1.05, 1.16), to: base * rand(0.86, 0.96), dur: rand(0.22, 0.32) }
      ];
      const peak = rand(0.012, 0.019);
      notes.forEach(function (n) {
        const tt = t + n.dt;
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(n.from, tt);
        o.frequency.exponentialRampToValueAtTime(n.to, tt + n.dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, tt);
        g.gain.exponentialRampToValueAtTime(peak, tt + 0.045);
        g.gain.setValueAtTime(peak * 0.8, tt + n.dur * 0.55);
        g.gain.exponentialRampToValueAtTime(0.0001, tt + n.dur + 0.05);
        o.connect(g); g.connect(lp);
        o.start(tt); o.stop(tt + n.dur + 0.08);
        nodes.push(o, g);
      });
      release(nodes, 1.8);
      return;
    }
    // воркование: две низкие мягкие ноты с лёгкой вибрацией
    const base = rand(420, 500);
    for (let i = 0; i < 2; i++) {
      const tt = t + i * 0.32;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(base * (i ? 0.9 : 1), tt);
      o.frequency.exponentialRampToValueAtTime(base * (i ? 0.82 : 0.94), tt + 0.26);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine'; lfo.frequency.value = 5.5;
      const lg = ctx.createGain(); lg.gain.value = 12;
      lfo.connect(lg); lg.connect(o.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.016, tt + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.3);
      o.connect(g); g.connect(lp);
      o.start(tt); o.stop(tt + 0.34);
      lfo.start(tt); lfo.stop(tt + 0.34);
      nodes.push(o, g, lfo, lg);
    }
    release(nodes, 2);
  }

  // сверчки: короткие серии мягких импульсов, разные голоса и панорамы
  function playCricket(pan, freq, pulses) {
    const ctx = S.ctx, t = now() + 0.02;
    const conn = ambientOut('dock', pan, 0.14);
    const out = conn.out;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    lp.Q.value = 0.4;
    lp.connect(out);
    const nodes = conn.nodes.concat([lp]);
    const gap = 0.05 + Math.random() * 0.012;
    const peakBase = 0.005 + Math.random() * 0.003;
    for (let i = 0; i < pulses; i++) {
      const tt = t + i * gap;
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f = freq * (1 + (Math.random() - 0.5) * 0.012);
      o.frequency.setValueAtTime(f, tt);
      o.frequency.exponentialRampToValueAtTime(f * 0.985, tt + 0.032);
      const g = ctx.createGain();
      const peak = peakBase * (i === 0 ? 1.15 : i === pulses - 1 ? 0.7 : 0.9);
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(peak, tt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.036);
      o.connect(g); g.connect(lp);
      o.start(tt); o.stop(tt + 0.05);
      nodes.push(o, g);
    }
    release(nodes, 1.2);
  }

  function buildAmbient() {
    if (S.ambNodes) return;
    const ctx = S.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    // мягкий срез верхов на шине эмбиента: никаких резких высокочастотных пиков
    const busLP = ctx.createBiquadFilter();
    busLP.type = 'lowpass';
    busLP.frequency.value = 4800;
    busLP.Q.value = 0.4;
    bus.connect(busLP);
    busLP.connect(S.master);
    const mkBus = function () {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(bus);
      return g;
    };
    const yardBus = mkBus();
    const whBus = mkBus();
    const dockBus = mkBus();

    const nb = makeNoise(4.2);
    const mkLayer = function (dest, type, freq, q, gain, lfoF, lfoD, pan, rate) {
      const src = ctx.createBufferSource();
      src.buffer = nb; src.loop = true; src.playbackRate.value = rate || 1;
      const f = ctx.createBiquadFilter();
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      const p = panner(pan);
      const lfo = ctx.createOscillator();
      lfo.type = 'sine'; lfo.frequency.value = lfoF;
      const lg = ctx.createGain(); lg.gain.value = lfoD;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(f); f.connect(g); g.connect(p); p.connect(dest);
      src.start(0, Math.random() * 3.5);
      lfo.start();
      return { src: src, f: f, g: g };
    };

    // двор: очень лёгкий тёплый ветер под пением птиц
    mkLayer(yardBus, 'lowpass', 230, 0.5, 0.014, 0.05, 0.006, -0.3, 0.7);
    mkLayer(yardBus, 'bandpass', 480, 0.6, 0.006, 0.08, 0.004, 0.35, 0.9);

    // склад: ровный низкий гул приборов + шум вентиляции
    mkLayer(whBus, 'lowpass', 260, 0.5, 0.018, 0.03, 0.006, -0.2, 0.8);
    mkLayer(whBus, 'bandpass', 420, 0.7, 0.007, 0.06, 0.003, 0.3, 1.0);
    const humG = ctx.createGain();
    humG.gain.value = 0.028;
    const humLP = ctx.createBiquadFilter();
    humLP.type = 'lowpass'; humLP.frequency.value = 420; humLP.Q.value = 0.4;
    humG.connect(humLP); humLP.connect(whBus);
    // 50 / 100 / 150 Гц с лёгким расхождением — мягкое «дыхание» мотора
    [[50, 'sine', 0.9], [100.4, 'sine', 0.55], [150.2, 'triangle', 0.16]].forEach(function (h) {
      const o = ctx.createOscillator();
      o.type = h[1];
      o.frequency.value = h[0];
      const g = ctx.createGain();
      g.gain.value = h[2];
      o.connect(g); g.connect(humG);
      o.start();
    });
    const humLfo = ctx.createOscillator();
    humLfo.type = 'sine'; humLfo.frequency.value = 0.07;
    const humLg = ctx.createGain(); humLg.gain.value = 0.004;
    humLfo.connect(humLg); humLg.connect(humG.gain);
    humLfo.start();

    // доки: тихий ночной ветер с воды под сверчками
    mkLayer(dockBus, 'lowpass', 200, 0.5, 0.016, 0.045, 0.007, -0.35, 0.75);
    mkLayer(dockBus, 'bandpass', 380, 0.6, 0.006, 0.06, 0.003, 0.4, 0.9);

    S.ambNodes = { bus: bus, yard: yardBus, wh: whBus, dock: dockBus, humG: humG };
  }

  function applyAmbientSpace(space) {
    if (!S.ambNodes) return;
    const n = S.ambNodes;
    const t = now();
    const set = function (node, v) { node.gain.setTargetAtTime(v, t, 0.5); };
    set(n.yard, space === 'yard' ? 1 : 0);
    set(n.wh, space === 'warehouse' ? 1 : 0);
    set(n.dock, space === 'docks' ? 1 : 0);
    startAmbientSchedulers(space);
  }

  function startAmbientSchedulers(space) {
    clearAmbTimers();
    if (!S.ready || !S.ambOn) return;
    if (space === 'yard') {
      schedAmb('bird0', function () { if (S.space === 'yard') playBird(0, -0.45); }, 1600, 4600);
      schedAmb('bird1', function () { if (S.space === 'yard') playBird(1, 0.5); }, 2800, 7200);
      schedAmb('bird2', function () { if (S.space === 'yard') playBird(2, 0.05); }, 4200, 9500);
    } else if (space === 'docks') {
      schedAmb('cricket0', function () { if (S.space === 'docks') playCricket(-0.55, 3050, 3); }, 1000, 2400);
      schedAmb('cricket1', function () { if (S.space === 'docks') playCricket(0.5, 3420, 4); }, 1600, 3600);
      schedAmb('cricket2', function () { if (S.space === 'docks') playCricket(0.05, 3250, 3); }, 2600, 5200);
    }
    // склад: ровный гул приборов и вентиляции, без случайных резких щелчков
  }

  function setSpace(space) {
    space = SPACES[space] ? space : 'yard';
    if (S.space === space && S.rev && S.rev.buffer) { return; }
    S.space = space;
    S.wet = SPACES[space].wet;
    if (!S.ready) return;
    const t = now();
    // подмена импульсной характеристики на работающем свёртке даёт щелчок:
    // приглушаем вход реверба, меняем буфер и плавно возвращаем
    try {
      if (S.revIn) {
        S.revIn.gain.cancelScheduledValues(t);
        S.revIn.gain.setTargetAtTime(0.0001, t, 0.02);
      }
    } catch (e) { }
    setTimeout(function () {
      if (S.space !== space) return;
      try {
        S.rev.buffer = makeIR(space);
      } catch (e) { /* нет свёртки — работаем без смены зала */ }
      const t2 = now();
      try {
        S.revOut.gain.setTargetAtTime(SPACES[space].wet, t2, 0.25);
        if (S.revIn) S.revIn.gain.setTargetAtTime(0.65, t2, 0.08);
      } catch (e) { }
    }, 100);
    applyAmbientSpace(space);
  }

  function ambient(on, space) {
    if (!S.ready) return;
    if (space) setSpace(space);
    buildAmbient();
    const bus = S.ambNodes.bus;
    if (on) {
      bus.gain.setTargetAtTime(1, now(), 0.7);
      S.ambOn = true;
    } else {
      bus.gain.setTargetAtTime(0, now(), 0.4);
      S.ambOn = false;
    }
    applyAmbientSpace(S.space);
  }

  function setVolume(v) {
    S.volume = v;
    if (S.master) S.master.gain.setTargetAtTime(v, now(), 0.05);
  }

  // звон в ушах после флэшки
  function ring(sec) {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const dur = Math.max(0.5, sec || 3);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0, t);
    out.gain.linearRampToValueAtTime(0.04, t + 0.05);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    out.connect(S.master);
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(i ? 6100 : 4300, t);
      const g = ctx.createGain();
      g.gain.value = i ? 0.4 : 1;
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + dur + 0.05);
    }
  }

  return {
    init, resume, shot, footstep, reload, empty, switchWeapon, hitmarker, ring,
    impact, whizz, hurt, heartbeat, death, killConfirmed, spawn, ui, buy, scopeIn, bombBeep, bombExplode, bombTick, ambient, setSpace, setVolume, melee, meleeHit, knifeOut,
    get ctx() { return S.ctx; },
    get space() { return S.space; }
  };
})();
