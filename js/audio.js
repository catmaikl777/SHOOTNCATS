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

  // Класс ствола по id оружия — тот же, что VM_CLASS в game.js: по нему звуки
  // перезарядки/осмотра/доставания синхронизируются с фазами анимаций.
  const GUN_CLASS = {
    pistol: 'pistol', groza: 'pistol', hornet: 'pistol', whirlwind: 'revolver',
    smg: 'smg', ak: 'ak', lynx: 'm4', harpoon: 'bullpup',
    vyuga: 'lmg', scythe: 'lmg', moloch: 'lmg',
    korshun: 'boltsniper', needle: 'boltsniper', taifun: 'semisniper',
    duplet: 'double', shotgun: 'pump', bars: 'autoshotgun',
    grom: 'gl', kope: 'rpg', bazooka: 'rpg'
  };
  function gunClass(kind) {
    if (!kind) return '';
    if (kind === 'grenade') return 'nade';
    if (kind === 'knife' || kind === 'claws' || kind === 'karambit' || kind === 'butterfly') return 'melee';
    if (GUN_CLASS[kind]) return GUN_CLASS[kind];
    if (kind === 'sniper') return 'boltsniper';
    if (kind === 'rifle') return 'ak';
    if (kind === 'shotgun') return 'pump';
    if (kind === 'lmg' || kind === 'pistol' || kind === 'revolver' || kind === 'smg' || kind === 'rocket') return kind;
    return 'm4';
  }

  // Тонкий металлический стук затвора/частей после выстрела: у каждого класса
  // своя высота, громкость и задержка, чтобы стволы звучали различимо
  const SHOT_CLINK = {
    pistol: { f: 2450, peak: 0.05, dur: 0.05, delay: 0.05 },
    revolver: { f: 1550, peak: 0.048, dur: 0.06, delay: 0.06 },
    smg: { f: 1950, peak: 0.05, dur: 0.05, delay: 0.045 },
    ak: { f: 1600, peak: 0.062, dur: 0.055, delay: 0.055 },
    m4: { f: 1720, peak: 0.058, dur: 0.055, delay: 0.05 },
    bullpup: { f: 1580, peak: 0.058, dur: 0.055, delay: 0.055 },
    lmg: { f: 1250, peak: 0.068, dur: 0.065, delay: 0.07 },
    boltsniper: { f: 1450, peak: 0.072, dur: 0.07, delay: 0.075 },
    semisniper: { f: 1380, peak: 0.066, dur: 0.065, delay: 0.065 },
    pump: { f: 1180, peak: 0.072, dur: 0.07, delay: 0.11 },
    double: { f: 1300, peak: 0.072, dur: 0.07, delay: 0.09 },
    autoshotgun: { f: 1350, peak: 0.066, dur: 0.065, delay: 0.06 },
    gl: { f: 1150, peak: 0.066, dur: 0.07, delay: 0.08 },
    rpg: { f: 900, peak: 0.07, dur: 0.08, delay: 0.08 },
    rifle: { f: 1600, peak: 0.06, dur: 0.055, delay: 0.055 },
    sniper: { f: 1450, peak: 0.072, dur: 0.07, delay: 0.075 },
    shotgun: { f: 1200, peak: 0.072, dur: 0.07, delay: 0.11 },
    rocket: { f: 900, peak: 0.07, dur: 0.08, delay: 0.08 }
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
    // до начала атаки (если t0 в будущем) громкость должна быть нулевой, а не 1 по умолчанию —
    // иначе отложенные звуки «проскакивают» громким щелчком вперёд оболочки
    const tNow = gainNode.context ? gainNode.context.currentTime : 0;
    g.cancelScheduledValues(t0);
    if (t0 > tNow) g.setValueAtTime(0.0001, tNow);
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
  function shot(kind, dist, pan, isLocal, weaponId) {
    if (!S.ready) return;
    if (!canPlay(24)) return;
    const ctx = S.ctx;
    dist = dist || 0;
    const cfg = SHOT[kind] || SHOT.rifle;
    const cls = weaponId ? gunClass(weaponId) : (SHOT_CLINK[kind] ? kind : 'rifle');
    const delay = isLocal ? 0 : Math.min(dist / SPEED_OF_SOUND, 0.4);
    const t = now() + delay;
    const far = clamp((dist - 16) / 34, 0, 1);
    const v = 0.92 + Math.random() * 0.16;
    const rate = 0.93 + Math.random() * 0.14;

    const out = ctx.createGain();
    // запас по громкости: пики одиночных выстрелов и очередей остаются ниже 1.0 (без клиппинга)
    out.gain.value = distGain(dist) * (isLocal ? 1 : 0.95) * v * 0.83;
    const panNode = panner(pan);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = distCutoff(dist);
    lp.Q.value = 0.55;
    out.connect(lp);
    lp.connect(panNode);
    panNode.connect(S.master);

    // реверб-посыл: у чужих и далёких выстрелов больше хвоста
    const revSend = ctx.createGain();
    revSend.gain.value = isLocal ? 0.2 + S.wet * 0.42 : 0.44 + S.wet * 0.6;
    lp.connect(revSend);
    revSend.connect(S.revIn);

    const cleanup = [out, lp, panNode, revSend];
    if (!S.clipCurve) S.clipCurve = softClip(2.2);
    const sat = ctx.createWaveShaper();
    sat.curve = S.clipCurve;
    sat.connect(out);
    cleanup.push(sat);

    const mechOff = kind === 'shotgun' ? 0.22 : kind === 'sniper' ? 0.16 : kind === 'revolver' ? 0.09 : 0.045;

    // 1) сверхзвуковой щелчок: атака ~1 мс, мгновенный спад
    {
      const n = noiseBurst(t, 0.035, rate * 1.18);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = cfg.crack * 1.15; hp.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.82, t + 0.0012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + cfg.len * 0.1);
      n.connect(hp); hp.connect(g); g.connect(out);
    }
    // 2) дульная волна: bandpass-шум со свипом вниз
    {
      const n = noiseBurst(t, cfg.len + 0.08, rate);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 0.85;
      bp.frequency.setValueAtTime(cfg.crack * 0.95, t);
      bp.frequency.exponentialRampToValueAtTime(cfg.body, t + 0.1);
      bp.frequency.exponentialRampToValueAtTime(clamp(cfg.body * 0.45, 120, 3000), t + cfg.len);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.82, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.004 + cfg.len);
      n.connect(bp); bp.connect(g); g.connect(out);
    }
    // 2b) густой выхлоп: широкий lowpass-шум чуть позже
    {
      const n = noiseBurst(t + 0.002, cfg.len + 0.12, rate * 0.82);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 0.9;
      f.frequency.setValueAtTime(cfg.crack * 0.75, t);
      f.frequency.exponentialRampToValueAtTime(clamp(cfg.body * 0.7, 180, 2600), t + 0.14);
      const g = ctx.createGain();
      env(g, t + 0.002, 0.003, cfg.len * 1.25, 0.46);
      n.connect(f); f.connect(g); g.connect(out);
    }
    // 3) удар-пушка: сатурированный тон и низкий саб
    {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(cfg.boom * 1.8, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, cfg.boom * 0.48), t + 0.12);
      const g = ctx.createGain();
      env(g, t, 0.0015, 0.17, 0.46 * cfg.punch);
      o.connect(g); g.connect(sat);
      o.start(t); o.stop(t + 0.4);
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(cfg.boom * 0.8, t);
      sub.frequency.exponentialRampToValueAtTime(Math.max(26, cfg.boom * 0.33), t + 0.28);
      const sg = ctx.createGain();
      env(sg, t, 0.004, 0.3, 0.34 * cfg.punch);
      sub.connect(sg); sg.connect(out);
      sub.start(t); sub.stop(t + 0.5);
    }
    // 4) раннее отражение от земли/стен: короткий «слэп» через 26–40 мс
    {
      const dt = 0.026 + Math.random() * 0.014 + ((kind === 'sniper' || kind === 'shotgun') ? 0.03 : 0);
      const n = noiseBurst(t + dt, 0.2, rate * 0.7);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 0.7;
      f.frequency.setValueAtTime(clamp(cfg.body * 1.7, 200, 3600), t + dt);
      f.frequency.exponentialRampToValueAtTime(clamp(cfg.body * 0.75, 120, 1800), t + dt + 0.18);
      const g = ctx.createGain();
      env(g, t + dt, 0.006, 0.2, 0.17 + far * 0.14);
      n.connect(f); f.connect(g); g.connect(out);
    }
    // 5) лязг затвора: шумовой щелчок и две металлические моды
    if (kind !== 'pistol' && kind !== 'revolver' && kind !== 'rocket') {
      const mt = t + mechOff + Math.random() * 0.012;
      const n = noiseBurst(mt, 0.05, 1.05);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = cfg.mech * (0.9 + Math.random() * 0.25); bp.Q.value = 4.5;
      const g = ctx.createGain();
      env(g, mt, 0.0012, 0.04, 0.15);
      n.connect(bp); bp.connect(g); g.connect(out);
      [1, 1.63].forEach(function (r, i) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(cfg.mech * r * (0.95 + Math.random() * 0.1), mt);
        o.frequency.exponentialRampToValueAtTime(cfg.mech * r * 0.92, mt + 0.05);
        const og = ctx.createGain();
        env(og, mt, 0.001, i ? 0.03 : 0.05, i ? 0.035 : 0.06);
        o.connect(og); og.connect(out);
        o.start(mt); o.stop(mt + 0.09);
      });
    }
    // 5b) тихий металлический стук затвора/частей — «чуть-чуть железа»
    {
      const cl = SHOT_CLINK[cls];
      if (cl) {
        const mt = t + Math.max(cl.delay, mechOff) + Math.random() * 0.018;
        metalClank(mt, cl.f * (0.94 + Math.random() * 0.12), cl.peak * (isLocal ? 1 : 0.65) * (1 + far * 0.25), cl.dur, 0.08, out, cleanup);
      }
    }
    // 6) хвост: гул, у далёких выстрелов длиннее и глуше
    {
      const tl = cfg.tail * (1 + far * 1.7);
      const n = noiseBurst(t + 0.01, tl + 0.14, 0.78 + Math.random() * 0.2);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 0.55;
      f.frequency.setValueAtTime(clamp(cfg.body * 1.6, 260, 3800), t);
      f.frequency.exponentialRampToValueAtTime(clamp(cfg.body * 0.36, 130, 1400), t + tl);
      const g = ctx.createGain();
      env(g, t + 0.01, 0.012, tl, (0.2 + 0.17 * far) * cfg.loud);
      n.connect(f); f.connect(g); g.connect(out);
    }
    // 7) эхо двора через постоянную линию задержки (в помещении тише)
    if (dist < 46 && S.space !== 'warehouse') {
      const es = ctx.createGain();
      es.gain.value = clamp(1 - dist / 46, 0, 1) * (isLocal ? 0.8 : 0.92);
      out.connect(es);
      es.connect(S.echoIn);
      cleanup.push(es);
    }
    // 8) гильза: тонкий звон с негармоническими призвуками и вторым отскоком
    if (dist < 14 && kind !== 'rocket' && kind !== 'shotgun') {
      const ct = t + 0.13 + Math.random() * 0.07;
      const f = (kind === 'sniper' || kind === 'lmg' ? 1700 : 2500) + Math.random() * 1100;
      const bounces = [[0, 1], [0.085 + Math.random() * 0.05, 0.42]];
      for (let bi = 0; bi < bounces.length; bi++) {
        const bt = ct + bounces[bi][0];
        const mul = bounces[bi][1];
        [1, 1.52].forEach(function (r, i) {
          const o = ctx.createOscillator();
          o.type = 'sine';
          const ff = f * (bi ? 1.07 : 1) * r;
          o.frequency.setValueAtTime(ff, bt);
          o.frequency.exponentialRampToValueAtTime(ff * 0.965, bt + 0.08);
          const g = ctx.createGain();
          env(g, bt, 0.001, (i ? 0.04 : 0.085) * (bi ? 0.7 : 1), (i ? 0.025 : 0.045) * mul);
          o.connect(g); g.connect(out);
          o.start(bt); o.stop(bt + 0.16);
        });
      }
    }
    release(cleanup, delay + cfg.tail * 2.2 + 1.4);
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
    out.gain.value = distGain(dist) * (isLocal ? 0.3 : 0.46) * (0.88 + Math.random() * 0.24);
    const p = panner(pan);
    out.connect(p); p.connect(S.master);
    const rev = ctx.createGain();
    rev.gain.value = 0.05 + S.wet * 0.1;
    out.connect(rev); rev.connect(S.revIn);

    const surf = surface || 'sand';
    const rnd = function (a, b) { return a + Math.random() * (b - a); };

    // 1) удар пятки: короткий низкий тон
    {
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f0 = surf === 'metal' ? 190 : surf === 'wood' ? 165 : 135;
      o.frequency.setValueAtTime(f0 * rnd(0.92, 1.08), t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.45, t + 0.07);
      const g = ctx.createGain();
      env(g, t, 0.003, 0.085, 0.52);
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + 0.14);
    }
    // 2) шлепок подошвы (шум, мягкая атака — без резкого клика)
    {
      const cfg = surf === 'metal' ? { f: 1200, q: 1.6, len: 0.15 }
        : surf === 'wood' ? { f: 640, q: 1.1, len: 0.12 }
          : surf === 'concrete' ? { f: 950, q: 1.0, len: 0.1 }
            : { f: 620, q: 0.8, len: 0.13 };
      const n = noiseBurst(t, cfg.len + 0.07, rnd(0.8, 1.1));
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = cfg.f * rnd(0.86, 1.2); bp.Q.value = cfg.q;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 140;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.8, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + cfg.len);
      n.connect(bp); bp.connect(hp); hp.connect(g); g.connect(out);
    }
    // 3) носок догоняет пятку чуть позже — мягкий второй контакт
    {
      const tt = t + rnd(0.032, 0.052);
      const n = noiseBurst(tt, 0.08, rnd(0.75, 1.0));
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = surf === 'concrete' ? 1500 : surf === 'sand' ? 1100 : 800;
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      env(g, tt, 0.008, 0.075, 0.26);
      n.connect(bp); bp.connect(g); g.connect(out);
    }
    // 4) характер поверхности
    if (surf === 'sand') {
      const s2 = noiseBurst(t + 0.012, 0.13, rnd(1.2, 1.5));
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass'; f2.frequency.value = rnd(2600, 3600); f2.Q.value = 0.7;
      const g2 = ctx.createGain();
      env(g2, t + 0.012, 0.012, 0.12, 0.2);
      s2.connect(f2); f2.connect(g2); g2.connect(out);
    } else if (surf === 'concrete') {
      const s2 = noiseBurst(t, 0.035, 1.6);
      const f2 = ctx.createBiquadFilter();
      f2.type = 'highpass'; f2.frequency.value = 2500;
      const g2 = ctx.createGain();
      env(g2, t, 0.0015, 0.03, 0.2);
      s2.connect(f2); f2.connect(g2); g2.connect(out);
    } else if (surf === 'wood') {
      [175, 263].forEach(function (f, i) {
        const k = ctx.createOscillator();
        k.type = 'triangle';
        k.frequency.setValueAtTime(f * rnd(0.95, 1.06), t);
        k.frequency.exponentialRampToValueAtTime(f * 0.86, t + 0.1);
        const kg = ctx.createGain();
        env(kg, t, 0.002, i ? 0.07 : 0.11, i ? 0.16 : 0.3);
        k.connect(kg); kg.connect(out);
        k.start(t); k.stop(t + 0.16);
      });
    } else if (surf === 'metal') {
      [540, 870, 1430].forEach(function (f, i) {
        const r = ctx.createOscillator();
        r.type = i === 2 ? 'sine' : 'triangle';
        r.frequency.setValueAtTime(f * rnd(0.93, 1.08), t);
        const rg = ctx.createGain();
        env(rg, t, 0.002, i === 2 ? 0.07 : 0.15, i === 2 ? 0.05 : 0.13);
        r.connect(rg); rg.connect(out);
        r.start(t); r.stop(t + 0.22);
      });
    }
    release([out, p, rev], 0.9 + (isLocal ? 0 : Math.min(dist / SPEED_OF_SOUND, 0.2)));
  }

  // ============================================================
  //  ПЕРЕЗАРЯДКА (последовательность механических щелчков)
  // ============================================================
  // шумовой «вжух»/скольжение с фильтром и плавной атакой
  function swish(t, dur, f0, f1, peak, pan, q) {
    const ctx = S.ctx;
    const n = noiseBurst(t, dur + 0.04, 0.9 + Math.random() * 0.3);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = q || 1.1;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0003), t + Math.min(0.035, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = panner(pan === undefined ? 0.12 : pan);
    n.connect(bp); bp.connect(g); g.connect(p); p.connect(S.master);
    release([p, g, bp], dur + 0.4);
  }

  // низкий глухой «тук» детали/корпуса
  function thump(t, f, peak, dur, pan) {
    const ctx = S.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(35, f * 0.55), t + dur);
    const g = ctx.createGain();
    env(g, t, 0.0015, dur, peak);
    const p = panner(pan === undefined ? 0.1 : pan);
    o.connect(g); g.connect(p); p.connect(S.master);
    o.start(t); o.stop(t + dur + 0.05);
    release([p, g], dur + 0.3);
  }

  function click(t, freq, peak, len, pan, ring, body) {
    const ctx = S.ctx;
    const p = panner(pan || 0.12);
    p.connect(S.master);
    const f = freq || 1800;
    // 1) шумовой щелчок детали через узкий bandpass
    const n = noiseBurst(t, len + 0.04, 1.1 + Math.random() * 0.5);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = f * (0.9 + Math.random() * 0.2); bp.Q.value = 3.2;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = Math.max(250, f * 0.28);
    const g = ctx.createGain();
    env(g, t, 0.0008, len, peak);
    n.connect(bp); bp.connect(hp); hp.connect(g); g.connect(p);
    // 2) короткие затухающие металлические моды вместо «бипа»
    const ratios = [1, 1.58, 2.31, 3.17];
    const amps = [0.22, 0.15, 0.09, 0.05];
    ratios.forEach(function (r, i) {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'triangle' : 'sine';
      const ff = f * r * (1 + (Math.random() - 0.5) * 0.02);
      o.frequency.setValueAtTime(ff, t);
      o.frequency.exponentialRampToValueAtTime(ff * 0.965, t + len * 1.2);
      const og = ctx.createGain();
      env(og, t, 0.0006, len * (1.15 - i * 0.18) * (ring || 1), peak * amps[i]);
      o.connect(og); og.connect(p);
      o.start(t); o.stop(t + len * 2.2 + 0.05);
    });
    // 3) низкий «тук» корпуса/магазина
    const b = ctx.createOscillator();
    b.type = 'sine';
    const bf = Math.max(90, Math.min(f * 0.22, 420));
    b.frequency.setValueAtTime(bf, t);
    b.frequency.exponentialRampToValueAtTime(bf * 0.62, t + 0.05);
    const bg = ctx.createGain();
    env(bg, t, 0.001, 0.045, peak * (body === undefined ? 0.3 : body));
    b.connect(bg); bg.connect(p);
    b.start(t); b.stop(t + 0.1);
    release([p, g, bp, hp, bg], len + 0.5);
  }

  // металлический стук/звон: короткий шумовой щелчок + негармонические моды + «тук» корпуса
  function metalClank(t, f, peak, dur, pan, destNode, cleanup) {
    const ctx = S.ctx;
    const created = [];
    let outN = destNode || null;
    if (!outN) {
      outN = ctx.createGain();
      outN.gain.value = 1;
      const pn = panner(pan === undefined ? 0.1 : pan);
      outN.connect(pn); pn.connect(S.master);
      const rv = ctx.createGain();
      rv.gain.value = 0.06 + S.wet * 0.12;
      outN.connect(rv); rv.connect(S.revIn);
      created.push(outN, pn, rv);
    }
    const d = Math.max(0.02, dur || 0.06);
    // 1) шумовой щелчок металла
    const n = noiseBurst(t, d + 0.03, 1.15 + Math.random() * 0.25);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = f * (1.55 + Math.random() * 0.35); bp.Q.value = 2.8;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = Math.max(320, f * 0.75);
    const ng = ctx.createGain();
    env(ng, t, 0.0006, Math.max(0.008, d * 0.55), peak * 0.5);
    n.connect(bp); bp.connect(hp); hp.connect(ng); ng.connect(outN);
    created.push(bp, hp, ng);
    // 2) негармонические моды стали/латуни
    const ratios = [1, 1.48, 2.11, 2.78, 3.47];
    const amps = [0.36, 0.25, 0.15, 0.09, 0.05];
    for (let i = 0; i < ratios.length; i++) {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'triangle' : 'sine';
      const ff = f * ratios[i] * (0.985 + Math.random() * 0.03);
      o.frequency.setValueAtTime(ff, t);
      o.frequency.exponentialRampToValueAtTime(ff * 0.965, t + d * (1.1 - i * 0.12));
      const og = ctx.createGain();
      env(og, t, 0.0006, d * (1.1 - i * 0.16) * (0.85 + Math.random() * 0.3), peak * amps[i]);
      o.connect(og); og.connect(outN);
      o.start(t); o.stop(t + d * 2.2 + 0.06);
      created.push(o, og);
    }
    // 3) короткий низкий «тук» — чтобы стук не был «пластиковым»
    const b = ctx.createOscillator();
    b.type = 'sine';
    const bf = Math.max(85, f * 0.2);
    b.frequency.setValueAtTime(bf, t);
    b.frequency.exponentialRampToValueAtTime(Math.max(52, bf * 0.6), t + 0.05);
    const bg = ctx.createGain();
    env(bg, t, 0.001, 0.05, peak * 0.38);
    b.connect(bg); bg.connect(outN);
    b.start(t); b.stop(t + 0.11);
    created.push(b, bg);
    if (!destNode) release(created, d * 2.4 + 0.6);
    else if (cleanup) for (let i = 0; i < created.length; i++) cleanup.push(created[i]);
    else release(created, d * 2.4 + 0.6);
  }

  // тонкий звон гильзы/латуни: три негармонические моды
  function brassPing(t, f, peak, pan, destNode, cleanup) {
    const ctx = S.ctx;
    const created = [];
    let outN = destNode || null;
    if (!outN) {
      outN = ctx.createGain();
      outN.gain.value = 1;
      const pn = panner(pan === undefined ? 0.12 : pan);
      outN.connect(pn); pn.connect(S.master);
      const rv = ctx.createGain();
      rv.gain.value = 0.05 + S.wet * 0.1;
      outN.connect(rv); rv.connect(S.revIn);
      created.push(outN, pn, rv);
    }
    const parts = [[1, 1.0, 0.09], [1.52, 0.62, 0.065], [2.07, 0.36, 0.045]];
    for (let i = 0; i < parts.length; i++) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      const ff = f * parts[i][0] * (0.98 + Math.random() * 0.04);
      o.frequency.setValueAtTime(ff, t);
      o.frequency.exponentialRampToValueAtTime(ff * 0.955, t + parts[i][2] * 1.3);
      const og = ctx.createGain();
      env(og, t, 0.0008, parts[i][2], peak * parts[i][1]);
      o.connect(og); og.connect(outN);
      o.start(t); o.stop(t + 0.24);
      created.push(o, og);
    }
    if (!destNode) release(created, 0.6);
    else if (cleanup) for (let i = 0; i < created.length; i++) cleanup.push(created[i]);
    else release(created, 0.6);
  }

  // Перезарядка: тайминги привязаны к фазам анимации (доли от dur = w.reload).
  // У каждого класса свой рисунок: магазин, затвор, помпа, барабан, болт, ракета.
  const RELOAD_DUR = {
    pistol: 1.6, revolver: 2.0, gl: 4.5, smg: 1.95, ak: 2.35, m4: 2.15, bullpup: 2.5,
    lmg: 3.8, boltsniper: 2.7, semisniper: 3.1, pump: 3.4, double: 3.0, autoshotgun: 3.0, rpg: 5.0
  };
  const RACK_STRONG = { ak: 1, lmg: 1, bullpup: 1, smg: 1 };
  const MAG_FREQ = {
    smg: 1900, ak: 1550, m4: 1700, bullpup: 1520, semisniper: 1450, autoshotgun: 1500, rifle: 1600
  };

  function reload(kind, dur) {
    if (!S.ready) return;
    const cls = gunClass(kind);
    const T = Math.max(0.35, Number(dur) > 0 ? Number(dur) : (RELOAD_DUR[cls] || 2.0));
    const t = now();
    const at = function (f) { return t + T * f; };
    // металлические детали перезарядки чуть громче, чтобы читались на фоне боя
    const sw = function (f, d, f0, f1, p, q) {
      swish(at(f), d, f0, f1, (p === undefined ? 0.075 : p) * 1.25, 0.12, q || 1.1);
    };
    const ck = function (f, freq, p, len, ring, body, pan) {
      click(at(f), freq, p * 1.55, len, pan === undefined ? 0.12 : pan, ring === undefined ? 1.0 : ring, body === undefined ? 0.25 : body);
    };
    const clk = function (f, freq, p, d, pan) {
      metalClank(at(f), freq, p * 1.55, d, pan === undefined ? 0.1 : pan);
    };
    const th = function (f, freq, p, d) { thump(at(f), freq, p * 1.35, d, 0.1); };
    const bp = function (f, freq, p) { brassPing(at(f), freq, p * 1.6, 0.12); };

    if (cls === 'pistol') {
      // скоба магазина, магазин вон, новый магазин, передёргивание затвора
      ck(0.07, 2600, 0.18, 0.02, 1.0, 0.14);
      sw(0.11, Math.min(0.16, T * 0.13), 1400, 800, 0.06);
      clk(0.2, 1800, 0.11, 0.045, 0.12);
      ck(0.26, 1500, 0.14, 0.04, 1.05, 0.22);
      th(0.27, 170, 0.11, 0.05);
      sw(0.44, Math.min(0.14, T * 0.11), 850, 1500, 0.06);
      ck(0.54, 1250, 0.24, 0.045, 1.15, 0.55);
      clk(0.54, 1700, 0.12, 0.05, 0.12);
      th(0.55, 130, 0.16, 0.06);
      ck(0.67, 2500, 0.24, 0.025, 1.0, 0.2);
      clk(0.67, 2250, 0.13, 0.045, 0.12);
      sw(0.7, 0.06, 2400, 1300, 0.05, 1.5);
      ck(0.79, 1900, 0.26, 0.03, 1.05, 0.24);
      clk(0.79, 1950, 0.16, 0.055, 0.12);
      th(0.8, 140, 0.1, 0.045);
      ck(0.87, 3200, 0.12, 0.018, 1.0, 0.1);
    } else if (cls === 'revolver') {
      // защёлка барабана, прокрутка с трещоткой, кистевой щелчок закрытия
      ck(0.08, 2400, 0.18, 0.028, 1.0, 0.16);
      sw(0.16, Math.min(0.34, T * 0.2), 900, 1500, 0.05, 1.2);
      for (let i = 0; i < 5; i++) {
        const f = 0.2 + i * 0.075;
        ck(f, i % 2 ? 2300 : 2050, 0.15 - i * 0.012, 0.022, 1.0, 0.12);
        if (i === 1 || i === 3) clk(f + 0.01, 1650, 0.06, 0.035);
      }
      clk(0.64, 1550, 0.19, 0.07);
      ck(0.65, 1300, 0.2, 0.05, 1.1, 0.5);
      th(0.66, 150, 0.14, 0.055);
      ck(0.72, 2900, 0.18, 0.024, 1.0, 0.16);
      ck(0.84, 2000, 0.11, 0.02, 1.0, 0.1);
    } else if (cls === 'gl') {
      ck(0.07, 1800, 0.2, 0.035, 1.0, 0.2);
      sw(0.16, 0.34, 700, 1200, 0.06, 1.1);
      for (let i = 0; i < 4; i++) {
        const f = 0.19 + i * 0.105;
        clk(f, i % 2 ? 1350 : 1150, 0.16, 0.055);
        ck(f + 0.005, 1700, 0.14, 0.03, 1.0, 0.2);
      }
      sw(0.22, 0.28, 480, 760, 0.09, 0.9);
      clk(0.52, 900, 0.17, 0.07);
      th(0.53, 95, 0.2, 0.07);
      clk(0.64, 1300, 0.2, 0.07);
      ck(0.65, 1150, 0.22, 0.05, 1.1, 0.5);
      th(0.66, 120, 0.16, 0.06);
      ck(0.72, 2200, 0.17, 0.028, 1.0, 0.18);
      ck(0.82, 1650, 0.12, 0.022, 1.0, 0.12);
    } else if (cls === 'boltsniper') {
      // магазин туда-обратно, затем ручной затвор: вверх-назад-вперёд-вниз
      ck(0.08, 2300, 0.18, 0.025, 1.0, 0.15);
      sw(0.12, 0.14, 1300, 800, 0.055);
      clk(0.25, 1750, 0.11, 0.045);
      ck(0.3, 1400, 0.14, 0.04, 1.05, 0.2);
      th(0.31, 160, 0.1, 0.05);
      sw(0.43, 0.12, 850, 1400, 0.055);
      ck(0.5, 1100, 0.22, 0.045, 1.1, 0.5);
      clk(0.5, 1500, 0.11, 0.05);
      th(0.51, 135, 0.14, 0.055);
      ck(0.6, 2250, 0.22, 0.026, 1.0, 0.2);
      clk(0.6, 1500, 0.16, 0.06);
      sw(0.63, 0.07, 1100, 1900, 0.06, 1.4);
      clk(0.7, 1250, 0.2, 0.07);
      th(0.71, 130, 0.12, 0.055);
      clk(0.78, 1200, 0.19, 0.065);
      ck(0.79, 2400, 0.2, 0.026, 1.0, 0.2);
      clk(0.85, 1650, 0.13, 0.05);
      ck(0.86, 2800, 0.2, 0.026, 1.0, 0.18);
      ck(0.93, 1800, 0.11, 0.02, 1.0, 0.1);
    } else if (cls === 'pump') {
      // четыре патрона в трубку + прокачка цевья
      ck(0.09, 2200, 0.17, 0.028, 1.0, 0.16);
      const shells = [0.28, 0.4, 0.52, 0.62];
      for (let i = 0; i < shells.length; i++) {
        const f = shells[i];
        sw(f - 0.035, 0.09, 700, 1300, 0.055, 1.2);
        ck(f, 1400 + (i % 2) * 160, 0.2 - i * 0.015, 0.036, 0.95, 0.4);
        bp(f + 0.012, 1550 + Math.random() * 350, 0.075);
        th(f + 0.005, 150, 0.075, 0.045);
      }
      sw(0.73, 0.09, 1350, 900, 0.07, 1.3);
      clk(0.745, 1150, 0.2, 0.065);
      ck(0.75, 1700, 0.2, 0.035, 1.0, 0.3);
      sw(0.8, 0.07, 900, 1500, 0.065, 1.3);
      clk(0.81, 1000, 0.22, 0.07);
      ck(0.82, 2100, 0.24, 0.03, 1.0, 0.25);
      th(0.83, 140, 0.11, 0.05);
      ck(0.9, 2500, 0.12, 0.02, 1.0, 0.1);
    } else if (cls === 'double') {
      // раскрыть стволы, вытряхнуть гильзы, вставить два патрона, захлопнуть
      ck(0.2, 2250, 0.2, 0.028, 1.0, 0.18);
      sw(0.22, 0.13, 850, 500, 0.07, 1.0);
      clk(0.29, 1250, 0.2, 0.065);
      bp(0.32, 1500 + Math.random() * 200, 0.06);
      bp(0.36, 1650 + Math.random() * 200, 0.05);
      for (let i = 0; i < 2; i++) {
        const f = 0.43 + i * 0.075;
        sw(f - 0.03, 0.08, 700, 1300, 0.05, 1.2);
        ck(f, 1500, 0.19 - i * 0.015, 0.036, 0.95, 0.4);
        bp(f + 0.01, 1700 + Math.random() * 250, 0.08);
        th(f + 0.004, 160, 0.08, 0.045);
      }
      clk(0.64, 1100, 0.3, 0.085);
      ck(0.65, 1900, 0.28, 0.034, 1.05, 0.3);
      th(0.66, 120, 0.18, 0.07);
      ck(0.73, 2450, 0.15, 0.022, 1.0, 0.14);
      ck(0.88, 1800, 0.1, 0.02, 1.0, 0.1);
    } else if (cls === 'rpg') {
      // тяжёлая труба: защёлка, ракета входит в ствол, фиксатор, вскидка на плечо
      ck(0.08, 1700, 0.2, 0.034, 1.0, 0.2);
      sw(0.12, 0.16, 650, 520, 0.05, 0.9);
      sw(0.2, Math.min(0.34, T * 0.36), 450, 760, 0.09, 0.9);
      sw(0.26, Math.min(0.24, T * 0.32), 900, 1350, 0.045, 1.4);
      clk(0.38, 900, 0.13, 0.07);
      th(0.56, 92, 0.24, 0.1);
      clk(0.57, 760, 0.26, 0.09);
      ck(0.58, 1200, 0.24, 0.05, 1.1, 0.5);
      ck(0.65, 2100, 0.2, 0.03, 1.0, 0.2);
      sw(0.77, 0.09, 600, 900, 0.06, 1.0);
      th(0.81, 105, 0.16, 0.08);
      clk(0.84, 1250, 0.11, 0.055);
      ck(0.91, 1600, 0.12, 0.024, 1.0, 0.12);
    } else if (cls === 'lmg') {
      // тяжёлый короб/лента: вынуть, вставить, передёрнуть затвор
      ck(0.06, 2000, 0.22, 0.03, 1.0, 0.2);
      sw(0.1, Math.min(0.22, T * 0.1), 650, 380, 0.09, 0.9);
      clk(0.23, 900, 0.24, 0.085);
      ck(0.24, 1050, 0.22, 0.06, 1.1, 0.55);
      th(0.25, 105, 0.19, 0.075);
      clk(0.36, 1300, 0.1, 0.05);
      sw(0.45, Math.min(0.16, T * 0.08), 500, 800, 0.085, 0.9);
      clk(0.56, 820, 0.25, 0.085);
      ck(0.57, 1000, 0.22, 0.055, 1.1, 0.55);
      th(0.58, 96, 0.2, 0.075);
      sw(0.66, 0.1, 1500, 1100, 0.05, 1.3);
      ck(0.7, 2100, 0.26, 0.03, 1.0, 0.24);
      clk(0.7, 1400, 0.16, 0.065);
      sw(0.72, 0.08, 1300, 2000, 0.06, 1.4);
      clk(0.8, 1120, 0.24, 0.08);
      ck(0.81, 2500, 0.28, 0.03, 1.0, 0.26);
      th(0.82, 115, 0.17, 0.065);
      ck(0.88, 1700, 0.14, 0.025, 1.0, 0.12);
    } else if (cls === 'nade') {
      // граната без перезарядки — только лёгкий металлический звяк чеки
      ck(0.1, 3000, 0.1, 0.02, 1.0, 0.12);
      clk(0.18, 2800, 0.06, 0.04);
    } else {
      // ПП/АК/M4/булл-пап/самозарядные: магазин туда-обратно + затвор/кнопка
      const mf = MAG_FREQ[cls] || 1600;
      const strong = !!RACK_STRONG[cls];
      ck(0.07, 2500, 0.19, 0.024, 1.0, 0.16);
      sw(0.1, Math.min(0.18, T * 0.12), 1400, 780, 0.065, 1.2);
      clk(0.2, mf + 220, 0.11, 0.045);
      ck(0.22, mf, 0.16, 0.04, 1.05, 0.25);
      th(0.23, 150, 0.11, 0.05);
      sw(0.42, Math.min(0.15, T * 0.11), 850, 1450, 0.065, 1.1);
      if (cls === 'bullpup') ck(0.545, 2400, 0.18, 0.024, 1.0, 0.16);
      ck(0.54, 1050, 0.25, 0.05, 1.1, 0.55);
      clk(0.54, mf + 60, 0.12, 0.045);
      th(0.55, 125, 0.16, 0.06);
      ck(0.66, 2300, strong ? 0.26 : 0.2, 0.026, 1.0, 0.2);
      clk(0.66, strong ? mf * 0.95 : mf, strong ? 0.16 : 0.11, 0.05);
      sw(0.69, strong ? 0.075 : 0.055, 1500, 2100, strong ? 0.06 : 0.045, 1.4);
      ck(0.77, 2750, strong ? 0.28 : 0.22, 0.03, 1.0, 0.24);
      clk(0.77, strong ? 1120 : 1400, strong ? 0.2 : 0.14, 0.065);
      th(0.78, 120, 0.13, 0.05);
      ck(0.85, 1900, 0.12, 0.02, 1.0, 0.1);
    }
  }

  function empty() {
    if (!S.ready) return;
    const t = now();
    click(t, 3000, 0.24, 0.018, 0.1, 1.0, 0.2);
    click(t + 0.035, 1400, 0.12, 0.03, 0.1, 1.1, 0.12);
    thump(t + 0.002, 240, 0.05, 0.03, 0.1);
    metalClank(t + 0.008, 2300, 0.07, 0.04, 0.1);
  }

  // свист ножа: шумовой «фьюить» + тонкий металлический призвук
  function melee() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.9;
    const pan = panner(0.1);
    out.connect(pan);
    pan.connect(S.master);
    // 1) воздушный «вжух»: шум сквозь узкий bandpass вверх-вниз
    const n = noiseBurst(t, 0.2, 1.1);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(480, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 0.085);
    bp.frequency.exponentialRampToValueAtTime(900, t + 0.17);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.95, t + 0.055);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    n.connect(bp); bp.connect(ng); ng.connect(out);
    // 2) тонкий свист кромки
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1250, t + 0.02);
    o.frequency.exponentialRampToValueAtTime(2100, t + 0.09);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.17);
    const og = ctx.createGain();
    env(og, t + 0.02, 0.008, 0.15, 0.14);
    o.connect(og); og.connect(out);
    o.start(t); o.stop(t + 0.22);
    // 3) шелест рукава
    const n2 = noiseBurst(t, 0.12, 0.75);
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass'; bp2.frequency.value = 1100; bp2.Q.value = 0.7;
    const ng2 = ctx.createGain();
    env(ng2, t, 0.02, 0.1, 0.2);
    n2.connect(bp2); bp2.connect(ng2); ng2.connect(out);
    const rev = ctx.createGain(); rev.gain.value = S.wet * 0.35; out.connect(rev); rev.connect(S.revIn);
    release([out, pan, rev, bp, bp2, ng, og, ng2], 1);
  }

  // попадание ножом: глухой удар + короткий металлический звон
  function meleeHit() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.8;
    out.connect(S.master);
    // 1) глухой удар в тело
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.1);
    const og = ctx.createGain();
    env(og, t, 0.002, 0.14, 0.75);
    o.connect(og); og.connect(out);
    o.start(t); o.stop(t + 0.2);
    // 2) шлепок и разрыв ткани
    const n = noiseBurst(t, 0.12, 0.95);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass'; lp.Q.value = 0.9;
    lp.frequency.setValueAtTime(1500, t);
    lp.frequency.exponentialRampToValueAtTime(650, t + 0.1);
    const ng = ctx.createGain();
    env(ng, t, 0.0015, 0.1, 0.42);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    // 3) короткий призвук стали
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(2300 + Math.random() * 500, t);
    ring.frequency.exponentialRampToValueAtTime(1400, t + 0.2);
    const rg = ctx.createGain();
    env(rg, t, 0.002, 0.2, 0.07);
    ring.connect(rg); rg.connect(out);
    ring.start(t); ring.stop(t + 0.26);
    release([out], 0.8);
  }

  // достаём нож
  function knifeOut() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    // металл покидает ножны: шумовой свист вверх и звон кромки
    swish(t, 0.14, 600, 2600, 0.12, 0.12, 1.4);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(2100, t + 0.03);
    o.frequency.exponentialRampToValueAtTime(3300, t + 0.12);
    const og = ctx.createGain();
    env(og, t + 0.03, 0.01, 0.12, 0.035);
    const p = panner(0.12);
    o.connect(og); og.connect(p); p.connect(S.master);
    o.start(t + 0.03); o.stop(t + 0.2);
    release([p, og], 0.5);
    swish(t + 0.02, 0.12, 900, 700, 0.05, 0.12, 0.7);
    click(t + 0.15, 2300, 0.18, 0.03, 0.12, 1.0, 0.16);
  }
  const EQUIP_CLINK = {
    pistol: [2300, 0.12], revolver: [1650, 0.12], gl: [1250, 0.14], smg: [1900, 0.11],
    ak: [1620, 0.13], m4: [1720, 0.12], bullpup: [1560, 0.13], lmg: [1280, 0.15],
    boltsniper: [1500, 0.13], semisniper: [1540, 0.13], pump: [1240, 0.13],
    double: [1320, 0.12], autoshotgun: [1380, 0.12], rpg: [920, 0.16], nade: [2100, 0.1]
  };
  function switchWeapon(kind) {
    if (!S.ready) return;
    const t = now();
    swish(t, 0.16, 900, 1500, 0.07, 0.12, 1.0);
    swish(t + 0.01, 0.11, 480, 760, 0.04, 0.12, 0.8);
    if (!kind) {
      // совместимость: вызов без класса — как раньше
      click(t + 0.02, 1900, 0.2, 0.04, 0.12, 1.1, 0.22);
      click(t + 0.2, 2500, 0.18, 0.03, 0.12, 1.0, 0.14);
      return;
    }
    const cls = gunClass(kind);
    if (cls === 'melee') {
      knifeOut();
      return;
    }
    const ec = EQUIP_CLINK[cls] || EQUIP_CLINK.m4;
    click(t + 0.02, ec[0], 0.18, 0.032, 0.12, 1.05, 0.2);
    metalClank(t + 0.045, ec[0] * 0.94, 0.11, 0.055, 0.12);
    // характерный досыл у классов с затвором/помпой/барабаном
    if (cls === 'boltsniper' || cls === 'pump' || cls === 'double') {
      metalClank(t + 0.2, ec[0] * 1.08, 0.08, 0.05, 0.12);
      click(t + 0.21, ec[0] * 1.3, 0.13, 0.025, 0.12, 1.0, 0.14);
    } else if (cls === 'revolver' || cls === 'gl') {
      click(t + 0.14, ec[0] * 1.25, 0.14, 0.022, 0.12, 1.0, 0.12);
    } else {
      click(t + 0.16, ec[0] * 1.18, 0.12, 0.022, 0.12, 1.0, 0.12);
    }
  }

  // Осмотр оружия: лёгкие металлические щелчки в такт показу (VM_INSPECT_KEYS)
  function inspect(kind, dur) {
    if (!S.ready) return;
    const cls = gunClass(kind);
    if (!cls) return;
    const T = Math.max(0.5, Number(dur) > 0 ? Number(dur) : 1.9);
    const t = now();
    const at = function (f) { return t + T * f; };
    const ck = function (f, freq, p, len, ring, body) {
      click(at(f), freq, p * 1.4, len, 0.12, ring === undefined ? 1.0 : ring, body === undefined ? 0.2 : body);
    };
    const clk = function (f, freq, p, d) { metalClank(at(f), freq, p * 1.4, d, 0.12); };
    if (cls === 'melee') {
      // лёгкий взмах/игра лезвия при осмотре ножей
      swish(at(0.12), 0.2, 600, 1500, 0.1, 0.12, 1.2);
      if (kind === 'butterfly') {
        // звяканье ручки-защёлки при игре бабочкой
        swish(at(0.3), 0.14, 1200, 800, 0.09, 0.12, 1.4);
        click(at(0.34), 2500, 0.15, 0.02, 0.12, 1.0, 0.12);
        swish(at(0.52), 0.16, 800, 1400, 0.09, 0.12, 1.3);
        click(at(0.56), 2150, 0.12, 0.022, 0.12, 1.05, 0.14);
      } else if (kind === 'karambit') {
        swish(at(0.3), 0.2, 900, 1700, 0.09, 0.12, 1.5);
        click(at(0.42), 2600, 0.14, 0.02, 0.12, 1.0, 0.1);
      } else if (kind === 'claws') {
        swish(at(0.34), 0.16, 700, 1600, 0.09, 0.12, 1.4);
        click(at(0.5), 2300, 0.1, 0.02, 0.12, 1.0, 0.1);
      } else {
        swish(at(0.36), 0.2, 800, 1500, 0.09, 0.12, 1.3);
        click(at(0.5), 2400, 0.13, 0.02, 0.12, 1.0, 0.1);
      }
      return;
    }
    if (cls === 'nade') {
      ck(0.25, 2600, 0.12, 0.022, 1.0, 0.14);
      clk(0.42, 3100, 0.07, 0.04);
      ck(0.64, 2200, 0.09, 0.02, 1.0, 0.1);
      return;
    }
    if (cls === 'pistol') {
      swish(at(0.14), 0.16, 900, 1400, 0.04, 0.12, 1.0);
      ck(0.2, 2300, 0.11, 0.02, 1.0, 0.12);
      swish(at(0.36), 0.14, 1400, 900, 0.04, 0.12, 1.0);
      ck(0.42, 2100, 0.1, 0.02, 1.0, 0.12);
      ck(0.66, 2500, 0.19, 0.024, 1.0, 0.18);
      clk(0.66, 2100, 0.1, 0.045);
      swish(at(0.7), 0.05, 2300, 1300, 0.04, 0.12, 1.5);
      clk(0.75, 1900, 0.15, 0.055);
      ck(0.75, 2700, 0.16, 0.024, 1.0, 0.16);
      ck(0.84, 1800, 0.09, 0.02, 1.0, 0.1);
    } else if (cls === 'revolver' || cls === 'gl') {
      const heavy = cls === 'gl';
      swish(at(0.18), 0.3, 800, 1400, 0.04, 0.12, 1.1);
      for (let i = 0; i < 4; i++) {
        const f = 0.22 + i * 0.1;
        ck(f, heavy ? 1500 : 2100, heavy ? 0.15 : 0.12, 0.024, 1.0, 0.14);
        if (heavy && i % 2 === 0) clk(f + 0.01, 1200, 0.09, 0.045);
      }
      if (heavy) clk(0.68, 1350, 0.13, 0.055);
      else ck(0.68, 2400, 0.15, 0.024, 1.0, 0.16);
      ck(0.76, 1900, 0.09, 0.02, 1.0, 0.1);
    } else if (cls === 'boltsniper') {
      swish(at(0.2), 0.16, 800, 1200, 0.04, 0.12, 1.0);
      ck(0.42, 2200, 0.1, 0.022, 1.0, 0.12);
      ck(0.6, 2200, 0.18, 0.026, 1.0, 0.18);
      clk(0.6, 1500, 0.13, 0.055);
      swish(at(0.64), 0.06, 1100, 1900, 0.05, 0.12, 1.4);
      clk(0.7, 1250, 0.17, 0.065);
      clk(0.78, 1200, 0.16, 0.06);
      ck(0.79, 2400, 0.17, 0.024, 1.0, 0.18);
      clk(0.85, 1650, 0.11, 0.05);
      ck(0.86, 2800, 0.16, 0.024, 1.0, 0.16);
    } else if (cls === 'pump') {
      swish(at(0.2), 0.14, 850, 1250, 0.04, 0.12, 1.0);
      ck(0.36, 2200, 0.11, 0.022, 1.0, 0.12);
      swish(at(0.46), 0.09, 1300, 900, 0.06, 0.12, 1.3);
      clk(0.48, 1150, 0.16, 0.06);
      ck(0.49, 1700, 0.17, 0.03, 1.0, 0.24);
      swish(at(0.6), 0.07, 900, 1500, 0.055, 0.12, 1.3);
      clk(0.66, 1000, 0.18, 0.065);
      ck(0.67, 2100, 0.2, 0.028, 1.0, 0.2);
      ck(0.78, 2400, 0.1, 0.02, 1.0, 0.1);
    } else if (cls === 'double') {
      swish(at(0.16), 0.14, 900, 1400, 0.04, 0.12, 1.0);
      ck(0.3, 2200, 0.16, 0.026, 1.0, 0.16);
      clk(0.31, 1300, 0.1, 0.05);
      swish(at(0.34), 0.08, 800, 600, 0.045, 0.12, 1.0);
      clk(0.56, 1150, 0.16, 0.06);
      ck(0.57, 1900, 0.17, 0.028, 1.0, 0.22);
      ck(0.66, 2400, 0.09, 0.02, 1.0, 0.1);
    } else if (cls === 'rpg') {
      swish(at(0.14), 0.18, 600, 900, 0.045, 0.12, 0.9);
      clk(0.34, 1150, 0.14, 0.06);
      ck(0.36, 1700, 0.14, 0.028, 1.0, 0.2);
      swish(at(0.46), 0.16, 500, 750, 0.045, 0.12, 0.9);
      clk(0.56, 950, 0.13, 0.06);
      ck(0.58, 2000, 0.12, 0.024, 1.0, 0.16);
      ck(0.76, 1600, 0.09, 0.02, 1.0, 0.1);
    } else {
      // ПП/АК/M4/булл-пап/пулемёты/самозарядные
      const strong = cls === 'ak' || cls === 'lmg' || cls === 'bullpup' || cls === 'smg';
      swish(at(0.16), 0.16, 850, 1250, 0.04, 0.12, 1.0);
      ck(0.36, 2100, 0.1, 0.022, 1.0, 0.12);
      swish(at(0.48), 0.12, 1200, 950, 0.04, 0.12, 1.0);
      ck(0.58, 1700, 0.09, 0.022, 1.0, 0.12);
      ck(0.66, 2300, strong ? 0.2 : 0.15, 0.026, 1.0, 0.18);
      clk(0.66, strong ? 1500 : 1700, strong ? 0.13 : 0.09, 0.055);
      if (strong) swish(at(0.69), 0.07, 1500, 2100, 0.05, 0.12, 1.4);
      clk(0.77, strong ? 1120 : 1450, strong ? 0.17 : 0.12, 0.06);
      ck(0.78, 2600, strong ? 0.2 : 0.15, 0.026, 1.0, 0.18);
      ck(0.86, 1900, 0.09, 0.02, 1.0, 0.1);
    }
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
    const rnd = function (a, b) { return a + Math.random() * (b - a); };

    if (kind === 'metal') {
      // 1) резкий удар пули по металлу
      {
        const n = noiseBurst(t, 0.08, rnd(1.0, 1.6));
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = rnd(2400, 4200); bp.Q.value = 3.2;
        const g = ctx.createGain();
        env(g, t, 0.0008, 0.09, 0.75);
        n.connect(bp); bp.connect(g); g.connect(out);
      }
      // 2) звон: несколько негармонических мод
      const f1 = rnd(1700, 2900);
      [[1, 0.14, 0.22], [1.58, 0.075, 0.14], [2.37, 0.04, 0.09]].forEach(function (md, i) {
        const o = ctx.createOscillator();
        o.type = i === 0 ? 'sine' : 'triangle';
        o.frequency.setValueAtTime(f1 * md[0], t);
        o.frequency.exponentialRampToValueAtTime(f1 * md[0] * 0.96, t + md[2]);
        const og = ctx.createGain();
        env(og, t, 0.001, md[2], md[1]);
        o.connect(og); og.connect(out);
        o.start(t); o.stop(t + md[2] + 0.08);
      });
      // 3) рикошет: короткий свист уходящего тона
      if (Math.random() < 0.38) {
        const rt = t + rnd(0.02, 0.05);
        const r = ctx.createOscillator();
        r.type = 'sine';
        const f0 = rnd(2800, 3900);
        r.frequency.setValueAtTime(f0, rt);
        r.frequency.exponentialRampToValueAtTime(f0 * 0.58, rt + 0.14);
        r.frequency.exponentialRampToValueAtTime(f0 * 0.34, rt + 0.3);
        const rg = ctx.createGain();
        rg.gain.setValueAtTime(0.0001, rt);
        rg.gain.exponentialRampToValueAtTime(0.05, rt + 0.01);
        rg.gain.exponentialRampToValueAtTime(0.0001, rt + 0.3);
        r.connect(rg); rg.connect(out);
        r.start(rt); r.stop(rt + 0.36);
      }
    } else if (kind === 'wood') {
      // треск дерева: щелчок и резонанс доски
      {
        const n = noiseBurst(t, 0.07, rnd(0.95, 1.35));
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = rnd(850, 1500); bp.Q.value = 1.3;
        const g = ctx.createGain();
        env(g, t, 0.001, 0.06, 0.8);
        n.connect(bp); bp.connect(g); g.connect(out);
      }
      {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(rnd(210, 330), t);
        o.frequency.exponentialRampToValueAtTime(100, t + 0.08);
        const og = ctx.createGain();
        env(og, t, 0.001, 0.09, 0.38);
        o.connect(og); og.connect(out);
        o.start(t); o.stop(t + 0.14);
      }
      const cn = noiseBurst(t + 0.025, 0.065, rnd(1.3, 1.8));
      const cf = ctx.createBiquadFilter();
      cf.type = 'highpass'; cf.frequency.value = 2600;
      const cg = ctx.createGain();
      env(cg, t + 0.025, 0.002, 0.06, 0.16);
      cn.connect(cf); cf.connect(cg); cg.connect(out);
    } else if (kind === 'soft') {
      // мешковина/песок: глухой шлепок и осыпающийся песок
      {
        const n = noiseBurst(t, 0.11, 0.72);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = rnd(620, 900);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.62, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
        n.connect(lp); lp.connect(g); g.connect(out);
      }
      {
        const n2 = noiseBurst(t + 0.03, 0.16, 1.25);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = rnd(2000, 2900); bp.Q.value = 0.7;
        const g2 = ctx.createGain();
        env(g2, t + 0.03, 0.02, 0.15, 0.12);
        n2.connect(bp); bp.connect(g2); g2.connect(out);
      }
    } else {
      // бетон/штукатурка: резкий треск, пыль и крошка
      {
        const n = noiseBurst(t, 0.075, rnd(1.05, 1.55));
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = rnd(1300, 2400); bp.Q.value = 1.15;
        const g = ctx.createGain();
        env(g, t, 0.0008, 0.055, 0.78);
        n.connect(bp); bp.connect(g); g.connect(out);
      }
      {
        const n = noiseBurst(t + 0.015, 0.16, 1.5);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass'; hp.frequency.value = 3200;
        const g = ctx.createGain();
        env(g, t + 0.015, 0.012, 0.15, 0.17);
        n.connect(hp); hp.connect(g); g.connect(out);
      }
      if (Math.random() < 0.5) {
        const bt = t + rnd(0.04, 0.09);
        const bn = noiseBurst(bt, 0.05, rnd(1.4, 2.0));
        const bf = ctx.createBiquadFilter();
        bf.type = 'bandpass'; bf.frequency.value = rnd(1800, 3600); bf.Q.value = 2.2;
        const bg = ctx.createGain();
        env(bg, bt, 0.001, 0.04, 0.12);
        bn.connect(bf); bf.connect(bg); bg.connect(out);
      }
    }
    release([out, p, rev], 1.2 + Math.min(dist / SPEED_OF_SOUND, 0.25));
  }

  function whizz(pan) {
    if (!S.ready) return;
    if (!canPlay(12)) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.6;
    const p = panner(pan);
    out.connect(p); p.connect(S.master);
    // свист пролетающей пули: тон проходит вверх и резко вниз (эффект Доплера)
    const n = noiseBurst(t, 0.26, 1.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 4.2;
    bp.frequency.setValueAtTime(2600, t);
    bp.frequency.exponentialRampToValueAtTime(5200, t + 0.045);
    bp.frequency.exponentialRampToValueAtTime(700, t + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    n.connect(bp); bp.connect(g); g.connect(out);
    // короткий хлопок разрыва воздуха
    const c = noiseBurst(t + 0.012, 0.014, 1.9);
    const chp = ctx.createBiquadFilter();
    chp.type = 'highpass'; chp.frequency.value = 3400;
    const cg = ctx.createGain();
    env(cg, t + 0.012, 0.0006, 0.012, 0.32);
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
    out.gain.value = 0.6;
    out.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.12; out.connect(rev); rev.connect(S.revIn);
    // глухой удар в грудь
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.16);
    const g = ctx.createGain();
    env(g, t, 0.002, 0.2, 1);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.24);
    // шум удара
    const n = noiseBurst(t, 0.16, 0.65);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, t);
    lp.frequency.exponentialRampToValueAtTime(300, t + 0.15);
    const ng = ctx.createGain();
    env(ng, t, 0.002, 0.14, 0.42);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    // короткий звон в ушах от удара
    const ring = ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(3200, t + 0.01);
    ring.frequency.exponentialRampToValueAtTime(2700, t + 0.25);
    const rg = ctx.createGain();
    env(rg, t + 0.01, 0.02, 0.28, 0.045);
    ring.connect(rg); rg.connect(out);
    ring.start(t + 0.01); ring.stop(t + 0.35);
    release([out, rev, ng, rg], 1);
  }

  function death() {
    if (!S.ready) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 0.65;
    out.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.32; out.connect(rev); rev.connect(S.revIn);
    // тяжёлый удар и сползание
    const th = ctx.createOscillator();
    th.type = 'sine';
    th.frequency.setValueAtTime(120, t);
    th.frequency.exponentialRampToValueAtTime(36, t + 0.5);
    const thg = ctx.createGain();
    env(thg, t, 0.004, 0.55, 0.9);
    th.connect(thg); thg.connect(out);
    th.start(t); th.stop(t + 0.65);
    [220, 165, 110].forEach(function (f, i) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + i * 0.09);
      o.frequency.exponentialRampToValueAtTime(f * 0.5, t + i * 0.09 + 0.55);
      const g = ctx.createGain();
      env(g, t + i * 0.09, 0.004, 0.6, 0.3);
      o.connect(g); g.connect(out);
      o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.72);
    });
    const n = noiseBurst(t, 0.7, 0.55);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + 0.65);
    const ng = ctx.createGain();
    env(ng, t, 0.02, 0.66, 0.25);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    release([out, rev, ng], 1.7);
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
    if (!canPlay(8)) return;
    const ctx = S.ctx, t = now();
    const out = ctx.createGain();
    out.gain.value = 1.0;
    out.connect(S.master);
    const rev = ctx.createGain(); rev.gain.value = 0.75; out.connect(rev); rev.connect(S.revIn);
    if (!S.clipCurve) S.clipCurve = softClip(2.2);
    const sat = ctx.createWaveShaper();
    sat.curve = S.clipCurve;
    sat.connect(out);

    // 0) резкий стартовый хлопок
    {
      const n = noiseBurst(t, 0.05, 1.3);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 1800;
      const g = ctx.createGain();
      env(g, t, 0.0008, 0.045, 1.15);
      n.connect(hp); hp.connect(g); g.connect(out);
    }
    // 1) основной взрывной фронт: шум сквозь быстро закрывающийся lowpass
    {
      const n = noiseBurst(t, 1.0, 0.75);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 0.8;
      lp.frequency.setValueAtTime(5200, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + 0.8);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1.35, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      n.connect(lp); lp.connect(g); g.connect(sat);
    }
    // 2) низкий саб с искажением: удар «в грудь»
    {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(95, t);
      o.frequency.exponentialRampToValueAtTime(24, t + 1.1);
      const g = ctx.createGain();
      env(g, t, 0.004, 1.15, 0.95);
      o.connect(g); g.connect(sat);
      o.start(t); o.stop(t + 1.25);
    }
    // 3) раскатистый грохот
    {
      const n = noiseBurst(t + 0.015, 1.8, 0.42);
      const bp = ctx.createBiquadFilter();
      bp.type = 'lowpass'; bp.Q.value = 0.7;
      bp.frequency.setValueAtTime(900, t);
      bp.frequency.exponentialRampToValueAtTime(90, t + 1.5);
      const g = ctx.createGain();
      env(g, t + 0.015, 0.03, 1.7, 0.6);
      n.connect(bp); bp.connect(g); g.connect(out);
    }
    // 4) ранние отражения от зданий: два запаздывающих приглушённых удара
    [0.045, 0.11].forEach(function (d, i) {
      const rn = noiseBurst(t + d, 0.35, 0.4);
      const rf = ctx.createBiquadFilter();
      rf.type = 'lowpass'; rf.frequency.value = 520 - i * 180;
      const rg = ctx.createGain();
      env(rg, t + d, 0.008, 0.34, 0.28 - i * 0.08);
      rn.connect(rf); rf.connect(rg); rg.connect(out);
    });
    // 5) обломки и камешки: серия щелчков/шлепков с разлётом по панораме
    const bits = 12 + Math.floor(Math.random() * 8);
    for (let i = 0; i < bits; i++) {
      const bt = t + 0.07 + Math.random() * 1.0;
      const bn = noiseBurst(bt, 0.05 + Math.random() * 0.08, 0.8 + Math.random() * 1.1);
      const bf = ctx.createBiquadFilter();
      bf.type = 'bandpass';
      bf.frequency.value = 500 + Math.random() * 3000;
      bf.Q.value = 1.0 + Math.random() * 2.4;
      const bg = ctx.createGain();
      env(bg, bt, 0.002, 0.04 + Math.random() * 0.08, 0.05 + Math.random() * 0.12);
      const bp = panner((Math.random() - 0.5) * 1.2);
      bn.connect(bf); bf.connect(bg); bg.connect(bp); bp.connect(out);
    }
    // 6) долгий дымный хвост
    {
      const tail = noiseBurst(t + 0.06, 2.2, 0.5);
      const tf = ctx.createBiquadFilter();
      tf.type = 'lowpass';
      tf.frequency.setValueAtTime(1600, t);
      tf.frequency.exponentialRampToValueAtTime(120, t + 2.0);
      const tg = ctx.createGain();
      env(tg, t + 0.06, 0.04, 1.9, 0.35);
      tail.connect(tf); tf.connect(tg); tg.connect(out);
    }
    release([out, rev, sat], 5);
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
    init, resume, shot, footstep, reload, empty, switchWeapon, inspect, hitmarker, ring,
    impact, whizz, hurt, heartbeat, death, killConfirmed, spawn, ui, buy, scopeIn, bombBeep, bombExplode, bombTick, ambient, setSpace, setVolume, melee, meleeHit, knifeOut,
    get ctx() { return S.ctx; },
    get space() { return S.space; }
  };
})();
