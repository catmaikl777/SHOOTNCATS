/* ============================================================
   SHOOT'N'CATS — процедурные текстуры
   Все изображения рисуются на canvas в рантайме: ассетов нет,
   внешних загрузок нет, работает офлайн.
   ============================================================ */
window.Tex = (function () {
  'use strict';

  const cache = {};
  const bumpCache = {};
  const normalCache = {};
  const roughCache = {};
  let anisotropy = 4;

  function setAnisotropy(n) {
    anisotropy = Math.max(1, n | 0);
    function apply(t) {
      if (!t) return;
      t.anisotropy = anisotropy;
      t.needsUpdate = true;
    }
    for (const k in cache) apply(cache[k]);
    for (const k in bumpCache) apply(bumpCache[k]);
    for (const k in normalCache) apply(normalCache[k]);
    for (const k in roughCache) apply(roughCache[k]);
    for (const k in sprites) apply(sprites[k]);
  }

  // ---- детерминированный ГПСЧ (чтобы карта выглядела одинаково) ----
  let seed = 20260810;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) & 0x7fffffff;
    return seed / 0x7fffffff;
  }
  function rr(a, b) { return a + (b - a) * rnd(); }

  function cv(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function grain(ctx, w, h, count, alpha, size) {
    for (let i = 0; i < count; i++) {
      const g = Math.floor(rr(0, 255));
      ctx.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + (alpha * rnd()).toFixed(3) + ')';
      const s = size ? rr(1, size) : 1;
      ctx.fillRect(rnd() * w, rnd() * h, s, s);
    }
  }

  // мягкие пятна: радиальный градиент вместо жёсткого круга, иначе
  // карта нормалей превращает края пятен в заметные «кольца»
  function blotches(ctx, w, h, count, colors, rmin, rmax, alpha) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * w, y = rnd() * h, r = rr(rmin, rmax);
      const col = colors[Math.floor(rnd() * colors.length)];
      ctx.globalAlpha = alpha * rr(0.35, 1);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * Math.PI);
      ctx.scale(1, rr(0.6, 1.4));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, col);
      g.addColorStop(0.55, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      // canvas интерполирует градиент в премультиплицированном виде,
      // поэтому переход к rgba(0,0,0,0) не темнит края пятна
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function cracks(ctx, w, h, count, color) {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      let x = rnd() * w, y = rnd() * h;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const seg = 3 + Math.floor(rnd() * 5);
      for (let s = 0; s < seg; s++) {
        x += rr(-22, 22); y += rr(-22, 22);
        ctx.lineTo(x, y);
      }
      ctx.lineWidth = rr(0.6, 1.8);
      ctx.globalAlpha = rr(0.15, 0.45);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---------------- земля / песок ----------------
  function drawSand() {
    const S = 1024, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#c2a879'; x.fillRect(0, 0, S, S);
    blotches(x, S, S, 220, ['#b39a6c', '#cdb488', '#a98f64', '#d6bf94', '#bfa678'], 30, 160, 0.5);
    // гравий
    for (let i = 0; i < 9500; i++) {
      const g = Math.floor(rr(120, 210));
      x.fillStyle = 'rgba(' + g + ',' + Math.floor(g * .93) + ',' + Math.floor(g * .78) + ',' + rr(.15, .6) + ')';
      const s = rr(1.2, 4.2);
      x.fillRect(rnd() * S, rnd() * S, s, s);
    }
    // мелкие камешки с тенью
    for (let i = 0; i < 420; i++) {
      const px = rnd() * S, py = rnd() * S, pr = rr(1.5, 4.5);
      x.fillStyle = 'rgba(70,56,38,.22)'; x.beginPath(); x.ellipse(px + 1.2, py + 1.6, pr, pr * .7, 0, 0, 6.283); x.fill();
      x.fillStyle = 'rgba(226,206,166,.5)'; x.beginPath(); x.ellipse(px, py, pr, pr * .7, rnd() * 3, 0, 6.283); x.fill();
    }
    // следы шин / борозды
    x.globalAlpha = .08; x.strokeStyle = '#5a4a32';
    for (let i = 0; i < 14; i++) {
      x.lineWidth = rr(2, 7);
      x.beginPath();
      const y0 = rnd() * S;
      x.moveTo(0, y0);
      x.bezierCurveTo(S * .3, y0 + rr(-40, 40), S * .7, y0 + rr(-40, 40), S, y0 + rr(-25, 25));
      x.stroke();
    }
    x.globalAlpha = 1;
    grain(x, S, S, 14000, .1);
    return c;
  }

  // ---------------- песчаник (стены) ----------------
  function drawBrick() {
    const S = 1024, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#6f624d'; x.fillRect(0, 0, S, S); // раствор
    // неоднородность раствора
    blotches(x, S, S, 160, ['#5c5140', '#85765e'], 8, 34, 0.28);
    const bw = 256, bh = 84, gap = 9;
    for (let row = 0, y = 0; y < S; row++, y += bh + gap) {
      const off = (row % 2) * (bw / 2);
      for (let bx = -bw; bx < S + bw; bx += bw + gap) {
        const base = rr(-22, 22);
        const r = 178 + base, g = 148 + base * .9, b = 108 + base * .7;
        x.fillStyle = 'rgb(' + Math.floor(r) + ',' + Math.floor(g) + ',' + Math.floor(b) + ')';
        x.fillRect(bx + off, y, bw, bh);
        // верхняя подсветка и нижняя тень
        x.fillStyle = 'rgba(255,245,220,.16)';
        x.fillRect(bx + off, y, bw, 5);
        x.fillStyle = 'rgba(40,28,16,.26)';
        x.fillRect(bx + off, y + bh - 6, bw, 6);
        // потёртости по краям кирпича
        x.fillStyle = 'rgba(60,44,28,.16)'; x.fillRect(bx + off, y, 3, bh); x.fillRect(bx + off + bw - 3, y, 3, bh);
        // сколы
        for (let k = 0; k < 12; k++) {
          x.fillStyle = 'rgba(90,72,48,' + rr(.05, .24) + ')';
          x.beginPath();
          x.arc(bx + off + rnd() * bw, y + rnd() * bh, rr(1.5, 11), 0, 6.283);
          x.fill();
        }
        // вертикальные потёки
        if (rnd() < 0.35) {
          const sx = bx + off + rnd() * bw, sw = rr(6, 20), sh = rr(24, bh);
          const sg = x.createLinearGradient(0, y, 0, y + sh);
          sg.addColorStop(0, 'rgba(52,40,26,.22)'); sg.addColorStop(1, 'rgba(52,40,26,0)');
          x.fillStyle = sg; x.fillRect(sx, y, sw, sh);
        }
      }
    }
    blotches(x, S, S, 110, ['#6b5a3e', '#a89071', '#d4c09a'], 30, 160, .14);
    grain(x, S, S, 12000, .12);
    return c;
  }

  // ---------------- штукатурка ----------------
  function drawPlaster() {
    const S = 1024, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#cfb991'; x.fillRect(0, 0, S, S);
    blotches(x, S, S, 190, ['#c2aa80', '#dcc9a4', '#b9a179', '#e3d3b1', '#cbb38a'], 50, 210, .45);
    cracks(x, S, S, 36, '#6a5637');
    // отслоения штукатурки
    for (let i = 0; i < 22; i++) {
      const px = rnd() * S, py = rnd() * S, rw = rr(18, 70), rh = rr(12, 46);
      x.save(); x.translate(px, py); x.rotate(rnd() * 6.28);
      x.fillStyle = 'rgba(112,94,68,.30)'; x.beginPath(); x.ellipse(0, 0, rw, rh, 0, 0, 6.283); x.fill();
      x.fillStyle = 'rgba(214,196,162,.28)'; x.beginPath(); x.ellipse(-rw * .14, -rh * .16, rw * .72, rh * .66, 0, 0, 6.283); x.fill();
      x.restore();
    }
    // потёки
    for (let i = 0; i < 28; i++) {
      const gx = rnd() * S, gw = rr(5, 24), gh = rr(70, 360);
      const grd = x.createLinearGradient(0, 0, 0, gh);
      grd.addColorStop(0, 'rgba(90,74,50,.22)');
      grd.addColorStop(1, 'rgba(90,74,50,0)');
      x.fillStyle = grd;
      x.fillRect(gx, rnd() * S * .5, gw, gh);
    }
    grain(x, S, S, 12000, .1);
    return c;
  }

  // ---------------- бетон ----------------
  function drawConcrete() {
    const S = 1024, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#9a9891'; x.fillRect(0, 0, S, S);
    blotches(x, S, S, 220, ['#8b8982', '#a8a69f', '#7e7c76', '#b3b1a9'], 28, 170, .5);
    // стыки опалубочных плит
    x.strokeStyle = 'rgba(55,54,50,.28)'; x.lineWidth = 3;
    for (let i = 0; i <= S; i += S / 2) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); }
    cracks(x, S, S, 44, '#4e4d48');
    // поры
    for (let i = 0; i < 3200; i++) {
      x.fillStyle = 'rgba(60,60,56,' + rr(.05, .22) + ')';
      x.beginPath(); x.arc(rnd() * S, rnd() * S, rr(1, 3.4), 0, 6.283); x.fill();
    }
    // подтёки ржавчины
    for (let i = 0; i < 16; i++) {
      const sx = rnd() * S, sy = rnd() * S, sw = rr(6, 22), sh = rr(60, 220);
      const sg = x.createLinearGradient(0, sy, 0, sy + sh);
      sg.addColorStop(0, 'rgba(122,72,34,.22)'); sg.addColorStop(1, 'rgba(122,72,34,0)');
      x.fillStyle = sg; x.fillRect(sx, sy, sw, sh);
    }
    grain(x, S, S, 9000, .1);
    return c;
  }

  // ---------------- крашеный металл контейнера ----------------
  function drawMetal(base) {
    const S = 1024, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, S, S);
    // вертикальные рёбра
    for (let i = 0; i < S; i += 64) {
      const g = x.createLinearGradient(i, 0, i + 64, 0);
      g.addColorStop(0, 'rgba(0,0,0,.24)');
      g.addColorStop(.28, 'rgba(255,255,255,.10)');
      g.addColorStop(.6, 'rgba(255,255,255,.03)');
      g.addColorStop(1, 'rgba(0,0,0,.22)');
      x.fillStyle = g;
      x.fillRect(i, 0, 64, S);
    }
    // облупившаяся краска и потёртости
    for (let i = 0; i < 46; i++) {
      const px = rnd() * S, py = rnd() * S, rw = rr(6, 34), rh = rr(2, 9);
      x.save(); x.translate(px, py); x.rotate(rr(-.25, .25));
      x.fillStyle = 'rgba(60,52,44,.2)'; x.beginPath(); x.ellipse(0, 0, rw, rh, 0, 0, 6.283); x.fill();
      x.fillStyle = 'rgba(210,190,160,.1)'; x.beginPath(); x.ellipse(-rw * .1, -rh * .18, rw * .7, rh * .55, 0, 0, 6.283); x.fill();
      x.restore();
    }
    // заклёпки по рёбрам
    for (let i = 32; i < S; i += 64) {
      for (let j = 48; j < S; j += 128) {
        x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.arc(i, j, 5, 0, 6.283); x.fill();
        x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.arc(i + 1.5, j + 2, 5, 0, 6.283); x.fill();
        x.fillStyle = 'rgba(190,170,140,.35)'; x.beginPath(); x.arc(i, j, 3.2, 0, 6.283); x.fill();
      }
    }
    // ржавчина
    for (let i = 0; i < 90; i++) {
      const px = rnd() * S, py = rnd() * S, r = rr(7, 52);
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(120,64,28,.55)');
      g.addColorStop(.6, 'rgba(96,52,24,.28)');
      g.addColorStop(1, 'rgba(96,52,24,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, r, 0, 6.283); x.fill();
    }
    // царапины
    for (let i = 0; i < 140; i++) {
      x.strokeStyle = 'rgba(255,255,255,' + rr(.03, .13) + ')';
      x.lineWidth = rr(.5, 1.6);
      x.beginPath();
      const sx = rnd() * S, sy = rnd() * S;
      x.moveTo(sx, sy);
      x.lineTo(sx + rr(-80, 80), sy + rr(-18, 18));
      x.stroke();
    }
    grain(x, S, S, 8000, .09);
    return c;
  }

  // ---------------- дерево (ящики) ----------------
  function drawWood() {
    const S = 1024, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#8a643c'; x.fillRect(0, 0, S, S);
    const ph = 128;
    for (let i = 0; i < S / ph; i++) {
      const y = i * ph, base = rr(-20, 20);
      x.fillStyle = 'rgb(' + Math.floor(148 + base) + ',' + Math.floor(106 + base * .8) + ',' + Math.floor(62 + base * .6) + ')';
      x.fillRect(0, y, S, ph - 4);
      // волокна
      for (let k = 0; k < 52; k++) {
        x.strokeStyle = 'rgba(70,44,20,' + rr(.05, .22) + ')';
        x.lineWidth = rr(1, 4);
        x.beginPath();
        const gy = y + rnd() * ph;
        x.moveTo(0, gy);
        for (let sx = 0; sx <= S; sx += 64) x.lineTo(sx, gy + Math.sin(sx * .04 + k) * rr(1, 4));
        x.stroke();
      }
      // сучки
      if (rnd() < 0.55) {
        const kx = rnd() * S, ky = y + rr(20, ph - 20), kr = rr(8, 20);
        for (let ring = 4; ring >= 1; ring--) {
          x.strokeStyle = 'rgba(62,38,16,' + (0.12 + ring * 0.05) + ')'; x.lineWidth = 2;
          x.beginPath(); x.ellipse(kx, ky, kr * ring / 4, kr * ring / 8, 0, 0, 6.283); x.stroke();
        }
        x.fillStyle = 'rgba(48,28,12,.55)'; x.beginPath(); x.ellipse(kx, ky, kr * .25, kr * .12, 0, 0, 6.283); x.fill();
      }
      x.fillStyle = 'rgba(30,18,8,.38)';
      x.fillRect(0, y + ph - 4, S, 4);
    }
    // гвозди
    for (let i = 0; i < 36; i++) {
      const nx = rnd() * S, ny = rnd() * S;
      x.fillStyle = 'rgba(40,36,32,.85)';
      x.beginPath(); x.arc(nx, ny, 4, 0, 6.283); x.fill();
      x.fillStyle = 'rgba(255,230,190,.18)'; x.beginPath(); x.arc(nx - 1, ny - 1, 1.6, 0, 6.283); x.fill();
    }
    blotches(x, S, S, 60, ['#5a3f22', '#a87848'], 30, 120, .22);
    grain(x, S, S, 7000, .08);
    return c;
  }

  // ---------------- мешковина (мешки с песком) ----------------
  function drawBurlap() {
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#b6a077'; x.fillRect(0, 0, S, S);
    const step = 9;
    for (let i = 0; i < S; i += step) {
      x.fillStyle = 'rgba(90,74,50,.17)'; x.fillRect(i, 0, 4, S);
      x.fillStyle = 'rgba(255,240,210,.12)'; x.fillRect(0, i, S, 4);
    }
    blotches(x, S, S, 70, ['#9d8760', '#c8b389', '#7d6a4a'], 20, 100, .35);
    grain(x, S, S, 9000, .12);
    return c;
  }

  // ---------------- тёмная сталь ----------------
  function drawSteel() {
    const S = 256, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#5b6066'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 220; i++) {
      x.strokeStyle = 'rgba(255,255,255,' + rr(.01, .07) + ')';
      x.lineWidth = rr(.5, 1.4);
      x.beginPath();
      const y = rnd() * S;
      x.moveTo(0, y); x.lineTo(S, y + rr(-3, 3));
      x.stroke();
    }
    blotches(x, S, S, 26, ['#43484e', '#6d7278', '#3a3f45'], 8, 42, .45);
    grain(x, S, S, 2200, .1);
    return c;
  }

  // ---------------- пол (внутри здания) ----------------
  function drawFloor() {
    const S = 1024, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#8f8779'; x.fillRect(0, 0, S, S);
    const T = 256;
    for (let i = 0; i < S / T; i++) {
      for (let j = 0; j < S / T; j++) {
        const v = rr(-10, 10);
        x.fillStyle = 'rgb(' + Math.floor(143 + v) + ',' + Math.floor(135 + v) + ',' + Math.floor(121 + v) + ')';
        x.fillRect(i * T + 4, j * T + 4, T - 8, T - 8);
        // лёгкие блики на плитке
        const lg = x.createLinearGradient(i * T, j * T, i * T + T, j * T + T);
        lg.addColorStop(0, 'rgba(255,255,255,.05)'); lg.addColorStop(.5, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,.07)');
        x.fillStyle = lg; x.fillRect(i * T + 4, j * T + 4, T - 8, T - 8);
      }
    }
    x.strokeStyle = 'rgba(40,36,30,.42)'; x.lineWidth = 6;
    for (let i = 0; i <= S; i += T) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke();
      x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke();
    }
    blotches(x, S, S, 140, ['#6d6558', '#a49a89', '#59534a'], 28, 150, .32);
    cracks(x, S, S, 28, '#4a443a');
    // потёртости и следы колёс
    for (let i = 0; i < 18; i++) {
      x.strokeStyle = 'rgba(30,28,25,' + rr(.04, .12) + ')'; x.lineWidth = rr(4, 16);
      x.beginPath(); x.moveTo(rnd() * S, rnd() * S); x.lineTo(rnd() * S, rnd() * S); x.stroke();
    }
    grain(x, S, S, 9000, .1);
    return c;
  }

  // ---------------- кошачья шерсть ----------------
  function drawFur() {
    const S = 256, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#e9e5dc'; x.fillRect(0, 0, S, S);
    // изотропное мелкое зерно: короткие штрихи в любую сторону,
    // чтобы не было продольных потёков при растяжении UV
    for (let i = 0; i < 11000; i++) {
      const px = rnd() * S, py = rnd() * S;
      const a = rnd() * 6.283;
      const len = rr(0.8, 2.4);
      const g = Math.floor(rr(140, 255));
      x.strokeStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + rr(0.05, 0.18).toFixed(3) + ')';
      x.lineWidth = rr(0.6, 1.2);
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
      x.stroke();
    }
    // едва заметные пятна ости
    for (let i = 0; i < 90; i++) {
      x.globalAlpha = rr(0.02, 0.05);
      x.fillStyle = i % 2 ? '#8f8b84' : '#ffffff';
      const r = rr(2, 7);
      x.beginPath();
      x.arc(rnd() * S, rnd() * S, r, 0, 6.283);
      x.fill();
    }
    x.globalAlpha = 1;
    return c;
  }

  // ---------------- вода (доки) ----------------
  function drawWater() {
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#0c1a2c'); g.addColorStop(.5, '#0a1424'); g.addColorStop(1, '#060d18');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 120; i++) {
      const y = rnd() * S, len = rr(30, 160), px = rnd() * S;
      x.strokeStyle = 'rgba(120,170,220,' + rr(.03, .13) + ')';
      x.lineWidth = rr(1, 3);
      x.beginPath();
      x.moveTo(px, y);
      x.bezierCurveTo(px + len * .3, y + rr(-8, 8), px + len * .7, y + rr(-8, 8), px + len, y);
      x.stroke();
    }
    blotches(x, S, S, 40, ['#0e2238', '#07101c'], 20, 90, .35);
    grain(x, S, S, 5000, .06);
    return c;
  }

  // ---------------- луч света (конусы ламп) ----------------
  function drawBeam() {
    const W = 64, H = 256, c = cv(W, H), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,.95)');
    g.addColorStop(.18, 'rgba(255,255,255,.62)');
    g.addColorStop(.55, 'rgba(255,255,255,.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 120; i++) {
      x.fillStyle = 'rgba(255,255,255,' + rr(.05, .25) + ')';
      x.fillRect(rnd() * W, rnd() * H, 1.2, 1.2);
    }
    return c;
  }

  // ---------------- спрайты ----------------
  function drawGlow() {
    const S = 128, c = cv(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S/2, S/2, 0, S/2, S/2, S/2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,250,235,0.75)');
    g.addColorStop(0.45, 'rgba(255,240,210,0.22)');
    g.addColorStop(1, 'rgba(255,235,200,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    return c;
  }
  function drawFlash() {
    const S = 128, c = cv(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,235,1)');
    g.addColorStop(.18, 'rgba(255,220,140,.95)');
    g.addColorStop(.45, 'rgba(255,150,50,.55)');
    g.addColorStop(1, 'rgba(255,90,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    // лучи
    x.translate(S / 2, S / 2);
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      x.rotate(Math.PI / 3);
      const gr = x.createLinearGradient(0, 0, S / 2, 0);
      gr.addColorStop(0, 'rgba(255,240,200,.85)');
      gr.addColorStop(1, 'rgba(255,150,40,0)');
      x.fillStyle = gr;
      x.beginPath();
      x.moveTo(0, -4); x.lineTo(S / 2, 0); x.lineTo(0, 4); x.closePath(); x.fill();
    }
    return c;
  }

  function drawSmoke() {
    const S = 128, c = cv(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,.55)');
    g.addColorStop(.45, 'rgba(255,255,255,.20)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    return c;
  }

  function drawHole() {
    const S = 128, c = cv(S, S), x = c.getContext('2d');
    x.clearRect(0, 0, S, S);
    // пыль вокруг
    const g = x.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(20,16,12,.95)');
    g.addColorStop(.35, 'rgba(30,24,18,.75)');
    g.addColorStop(.62, 'rgba(80,68,52,.35)');
    g.addColorStop(1, 'rgba(120,100,70,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(S / 2, S / 2, S / 2, 0, 6.283); x.fill();
    // рваный край
    x.fillStyle = 'rgba(10,8,6,.95)';
    x.beginPath();
    for (let a = 0; a < 6.283; a += .28) {
      const r = rr(9, 20);
      const px = S / 2 + Math.cos(a) * r, py = S / 2 + Math.sin(a) * r;
      if (a === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath(); x.fill();
    // трещины
    x.strokeStyle = 'rgba(25,20,15,.55)';
    for (let i = 0; i < 7; i++) {
      const a = rnd() * 6.283;
      x.lineWidth = rr(.8, 2);
      x.beginPath();
      x.moveTo(S / 2 + Math.cos(a) * 14, S / 2 + Math.sin(a) * 14);
      x.lineTo(S / 2 + Math.cos(a) * rr(26, 60), S / 2 + Math.sin(a) * rr(26, 60));
      x.stroke();
    }
    return c;
  }

  function drawSpark() {
    const S = 64, c = cv(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.3, 'rgba(255,215,140,.9)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    return c;
  }

  // ---------------- обёртки THREE ----------------
  function makeTexture(canvas, repeat, srgb) {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    if (repeat) t.repeat.set(repeat, repeat);
    return t;
  }

  const drawers = {
    sand: drawSand,
    brick: drawBrick,
    plaster: drawPlaster,
    concrete: drawConcrete,
    metalOrange: function () { return drawMetal('#b4622a'); },
    metalBlue: function () { return drawMetal('#3d6172'); },
    metalGreen: function () { return drawMetal('#4a5f43'); },
    wood: drawWood,
    burlap: drawBurlap,
    steel: drawSteel,
    floor: drawFloor,
    fur: drawFur,
    water: drawWater
  };

  // На телефонах держим поверхности в 512px: в 4 раза меньше видеопамяти
  // (диффуз + нормали + шероховатость), а на маленьком экране разницы не видно.
  const MOBILE = (function () {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    return /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(ua) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  })();
  const MAX_SURF = MOBILE ? 512 : 1024;
  function fitCanvas(c) {
    if (!c || c.width <= MAX_SURF) return c;
    const k = MAX_SURF / c.width;
    const o = cv(MAX_SURF, Math.max(1, Math.round(c.height * k)));
    const ox = o.getContext('2d');
    ox.imageSmoothingQuality = 'high';
    ox.drawImage(c, 0, 0, o.width, o.height);
    return o;
  }

  function get(name) {
    if (!cache[name]) {
      const fn = drawers[name] || drawConcrete;
      cache[name] = makeTexture(fitCanvas(fn()), 1, true);
    }
    return cache[name];
  }

  // карта высот для бампа строится из той же картинки, что и диффузная:
  // рельеф совпадает со швами кладки, досками и зерном, а не живёт сам по себе
  function heightCanvas(src) {
    const S = Math.max(1, src.width | 0);
    const c = cv(S, S), x = c.getContext('2d');
    x.drawImage(src, 0, 0, S, S);
    const img = x.getImageData(0, 0, S, S);
    const d = img.data;
    const lum = new Float32Array(S * S);
    let sum = 0;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const v = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
      lum[p] = v;
      sum += v;
    }
    const mean = sum / (S * S);
    let sq = 0;
    for (let p = 0; p < lum.length; p++) {
      const dv = lum[p] - mean;
      sq += dv * dv;
    }
    const sd = Math.sqrt(sq / lum.length) || 0.01;
    // лёгкое размытие 3×3 и запись в серый: без резких однопиксельных зубцов
    const out = x.createImageData(S, S);
    const od = out.data;
    for (let y = 0; y < S; y++) {
      for (let x2 = 0; x2 < S; x2++) {
        let acc = 0, cnt = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const yy = (y + dy + S) % S;
          for (let dx = -1; dx <= 1; dx++) {
            const xx = (x2 + dx + S) % S;
            acc += lum[yy * S + xx];
            cnt++;
          }
        }
        const v = acc / cnt;
        let h = 128 + ((v - mean) / sd) * 21;
        h = h < 0 ? 0 : h > 255 ? 255 : h;
        const i = (y * S + x2) * 4;
        od[i] = od[i + 1] = od[i + 2] = h;
        od[i + 3] = 255;
      }
    }
    x.putImageData(out, 0, 0);
    return c;
  }

  function bump(name) {
    if (!bumpCache[name]) {
      const base = get(name); // гарантируем, что диффузная текстура уже нарисована
      bumpCache[name] = makeTexture(heightCanvas(base.image), 1, false);
    }
    return bumpCache[name];
  }

  // нормальная карта (Sobel) из яркости диффуза: свет по швам и рельефу
  // играет по-настоящему объёмно, а не только «бампом» без направления
  function normalCanvas(src) {
    const S = Math.max(1, src.width | 0);
    const c = cv(S, S), x = c.getContext('2d');
    x.drawImage(src, 0, 0, S, S);
    const img = x.getImageData(0, 0, S, S);
    const d = img.data;
    const lum = new Float32Array(S * S);
    let sum = 0;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const v = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
      lum[p] = v;
      sum += v;
    }
    const mean = sum / (S * S);
    let sq = 0;
    for (let p = 0; p < lum.length; p++) {
      const dv = lum[p] - mean;
      sq += dv * dv;
    }
    const sd = Math.sqrt(sq / lum.length) || 0.01;
    // нормализуем высоту и чуть сглаживаем, чтобы не было однопиксельного шума
    const h = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      const yy = (y + S) % S;
      for (let x2 = 0; x2 < S; x2++) {
        const xx = (x2 + S) % S;
        const v = (lum[yy * S + xx] + lum[yy * S + ((x2 + 1) % S)] +
          lum[yy * S + ((x2 - 1 + S) % S)] + lum[((y + 1) % S) * S + xx] +
          lum[((y - 1 + S) % S) * S + xx]) / 5;
        h[y * S + x2] = (v - mean) / sd;
      }
    }
    const out = x.createImageData(S, S);
    const od = out.data;
    const strength = 1.35;
    for (let y = 0; y < S; y++) {
      const y0 = (y - 1 + S) % S, y1 = (y + 1) % S;
      for (let x2 = 0; x2 < S; x2++) {
        const x0 = (x2 - 1 + S) % S, x1 = (x2 + 1) % S;
        const dx = (h[y * S + x1] - h[y * S + x0]) * strength;
        const dy = (h[y1 * S + x2] - h[y0 * S + x2]) * strength;
        let nx = -dx, ny = dy, nz = 1.0;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= len; ny /= len; nz /= len;
        const i = (y * S + x2) * 4;
        od[i] = Math.round((nx * 0.5 + 0.5) * 255);
        od[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        od[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        od[i + 3] = 255;
      }
    }
    x.putImageData(out, 0, 0);
    return c;
  }

  function normal(name) {
    if (!normalCache[name]) {
      const base = get(name);
      const t = makeTexture(normalCanvas(base.image), 1, false);
      t.colorSpace = THREE.NoColorSpace;
      normalCache[name] = t;
    }
    return normalCache[name];
  }

  function drawShadow() {
    const S = 128, c = cv(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, S * 0.08, S / 2, S / 2, S * 0.5);
    g.addColorStop(0, 'rgba(0,0,0,.62)');
    g.addColorStop(.55, 'rgba(0,0,0,.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
    return c;
  }

  function drawLightPool() {
    const S = 128, c = cv(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,.65)');
    g.addColorStop(.5, 'rgba(255,255,255,.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, S, S);
    return c;
  }

  const sprites = {};
  function sprite(name) {
    if (sprites[name]) return sprites[name];
    let c;
    if (name === 'flash') c = drawFlash();
    else if (name === 'smoke') c = drawSmoke();
    else if (name === 'hole') c = drawHole();
    else if (name === 'spark') c = drawSpark();
    else if (name === 'glow') c = drawGlow();
    else if (name === 'shadow') c = drawShadow();
    else if (name === 'lightpool') c = drawLightPool();
    else if (name === 'beam') c = drawBeam();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    sprites[name] = t;
    return t;
  }

  // карта шероховатости: грязные/тёмные участки матовее, чистые — глаже.
  function roughCanvas(src, base) {
    const S = Math.max(1, src.width | 0), H = Math.max(1, src.height | 0);
    const c = cv(S, H), x = c.getContext('2d');
    x.drawImage(src, 0, 0, S, H);
    const img = x.getImageData(0, 0, S, H);
    const d = img.data;
    const b = base === undefined ? 0.86 : base;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
      let r = b + (0.52 - lum) * 0.30;
      r = r < 0.2 ? 0.2 : r > 1 ? 1 : r;
      const v = Math.round(r * 255);
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  function rough(name, base) {
    const key = name + ':' + (base === undefined ? '' : base);
    if (!roughCache[key]) {
      const t = makeTexture(roughCanvas(get(name).image, base), 1, false);
      t.colorSpace = THREE.NoColorSpace;
      roughCache[key] = t;
    }
    return roughCache[key];
  }

  return { get, bump, normal, rough, sprite, rnd, rr, setAnisotropy };
})();
