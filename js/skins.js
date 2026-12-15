/* ============================================================
   SHOOT'N'CATS — каталог скинов в духе Standoff 2:
   7 редкостей, без износа, StatTrak, контейнеры Box / Crate / Case
   ============================================================ */
window.Skins = (function () {
  'use strict';

  const RARITIES = {
    common: { id: 'common', name: 'ОБЫЧНЫЙ', color: '#8f9aa4', order: 0 },
    uncommon: { id: 'uncommon', name: 'НЕОБЫЧНЫЙ', color: '#67c4f0', order: 1 },
    rare: { id: 'rare', name: 'РЕДКИЙ', color: '#3f7ff0', order: 2 },
    epic: { id: 'epic', name: 'ЭПИЧЕСКИЙ', color: '#9b59e8', order: 3 },
    legendary: { id: 'legendary', name: 'ЛЕГЕНДАРНЫЙ', color: '#e85aa8', order: 4 },
    arcane: { id: 'arcane', name: 'АРКАНА', color: '#e5483c', order: 5 },
    nameless: { id: 'nameless', name: 'БЕЗЫМЯННЫЙ', color: '#f2c94c', order: 6 }
  };
  const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'arcane', 'nameless'];

  const WEAPON_NAMES = {
    pistol: 'ПМ-9', groza: 'ГРОЗА', whirlwind: 'ВИХРЬ', hornet: 'ШЕРШЕНЬ',
    smg: 'ПП-9 «ОСА»', ak: 'АК-74', lynx: '«РЫСЬ» М4', harpoon: '«ГАРПУН»',
    scythe: '«КОСА»', moloch: '«МОЛОХ»', needle: '«ИГЛА»', shotgun: 'ТОЗ-97',
    knife: 'НОЖ'
  };
  const WEAPON_TIER = {
    pistol: 1, groza: 1.1, whirlwind: 1.25, hornet: 1.15, smg: 1.35,
    ak: 1.65, lynx: 1.7, harpoon: 1.8, shotgun: 1.55,
    scythe: 1.95, moloch: 2.15, needle: 2.25, knife: 1.8
  };

  // базовые цены в рыбках по редкости (умножаются на класс ствола)
  const RARITY_PRICE = {
    common: 15, uncommon: 45, rare: 140, epic: 420,
    legendary: 1200, arcane: 3600, nameless: 11000
  };
  const STATTRAK_MULT = 1.6;

  // палитры материалов: одна на редкость, к имени ствола добавляется суффикс
  const STYLES = [
    { rarity: 'common', suffix: 'СТАНДАРТ', metal: 0x50555c, steel: 0x8e959d, dark: 0x272a2e, wood: 0x7d4a22, glow: 0x000000, glowI: 0 },
    { rarity: 'uncommon', suffix: 'СИНИЙ ПЛАВНИК', metal: 0x2c5570, steel: 0xa4cfe6, dark: 0x17242e, wood: 0x33524a, glow: 0x2aa8e0, glowI: 0.15 },
    { rarity: 'rare', suffix: 'ЛЕДЯНОЙ ХВОСТ', metal: 0x1f3f80, steel: 0x9cc8ff, dark: 0x111b33, wood: 0x1c2f55, glow: 0x3f7ff0, glowI: 0.3 },
    { rarity: 'epic', suffix: 'НЕОНОВЫЙ ХВОСТ', metal: 0x463577, steel: 0xb9a0f5, dark: 0x1b1630, wood: 0x3a2a58, glow: 0x9b59e8, glowI: 0.36 },
    { rarity: 'legendary', suffix: 'РОЗОВАЯ ЧЕШУЯ', metal: 0x7a2c55, steel: 0xffa1d6, dark: 0x291523, wood: 0x5a2140, glow: 0xe85aa8, glowI: 0.42 },
    { rarity: 'arcane', suffix: 'АЛАЯ ПИРАНЬЯ', metal: 0x7a1f1a, steel: 0xff8c7a, dark: 0x2a0f0c, wood: 0x5a1a14, glow: 0xe5483c, glowI: 0.5 },
    { rarity: 'nameless', suffix: 'ЗОЛОТАЯ РЫБКА', metal: 0xc29a3a, steel: 0xfff0a8, dark: 0x3a2b10, wood: 0x8a6422, glow: 0xf2c94c, glowI: 0.65 }
  ];

  const DEFAULT_PALETTE = {
    metal: 0x50555c, steel: 0x777d85, dark: 0x272a2e, wood: 0x7d4a22, glow: 0x000000, glowI: 0
  };

  const DEFS = [];
  const BY_ID = {};
  const BY_RARITY = {};
  const BY_WEAPON = {};
  RARITY_ORDER.forEach(function (r) { BY_RARITY[r] = []; });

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
        base: Math.max(5, Math.round(RARITY_PRICE[st.rarity] * (WEAPON_TIER[weapon] || 1))),
        palette: {
          metal: st.metal, steel: st.steel, dark: st.dark, wood: st.wood,
          glow: st.glow, glowI: st.glowI
        },
        collection: 'КОЛЛЕКЦИЯ «' + st.suffix + '»',
        canStatTrak: weapon !== 'knife'
      };
      DEFS.push(def);
      BY_ID[id] = def;
      BY_RARITY[st.rarity].push(def);
      BY_WEAPON[weapon].push(def);
    });
  });

  // контейнеры без ключей: Box и Crate — за монетки, Case — за рыбки (и может дать StatTrak)
  // шансы Box и Case — официальные (help.standoff2.com); у Crate — оценка сообщества
  const CONTAINERS = [
    {
      id: 'box', name: 'ДЕРЕВЯННЫЙ ЯЩИК', short: 'BOX', currency: 'coins', price: 100,
      knives: false, statChance: 0, official: true,
      odds: [
        ['common', 0.5678], ['uncommon', 0.3785], ['rare', 0.0379],
        ['epic', 0.0142], ['legendary', 0.0014], ['arcane', 0.0002]
      ]
    },
    {
      id: 'crate', name: 'КРЕЙТ', short: 'CRATE', currency: 'coins', price: 250,
      knives: false, statChance: 0, official: false,
      odds: [
        ['common', 0.40], ['uncommon', 0.35], ['rare', 0.15],
        ['epic', 0.07], ['legendary', 0.025], ['arcane', 0.005]
      ]
    },
    {
      id: 'case', name: 'МЕТАЛЛИЧЕСКИЙ КЕЙС', short: 'CASE', currency: 'fish', price: 50,
      knives: true, statChance: 0.2, official: true,
      odds: [
        ['rare', 0.53], ['epic', 0.30], ['legendary', 0.15], ['arcane', 0.02]
      ]
    }
  ];
  const CONTAINER_BY_ID = {};
  CONTAINERS.forEach(function (c) { CONTAINER_BY_ID[c.id] = c; });

  function defById(id) { return BY_ID[id] || null; }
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
    const p = d.base * (st ? STATTRAK_MULT : 1);
    return Math.max(1, Math.round(p));
  }

  function rollRarity(odds, rand) {
    const r = (rand || Math.random)();
    let acc = 0;
    for (let i = 0; i < odds.length; i++) {
      acc += odds[i][1];
      if (r < acc) return odds[i][0];
    }
    return odds[odds.length - 1][0];
  }

  function rollContainer(containerId, rand) {
    const rnd = rand || Math.random;
    const c = CONTAINER_BY_ID[containerId];
    if (!c) return null;
    const rar = rollRarity(c.odds, rnd);
    let pool = (BY_RARITY[rar] || []).filter(function (d) {
      return c.knives || d.weapon !== 'knife';
    });
    if (!pool.length) pool = BY_RARITY[rar] || BY_RARITY.common;
    const def = pool[Math.floor(rnd() * pool.length) % pool.length];
    const st = (c.statChance > 0 && def.canStatTrak && rnd() < c.statChance) ? 1 : 0;
    return { defId: def.id, st: st };
  }

  // старый вызов совместимости: случайный скин из «кейса» по шансам Case
  function rollCase(rand) { return rollContainer('case', rand); }
  function randomDefOfRarity(rarityId, rand) {
    const pool = BY_RARITY[rarityId] || BY_RARITY.common;
    return pool[Math.floor((rand || Math.random)() * pool.length) % pool.length];
  }
  function pickRarity(rand) {
    return rollRarity(CONTAINERS[0].odds, rand);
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
    DEFAULT_PALETTE: DEFAULT_PALETTE,
    STATTRAK_MULT: STATTRAK_MULT,
    CONTAINERS: CONTAINERS,
    CONTAINER_BY_ID: CONTAINER_BY_ID,
    defById: defById,
    rarityInfo: rarityInfo,
    weaponName: weaponName,
    listForWeapon: listForWeapon,
    collectionOf: collectionOf,
    price: price,
    rollRarity: rollRarity,
    rollContainer: rollContainer,
    rollCase: rollCase,
    randomDefOfRarity: randomDefOfRarity,
    pickRarity: pickRarity
  };
})();
