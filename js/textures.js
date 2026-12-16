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

  function blotches(ctx, w, h, count, colors, rmin, rmax, alpha) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * w, y = rnd() * h, r = rr(rmin, rmax);
      ctx.globalAlpha = alpha * rr(0.35, 1);
      ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * rr(0.6, 1.4), rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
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
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#c2a879'; x.fillRect(0, 0, S, S);
    blotches(x, S, S, 90, ['#b39a6c', '#cdb488', '#a98f64', '#d6bf94'], 18, 80, 0.5);
    // гравий
    for (let i = 0; i < 2600; i++) {
      const g = Math.floor(rr(120, 210));
      x.fillStyle = 'rgba(' + g + ',' + Math.floor(g * .93) + ',' + Math.floor(g * .78) + ',' + rr(.15, .6) + ')';
      const s = rr(.8, 2.6);
      x.fillRect(rnd() * S, rnd() * S, s, s);
    }
    // следы шин / борозды
    x.globalAlpha = .07; x.strokeStyle = '#5a4a32';
    for (let i = 0; i < 8; i++) {
      x.lineWidth = rr(2, 7);
      x.beginPath();
      const y0 = rnd() * S;
      x.moveTo(0, y0);
      x.bezierCurveTo(S * .3, y0 + rr(-40, 40), S * .7, y0 + rr(-40, 40), S, y0 + rr(-25, 25));
      x.stroke();
    }
    x.globalAlpha = 1;
    grain(x, S, S, 5000, .1);
    return c;
  }

  // ---------------- песчаник (стены) ----------------
  function drawBrick() {
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#8a7a5e'; x.fillRect(0, 0, S, S); // раствор
    const bw = 128, bh = 42, gap = 4;
    for (let row = 0, y = 0; y < S; row++, y += bh + gap) {
      const off = (row % 2) * (bw / 2);
      for (let bx = -bw; bx < S + bw; bx += bw + gap) {
        const base = rr(-14, 14);
        const r = 186 + base, g = 158 + base * .9, b = 118 + base * .7;
        x.fillStyle = 'rgb(' + Math.floor(r) + ',' + Math.floor(g) + ',' + Math.floor(b) + ')';
        x.fillRect(bx + off, y, bw, bh);
        // верхняя подсветка и нижняя тень
        x.fillStyle = 'rgba(255,245,220,.13)';
        x.fillRect(bx + off, y, bw, 2.5);
        x.fillStyle = 'rgba(40,28,16,.22)';
        x.fillRect(bx + off, y + bh - 3, bw, 3);
        // сколы
        for (let k = 0; k < 5; k++) {
          x.fillStyle = 'rgba(90,72,48,' + rr(.05, .22) + ')';
          x.beginPath();
          x.arc(bx + off + rnd() * bw, y + rnd() * bh, rr(1, 6), 0, 6.283);
          x.fill();
        }
      }
    }
    blotches(x, S, S, 40, ['#6b5a3e', '#a89071'], 20, 90, .12);
    grain(x, S, S, 4000, .12);
    return c;
  }

  // ---------------- штукатурка ----------------
  function drawPlaster() {
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#cfb991'; x.fillRect(0, 0, S, S);
    blotches(x, S, S, 70, ['#c2aa80', '#dcc9a4', '#b9a179', '#e3d3b1'], 30, 110, .45);
    cracks(x, S, S, 16, '#6a5637');
    // потёки
    for (let i = 0; i < 14; i++) {
      const gx = rnd() * S, gw = rr(3, 14), gh = rr(40, 180);
      const grd = x.createLinearGradient(0, 0, 0, gh);
      grd.addColorStop(0, 'rgba(90,74,50,.22)');
      grd.addColorStop(1, 'rgba(90,74,50,0)');
      x.fillStyle = grd;
      x.fillRect(gx, rnd() * S * .5, gw, gh);
    }
    grain(x, S, S, 4200, .1);
    return c;
  }

  // ---------------- бетон ----------------
  function drawConcrete() {
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#9a9891'; x.fillRect(0, 0, S, S);
    blotches(x, S, S, 90, ['#8b8982', '#a8a69f', '#7e7c76', '#b3b1a9'], 16, 90, .5);
    cracks(x, S, S, 22, '#4e4d48');
    // поры
    for (let i = 0; i < 900; i++) {
      x.fillStyle = 'rgba(60,60,56,' + rr(.05, .22) + ')';
      x.beginPath(); x.arc(rnd() * S, rnd() * S, rr(.6, 2.1), 0, 6.283); x.fill();
    }
    grain(x, S, S, 3000, .1);
    return c;
  }

  // ---------------- крашеный металл контейнера ----------------
  function drawMetal(base) {
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, S, S);
    // вертикальные рёбра
    for (let i = 0; i < S; i += 32) {
      const g = x.createLinearGradient(i, 0, i + 32, 0);
      g.addColorStop(0, 'rgba(0,0,0,.24)');
      g.addColorStop(.28, 'rgba(255,255,255,.10)');
      g.addColorStop(.6, 'rgba(255,255,255,.03)');
      g.addColorStop(1, 'rgba(0,0,0,.22)');
      x.fillStyle = g;
      x.fillRect(i, 0, 32, S);
    }
    // ржавчина
    for (let i = 0; i < 40; i++) {
      const px = rnd() * S, py = rnd() * S, r = rr(4, 26);
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(120,64,28,.55)');
      g.addColorStop(.6, 'rgba(96,52,24,.28)');
      g.addColorStop(1, 'rgba(96,52,24,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, r, 0, 6.283); x.fill();
    }
    // царапины
    for (let i = 0; i < 60; i++) {
      x.strokeStyle = 'rgba(255,255,255,' + rr(.03, .13) + ')';
      x.lineWidth = rr(.5, 1.6);
      x.beginPath();
      const sx = rnd() * S, sy = rnd() * S;
      x.moveTo(sx, sy);
      x.lineTo(sx + rr(-40, 40), sy + rr(-9, 9));
      x.stroke();
    }
    grain(x, S, S, 2600, .09);
    return c;
  }

  // ---------------- дерево (ящики) ----------------
  function drawWood() {
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#8a643c'; x.fillRect(0, 0, S, S);
    const ph = 64;
    for (let i = 0; i < S / ph; i++) {
      const y = i * ph, base = rr(-16, 16);
      x.fillStyle = 'rgb(' + Math.floor(150 + base) + ',' + Math.floor(108 + base * .8) + ',' + Math.floor(64 + base * .6) + ')';
      x.fillRect(0, y, S, ph - 2);
      // волокна
      for (let k = 0; k < 26; k++) {
        x.strokeStyle = 'rgba(70,44,20,' + rr(.05, .2) + ')';
        x.lineWidth = rr(.6, 2.2);
        x.beginPath();
        const gy = y + rnd() * ph;
        x.moveTo(0, gy);
        for (let sx = 0; sx <= S; sx += 64) x.lineTo(sx, gy + Math.sin(sx * .04 + k) * rr(1, 4));
        x.stroke();
      }
      x.fillStyle = 'rgba(30,18,8,.35)';
      x.fillRect(0, y + ph - 2, S, 2);
    }
    // гвозди
    for (let i = 0; i < 18; i++) {
      const nx = rnd() * S, ny = rnd() * S;
      x.fillStyle = 'rgba(40,36,32,.85)';
      x.beginPath(); x.arc(nx, ny, 2.2, 0, 6.283); x.fill();
    }
    blotches(x, S, S, 22, ['#5a3f22'], 16, 60, .2);
    grain(x, S, S, 2200, .08);
    return c;
  }

  // ---------------- мешковина (мешки с песком) ----------------
  function drawBurlap() {
    const S = 256, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#b6a077'; x.fillRect(0, 0, S, S);
    const step = 5;
    for (let i = 0; i < S; i += step) {
      x.fillStyle = 'rgba(90,74,50,.14)'; x.fillRect(i, 0, 2, S);
      x.fillStyle = 'rgba(255,240,210,.10)'; x.fillRect(0, i, S, 2);
    }
    blotches(x, S, S, 26, ['#9d8760', '#c8b389'], 10, 50, .35);
    grain(x, S, S, 3000, .12);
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
    const S = 512, c = cv(S, S), x = c.getContext('2d');
    x.fillStyle = '#8f8779'; x.fillRect(0, 0, S, S);
    const T = 128;
    for (let i = 0; i < S / T; i++) {
      for (let j = 0; j < S / T; j++) {
        const v = rr(-10, 10);
        x.fillStyle = 'rgb(' + Math.floor(143 + v) + ',' + Math.floor(135 + v) + ',' + Math.floor(121 + v) + ')';
        x.fillRect(i * T + 2, j * T + 2, T - 4, T - 4);
      }
    }
    x.strokeStyle = 'rgba(40,36,30,.35)'; x.lineWidth = 3;
    for (let i = 0; i <= S; i += T) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke();
      x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke();
    }
    blotches(x, S, S, 50, ['#6d6558', '#a49a89'], 14, 70, .3);
    cracks(x, S, S, 12, '#4a443a');
    grain(x, S, S, 3200, .1);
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
    fur: drawFur
  };

  function get(name) {
    if (!cache[name]) {
      const fn = drawers[name] || drawConcrete;
      cache[name] = makeTexture(fn(), 1, true);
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
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    sprites[name] = t;
    return t;
  }

  return { get, bump, normal, sprite, rnd, rr, setAnisotropy };
})();
