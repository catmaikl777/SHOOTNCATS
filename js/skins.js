/* ============================================================
   SHOOT'N'CATS — каталог скинов: 8 коллекций в разных стилях,
   процедурные текстуры оружия (CanvasTexture) и превью для рынка.
   ============================================================ */
window.Skins = (function () {
  'use strict';

  const RARITIES = {
    common: { id: 'common', name: 'ОБЫЧНЫЙ', color: '#8f9aa4', order: 0 },
    uncommon: { id: 'uncommon', name: 'НЕОБЫЧНЫЙ', color: '#3fc9f2', order: 1 },
    rare: { id: 'rare', name: 'РЕДКИЙ', color: '#3f7ff0', order: 2 },
    epic: { id: 'epic', name: 'ЭПИЧЕСКИЙ', color: '#a35cff', order: 3 },
    legendary: { id: 'legendary', name: 'ЛЕГЕНДАРНЫЙ', color: '#ff5c9a', order: 4 },
    arcane: { id: 'arcane', name: 'АРКАНА', color: '#ff5a3c', order: 5 },
    nameless: { id: 'nameless', name: 'БЕЗЫМЯННЫЙ', color: '#f2c94c', order: 6 }
  };
  const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'arcane', 'nameless'];

  const WEAPON_NAMES = {
    pistol: 'ПМ-9', groza: 'ГРОЗА', whirlwind: 'ВИХРЬ', hornet: 'ШЕРШЕНЬ',
    smg: 'ПП-9 «ОСА»', ak: 'АК-74', lynx: '«РЫСЬ» М4', harpoon: '«ГАРПУН»',
    vyuga: '«ВЬЮГА»', scythe: '«КОСА»', moloch: '«МОЛОХ»',
    korshun: '«КОРШУН»', taifun: '«ТАЙФУН»', needle: '«ИГЛА»',
    duplet: '«ДУПЛЕТ»', shotgun: 'ТОЗ-97', bars: '«БАРС»',
    grom: '«ГРОМ»', kope: '«КОПЬЁ»', bazooka: 'БАЗУКА',
    knife: 'НОЖ', claws: 'КЛИНКИ', karambit: 'КЕРАМБИТ', butterfly: 'БАБОЧКА'
  };
  const WEAPON_TIER = {
    pistol: 1, groza: 1.1, whirlwind: 1.25, hornet: 1.15, smg: 1.35,
    ak: 1.65, lynx: 1.7, harpoon: 1.8, duplet: 1.4, shotgun: 1.55, bars: 1.75,
    vyuga: 1.9, scythe: 1.95, grom: 2.0, korshun: 2.1, moloch: 2.15,
    taifun: 2.3, kope: 2.35, needle: 2.25, bazooka: 2.45,
    knife: 1.8, claws: 2.35, karambit: 2.6, butterfly: 2.75
  };
  const KNIFE_TYPES = { knife: 1, claws: 1, karambit: 1, butterfly: 1 };
  const RARITY_PRICE = {
    common: 15, uncommon: 45, rare: 140, epic: 420,
    legendary: 1200, arcane: 3600, nameless: 11000
  };
  const STATTRAK_MULT = 1.6;

  // Семь визуальных стилей. Цвета — запасной вариант и основа для CSP-превью,
  // а в 3D на материалы накладываются процедурные текстуры (см. textures()).
  const STYLES = [
    {
      rarity: 'common', style: 'industrial', suffix: 'ЗАВОДСКАЯ СТАЛЬ', collection: 'ЗАВОДСКАЯ СТАЛЬ',
      metal: 0x566067, steel: 0xb9c3ca, dark: 0x1d2226, wood: 0x6d4a29, glow: 0x000000, glowI: 0,
      metalRough: 0.38, metalMetal: 0.78, steelRough: 0.26, steelMetal: 0.9, darkRough: 0.62, darkMetal: 0.18, woodRough: 0.72, woodMetal: 0.04
    },
    {
      rarity: 'uncommon', style: 'tide', suffix: 'МОРСКОЙ ПРИЛИВ', collection: 'МОРСКОЙ ПРИЛИВ',
      metal: 0x0d4863, steel: 0x8fe6ef, dark: 0x071c2b, wood: 0x17485a, glow: 0x1fc8e0, glowI: 0.16,
      metalRough: 0.34, metalMetal: 0.62, steelRough: 0.24, steelMetal: 0.82, darkRough: 0.58, darkMetal: 0.16, woodRough: 0.64, woodMetal: 0.08
    },
    {
      rarity: 'rare', style: 'frost', suffix: 'ЛЕДЯНОЙ РАЗЛОМ', collection: 'ЛЕДЯНОЙ РАЗЛОМ',
      metal: 0x1d4777, steel: 0xd4efff, dark: 0x0b1a2d, wood: 0x274c70, glow: 0x55c6ff, glowI: 0.24,
      metalRough: 0.26, metalMetal: 0.7, steelRough: 0.18, steelMetal: 0.88, darkRough: 0.5, darkMetal: 0.22, woodRough: 0.58, woodMetal: 0.08
    },
    {
      rarity: 'epic', style: 'neon', suffix: 'НЕОНОВАЯ СХЕМА', collection: 'НЕОНОВАЯ СХЕМА',
      metal: 0x1b1233, steel: 0x7ef1ff, dark: 0x090613, wood: 0x1a1030, glow: 0xbd44ff, glowI: 0.34,
      metalRough: 0.3, metalMetal: 0.55, steelRough: 0.22, steelMetal: 0.75, darkRough: 0.55, darkMetal: 0.2, woodRough: 0.6, woodMetal: 0.1
    },
    {
      rarity: 'legendary', style: 'dragon', suffix: 'ЧЕШУЯ ДРАКОНА', collection: 'ЧЕШУЯ ДРАКОНА',
      metal: 0x5b1228, steel: 0xffb3c2, dark: 0x210711, wood: 0x471221, glow: 0xff4d7d, glowI: 0.22,
      metalRough: 0.32, metalMetal: 0.74, steelRough: 0.2, steelMetal: 0.88, darkRough: 0.55, darkMetal: 0.18, woodRough: 0.62, woodMetal: 0.06
    },
    {
      rarity: 'arcane', style: 'piranha', suffix: 'КРОВАВАЯ ПИРАНЬЯ', collection: 'КРОВАВАЯ ПИРАНЬЯ',
      metal: 0x27100d, steel: 0xff9a55, dark: 0x100707, wood: 0x2e120d, glow: 0xff3b1f, glowI: 0.36,
      metalRough: 0.36, metalMetal: 0.66, steelRough: 0.24, steelMetal: 0.84, darkRough: 0.6, darkMetal: 0.16, woodRough: 0.68, woodMetal: 0.04
    },
    {
      rarity: 'nameless', style: 'gold', suffix: 'ЗОЛОТОЙ ЛЕВИАФАН', collection: 'ЗОЛОТОЙ ЛЕВИАФАН',
      metal: 0x2a2114, steel: 0xffd97a, dark: 0x100d08, wood: 0x241b0f, glow: 0xffc84a, glowI: 0.16,
      metalRough: 0.26, metalMetal: 0.88, steelRough: 0.16, steelMetal: 0.96, darkRough: 0.4, darkMetal: 0.5, woodRough: 0.45, woodMetal: 0.35
    },
    {
      rarity: 'rare', style: 'camo', suffix: 'ЛЕСНОЙ КАМО', collection: 'ЛЕСНОЙ КАМО',
      metal: 0x3f4a2d, steel: 0x9aa67c, dark: 0x171d12, wood: 0x5e4a2a, glow: 0x000000, glowI: 0,
      metalRough: 0.66, metalMetal: 0.18, steelRough: 0.42, steelMetal: 0.55, darkRough: 0.74, darkMetal: 0.08, woodRough: 0.78, woodMetal: 0.02
    }
  ];

  const DEFAULT_PALETTE = {
    metal: 0x50555c, steel: 0x777d85, dark: 0x272a2e, wood: 0x7d4a22, glow: 0x000000, glowI: 0
  };

  const DEFS = [];
  const BY_ID = {};
  const BY_RARITY = {};
  const BY_WEAPON = {};
  RARITY_ORDER.forEach(function (r) { BY_RARITY[r] = []; });

  const LEGACY_ID = {};
  const WEAPON_IDS = Object.keys(WEAPON_NAMES);
  WEAPON_IDS.forEach(function (weapon, wi) {
    BY_WEAPON[weapon] = [];
    const isKnife = !!KNIFE_TYPES[weapon];
    STYLES.forEach(function (st, si) {
      // Все скины на ножи — самая редкая редкость (БЕЗЫМЯННЫЙ), а id строится
      // по стилю коллекции, иначе у ножей совпадали бы id разных коллекций.
      const rarity = isKnife ? 'nameless' : st.rarity;
      const id = isKnife ? weapon + '_' + st.style
        : (st.style === 'camo' ? weapon + '_camo' : weapon + '_' + st.rarity);
      const palette = {
        metal: st.metal, steel: st.steel, dark: st.dark, wood: st.wood,
        glow: st.glow, glowI: st.glowI, style: st.style, seed: wi * 17 + si * 29 + 7,
        metalRough: st.metalRough, metalMetal: st.metalMetal,
        steelRough: st.steelRough, steelMetal: st.steelMetal,
        darkRough: st.darkRough, darkMetal: st.darkMetal,
        woodRough: st.woodRough, woodMetal: st.woodMetal
      };
      const def = {
        id: id,
        weapon: weapon,
        weaponName: WEAPON_NAMES[weapon],
        name: WEAPON_NAMES[weapon] + ' | ' + st.suffix,
        suffix: st.suffix,
        rarity: rarity,
        style: st.style,
        styleRarity: st.rarity,
        base: Math.max(5, Math.round(RARITY_PRICE[rarity] * (WEAPON_TIER[weapon] || 1))),
        palette: palette,
        collection: 'КОЛЛЕКЦИЯ «' + st.collection + '»',
        canStatTrak: !isKnife
      };
      DEFS.push(def);
      BY_ID[id] = def;
      BY_RARITY[rarity].push(def);
      BY_WEAPON[weapon].push(def);
      // старые id ножей (knife_rare и т.п.) продолжают открываться как скины своего стиля
      if (isKnife && st.style !== 'camo') LEGACY_ID[weapon + '_' + st.rarity] = id;
    });
  });

  function defById(id) { return BY_ID[id] || BY_ID[LEGACY_ID[id]] || null; }
  function rarityInfo(id) { return RARITIES[id] || RARITIES.common; }
  function weaponName(w) { return WEAPON_NAMES[w] || w; }
  function listForWeapon(w) { return BY_WEAPON[w] || []; }
  function collectionOf(id) {
    const d = defById(id);
    return d ? d.collection : '';
  }
  function price(defId, st) {
    const d = defById(defId);
    if (!d) return 0;
    return Math.max(1, Math.round(d.base * (st ? STATTRAK_MULT : 1)));
  }
  function randomDefOfRarity(rarityId, rand) {
    const pool = BY_RARITY[rarityId] || BY_RARITY.common;
    return pool[Math.floor((rand || Math.random)() * pool.length) % pool.length];
  }

  // ============================================================
  //  ПРОЦЕДУРНЫЕ ТЕКСТУРЫ И ПРЕВЬЮ
  // ============================================================
  function rng(seed) {
    let s = (seed | 0) || 1;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function makeCanvas(w, h) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function fillGrad(ctx, w, h, c1, c2, c3, vertical) {
    const g = vertical ? ctx.createLinearGradient(0, 0, 0, h) : ctx.createLinearGradient(0, 0, w, h);
    if (c3) { g.addColorStop(0, c1); g.addColorStop(0.5, c3); g.addColorStop(1, c2); }
    else { g.addColorStop(0, c1); g.addColorStop(1, c2); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  function streaks(ctx, w, h, rnd, count, light, dark) {
    for (let i = 0; i < count; i++) {
      const y = rnd() * h, len = w * (0.25 + rnd() * 0.75), x = rnd() * w;
      ctx.strokeStyle = 'rgba(255,255,255,' + (light * (0.25 + rnd() * 0.75)).toFixed(3) + ')';
      ctx.lineWidth = 0.5 + rnd() * 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rnd() - 0.5) * 1.5); ctx.stroke();
      if (dark > 0) {
        ctx.strokeStyle = 'rgba(0,0,0,' + (dark * (0.3 + rnd() * 0.7)).toFixed(3) + ')';
        const yy = rnd() * h;
        ctx.beginPath(); ctx.moveTo(rnd() * w, yy); ctx.lineTo(rnd() * w, yy); ctx.stroke();
      }
    }
  }
  function scratches(ctx, w, h, rnd, count, col) {
    for (let i = 0; i < count; i++) {
      const x = rnd() * w, y = rnd() * h, a = rnd() * Math.PI, l = 8 + rnd() * 34;
      ctx.strokeStyle = col || 'rgba(255,255,255,.25)';
      ctx.lineWidth = 0.6 + rnd() * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
  }
  function rivet(ctx, x, y, r) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(x, y, r + 1, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(235,242,248,.85)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, 7); ctx.fill();
  }

  function drawIndustrial(ctx, w, h, part, rnd) {
    if (part === 'steel') {
      fillGrad(ctx, w, h, '#dce5ec', '#6b7680', '#aab5be', true);
      streaks(ctx, w, h, rnd, 90, 0.45, 0.18);
      scratches(ctx, w, h, rnd, 18, 'rgba(255,255,255,.4)');
      return;
    }
    if (part === 'dark') {
      fillGrad(ctx, w, h, '#2c3339', '#0e1215', '#1c2227');
      for (let y = 6; y < h; y += 12) {
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, y, w, 1.5);
        ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(0, y + 2, w, 1);
      }
      for (let x = 6; x < w; x += 16) for (let y = 6; y < h; y += 16) {
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 7); ctx.fill();
      }
      return;
    }
    if (part === 'wood') {
      fillGrad(ctx, w, h, '#7e532b', '#3a2414', '#5e3d20');
      for (let i = 0; i < 46; i++) {
        const y = rnd() * h;
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(30,14,5,.5)' : 'rgba(235,185,120,.2)';
        ctx.lineWidth = 0.6 + rnd() * 1.6;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const yy = y + Math.sin(x * 0.05 + i) * 3 + Math.sin(x * 0.13 + i * 2) * 1.2;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(25,12,5,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(72, 100, 12, 20, 0.2, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(182, 196, 10, 16, -0.2, 0, 7); ctx.stroke();
      return;
    }
    fillGrad(ctx, w, h, '#3a444c', '#1d2429', '#59646c');
    streaks(ctx, w, h, rnd, 110, 0.28, 0.35);
    // панельные швы и заклёпки
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, h * 0.28); ctx.lineTo(w, h * 0.28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.36, 0); ctx.lineTo(w * 0.36, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 0.7, h * 0.28); ctx.lineTo(w * 0.7, h); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h * 0.28 + 2); ctx.lineTo(w, h * 0.28 + 2); ctx.stroke();
    for (let x = 12; x < w; x += 30) { rivet(ctx, x, h * 0.28 + 9, 2.6); }
    for (let y = 14; y < h; y += 34) { rivet(ctx, w * 0.36 - 8, y, 2.2); rivet(ctx, w * 0.7 - 8, y, 2.2); }
    // предупреждающая полоса
    ctx.save();
    ctx.beginPath(); ctx.rect(w * 0.64, h * 0.76, w * 0.32, h * 0.15); ctx.clip();
    ctx.fillStyle = '#16191c'; ctx.fillRect(w * 0.64, h * 0.76, w * 0.32, h * 0.15);
    ctx.strokeStyle = '#e7a72c'; ctx.lineWidth = 9;
    for (let i = -60; i < 260; i += 26) {
      ctx.beginPath(); ctx.moveTo(w * 0.64 + i, h * 0.76); ctx.lineTo(w * 0.64 + i + 60, h * 0.94); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(w * 0.64, h * 0.76, w * 0.32, h * 0.15);
    // штамп
    ctx.save();
    ctx.translate(w * 0.09, h * 0.55);
    ctx.fillStyle = 'rgba(235,201,120,.7)';
    ctx.font = '700 15px monospace'; ctx.fillText('SNC-74', 0, 0);
    ctx.font = '700 8px monospace'; ctx.fillText('FIELD ISSUE', 0, 13);
    ctx.restore();
    scratches(ctx, w, h, rnd, 28, 'rgba(225,235,240,.32)');
  }

  function drawTide(ctx, w, h, part, rnd) {
    const bg = part === 'steel' ? ['#bff5f7', '#2a9ec0', '#7ee6ee'] :
      part === 'dark' ? ['#103246', '#04131f', '#0b2536'] :
        part === 'wood' ? ['#2c6170', '#0d2f3e', '#1c4a58'] :
          ['#0b4968', '#041b2d', '#0d6387'];
    fillGrad(ctx, w, h, bg[0], bg[1], bg[2], true);
    // волны и чешуя
    for (let i = 0; i < 8; i++) {
      const y0 = h * (0.1 + i * 0.115) + (rnd() - 0.5) * 12;
      ctx.strokeStyle = i % 2 ? 'rgba(150,245,250,.55)' : 'rgba(10,35,55,.55)';
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const y = y0 + Math.sin(x * 0.045 + i * 0.9) * 9 + Math.sin(x * 0.11 + i) * 3;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const x0 = w * (0.1 + i * 0.16);
      ctx.strokeStyle = i % 2 ? 'rgba(230,255,255,.45)' : 'rgba(0,25,45,.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x0, h * 0.74 + (i % 2) * 16, 22, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.beginPath(); ctx.arc(x0 + 14, h * 0.86, 18, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    }
    // пена и пузыри
    ctx.strokeStyle = 'rgba(240,255,255,.7)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.arc(w * rnd(), h * rnd(), 2 + rnd() * 4, 0, 7); ctx.stroke();
    }
    if (part === 'steel') streaks(ctx, w, h, rnd, 35, 0.35, 0.1);
    if (part === 'metal') {
      ctx.fillStyle = 'rgba(5,25,45,.55)';
      ctx.beginPath(); ctx.moveTo(0, h * 0.62); ctx.lineTo(w, h * 0.56); ctx.lineTo(w, h * 0.6); ctx.lineTo(0, h * 0.67); ctx.fill();
      ctx.strokeStyle = 'rgba(200,250,255,.5)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(0, h * 0.62); ctx.lineTo(w, h * 0.56); ctx.stroke();
    }
    if (part === 'dark') {
      for (let y = 0; y < h; y += 28) {
        ctx.fillStyle = 'rgba(70,190,210,.16)';
        ctx.beginPath(); ctx.arc(w * rnd(), y, 5, 0, 7); ctx.fill();
      }
    }
    scratches(ctx, w, h, rnd, 12, 'rgba(220,255,255,.25)');
  }

  function drawFrost(ctx, w, h, part, rnd) {
    const bg = part === 'steel' ? ['#eefaff', '#7db7dd', '#c9ecff'] :
      part === 'dark' ? ['#16324d', '#071321', '#0e253b'] :
        part === 'wood' ? ['#375b7a', '#132a42', '#254763'] :
          ['#1f4f86', '#081d38', '#3c7bbd'];
    fillGrad(ctx, w, h, bg[0], bg[1], bg[2]);
    // кристаллические грани
    const pts = [];
    for (let i = 0; i < 16; i++) pts.push([rnd() * w, rnd() * h]);
    for (let i = 0; i < pts.length; i += 3) {
      const a = pts[i], b = pts[i + 1], c = pts[i + 2];
      if (!a || !b || !c) break;
      const shades = ['rgba(255,255,255,.16)', 'rgba(120,210,255,.22)', 'rgba(10,35,65,.28)', 'rgba(175,235,255,.18)'];
      ctx.fillStyle = shades[i % shades.length];
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(230,250,255,.45)'; ctx.lineWidth = 1;
      ctx.stroke();
    }
    // трещины
    for (let i = 0; i < 9; i++) {
      let x = rnd() * w, y = rnd() * h;
      ctx.strokeStyle = 'rgba(235,252,255,.8)'; ctx.lineWidth = 1 + rnd() * 0.8;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 42; y += (rnd() - 0.5) * 42; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // снежинки
    for (let i = 0; i < 18; i++) {
      const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 3;
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.9;
      for (let a = 0; a < 3; a++) {
        const ang = a * Math.PI / 3;
        ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * r, y - Math.sin(ang) * r);
        ctx.lineTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r); ctx.stroke();
      }
    }
    if (part === 'steel') streaks(ctx, w, h, rnd, 30, 0.3, 0.08);
    if (part === 'metal') {
      ctx.fillStyle = 'rgba(220,248,255,.22)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.55, 0); ctx.lineTo(w * 0.16, h); ctx.lineTo(0, h); ctx.fill();
    }
  }

  function drawNeon(ctx, w, h, part, rnd) {
    const bg = part === 'steel' ? ['#27315a', '#0c0f24', '#3d4c88'] :
      part === 'dark' ? ['#100b20', '#04030b', '#1a1030'] :
        part === 'wood' ? ['#26163f', '#0a0616', '#361d57'] :
          ['#1a1036', '#070512', '#2a1550'];
    fillGrad(ctx, w, h, bg[0], bg[1], bg[2]);
    // сетка
    ctx.strokeStyle = 'rgba(92,228,255,.22)'; ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    // неоновые трассы
    const colors = ['#ff2d9e', '#22e6ff', '#a54bff', '#4dffdc'];
    ctx.shadowBlur = 8;
    for (let i = 0; i < 10; i++) {
      const col = colors[i % colors.length];
      ctx.shadowColor = col; ctx.strokeStyle = col; ctx.lineWidth = 1.6 + (i % 3) * 0.7;
      let x = Math.floor(rnd() * 8) * 32 + 16, y = Math.floor(rnd() * 8) * 32 + 16;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        if (rnd() < 0.5) x += (rnd() < 0.5 ? -1 : 1) * (32 + Math.floor(rnd() * 3) * 32);
        else y += (rnd() < 0.5 ? -1 : 1) * (32 + Math.floor(rnd() * 3) * 32);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
    }
    ctx.shadowBlur = 0;
    // шестиугольники
    for (let i = 0; i < 7; i++) {
      const cx = w * rnd(), cy = h * rnd(), r = 10 + rnd() * 16;
      ctx.strokeStyle = 'rgba(255,61,180,.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 + Math.PI / 6;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
    }
    // диагональный срез
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.beginPath(); ctx.moveTo(w * 0.62, 0); ctx.lineTo(w, 0); ctx.lineTo(w * 0.38, h); ctx.lineTo(0, h); ctx.fill();
    if (part === 'steel') streaks(ctx, w, h, rnd, 25, 0.28, 0.12);
  }

  function drawScaleRows(ctx, w, h, rnd, baseA, baseB, edge, accent) {
    const s = 22;
    for (let row = -1; row < h / s + 2; row++) {
      for (let col = -1; col < w / s + 2; col++) {
        const x = col * s + (row % 2 ? s / 2 : 0);
        const y = row * s * 0.8;
        const g = ctx.createLinearGradient(x, y - s * 0.4, x, y + s * 0.5);
        g.addColorStop(0, baseA); g.addColorStop(1, baseB);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, s * 0.58, 0, Math.PI); ctx.fill();
        ctx.strokeStyle = edge; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, s * 0.58, 0.05, Math.PI - 0.05); ctx.stroke();
        ctx.strokeStyle = accent; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.arc(x, y, s * 0.38, 0.15, Math.PI - 0.15); ctx.stroke();
      }
    }
  }

  function drawDragon(ctx, w, h, part, rnd) {
    const bg = part === 'steel' ? ['#ffd0d8', '#b05a70', '#ffb3c2'] :
      part === 'dark' ? ['#3d0c1a', '#120408', '#250711'] :
        part === 'wood' ? ['#5a1727', '#1f0710', '#3a0f1c'] :
          ['#7c1832', '#260810', '#4a0e20'];
    fillGrad(ctx, w, h, bg[0], bg[1], bg[2], true);
    if (part === 'steel') {
      drawScaleRows(ctx, w, h, rnd, 'rgba(255,235,235,.55)', 'rgba(120,45,65,.4)', 'rgba(255,225,225,.8)', 'rgba(80,20,40,.35)');
      streaks(ctx, w, h, rnd, 25, 0.3, 0.1);
      return;
    }
    if (part === 'dark' || part === 'wood') {
      for (let row = 0; row < 16; row++) for (let col = 0; col < 12; col++) {
        const x = col * 24 + (row % 2 ? 12 : 0), y = row * 20;
        ctx.strokeStyle = 'rgba(255,205,130,.26)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, 12, 0.15, Math.PI - 0.15); ctx.stroke();
      }
      streaks(ctx, w, h, rnd, 20, 0.08, 0.25);
      return;
    }
    drawScaleRows(ctx, w, h, rnd, 'rgba(255,118,150,.55)', 'rgba(80,8,28,.7)', 'rgba(255,210,140,.85)', 'rgba(40,5,15,.5)');
    // золотые блики на чешуе
    ctx.fillStyle = 'rgba(255,225,170,.35)';
    for (let i = 0; i < 50; i++) {
      ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 1.6, 0, 7); ctx.fill();
    }
    // волнистый золотой пояс
    ctx.strokeStyle = 'rgba(255,205,110,.85)'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 5) {
      const y = h * 0.46 + Math.sin(x * 0.07) * 14 + Math.sin(x * 0.16) * 5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,5,20,.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 5) {
      const y = h * 0.46 + Math.sin(x * 0.07) * 14 + Math.sin(x * 0.16) * 5 + 4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    scratches(ctx, w, h, rnd, 10, 'rgba(255,225,200,.18)');
  }

  function drawPiranha(ctx, w, h, part, rnd) {
    const bg = part === 'steel' ? ['#ffb066', '#6a2314', '#e4602a'] :
      part === 'dark' ? ['#2a0d0b', '#080202', '#190707'] :
        part === 'wood' ? ['#3a1510', '#120403', '#260d09'] :
          ['#351311', '#0c0505', '#521713'];
    fillGrad(ctx, w, h, bg[0], bg[1], bg[2]);
    // языки пламени
    for (let i = 0; i < 9; i++) {
      const x = rnd() * w, y = h + 10 - rnd() * 30, hh = 40 + rnd() * 90;
      const g = ctx.createLinearGradient(x, y, x, y - hh);
      g.addColorStop(0, 'rgba(255,65,20,.75)'); g.addColorStop(0.6, 'rgba(255,140,30,.35)'); g.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 12, y);
      ctx.quadraticCurveTo(x - 18, y - hh * 0.45, x + (rnd() - 0.5) * 20, y - hh);
      ctx.quadraticCurveTo(x + 20, y - hh * 0.4, x + 12, y);
      ctx.closePath(); ctx.fill();
    }
    // пасть с зубами
    ctx.save();
    ctx.translate(0, h * 0.52);
    ctx.fillStyle = 'rgba(12,4,4,.8)'; ctx.fillRect(0, -6, w, 32);
    ctx.fillStyle = '#f4e8cf';
    for (let x = 0; x < w; x += 22) {
      ctx.beginPath(); ctx.moveTo(x, -4); ctx.lineTo(x + 11, 20 + (x % 44 ? 0 : 6)); ctx.lineTo(x + 22, -4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 11, 26); ctx.lineTo(x + 22, 4); ctx.lineTo(x + 33, 26); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // предупреждающие полосы
    ctx.save();
    ctx.beginPath(); ctx.rect(0, h * 0.84, w, h * 0.1); ctx.clip();
    ctx.fillStyle = '#0d0606'; ctx.fillRect(0, h * 0.84, w, h * 0.1);
    ctx.strokeStyle = '#e33a1c'; ctx.lineWidth = 10;
    for (let i = -40; i < w + 60; i += 28) {
      ctx.beginPath(); ctx.moveTo(i, h * 0.94); ctx.lineTo(i + 36, h * 0.84); ctx.stroke();
    }
    ctx.restore();
    // искры
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,170,60,.8)' : 'rgba(255,80,30,.7)';
      ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 1 + rnd() * 1.8, 0, 7); ctx.fill();
    }
    if (part === 'steel') streaks(ctx, w, h, rnd, 22, 0.4, 0.18);
    scratches(ctx, w, h, rnd, 16, 'rgba(255,200,150,.22)');
  }

  function filigreeCurl(ctx, x, y, s, dir, color, lw) {
    ctx.strokeStyle = color; ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + dir * s * 0.9, y - s * 1.1, x + dir * s * 1.8, y - s * 0.1, x + dir * s * 1.1, y + s * 0.35);
    ctx.bezierCurveTo(x + dir * s * 0.65, y + s * 0.65, x + dir * s * 0.25, y + s * 0.25, x + dir * s * 0.55, y - s * 0.05);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x + dir * s * 0.72, y + s * 0.05, s * 0.09, 0, 7); ctx.fillStyle = color; ctx.fill();
  }
  function drawGold(ctx, w, h, part, rnd) {
    const bg = part === 'steel' ? ['#fff0b8', '#8a641f', '#e0b24c'] :
      part === 'dark' ? ['#211b10', '#080604', '#151008'] :
        part === 'wood' ? ['#2c2110', '#0c0804', '#1c140a'] :
          ['#2d2415', '#0c0905', '#1b150c'];
    fillGrad(ctx, w, h, bg[0], bg[1], bg[2]);
    if (part === 'metal') {
      // золотая филигрань по чёрному лаку
      const gold = '#d8ac48', light = '#ffe19a', dark = '#7c5a18';
      // рамка
      ctx.strokeStyle = gold; ctx.lineWidth = 3;
      ctx.strokeRect(9, 9, w - 18, h - 18);
      ctx.strokeStyle = 'rgba(255,235,170,.55)'; ctx.lineWidth = 1;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      // симметричные завитки
      for (let side = -1; side <= 1; side += 2) {
        const cx = w / 2 + side * w * 0.12;
        filigreeCurl(ctx, cx, h * 0.24, 26, side, gold, 3);
        filigreeCurl(ctx, cx, h * 0.72, 24, side, dark, 4);
        filigreeCurl(ctx, cx, h * 0.72 - 2, 24, side, light, 1.5);
        filigreeCurl(ctx, cx + side * 34, h * 0.45, 18, side, gold, 2.4);
        filigreeCurl(ctx, cx + side * 54, h * 0.3, 14, -side, light, 1.5);
      }
      // центральный ромб с самоцветом
      ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#19140c'; ctx.fillRect(-25, -25, 50, 50);
      ctx.strokeStyle = gold; ctx.lineWidth = 4; ctx.strokeRect(-25, -25, 50, 50);
      ctx.strokeStyle = light; ctx.lineWidth = 1.2; ctx.strokeRect(-18, -18, 36, 36);
      ctx.restore();
      const gem = ctx.createRadialGradient(w / 2 - 4, h / 2 - 4, 2, w / 2, h / 2, 12);
      gem.addColorStop(0, '#ff9ba8'); gem.addColorStop(0.45, '#c52a44'); gem.addColorStop(1, '#4a0715');
      ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(w / 2, h / 2, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffe7a3'; ctx.lineWidth = 1.4; ctx.stroke();
      // мелкая крошка
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 3 ? 'rgba(255,225,150,.55)' : 'rgba(180,130,40,.6)';
        ctx.fillRect(rnd() * w, rnd() * h, 1.2 + rnd() * 1.5, 1.2 + rnd() * 1.5);
      }
      return;
    }
    if (part === 'steel') {
      fillGrad(ctx, w, h, '#fff2c4', '#7c5816', '#e8ba55', true);
      streaks(ctx, w, h, rnd, 60, 0.35, 0.2);
      for (let side = -1; side <= 1; side += 2) {
        filigreeCurl(ctx, w / 2 + side * 38, h * 0.32, 22, side, 'rgba(110,75,15,.65)', 2);
        filigreeCurl(ctx, w / 2 + side * 38, h * 0.7, 22, side, 'rgba(255,248,205,.7)', 1.2);
      }
      ctx.strokeStyle = 'rgba(90,60,10,.6)'; ctx.lineWidth = 2; ctx.strokeRect(10, 10, w - 20, h - 20);
      scratches(ctx, w, h, rnd, 14, 'rgba(255,250,220,.4)');
      return;
    }
    // тёмные части: лак с золотым кантом
    const gold = part === 'dark' ? 'rgba(216,172,72,.85)' : 'rgba(210,165,70,.72)';
    ctx.strokeStyle = gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, h * 0.12); ctx.lineTo(w, h * 0.12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, h * 0.88); ctx.lineTo(w, h * 0.88); ctx.stroke();
    for (let i = 0; i < 8; i++) {
      ctx.strokeStyle = i % 2 ? 'rgba(255,225,150,.3)' : 'rgba(0,0,0,.4)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(i * 38, h * 0.5, 16, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    if (part === 'wood') {
      for (let i = 0; i < 24; i++) {
        const y = rnd() * h;
        ctx.strokeStyle = 'rgba(95,68,26,.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y + (rnd() - 0.5) * 10); ctx.stroke();
      }
    }
  }

  function drawCamo(ctx, w, h, part, rnd) {
    const base = part === 'steel' ? ['#b9c29a', '#6f7a52', '#98a37c'] :
      part === 'dark' ? ['#262d1c', '#0e120a', '#1b2114'] :
        part === 'wood' ? ['#6a5631', '#382b16', '#544222'] :
          ['#4b5a36', '#28331f', '#3d4a2c'];
    fillGrad(ctx, w, h, base[0], base[1], base[2], true);
    const blot = ['rgba(38,48,26,.85)', 'rgba(92,74,44,.8)', 'rgba(24,28,18,.8)', 'rgba(132,124,86,.55)', 'rgba(60,78,44,.8)'];
    for (let i = 0; i < 26; i++) {
      const cx = rnd() * w, cy = rnd() * h, rx = 10 + rnd() * 26, ry = 6 + rnd() * 16;
      ctx.fillStyle = blot[i % blot.length];
      ctx.beginPath();
      for (let a = 0; a < 10; a++) {
        const ang = a / 10 * Math.PI * 2;
        const rr = 1 + (rnd() - 0.5) * 0.55;
        const px = cx + Math.cos(ang) * rx * rr, py = cy + Math.sin(ang) * ry * rr;
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(150,148,104,.22)' : 'rgba(10,14,8,.28)';
      ctx.fillRect(rnd() * w, rnd() * h, 1.2 + rnd() * 2, 1.2 + rnd() * 2);
    }
    if (part === 'steel') streaks(ctx, w, h, rnd, 26, 0.16, 0.1);
    scratches(ctx, w, h, rnd, 18, 'rgba(210,220,190,.22)');
  }

  const DRAWERS = {
    industrial: drawIndustrial, tide: drawTide, frost: drawFrost,
    neon: drawNeon, dragon: drawDragon, piranha: drawPiranha, gold: drawGold, camo: drawCamo
  };

  function drawPart(styleId, part, seed) {
    const c = makeCanvas(256, 256);
    if (!c) return null;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    const rnd = rng((seed || 1) * 131 + part.length * 17 + styleId.length * 7);
    const fn = DRAWERS[styleId] || drawIndustrial;
    fn(ctx, 256, 256, part || 'metal', rnd);
    return c;
  }

  const texCache = {};
  function canvasToTexture(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  function textures(styleId, seed) {
    if (!styleId || typeof THREE === 'undefined' || typeof document === 'undefined') return null;
    const key = styleId + ':' + (seed || 0);
    if (texCache[key]) return texCache[key];
    const set = {
      metal: canvasToTexture(drawPart(styleId, 'metal', seed)),
      steel: canvasToTexture(drawPart(styleId, 'steel', seed)),
      dark: canvasToTexture(drawPart(styleId, 'dark', seed)),
      wood: canvasToTexture(drawPart(styleId, 'wood', seed))
    };
    texCache[key] = set;
    return set;
  }

  // ---------- 2D-превью скина для карточек рынка ----------
  function weaponPath(ctx, weapon, w, h) {
    ctx.beginPath();
    if (weapon === 'knife') {
      ctx.moveTo(w * 0.10, h * 0.54); ctx.lineTo(w * 0.50, h * 0.31);
      ctx.lineTo(w * 0.68, h * 0.34); ctx.lineTo(w * 0.52, h * 0.55);
      ctx.lineTo(w * 0.24, h * 0.64); ctx.closePath();
      ctx.moveTo(w * 0.61, h * 0.34); ctx.lineTo(w * 0.86, h * 0.40);
      ctx.lineTo(w * 0.88, h * 0.54); ctx.lineTo(w * 0.64, h * 0.58); ctx.closePath();
      return;
    }
    if (weapon === 'claws') {
      // клинки: два мини-ножа (dual daggers) крест-накрест
      // левый клинок — остриём вверх-вправо
      ctx.moveTo(w * 0.20, h * 0.50); ctx.lineTo(w * 0.27, h * 0.42);
      ctx.lineTo(w * 0.44, h * 0.26); ctx.lineTo(w * 0.40, h * 0.40);
      ctx.lineTo(w * 0.29, h * 0.53); ctx.closePath();
      ctx.moveTo(w * 0.10, h * 0.64); ctx.lineTo(w * 0.16, h * 0.57);
      ctx.lineTo(w * 0.25, h * 0.49); ctx.lineTo(w * 0.27, h * 0.54);
      ctx.lineTo(w * 0.15, h * 0.69); ctx.closePath();
      // правый клинок — остриём вниз-вправо
      ctx.moveTo(w * 0.68, h * 0.40); ctx.lineTo(w * 0.75, h * 0.38);
      ctx.lineTo(w * 0.90, h * 0.60); ctx.lineTo(w * 0.78, h * 0.54);
      ctx.lineTo(w * 0.67, h * 0.45); ctx.closePath();
      ctx.moveTo(w * 0.58, h * 0.33); ctx.lineTo(w * 0.64, h * 0.31);
      ctx.lineTo(w * 0.72, h * 0.39); ctx.lineTo(w * 0.68, h * 0.44);
      ctx.lineTo(w * 0.57, h * 0.38); ctx.closePath();
      return;
    }
    if (weapon === 'butterfly') {
      // нож-бабочка: две рукояти-половинки и клинок-боуи
      ctx.moveTo(w * 0.08, h * 0.48); ctx.lineTo(w * 0.54, h * 0.42);
      ctx.lineTo(w * 0.57, h * 0.51); ctx.lineTo(w * 0.11, h * 0.62); ctx.closePath();
      ctx.moveTo(w * 0.10, h * 0.68); ctx.lineTo(w * 0.55, h * 0.55);
      ctx.lineTo(w * 0.58, h * 0.63); ctx.lineTo(w * 0.13, h * 0.78); ctx.closePath();
      ctx.moveTo(w * 0.57, h * 0.44); ctx.lineTo(w * 0.77, h * 0.30);
      ctx.lineTo(w * 0.90, h * 0.34); ctx.lineTo(w * 0.84, h * 0.44);
      ctx.lineTo(w * 0.64, h * 0.58); ctx.lineTo(w * 0.59, h * 0.57); ctx.closePath();
      return;
    }
    if (weapon === 'karambit') {
      // керамбит: рукоять с кольцом и изогнутый клинок
      ctx.moveTo(w * 0.12, h * 0.62); ctx.lineTo(w * 0.30, h * 0.52);
      ctx.lineTo(w * 0.50, h * 0.46); ctx.lineTo(w * 0.70, h * 0.24);
      ctx.lineTo(w * 0.82, h * 0.30); ctx.lineTo(w * 0.64, h * 0.58);
      ctx.lineTo(w * 0.44, h * 0.68); ctx.lineTo(w * 0.24, h * 0.70);
      ctx.closePath();
      ctx.moveTo(w * 0.12, h * 0.63); ctx.arc(w * 0.14, h * 0.63, h * 0.13, 0, Math.PI * 2);
      return;
    }
    if (weapon === 'bazooka') {
      // базука: длинная труба с раструбом, прицелом и рукоятью
      ctx.moveTo(w * 0.06, h * 0.40); ctx.lineTo(w * 0.80, h * 0.36);
      ctx.lineTo(w * 0.80, h * 0.50); ctx.lineTo(w * 0.06, h * 0.56); ctx.closePath();
      ctx.rect(w * 0.78, h * 0.31, w * 0.16, h * 0.27);
      ctx.rect(w * 0.34, h * 0.23, w * 0.10, h * 0.09);
      ctx.rect(w * 0.40, h * 0.53, w * 0.07, h * 0.23);
      ctx.rect(w * 0.20, h * 0.55, w * 0.06, h * 0.14);
      return;
    }
    if (weapon === 'pistol' || weapon === 'groza' || weapon === 'whirlwind' || weapon === 'hornet') {
      ctx.moveTo(w * 0.25, h * 0.33); ctx.lineTo(w * 0.61, h * 0.31); ctx.lineTo(w * 0.67, h * 0.42);
      ctx.lineTo(w * 0.60, h * 0.50); ctx.lineTo(w * 0.42, h * 0.50); ctx.lineTo(w * 0.46, h * 0.84);
      ctx.lineTo(w * 0.31, h * 0.84); ctx.lineTo(w * 0.24, h * 0.51); ctx.closePath();
      ctx.rect(w * 0.57, h * 0.40, w * 0.10, h * 0.07);
      return;
    }
    const compact = weapon === 'smg';
    const lmg = weapon === 'scythe' || weapon === 'moloch';
    const shotgun = weapon === 'shotgun';
    // приклад
    ctx.moveTo(w * 0.08, h * 0.37); ctx.lineTo(w * 0.27, h * 0.34); ctx.lineTo(w * 0.28, h * 0.47);
    ctx.lineTo(w * 0.19, h * 0.58); ctx.lineTo(w * 0.08, h * 0.60); ctx.closePath();
    // корпус
    ctx.moveTo(w * 0.26, h * 0.30); ctx.lineTo(w * (compact ? 0.52 : 0.62), h * 0.29);
    ctx.lineTo(w * (compact ? 0.55 : 0.65), h * 0.44); ctx.lineTo(w * 0.27, h * 0.47); ctx.closePath();
    // ствол и цевьё
    ctx.rect(w * (compact ? 0.52 : 0.62), h * 0.34, w * (shotgun ? 0.31 : 0.29), h * 0.06);
    ctx.rect(w * 0.55, h * 0.44, w * 0.12, h * 0.05);
    // магазин
    ctx.moveTo(w * 0.42, h * 0.45); ctx.lineTo(w * 0.50, h * 0.45);
    ctx.lineTo(w * (lmg ? 0.54 : 0.51), h * (lmg ? 0.88 : 0.80));
    ctx.lineTo(w * (lmg ? 0.35 : 0.41), h * (lmg ? 0.84 : 0.78)); ctx.closePath();
    // прицел
    ctx.rect(w * 0.43, h * 0.23, w * 0.14, h * 0.07);
  }

  const previewCache = {};
  function previewDataUrl(defId) {
    if (previewCache[defId]) return previewCache[defId];
    const def = defById(defId);
    if (!def) return '';
    const w = 240, h = 96;
    const c = makeCanvas(w, h);
    if (!c) return '';
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    const patMetal = drawPart(def.style, 'metal', def.palette.seed);
    const patSteel = drawPart(def.style, 'steel', def.palette.seed);
    const rar = rarityInfo(def.rarity);
    // фон
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#10151b'); bg.addColorStop(1, '#070a0e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    if (patMetal) {
      ctx.save(); ctx.globalAlpha = 0.42; ctx.drawImage(patMetal, 0, 0, w, h); ctx.restore();
    }
    const glow = ctx.createRadialGradient(w * 0.55, h * 0.45, 4, w * 0.55, h * 0.45, w * 0.55);
    glow.addColorStop(0, 'rgba(255,255,255,.10)'); glow.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    // силуэт оружия с текстурой
    ctx.save();
    ctx.translate(w * 0.03, h * 0.04);
    ctx.scale(0.94, 0.9);
    weaponPath(ctx, def.weapon, w, h);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#0b0e12'; ctx.fill();
    ctx.restore();
    if (patMetal) {
      ctx.save();
      weaponPath(ctx, def.weapon, w, h);
      ctx.clip();
      ctx.fillStyle = ctx.createPattern(patMetal, 'repeat');
      ctx.fillRect(0, 0, w, h);
      if (patSteel) {
        ctx.globalAlpha = 0.55; ctx.fillStyle = ctx.createPattern(patSteel, 'repeat');
        ctx.fillRect(0, h * 0.28, w, h * 0.24);
      }
      const sh = ctx.createLinearGradient(0, 0, 0, h);
      sh.addColorStop(0, 'rgba(255,255,255,.25)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)');
      sh.addColorStop(1, 'rgba(0,0,0,.45)');
      ctx.globalAlpha = 1; ctx.fillStyle = sh; ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    weaponPath(ctx, def.weapon, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
    // акцентную линию в цвет редкости
    ctx.fillStyle = rar.color; ctx.fillRect(0, h - 4, w, 4);
    const data = c.toDataURL('image/jpeg', 0.86);
    previewCache[defId] = data;
    return data;
  }

  return {
    RARITIES: RARITIES,
    RARITY_ORDER: RARITY_ORDER,
    WEAPON_NAMES: WEAPON_NAMES,
    WEAPON_TIER: WEAPON_TIER,
    STYLES: STYLES,
    DEFS: DEFS,
    BY_RARITY: BY_RARITY,
    BY_WEAPON: BY_WEAPON,
    KNIFE_TYPES: KNIFE_TYPES,
    DEFAULT_PALETTE: DEFAULT_PALETTE,
    STATTRAK_MULT: STATTRAK_MULT,
    defById: defById,
    rarityInfo: rarityInfo,
    weaponName: weaponName,
    listForWeapon: listForWeapon,
    collectionOf: collectionOf,
    price: price,
    randomDefOfRarity: randomDefOfRarity,
    textures: textures,
    drawPart: drawPart,
    previewDataUrl: previewDataUrl
  };
})();
