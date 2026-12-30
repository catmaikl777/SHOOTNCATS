/* Генератор иконок SHOOT'N'CATS без внешних библиотек.
   Рисует символическую морду кота: тёмный фон, оранжевая голова с ушами,
   тёмные глаза, светлая мордочка и нос. Используется для PWA-иконок и APK. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function png(w, h, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- математика/цвет ----------
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function mix(a, b, t) { t = clamp01(t); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function inEllipse(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}
function inTri(x, y, ax, ay, bx, by, cx, cy) {
  const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by);
  const d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy);
  const d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}
function segDist2(x, y, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = x - ax, wy = y - ay;
  const len2 = vx * vx + vy * vy;
  let t = len2 ? (wx * vx + wy * vy) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const px = ax + vx * t - x, py = ay + vy * t - y;
  return px * px + py * py;
}
function nearSeg(x, y, ax, ay, bx, by, r) { return segDist2(x, y, ax, ay, bx, by) <= r * r; }
function inRoundedRect(x, y, half, r) {
  const qx = Math.abs(x) - half + r, qy = Math.abs(y) - half + r;
  const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  return d <= 0;
}

// ---------- фон ----------
function bgColor(u, v) {
  const d = Math.hypot(u * 0.95, (v + 0.15) * 0.9);
  let c = mix([34, 48, 64], [8, 12, 17], clamp01(d / 1.25));
  const glow = Math.max(0, 1 - Math.hypot(u, v - 0.02) / 0.98);
  c = mix(c, [255, 157, 46], clamp01(glow * glow * 0.17));
  return c;
}

// ---------- морда кота (локальные координаты: центр ~0,0) ----------
const ORANGE_TOP = [255, 185, 86];
const ORANGE_BOTTOM = [236, 121, 18];
const EAR_INNER = [176, 82, 14];
const MUZZLE = [255, 226, 184];
const INK = [15, 20, 27];

function catPixel(x, y) {
  const head = inEllipse(x, y, 0, 0.10, 0.60, 0.50) || inEllipse(x, y, 0, 0.18, 0.58, 0.43);
  const earL = inTri(x, y, -0.55, -0.10, -0.47, -0.93, -0.05, -0.35);
  const earR = inTri(x, y, 0.55, -0.10, 0.47, -0.93, 0.05, -0.35);
  if (!(head || earL || earR)) return null;

  // оранжевая голова с лёгким градиентом сверху вниз
  const t = clamp01((y + 0.95) / 1.7);
  let col = mix(ORANGE_TOP, ORANGE_BOTTOM, t);

  // тёмные внутренние треугольники ушей
  if (inTri(x, y, -0.46, -0.27, -0.435, -0.74, -0.185, -0.38) ||
      inTri(x, y, 0.46, -0.27, 0.435, -0.74, 0.185, -0.38)) {
    col = EAR_INNER;
  }

  // светлая мордочка
  if (inEllipse(x, y, 0, 0.335, 0.27, 0.19)) col = MUZZLE;

  // глаза
  if (inEllipse(x, y, -0.245, 0.02, 0.105, 0.155) ||
      inEllipse(x, y, 0.245, 0.02, 0.105, 0.155)) {
    col = INK;
  }
  // блики в глазах
  if (inEllipse(x, y, -0.278, -0.035, 0.032, 0.043) ||
      inEllipse(x, y, 0.212, -0.035, 0.032, 0.043)) {
    col = [255, 244, 220];
  }

  // нос (треугольник с мягкой верхушкой)
  if (inTri(x, y, -0.09, 0.24, 0.09, 0.24, 0, 0.35) ||
      inEllipse(x, y, -0.045, 0.245, 0.05, 0.04) ||
      inEllipse(x, y, 0.045, 0.245, 0.05, 0.04)) {
    col = [24, 18, 16];
  }
  // рот: короткие линии от носа
  if (nearSeg(x, y, 0, 0.35, 0, 0.405, 0.016) ||
      nearSeg(x, y, 0, 0.405, -0.115, 0.45, 0.016) ||
      nearSeg(x, y, 0, 0.405, 0.115, 0.45, 0.016)) {
    col = [24, 18, 16];
  }
  return [col[0], col[1], col[2], 1];
}

// ---------- сэмплеры ----------
function sampleBackdrop(u, v, shape) {
  if (shape === 'full') return [0, 0, 0, 0]; // будет заменено фоном
  if (shape === 'round') {
    if (u * u + v * v > 0.985 * 0.985) return null;
    return [0, 0, 0, 0];
  }
  if (shape === 'rounded') {
    if (!inRoundedRect(u, v, 0.985, 0.38)) return null;
    return [0, 0, 0, 0];
  }
  return null;
}

function iconSample(u, v, opts) {
  let out = null;
  if (opts.shape === 'full') {
    const bc = bgColor(u, v);
    out = [bc[0], bc[1], bc[2], 1];
  } else {
    const inside = sampleBackdrop(u, v, opts.shape);
    if (inside) { const bc = bgColor(u, v); out = [bc[0], bc[1], bc[2], 1]; }
  }
  const x = u / opts.scale;
  const y = (v - opts.shiftY) / opts.scale;
  const cp = catPixel(x, y);
  if (cp) return cp;
  return out;
}

function fgSample(u, v) {
  const x = u / 0.62;
  const y = (v - 0.08) / 0.62;
  return catPixel(x, y);
}

function splashSample(u, v) {
  const bc = bgColor(clamp01((u + 1) / 2) * 2 - 1, clamp01((v + 1) / 2) * 2 - 1);
  const cp = catPixel(u / 0.56, (v - 0.055) / 0.56);
  if (cp) return cp;
  return [bc[0], bc[1], bc[2], 1];
}

// ---------- рендер с суперсэмплингом ----------
function render(w, h, fn, ss) {
  ss = ss || 3;
  const out = Buffer.alloc(w * h * 4);
  const n = ss * ss;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((px + (sx + 0.5) / ss) / w) * 2 - 1;
          const v = ((py + (sy + 0.5) / ss) / h) * 2 - 1;
          const c = fn(u, v);
          if (!c) continue;
          const ca = c[3] === undefined ? 1 : c[3];
          r += c[0] * ca; g += c[1] * ca; b += c[2] * ca; a += ca;
        }
      }
      const i = (py * w + px) * 4;
      if (a > 0) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
        out[i + 3] = Math.round((a / n) * 255);
      }
    }
  }
  return png(w, h, out);
}

// ---------- запись файлов ----------
const root = path.join(__dirname, '..');
function write(rel, buf) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, buf);
  console.log(rel);
}

const pwaOpts = { shape: 'full', scale: 0.84, shiftY: 0.08 };
[192, 512].forEach(function (s) {
  write('icons/icon-' + s + '.png', render(s, s, function (u, v) { return iconSample(u, v, pwaOpts); }, s < 256 ? 4 : 3));
});

const dens = [
  { name: 'mdpi', fg: 108, legacy: 48 },
  { name: 'hdpi', fg: 162, legacy: 72 },
  { name: 'xhdpi', fg: 216, legacy: 96 },
  { name: 'xxhdpi', fg: 324, legacy: 144 },
  { name: 'xxxhdpi', fg: 432, legacy: 192 }
];
const legOpts = { shape: 'rounded', scale: 0.82, shiftY: 0.08 };
const roundOpts = { shape: 'round', scale: 0.78, shiftY: 0.075 };
dens.forEach(function (d) {
  const base = 'mobile/android/app/src/main/res/mipmap-' + d.name + '/';
  write(base + 'ic_launcher_foreground.png', render(d.fg, d.fg, fgSample, d.fg < 200 ? 4 : 3));
  write(base + 'ic_launcher.png', render(d.legacy, d.legacy, function (u, v) { return iconSample(u, v, legOpts); }, 4));
  write(base + 'ic_launcher_round.png', render(d.legacy, d.legacy, function (u, v) { return iconSample(u, v, roundOpts); }, 4));
});

// экраны запуска Android (тёмный фон + морда кота по центру)
const splashes = [
  ['mobile/android/app/src/main/res/drawable/splash.png', 480, 320],
  ['mobile/android/app/src/main/res/drawable-land-mdpi/splash.png', 480, 320],
  ['mobile/android/app/src/main/res/drawable-land-hdpi/splash.png', 800, 480],
  ['mobile/android/app/src/main/res/drawable-land-xhdpi/splash.png', 1280, 720],
  ['mobile/android/app/src/main/res/drawable-land-xxhdpi/splash.png', 1600, 960],
  ['mobile/android/app/src/main/res/drawable-land-xxxhdpi/splash.png', 1920, 1280],
  ['mobile/android/app/src/main/res/drawable-port-mdpi/splash.png', 320, 480],
  ['mobile/android/app/src/main/res/drawable-port-hdpi/splash.png', 480, 800],
  ['mobile/android/app/src/main/res/drawable-port-xhdpi/splash.png', 720, 1280],
  ['mobile/android/app/src/main/res/drawable-port-xxhdpi/splash.png', 960, 1600],
  ['mobile/android/app/src/main/res/drawable-port-xxxhdpi/splash.png', 1280, 1920]
];
splashes.forEach(function (it) {
  const w = it[1], h = it[2], mn = Math.min(w, h);
  // координаты для splashSample нормируем по меньшей стороне, чтобы круг не растягивался
  write(it[0], render(w, h, function (u, v) {
    const x = (u * w) / mn; // в единицах меньшей стороны: диапазон [-w/mn, w/mn]
    const y = (v * h) / mn;
    return splashSample(x, y);
  }, 2));
});
