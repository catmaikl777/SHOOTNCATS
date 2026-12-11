/* Генератор иконок PWA без внешних библиотек */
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

function makeIcon(size) {
  const px = Buffer.alloc(size * size * 4);
  const cx = size / 2, cy = size / 2;
  const R = size * 0.30;          // радиус кольца
  const ring = size * 0.045;      // толщина кольца
  const dot = size * 0.055;
  const gap = size * 0.055;       // разрыв у перекрестия

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = x - cx, dy = y - cy;
      const d = Math.hypot(dx, dy);

      // фон: тёмный градиент к центру
      const g = Math.max(0, 1 - d / (size * 0.75));
      let r = 10 + g * 16, gg = 13 + g * 18, b = 16 + g * 22;

      // лёгкая диагональная штриховка
      if (((x + y) % 24) < 2) { r += 4; gg += 4; b += 4; }

      // кольцо с разрывами по вертикали и горизонтали
      const a = Math.atan2(dy, dx);
      const nearAxis = Math.abs(Math.sin(a)) < 0.28 || Math.abs(Math.cos(a)) < 0.28;
      if (Math.abs(d - R) < ring && !nearAxis) {
        r = 255; gg = 157; b = 46;
      }
      // перекрестие
      const armLen = R + ring * 1.2;
      if (Math.abs(dx) < ring * 0.55 && Math.abs(dy) > gap && Math.abs(dy) < armLen) { r = 255; gg = 157; b = 46; }
      if (Math.abs(dy) < ring * 0.55 && Math.abs(dx) > gap && Math.abs(dx) < armLen) { r = 255; gg = 157; b = 46; }
      // центр
      if (d < dot) { r = 255; gg = 157; b = 46; }

      px[i] = Math.min(255, r);
      px[i + 1] = Math.min(255, gg);
      px[i + 2] = Math.min(255, b);
      px[i + 3] = 255;
    }
  }
  return png(size, size, px);
}

const outDir = path.join(__dirname, '..', 'icons');
fs.mkdirSync(outDir, { recursive: true });
[192, 512].forEach(function (s) {
  fs.writeFileSync(path.join(outDir, 'icon-' + s + '.png'), makeIcon(s));
  console.log('icon-' + s + '.png');
});
