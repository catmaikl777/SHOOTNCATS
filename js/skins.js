/* ============================================================
   SHOOT'N'CATS — каталог скинов: редкости, качества, палитры и цены
   Валюта рынка — рыбки. Всё считается локально, без сервера.
   ============================================================ */
window.Skins = (function () {
  'use strict';

  const RARITIES = {
    common: { id: 'common', name: 'ОБЫЧНЫЙ', color: '#8f9aa4', order: 0 },
    uncommon: { id: 'uncommon', name: 'НЕОБЫЧНЫЙ', color: '#4f8fe0', order: 1 },
    rare: { id: 'rare', name: 'РЕДКИЙ', color: '#8f5ce0', order: 2 },
    epic: { id: 'epic', name: 'ЭПИЧЕСКИЙ', color: '#e04f9a', order: 3 },
    legendary: { id: 'legendary', name: 'ЛЕГЕНДАРНЫЙ', color: '#e0a33a', order: 4 }
  };
  const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

  // качество экземпляра: множитель к базовой цене
  const WEARS = [
    { id: 'fn', name: 'ПРЯМО С ЗАВОДА', short: 'С ЗАВОДА', mult: 1.15 },
    { id: 'mw', name: 'НЕМНОГО ПОНОШЕННОЕ', short: 'ПОЧТИ НОВОЕ', mult: 1.0 },
    { id: 'ft', name: 'ПОСЛЕ ПОЛЕВЫХ', short: 'ПОЛЕВОЕ', mult: 0.85 },
    { id: 'ww', name: 'ЗАКАЛЁННОЕ В БОЯХ', short: 'ЗАКАЛЁННОЕ', mult: 0.72 },
    { id: 'bs', name: 'ПОНОШЕННОЕ', short: 'ПОНОШЕННОЕ', mult: 0.6 }
  ];
  const WEAR_W = [0.12, 0.28, 0.30, 0.20, 0.10];

  const WEAPON_NAMES = {
    pistol: 'ПМ-9', groza: 'ГРОЗА', whirlwind: 'ВИХРЬ', hornet: 'ШЕРШЕНЬ',
    smg: 'ПП-9 «ОСА»', ak: 'АК-74', lynx: '«РЫСЬ» М4', harpoon: '«ГАРПУН»',
    scythe: '«КОСА»', moloch: '«МОЛОХ»', needle: '«ИГЛА»', shotgun: 'ТОЗ-97',
    knife: 'НОЖ'
  };
  const WEAPON_TIER = {
    pistol: 1, groza: 1.1, whirlwind: 1.25, hornet: 1.15, smg: 1.35,
    ak: 1.65, lynx: 1.7, harpoon: 1.8, shotgun: 1.55,
    scythe: 1.95, moloch: 2.15, needle: 2.25, knife: 1.6
  };
  const RARITY_PRICE = { common: 35, uncommon: 90, rare: 260, epic: 680, legendary: 1700 };

  // палитры материалов: одна на редкость, к имени ствола добавляется суффикс
  const STYLES = [
    { rarity: 'common', suffix: 'СТАНДАРТ', metal: 0x50555c, steel: 0x8e959d, dark: 0x272a2e, wood: 0x7d4a22, glow: 0x000000, glowI: 0 },
    { rarity: 'uncommon', suffix: 'СИНИЙ ПЛАВНИК', metal: 0x2c5570, steel: 0xa4cfe6, dark: 0x17242e, wood: 0x33524a, glow: 0x2aa8e0, glowI: 0.15 },
    { rarity: 'rare', suffix: 'НЕОНОВЫЙ ХВОСТ', metal: 0x463577, steel: 0xb9a0f5, dark: 0x1b1630, wood: 0x3a2a58, glow: 0x8a5cff, glowI: 0.3 },
    { rarity: 'epic', suffix: 'РОЗОВАЯ ЧЕШУЯ', metal: 0x7a2c55, steel: 0xffa1d6, dark: 0x291523, wood: 0x5a2140, glow: 0xff5cb0, glowI: 0.38 },
    { rarity: 'legendary', suffix: 'ЦАРЬ-РЫБА', metal: 0xb58a34, steel: 0xffe28c, dark: 0x3a2b12, wood: 0x8a5a22, glow: 0xffc23a, glowI: 0.5 }
  ];

  const DEFAULT_PALETTE = {
    metal: 0x50555c, steel: 0x777d85, dark: 0x272a2e, wood: 0x7d4a22, glow: 0x000000, glowI: 0
  };

  const CASE_PRICE = 100;
  const CASE_TABLE = [
    ['common', 0.55],
    ['uncommon', 0.25],
    ['rare', 0.13],
    ['epic', 0.055],
    ['legendary', 0.015]
  ];

  const DEFS = [];
  const BY_ID = {};
  const BY_RARITY = { common: [], uncommon: [], rare: [], epic: [], legendary: [] };
  const BY_WEAPON = {};

  Object.keys(WEAPON_NAMES).forEach(function (weapon) {
    BY_WEAPON[weapon] = [];
    STYLES.forEach(function (st) {
      const id = weapon + '_' + st.rarity;
      const def = {
        id: id,
        weapon: weapon,
        weaponName: WEAPON_NAMES[weapon],
        name: WEAPON_NAMES[weapon] + ' | ' + st.suffix,
        suffix: st.suffix,
        rarity: st.rarity,
        base: Math.max(10, Math.round(RARITY_PRICE[st.rarity] * (WEAPON_TIER[weapon] || 1) / 10) * 10),
        palette: {
          metal: st.metal, steel: st.steel, dark: st.dark, wood: st.wood,
          glow: st.glow, glowI: st.glowI
        }
      };
      DEFS.push(def);
      BY_ID[id] = def;
      BY_RARITY[st.rarity].push(def);
      BY_WEAPON[weapon].push(def);
    });
  });

  function defById(id) { return BY_ID[id] || null; }
  function rarityInfo(id) { return RARITIES[id] || RARITIES.common; }
  function wearById(id) {
    for (let i = 0; i < WEARS.length; i++) if (WEARS[i].id === id) return WEARS[i];
    return WEARS[1];
  }
  function weaponName(w) { return WEAPON_NAMES[w] || w; }
  function listForWeapon(w) { return BY_WEAPON[w] || []; }

  function rollWear(rand) {
    const r = (rand || Math.random)();
    let acc = 0;
    for (let i = 0; i < WEARS.length; i++) {
      acc += WEAR_W[i];
      if (r < acc) return WEARS[i].id;
    }
    return WEARS[WEARS.length - 1].id;
  }

  function price(defId, wearId, mult) {
    const d = defById(defId);
    if (!d) return 0;
    const w = wearById(wearId);
    const m = mult === undefined ? 1 : mult;
    return Math.max(1, Math.round(d.base * w.mult * m));
  }

  function pickRarity(rand) {
    const r = (rand || Math.random)();
    let acc = 0;
    for (let i = 0; i < CASE_TABLE.length; i++) {
      acc += CASE_TABLE[i][1];
      if (r < acc) return CASE_TABLE[i][0];
    }
    return 'common';
  }

  function randomDefOfRarity(rarityId, rand) {
    const pool = BY_RARITY[rarityId] || BY_RARITY.common;
    const rr = (rand || Math.random)();
    return pool[Math.floor(rr * pool.length) % pool.length];
  }

  // случайный скин из кейса: редкость по шансам, ствол и износ — равновероятно
  function rollCase(rand) {
    const rnd = rand || Math.random;
    const r = pickRarity(rnd);
    const def = randomDefOfRarity(r, rnd);
    return { defId: def.id, wear: rollWear(rnd) };
  }

  return {
    RARITIES: RARITIES,
    RARITY_ORDER: RARITY_ORDER,
    WEARS: WEARS,
    WEAPON_NAMES: WEAPON_NAMES,
    WEAPON_TIER: WEAPON_TIER,
    STYLES: STYLES,
    DEFS: DEFS,
    BY_RARITY: BY_RARITY,
    DEFAULT_PALETTE: DEFAULT_PALETTE,
    CASE_PRICE: CASE_PRICE,
    CASE_TABLE: CASE_TABLE,
    defById: defById,
    rarityInfo: rarityInfo,
    wearById: wearById,
    weaponName: weaponName,
    listForWeapon: listForWeapon,
    rollWear: rollWear,
    price: price,
    pickRarity: pickRarity,
    randomDefOfRarity: randomDefOfRarity,
    rollCase: rollCase
  };
})();
