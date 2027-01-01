/* ============================================================
   SHOOT'N'CATS — игровая логика
   ============================================================ */
(function () {
  'use strict';

  // ============================================================
  //  КОНСТАНТЫ
  // ============================================================
  // ============================================================
  //  ОРУЖИЕ: 4 пистолета, 4 автомата, 3 пулемёта, 3 снайперки, 3 дробовика, 3 тяжёлых
  //  price — цена в магазине раунда, cat — раздел витрины
  // ============================================================
  const WEAPONS = {
    // ---------- ПИСТОЛЕТЫ ----------
    pistol: {
      id: 'pistol', name: 'ПМ-9', cat: 'pistol', price: 0, slot: 'secondary',
      mag: 12, reserve: 48, rpm: 340, auto: false,
      dmg: 38, headMul: 3.2, range: 80, spreadHip: 1.1, spreadAim: 0.55,
      moveSpread: 1.1, recoil: 0.85, reload: 1.55, kick: 0.8, sound: 'pistol',
      pellets: 1, falloff: 0.985
    },
    groza: {
      id: 'groza', name: '«ГРОЗА»', cat: 'pistol', price: 500, slot: 'secondary',
      mag: 15, reserve: 60, rpm: 400, auto: false,
      dmg: 42, headMul: 3.4, range: 85, spreadHip: 0.95, spreadAim: 0.42,
      moveSpread: 1.0, recoil: 0.9, reload: 1.7, kick: 0.85, sound: 'pistol',
      pellets: 1, falloff: 0.987
    },
    whirlwind: {
      id: 'whirlwind', name: '«ВИХРЬ»', cat: 'pistol', price: 700, slot: 'secondary',
      mag: 6, reserve: 30, rpm: 150, auto: false,
      dmg: 72, headMul: 2.4, range: 75, spreadHip: 1.2, spreadAim: 0.5,
      moveSpread: 1.2, recoil: 2.2, reload: 2.6, kick: 2.0, sound: 'revolver',
      pellets: 1, falloff: 0.982
    },
    hornet: {
      id: 'hornet', name: '«ШЕРШЕНЬ»', cat: 'pistol', price: 600, slot: 'secondary',
      mag: 20, reserve: 80, rpm: 780, auto: true,
      dmg: 23, headMul: 2.8, range: 55, spreadHip: 1.8, spreadAim: 0.9,
      moveSpread: 1.3, recoil: 0.7, reload: 1.9, kick: 0.6, sound: 'smg',
      pellets: 1, falloff: 0.975
    },

    // ---------- АВТОМАТЫ ----------
    smg: {
      id: 'smg', name: 'ПП-9 «ОСА»', cat: 'rifle', price: 1500, slot: 'primary',
      mag: 30, reserve: 120, rpm: 900, auto: true,
      dmg: 17, headMul: 3.0, range: 80, spreadHip: 1.9, spreadAim: 0.75,
      moveSpread: 1.2, recoil: 0.6, reload: 1.95, kick: 0.8, sound: 'smg',
      pellets: 1, falloff: 0.982
    },
    ak: {
      id: 'ak', name: 'АК-74', cat: 'rifle', price: 2700, slot: 'primary',
      mag: 30, reserve: 90, rpm: 600, auto: true,
      dmg: 31, headMul: 4.0, range: 130, spreadHip: 1.35, spreadAim: 0.45,
      moveSpread: 1.6, recoil: 1.0, reload: 2.35, kick: 1.0, sound: 'rifle',
      pellets: 1, falloff: 0.988
    },
    lynx: {
      id: 'lynx', name: '«РЫСЬ» М4', cat: 'rifle', price: 2900, slot: 'primary',
      mag: 30, reserve: 90, rpm: 660, auto: true,
      dmg: 28, headMul: 3.8, range: 140, spreadHip: 1.15, spreadAim: 0.32,
      moveSpread: 1.4, recoil: 0.75, reload: 2.15, kick: 0.9, sound: 'rifle',
      pellets: 1, falloff: 0.99
    },
    harpoon: {
      id: 'harpoon', name: '«ГАРПУН»', cat: 'rifle', price: 3100, slot: 'primary',
      mag: 30, reserve: 90, rpm: 560, auto: true,
      dmg: 34, headMul: 4.2, range: 150, spreadHip: 1.05, spreadAim: 0.28,
      moveSpread: 1.5, recoil: 0.85, reload: 2.5, kick: 1.1, sound: 'rifle',
      pellets: 1, falloff: 0.99, vm: { s: 0.93, x: 0.21, y: -0.18, z: -0.8 }
    },

    // ---------- ПУЛЕМЁТЫ ----------
    vyuga: {
      id: 'vyuga', name: '«ВЬЮГА»', cat: 'lmg', price: 3200, slot: 'primary',
      mag: 45, reserve: 135, rpm: 820, auto: true,
      dmg: 22, headMul: 3.1, range: 115, spreadHip: 2.35, spreadAim: 0.86,
      moveSpread: 1.9, recoil: 1.35, reload: 3.8, kick: 1.2, sound: 'lmg',
      pellets: 1, falloff: 0.986, moveMul: 0.93, vm: { s: 0.9, x: 0.21, y: -0.185, z: -0.82 }
    },
    scythe: {
      id: 'scythe', name: '«КОСА»', cat: 'lmg', price: 3900, slot: 'primary',
      mag: 60, reserve: 120, rpm: 750, auto: true,
      dmg: 25, headMul: 3.2, range: 120, spreadHip: 2.4, spreadAim: 0.9,
      moveSpread: 2.0, recoil: 1.5, reload: 4.2, kick: 1.3, sound: 'lmg',
      pellets: 1, falloff: 0.986, moveMul: 0.92, vm: { s: 0.88, x: 0.21, y: -0.185, z: -0.82 }
    },
    moloch: {
      id: 'moloch', name: '«МОЛОХ»', cat: 'lmg', price: 4750, slot: 'primary',
      mag: 100, reserve: 100, rpm: 620, auto: true,
      dmg: 34, headMul: 3.4, range: 150, spreadHip: 2.8, spreadAim: 1.0,
      moveSpread: 2.2, recoil: 1.9, reload: 6.0, kick: 1.7, sound: 'lmg',
      pellets: 1, falloff: 0.99, moveMul: 0.85, vm: { s: 0.86, x: 0.22, y: -0.19, z: -0.84 }
    },

    // ---------- СНАЙПЕРКИ ----------
    korshun: {
      id: 'korshun', name: '«КОРШУН»', cat: 'sniper', price: 3400, slot: 'primary',
      mag: 4, reserve: 16, rpm: 52, auto: false,
      dmg: 86, headMul: 2.2, range: 190, spreadHip: 5.8, spreadAim: 0.035,
      moveSpread: 2.3, recoil: 2.7, reload: 2.7, kick: 2.2, sound: 'sniper',
      pellets: 1, falloff: 0.999, moveMul: 0.94, scope: true, zoomFov: 27,
      vm: { s: 0.82, x: 0.23, y: -0.19, z: -0.88 }
    },
    taifun: {
      id: 'taifun', name: '«ТАЙФУН»', cat: 'sniper', price: 4300, slot: 'primary',
      mag: 10, reserve: 30, rpm: 130, auto: false,
      dmg: 66, headMul: 2.5, range: 200, spreadHip: 5.2, spreadAim: 0.06,
      moveSpread: 2.2, recoil: 2.1, reload: 3.1, kick: 1.9, sound: 'sniper',
      pellets: 1, falloff: 0.999, moveMul: 0.9, scope: true, zoomFov: 28,
      vm: { s: 0.86, x: 0.22, y: -0.19, z: -0.86 }
    },
    needle: {
      id: 'needle', name: '«ИГЛА»', cat: 'sniper', price: 4750, slot: 'primary',
      mag: 5, reserve: 20, rpm: 42, auto: false,
      dmg: 108, headMul: 2.0, range: 220, spreadHip: 6.0, spreadAim: 0.02,
      moveSpread: 2.5, recoil: 3.2, reload: 3.2, kick: 2.6, sound: 'sniper',
      pellets: 1, falloff: 0.999, moveMul: 0.9, scope: true, zoomFov: 24,
      vm: { s: 0.8, x: 0.23, y: -0.19, z: -0.9 }
    },

    // ---------- ДРОБОВИКИ ----------
    duplet: {
      id: 'duplet', name: '«ДУПЛЕТ»', cat: 'shotgun', price: 1200, slot: 'primary',
      mag: 2, reserve: 12, rpm: 160, auto: false,
      dmg: 20, headMul: 1.9, range: 24, spreadHip: 5.2, spreadAim: 3.6,
      moveSpread: 1.4, recoil: 2.2, reload: 3.0, kick: 2.0, sound: 'shotgun',
      pellets: 8, falloff: 0.955, moveMul: 0.96
    },
    shotgun: {
      id: 'shotgun', name: 'ТОЗ-97', cat: 'shotgun', price: 1800, slot: 'primary',
      mag: 6, reserve: 24, rpm: 75, auto: false,
      dmg: 18, headMul: 2.2, range: 30, spreadHip: 4.6, spreadAim: 3.1,
      moveSpread: 1.4, recoil: 1.7, reload: 3.4, kick: 1.6, sound: 'shotgun',
      pellets: 8, falloff: 0.965
    },
    bars: {
      id: 'bars', name: '«БАРС»', cat: 'shotgun', price: 2700, slot: 'primary',
      mag: 8, reserve: 24, rpm: 145, auto: false,
      dmg: 16, headMul: 2.0, range: 36, spreadHip: 4.4, spreadAim: 2.6,
      moveSpread: 1.25, recoil: 1.2, reload: 3.0, kick: 1.15, sound: 'shotgun',
      pellets: 7, falloff: 0.968, moveMul: 0.97,
      vm: { s: 0.95, x: 0.21, y: -0.185, z: -0.8 }
    },

    // ---------- ТЯЖЁЛОЕ ----------
    grom: {
      id: 'grom', name: '«ГРОМ»', cat: 'heavy', price: 3600, slot: 'primary',
      mag: 3, reserve: 0, rpm: 80, auto: false,
      dmg: 110, headMul: 1, range: 120, spreadHip: 1.7, spreadAim: 0.8,
      moveSpread: 1.0, recoil: 1.8, reload: 4.5, kick: 1.5, sound: 'rocket',
      pellets: 1, falloff: 1, moveMul: 0.8, rocket: true, rocketSpeed: 28,
      blast: 3.8, vm: { s: 0.92, x: 0.21, y: -0.19, z: -0.84 }
    },
    kope: {
      id: 'kope', name: '«КОПЬЁ»', cat: 'heavy', price: 4200, slot: 'primary',
      mag: 1, reserve: 0, rpm: 35, auto: false,
      dmg: 200, headMul: 1, range: 150, spreadHip: 1.4, spreadAim: 0.55,
      moveSpread: 1.0, recoil: 2.2, reload: 5.0, kick: 2.1, sound: 'rocket',
      pellets: 1, falloff: 1, moveMul: 0.7, rocket: true, rocketSpeed: 34,
      blast: 4.8, vm: { s: 0.94, x: 0.21, y: -0.19, z: -0.86 }
    },
    bazooka: {
      id: 'bazooka', name: 'БАЗУКА', cat: 'heavy', price: 5000, slot: 'primary',
      mag: 2, reserve: 0, rpm: 45, auto: false,
      dmg: 260, headMul: 1, range: 150, spreadHip: 1.8, spreadAim: 1.0,
      moveSpread: 1.2, recoil: 2.6, reload: 8.0, kick: 2.4, sound: 'rocket',
      pellets: 1, falloff: 1, moveMul: 0.55, rocket: true, rocketSpeed: 22,
      blast: 6.5, vm: { s: 0.95, x: 0.21, y: -0.19, z: -0.85 }
    },
    // ---------- ГРАНАТА (виртуальный слот: свайп вверх) ----------
    grenade: {
      id: 'grenade', name: 'ГРАНАТА', cat: 'nade', price: 0, slot: 'nade',
      mag: 1, reserve: 0, rpm: 30, auto: false,
      dmg: 0, headMul: 1, range: 0, spreadHip: 0, spreadAim: 0,
      moveSpread: 0, recoil: 0, reload: 0.6, kick: 0.25, sound: 'melee',
      pellets: 0, throwable: true
    },
    knife: {
      id: 'knife', name: 'НОЖ', cat: 'knife', price: 0, slot: 'knife',
      mag: 1, reserve: 0, rpm: 150, auto: false,
      dmg: 150, headMul: 1, range: 1.9, spreadHip: 0, spreadAim: 0,
      moveSpread: 0, recoil: 0, reload: 99, kick: 0.3, sound: 'melee',
      pellets: 0, melee: true
    },
    claws: {
      id: 'claws', name: 'КЛИНКИ', cat: 'knife', price: 0, slot: 'knife',
      mag: 1, reserve: 0, rpm: 205, auto: false,
      dmg: 150, headMul: 1, range: 1.85, spreadHip: 0, spreadAim: 0,
      moveSpread: 0, recoil: 0, reload: 99, kick: 0.45, sound: 'melee',
      pellets: 0, melee: true
    },
    karambit: {
      id: 'karambit', name: 'КЕРАМБИТ', cat: 'knife', price: 0, slot: 'knife',
      mag: 1, reserve: 0, rpm: 160, auto: false,
      dmg: 150, headMul: 1, range: 1.95, spreadHip: 0, spreadAim: 0,
      moveSpread: 0, recoil: 0, reload: 99, kick: 0.45, sound: 'melee',
      pellets: 0, melee: true
    },
    butterfly: {
      id: 'butterfly', name: 'БАБОЧКА', cat: 'knife', price: 0, slot: 'knife',
      mag: 1, reserve: 0, rpm: 200, auto: false,
      dmg: 150, headMul: 1, range: 1.9, spreadHip: 0, spreadAim: 0,
      moveSpread: 0, recoil: 0, reload: 99, kick: 0.42, sound: 'melee',
      pellets: 0, melee: true
    }
  };

  // ГРАНАТЫ: 4 типа, в бой можно взять 1 любую
  const GRENADES = {
    flash: { id: 'flash', name: 'ФЛЭШКА', price: 300, fuse: 1.8, radius: 9, blind: 3, stun: 3, desc: 'СЛЕПИТ ПРИ ВЗГЛЯДЕ · ОГЛУШАЕТ РЯДОМ' },
    he: { id: 'he', name: 'HE', price: 500, fuse: 2.0, radius: 5.5, dmg: 110, desc: 'ОСКОЛОЧНАЯ · УРОН ПО ПЛОЩАДИ' },
    smoke: { id: 'smoke', name: 'СМОУК', price: 700, fuse: 1.6, radius: 10.2, life: 10, desc: 'ДЫМ 10 СЕК · В НЁМ ТЕБЯ НЕ ВИДНО' },
    molotov: { id: 'molotov', name: 'МОЛОТОВ', price: 900, fuse: 0, radius: 2.6, life: 10, dps: 16, desc: 'ОГОНЬ 10 СЕК НА ГОРИЗОНТАЛЬНОЙ ПОВЕРХНОСТИ' }
  };
  const KNIFE_SLOT_IDS = ['knife', 'claws', 'karambit', 'butterfly'];
  function isKnifeId(id) {
    const w = WEAPONS[id];
    return !!(w && w.slot === 'knife');
  }
  function knifeState() {
    const out = {};
    KNIFE_SLOT_IDS.forEach(function (k) { out[k] = { ammo: 1, reserve: 0 }; });
    return out;
  }
  function activeKnifeId(p) {
    if (p && p.isMe && window.Profile && Profile.knifeWeapon) return Profile.knifeWeapon();
    return (p && p.knife && isKnifeId(p.knife)) ? p.knife : 'knife';
  }

  const WEAPON_CATS = [
    { id: 'pistol', name: 'ПИСТОЛЕТЫ' },
    { id: 'rifle', name: 'АВТОМАТЫ' },
    { id: 'lmg', name: 'ПУЛЕМЁТЫ' },
    { id: 'sniper', name: 'СНАЙПЕРКИ' },
    { id: 'shotgun', name: 'ДРОБОВИКИ' },
    { id: 'heavy', name: 'ТЯЖЁЛОЕ' },
    { id: 'nade', name: 'ГРАНАТЫ' }
  ];

  const DEFAULT_PISTOL = 'pistol';
  const DEFAULT_PRIMARY = null;

  // ============================================================
  //  РАУНДЫ И ЭКОНОМИКА
  // ============================================================
  const ROUNDS_TOTAL = 5;
  const ROUND_TIME = 240;        // 4 минуты на раунд
  const BUY_TIME = 15;           // закупка в начале раунда
  const NADE_CHARGE_MAX = 3.0;   // держим кнопку броска до 3 сек — сила броска растёт
  const ROUNDS_TO_WIN = 3;       // best of 5
  const START_MONEY = 800;
  const KILL_MONEY = 300;
  const HEAD_MONEY = 100;
  const WIN_MONEY = 1400;
  const LOSS_MONEY = 700;
  const ROUND_KILL_LIMIT = 30;   // досрочно закрыть раунд

  // «РЫБАБОМБА»
  const BOMB_FUSE = 40;          // секунд до взрыва рыбы
  const BOMB_PLANT = 4.0;        // закладка
  const BOMB_DEFUSE = 7.0;       // обезвреживание
  const BOMB_USE_RANGE = 2.0;    // дистанция взаимодействия
  const BOMB_PICK_RANGE = 1.4;   // подбор выпавшей рыбы
  const RESPAWN_TIME = 3.0;
  const BOT_NAMES = ['МУРКА', 'БАРСИК', 'ПУШОК', 'ТИГРА'];
  // общие «открытые» комнаты для быстрого подбора
  const QUICK_ROOMS = ['Q7X2', 'M4K9', 'Z3P8'];

  const STEP_HEIGHT = 0.56;
  const PLAYER_R = 0.37;
  const STAND_H = 1.72;
  const CROUCH_H = 1.15;
  const GRAVITY = 21;
  const JUMP_V = 8.6;

  // ============================================================
  //  МОДИФИКАТОРЫ БОЯ (включает и настраивает только хост в лобби)
  // ============================================================
  // Значения подобраны с запасом «больших чисел», но в безопасных пределах,
  // чтобы не ломались физика, HUD, урон и сеть.
  const MODIFIERS = [
    { id: 'dmg', name: 'УРОН', def: 2, values: [1.5, 2, 3, 4, 5, 6, 8, 10],
      fmt: function (v) { return '×' + fmtNum(v); } },
    { id: 'jump', name: 'ПРЫЖОК', def: 1.5, values: [1.2, 1.35, 1.5, 1.65, 1.8],
      fmt: function (v) { return '×' + fmtNum(v); } },
    { id: 'hp', name: 'ЗДОРОВЬЕ', def: 200, values: [150, 200, 300, 400, 500, 750, 1000],
      fmt: function (v) { return v + ' HP'; } },
    { id: 'ammo', name: 'ПАТРОНЫ', def: 2, values: [1.5, 2, 3, 4, 5],
      fmt: function (v) { return 'магазин ×' + fmtNum(v); } },
    { id: 'money', name: 'ДЕНЬГИ', def: 4000, values: [2000, 4000, 8000, 12000, 20000, 50000],
      fmt: function (v) { return 'старт $' + v; } },
    { id: 'nades', name: 'ГРАНАТЫ', def: 99, values: [3, 5, 10, 25, 50, 99],
      fmt: function (v) { return v >= 99 ? '∞' : (v + ' шт'); } },
    { id: 'speed', name: 'СКОРОСТЬ', def: 1.35, values: [1.15, 1.25, 1.35, 1.5, 1.7, 1.9],
      fmt: function (v) { return '×' + fmtNum(v); } }
  ];
  const NADE_INF = 99;
  function fmtNum(v) {
    return String(Math.round((+v || 0) * 100) / 100);
  }
  function modById(id) {
    for (let i = 0; i < MODIFIERS.length; i++) if (MODIFIERS[i].id === id) return MODIFIERS[i];
    return null;
  }
  function modClamp(m, v) {
    if (!m) return 0;
    let x = +v;
    if (!isFinite(x)) x = m.def;
    const vals = m.values;
    if (!vals || !vals.length) return x;
    let best = vals[0], bd = Infinity;
    for (let i = 0; i < vals.length; i++) {
      const d = Math.abs(vals[i] - x);
      if (d < bd) { bd = d; best = vals[i]; }
    }
    return best;
  }
  function modsPack(mods) {
    const out = {};
    if (!mods) return out;
    MODIFIERS.forEach(function (m) {
      const v = mods[m.id];
      if (v === undefined || v === null || v === false || v === 0) return;
      out[m.id] = modClamp(m, v === true ? m.def : v);
    });
    return out;
  }
  function modsParse(src) {
    if (!src) return {};
    if (Array.isArray(src)) {
      const out = {};
      MODIFIERS.forEach(function (m) { if (src.indexOf(m.id) >= 0) out[m.id] = m.def; });
      return out;
    }
    if (typeof src === 'object') return modsPack(src);
    return {};
  }
  function modOn(id) { return !!(G && G.mods && G.mods[id] !== undefined && +G.mods[id] > 0); }
  function modVal(id) { return (G && G.mods && G.mods[id] !== undefined && isFinite(+G.mods[id])) ? +G.mods[id] : 0; }
  function modsActive() {
    if (!G || !G.mods) return false;
    for (const k in G.mods) if (G.mods[k] !== undefined && +G.mods[k] > 0) return true;
    return false;
  }
  function roomModsActive() {
    if (!G || !G.roomMods) return false;
    for (const k in G.roomMods) if (G.roomMods[k] !== undefined && +G.roomMods[k] > 0) return true;
    return false;
  }
  function maxHp() { return modOn('hp') ? Math.round(modVal('hp')) : 100; }
  function magOf(w) { return (w && w.mag) ? Math.max(1, Math.round(w.mag * (modOn('ammo') ? modVal('ammo') : 1))) : 1; }
  function reserveOf(w) { return (w && w.reserve) ? Math.round(w.reserve * (modOn('ammo') ? modVal('ammo') : 1)) : 0; }
  function dmgMul() { return modOn('dmg') ? Math.max(1, modVal('dmg')) : 1; }
  function nadeInf() { return modOn('nades') && modVal('nades') >= NADE_INF; }
  function nadeModCount() { return Math.max(1, Math.round(modVal('nades') || 1)); }

  // ============================================================
  //  СОСТОЯНИЕ
  // ============================================================
  const G = {
    state: 'boot',              // boot | menu | lobby | play
    mode: 'practice',           // practice | online
    scene: null, camera: null, renderer: null,
    viewScene: null, viewCamera: null,
    me: null,
    players: new Map(),
    scores: new Map(),
    effects: null,
    weaponMesh: null,
    time: 0,
    lastFrame: 0,
    matchTime: ROUND_TIME,
    matchActive: false,
    round: 1,
    roundTime: ROUND_TIME,
    buyTime: BUY_TIME,
    phase: 'idle',
    roundWins: 0,
    roundLoses: 0,
    roundKillsMe: 0,
    money: START_MONEY,
    endT: 0,
    gameMode: 'dm',
    roomMode: null,
    roomMods: {},               // выбранные модификаторы в лобби (значение = включён)
    roomModVals: {},            // запомненные значения для повторного включения
    mods: {},                   // снимок модификаторов текущего матча
    bomb: null,
    teamWins: { atk: 0, def: 0 },
    scoped: false,
    nadeCharge: -1,
    shopOpen: false,
    shopCat: 'pistol',
    quality: 1,
    sens: 1,
    vol: 0.9,
    fov: 74,
    invertY: false,
    chColor: '#eafff0',
    audioReady: false,
    paused: false,
    clock: 0,
    lastNetSend: 0,
    lastHud: 0,
    lastRadar: 0,
    kills: 0,
    // новые настройки и состояние фич
    showDmg: true,
    vmAdsK: 0, adsK: 0, camRoll: 0,
    streak: 0, multiN: 0, lastKillAt: -99,
    bannerQueue: [], bannerBusy: false,
    scoreboardOpen: false, sbPinned: false
  };

  const input = {
    mx: 0, mz: 0,
    lookX: 0, lookY: 0,
    fire: false, aimToggle: false, shiftAim: false, jump: false,
    crouch: false, reload: false, switchW: false,
    slot1: false, slot2: false, slot3: false, use: false,
    touchMove: false
  };

  function aiming() { return input.aimToggle || input.shiftAim; }

  // ============================================================
  //  РЕЖИМЫ И КОМАНДЫ
  // ============================================================
  function isBombMode() { return G.gameMode === 'bomb'; }

  function isEnemy(a, b) {
    if (!a || !b || a === b) return false;
    if (!isBombMode()) return true;
    return !!(a.team && b.team) && a.team !== b.team;
  }

  function myTeam() { return G.me ? G.me.team : null; }

  function teamLabel(t) {
    if (t === 'atk') return 'АТАКА';
    if (t === 'def') return 'ЗАЩИТА';
    return 'БОЙНЯ';
  }

  function siteById(id) {
    const list = World.sites || [];
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function siteAt(x, z) {
    const list = World.sites || [];
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (Math.hypot(x - s.x, z - s.z) <= (s.r || 2.7)) return s;
    }
    return null;
  }

  const el = {};
  function $(id) { return document.getElementById(id); }

  // ============================================================
  //  ИНИЦИАЛИЗАЦИЯ СЦЕНЫ
  // ============================================================
  function initThree() {
    const canvas = $('c');
    // телефон/планшет: мягче настройки рендера, чтобы не лагало
    const ua = navigator.userAgent || '';
    G.isMobile = /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(ua) ||
      (navigator.maxTouchPoints > 1 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    G.isAndroid = !!window.__IS_ANDROID__;
    G.isIOS = !!window.__IS_IOS__;
    const renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: window.devicePixelRatio < 2 && !G.isAndroid,
      powerPreference: 'high-performance',
      stencil: false,
      logarithmicDepthBuffer: false,
      precision: 'highp'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    // Физически правдоподобные блики на металле — через environment-map (PMREM),
    // без устаревших флагов освещения, которые three.js уже удалил.
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = G.isAndroid ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.autoClear = false;
    G.renderer = renderer;
    // анизотропия до 8x: текстуры пола и стен не «мылятся» под углом
    if (window.Tex && Tex.setAnisotropy) {
      const an = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;
      Tex.setAnisotropy(Math.min(G.isAndroid ? 4 : 8, an || 4));
    }

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xd7c19a, 55, 165);
    G.scene = scene;

    const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.03, 260);
    camera.rotation.order = 'YXZ';
    G.camera = camera;

    // ---- небо: градиент, светило с диском, звёзды и облака ----
    const skyGeo = new THREE.SphereGeometry(200, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      defines: G.isAndroid ? { ANDROID_SKY: 1 } : {},
      uniforms: {
        top: { value: new THREE.Color(0x79a6d8) },
        mid: { value: new THREE.Color(0xe7d3aa) },
        bot: { value: new THREE.Color(0xf0dcb4) },
        sun: { value: new THREE.Vector3(26, 54, 34).normalize() },
        stars: { value: 0.0 },
        sunCol: { value: new THREE.Color(0xfff0d6) },
        uTime: { value: 0 },
        uCloud: { value: 0.7 }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sun; uniform vec3 sunCol;',
        'uniform float stars; uniform float uTime; uniform float uCloud;',
        'varying vec3 vDir;',
        'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float noise(vec2 p){',
        '  vec2 i = floor(p), f = fract(p);',
        '  f = f * f * (3.0 - 2.0 * f);',
        '  float a = hash(i), b = hash(i + vec2(1.0, 0.0));',
        '  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));',
        '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);',
        '}',
        'float fbm(vec2 p){',
        '  float v = 0.0, a = 0.5;',
        '  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.1, 3.7); a *= 0.5; }',
        '  return v;',
        '}',
        'float fbmLow(vec2 p){',
        '  float v = 0.0, a = 0.5;',
        '  for (int i = 0; i < 2; i++) { v += a * noise(p); p = p * 2.03 + vec2(17.1, 3.7); a *= 0.5; }',
        '  return v;',
        '}',
        'void main(){',
        '  vec3 dir = normalize(vDir);',
        '  float h = clamp(dir.y, -1.0, 1.0);',
        '  vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.62, h)) : mix(mid, bot, smoothstep(0.0, 0.35, -h));',
        '  float sd = max(dot(dir, normalize(sun)), 0.0);',
        '  c += sunCol * pow(sd, 22.0) * 1.05;',
        '  c += sunCol * pow(sd, 4.0) * 0.14;',
        '  c += sunCol * (1.0 - smoothstep(0.9992, 0.9998, sd)) * 0.0;',
        '  c += sunCol * smoothstep(0.9991, 0.9997, sd) * 2.2;',
        '  vec2 st = vec2(atan(dir.z, dir.x) * 55.0, asin(clamp(dir.y, -1.0, 1.0)) * 55.0);',
        '  vec2 cell = floor(st);',
        '  vec2 gv = fract(st) - 0.5;',
        '  float sn = hash(cell);',
        '  float tw = 0.74 + 0.26 * sin(uTime * (1.0 + sn * 2.5) + sn * 40.0);',
        '  float star = step(0.978, sn) * (1.0 - smoothstep(0.04, 0.26, length(gv)));',
        '  star *= smoothstep(0.02, 0.32, dir.y) * stars * tw;',
        '  c += vec3(0.82, 0.9, 1.0) * star * 1.45;',
        '  if (dir.y > 0.015 && uCloud > 0.01) {',
        '    vec2 p = dir.xz / (dir.y + 0.28) * 1.55;',
        '    p += vec2(uTime * 0.006, uTime * 0.0022);',
        '    float f = fbm(p);',
        '#ifdef ANDROID_SKY',
        '    float f2 = fbmLow(p * 2.25 + 4.0);',
        '#else',
        '    float f2 = fbm(p * 2.25 + 4.0);',
        '#endif',
        '    float cl = smoothstep(0.48, 0.82, f * 0.72 + f2 * 0.28);',
        '    cl *= smoothstep(0.015, 0.16, dir.y);',
        '    vec3 cloudCol = mix(mid * 0.82, sunCol, 0.32 + 0.34 * sd);',
        '    cloudCol = mix(cloudCol, top * 1.05, 0.35);',
        '    c = mix(c, cloudCol, cl * 0.7 * uCloud);',
        '  }',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.frustumCulled = false;
    // небо рисуем последним среди непрозрачных: depth-буфер уже заполнен
    // домами и землёй, и дорогой шейдер облаков считается только для видимых
    // участков неба, а не под каждым пикселем сцены
    sky.renderOrder = 999;
    scene.add(sky);
    G.sky = sky;

    // ---- ореол солнца/луны ----
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: Tex.sprite('glow'), color: 0xffe6b0,
      blending: THREE.AdditiveBlending, transparent: true,
      depthWrite: false, fog: false, opacity: 0.38
    }));
    halo.scale.setScalar(34);
    scene.add(halo);
    G.sunHalo = halo;

    // ---- свет ----
    const hemi = new THREE.HemisphereLight(0xc3d8f0, 0xc39a63, 1.05);
    scene.add(hemi);
    G.hemi = hemi;
    const ambient = new THREE.AmbientLight(0xffe2bd, 0.32);
    scene.add(ambient);
    G.ambient = ambient;

    const sun = new THREE.DirectionalLight(0xfff0d6, 2.9);
    sun.position.set(26, 54, 34);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    // арена 60×60: тень охватывает её с запасом, но без лишнего размытия
    sun.shadow.camera.left = -34;
    sun.shadow.camera.right = 34;
    sun.shadow.camera.top = 34;
    sun.shadow.camera.bottom = -34;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.022;
    scene.add(sun);
    scene.add(sun.target);
    G.sun = sun;

    const fill = new THREE.DirectionalLight(0xa9c4e8, 0.35);
    fill.position.set(-30, 24, 30);
    scene.add(fill);

    // ---- сцена прицела (viewmodel) ----
    const vs = new THREE.Scene();
    const vc = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.01, 6);
    vs.add(vc);
    vs.add(new THREE.HemisphereLight(0xe8f0fa, 0x5a4c38, 1.8));
    const vl = new THREE.DirectionalLight(0xfff2dd, 3.4);
    vl.position.set(0.6, 1.2, 1.0);
    vs.add(vl);
    const vl2 = new THREE.DirectionalLight(0xffc890, 1.6);
    vl2.position.set(-1.0, 0.4, -0.6);
    vs.add(vl2);
    G.viewScene = vs;
    G.viewCamera = vc;

    if (window.PostFX) PostFX.init(renderer, scene, camera);

    window.addEventListener('resize', onResize);
  }

  function hex6(n) { return ('000000' + ((n || 0) >>> 0).toString(16)).slice(-6); }

  // окружение для PBR-бликов: панорама из цветов темы + силуэты построек
  // и уличные огни → PMREM. Чем богаче панорама, тем «живее» металл.
  let envSeed = 1337;
  function erand() { envSeed = (envSeed * 16807) % 2147483647; return envSeed / 2147483647; }
  function buildEnvTexture(t) {
    if (!G.renderer || !THREE.PMREMGenerator) return null;
    const W = 1024, H = 512;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#' + hex6(t.skyTop));
    grad.addColorStop(0.38, '#' + hex6(t.skyMid));
    grad.addColorStop(0.5, '#' + hex6(t.skyBot));
    grad.addColorStop(0.53, '#' + hex6(t.fog || t.skyBot));
    grad.addColorStop(0.64, '#' + hex6(t.hemiGround));
    grad.addColorStop(1, '#080807');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // мягкие облачные полосы в верхней полусфере
    for (let i = 0; i < 26; i++) {
      const cx2 = erand() * W, cy2 = erand() * H * 0.36, rw = 60 + erand() * 170, rh = 10 + erand() * 26;
      const cg = g.createRadialGradient(cx2, cy2, 1, cx2, cy2, rw);
      cg.addColorStop(0, 'rgba(255,250,240,' + (0.05 + erand() * 0.1) + ')');
      cg.addColorStop(1, 'rgba(255,250,240,0)');
      g.fillStyle = cg; g.save(); g.translate(cx2, cy2); g.scale(1, rh / rw); g.translate(-cx2, -cy2);
      g.beginPath(); g.arc(cx2, cy2, rw, 0, 6.283); g.fill(); g.restore();
    }
    // светило: яркое пятно для бликов на металле
    const sx = 0.5 + Math.atan2(t.sunPos[0], t.sunPos[2]) / (Math.PI * 2);
    const sy = Math.max(0.16, Math.min(0.42, 0.42 - t.sunPos[1] / 240));
    const rg = g.createRadialGradient(sx * W, sy * H, 1, sx * W, sy * H, 160);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.1, '#' + hex6(t.sun));
    rg.addColorStop(0.4, 'rgba(255,240,210,.24)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
    // второй мягкий отсвет с противоположной стороны
    const rg2 = g.createRadialGradient(W - sx * W, H * 0.5, 2, W - sx * W, H * 0.5, 200);
    rg2.addColorStop(0, '#' + hex6(t.hemiSky));
    rg2.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 0.35;
    g.fillStyle = rg2; g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    // силуэты ангаров, кранов и контейнеров на линии горизонта
    const sil = t.stars ? 'rgba(6,8,14,0.7)' : 'rgba(22,18,14,0.5)';
    g.fillStyle = sil;
    for (let i = 0; i < 58; i++) {
      const bw = 16 + erand() * 70, bh = 8 + erand() * 62, bx = erand() * W;
      g.fillRect(bx, H * 0.5 - bh + 10, bw, bh + 14);
      if (erand() < 0.3) g.fillRect(bx + bw * 0.3, H * 0.5 - bh - 14 + 10, 3, 16);
    }
    g.fillRect(0, H * 0.5 + 6, W, H * 0.14);
    // цветные огни фонарей: тёплые и холодные блики на металле
    for (let i = 0; i < 14; i++) {
      const lx = erand() * W, ly = H * 0.5 - 4 - erand() * 30;
      const col = (i % 3 === 0) ? '#ff5a3c' : (i % 3 === 1 ? '#ffb45e' : '#8fc4ff');
      const rr2 = 18 + erand() * 26;
      const lg = g.createRadialGradient(lx, ly, 1, lx, ly, rr2);
      lg.addColorStop(0, col); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.55; g.fillStyle = lg; g.fillRect(lx - rr2, ly - rr2, rr2 * 2, rr2 * 2);
    }
    g.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(G.renderer);
    pm.compileEquirectangularShader();
    const rt = pm.fromEquirectangular(tex);
    tex.dispose();
    pm.dispose();
    return rt.texture;
  }

  // Теневой фрустум ездит за игроком: вместо размытой тени на всю арену
  // получаем вдвое более плотную сетку теней там, где игрок реально смотрит.
  function updateSunShadow(cx, cz, half) {
    const s = G.sun, off = G.sunOffset;
    if (!s || !off) return;
    s.position.set(cx + off.x, off.y, cz + off.z);
    s.target.position.set(cx, 0, cz);
    s.target.updateMatrixWorld();
    if (G.renderer && G.renderer.shadowMap) G.renderer.shadowMap.needsUpdate = true;
    const cam = s.shadow.camera;
    if (cam.right !== half) {
      cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half;
      cam.updateProjectionMatrix();
    }
  }

  // переносим палитру карты в сцену: небо, солнце, туман, экспозиция
  function applyTheme() {
    const t = World.theme;
    if (!t || !G.sun) return;
    G.sun.color.setHex(t.sun);
    G.sun.intensity = t.sunInt;
    G.sun.position.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]);
    G.sun.target.position.set(0, 0, 0);
    G.hemi.color.setHex(t.hemiSky);
    G.hemi.groundColor.setHex(t.hemiGround);
    G.hemi.intensity = t.hemiInt;
    G.ambient.color.setHex(t.ambient);
    G.ambient.intensity = t.ambInt;
    if (G.scene.fog) {
      G.scene.fog.color.setHex(t.fog);
      G.scene.fog.near = t.fogNear;
      G.scene.fog.far = t.fogFar * (G.fogMul || 1);
    }
    if (G.sky) {
      const u = G.sky.material.uniforms;
      u.top.value.setHex(t.skyTop);
      u.mid.value.setHex(t.skyMid);
      u.bot.value.setHex(t.skyBot);
      u.sun.value.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]).normalize();
      if (u.stars) u.stars.value = t.stars || 0;
      if (u.sunCol) u.sunCol.value.setHex(t.sun);
      if (u.uCloud) u.uCloud.value = t.cloud === undefined ? 0.7 : t.cloud;
    }
    // PBR-окружение для бликов (сцена и оружие в руках)
    if (G.renderer && window.World && World.mapId && G._envMapId !== World.mapId) {
      const env = buildEnvTexture(t);
      if (env) {
        if (G._envMap) G._envMap.dispose();
        G._envMap = env;
        G._envMapId = World.mapId;
        G.scene.environment = env;
        if (G.viewScene) G.viewScene.environment = env;
      }
    }
    G.renderer.toneMappingExposure = t.exposure || 1.05;
    if (G.sunHalo) {
      const sd = new THREE.Vector3(t.sunPos[0], t.sunPos[1], t.sunPos[2]).normalize();
      G.sunHalo.position.copy(sd.multiplyScalar(150));
      G.sunHalo.material.color.setHex(t.sun);
      G.sunHalo.material.opacity = (t.stars ? 0.5 : 0.38);
    }
    // направление на светило запоминаем отдельно от позиции теневого фрустума
    G.sunOffset = new THREE.Vector3(t.sunPos[0], t.sunPos[1], t.sunPos[2]);
    updateSunShadow(0, 0, 32);
    // цветовой стиль постобработки под настроение карты
    if (window.PostFX && PostFX.setStyle) PostFX.setStyle(World.mapId || 'default');
    // погода/атмосфера: пересобираем только при смене карты
    if (window.Weather) {
      if (Weather.mapId !== World.mapId || !Weather.mapId) Weather.build(G.scene, World.mapId || 'yard');
      Weather.setQuality(G.quality === undefined ? 1 : G.quality);
    }
  }

  function clearEffects() {
    const fx = G.effects;
    if (!fx) return;
    fx.tracers.forEach(function (t) { t.mesh.visible = false; t.life = 0; });
    fx.decals.forEach(function (d) { d.visible = false; });
    fx.puffs.forEach(function (p) { p.sprite.visible = false; });
    fx.shells.forEach(function (s) { s.mesh.visible = false; s.life = 0; });
    if (fx.sparks) {
      const arr = fx.sparks.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) arr[i + 1] = -999;
      fx.sparks.geometry.attributes.position.needsUpdate = true;
    }
  }

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    G.camera.aspect = w / h;
    G.camera.updateProjectionMatrix();
    G.viewCamera.aspect = w / h;
    G.viewCamera.updateProjectionMatrix();
    G.renderer.setSize(w, h);
    if (window.PostFX) PostFX.setSize(w, h, G.renderer.getPixelRatio());
  }

  // ============================================================
  //  ИГРОК
  // ============================================================
  function makePlayer(id, name, isMe) {
    return {
      id: id, name: name, isMe: !!isMe, isBot: false,
      pos: new THREE.Vector3(0, 0, 0),
      vel: new THREE.Vector3(0, 0, 0),
      target: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
      yaw: 0, pitch: 0,
      hp: 100, dead: false,
      onGround: true, crouch: false, crouchAmt: 0,
      team: null,
      primary: DEFAULT_PRIMARY,
      secondary: DEFAULT_PISTOL,
      weapon: DEFAULT_PISTOL,
      knife: isMe ? activeKnifeId(null) : 'knife',
      owned: [DEFAULT_PISTOL].concat(KNIFE_SLOT_IDS),
      weapons: Object.assign({
        pistol: { ammo: WEAPONS.pistol.mag, reserve: WEAPONS.pistol.reserve }
      }, knifeState()),
      reloading: 0, nextShot: 0, recoilIdx: 0,
      nadeType: null, nadeCount: 0, blindT: 0, stunT: 0,
      recPitch: 0, recYaw: 0,
      model: null, palette: 0,
      walkPhase: 0, speed2d: 0, lastPos: new THREE.Vector3(),
      deathT: 0, respawnT: 0,
      aimAt: null, fireT: 0, strafe: 1, strafeT: 0, waypoint: null,
      lastSeen: 0, muzzleT: 0,
      kills: 0, deaths: 0
    };
  }

  function spawnListFor(p) {
    if (isBombMode() && p && p.team && World.teams && World.teams[p.team] && World.teams[p.team].length) {
      return World.teams[p.team];
    }
    return World.spawns;
  }

  function spawnPoint(p, spawnIdx) {
    const list = spawnListFor(p);
    const n = list.length;
    if (!n) return { x: 0, y: 0, z: 0 };
    // старт раунда: индекс задан явно и уникален для игрока — берём точку как есть,
    // иначе соседние точки одной команды (они ближе 4 м) считались бы занятыми
    if (spawnIdx !== undefined && spawnIdx !== null && spawnIdx >= 0) {
      return list[(spawnIdx | 0) % n];
    }
    // занятые точки: рядом (4 м) уже стоит живой игрок
    const taken = new Array(n).fill(false);
    G.players.forEach(function (o) {
      if (!p || o === p || o.dead) return;
      for (let i = 0; i < n; i++) {
        const dx = o.pos.x - list[i].x, dz = o.pos.z - list[i].z;
        if (dx * dx + dz * dz < 16) taken[i] = true;
      }
    });
    // стартовый индекс зависит от id: разные игроки не выберут одну точку
    const id = (p && p.id) ? p.id : '';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const seed = (h ^ (h >>> 15)) >>> 0;
    const start = (spawnIdx !== undefined && spawnIdx >= 0) ? (spawnIdx | 0) : seed;

    // свободные точки, отсортированные по удалённости от живых игроков
    const cand = [];
    for (let i = 0; i < n; i++) {
      if (taken[i]) continue;
      let dmin = 1e9;
      G.players.forEach(function (o) {
        if (!p || o === p || o.dead) return;
        const dx = o.pos.x - list[i].x, dz = o.pos.z - list[i].z;
        const d = dx * dx + dz * dz;
        if (d < dmin) dmin = d;
      });
      cand.push({ i: i, score: (dmin === 1e9 ? 1e6 : dmin) + Math.random() * 6 });
    }
    if (!cand.length) return list[(seed + Math.floor(Math.random() * n)) % n];
    cand.sort(function (a, b) { return b.score - a.score; });
    // обходим самые дальние точки по кругу от индекса игрока:
    // у разных игроков старт разный, поэтому и точки разные
    for (let k = 0; k < cand.length; k++) {
      const c = cand[(start + k) % cand.length];
      if (!taken[c.i]) return list[c.i];
    }
    return list[cand[0].i];
  }

  function respawn(p, spawnIdx) {
    const s = spawnPoint(p, spawnIdx);
    p.pos.set(s.x, 0, s.z);
    p.vel.set(0, 0, 0);
    // смотрим в сторону центра карты
    p.yaw = Math.atan2(s.x, s.z);
    p.pitch = 0;
    p.hp = maxHp();
    p.dead = false;
    p.deathT = 0;
    p.blindT = 0;
    p.stunT = 0;
    p.crouch = false;
    p.useHold = false;
    p.reloading = 0;
    p.recoilIdx = 0;
    p.recPitch = 0; p.recYaw = 0;
    p.hurtT = 0; p.hurtSide = 1;
    for (const k in p.weapons) {
      if (!WEAPONS[k]) continue;
      p.weapons[k].ammo = magOf(WEAPONS[k]);
      p.weapons[k].reserve = reserveOf(WEAPONS[k]);
    }
    if (p.primary && ownsWeapon(p, p.primary)) p.weapon = p.primary;
    else if (p.secondary && ownsWeapon(p, p.secondary)) p.weapon = p.secondary;
    else if (ownsWeapon(p, DEFAULT_PISTOL)) p.weapon = DEFAULT_PISTOL;
    else p.weapon = p.knife || 'knife';
    if (p.model) {
      p.model.visible = true;
      p.model.userData.parts.body.rotation.x = 0;
      p.model.position.copy(p.pos);
      p.model.rotation.set(0, p.yaw, 0);
    }
    if (p.isMe) {
      G._vmPrevYaw = p.yaw;
      G._vmPrevPitch = p.pitch;
      G.vmLookX = 0; G.vmLookY = 0;
      G.nadeCharge = -1;
      G.camY = p.pos.y + eyeHeight(p);
      G.camera.position.set(p.pos.x, G.camY, p.pos.z);
      G.hurtPitch = 0; G.hurtYaw = 0; G.hurtRoll = 0;
      G.landKick = 0; G.shake = 0;
      G.blindT = 0; G.stunT = 0;
      hideDeathScreen();
      G.spectate = null;
      updateSpectateHud();
      Snd.spawn();
    }
  }

  function eyeHeight(p) {
    return p.crouch ? 0.96 : 1.5;
  }

  // ============================================================
  //  ФИЗИКА ИГРОКА
  // ============================================================
  function overlaps(c, x, z, y, r, h) {
    if (!(y + h > c.y0 && y < c.y1)) return false;
    if (c.shape === 'circle') {
      const dx = x - c.cx, dz = z - c.cz;
      return dx * dx + dz * dz < (r + c.r) * (r + c.r);
    }
    return x + r > c.x0 && x - r < c.x1 &&
      z + r > c.z0 && z - r < c.z1;
  }

  function anyOverlap(p, r, h) {
    const list = World.colliders;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.ramp || c.bulletOnly) continue;
      if (overlaps(c, p.pos.x, p.pos.z, p.pos.y, r, h)) return true;
    }
    return false;
  }

  // Выталкивание по одной оси. Возвращает число задетых препятствий.
  function resolveAxis(p, axis, r, h) {
    const list = World.colliders;
    let hits = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.ramp || c.bulletOnly) continue;
      // боксы, на которых стоим (верх на уровне ног), не толкают вбок
      if (axis !== 'y' && c.y1 <= p.pos.y + 0.06) continue;
      if (!overlaps(c, p.pos.x, p.pos.z, p.pos.y, r, h)) continue;
      hits++;
      if (c.shape === 'circle' && axis === 'y') {
        // по вертикали бочка — это пол/потолок, а не стена:
        // иначе при приземлении сверху игрока выталкивало вбок
        if (p.vel.y <= 0) {
          if (c.y1 - p.pos.y <= 0.34 && c.y1 <= p.pos.y + 0.02) {
            p.pos.y = c.y1;
            p.vel.y = 0;
            p.onGround = true;
          }
        } else if (p.pos.y + h > c.y0 && p.pos.y < c.y0) {
          p.pos.y = c.y0 - h - 0.001;
          p.vel.y = 0;
        }
        continue;
      }
      if (c.shape === 'circle') {
        // выталкиваем по радиусу: бочка круглая, углов у неё нет
        let dx = p.pos.x - c.cx, dz = p.pos.z - c.cz;
        const need = c.r + r;
        let d = Math.hypot(dx, dz);
        if (d < need) {
          if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
          const nx = dx / d, nz = dz / d;
          p.pos.x = c.cx + nx * need;
          p.pos.z = c.cz + nz * need;
          const vn = p.vel.x * nx + p.vel.z * nz;
          if (vn < 0) { p.vel.x -= vn * nx; p.vel.z -= vn * nz; }
        }
        continue;
      }
      if (axis === 'x') {
        const dl = (p.pos.x + r) - c.x0;
        const dr = c.x1 - (p.pos.x - r);
        if (dl < dr) p.pos.x = c.x0 - r; else p.pos.x = c.x1 + r;
        p.vel.x = 0;
      } else if (axis === 'z') {
        const dl = (p.pos.z + r) - c.z0;
        const dr = c.z1 - (p.pos.z - r);
        if (dl < dr) p.pos.z = c.z0 - r; else p.pos.z = c.z1 + r;
        p.vel.z = 0;
      } else {
        if (p.vel.y > 0) {
          // потолок только если его низ выше ног; иначе это стена,
          // и прыжок у стены телепортировал игрока вниз
          if (c.y0 <= p.pos.y + 0.2) continue;
          p.pos.y = c.y0 - h - 0.001;
          p.vel.y = 0;
        } else {
          // приземление только если ноги у самой кромки: иначе это стенка,
          // и «затягивать» игрока наверх нельзя
          if (c.y1 - p.pos.y > 0.34) continue;
          p.pos.y = c.y1;
          p.vel.y = 0;
          p.onGround = true;
        }
      }
    }
    return hits;
  }

  // Движение по горизонтали с полноценным «шагом»: если упёрлись —
  // пробуем подняться ровно на высоту ступени и пройти дальше.
  function moveAxis(p, axis, delta, r, h) {
    const sx = p.pos.x, sy = p.pos.y, sz = p.pos.z;
    p.pos[axis] += delta;
    const hits = resolveAxis(p, axis, r, h);
    if (!hits || !p.onGround) return;

    const pushedX = p.pos.x, pushedZ = p.pos.z;
    p.pos.x = sx; p.pos.z = sz; p.pos.y = sy + STEP_HEIGHT;
    p.pos[axis] += delta;
    if (!anyOverlap(p, r, h)) {
      const gy = World.groundHeightAt(p.pos.x, p.pos.z, p.pos.y, STEP_HEIGHT + 0.015, 0.1);
      p.pos.y = (gy > -Infinity && gy <= p.pos.y + 0.001) ? gy : p.pos.y;
      return;
    }
    // ступенька слишком высокая — остаёмся на вытолкнутом месте
    p.pos.x = pushedX;
    p.pos.z = pushedZ;
    p.pos.y = sy;
  }

  // Пол под ногами ищем не только в центре игрока, но и по краю его коллайдера:
  // стоя на маленьком ящике у края, центр уже вне ящика, и раньше onGround
  // пропадал — прыжок не срабатывал, хотя тело ещё стоит на крышке.
  function groundNear(p, fromY, up, pad, down) {
    let best = World.groundHeightAt(p.pos.x, p.pos.z, fromY, up, pad, down);
    const r = PLAYER_R * 0.75;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const g = World.groundHeightAt(
        p.pos.x + Math.cos(a) * r, p.pos.z + Math.sin(a) * r,
        fromY, up, pad, down);
      if (g > best) best = g;
    }
    return best;
  }

  function physics(p, dt) {
    const h = p.crouch ? CROUCH_H : STAND_H;
    const r = PLAYER_R;

    moveAxis(p, 'x', p.vel.x * dt, r, h);
    moveAxis(p, 'z', p.vel.z * dt, r, h);

    // вертикаль: запоминаем, где были ноги до шага, и ищем пол на всю
    // глубину падения — иначе на большой скорости игрок проскакивает сквозь
    const fromY = p.pos.y;
    const dy = p.vel.y * dt;
    p.pos.y += dy;
    resolveAxis(p, 'y', r, h);

    if (p.vel.y <= 0.001) {
      const down = Math.max(0.7, -dy + 0.35);
      const gy = groundNear(p, fromY + 0.02, 0.3, 0.12, down);
      const ground = gy > -Infinity ? gy : 0;
      const landed = ground <= fromY + 0.3 &&
        (p.pos.y <= ground + 0.001 || (p.pos.y - ground) < 0.14);
      if (landed) {
        p.pos.y = ground;
        p.vel.y = 0;
        p.onGround = true;
      } else {
        p.onGround = false;
      }
    } else {
      p.onGround = false;
    }

    // страховка для краёв: стоим на самом краю ящика/бочки — пол всё равно
    // считаем найденным, иначе прыжок уходил в буфер и срабатывал при падении
    if (!p.onGround && p.vel.y <= 0.001) {
      const g2 = groundNear(p, p.pos.y + 0.12, 0.02, 0.07, 0.35);
      if (g2 > -Infinity && p.pos.y - g2 < 0.1 && p.pos.y - g2 > -0.08) {
        p.pos.y = g2;
        p.vel.y = 0;
        p.onGround = true;
      }
    }

    // не выпадаем за карту
    p.pos.x = Math.max(-29.2, Math.min(29.2, p.pos.x));
    p.pos.z = Math.max(-29.2, Math.min(29.2, p.pos.z));
    if (p.pos.y < -5) { p.pos.y = 0; p.vel.y = 0; }
  }

  function updateLocalPlayer(dt) {
    const p = G.me;
    if (!p || p.dead) return;

    // поворот: чувствительность задаётся только ползунком G.sens и одинакова
    // на любом экране (телефон, планшет, ПК)
    if (input.lookX || input.lookY) {
      const s = 0.0022 * G.sens * (G.scoped ? 0.3 : (aiming() ? 0.6 : 1));
      p.yaw -= input.lookX * s;
      p.pitch -= input.lookY * s * (G.invertY ? -1 : 1);
      p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch));
      input.lookX = 0; input.lookY = 0;
    }

    // присед
    p.crouch = input.crouch;
    p.crouchAmt += ((p.crouch ? 1 : 0) - p.crouchAmt) * Math.min(1, 12 * dt);

    // движение
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    let wx = fx * (-input.mz) + rx * input.mx;
    let wz = fz * (-input.mz) + rz * input.mx;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }

    let speed = p.crouch ? 2.35 : 5.35;
    if (modOn('speed')) speed *= modVal('speed');
    const wMove = WEAPONS[p.weapon] ? (WEAPONS[p.weapon].moveMul || 1) : 1;
    speed *= wMove;
    if (p.phaseFreeze) speed = 0;
    if (aiming()) speed *= G.scoped ? 0.42 : 0.62;
    if ((G.stunT || 0) > 0) speed *= 0.55;
    const targetVX = wx * speed, targetVZ = wz * speed;

    const accel = p.onGround ? 15 : 7.6;
    const k = 1 - Math.exp(-accel * dt);
    p.vel.x += (targetVX - p.vel.x) * k;
    p.vel.z += (targetVZ - p.vel.z) * k;

    if (p.onGround) p.vel.y = Math.max(p.vel.y - GRAVITY * dt, -1);
    else p.vel.y -= GRAVITY * dt;

    // прыжок с буфером и «коойот-таймом»: нажатие за пару кадров до/после
    // приземления не теряется
    if (p.onGround) G.coyote = 0.12;
    else G.coyote = Math.max(0, (G.coyote || 0) - dt);
    if (input.jump) {
      G.jumpBuf = 0.16;
      input.jump = false;
    } else {
      G.jumpBuf = Math.max(0, (G.jumpBuf || 0) - dt);
    }
    if (G.jumpBuf > 0 && G.coyote > 0) {
      p.vel.y = JUMP_V * (modOn('jump') ? modVal('jump') : 1);
      p.onGround = false;
      G.coyote = 0;
      G.jumpBuf = 0;
      Snd.footstep(World.surface || 'sand', 0, 0, true);
    }

    p.speed2d = Math.hypot(p.vel.x, p.vel.z);
    const wasGround = p.onGround;
    const fallV = p.vel.y;
    physics(p, dt);

    // приземление после падения: звук покрытия и лёгкий кивок камеры
    if (!wasGround && p.onGround && fallV < -5.5) {
      Snd.footstep(World.surface || 'sand', 0, 0, true);
      G.landKick = Math.min(0.16, Math.abs(fallV) * 0.012);
      G.shake = Math.min(1.2, (G.shake || 0) + Math.min(0.35, Math.abs(fallV) * 0.018));
    }

    // шаги: один звук на длину шага в метрах (примерно 3 шага в секунду бегом)
    const moved = p.speed2d * dt;
    p.walkPhase += moved * (p.crouch ? 2.4 : 2.0);
    if (p.onGround && p.speed2d > 0.55) {
      p.stepDist = (p.stepDist || 0) + moved;
      const stride = p.crouch ? 1.25 : (aiming() ? 1.15 : 1.8);
      if (p.stepDist >= stride) {
        p.stepDist = 0;
        Snd.footstep(World.surface || 'sand', 0, 0, true);
      }
    } else {
      p.stepDist = 0;
    }

    // камера: по высоте сглаживаем, чтобы ступеньки и мелкие неровности
    // не дёргали картинку
    const eye = eyeHeight(p);
    const targetY = p.pos.y + eye;
    if (G.camY === undefined || Math.abs(targetY - G.camY) > 1.8) {
      G.camY = targetY;
    } else {
      G.camY += (targetY - G.camY) * Math.min(1, 20 * dt);
    }
    // походка камеры: мягкий вертикальный и боковой боб + крен при стрейфе
    const camMove = Math.min(1, (p.speed2d || 0) / 5.35);
    G.camMoveK = (G.camMoveK || 0) + (camMove - (G.camMoveK || 0)) * Math.min(1, 9 * dt);
    G.camBobPh = (G.camBobPh || 0) + dt * (5.4 + camMove * 10.2);
    const camGait = (G.camMoveK || 0) * (p.onGround ? 1 : 0.15);
    const camBobY = Math.sin(G.camBobPh * 2) * 0.038 * camGait;
    const camBobX = Math.cos(G.camBobPh) * 0.028 * camGait;
    const camRollBob = Math.sin(G.camBobPh) * 0.013 * camGait;
    const rvx = Math.cos(p.yaw), rvz = -Math.sin(p.yaw);
    const lk = G.landKick || 0;
    G.hurtPitch = (G.hurtPitch || 0) * Math.pow(0.0004, dt);
    G.hurtYaw = (G.hurtYaw || 0) * Math.pow(0.0004, dt);
    G.hurtRoll = (G.hurtRoll || 0) * Math.pow(0.0004, dt);
    if (Math.abs(G.hurtPitch) < 0.0002) G.hurtPitch = 0;
    if (Math.abs(G.hurtYaw) < 0.0002) G.hurtYaw = 0;
    if (Math.abs(G.hurtRoll) < 0.0002) G.hurtRoll = 0;
    G.camera.position.set(p.pos.x + rvx * camBobX, G.camY + camBobY - lk, p.pos.z + rvz * camBobX);
    const strafeTilt = Math.max(-1, Math.min(1, input.mx || 0)) * -0.032;
    G.camRoll = (G.camRoll || 0) + ((strafeTilt + camRollBob) - (G.camRoll || 0)) * Math.min(1, 8 * dt);
    G.camera.rotation.set(
      p.pitch + p.recPitch + (G.hurtPitch || 0) - lk * 0.35,
      p.yaw + p.recYaw + (G.hurtYaw || 0),
      G.camRoll + (G.hurtRoll || 0)
    );

    // мягкая просадка камеры после приземления
    if (G.landKick > 0.0002) {
      G.landKick *= Math.pow(0.0009, dt);
    } else {
      G.landKick = 0;
    }

    // тряска от выстрелов и урона: сильнее и с позиционным подскоком камеры
    if (G.shake > 0.002) {
      const t = G.time * 37;
      const sh = G.shake;
      G.camera.position.x += Math.sin(t * 1.7) * 0.018 * sh;
      G.camera.position.y += Math.cos(t * 2.1) * 0.016 * sh;
      G.camera.rotation.x += Math.sin(t) * 0.018 * sh;
      G.camera.rotation.y += Math.cos(t * 1.31) * 0.017 * sh;
      G.camera.rotation.z += Math.sin(t * 0.7) * 0.013 * sh;
      G.shake *= Math.pow(0.06, dt);
    } else {
      G.shake = 0;
    }

    // затухание отдачи
    const rec = 1 - Math.exp(-6.5 * dt);
    p.recPitch += (0 - p.recPitch) * rec;
    p.recYaw += (0 - p.recYaw) * rec;
  }

  // ============================================================
  //  ОРУЖИЕ
  // ============================================================
  function currentWeapon() { return WEAPONS[G.me.weapon]; }

  // ---- набор оружия: пистолет есть всегда, остальное покупается в магазине ----
  function ownsWeapon(p, id) { return !!(p && p.owned && p.owned.indexOf(id) >= 0); }

  function resetLoadout(p) {
    p.owned = [DEFAULT_PISTOL].concat(KNIFE_SLOT_IDS);
    p.knife = activeKnifeId(p);
    p.secondary = DEFAULT_PISTOL;
    p.primary = DEFAULT_PRIMARY;
    p.weapons = Object.assign({
      pistol: { ammo: magOf(WEAPONS.pistol), reserve: reserveOf(WEAPONS.pistol) }
    }, knifeState());
    p.weapon = DEFAULT_PISTOL;
    p.reloading = 0;
    p.nextShot = 0;
    p.fireLatch = false;
    p.nadeType = null; p.nadeCount = 0; p._prevWeapon = null;
    if (modOn('nades')) { p.nadeType = 'he'; p.nadeCount = nadeModCount(); }
  }

  // пополнить патроны и сохранить купленное между раундами
  function refillLoadout(p) {
    if (!p) return;
    if (!p.owned) p.owned = [DEFAULT_PISTOL].concat(KNIFE_SLOT_IDS);
    if (!p.weapons) p.weapons = knifeState();
    KNIFE_SLOT_IDS.forEach(function (k) {
      if (p.owned.indexOf(k) < 0) p.owned.push(k);
      if (!p.weapons[k]) p.weapons[k] = { ammo: 1, reserve: 0 };
    });
    if (!p.knife || !isKnifeId(p.knife)) p.knife = activeKnifeId(p);
    for (const k in p.weapons) {
      const w = WEAPONS[k];
      if (!w) continue;
      p.weapons[k].ammo = magOf(w);
      p.weapons[k].reserve = reserveOf(w);
    }
    if (p.primary && !ownsWeapon(p, p.primary)) p.primary = null;
    if (!p.secondary || !ownsWeapon(p, p.secondary)) {
      p.secondary = DEFAULT_PISTOL;
      if (p.owned.indexOf(DEFAULT_PISTOL) < 0) p.owned.push(DEFAULT_PISTOL);
      if (!p.weapons[DEFAULT_PISTOL]) p.weapons[DEFAULT_PISTOL] = { ammo: magOf(WEAPONS.pistol), reserve: reserveOf(WEAPONS.pistol) };
    }
    for (const id in p.weapons) {
      if (!WEAPONS[id] || WEAPONS[id].slot === 'knife') continue;
      if (!p.weapons[id]) p.weapons[id] = { ammo: magOf(WEAPONS[id]), reserve: reserveOf(WEAPONS[id]) };
    }
    p.weapon = p.primary || p.secondary || DEFAULT_PISTOL;
    p.reloading = 0;
    p.nextShot = 0;
    p.fireLatch = false;
    if (modOn('nades')) { p.nadeType = p.nadeType || 'he'; p.nadeCount = nadeModCount(); }
    else if (p.nadeType) p.nadeCount = 1;
  }
  // ============================================================
  //  ОРУЖИЕ НА ЗЕМЛЕ: ВЫПАДЕНИЕ И ПОДБОР
  // ============================================================
  const DROP_REST = 0.1;         // центр лежащего ствола над поверхностью
  const DROP_RADIUS = 0.16;      // радиус коллизии ствола с препятствиями
  const DROP_GRAVITY = 20;
  const DROP_START_LIFT = 0.25;  // с какой высоты над ногами ронять ствол

  function dropSurfaceAt(x, z, centerY) {
    const g = World.groundHeightAt(x, z, centerY, 0.08, 0.02, 80);
    return (isFinite(g) && g > -1e8) ? g : 0;
  }

  function dropPointFree(x, y, z) {
    const r = DROP_RADIUS;
    const ys = [y, y - 0.2];
    for (let k = 0; k < ys.length; k++) {
      const yy = ys[k];
      if (World.pointBlocked(x, yy, z)) return false;
      if (World.pointBlocked(x + r, yy, z)) return false;
      if (World.pointBlocked(x - r, yy, z)) return false;
      if (World.pointBlocked(x, yy, z + r)) return false;
      if (World.pointBlocked(x, yy, z - r)) return false;
    }
    return true;
  }

  // Выбирает точку падения рядом с игроком, не в стене/ящике и на той же поверхности,
  // на которой он стоит. Для точной синхронизации сети смещение не добавляется.
  function dropSpawnSpot(x, z, startY, exact) {
    const hasY = typeof startY === 'number' && isFinite(startY);
    const y0 = hasY ? startY : (dropSurfaceAt(x, z, 0.5) + DROP_START_LIFT);
    if (exact) return { x: x, z: z, y: y0 };
    const baseSupport = dropSurfaceAt(x, z, y0);
    const grounded = Math.abs((baseSupport + DROP_REST) - y0) <= 0.38;
    const a0 = Math.random() * Math.PI * 2;
    const candidates = [{ x: x + Math.cos(a0) * (0.1 + Math.random() * 0.22), z: z + Math.sin(a0) * (0.1 + Math.random() * 0.22) }];
    for (let i = 0; i < 8; i++) {
      const a = a0 + (i + 1) * Math.PI / 4;
      const r = 0.12 + (i % 2) * 0.12;
      candidates.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r });
    }
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!dropPointFree(c.x, y0, c.z)) continue;
      if (grounded && Math.abs(dropSurfaceAt(c.x, c.z, y0) - baseSupport) > 0.16) continue;
      return { x: c.x, z: c.z, y: y0 };
    }
    return { x: x, z: z, y: y0 };
  }

  function updateDropPhysics(dt) {
    if (!G.drops || !G.drops.length) return;
    const step = Math.max(0, Math.min(dt || 0, 0.05));
    for (let i = 0; i < G.drops.length; i++) {
      const d = G.drops[i];
      if (d.resting || !d.mesh) continue;
      const support = dropSurfaceAt(d.x, d.z, d.y);
      const restY = support + DROP_REST;
      if (!d.vy) d.vy = 0;
      d.vy -= DROP_GRAVITY * step;
      const ny = d.y + d.vy * step;
      if (ny <= restY) {
        if (d.vy < -2.8 && !d.bounced) {
          d.bounced = true;
          d.y = restY + Math.min(0.06, -d.vy * 0.012);
          d.vy = -d.vy * 0.22;
        } else {
          d.y = restY;
          d.vy = 0;
          d.resting = true;
        }
      } else {
        d.y = ny;
      }
      d.mesh.position.y = d.y;
    }
  }

  function clearDrops() {
    if (!G.drops) { G.drops = []; return; }
    G.drops.forEach(function (d) {
      if (d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
      disposeObj(d.mesh);
    });
    G.drops = [];
    G.dropSeq = G.dropSeq || 0;
    G.nearDrop = null;
    updatePickupHud();
  }

  function spawnDrop(kind, ammo, reserve, x, z, slot, startY, exact) {
    const w = WEAPONS[kind];
    if (!w || w.slot === 'knife' || !G.scene) return null;
    if (!G.drops) G.drops = [];
    const g = Models.buildWeaponProp(kind);
    const spot = dropSpawnSpot(x, z, startY, !!exact);
    const support = dropSurfaceAt(spot.x, spot.z, spot.y);
    const restY = support + DROP_REST;
    const y0 = Math.max(spot.y, restY);
    g.position.set(spot.x, y0, spot.z);
    g.rotation.y = Math.random() * Math.PI * 2;
    g.rotation.z = Math.PI / 2;
    G.scene.add(g);
    const d = {
      id: ++G.dropSeq, kind: kind, slot: slot || w.slot,
      ammo: ammo | 0, reserve: reserve | 0,
      x: spot.x, y: y0, z: spot.z, vy: 0,
      resting: Math.abs(y0 - restY) < 1e-4,
      mesh: g
    };
    G.drops.push(d);
    if (G.drops.length > 14) {
      const old = G.drops.shift();
      if (old.mesh && old.mesh.parent) old.mesh.parent.remove(old.mesh);
      disposeObj(old.mesh);
    }
    return d;
  }

  function removeDrop(d) {
    if (!d) return;
    if (d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
    disposeObj(d.mesh);
    const i = G.drops ? G.drops.indexOf(d) : -1;
    if (i >= 0) G.drops.splice(i, 1);
  }

  // убрать оружие из набора без выпадения на землю (замена в слоте в «Бойне»)
  function removeWeaponFromPlayer(p, id) {
    if (!p || !id || isKnifeId(id)) return;
    const w = WEAPONS[id];
    if (p.owned) p.owned = p.owned.filter(function (x) { return x !== id; });
    if (p.weapons) delete p.weapons[id];
    if (w && w.slot === 'primary' && p.primary === id) p.primary = null;
    if (w && w.slot === 'secondary' && p.secondary === id) p.secondary = null;
  }

  // лежит ли оружие у игрока в своём слоте (основное, пистолет, нож)
  function weaponInSlot(p, id) {
    const w = WEAPONS[id];
    if (!p || !w) return false;
    if (w.slot === 'primary') return p.primary === id;
    if (w.slot === 'secondary') return p.secondary === id;
    return w.slot === 'knife' && ownsWeapon(p, id);
  }

  // при смерти оружие падает на землю (нож остаётся при игроке);
  // в «Бойне» купленное игроком и ботом оружие остаётся при владельце
  function dropWeapons(p) {
    if (!p || !p.owned) return [];
    if (!isBombMode()) return [];
    const list = [];
    const ids = [p.primary, p.secondary];
    ids.forEach(function (id) {
      if (!id || isKnifeId(id)) return;
      if (p.owned.indexOf(id) < 0) return;
      const w = WEAPONS[id];
      const st = p.weapons[id] || { ammo: 0, reserve: 0 };
      const d = spawnDrop(id, st.ammo, st.reserve, p.pos.x, p.pos.z, w.slot, p.pos.y + DROP_START_LIFT);
      if (d) list.push({ w: d.kind, a: d.ammo, r: d.reserve, x: +d.x.toFixed(2), z: +d.z.toFixed(2), y: +d.y.toFixed(2), s: d.slot });
      p.owned = p.owned.filter(function (x) { return x !== id; });
      delete p.weapons[id];
      if (w.slot === 'primary') p.primary = null;
      else if (w.slot === 'secondary') p.secondary = null;
    });
    if (p.primary && p.owned.indexOf(p.primary) < 0) p.primary = null;
    if (p.secondary && p.owned.indexOf(p.secondary) < 0) p.secondary = null;
    if (!p.secondary) p.secondary = DEFAULT_PISTOL;
    if (p.owned.indexOf(DEFAULT_PISTOL) < 0) {
      p.owned.push(DEFAULT_PISTOL);
      p.weapons[DEFAULT_PISTOL] = { ammo: magOf(WEAPONS.pistol), reserve: reserveOf(WEAPONS.pistol) };
    }
    p.weapon = p.primary || p.secondary || p.knife || 'knife';
    if (p.isMe) {
      buildViewmodel();
      updateAmmoHud();
    }
    return list;
  }

  function bombBusy() {
    if (!isBombMode() || !G.bomb || !G.me) return false;
    const B = G.bomb;
    if (B.planted) return Math.hypot(G.me.pos.x - B.x, G.me.pos.z - B.z) <= BOMB_USE_RANGE;
    if (B.carrier === G.me.id) return !!siteAt(G.me.pos.x, G.me.pos.z);
    return false;
  }

  function nearestDrop() {
    if (!G.me || G.me.dead || !G.drops) return null;
    let best = null, bd = 1.8;
    for (let i = 0; i < G.drops.length; i++) {
      const d = G.drops[i];
      const dist = Math.hypot(d.x - G.me.pos.x, d.z - G.me.pos.z);
      const dy = Math.abs((d.y - DROP_REST) - G.me.pos.y);
      if (dist < bd && dy <= 1.4) { bd = dist; best = d; }
    }
    return best;
  }

  // выбросить текущее оружие: освобождает слот, ствол падает под ноги
  function dropCurrentWeapon() {
    const p = G.me;
    if (!p || p.dead || G.state !== 'play') return false;
    const id = p.weapon;
    const w = WEAPONS[id];
    if (!w || w.slot === 'knife' || w.throwable || !p.owned || p.owned.indexOf(id) < 0) return false;
    const st = p.weapons[id] || { ammo: 0, reserve: 0 };
    // в онлайне дроп создаёт хост, иначе у клиентов разъедутся позиции
    if (G.mode === 'online' && !isHost()) {
      Net.send({
        t: 'dropReq',
        list: [{ w: id, a: st.ammo | 0, r: st.reserve | 0, x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), y: +(p.pos.y + DROP_START_LIFT).toFixed(2), s: w.slot }]
      });
    } else {
      spawnDrop(id, st.ammo, st.reserve, p.pos.x, p.pos.z, w.slot, p.pos.y + DROP_START_LIFT);
    }
    p.owned = p.owned.filter(function (x) { return x !== id; });
    delete p.weapons[id];
    if (w.slot === 'primary' && p.primary === id) p.primary = null;
    if (w.slot === 'secondary' && p.secondary === id) p.secondary = null;
    p.weapon = p.primary || p.secondary || p.knife || 'knife';
    p.reloading = 0;
    p.nextShot = 0;
    // не подбираем брошенное тем же удержанием клавиши
    p._noPickT = G.time + 0.7;
    buildViewmodel();
    updateAmmoHud();
    updatePickupHud();
    Snd.switchWeapon(p.weapon);
    netWeaponChanged(p.weapon);
    return true;
  }

  function pickupDrop(d) {
    const p = G.me;
    if (!p || p.dead || !d) return false;
    const w = WEAPONS[d.kind];
    if (!w || w.slot === 'knife') return false;
    const slot = w.slot;
    // выбросить текущее из этого слота, кроме ножа
    const old = slot === 'primary' ? p.primary : p.secondary;
    if (old && !isKnifeId(old) && p.owned.indexOf(old) >= 0) {
      const st = p.weapons[old] || { ammo: 0, reserve: 0 };
      spawnDrop(old, st.ammo, st.reserve, p.pos.x, p.pos.z, slot, p.pos.y + DROP_START_LIFT);
      p.owned = p.owned.filter(function (x) { return x !== old; });
      delete p.weapons[old];
    }
    if (p.owned.indexOf(d.kind) < 0) p.owned.push(d.kind);
    p.weapons[d.kind] = { ammo: d.ammo, reserve: d.reserve };
    if (slot === 'primary') p.primary = d.kind;
    else p.secondary = d.kind;
    removeDrop(d);
    if (G.mode === 'online') {
      G._recentPick = G._recentPick || [];
      G._recentPick.push({ k: d.kind, x: d.x, z: d.z, t: G.time });
      if (G._recentPick.length > 8) G._recentPick.shift();
    }
    equipWeapon(d.kind);
    Snd.buy();
    if (G.mode === 'online') Net.send({ t: 'pick', k: d.kind, s: slot, x: +d.x.toFixed(1), z: +d.z.toFixed(1) });
    return true;
  }

  function updatePickupHud() {
    const btn = document.getElementById('pickupBtn');
    if (!btn) return;
    const d = G.nearDrop && G.drops ? G.drops.filter(function (x) { return x.id === G.nearDrop; })[0] : null;
    const show = !!(d && G.me && !G.me.dead && G.state === 'play' && (!G.matchActive || G.phase === 'live'));
    btn.classList.toggle('hidden', !show);
    if (!show) return;
    const w = WEAPONS[d.kind];
    const name = document.getElementById('pickupName');
    if (name) name.textContent = (w ? w.name : d.kind) + ' · ' + d.ammo + '/' + d.reserve;
  }

  function updateDrops(dt) {
    updateDropPhysics(dt);
    if (!G.me) return;
    if (G.me.dead) { G.nearDrop = null; updatePickupHud(); return; }
    const near = nearestDrop();
    G.nearDrop = (near && !bombBusy()) ? near.id : null;
    updatePickupHud();
    if (G.nearDrop && input.use && !G.pickLatch && !(G.me._noPickT > G.time)) {
      G.pickLatch = true;
      pickupDrop(near);
    }
    if (!input.use) G.pickLatch = false;
  }
  function giveWeapon(p, id) {
    const w = WEAPONS[id];
    if (!w) return false;
    if (ownsWeapon(p, id)) return false;
    p.owned.push(id);
    p.weapons[id] = { ammo: magOf(w), reserve: reserveOf(w) };
    if (w.slot === 'primary') p.primary = id;
    if (w.slot === 'secondary') p.secondary = id;
    if (w.slot === 'knife' && p.isMe) p.knife = activeKnifeId(p);
    return true;
  }

  function netWeaponChanged(id) {
    if (G.mode === 'online') Net.send({ t: 'act', a: 'switch', w: id || G.me.weapon });
  }

  function equipWeapon(id) {
    const p = G.me;
    const w = WEAPONS[id];
    if (!p || !w) return;
    if (id === 'grenade') { if (!p.nadeCount) return; }
    else if (!ownsWeapon(p, id)) return;
    const changed = p.weapon !== id;
    if (changed && p.weapon && p.weapon !== 'grenade' && WEAPONS[p.weapon] && !WEAPONS[p.weapon].throwable) {
      p._prevWeapon = p.weapon;
    }
    p.weapon = id;
    p.nextShot = 0;
    p.reloading = 0;
    p.fireLatch = false;
    G.nadeCharge = -1;
    buildViewmodel();
    updateAmmoHud();
    if (changed) netWeaponChanged(id);
  }

  function startReload() {
    const p = G.me;
    const w = currentWeapon();
    if (!w || w.throwable || w.melee) return;
    const st = p.weapons[p.weapon];
    if (p.reloading > 0) return;
    if (st.ammo >= magOf(w)) return;
    // запас патронов (серые цифры) бесконечный — перезарядка доступна всегда
    G.vmInspectT = 0;
    p.reloading = w.reload;
    Snd.reload(p.weapon, w.reload);
    if (G.mode === 'online') Net.send({ t: 'act', a: 'reload', d: +w.reload.toFixed(2) });
  }

  function switchWeapon() {
    const p = G.me;
    if (p.reloading > 0) return;
    // слоты: основное (если куплено) → пистолет → нож → основное
    const order = [];
    if (p.primary && ownsWeapon(p, p.primary)) order.push(p.primary);
    if (p.secondary && ownsWeapon(p, p.secondary)) order.push(p.secondary);
    order.push(p.knife || 'knife');
    const i = order.indexOf(p.weapon);
    p.weapon = order[(i + 1) % order.length] || DEFAULT_PISTOL;
    p.nextShot = 0;
    p.reloading = 0;
    p.fireLatch = false;
    buildViewmodel();
    if (isKnifeId(p.weapon)) Snd.knifeOut(); else Snd.switchWeapon(p.weapon);
    updateAmmoHud();
    $('weaponName').textContent = WEAPONS[p.weapon].name;
    netWeaponChanged(p.weapon);
  }

  // прямой выбор слота: 1 — основное, 2 — пистолет, 3 — нож
  function equipSlot(slot) {
    const p = G.me;
    if (!p || p.dead) return;
    if (slot === 1) {
      if (p.primary && ownsWeapon(p, p.primary)) equipWeapon(p.primary);
    } else if (slot === 2) {
      equipWeapon(p.secondary || DEFAULT_PISTOL);
    } else if (slot === 3) {
      const kid = p.knife || 'knife';
      if (p.weapon !== kid) equipWeapon(kid);
      else return;
      Snd.knifeOut();
    }
  }
  function updateWeapon(dt) {
    const p = G.me;
    if (!p || p.dead) { G.nadeCharge = -1; return; }
    // активный тип ножа мог смениться после экипировки скина клинков/керамбита
    const kk = activeKnifeId(p);
    if (p.knife !== kk) {
      const hadKnifeOut = p.weapon === p.knife || isKnifeId(p.weapon);
      p.knife = kk;
      if (hadKnifeOut) {
        p.weapon = kk;
        p.nextShot = 0; p.reloading = 0; p.fireLatch = false;
        buildViewmodel();
        updateAmmoHud();
        netWeaponChanged(kk);
      }
    }

    // смена оружия и перезарядка работают и в закупке
    if (input.switchW) { input.switchW = false; switchWeapon(); }
    if (input.slot1) { input.slot1 = false; equipSlot(1); }
    if (input.slot2) { input.slot2 = false; equipSlot(2); }
    if (input.slot3) { input.slot3 = false; equipSlot(3); }

    // в закупке и на итогах раунда стрелять нельзя
    if (G.matchActive && G.phase !== 'live') {
      input.fire = false;
      G.nadeCharge = -1;
      p.fireLatch = false;
      if (p.reloading > 0) p.reloading = Math.max(0, p.reloading - dt);
      updateScope(dt);
      updateViewmodel(dt);
      return;
    }

    if (p.reloading > 0) {
      p.reloading -= dt;
      if (p.reloading <= 0) {
        p.reloading = 0;
        const w = currentWeapon();
        const st = p.weapons[p.weapon];
        st.ammo = magOf(w);
        updateAmmoHud();
      }
    }

    if (input.reload) { input.reload = false; startReload(); }

    const wNow = currentWeapon();
    if (wNow.throwable) {
      // заряд броска: пока держим кнопку — сила растёт до максимума за NADE_CHARGE_MAX сек;
      // отпустили (или тап) — бросок, короткое нажатие летит почти под ноги
      if (input.fire) {
        if (G.nadeCharge < 0) G.nadeCharge = 0;
        G.nadeCharge = Math.min(NADE_CHARGE_MAX, G.nadeCharge + dt);
      } else if (G.nadeCharge >= 0) {
        const ch = G.nadeCharge;
        G.nadeCharge = -1;
        if (G.time >= p.nextShot) throwGrenade(p, ch);
      }
      updateViewmodel(dt);
      updateScope(dt);
      return;
    } else {
      G.nadeCharge = -1;
    }
    if (wNow.melee) {
      if (input.fire && G.time >= p.nextShot) {
        meleeAttack(p, wNow);
        input.fire = false;
      }
    } else if (input.fire && p.reloading <= 0) {
      const w = wNow;
      const st = p.weapons[p.weapon];
      const now = G.time;
      // одиночные (пистолет, дробовик): строго один выстрел на нажатие
      const canFire = w.auto || !p.fireLatch;
      if (canFire && now >= p.nextShot) {
        if (st.ammo > 0) {
          fireShot(p, w, st);
          p.nextShot = now + 60 / w.rpm;
          if (!w.auto) p.fireLatch = true;
        } else {
          p.nextShot = now + 0.25;
          Snd.empty();
          startReload();
        }
      }
    }
    if (!input.fire) p.fireLatch = false;

    // анимация рук и снайперская оптика
    updateViewmodel(dt);
    updateScope(dt);
  }

  function tapFire() {
    const p = G.me;
    if (!p || p.dead || p.reloading > 0) return;
    const w = currentWeapon();
    const st = p.weapons[p.weapon];
    if (G.time < p.nextShot) return;
    if (w.throwable) { throwGrenade(p, 0); return; }
    if (st.ammo <= 0) {
      p.nextShot = G.time + 0.25;
      Snd.empty();
      startReload();
      return;
    }
    fireShot(p, w, st);
    p.nextShot = G.time + 60 / w.rpm;
  }

  // удар ножом: короткая дистанция, попадание в секторе перед собой
  function meleeAttack(p, w) {
    p.nextShot = G.time + 60 / w.rpm;
    const kind = p.weapon || (w && w.id) || 'knife';
    const prof = vmProfile(kind);
    G.vmSwingDur = prof.swing;
    G.vmSwingT = prof.swing;
    G.vmSwingKind = kind;
    G.vmDrawT = 0;
    G.vmInspectT = 0;
    G.vmSwingCount = (G.vmSwingCount || 0) + 1;
    G.vmSwingSide = (G.vmSwingCount % 2 === 1) ? 1 : -1;
    G.fovKick = Math.min(3.6, (G.fovKick || 0) + 0.95);
    Snd.melee();
    if (G.mode === 'online') Net.send({ t: 'act', a: 'swing' });
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best = null, bestD = 1e9;
    G.players.forEach(function (o) {
      if (o === p || o.dead) return;
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > w.range || Math.abs(o.pos.y - p.pos.y) > 1.3) return;
      const dot = d < 0.001 ? 1 : (dx * fx + dz * fz) / d;
      if (dot < 0.4) return;
      if (d < bestD) { bestD = d; best = o; }
    });
    if (best) {
      applyDamage(best, { dmg: w.dmg, headMul: 1 }, bestD, false, p.id, p.name, w.id || 'knife');
      Snd.meleeHit();
      hitFeedback(false);
      G.shake = Math.min(1.1, (G.shake || 0) + 0.26);
    }
  }

  function fireShot(p, w, st) {
    st.ammo--;
    updateAmmoHud();
    if (w.rocket) { fireRocket(p, w); return; }

    const origin = G.camera.position.clone();
    const baseDir = new THREE.Vector3(0, 0, -1).applyQuaternion(G.camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(G.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(G.camera.quaternion);

    // разброс
    let spreadDeg = (aiming() ? w.spreadAim : w.spreadHip);
    spreadDeg += (p.speed2d / 5.35) * w.moveSpread * (p.onGround ? 1 : 2.2);
    if (!p.onGround) spreadDeg += 2.5;
    if (p.crouch) spreadDeg *= 0.72;
    const s = spreadDeg * Math.PI / 180;

    const pellets = w.pellets || 1;
    let bestEnd = null, bestT = 0, anyHit = false, anyHead = false, hitPlayer = null;

    for (let i = 0; i < pellets; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * s;
      const dir = baseDir.clone()
        .addScaledVector(right, Math.cos(a) * Math.tan(r))
        .addScaledVector(up, Math.sin(a) * Math.tan(r))
        .normalize();

      const worldHit = World.raycast(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, w.range);
      const playerHit = raycastPlayers(origin, dir, worldHit ? worldHit.t : w.range, p.id);

      let endT = w.range, impact = null;
      if (worldHit) { endT = worldHit.t; impact = worldHit; }
      if (playerHit && (!worldHit || playerHit.t < worldHit.t)) {
        endT = playerHit.t;
        impact = null;
        hitPlayer = playerHit.p;
        const dealt = applyDamage(playerHit.p, w, playerHit.t, playerHit.head, p.id, p.name, p.weapon);
        const hitPos = origin.clone().addScaledVector(dir, endT);
        if (dealt > 0) {
          anyHit = true;
          if (playerHit.head) anyHead = true;
          if (i < 4) showDamageNumber(hitPos, dealt, playerHit.head, !!playerHit.p.dead);
        }
        if (i < 2) spawnBlood(hitPos, dir);
      }
      if (i === 0 || (endT > bestT && Math.random() < 0.5)) {
        bestT = endT;
        bestEnd = origin.clone().addScaledVector(dir, endT);
        if (impact) {
          spawnImpact(impact, dir);
          if (i === 0) Snd.impact(0, 0, impact.col.metal, impact.col.mat);
        }
      }
      // трассеров много не надо: один на выстрел, для дроби — три
      if (i < (pellets > 1 ? 3 : 1) && bestEnd) spawnTracer(origin, origin.clone().addScaledVector(dir, endT));
    }

    if (anyHit) hitFeedback(anyHead);

    Snd.shot(w.sound, 0, 0, true, w.id || p.weapon);
    spawnShell();
    G.shake = Math.min(1.25, (G.shake || 0) + 0.05 + w.kick * 0.34);

    // отдача
    p.recPitch += 0.017 * w.recoil * (0.85 + Math.random() * 0.3);
    p.recYaw += (Math.random() - 0.5) * 0.012 * w.recoil;
    p.recoilIdx++;

    // сеть: сообщаем выстрел (для трейсеров и звука у других)
    if (G.mode === 'online' && bestEnd) {
      Net.send({
        t: 'shot', w: p.weapon,
        o: [+origin.x.toFixed(2), +origin.y.toFixed(2), +origin.z.toFixed(2)],
        e: [+bestEnd.x.toFixed(2), +bestEnd.y.toFixed(2), +bestEnd.z.toFixed(2)],
        hit: hitPlayer ? hitPlayer.id : 0
      });
    }
    kickViewmodel(w.kick);
  }

  // ============================================================
  //  РАКЕТЫ И ГРАНАТЫ: физика, взрывы, зоны дыма/огня, слепота
  // ============================================================
  function ensureProjState() {
    if (!G.projectiles) G.projectiles = [];
    if (!G.zones) G.zones = [];
    if (!G.blasts) G.blasts = [];
    if (G.blindT === undefined) G.blindT = 0;
    if (G.stunT === undefined) G.stunT = 0;
  }

  function makeFxSprite(tex, color, additive) {
    return new THREE.Sprite(new THREE.SpriteMaterial({
      map: Tex.sprite(tex), color: color || 0xffffff, transparent: true, opacity: 0, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    }));
  }

  function spawnBlast(x, y, z, size, color, add) {
    ensureProjState();
    const s = makeFxSprite('flash', color, add !== false);
    s.position.set(x, y, z);
    s.scale.setScalar(size * 0.4);
    s.material.opacity = 0.95;
    G.scene.add(s);
    G.blasts.push({ sprite: s, t: 0, max: 0.32, size: size });
  }

  function spawnPuffFx(x, y, z, color, size) {
    ensureProjState();
    const s = makeFxSprite('smoke', color || 0x777777, false);
    s.position.set(x, y, z);
    s.scale.setScalar(size || 1.4);
    s.material.opacity = 0.6;
    G.scene.add(s);
    G.blasts.push({ sprite: s, t: 0, max: 0.9, size: size || 1.4, smoke: true });
  }

  function fireRocket(p, w) {
    const origin = G.camera.position.clone();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(G.camera.quaternion);
    const s = (aiming() ? w.spreadAim : w.spreadHip) * Math.PI / 180 * 0.35;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(G.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(G.camera.quaternion);
    dir.addScaledVector(right, (Math.random() - 0.5) * s).addScaledVector(up, (Math.random() - 0.5) * s).normalize();
    const group = makeRocketMesh();
    const start = origin.clone().addScaledVector(dir, 0.8);
    const endPt = origin.clone().addScaledVector(dir, 60);
    const vel = dir.clone().multiplyScalar(w.rocketSpeed || 22);
    group.position.copy(start);
    G.scene.add(group);
    ensureProjState();
    G.projectiles.push({
      kind: 'rocket', type: 'rocket', pos: start, vel: vel, mesh: group,
      fuse: 5.0, blast: w.blast || 6.5, dmg: w.dmg || 260,
      ownerId: p.id, ownerName: p.name, weaponId: (w && w.id) || p.weapon || 'bazooka'
    });
    Snd.shot('rocket', 0, 0, true, w.id || p.weapon);
    spawnFlash(origin, origin.clone().addScaledVector(dir, 4));
    kickViewmodel(w.kick);
    G.shake = Math.min(1.3, (G.shake || 0) + 0.7);
    p.recPitch += 0.018 * w.recoil * (0.85 + Math.random() * 0.3);
    if (G.mode === 'online') {
      Net.send({ t: 'shot', w: p.weapon, o: [+start.x.toFixed(2), +start.y.toFixed(2), +start.z.toFixed(2)], e: [+endPt.x.toFixed(2), +endPt.y.toFixed(2), +endPt.z.toFixed(2)], hit: 0 });
    }
  }

  const NADE_COLORS = { flash: 0xd7dde2, he: 0x5a634d, smoke: 0x9aa4aa, molotov: 0x7a4626 };
  function makeNadeMesh(type) {
    return new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8),
      new THREE.MeshStandardMaterial({ color: NADE_COLORS[type] || 0x666666, roughness: 0.6, metalness: 0.3 }));
  }

  function makeRocketMesh() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0x4d5a48, roughness: 0.6, metalness: 0.4 }));
    body.rotation.x = Math.PI / 2; group.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0xa33322, roughness: 0.5 }));
    tip.rotation.x = -Math.PI / 2; tip.position.z = -0.28; group.add(tip);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: Tex.sprite('flash'), color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9
    }));
    glow.scale.setScalar(0.5); glow.position.z = 0.28; group.add(glow);
    return group;
  }

  function throwGrenade(p, charge) {
    const type = p.nadeType || 'he';
    const g = GRENADES[type];
    if (!g) return;
    if (nadeInf()) {
      p.nadeType = p.nadeType || 'he';
      p.nadeCount = NADE_INF;
    } else {
      if (!p.nadeCount) return;
      p.nadeCount--;
    }
    p.nextShot = G.time + 0.6;
    // сила броска растёт от времени удержания: тап — почти перед собой, 3 сек — далеко
    const ch = Math.max(0, Math.min(NADE_CHARGE_MAX, charge || 0));
    const pw = ch / NADE_CHARGE_MAX;
    const speed = 4.3 + (20.5 - 4.3) * pw;
    const lift = 1.1 + (4.6 - 1.1) * pw;
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(G.camera.quaternion);
    const pos = G.camera.position.clone().addScaledVector(dir, 0.45);
    pos.y -= 0.1;
    const vel = dir.clone().multiplyScalar(speed);
    vel.y += lift;
    vel.x += p.vel.x * 0.5; vel.z += p.vel.z * 0.5;
    G.nadeCharge = -1;
    const mesh = makeNadeMesh(type);
    mesh.position.copy(pos);
    G.scene.add(mesh);
    ensureProjState();
    G._projSeq = (G._projSeq || 0) + 1;
    const pid = ((typeof Net !== 'undefined' && Net.id) ? Net.id : 'p') + '-' + G._projSeq;
    G.projectiles.push({
      kind: 'nade', type: type, pos: pos, vel: vel, mesh: mesh,
      fuse: g.fuse || 99, radius: g.radius, ownerId: p.id, ownerName: p.name,
      spin: 6 + Math.random() * 6, pid: pid
    });
    if (G.mode === 'online') {
      Net.send({
        t: 'nade', id: pid, g: type,
        p: [+pos.x.toFixed(2), +pos.y.toFixed(2), +pos.z.toFixed(2)],
        v: [+vel.x.toFixed(2), +vel.y.toFixed(2), +vel.z.toFixed(2)],
        fu: +(g.fuse || 99).toFixed(2)
      });
    }
    Snd.switchWeapon();
    const prev = (p._prevWeapon && WEAPONS[p._prevWeapon] && !WEAPONS[p._prevWeapon].throwable) ? p._prevWeapon : null;
    const back = prev || (p.secondary && ownsWeapon(p, p.secondary) ? p.secondary : DEFAULT_PISTOL);
    p.weapon = back;
    p.reloading = 0; p.fireLatch = false;
    p.nextShot = Math.max(p.nextShot, G.time + 0.35);
    buildViewmodel();
    updateAmmoHud();
    netWeaponChanged(back);
  }

  function explode(pos, radius, dmg, ownerId, ownerName, weaponId, visualOnly) {
    spawnBlast(pos.x, pos.y, pos.z, radius * 2.4, 0xffb060, true);
    spawnPuffFx(pos.x, pos.y + 0.4, pos.z, 0x6a6660, radius * 0.7);
    spawnPuffFx(pos.x + 0.4, pos.y + 0.8, pos.z - 0.3, 0x77726a, radius * 0.6);
    try { Snd.bombExplode(); } catch (e) { }
    if (G.me && !G.me.dead) {
      const dm = Math.hypot(G.me.pos.x - pos.x, G.me.pos.z - pos.z);
      if (dm < radius * 2.5) G.shake = Math.min(1.2, (G.shake || 0) + 0.6 * (1 - dm / (radius * 2.5)));
    }
    if (visualOnly) return;
    const victims = [];
    G.players.forEach(function (o) {
      if (o.dead) return;
      const dx = o.pos.x - pos.x, dy = (o.pos.y + 0.9) - pos.y, dz = o.pos.z - pos.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > radius) return;
      if (d > 1.2) {
        const hit = World.raycast(pos.x, pos.y, pos.z, dx / d, dy / d, dz / d, d - 0.4);
        if (hit) return;
      }
      victims.push({ p: o, d: d });
    });
    victims.forEach(function (v) {
      const k = Math.max(0.35, 1 - v.d / radius);
      const amount = Math.max(1, Math.round(dmg * k));
      applyDamage(v.p, { dmg: amount, falloff: 1, headMul: 1 }, 0, false, ownerId, ownerName, weaponId);
    });
  }

  // Взгляд на вспышку: она впереди в поле зрения и не закрыта стеной.
  function flashSees(o, pos) {
    const eyeY = o.pos.y + (o.crouch ? 0.96 : 1.5);
    const ex = pos.x - o.pos.x, ey = pos.y - eyeY, ez = pos.z - o.pos.z;
    const el = Math.hypot(ex, ey, ez);
    if (el < 0.05) return true;
    const cp = Math.cos(o.pitch || 0);
    const fx = -Math.sin(o.yaw || 0) * cp;
    const fy = Math.sin(o.pitch || 0);
    const fz = -Math.cos(o.yaw || 0) * cp;
    const dot = (ex * fx + ey * fy + ez * fz) / el;
    if (dot < 0.35) return false;
    if (el > 0.55) {
      const hit = World.raycast(o.pos.x, eyeY, o.pos.z, ex / el, ey / el, ez / el, el - 0.35);
      if (hit) return false;
    }
    return true;
  }

  function flashBlast(pos, g) {
    spawnBlast(pos.x, pos.y + 0.3, pos.z, g.radius * 1.5, 0xffffff, true);
    const stunDur = g.stun || g.blind || 3;
    G.players.forEach(function (o) {
      if (o.dead) return;
      const dx = o.pos.x - pos.x, dy = (o.pos.y + 1.2) - pos.y, dz = o.pos.z - pos.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > g.radius) return;
      // оглушение (звон и дезориентация) получают все, кто рядом, даже за укрытием
      if (o.isMe) {
        G.stunT = Math.max(G.stunT || 0, stunDur);
        try { Snd.ring(Math.max(stunDur, 0.5)); } catch (e) { }
      } else if (o.isBot) {
        o.stunT = Math.max(o.stunT || 0, stunDur);
      }
      // слепит только тот, кто в этот момент смотрит на вспышку и видит её
      if (!flashSees(o, pos)) return;
      if (o.isMe) {
        G.blindT = Math.max(G.blindT || 0, g.blind || 3);
      } else if (o.isBot) {
        o.blindT = Math.max(o.blindT || 0, g.blind || 3);
        o.aimAt = null;
      }
    });
  }

  function spawnSmoke(pos, g) {
    ensureProjState();
    const group = new THREE.Group();
    const k = Math.max(1, g.radius / 3.4);
    const vy = Math.min(k, 1.45);
    const grays = [0x7b7e81, 0x8a8d90, 0x989b9e];
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * g.radius * 0.8;
      const s = makeFxSprite('smoke', grays[i % grays.length], false);
      s.position.set(Math.cos(a) * r, (0.6 + Math.random() * 2.4) * vy, Math.sin(a) * r);
      s.scale.setScalar(g.radius * (0.8 + Math.random() * 0.7));
      s.material.opacity = 0.74 + Math.random() * 0.24;
      s.material.rotation = Math.random() * 6.28;
      group.add(s);
    }
    group.position.copy(pos);
    G.scene.add(group);
    G.zones.push({ kind: 'smoke', x: pos.x, y: pos.y + 1.4, z: pos.z, r: g.radius + 0.4, life: g.life, max: g.life, group: group });
  }

  function spawnRemoteNade(msg) {
    if (!msg || !msg.p || !msg.v) return;
    const type = (!msg.g || !GRENADES[msg.g]) ? 'he' : msg.g;
    const g = GRENADES[type];
    const pos = new THREE.Vector3(msg.p[0], msg.p[1], msg.p[2]);
    const vel = new THREE.Vector3(msg.v[0], msg.v[1], msg.v[2]);
    const mesh = makeNadeMesh(type);
    mesh.position.copy(pos);
    G.scene.add(mesh);
    ensureProjState();
    G.projectiles.push({
      kind: 'nade', type: type, pos: pos, vel: vel, mesh: mesh,
      fuse: Number(msg.fu) > 0 ? Number(msg.fu) : (g.fuse || 99), radius: g.radius,
      ownerId: msg.f, ownerName: msg.n, spin: 6 + Math.random() * 6,
      remote: true, pid: msg.id || ''
    });
    Snd.switchWeapon();
  }

  function spawnRemoteRocket(msg) {
    if (!msg || !msg.o || !msg.e) return;
    const o = new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2]);
    const e = new THREE.Vector3(msg.e[0], msg.e[1], msg.e[2]);
    const dir = e.sub(o);
    if (dir.lengthSq() < 0.01) return;
    dir.normalize();
    const w = WEAPONS[msg.w] || WEAPONS.bazooka || { rocketSpeed: 22, blast: 6.5, dmg: 260 };
    const group = makeRocketMesh();
    group.position.copy(o);
    G.scene.add(group);
    ensureProjState();
    G.projectiles.push({
      kind: 'rocket', type: 'rocket', pos: o, vel: dir.multiplyScalar(w.rocketSpeed || 22), mesh: group,
      fuse: 5.0, blast: w.blast || 6.5, dmg: w.dmg || 260,
      ownerId: msg.f, ownerName: msg.n || '?', weaponId: (WEAPONS[msg.w] ? msg.w : 'bazooka'), remote: true
    });
  }

  function removeRemoteProj(id) {
    if (!id || !G.projectiles) return;
    for (let i = 0; i < G.projectiles.length; i++) {
      const pr = G.projectiles[i];
      if (pr.remote && pr.pid === id) {
        if (pr.mesh && pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
        G.projectiles.splice(i, 1);
        return;
      }
    }
  }

  function spawnFire(x, groundY, z, g, remote) {
    ensureProjState();
    const group = new THREE.Group();
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * g.radius * 0.8;
      const s = makeFxSprite('glow', 0xff8a2a, true);
      s.position.set(Math.cos(a) * r, 0.25 + Math.random() * 0.5, Math.sin(a) * r);
      s.scale.set(1.1 + Math.random() * 1.2, 1.4 + Math.random() * 1.2, 1);
      s.material.opacity = 0.7;
      group.add(s);
    }
    group.position.set(x, groundY, z);
    G.scene.add(group);
    G.zones.push({ kind: 'fire', x: x, y: groundY, z: z, r: g.radius, life: g.life, max: g.life, dps: g.dps, tick: 0.3, group: group, flick: 0, remote: !!remote });
    spawnBlast(x, groundY + 0.3, z, 2.5, 0xff7a2a, true);
  }

  function inSmoke(x, y, z) {
    const zs = G.zones;
    if (!zs || !zs.length) return false;
    for (let i = 0; i < zs.length; i++) {
      const zn = zs[i];
      if (zn.kind !== 'smoke') continue;
      const dx = x - zn.x, dz = z - zn.z;
      if (dx * dx + dz * dz > zn.r * zn.r) continue;
      if (Math.abs(y - zn.y) < 2.4) return true;
    }
    return false;
  }

  function updateGrenades(dt) {
    ensureProjState();
    for (let i = G.blasts.length - 1; i >= 0; i--) {
      const b = G.blasts[i];
      b.t += dt;
      const k = b.t / b.max;
      if (k >= 1) {
        if (b.sprite.parent) b.sprite.parent.remove(b.sprite);
        if (b.sprite.material) b.sprite.material.dispose();
        G.blasts.splice(i, 1);
        continue;
      }
      b.sprite.material.opacity = (b.smoke ? 0.55 : 0.95) * (1 - k);
      b.sprite.scale.setScalar(b.size * (b.smoke ? (0.7 + k * 0.8) : (0.4 + k * 1.6)));
    }
    for (let i = G.projectiles.length - 1; i >= 0; i--) {
      const pr = G.projectiles[i];
      if (pr.kind === 'rocket') {
        const spd = pr.vel.length();
        const dir = pr.vel.clone().multiplyScalar(1 / Math.max(0.0001, spd));
        const step = spd * dt;
        const hitW = World.raycast(pr.pos.x, pr.pos.y, pr.pos.z, dir.x, dir.y, dir.z, step);
        const hitP = raycastPlayers(pr.pos, dir, hitW ? hitW.t : step, pr.ownerId);
        let boom = null;
        if (hitP && (!hitW || hitP.t < hitW.t)) boom = pr.pos.clone().addScaledVector(dir, hitP.t);
        else if (hitW) boom = new THREE.Vector3(hitW.x, hitW.y, hitW.z);
        pr.fuse -= dt;
        if (!boom) {
          pr.pos.addScaledVector(dir, step);
          if (pr.fuse <= 0) boom = pr.pos.clone();
        }
        if (boom) {
          explode(boom, pr.blast, pr.dmg, pr.ownerId, pr.ownerName, pr.weaponId || 'bazooka', !!pr.remote);
          if (pr.mesh && pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
          G.projectiles.splice(i, 1);
          continue;
        }
        pr.mesh.position.copy(pr.pos);
        pr.mesh.lookAt(pr.pos.x + dir.x, pr.pos.y + dir.y, pr.pos.z + dir.z);
      } else {
        pr.fuse -= dt;
        pr.vel.y -= 16 * dt;
        const dx = pr.vel.x * dt, dy = pr.vel.y * dt, dz = pr.vel.z * dt;
        const len = Math.hypot(dx, dy, dz);
        let hit = null;
        if (len > 1e-5) {
          hit = World.raycast(pr.pos.x, pr.pos.y, pr.pos.z, dx / len, dy / len, dz / len, len + 0.06);
        }
        if (hit) {
          pr.pos.set(hit.x + hit.nx * 0.06, hit.y + hit.ny * 0.06, hit.z + hit.nz * 0.06);
          const vn = pr.vel.x * hit.nx + pr.vel.y * hit.ny + pr.vel.z * hit.nz;
          if (vn < 0) {
            const e = 0.42;
            pr.vel.x -= (1 + e) * vn * hit.nx;
            pr.vel.y -= (1 + e) * vn * hit.ny;
            pr.vel.z -= (1 + e) * vn * hit.nz;
          }
          pr.vel.x *= 0.78; pr.vel.z *= 0.78;
          if (pr.type === 'molotov' && hit.ny > 0.55) {
            if (!pr.remote) {
              spawnFire(hit.x, hit.y, hit.z, GRENADES.molotov);
              if (G.mode === 'online') Net.send({ t: 'gexp', id: pr.pid || '', g: 'molotov', p: [+hit.x.toFixed(2), +hit.y.toFixed(2), +hit.z.toFixed(2)] });
            }
            if (pr.mesh && pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
            G.projectiles.splice(i, 1);
            continue;
          }
          if (Math.hypot(pr.vel.x, pr.vel.y, pr.vel.z) < 0.7 && hit.ny > 0.55) pr.vel.set(0, 0, 0);
        } else {
          pr.pos.x += dx; pr.pos.y += dy; pr.pos.z += dz;
        }
        if (pr.fuse <= 0) {
          if (!pr.remote) {
            const g = GRENADES[pr.type];
            if (pr.type === 'flash') flashBlast(pr.pos, g);
            else if (pr.type === 'he') explode(pr.pos, g.radius, g.dmg, pr.ownerId, pr.ownerName, 'he');
            else if (pr.type === 'smoke') spawnSmoke(pr.pos, g);
            if (G.mode === 'online') Net.send({ t: 'gexp', id: pr.pid || '', g: pr.type, p: [+pr.pos.x.toFixed(2), +pr.pos.y.toFixed(2), +pr.pos.z.toFixed(2)] });
          }
          if (pr.mesh && pr.mesh.parent) pr.mesh.parent.remove(pr.mesh);
          G.projectiles.splice(i, 1);
          continue;
        }
        pr.mesh.position.copy(pr.pos);
        pr.mesh.rotation.x += dt * (pr.spin || 5);
      }
    }
    for (let i = G.zones.length - 1; i >= 0; i--) {
      const zn = G.zones[i];
      zn.life -= dt;
      if (zn.life <= 0) {
        if (zn.group) {
          if (zn.group.parent) zn.group.parent.remove(zn.group);
          zn.group.traverse(function (o) { if (o.material) o.material.dispose(); });
        }
        G.zones.splice(i, 1);
        continue;
      }
      if (zn.kind === 'fire') {
        zn.flick += dt;
        if (zn.group) {
          zn.group.children.forEach(function (s, idx) {
            s.material.opacity = 0.55 + Math.sin(zn.flick * 9 + idx * 1.7) * 0.25;
            s.scale.y = 1.3 + Math.sin(zn.flick * 7 + idx) * 0.3;
          });
        }
        if (!zn.remote) {
          zn.tick -= dt;
          if (zn.tick <= 0) {
            zn.tick = 1.0;
            G.players.forEach(function (o) {
              if (o.dead) return;
              const dx = o.pos.x - zn.x, dz = o.pos.z - zn.z;
              if (dx * dx + dz * dz > zn.r * zn.r) return;
              if (o.pos.y < zn.y - 0.8 || o.pos.y > zn.y + 1.6) return;
              applyDamage(o, { dmg: zn.dps, falloff: 1, headMul: 1 }, 0, false, null, 'МОЛОТОВ', 'molotov');
            });
          }
        }
      }
    }
    if (G.stunT > 0) G.stunT = Math.max(0, G.stunT - dt);
    const fb = $('flashBlind');
    if (G.blindT > 0) {
      G.blindT = Math.max(0, G.blindT - dt);
      const k = Math.min(1, G.blindT / 0.7);
      if (fb) { fb.style.opacity = (k * 0.96).toFixed(2); G._blindOn = true; }
    } else if (fb && G._blindOn) {
      G._blindOn = false;
      fb.style.opacity = '0';
    }
  }

  function hitFeedback(head) {
    const hm = $('hitmarker');
    hm.classList.remove('on');
    void hm.getBoundingClientRect();
    hm.classList.add('on');
    hm.classList.toggle('head', !!head);
    hm.classList.remove('kill');
    clearTimeout(hm._t);
    hm._t = setTimeout(function () { hm.classList.remove('on'); }, 150);
    G.fovKick = Math.min(3.6, (G.fovKick || 0) + (head ? 0.55 : 0.22));
    G.shake = Math.min(1.25, (G.shake || 0) + (head ? 0.28 : 0.13));
    Snd.hitmarker(head);
  }

  // ============================================================
  //  ПОПАДАНИЯ
  // ============================================================
  function raySphere(o, d, cx, cy, cz, r) {
    const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
    const b = ox * d.x + oy * d.y + oz * d.z;
    const c = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    return t > 0 ? t : null;
  }

  function rayAABB(o, d, x0, y0, z0, x1, y1, z1, maxT) {
    let tmin = 0, tmax = maxT;
    const ax = [x0, x1], ay = [y0, y1], az = [z0, z1];
    const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(dd[i]) < 1e-8) {
        if (oo[i] < ax[i === 0 ? 0 : 0] && i === 0) { /* noop */ }
        if (oo[i] < (i === 0 ? x0 : i === 1 ? y0 : z0) || oo[i] > (i === 0 ? x1 : i === 1 ? y1 : z1)) return null;
      } else {
        let t1 = ((i === 0 ? x0 : i === 1 ? y0 : z0) - oo[i]) / dd[i];
        let t2 = ((i === 0 ? x1 : i === 1 ? y1 : z1) - oo[i]) / dd[i];
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return null;
      }
    }
    return tmin;
  }

  function raycastPlayers(origin, dir, maxDist, ignoreId) {
    let best = null;
    G.players.forEach(function (p) {
      if (p.dead || p.id === ignoreId) return;
      const crouch = p.crouchAmt > 0.5;
      const headY = p.pos.y + (crouch ? 0.98 : 1.46);
      const th = raySphere(origin, dir, p.pos.x, headY, p.pos.z, 0.21);
      if (th && th < maxDist && (!best || th < best.t)) {
        best = { t: th, p: p, head: true };
      }
      const h = crouch ? 1.04 : 1.38;
      const bt = rayAABB(origin, dir,
        p.pos.x - 0.3, p.pos.y + 0.02, p.pos.z - 0.3,
        p.pos.x + 0.3, p.pos.y + h, p.pos.z + 0.3, maxDist);
      if (bt !== null && bt < maxDist && (!best || bt < best.t)) {
        best = { t: bt, p: p, head: false };
      }
      const lt = rayAABB(origin, dir,
        p.pos.x - 0.26, p.pos.y, p.pos.z - 0.26,
        p.pos.x + 0.26, p.pos.y + 0.52, p.pos.z + 0.26, maxDist);
      if (lt !== null && lt < maxDist && (!best || lt < best.t)) {
        best = { t: lt, p: p, head: false, leg: true };
      }
    });
    return best;
  }

  function applyDamage(target, w, dist, head, fromId, fromName, weaponId) {
    // в командном режиме по своим не стреляем
    if (isBombMode() && target && target.team) {
      const src = G.players.get(fromId);
      if (src && src.team === target.team) return 0;
    }
    const fall = w.falloff === undefined ? 0.985 : w.falloff;
    let dmg = w.dmg * Math.pow(fall, Math.max(0, dist - 12));
    if (head) dmg *= w.headMul;
    dmg = Math.round(dmg * dmgMul());

    if (target.isMe) {
      damageLocal(dmg, head, fromName, fromId);
      return dmg;
    }
    if (target.isBot) {
      damageBot(target, dmg, head, fromId, fromName, weaponId);
      return dmg;
    }
    // удалённый игрок: сообщаем ему
    if (G.mode === 'online') {
      Net.send({ t: 'hit', to: target.id, amount: dmg, head: head ? 1 : 0, w: weaponId });
    }
    return dmg;
  }

  function damageLocal(dmg, head, fromName, fromId, srcPos) {
    const p = G.me;
    if (p.dead) return;
    p.hp -= dmg;
    p.lastHitBy = fromId || null;
    p.lastHitByName = fromName || '?';
    Snd.hurt();
    flashDamage();
    showDamageDir(srcPos);
    G.shake = Math.min(1.4, (G.shake || 0) + 0.85);
    // заметный флинч камеры в сторону источника урона
    let sp = srcPos;
    if (!sp && fromId) {
      const s = G.players.get(fromId);
      if (s) sp = s.pos;
    }
    if (sp) {
      const dx = sp.x - p.pos.x, dz = sp.z - p.pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      const fwd = (dx * fx + dz * fz) / dist;
      const rgt = (dx * rx + dz * rz) / dist;
      const k = Math.min(1.4, Math.max(0.45, dmg / 48));
      G.hurtPitch = Math.max(-0.22, Math.min(0.22, (G.hurtPitch || 0) + fwd * 0.13 * k));
      G.hurtYaw = Math.max(-0.22, Math.min(0.22, (G.hurtYaw || 0) + rgt * 0.14 * k));
      G.hurtRoll = Math.max(-0.18, Math.min(0.18, (G.hurtRoll || 0) - rgt * 0.11 * k));
    }
    if (p.hp <= 0) {
      p.hp = 0;
      dieLocal(fromName || '?', fromId || null, head);
    }
  }

  function damageBot(bot, dmg, head, fromId, fromName, weaponId) {
    if (bot.dead) return;
    bot.hp -= dmg;
    bot.lastHit = G.time;
    // флинч модели от попадания
    if (bot.hp > 0) {
      bot.hurtT = 0.34;
      let hside = 1;
      if (fromId) {
        const hs = G.players.get(fromId);
        if (hs) {
          const dx = hs.pos.x - bot.pos.x, dz = hs.pos.z - bot.pos.z;
          const yaw = bot.yaw || 0;
          hside = (Math.cos(yaw) * dx - Math.sin(yaw) * dz) >= 0 ? 1 : -1;
        }
      }
      bot.hurtSide = hside;
    }
    // запомнили, откуда прилетело: бот пойдёт проверять
    if (fromId) {
      const src = G.players.get(fromId);
      if (src && !src.dead) {
        bot.lastSeen = { x: src.pos.x, z: src.pos.z, t: G.time };
        bot.reactT = Math.min(bot.reactT || 0, 0.25);
      }
    }
    if (bot.hp <= 0) {
      bot.hp = 0;
      bot.dead = true;
      bot.deathT = 0;
      bot.respawnT = RESPAWN_TIME + 1;
      if (fromId === G.me.id) {
        G.me.kills++;
        addScore(G.me.id, G.me.name, 1, 0);
        showKillBanner(head ? 'ХЕДШОТ' : 'ЛИКВИДАЦИЯ');
        addKillFeed(G.me.name, bot.name, weaponId, head, true);
        Snd.killConfirmed();
        awardKillXp(head);
        awardKillMoney(head);
      } else {
        addScore(fromId, fromName, 1, 0);
        addKillFeed(fromName, bot.name, weaponId, head, false);
      }
      dropWeapons(bot);
      if (bot.model) bot.model.userData.parts.body.rotation.x = -Math.PI / 2.2;
    }
  }

  function dieLocal(byName, byId, head) {
    const p = G.me;
    p.dead = true;
    p.deathT = 0;
    p.respawnT = RESPAWN_TIME;
    addScore(p.id, p.name, 0, 1);
    p.deaths++;
    G.streak = 0; G.multiN = 0;
    if (!modsActive()) Profile.addDeath();
    G.matchDeaths = (G.matchDeaths || 0) + 1;
    if (byId) addScore(byId, byName, 1, 0);
    addKillFeed(byName, p.name, p.weapon, head, false);
    const dropped = dropWeapons(p);
    G.lastKillerName = byName;
    G.spectate = null;
    clearScope();
    showDeathScreen(byName, head);
    Snd.death();
    if (G.mode === 'online') {
      Net.send({
        t: 'died', by: byName || '?', byId: byId || null,
        w: p.weapon, head: head ? 1 : 0, drop: dropped
      });
    }
  }

  // ============================================================
  //  ЭФФЕКТЫ
  // ============================================================
  function initEffects() {
    const scene = G.scene;
    const fx = {
      tracers: [], tracerIdx: 0,
      decals: [], decalIdx: 0,
      puffs: [], puffIdx: 0,
      shells: [], shellIdx: 0,
      flashes: [], flashIdx: 0,
      sparks: null, sparkData: [], sparkIdx: 0
    };

    // --- трассеры ---
    const trGeo = new THREE.BoxGeometry(0.032, 0.032, 1);
    trGeo.translate(0, 0, 0.5);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({
        color: 0xffe3a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      fx.tracers.push({ mesh: m, life: 0 });
    }

    // --- дырки от пуль ---
    const decalMat = new THREE.MeshBasicMaterial({
      map: Tex.sprite('hole'), transparent: true, depthWrite: false, opacity: 0.95
    });
    const dGeo = new THREE.PlaneGeometry(0.34, 0.34);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(dGeo, decalMat);
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      fx.decals.push(m);
    }

    // --- пыль от попаданий / кровь ---
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: Tex.sprite('smoke'), color: 0xd8c8a8, transparent: true, opacity: 0, depthWrite: false
      }));
      s.visible = false;
      s.scale.set(0.5, 0.5, 0.5);
      scene.add(s);
      fx.puffs.push({ sprite: s, life: 0, max: 0.6, vy: 0 });
    }

    // --- гильзы ---
    const shellGeo = new THREE.BoxGeometry(0.018, 0.018, 0.042);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xc9a24a, metalness: 0.85, roughness: 0.35, emissive: 0x2a1c05, emissiveIntensity: 0.6
    });
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(shellGeo, shellMat);
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      fx.shells.push({ mesh: m, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0 });
    }

    // --- вспышки выстрелов в мире (для чужих выстрелов) ---
    for (let i = 0; i < 8; i++) {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({
        map: Tex.sprite('flash'), blending: THREE.AdditiveBlending,
        depthWrite: false, transparent: true, opacity: 0
      }));
      f.visible = false;
      f.scale.setScalar(0.5);
      scene.add(f);
      fx.flashes.push({ sprite: f, life: 0 });
    }

    // --- искры ---
    const sparkCount = 220;
    const sg = new THREE.BufferGeometry();
    const pos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      pos[i * 3] = 0; pos[i * 3 + 1] = -999; pos[i * 3 + 2] = 0;
      fx.sparkData.push({ vx: 0, vy: 0, vz: 0, life: 0 });
    }
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sm = new THREE.PointsMaterial({
      size: 0.10, map: Tex.sprite('spark'), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffc070, sizeAttenuation: true
    });
    fx.sparks = new THREE.Points(sg, sm);
    fx.sparks.frustumCulled = false;
    scene.add(fx.sparks);

    G.effects = fx;

    // --- вспышка выстрела в мире ---
    // На Android не держим в сцене точечный источник: он попадает в шейдеры
    // всех материалов и считается даже с нулевой яркостью. Вспышка остаётся
    // на спрайте, а лишний PointLight уходит из проходов освещения.
    if (!G.isAndroid) {
      G.muzzleLight = new THREE.PointLight(0xffc070, 0, 12, 2);
      scene.add(G.muzzleLight);
    } else {
      G.muzzleLight = null;
    }

    // --- пыль в воздухе ---
    const dustCount = 170;
    const dg = new THREE.BufferGeometry();
    const dpos = new Float32Array(dustCount * 3);
    G.dustData = [];
    for (let i = 0; i < dustCount; i++) {
      const x = (Math.random() - .5) * 58, y = Math.random() * 7 + 0.3, z = (Math.random() - .5) * 58;
      dpos[i * 3] = x; dpos[i * 3 + 1] = y; dpos[i * 3 + 2] = z;
      G.dustData.push({ vx: (Math.random() - .5) * .15, vy: Math.random() * .07 + .01, vz: (Math.random() - .5) * .15, ph: Math.random() * 6.28 });
    }
    dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
    const dm = new THREE.PointsMaterial({
      size: 0.13, map: Tex.sprite('glow'), color: 0xf3e4c4, transparent: true, opacity: 0.36,
      depthWrite: false, sizeAttenuation: true
    });
    const dust = new THREE.Points(dg, dm);
    dust.frustumCulled = false;
    scene.add(dust);
    G.dust = dust;
  }

  function spawnTracer(from, to) {
    const fx = G.effects;
    const t = fx.tracers[fx.tracerIdx++ % fx.tracers.length];
    t.mesh.position.copy(from);
    t.mesh.lookAt(to);
    const len = from.distanceTo(to);
    t.mesh.scale.set(1.55, 1.55, Math.max(0.1, len));
    t.mesh.material.opacity = 1;
    t.mesh.visible = true;
    t.life = 0.085;
  }

  // вспышка у ствола в мире: её видно со стороны (чужие выстрелы)
  function spawnFlash(from, to) {
    const fx = G.effects;
    if (!fx || !fx.flashes || !fx.flashes.length) return;
    const f = fx.flashes[fx.flashIdx++ % fx.flashes.length];
    const dir = new THREE.Vector3().subVectors(to, from);
    if (dir.lengthSq() < 1e-6) return;
    dir.normalize();
    f.sprite.position.copy(from).addScaledVector(dir, 0.85);
    f.sprite.material.rotation = Math.random() * 6.28;
    f.sprite.material.opacity = 1;
    f.sprite.scale.setScalar(0.58 + Math.random() * 0.32);
    f.sprite.visible = true;
    f.life = 0.09;
  }

  function spawnImpact(hit, dir) {
    const fx = G.effects;
    // дырка
    const d = fx.decals[fx.decalIdx++ % fx.decals.length];
    d.position.set(hit.x, hit.y, hit.z).addScaledVector(
      new THREE.Vector3(hit.nx, hit.ny, hit.nz), 0.012);
    d.lookAt(hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz);
    d.rotation.z = Math.random() * 6.28;
    d.visible = true;
    d.scale.setScalar(0.8 + Math.random() * 0.5);

    // пыль
    const p = fx.puffs[fx.puffIdx++ % fx.puffs.length];
    p.sprite.position.set(hit.x, hit.y, hit.z).addScaledVector(new THREE.Vector3(hit.nx, hit.ny, hit.nz), 0.1);
    p.sprite.material.opacity = 0.72;
    p.sprite.material.color.setHex(hit.col.metal ? 0xbdbdbd : 0xcbb894);
    p.sprite.scale.setScalar(0.4);
    p.sprite.visible = true;
    p.life = 0;
    p.max = 0.52 + Math.random() * 0.34;
    p.alpha = 0.72;

    // искры
    const n = hit.col.metal ? 13 : 7;
    const arr = fx.sparks.geometry.attributes.position.array;
    for (let i = 0; i < n; i++) {
      const idx = fx.sparkIdx++ % fx.sparkData.length;
      const sd = fx.sparkData[idx];
      arr[idx * 3] = hit.x; arr[idx * 3 + 1] = hit.y; arr[idx * 3 + 2] = hit.z;
      sd.vx = hit.nx * (1.5 + Math.random() * 2) + dir.x * -1.2 + (Math.random() - .5) * 2.2;
      sd.vy = hit.ny * (1.5 + Math.random() * 2) + Math.random() * 2.4;
      sd.vz = hit.nz * (1.5 + Math.random() * 2) + dir.z * -1.2 + (Math.random() - .5) * 2.2;
      sd.life = 0.28 + Math.random() * 0.3;
    }
    fx.sparks.geometry.attributes.position.needsUpdate = true;
  }

  function spawnShell() {
    const fx = G.effects;
    if (!fx || !fx.shells.length || !G.camera) return;
    const s = fx.shells[fx.shellIdx++ % fx.shells.length];
    const q = G.camera.quaternion;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const p = G.camera.position.clone()
      .addScaledVector(right, 0.16)
      .addScaledVector(fwd, 0.4)
      .addScaledVector(up, -0.13);
    s.mesh.position.copy(p);
    s.vx = right.x * 3.1 + (Math.random() - 0.5) * 1.0;
    s.vy = 2.7 + Math.random() * 1.2;
    s.vz = right.z * 3.1 + (Math.random() - 0.5) * 1.0;
    s.rx = (Math.random() - 0.5) * 34;
    s.ry = (Math.random() - 0.5) * 34;
    s.life = 1.8;
    s.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    s.mesh.visible = true;
  }

  function spawnBlood(pos, dir) {
    const fx = G.effects;
    if (!fx || !fx.puffs.length) return;
    const p = fx.puffs[fx.puffIdx++ % fx.puffs.length];
    p.sprite.position.copy(pos).addScaledVector(dir, -0.06);
    p.sprite.material.color.setHex(0x8e1410);
    p.sprite.material.opacity = 0.95;
    p.sprite.scale.setScalar(0.25 + Math.random() * 0.14);
    p.sprite.visible = true;
    p.life = 0;
    p.max = 0.4;
    p.alpha = 0.95;
  }

  function showDamageDir(src) {
    if (!src || !G.me) return;
    const dx = src.x - G.me.pos.x, dz = src.z - G.me.pos.z;
    const yaw = G.me.yaw;
    const fwd = -Math.sin(yaw) * dx - Math.cos(yaw) * dz;
    const rgt = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
    const ang = Math.atan2(rgt, fwd);
    const el = $('dmgDir');
    if (!el) return;
    el.style.transform = 'rotate(' + ang + 'rad)';
    el.classList.add('on');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('on'); }, 700);
  }

  // всплывающие числа урона в точке попадания (проецируем мир → экран)
  function showDamageNumber(pos, dmg, head, kill) {
    if (!G.showDmg || !G.camera || !pos) return;
    const box = $('dmgNumbers');
    if (!box) return;
    if (box.children.length > 16) box.firstChild.remove();
    const v = new THREE.Vector3(pos.x, pos.y + 0.08, pos.z).project(G.camera);
    if (v.z < -1 || v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    if (x < -40 || y < -40 || x > window.innerWidth + 40 || y > window.innerHeight + 40) return;
    const d = document.createElement('div');
    d.className = 'dmg-num' + (kill ? ' kill' : (head ? ' head' : ''));
    d.textContent = (head ? '✸' : '') + dmg;
    d.style.left = x.toFixed(1) + 'px';
    d.style.top = y.toFixed(1) + 'px';
    d.style.setProperty('--dx', ((Math.random() - 0.5) * 44).toFixed(0) + 'px');
    box.appendChild(d);
    d.addEventListener('animationend', function () { if (d.parentNode) d.remove(); });
    setTimeout(function () { if (d.parentNode) d.remove(); }, 1200);
  }

  function showXpPop(text) {
    const el = $('xpPop');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.add('hidden'); }, 950);
  }

  function updateEffects(dt) {
    const fx = G.effects;
    if (!fx) return;

    // гильзы
    for (let i = 0; i < fx.shells.length; i++) {
      const s = fx.shells[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vy -= 9 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      if (s.mesh.position.y < 0.03) {
        s.mesh.position.y = 0.03;
        s.vy = Math.abs(s.vy) * 0.32;
        s.vx *= 0.55; s.vz *= 0.55;
        s.rx *= 0.5; s.ry *= 0.5;
      }
      s.mesh.rotation.x += s.rx * dt;
      s.mesh.rotation.y += s.ry * dt;
      if (s.life <= 0) s.mesh.visible = false;
    }

    for (let i = 0; i < fx.tracers.length; i++) {
      const t = fx.tracers[i];
      if (t.life > 0) {
        t.life -= dt;
        t.mesh.material.opacity = Math.max(0, Math.min(1, t.life / 0.085)) * 0.98;
        if (t.life <= 0) t.mesh.visible = false;
      }
    }
    for (let i = 0; i < fx.puffs.length; i++) {
      const p = fx.puffs[i];
      if (!p.sprite.visible) continue;
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1) { p.sprite.visible = false; continue; }
      p.sprite.material.opacity = (p.alpha || 0.55) * (1 - k);
      p.sprite.scale.setScalar(0.4 + k * 1.5);
      p.sprite.position.y += dt * 0.48;
    }
    for (let i = 0; i < fx.flashes.length; i++) {
      const f = fx.flashes[i];
      if (!f.sprite.visible) continue;
      f.life -= dt;
      if (f.life <= 0) { f.sprite.visible = false; continue; }
      f.sprite.material.opacity = Math.min(1, f.life / 0.09) * 0.98;
    }
    const arr = fx.sparks.geometry.attributes.position.array;
    let dirty = false;
    for (let i = 0; i < fx.sparkData.length; i++) {
      const sd = fx.sparkData[i];
      if (sd.life <= 0) continue;
      sd.life -= dt;
      sd.vy -= 14 * dt;
      arr[i * 3] += sd.vx * dt;
      arr[i * 3 + 1] += sd.vy * dt;
      arr[i * 3 + 2] += sd.vz * dt;
      if (sd.life <= 0) arr[i * 3 + 1] = -999;
      dirty = true;
    }
    if (dirty) fx.sparks.geometry.attributes.position.needsUpdate = true;

    if (G.muzzleLight && G.muzzleLight.intensity > 0) {
      G.muzzleLight.intensity *= Math.pow(0.0015, dt);
      if (G.muzzleLight.intensity < 0.02) G.muzzleLight.intensity = 0;
    }

    // пыль в воздухе: обновляем 30 раз в секунду — на глаз неотличимо,
    // зато вдвое меньше тригонометрии и загрузки буфера каждый кадр
    if (G.dust) {
      G._dustAcc = (G._dustAcc || 0) + dt;
      if (G._dustAcc >= 0.033) {
        const ddt = G._dustAcc;
        G._dustAcc = 0;
        const pos = G.dust.geometry.attributes.position.array;
        for (let i = 0; i < G.dustData.length; i++) {
          const d = G.dustData[i];
          pos[i * 3] += (d.vx + Math.sin(G.time * 0.6 + d.ph) * 0.08) * ddt;
          pos[i * 3 + 1] += d.vy * ddt;
          pos[i * 3 + 2] += (d.vz + Math.cos(G.time * 0.5 + d.ph) * 0.08) * ddt;
          if (pos[i * 3 + 1] > 8) pos[i * 3 + 1] = 0.3;
        }
        G.dust.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  // ============================================================
  //  VIEWMODEL
  // ============================================================
  const VM_INSPECT_DUR = 1.9;
  const VM_INSPECT_KNIFE_DUR = 1.65;
  const VM_DRAW_DUR = 0.3;
  const VM_MELEE = {
    knife: { draw: 0.34, swing: 0.36, inspect: 1.6 },
    karambit: { draw: 0.56, swing: 0.42, inspect: 2.1 },
    claws: { draw: 0.5, swing: 0.32, inspect: 1.7 },
    butterfly: { draw: 0.78, swing: 0.34, inspect: 2.0 }
  };
  // Классы оружия для анимаций в духе Standoff 2: у каждого своя пластика
  // выстрела, перезарядки, осмотра, доставания и бега.
  const VM_CLASS = {
    pistol: 'pistol', groza: 'pistol', hornet: 'pistol',
    whirlwind: 'revolver',
    smg: 'smg', ak: 'ak', lynx: 'm4', harpoon: 'bullpup',
    vyuga: 'lmg', scythe: 'lmg', moloch: 'lmg',
    korshun: 'boltsniper', needle: 'boltsniper', taifun: 'semisniper',
    duplet: 'double', shotgun: 'pump', bars: 'autoshotgun',
    grom: 'gl', kope: 'rpg', bazooka: 'rpg',
    grenade: 'nade'
  };
  // act — что двигается у оружия на выстреле: slide (затвор пистолета), bolt
  // (затвор/рукоятка винтовки), pump (помпа дробовика), cyl (барабан), sbolt
  // (ручной затвор снайперки). recBack/recRot/recSide — сила отдачи во viewmodel.
  const VM_GUN = {
    pistol: { draw: 0.26, inspect: 1.7, act: 'slide', actDur: 0.17, recBack: 1.0, recRot: 0.9, recSide: 0.8 },
    revolver: { draw: 0.34, inspect: 2.0, act: 'cyl', actDur: 0.26, recBack: 1.3, recRot: 1.45, recSide: 1.1 },
    smg: { draw: 0.34, inspect: 1.85, act: 'bolt', actDur: 0.2, recBack: 0.85, recRot: 0.8, recSide: 0.9 },
    ak: { draw: 0.38, inspect: 2.1, act: 'bolt', actDur: 0.22, recBack: 1.05, recRot: 1.0, recSide: 1.0 },
    m4: { draw: 0.36, inspect: 2.0, act: 'bolt', actDur: 0.2, recBack: 0.95, recRot: 0.9, recSide: 0.9 },
    bullpup: { draw: 0.38, inspect: 2.0, act: 'bolt', actDur: 0.21, recBack: 0.95, recRot: 0.9, recSide: 0.9 },
    rifle: { draw: 0.36, inspect: 1.9, act: 'bolt', actDur: 0.2, recBack: 1.0, recRot: 0.95, recSide: 0.95 },
    lmg: { draw: 0.48, inspect: 2.35, act: 'bolt', actDur: 0.26, recBack: 1.35, recRot: 1.15, recSide: 1.25 },
    boltsniper: { draw: 0.46, inspect: 2.35, act: 'sbolt', actDur: 0.62, recBack: 1.8, recRot: 1.7, recSide: 1.2 },
    semisniper: { draw: 0.42, inspect: 2.15, act: 'bolt', actDur: 0.24, recBack: 1.4, recRot: 1.35, recSide: 1.1 },
    double: { draw: 0.34, inspect: 1.9, act: 'none', actDur: 0, recBack: 1.6, recRot: 1.55, recSide: 1.1 },
    pump: { draw: 0.38, inspect: 2.05, act: 'pump', actDur: 0.44, recBack: 1.3, recRot: 1.15, recSide: 1.0 },
    autoshotgun: { draw: 0.36, inspect: 2.0, act: 'bolt', actDur: 0.22, recBack: 1.2, recRot: 1.05, recSide: 1.0 },
    gl: { draw: 0.44, inspect: 2.2, act: 'cyl', actDur: 0.3, recBack: 1.45, recRot: 1.4, recSide: 1.15 },
    rpg: { draw: 0.5, inspect: 2.4, act: 'none', actDur: 0.28, recBack: 1.9, recRot: 1.5, recSide: 1.1 },
    nade: { draw: 0.34, inspect: 1.5, act: 'none', actDur: 0, recBack: 1, recRot: 1, recSide: 1 }
  };
  function vmClassOf(kind) {
    if (VM_CLASS[kind]) return VM_CLASS[kind];
    if (VM_MELEE[kind]) return 'melee';
    return 'rifle';
  }
  function vmProfile(kind) {
    if (VM_MELEE[kind]) return VM_MELEE[kind];
    const gp = VM_GUN[vmClassOf(kind)];
    if (gp) return { draw: gp.draw, swing: 0.36, inspect: gp.inspect };
    return { draw: 0.3, swing: 0.36, inspect: VM_INSPECT_DUR };
  }
  function vm01(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  function vmEaseOut(u) { u = Math.max(0, Math.min(1, u)); return 1 - Math.pow(1 - u, 3); }
  function vmBackOut(u, s) {
    u = Math.max(0, Math.min(1, u));
    const c = s === undefined ? 1.35 : s, c3 = c + 1;
    return 1 + c3 * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
  }
  // ---- Ключевые позы перезарядки по классам ----
  // Формат: [доля времени, [смещение xyz, поворот xyz]]; позы складываются с базовой
  // позой оружия. У каждого класса своя хореография: пистолет роняет магазин и
  // передёргивает затвор, револьвер крутит барабан, АК и пулемёты отводят затвор,
  // снайперка с ручным затвором передёргивает его, дробовик-помпа качает цевьё,
  // двустволка раскрывается, РПГ заряжается ракетой.
  const VM_RELOAD_KEYS = {
    pistol: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.12, [0.01, 0.03, -0.02, 0.05, 0.16, 0.10]],
      [0.26, [-0.04, -0.04, 0.04, -0.38, 0.34, 0.30]],
      [0.40, [-0.03, -0.02, 0.03, -0.26, 0.28, 0.24]],
      [0.55, [0.015, 0.035, -0.02, 0.10, 0.12, 0.08]],
      [0.66, [-0.02, -0.005, 0.03, -0.22, 0.22, 0.20]],
      [0.80, [0.02, 0.035, -0.02, 0.06, 0.05, 0.04]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    revolver: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.01, 0.025, -0.01, -0.05, 0.10, 0.25]],
      [0.26, [-0.04, -0.02, 0.05, -0.30, 0.30, 0.70]],
      [0.46, [-0.04, -0.02, 0.05, -0.28, 0.28, 0.66]],
      [0.62, [0.01, 0.03, 0.0, 0.15, 0.15, -0.20]],
      [0.76, [0.0, 0.01, 0.0, 0.04, 0.05, 0.08]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    gl: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.01, 0.02, -0.01, -0.08, 0.12, 0.15]],
      [0.26, [-0.06, -0.05, 0.06, -0.40, 0.32, 0.60]],
      [0.48, [-0.05, -0.04, 0.05, -0.36, 0.30, 0.55]],
      [0.64, [0.02, 0.035, -0.01, 0.16, 0.14, -0.18]],
      [0.80, [0.0, 0.01, 0.0, 0.04, 0.05, 0.06]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    smg: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.025, 0.03, -0.01, 0.06, 0.20, 0.12]],
      [0.24, [-0.07, -0.07, 0.07, -0.42, 0.46, 0.55]],
      [0.38, [-0.05, -0.04, 0.05, -0.30, 0.40, 0.45]],
      [0.54, [0.01, 0.035, 0.0, 0.12, 0.16, 0.14]],
      [0.64, [-0.03, -0.01, 0.05, -0.24, 0.32, 0.36]],
      [0.78, [0.03, 0.04, 0.0, 0.08, 0.10, 0.06]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    ak: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.02, 0.025, -0.01, 0.05, 0.26, 0.16]],
      [0.24, [-0.08, -0.08, 0.08, -0.46, 0.52, 0.60]],
      [0.38, [-0.06, -0.05, 0.06, -0.34, 0.44, 0.50]],
      [0.54, [0.01, 0.04, 0.0, 0.14, 0.18, 0.14]],
      [0.64, [-0.035, -0.02, 0.05, -0.22, 0.32, 0.34]],
      [0.76, [0.03, 0.045, 0.0, 0.08, 0.10, 0.06]],
      [0.88, [0.0, 0.01, 0.0, 0.02, 0.03, 0.02]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    m4: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.025, 0.03, -0.01, 0.05, 0.20, 0.12]],
      [0.24, [-0.07, -0.07, 0.07, -0.42, 0.46, 0.55]],
      [0.38, [-0.05, -0.04, 0.05, -0.30, 0.40, 0.45]],
      [0.52, [0.01, 0.035, 0.0, 0.12, 0.16, 0.14]],
      [0.64, [-0.02, -0.005, 0.04, -0.18, 0.28, 0.30]],
      [0.74, [0.025, 0.04, 0.0, 0.07, 0.09, 0.05]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    bullpup: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [-0.005, 0.03, -0.01, 0.05, -0.20, -0.12]],
      [0.24, [-0.04, -0.05, 0.05, -0.25, -0.42, -0.40]],
      [0.40, [-0.03, -0.03, 0.04, -0.18, -0.34, -0.32]],
      [0.54, [0.01, 0.03, 0.0, 0.10, -0.14, -0.08]],
      [0.66, [-0.03, -0.01, 0.05, -0.20, -0.28, -0.24]],
      [0.79, [0.025, 0.04, 0.0, 0.07, -0.06, 0.04]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    lmg: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.08, [0.02, 0.025, -0.01, 0.06, 0.18, 0.12]],
      [0.22, [-0.10, -0.11, 0.09, -0.50, 0.56, 0.64]],
      [0.40, [-0.07, -0.07, 0.07, -0.36, 0.48, 0.54]],
      [0.56, [0.015, 0.045, -0.01, 0.16, 0.16, 0.12]],
      [0.68, [-0.035, -0.01, 0.05, -0.22, 0.32, 0.34]],
      [0.80, [0.03, 0.045, 0.0, 0.09, 0.10, 0.06]],
      [0.90, [0.0, 0.01, 0.0, 0.02, 0.03, 0.02]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    boltsniper: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.0, 0.03, -0.01, -0.06, -0.14, -0.08]],
      [0.24, [-0.055, -0.045, 0.055, -0.20, -0.32, -0.36]],
      [0.36, [-0.05, -0.04, 0.05, -0.18, -0.30, -0.34]],
      [0.48, [0.01, 0.035, 0.0, 0.06, -0.12, -0.14]],
      [0.58, [-0.05, -0.03, 0.055, -0.16, -0.34, -0.50]],
      [0.72, [0.015, 0.03, 0.01, 0.03, -0.16, -0.18]],
      [0.84, [-0.03, -0.015, 0.035, -0.10, -0.24, -0.32]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    semisniper: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.02, 0.03, -0.01, 0.05, 0.18, 0.12]],
      [0.24, [-0.065, -0.065, 0.065, -0.38, 0.44, 0.50]],
      [0.38, [-0.05, -0.04, 0.05, -0.28, 0.38, 0.42]],
      [0.54, [0.01, 0.04, 0.0, 0.13, 0.16, 0.13]],
      [0.66, [-0.025, -0.01, 0.045, -0.18, 0.28, 0.30]],
      [0.78, [0.025, 0.04, 0.0, 0.07, 0.09, 0.05]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    pump: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.08, [0.02, 0.025, -0.01, 0.06, 0.22, 0.14]],
      [0.20, [-0.03, -0.05, 0.05, -0.24, 0.38, 0.50]],
      [0.33, [0.0, 0.0, 0.02, -0.04, 0.20, 0.24]],
      [0.44, [-0.025, -0.035, 0.04, -0.18, 0.30, 0.40]],
      [0.54, [0.01, 0.02, 0.01, 0.03, 0.14, 0.14]],
      [0.64, [-0.01, -0.02, 0.03, -0.14, 0.24, 0.30]],
      [0.74, [-0.03, -0.03, 0.05, -0.22, 0.32, 0.38]],
      [0.84, [0.02, 0.035, 0.0, 0.07, 0.12, 0.08]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    double: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.02, 0.03, 0.0, 0.12, 0.18, 0.12]],
      [0.26, [-0.03, -0.02, 0.03, -0.22, 0.24, 0.34]],
      [0.46, [-0.03, -0.02, 0.03, -0.26, 0.24, 0.34]],
      [0.64, [0.02, 0.035, 0.0, 0.12, 0.16, 0.10]],
      [0.74, [0.0, 0.015, 0.0, -0.04, 0.06, 0.04]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    autoshotgun: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.025, 0.03, -0.01, 0.05, 0.20, 0.12]],
      [0.24, [-0.075, -0.07, 0.07, -0.42, 0.46, 0.55]],
      [0.38, [-0.05, -0.04, 0.05, -0.30, 0.40, 0.45]],
      [0.54, [0.01, 0.035, 0.0, 0.12, 0.16, 0.14]],
      [0.66, [-0.025, -0.01, 0.045, -0.20, 0.30, 0.32]],
      [0.78, [0.025, 0.04, 0.0, 0.07, 0.09, 0.05]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    rpg: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.10, [0.02, 0.0, 0.0, -0.15, 0.15, 0.22]],
      [0.28, [-0.08, -0.11, 0.08, -0.55, 0.28, 0.55]],
      [0.45, [-0.07, -0.09, 0.08, -0.42, 0.24, 0.50]],
      [0.62, [-0.06, -0.08, 0.07, -0.36, 0.22, 0.46]],
      [0.78, [0.03, 0.045, -0.02, 0.12, 0.09, 0.10]],
      [0.90, [0.0, 0.01, 0.0, -0.02, 0.02, 0.02]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    nade: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ]
  };
  VM_RELOAD_KEYS.rifle = VM_RELOAD_KEYS.m4;

  // ---- Ключевые позы осмотра ----
  const VM_INSPECT_RIFLE_KEYS = [
    [0.00, [0, 0, 0, 0, 0, 0]],
    [0.14, [-0.06, 0.06, 0.05, -0.10, 0.55, 0.50]],
    [0.32, [-0.03, 0.08, 0.065, -0.20, -0.48, -0.45]],
    [0.50, [-0.05, 0.06, 0.06, -0.38, 0.22, 0.22]],
    [0.62, [-0.035, 0.075, 0.05, -0.15, 0.15, 0.18]],
    [0.74, [0.015, 0.065, 0.03, 0.03, 0.05, 0.05]],
    [0.88, [0.0, 0.02, 0.01, -0.02, 0.02, 0.01]],
    [1.00, [0, 0, 0, 0, 0, 0]]
  ];
  const VM_INSPECT_KEYS = {
    pistol: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.16, [-0.04, 0.07, 0.05, -0.12, 0.55, 0.55]],
      [0.34, [-0.02, 0.09, 0.06, -0.18, -0.50, -0.60]],
      [0.52, [-0.02, 0.08, 0.06, -0.10, -0.18, -0.12]],
      [0.64, [-0.035, 0.07, 0.05, -0.24, 0.16, 0.24]],
      [0.74, [-0.01, 0.07, 0.05, -0.08, 0.08, 0.10]],
      [0.88, [0.0, 0.02, 0.01, -0.03, 0.03, 0.02]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    revolver: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.14, [-0.03, 0.06, 0.05, -0.10, 0.45, 0.50]],
      [0.34, [-0.05, 0.08, 0.06, -0.25, -0.42, -0.55]],
      [0.52, [-0.03, 0.09, 0.06, -0.15, 0.20, 0.35]],
      [0.72, [-0.04, 0.07, 0.05, -0.20, -0.12, -0.20]],
      [0.86, [0.0, 0.025, 0.01, -0.04, 0.02, 0.03]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    smg: VM_INSPECT_RIFLE_KEYS,
    ak: VM_INSPECT_RIFLE_KEYS,
    m4: VM_INSPECT_RIFLE_KEYS,
    bullpup: VM_INSPECT_RIFLE_KEYS,
    rifle: VM_INSPECT_RIFLE_KEYS,
    lmg: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.14, [-0.08, 0.07, 0.06, -0.14, 0.58, 0.55]],
      [0.32, [-0.04, 0.09, 0.075, -0.24, -0.50, -0.48]],
      [0.50, [-0.06, 0.07, 0.07, -0.40, 0.24, 0.24]],
      [0.64, [-0.03, 0.08, 0.05, -0.12, 0.16, 0.18]],
      [0.78, [0.02, 0.07, 0.03, 0.03, 0.06, 0.05]],
      [0.90, [0.0, 0.02, 0.01, -0.02, 0.03, 0.02]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    boltsniper: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.12, [-0.02, 0.06, 0.05, -0.12, -0.40, -0.35]],
      [0.32, [-0.04, 0.085, 0.07, -0.20, 0.48, 0.50]],
      [0.48, [-0.015, 0.095, 0.08, -0.10, -0.12, -0.05]],
      [0.62, [-0.05, 0.07, 0.06, -0.18, -0.35, -0.50]],
      [0.76, [0.01, 0.07, 0.05, 0.0, -0.12, -0.12]],
      [0.88, [-0.02, 0.03, 0.02, -0.06, -0.10, -0.12]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    semisniper: VM_INSPECT_RIFLE_KEYS,
    double: VM_INSPECT_RIFLE_KEYS,
    pump: VM_INSPECT_RIFLE_KEYS,
    autoshotgun: VM_INSPECT_RIFLE_KEYS,
    gl: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.14, [-0.03, 0.06, 0.05, -0.10, 0.45, 0.50]],
      [0.34, [-0.05, 0.08, 0.06, -0.25, -0.42, -0.55]],
      [0.52, [-0.03, 0.09, 0.06, -0.15, 0.20, 0.35]],
      [0.72, [-0.04, 0.07, 0.05, -0.20, -0.12, -0.20]],
      [0.86, [0.0, 0.025, 0.01, -0.04, 0.02, 0.03]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    rpg: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.14, [-0.02, 0.05, 0.04, -0.08, 0.45, 0.35]],
      [0.34, [-0.05, 0.085, 0.07, -0.20, -0.42, -0.40]],
      [0.54, [-0.02, 0.07, 0.05, 0.12, 0.18, 0.12]],
      [0.72, [-0.03, 0.06, 0.05, -0.12, -0.15, -0.12]],
      [0.88, [0.0, 0.02, 0.01, 0.02, 0.02, 0.02]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ],
    nade: [
      [0.00, [0, 0, 0, 0, 0, 0]],
      [0.25, [0.02, 0.06, 0.03, -0.15, 0.50, 0.25]],
      [0.62, [0.01, 0.05, 0.03, -0.10, -0.35, -0.25]],
      [1.00, [0, 0, 0, 0, 0, 0]]
    ]
  };

  // ---- Доставание огнестрела: [x, y, z, rx, ry, rz, ySettle, rxSettle, rySettle, rzSettle] ----
  const VM_DRAW = {
    pistol: [0.09, -0.30, 0.10, 0.85, -0.18, 0.36, 0.018, 0.16, 0.06, 0.10],
    revolver: [0.10, -0.32, 0.11, 0.95, -0.20, 0.42, 0.020, 0.18, 0.07, 0.12],
    smg: [0.115, -0.33, 0.11, 0.95, -0.24, 0.46, 0.022, 0.20, 0.08, 0.14],
    ak: [0.12, -0.34, 0.11, 0.98, -0.25, 0.50, 0.022, 0.20, 0.08, 0.16],
    m4: [0.115, -0.33, 0.11, 0.95, -0.24, 0.46, 0.022, 0.20, 0.08, 0.14],
    bullpup: [0.12, -0.34, 0.11, 0.96, -0.22, 0.46, 0.022, 0.20, 0.08, 0.14],
    rifle: [0.115, -0.33, 0.11, 0.95, -0.24, 0.46, 0.022, 0.20, 0.08, 0.14],
    lmg: [0.13, -0.39, 0.12, 1.05, -0.28, 0.55, 0.026, 0.22, 0.09, 0.16],
    boltsniper: [0.11, -0.37, 0.12, 1.0, -0.22, 0.42, 0.024, 0.20, 0.08, 0.14],
    semisniper: [0.115, -0.35, 0.11, 0.98, -0.23, 0.45, 0.022, 0.20, 0.08, 0.14],
    double: [0.11, -0.33, 0.10, 0.95, -0.22, 0.42, 0.020, 0.18, 0.07, 0.12],
    pump: [0.115, -0.34, 0.11, 0.96, -0.24, 0.46, 0.022, 0.20, 0.08, 0.14],
    autoshotgun: [0.115, -0.33, 0.11, 0.95, -0.24, 0.46, 0.022, 0.20, 0.08, 0.14],
    gl: [0.12, -0.38, 0.12, 1.0, -0.22, 0.48, 0.024, 0.22, 0.08, 0.14],
    rpg: [0.14, -0.42, 0.13, 1.08, -0.30, 0.60, 0.030, 0.24, 0.10, 0.18],
    nade: [0.10, -0.30, 0.10, 0.70, -0.15, 0.30, 0.020, 0.15, 0.05, 0.10]
  };

  // вспомогательные буферы и оболочки импульсных анимаций частей
  const _vmKeyOut = [0, 0, 0, 0, 0, 0];
  const _vmBc = [0, 0];
  function vmSub(t, a, b) {
    return Math.max(0, Math.min(1, (t - a) / Math.max(0.0001, b - a)));
  }
  // затвор/болт: мгновенно назад, короткая задержка, возврат
  function vmSlideEnv(u) {
    if (u <= 0 || u >= 1) return 0;
    if (u < 0.2) return vmEaseOut(u / 0.2);
    if (u < 0.36) return 1;
    return 1 - vm01((u - 0.36) / 0.64);
  }
  // помпа: назад — быстро, задержка, вперёд — плавно
  function vmPumpEnv(u) {
    if (u <= 0 || u >= 1) return 0;
    const back = vmEaseOut(Math.min(1, u / 0.3));
    const fw = vm01(Math.max(0, Math.min(1, (u - 0.42) / 0.36)));
    return back * (1 - fw);
  }
  // ручной затвор снайперки: [подъём рукоятки, откат назад]
  function vmBoltCycle(u, out) {
    if (u <= 0 || u >= 1) { out[0] = 0; out[1] = 0; return out; }
    const up = vm01(Math.min(1, u / 0.2));
    const down = 1 - vm01(Math.max(0, (u - 0.82) / 0.18));
    const bk = vm01(Math.max(0, Math.min(1, (u - 0.2) / 0.24)));
    const fw = 1 - vm01(Math.max(0, Math.min(1, (u - 0.62) / 0.2)));
    out[0] = Math.min(up, down);
    out[1] = Math.max(0, Math.min(1, bk * fw));
    return out;
  }
  function vmKeysAt(keys, t, out) {
    let i = 1;
    while (i < keys.length - 1 && t > keys[i][0]) i++;
    const a = keys[i - 1], b = keys[i];
    const u = Math.max(0, Math.min(1, (t - a[0]) / Math.max(0.0001, b[0] - a[0])));
    const e = u * u * (3 - 2 * u);
    for (let k = 0; k < 6; k++) out[k] = a[1][k] + (b[1][k] - a[1][k]) * e;
    return out;
  }

  function startInspect() {
    const p = G.me;
    if (!p || p.dead) return;
    // не накладываем осмотр на доставание/удар — иначе обороты суммируются
    if (G.vmDrawT > 0 || G.vmSwingT > 0) return;
    const dur = vmProfile(p.weapon).inspect;
    G.vmInspectDur = dur;
    G.vmInspectT = dur;
    G.vmInspectKind = p.weapon;
    if (window.Snd && Snd.inspect) Snd.inspect(p.weapon, dur);
  }

  function buildViewmodel() {
    if (G.weaponMesh) {
      G.viewCamera.remove(G.weaponMesh);
      G.weaponMesh.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    }
    const kind = G.me.weapon;
    const skin = Profile.paletteFor(kind);
    const w = Models.buildWeapon(kind, skin, Profile.data.cat);
    const prof = vmProfile(kind);
    const vmt = WEAPONS[kind] && WEAPONS[kind].vm;
    G.vmScale = kind === 'claws' ? 0.8 : (vmt ? vmt.s : 1);
    if (vmt) w.position.set(vmt.x, vmt.y, vmt.z);
    else w.position.set(0.21, -0.18, -0.78);
    if (kind === 'knife') {
      w.position.set(0.19, -0.2, -0.7);
      w.rotation.set(0.02, -0.02, 0.06);
    } else if (kind === 'claws') {
      w.position.set(0.17, -0.16, -0.62);
      w.rotation.set(0.1, 0.05, 0.03);
    } else if (kind === 'karambit') {
      w.position.set(0.17, -0.2, -0.66);
      w.rotation.set(0.02, -0.03, 0.02);
    } else if (kind === 'butterfly') {
      w.position.set(0.185, -0.205, -0.7);
      w.rotation.set(0.03, 0.04, 0.04);
    } else if (kind === 'grenade') {
      w.position.set(0.17, -0.22, -0.58);
    } else {
      w.rotation.set(0.035, 0.13, 0);
    }
    w.scale.setScalar(0.9 * (G.vmScale || 1));
    G.viewCamera.add(w);
    G.weaponMesh = w;
    // у ножей (НОЖ, КЕРАМБИТ, БАБОЧКА) геометрия оружия вынесена в подгруппу
    // weaponPart: вращаем при трюках только её, лапа и предплечье остаются на месте
    G.vmPart = (w.userData && w.userData.weaponPart) || w;
    G.vmBase = w.position.clone();
    const isMelee = !!(WEAPONS[kind] && WEAPONS[kind].melee);
    G.vmBaseRot = isMelee ? w.rotation.clone() : new THREE.Euler(0, -0.02, 0);
    G.vmKind = kind;
    G.vmCls = vmClassOf(kind);
    G.vmMelee = isMelee;
    G.vmSwingDur = prof.swing;
    G.vmSwingT = 0;
    G.vmSwingKind = kind;
    G.vmSwingSide = 1;
    G.vmKick = 0;
    G.vmRecoil = 0; G.vmRecoilV = 0; G.vmRecoilX = 0; G.vmRecoilXV = 0;
    G.vmBob = 0;
    G.vmMoveK = 0; G.vmCrouchK = 0; G.vmAirK = 0;
    G.vmReloadT = 0;
    G.vmInspectT = 0;
    G.vmInspectDur = prof.inspect;
    G.vmInspectKind = kind;
    G.vmDrawKind = kind;
    G.vmDrawT = prof.draw;
    G.vmDrawDur = prof.draw;
    // подвижные части: импульсы затвора/помпы/ручного затвора и барабан
    G.vmActT = 0; G.vmActDur = 0;
    G.vmPumpT = 0; G.vmPumpDur = 0;
    G.vmCyl = 0; G.vmCylTarget = 0;
    G.vmSprintK = 0;
    G.vmLastShot = G.time - 9;
    // бабочка: 0 — рукояти сложены, 1 — раскрыты; автотрюки при простое
    G.vmBfOpen = kind === 'butterfly' ? 0 : 1;
    G.vmNextAutoInspect = G.time + 4 + Math.random() * 2;

    // вспышка
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: Tex.sprite('flash'), blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true, opacity: 0
    }));
    flash.position.copy(w.userData.muzzle);
    flash.scale.setScalar(0.34);
    flash.visible = false;
    w.add(flash);
    G.vmFlash = flash;

    // пул дымков из ствола: короткий шлейф после каждого выстрела
    G.vmSmokes = [];
    for (let i = 0; i < 10; i++) {
      const sm = new THREE.Sprite(new THREE.SpriteMaterial({
        map: Tex.sprite('smoke'), color: 0xd9d2c6, transparent: true, opacity: 0, depthWrite: false
      }));
      sm.visible = false;
      sm.userData.life = 0;
      sm.userData.max = 0.5;
      w.add(sm);
      G.vmSmokes.push(sm);
    }
    G.vmSmokeIdx = 0;
    G.vmAdsK = 0;
  }

  function kickViewmodel(k) {
    G.vmKick = Math.min(2.2, (G.vmKick || 0) + 0.9 * k);
    // пружинная отдача: сильный импульс в скорость, затем возврат с заметным перелётом
    G.vmRecoilV = Math.min(30, (G.vmRecoilV || 0) + 8.2 * k + 0.85);
    G.vmRecoilXV = (G.vmRecoilXV || 0) * 0.35 + (Math.random() - 0.5) * 3.4 * k;
    G.fovKick = Math.min(3.8, (G.fovKick || 0) + 0.46 * k);
    if (G.vmSmokes && G.vmSmokes.length && G.weaponMesh) {
      const mz = G.weaponMesh.userData.muzzle;
      if (mz) {
        const s = G.vmSmokes[G.vmSmokeIdx++ % G.vmSmokes.length];
        s.userData.life = 0.58 + Math.random() * 0.22;
        s.userData.max = s.userData.life;
        s.position.set(mz.x + (Math.random() - 0.5) * 0.018, mz.y + 0.006, mz.z - 0.025);
        s.material.rotation = Math.random() * 6.28;
        s.visible = true;
        s.scale.setScalar(0.05);
      }
    }
    if (G.vmFlash) {
      G.vmFlash.visible = true;
      G.vmFlash.material.opacity = 1;
      G.vmFlash.material.rotation = Math.random() * 6.28;
      G.vmFlash.scale.setScalar(0.4 + Math.random() * 0.24);
      clearTimeout(G.vmFlash._t);
      G.vmFlash._t = setTimeout(function () { if (G.vmFlash) G.vmFlash.visible = false; }, 88);
    }
    if (G.muzzleLight) {
      const o = G.camera.position.clone();
      const d = new THREE.Vector3(0, 0, -1).applyQuaternion(G.camera.quaternion);
      G.muzzleLight.position.copy(o).addScaledVector(d, 1.0);
      G.muzzleLight.position.y -= 0.15;
      G.muzzleLight.intensity = 24;
    }
    // подвижные части: затвор пистолета/рукоятка винтовки дёргаются, помпа качается,
    // ручной затвор снайперки делает полный цикл, барабан проворачивается на 60°
    G.vmLastShot = G.time || 0;
    const cls = G.vmCls || vmClassOf(G.vmKind || (G.me && G.me.weapon));
    const gp = VM_GUN[cls];
    if (gp) {
      if (gp.act === 'slide' || gp.act === 'bolt') {
        G.vmActDur = gp.actDur || 0.18;
        G.vmActT = G.vmActDur;
      } else if (gp.act === 'pump') {
        G.vmPumpDur = gp.actDur || 0.44;
        G.vmPumpT = G.vmPumpDur;
      } else if (gp.act === 'sbolt') {
        G.vmPumpDur = gp.actDur || 0.62;
        G.vmPumpT = G.vmPumpDur;
      } else if (gp.act === 'cyl') {
        G.vmCylTarget = (G.vmCylTarget || 0) + Math.PI / 3;
      }
    }
  }

  // Поза лап для КЛИНКОВ (два мини-ножа) без создания объектов на каждый кадр:
  // применяем правую и левую лапу прямо по переданным скалярам. У клинков нет
  // шарниров-когтей (clawPivots пуст), поэтому ext/spread не используются.
  function applyClawPawPose(paw, ext, spread, ox, oy, oz, rx, ry, rz) {
    if (!paw) return;
    const bp = paw.userData.basePos, br = paw.userData.baseRot;
    paw.position.set(bp.x + ox, bp.y + oy, bp.z + oz);
    paw.rotation.set(br.x + rx, br.y + ry, br.z + rz);
    const pivots = paw.userData.clawPivots || [];
    const e = Math.max(0.08, Math.min(1.32, ext));
    const min1 = Math.min(1, e);
    const sc = 0.2 + 0.8 * Math.min(1.3, e);
    for (let i = 0; i < pivots.length; i++) {
      const pv = pivots[i].pivot;
      const sign = Math.sign(pivots[i].baseY) || (i % 2 ? 1 : -1);
      pv.scale.setScalar(sc);
      pv.rotation.x = pivots[i].baseX + (1 - min1) * 0.95;
      pv.rotation.y = pivots[i].baseY + sign * spread * 0.26 * Math.min(1.15, e);
      pv.rotation.z = pivots[i].baseZ;
    }
  }
  function applyClawVMPose(w, s) {
    const paws = w && w.userData && w.userData.clawPaws;
    if (!paws || !paws.length) return;
    applyClawPawPose(paws[0], s.extR, s.spR, s.oxR || 0, s.oyR || 0, s.ozR || 0, s.rxR || 0, s.ryR || 0, s.rzR || 0);
    if (paws[1]) applyClawPawPose(paws[1], s.extL, s.spL, s.oxL || 0, s.oyL || 0, s.ozL || 0, s.rxL || 0, s.ryL || 0, s.rzL || 0);
  }

  function updateViewmodel(dt) {
    if (!G.weaponMesh) return;
    const p = G.me;
    const kind = G.vmKind || (p && p.weapon) || 'pistol';
    const mesh = G.weaponMesh;
    const step = Math.max(0, Math.min(dt || 0, 0.05));

    // У ножей оружие лежит в отдельной подгруппе (G.vmPart): при трюках вращается
    // только оно, а лапа с предплечьем остаются в корневой группе и не крутятся.
    // Каждый кадр сбрасываем локальную позу подгруппы — анимации ниже задают её заново.
    const part = G.vmPart || mesh;
    const partSep = part !== mesh;
    if (partSep) { part.position.set(0, 0, 0); part.rotation.set(0, 0, 0); }
    const cls = G.vmCls || (G.vmCls = vmClassOf(kind));
    const gp = G.vmMelee ? null : (VM_GUN[cls] || VM_GUN.rifle);
    // подвижные части (затвор, bolt, помпа, барабан, ручной затвор, ракета): каждый кадр
    // возвращаем их в исходную позу, а анимации ниже задают смещение заново
    const acts = mesh.userData && mesh.userData.acts;
    if (acts) {
      for (const akn in acts) {
        const a = acts[akn];
        if (a.userData.homePos) a.position.copy(a.userData.homePos);
        if (a.userData.homeRot) a.rotation.copy(a.userData.homeRot);
        if (akn === 'rload') a.visible = false;
      }
    }
    if (G.vmActT > 0) G.vmActT = Math.max(0, G.vmActT - step);
    if (G.vmPumpT > 0) G.vmPumpT = Math.max(0, G.vmPumpT - step);
    const cylTgt = G.vmCylTarget || 0;
    G.vmCyl = (G.vmCyl || 0) + (cylTgt - (G.vmCyl || 0)) * Math.min(1, 26 * step);
    // накопленные за кадр движения частей (дополняются в блоках ниже)
    let aSlide = 0, aBolt = 0, aPump = 0, aSBoltLift = 0, aSBoltBack = 0, aBrk = 0, aLoad = 0, aLoadVis = false, aCylSpin = 0;
    // импульс от выстрела
    if (gp) {
      if (gp.act === 'slide') {
        if (G.vmActT > 0) aSlide = vmSlideEnv(1 - G.vmActT / Math.max(0.01, G.vmActDur));
      } else if (gp.act === 'bolt') {
        if (G.vmActT > 0) aBolt = vmSlideEnv(1 - G.vmActT / Math.max(0.01, G.vmActDur));
      } else if (gp.act === 'pump') {
        if (G.vmPumpT > 0) aPump = vmPumpEnv(1 - G.vmPumpT / Math.max(0.01, G.vmPumpDur));
      } else if (gp.act === 'sbolt') {
        if (G.vmPumpT > 0) {
          vmBoltCycle(1 - G.vmPumpT / Math.max(0.01, G.vmPumpDur), _vmBc);
          aSBoltLift = _vmBc[0]; aSBoltBack = _vmBc[1];
        }
      }
    }

    // Трюки с вращением (бабочка, керамбит, классический нож и клинки): при простое
    // раз в несколько секунд оружие само показывает оборот — как в Standoff 2. После
    // движения, удара или осмотра пауза не меньше 1.8 с, чтобы трюк не мешал бою.
    if ((kind === 'butterfly' || kind === 'karambit' || kind === 'knife' || kind === 'claws') && p && !p.dead && G.state === 'play' && !G.paused) {
      if (G.vmInspectT > 0 || G.vmSwingT > 0 || G.vmDrawT > 0) {
        G.vmNextAutoInspect = Math.max(G.vmNextAutoInspect || 0, G.time + 1.8);
      } else if ((p.speed2d || 0) > 0.7) {
        G.vmNextAutoInspect = Math.max(G.vmNextAutoInspect || 0, G.time + 1.8);
      } else if (G.time >= (G.vmNextAutoInspect || 0)) {
        startInspect();
        G.vmNextAutoInspect = G.time + 7 + Math.random() * 3.5;
      }
    }

    // ---- пружинная отдача: импульс → плавный возврат с лёгким перелётом ----
    const sub = Math.max(1, Math.ceil(step / 0.016));
    const h = step / sub;
    for (let i = 0; i < sub; i++) {
      const ar = -210 * (G.vmRecoil || 0) - 17 * (G.vmRecoilV || 0);
      G.vmRecoilV = (G.vmRecoilV || 0) + ar * h;
      G.vmRecoil = (G.vmRecoil || 0) + G.vmRecoilV * h;
      const ax = -180 * (G.vmRecoilX || 0) - 14 * (G.vmRecoilXV || 0);
      G.vmRecoilXV = (G.vmRecoilXV || 0) + ax * h;
      G.vmRecoilX = (G.vmRecoilX || 0) + G.vmRecoilXV * h;
    }
    if (Math.abs(G.vmRecoil) < 0.0004 && Math.abs(G.vmRecoilV) < 0.001) { G.vmRecoil = 0; G.vmRecoilV = 0; }
    if (Math.abs(G.vmRecoilX) < 0.0004 && Math.abs(G.vmRecoilXV) < 0.001) { G.vmRecoilX = 0; G.vmRecoilXV = 0; }
    const kick = Math.max(-0.5, Math.min(2.2, G.vmRecoil || 0));
    const kickX = Math.max(-1.8, Math.min(1.8, G.vmRecoilX || 0));
    // класс оружия задаёт силу отдачи во viewmodel (пистолет лёгкий, пулемёт и снайперка тяжёлые)
    const recB = gp ? gp.recBack : 1;
    const recR = gp ? gp.recRot : 1;
    const recS = gp ? gp.recSide : 1;

    // ---- движение, дыхание, присед, воздух ----
    const moving = Math.min(1, (p.speed2d || 0) / 5.35);
    G.vmMoveK = (G.vmMoveK || 0) + (moving - (G.vmMoveK || 0)) * Math.min(1, 9 * step);
    const moveK = G.vmMoveK || 0;
    const onGround = p.onGround !== false;
    G.vmBob += step * (5.8 + moveK * 11.5);
    const ph = G.vmBob;
    const gait = moveK * (onGround ? 1 : 0.2);
    const bobX = Math.sin(ph) * 0.019 * gait;
    const bobY = (Math.sin(ph * 2) * 0.0085 + Math.abs(Math.sin(ph)) * 0.0045) * gait;
    const bobZ = Math.sin(ph * 2) * 0.007 * gait;
    const bobRoll = Math.sin(ph) * 0.05 * gait;
    const bobPitch = Math.cos(ph * 2) * 0.022 * gait;

    G.vmAirK = (G.vmAirK || 0) + ((onGround ? 0 : 1) - (G.vmAirK || 0)) * Math.min(1, 10 * step);
    const airK = G.vmAirK || 0;
    const vy = (p.vel && p.vel.y) || 0;
    const airLag = airK * Math.max(-0.06, Math.min(0.06, vy * 0.009));
    G.vmCrouchK = (G.vmCrouchK || 0) + ((p.crouchAmt || 0) - (G.vmCrouchK || 0)) * Math.min(1, 12 * step);
    const crouchK = G.vmCrouchK || 0;

    // инерция обзора: оружие отстаёт при повороте камеры и мягко догоняет
    const dyaw = p.yaw - (G._vmPrevYaw === undefined ? p.yaw : G._vmPrevYaw);
    const dpitch = p.pitch - (G._vmPrevPitch === undefined ? p.pitch : G._vmPrevPitch);
    G._vmPrevYaw = p.yaw; G._vmPrevPitch = p.pitch;
    const lk = 1 - Math.exp(-12 * step);
    G.vmLookX = (G.vmLookX || 0) + (Math.max(-1, Math.min(1, -dyaw * 11)) - (G.vmLookX || 0)) * lk;
    G.vmLookY = (G.vmLookY || 0) + (Math.max(-1, Math.min(1, -dpitch * 11)) - (G.vmLookY || 0)) * lk;
    const lx = G.vmLookX || 0, ly = G.vmLookY || 0;

    const aimT = (aiming() && !G.vmMelee) ? 1 : 0;
    G.vmAdsK = (G.vmAdsK || 0) + (aimT - (G.vmAdsK || 0)) * Math.min(1, (aimT ? 14 : 12) * step);
    const aimK = G.vmAdsK || 0;
    const landDip = Math.min(0.14, (G.landKick || 0) * 1.15);

    const aspect = G.camera.aspect || 1.7;
    const port = Math.min(1, aspect / 1.75);
    const sc = (0.82 + 0.18 * port) * (1 - aimK * 0.06) * (G.vmScale || 1);
    mesh.scale.setScalar(sc);

    const baseX = G.vmBase.x - aimK * 0.185 - (1 - port) * 0.155 - crouchK * 0.018;
    const baseY = G.vmBase.y + aimK * 0.082;
    const baseZ = G.vmBase.z + aimK * 0.12 + (1 - port) * 0.2;
    const br = G.vmBaseRot || { x: 0, y: -0.02, z: 0 };
    mesh.position.set(
      baseX + bobX - kick * recB * 0.03 + airK * 0.022 + lx * 0.042,
      baseY + bobY - kick * recB * 0.022 + airLag - landDip - crouchK * 0.05
        + ly * 0.03 + Math.sin(G.time * 2.0) * 0.0055 * (1 - aimK * 0.4),
      baseZ + kick * recB * 0.09 + airLag * 0.55 + bobZ
    );
    mesh.rotation.set(
      br.x + kick * recR * 0.66 + airK * 0.15 + landDip * 1.5 + ly * 0.085 + crouchK * 0.11 + bobPitch,
      br.y + bobX * 1.1 + lx * 0.1 + kickX * recS * 0.24,
      br.z + kickX * recS * 0.65 + bobRoll + lx * 0.085 + crouchK * 0.085
    );

    // ---- бег (спринт): оружие опускается и заваливается внутрь, как в Standoff 2 ----
    // порог 0.48 от беговой скорости: тяжёлое оружие (базука, moveMul 0.55) тоже
    // опускается при беге, а присед (2.35 м/с) — ещё нет
    const sprintWant = (cls !== 'nade' && moving > 0.48 && onGround && !aiming() && p.reloading <= 0
      && (G.vmDrawT || 0) <= 0 && (G.vmInspectT || 0) <= 0 && (G.vmSwingT || 0) <= 0
      && (G.time - (G.vmLastShot || -9)) > 0.3) ? 1 : 0;
    G.vmSprintK = (G.vmSprintK || 0) + (sprintWant - (G.vmSprintK || 0)) * Math.min(1, (sprintWant ? 7 : 10) * step);
    const sprK = G.vmSprintK || 0;
    if (sprK > 0.001) {
      if (G.vmMelee) {
        mesh.position.x += 0.015 * sprK;
        mesh.position.y += -0.03 * sprK;
        mesh.rotation.x += -0.10 * sprK;
        mesh.rotation.y += 0.16 * sprK;
        mesh.rotation.z += 0.07 * sprK;
      } else {
        mesh.position.x += 0.03 * sprK;
        mesh.position.y += -0.062 * sprK + Math.sin(ph) * 0.012 * sprK * gait;
        mesh.position.z += 0.035 * sprK;
        mesh.rotation.x += -0.24 * sprK + Math.sin(ph * 2) * 0.03 * sprK * gait;
        mesh.rotation.y += 0.42 * sprK;
        mesh.rotation.z += 0.16 * sprK + Math.sin(ph) * 0.03 * sprK * gait;
      }
    }

    // дымок из ствола после выстрела (живёт в системе координат оружия)
    if (G.vmSmokes) {
      for (let i = 0; i < G.vmSmokes.length; i++) {
        const sm = G.vmSmokes[i];
        if (sm.userData.life <= 0) continue;
        sm.userData.life -= step;
        if (sm.userData.life <= 0) { sm.visible = false; sm.material.opacity = 0; continue; }
        const sk = 1 - sm.userData.life / sm.userData.max;
        sm.material.opacity = Math.sin(Math.PI * Math.min(1, sk * 1.15)) * 0.5;
        sm.scale.setScalar(0.05 + sk * 0.26);
        sm.position.z -= step * 0.18;
        sm.position.y += step * 0.085;
      }
    }

    // ---- перезарядка: у каждого класса оружия своя хореография ----
    if (!G.vmMelee && p.reloading > 0) {
      const w = currentWeapon();
      const t = Math.max(0, Math.min(1, 1 - p.reloading / Math.max(0.01, w.reload)));
      const rkeys = VM_RELOAD_KEYS[cls] || VM_RELOAD_KEYS.rifle;
      vmKeysAt(rkeys, t, _vmKeyOut);
      mesh.position.x += _vmKeyOut[0];
      mesh.position.y += _vmKeyOut[1];
      mesh.position.z += _vmKeyOut[2];
      mesh.rotation.x += _vmKeyOut[3];
      mesh.rotation.y += _vmKeyOut[4];
      mesh.rotation.z += _vmKeyOut[5];
      // подвижные части в перезарядке
      if (cls === 'pistol') {
        // досылание затвора после установки магазина
        const u = vmSub(t, 0.64, 0.86);
        if (u > 0 && u < 1) aSlide = Math.max(aSlide, vmSlideEnv(u));
      } else if (cls === 'revolver') {
        aCylSpin += vm01(vmSub(t, 0.16, 0.62)) * Math.PI * 4;
      } else if (cls === 'gl') {
        aCylSpin += vm01(vmSub(t, 0.18, 0.62)) * Math.PI * 2;
        // граната в барабан: выезжает из ствола и уходит внутрь
        const vis = t > 0.14 && t < 0.66;
        aLoadVis = vis;
        if (vis) aLoad = vm01(vmSub(t, 0.2, 0.56));
      } else if (cls === 'boltsniper') {
        const u = vmSub(t, 0.56, 0.9);
        if (u > 0 && u < 1) {
          vmBoltCycle(u, _vmBc);
          aSBoltLift = Math.max(aSBoltLift, _vmBc[0]);
          aSBoltBack = Math.max(aSBoltBack, _vmBc[1]);
        }
      } else if (cls === 'pump') {
        const u = vmSub(t, 0.72, 0.94);
        if (u > 0 && u < 1) aPump = Math.max(aPump, vmPumpEnv(u));
      } else if (cls === 'double') {
        const u = vmSub(t, 0.2, 0.7);
        if (u > 0 && u < 1) {
          const open = vm01(Math.min(1, u / 0.28));
          const shut = vm01(Math.max(0, (u - 0.76) / 0.24));
          aBrk = Math.max(aBrk, open * (1 - shut));
        }
      } else if (cls === 'rpg') {
        const vis = t > 0.16 && t < 0.7;
        aLoadVis = vis;
        if (vis) aLoad = vm01(vmSub(t, 0.22, 0.56));
      } else if (gp && (gp.act === 'bolt' || gp.act === 'slide')) {
        // передёргивание затвора/рукоятки в конце перезарядки
        const u = vmSub(t, 0.64, 0.84);
        if (u > 0 && u < 1) {
          const strong = (cls === 'ak' || cls === 'lmg' || cls === 'bullpup' || cls === 'smg');
          const v = vmSlideEnv(u) * (strong ? 1 : 0.75);
          if (gp.act === 'slide') aSlide = Math.max(aSlide, v); else aBolt = Math.max(aBolt, v);
        }
      }
    }

    // ---- граната: замах, нарастающая дрожь и импульс перед броском ----
    if (kind === 'grenade' && G.nadeCharge >= 0) {
      const ck = Math.max(0, Math.min(1, G.nadeCharge / NADE_CHARGE_MAX));
      const e = ck * ck * (3 - 2 * ck);
      const tremor = Math.sin(G.time * (18 + 12 * ck)) * 0.0045 * e;
      mesh.position.x += 0.048 * e + tremor;
      mesh.position.y += -0.068 * e + Math.sin(G.time * 2.4) * 0.01 * (0.4 + e);
      mesh.position.z += 0.145 * e;
      mesh.rotation.x += -0.56 * e;
      mesh.rotation.y += 0.32 * e;
      mesh.rotation.z += 0.42 * e + tremor * 3;
    }

    // ---- состояния когтей (раскрытие/втягивание/локальные движения лап) ----
    const clawIdle = Math.sin(G.time * 1.7);
    let clawExtR = 1, clawExtL = 1;
    let clawSpR = 0.05 + 0.03 * clawIdle, clawSpL = 0.05 + 0.03 * Math.sin(G.time * 1.7 + 0.6);
    const clawCurlR = 0, clawCurlL = 0;
    // позы лап — плоские скаляры: без аллокации двух объектов на каждый кадр
    let prx = 0, pry = 0, prz = 0, prrx = 0, prry = 0, prrz = 0;
    let plx = 0, ply = 0, plz = 0, plrx = 0, plry = 0, plrz = 0;

    // ---- доставание: у каждого типа своя пластика ----
    if (G.vmDrawT > 0) {
      const dd = G.vmDrawDur || 0.3;
      G.vmDrawT = Math.max(0, G.vmDrawT - step);
      const t = Math.max(0, Math.min(1, 1 - G.vmDrawT / dd));
      const rise = 1 - vmEaseOut(Math.min(1, t / 0.74));
      const settle = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.68) / 0.32)));
      if (kind === 'karambit') {
        // керамбит: рука взлетает снизу-справа, сам клинок прокручивается вокруг кольца на пальце
        const spin = vmEaseOut(Math.max(0, Math.min(1, (t - 0.08) / 0.62))) * Math.PI * 2;
        mesh.position.x += 0.11 * rise;
        mesh.position.y += -0.33 * rise;
        mesh.position.z += 0.11 * rise;
        mesh.rotation.x += 0.85 * rise;
        mesh.rotation.y += 0.3 * settle;
        mesh.rotation.z += 0.46 * rise - 0.2 * settle;
        if (partSep) {
          part.rotation.z += spin;
          // прокрутка вокруг центра кольца (0.012, -0.036), а не вокруг оси рукояти
          part.position.x += 0.012 * (1 - Math.cos(spin)) - 0.036 * Math.sin(spin);
          part.position.y += -0.036 * (1 - Math.cos(spin)) - 0.012 * Math.sin(spin);
          part.rotation.x += 0.10 * Math.sin(spin * 0.5) * rise;
        }
      } else if (kind === 'butterfly') {
        // бабочка: рука выносит нож снизу, сам нож делает оборот и с щелчком раскрывает рукояти
        const spin = vmEaseOut(Math.max(0, Math.min(1, (t - 0.04) / 0.66))) * Math.PI * 2;
        const oE = Math.max(0, Math.min(1, (t - 0.18) / 0.5));
        G.vmBfOpen = Math.max(0, Math.min(1.12, vmBackOut(oE, 1.7)));
        mesh.position.x += 0.1 * rise;
        mesh.position.y += -0.31 * rise + 0.012 * settle;
        mesh.position.z += 0.11 * rise;
        mesh.rotation.x += 0.78 * rise;
        mesh.rotation.y += 0.24 * settle;
        mesh.rotation.z += 0.38 * rise + 0.12 * settle;
        if (partSep) {
          // горизонтальный оборот вокруг центра рукояти (0, 0, 0.15)
          const bfPivD = 0.15;
          part.rotation.y += spin;
          part.rotation.x += -0.16 * Math.sin(spin * 0.5);
          part.position.x += -bfPivD * Math.sin(spin);
          part.position.z += bfPivD * (1 - Math.cos(spin));
        }
      } else if (kind === 'claws') {
        // клинки: обе лапы взлетают снизу, клинки проворачиваются на кистях
        const spinR = vmEaseOut(Math.max(0, Math.min(1, (t - 0.05) / 0.68))) * Math.PI * 2;
        const spinL = vmEaseOut(Math.max(0, Math.min(1, (t - 0.15) / 0.68))) * Math.PI * 2;
        mesh.position.x += 0.095 * rise;
        mesh.position.y += -0.32 * rise;
        mesh.position.z += 0.12 * rise;
        mesh.rotation.x += 0.8 * rise;
        mesh.rotation.z += 0.36 * rise;
        pry += -0.02 * rise; ply += -0.015 * rise;
        // правая лапа проворачивает клинок на 360°, левая — чуть позже в обратную сторону
        prrz += spinR;
        plrz -= spinL;
        prry += -0.12 * Math.sin(spinR) * rise;
        plry += 0.12 * Math.sin(spinL) * rise;
      } else if (kind === 'knife') {
        // классический нож: рука поднимает его снизу, клинок прокручивается на кисти
        const flip = vmEaseOut(Math.max(0, Math.min(1, (t - 0.02) / 0.82))) * Math.PI * 2;
        mesh.position.x += 0.085 * rise;
        mesh.position.y += -0.28 * rise;
        mesh.position.z += 0.11 * rise;
        mesh.rotation.x += 0.9 * rise;
        mesh.rotation.z += 0.45 * rise;
        mesh.rotation.y += 0.3 * settle;
        if (partSep) {
          const kPivD = 0.1;
          part.rotation.y += flip;
          part.position.x += -kPivD * Math.sin(flip);
          part.position.z += kPivD * (1 - Math.cos(flip));
        }
      } else {
        // ---- доставание огнестрела: у каждого класса свой подъём и «щелчок» ----
        const dr = VM_DRAW[cls] || VM_DRAW.pistol;
        mesh.position.x += dr[0] * rise;
        mesh.position.y += dr[1] * rise + dr[6] * settle;
        mesh.position.z += dr[2] * rise;
        mesh.rotation.x += dr[3] * rise - dr[7] * settle;
        mesh.rotation.y += dr[4] * rise + dr[8] * settle;
        mesh.rotation.z += dr[5] * rise + dr[9] * settle;
        if (cls === 'pistol') {
          const u = vmSub(t, 0.46, 0.72);
          if (u > 0 && u < 1) aSlide = Math.max(aSlide, vmSlideEnv(u));
        } else if (cls === 'ak' || cls === 'lmg' || cls === 'bullpup' || cls === 'smg') {
          const u = vmSub(t, 0.48, 0.82);
          if (u > 0 && u < 1) aBolt = Math.max(aBolt, vmSlideEnv(u));
        } else if (cls === 'm4' || cls === 'semisniper' || cls === 'autoshotgun' || cls === 'rifle') {
          const u = vmSub(t, 0.52, 0.78);
          if (u > 0 && u < 1) aBolt = Math.max(aBolt, vmSlideEnv(u) * 0.85);
        } else if (cls === 'revolver' || cls === 'gl') {
          aCylSpin += vm01(vmSub(t, 0.12, 0.72)) * Math.PI * 2;
        } else if (cls === 'boltsniper') {
          const u = vmSub(t, 0.36, 0.82);
          if (u > 0 && u < 1) {
            vmBoltCycle(u, _vmBc);
            aSBoltLift = Math.max(aSBoltLift, _vmBc[0]);
            aSBoltBack = Math.max(aSBoltBack, _vmBc[1]);
          }
        } else if (cls === 'pump') {
          const u = vmSub(t, 0.42, 0.78);
          if (u > 0 && u < 1) aPump = Math.max(aPump, vmPumpEnv(u));
        }
      }
    }

    // ---- осмотр: у ножей, клинков и когтей свои показы ----
    if (G.vmInspectT > 0) {
      const dur = G.vmInspectDur || VM_INSPECT_DUR;
      G.vmInspectT = Math.max(0, G.vmInspectT - step);
      const t = Math.max(0, Math.min(1, 1 - G.vmInspectT / dur));
      if (G.vmMelee) {
        const li = vm01(t / 0.16), lo = vm01((1 - t) / 0.22);
        const lift = li * lo;
        if (kind === 'claws') {
          // клинки: обе лапы приподнимаются и крутят клинки в разные стороны
          const spR = Math.max(0, Math.min(1, (t - 0.08) / 0.52));
          const spinR = vm01(spR) * Math.PI * 4;
          const spL = Math.max(0, Math.min(1, (t - 0.16) / 0.52));
          const spinL = vm01(spL) * Math.PI * 4;
          const hold = (t > 0.64 && t < 0.82) ? Math.sin((t - 0.64) / 0.18 * Math.PI) : 0;
          const sway = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.08) / 0.84)));
          mesh.position.x += 0.03 * lift + 0.008 * sway;
          mesh.position.y += 0.07 * lift + 0.012 * sway + 0.012 * hold;
          mesh.position.z += 0.03 * lift;
          mesh.rotation.x += 0.1 * lift + 0.12 * hold;
          mesh.rotation.y += 0.1 * sway * lift;
          prx += 0.02 * lift; plx += -0.02 * lift;
          pry += 0.03 * lift + 0.02 * hold; ply += 0.03 * lift + 0.02 * hold;
          prry += -0.3 * lift - 0.25 * hold + 0.12 * sway;
          plry += 0.3 * lift + 0.25 * hold - 0.12 * sway;
          prrx += 0.16 * Math.sin(spinR) * lift; plrx -= 0.16 * Math.sin(spinL) * lift;
          prrz += spinR; plrz -= spinL;
        } else if (kind === 'butterfly') {
          // бабочка: подброс, два оборота вокруг кисти, затем прокат по пальцам — лапа остаётся на месте
          const sp01 = Math.max(0, Math.min(1, (t - 0.1) / 0.44));
          const ax = vm01(sp01) * Math.PI * 4;
          const sp02 = Math.max(0, Math.min(1, (t - 0.6) / 0.24));
          const ay = vm01(sp02) * Math.PI * 2;
          const hold = (t > 0.66 && t < 0.84) ? Math.sin((t - 0.66) / 0.18 * Math.PI) : 0;
          const sway = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.08) / 0.84)));
          const flap = Math.sin(Math.PI * sp01);
          const flap2 = Math.sin(Math.PI * sp02);
          const back = vm01((t - 0.86) / 0.14);
          G.vmBfOpen = Math.max(0.25, 1 - (0.5 * flap + 0.35 * flap2) * (1 - back));
          // кисть слегка приподнимает и ведёт нож, но не вращается
          mesh.position.x += 0.045 * lift + 0.012 * sway;
          mesh.position.y += 0.08 * lift + 0.02 * sway + 0.022 * hold;
          mesh.position.z += 0.035 * lift;
          mesh.rotation.x += 0.16 * lift + 0.2 * hold - 0.08 * sway;
          mesh.rotation.y += -0.25 * lift - 0.3 * hold + 0.1 * sway;
          mesh.rotation.z += 0.2 * lift + 0.15 * hold;
          if (partSep) {
            // вращается только нож: оборот вокруг оси X, затем прокат вокруг оси Y
            // вокруг центра рукояти (0, 0, bfPiv) с компенсацией смещения pivot-точки
            const bfPiv = (mesh.userData.butterfly && mesh.userData.butterfly.pivotZ) || 0.15;
            const cax = Math.cos(ax), sax = Math.sin(ax), cay = Math.cos(ay), say = Math.sin(ay);
            part.rotation.x += ax + 0.1 * hold;
            part.rotation.y += ay - 0.15 * hold;
            part.rotation.z += 0.12 * sway;
            part.position.x += -bfPiv * cax * say;
            part.position.y += bfPiv * sax;
            part.position.z += bfPiv * (1 - cax * cay);
          }
        } else if (kind === 'karambit') {
          // керамбит: двойной оборот вокруг кольца на пальце, хват-пауза; крутится только нож
          const sp = Math.max(0, Math.min(1, (t - 0.1) / 0.56));
          const spin = vmEaseOut(sp) * Math.PI * 4;
          const hold = (t > 0.68 && t < 0.84) ? Math.sin((t - 0.68) / 0.16 * Math.PI) : 0;
          const sway = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.12) / 0.74)));
          mesh.position.x += 0.045 * lift + 0.012 * sway;
          mesh.position.y += 0.075 * lift + 0.018 * sway + 0.014 * hold;
          mesh.position.z += 0.03 * lift;
          mesh.rotation.x += 0.18 * lift + 0.26 * hold - 0.08 * sway;
          mesh.rotation.y += -0.22 * lift - 0.3 * hold + 0.1 * sway;
          mesh.rotation.z += 0.2 * lift + 0.14 * hold + 0.06 * sway;
          if (partSep) {
            part.rotation.z += spin + (0.35 * hold + 0.16 * sway) * lift;
            part.rotation.y += -0.32 * lift - 0.28 * hold + 0.12 * sway;
            part.rotation.x += 0.16 * Math.sin(spin) * lift + 0.16 * hold;
            // оборот идёт вокруг центра кольца (0.012, -0.036) — кольцо остаётся на пальце
            part.position.x += 0.012 * (1 - Math.cos(spin)) - 0.036 * Math.sin(spin);
            part.position.y += -0.036 * (1 - Math.cos(spin)) - 0.012 * Math.sin(spin);
          }
        } else {
          // классический нож: показ с двумя оборотами вокруг рукояти и хват-паузой
          const sp = Math.max(0, Math.min(1, (t - 0.12) / 0.52));
          const spin = vm01(sp) * Math.PI * 4;
          const hold = (t > 0.66 && t < 0.84) ? Math.sin((t - 0.66) / 0.18 * Math.PI) : 0;
          const sway = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.12) / 0.76)));
          mesh.position.x += 0.045 * lift + 0.012 * sway;
          mesh.position.y += 0.08 * lift + 0.018 * sway + 0.016 * hold;
          mesh.position.z += 0.032 * lift;
          mesh.rotation.x += 0.16 * lift + 0.22 * hold - 0.08 * sway;
          mesh.rotation.y += -0.26 * lift - 0.28 * hold + 0.1 * sway;
          mesh.rotation.z += 0.18 * lift + 0.12 * hold + 0.06 * sway;
          if (partSep) {
            const kPiv = 0.1;
            part.rotation.y += spin + 0.18 * Math.sin(spin * 0.5) * lift;
            part.rotation.x += 0.14 * lift + 0.24 * hold - 0.08 * sway;
            part.position.x += -kPiv * Math.sin(spin);
            part.position.z += kPiv * (1 - Math.cos(spin));
          }
        }
      } else {
        // ---- осмотр огнестрела: свой показ у каждого класса ----
        const ikeys = VM_INSPECT_KEYS[cls] || VM_INSPECT_RIFLE_KEYS;
        vmKeysAt(ikeys, t, _vmKeyOut);
        const sway = Math.sin(Math.PI * t) * Math.sin(t * Math.PI * 3);
        mesh.position.x += _vmKeyOut[0] + sway * 0.012;
        mesh.position.y += _vmKeyOut[1] + Math.sin(Math.PI * t * 2) * 0.008;
        mesh.position.z += _vmKeyOut[2];
        mesh.rotation.x += _vmKeyOut[3] + sway * 0.05;
        mesh.rotation.y += _vmKeyOut[4] + sway * 0.22;
        mesh.rotation.z += _vmKeyOut[5] + sway * 0.14;
        if (cls === 'pistol') {
          const u = vmSub(t, 0.6, 0.8);
          if (u > 0 && u < 1) aSlide = Math.max(aSlide, vmSlideEnv(u));
        } else if (cls === 'revolver' || cls === 'gl') {
          aCylSpin += vm01(vmSub(t, 0.16, 0.66)) * Math.PI * 2;
        } else if (cls === 'boltsniper') {
          const u = vmSub(t, 0.56, 0.9);
          if (u > 0 && u < 1) {
            vmBoltCycle(u, _vmBc);
            aSBoltLift = Math.max(aSBoltLift, _vmBc[0]);
            aSBoltBack = Math.max(aSBoltBack, _vmBc[1]);
          }
        } else if (cls === 'pump') {
          const u = vmSub(t, 0.46, 0.8);
          if (u > 0 && u < 1) aPump = Math.max(aPump, vmPumpEnv(u));
        } else if (cls === 'double') {
          const u = vmSub(t, 0.28, 0.66);
          if (u > 0 && u < 1) {
            const open = vm01(Math.min(1, u / 0.3));
            const shut = vm01(Math.max(0, (u - 0.72) / 0.28));
            aBrk = Math.max(aBrk, open * (1 - shut) * 0.75);
          }
        } else if (cls === 'ak' || cls === 'lmg' || cls === 'bullpup' || cls === 'smg') {
          const u = vmSub(t, 0.62, 0.82);
          if (u > 0 && u < 1) aBolt = Math.max(aBolt, vmSlideEnv(u));
        } else if (cls === 'm4' || cls === 'semisniper' || cls === 'autoshotgun' || cls === 'rifle') {
          const u = vmSub(t, 0.62, 0.8);
          if (u > 0 && u < 1) aBolt = Math.max(aBolt, vmSlideEnv(u) * 0.8);
        }
      }
    }

    // ---- удары ближнего боя: у ножа, клинков, керамбита и бабочки своя пластика ----
    if (G.vmMelee && G.vmSwingT > 0) {
      G.vmSwingT = Math.max(0, G.vmSwingT - step);
      const dur = G.vmSwingDur || 0.36;
      const t = Math.max(0, Math.min(1, 1 - G.vmSwingT / dur));
      const side = G.vmSwingSide || 1;
      if (kind === 'claws') {
        // клинки: быстрый чередующийся порез — ведущая лапа рубит, вторая доворачивает;
        // в доводке ведущий клинок проворачивается вокруг кисти на 360°
        const windT = 0.16, strikeT = 0.22, recT = 0.62;
        const wind = vm01(t / windT);
        const strike = vmEaseOut((t - windT) / strikeT);
        const rec = vm01((t - recT) / (1 - recT));
        const env = (t < windT ? wind : 1) * (1 - rec);
        const blend = t < windT ? 0 : strike;
        const wx = 0.05 * side, wy = 0.05, wz = 0.04, wrx = 0.3, wry = -0.35 * side, wrz = 0.36 * side;
        const sx = -0.08 * side, sy = -0.05, sz = -0.14, srx = -0.32, sry = 0.45 * side, srz = -0.78 * side;
        mesh.position.x += env * (wx * (1 - blend) + sx * blend) + 0.02 * side * env * blend;
        mesh.position.y += env * (wy * (1 - blend) + sy * blend);
        mesh.position.z += env * (wz * (1 - blend) + sz * blend);
        mesh.rotation.x += env * (wrx * (1 - blend) + srx * blend);
        mesh.rotation.y += env * (wry * (1 - blend) + sry * blend);
        mesh.rotation.z += env * (wrz * (1 - blend) + srz * blend);
        // ведущая лапа — порез, вторая — короткий контрвыпад
        const lx = env * (-0.1 * side * blend);
        const ly = env * (0.03 * blend + 0.02 * (1 - blend));
        const lz = env * (-0.075 * blend);
        const lrz = env * (-0.58 * side * blend);
        const lrx = env * (-0.3 * blend);
        const tx = env * (0.035 * side * blend);
        const ty = env * (0.015 * (1 - blend) - 0.02 * blend);
        const tz = env * (-0.03 * blend);
        const trz = env * (0.3 * side * blend);
        const spin = vm01(Math.max(0, Math.min(1, (t - 0.48) / 0.52))) * Math.PI * 2;
        if (side > 0) {
          prx += lx; pry += ly; prz += lz; prrz += lrz + spin; prrx += lrx;
          plx += tx; ply += ty; plz += tz; plrz += trz;
        } else {
          plx += lx; ply += ly; plz += lz; plrz += lrz - spin; plrx += lrx;
          prx += tx; pry += ty; prz += tz; prrz += trz;
        }
      } else if (kind === 'karambit') {
        const windT = 0.2, strikeT = 0.27, recT = 0.66;
        const wind = vm01(t / windT);
        const strike = vmEaseOut((t - windT) / strikeT);
        const rec = vm01((t - recT) / (1 - recT));
        const env = (t < windT ? wind : 1) * (1 - rec);
        const blend = t < windT ? 0 : strike;
        const wx = 0.075 * side, wy = 0.065, wz = 0.045, wrx = 0.46, wry = -0.72 * side, wrz = 0.7 * side;
        const sx = -0.22 * side, sy = -0.055, sz = -0.22, srx = -0.55, sry = 1.75 * side, srz = -1.5 * side;
        mesh.position.x += env * (wx * (1 - blend) + sx * blend);
        mesh.position.y += env * (wy * (1 - blend) + sy * blend);
        mesh.position.z += env * (wz * (1 - blend) + sz * blend);
        mesh.rotation.x += env * (wrx * (1 - blend) + srx * blend);
        mesh.rotation.y += env * (wry * (1 - blend) + sry * blend);
        mesh.rotation.z += env * (wrz * (1 - blend) + srz * blend);
        const hook = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.16) / 0.62)));
        mesh.rotation.z += side * 0.8 * hook;
        mesh.rotation.x += 0.26 * hook;
        mesh.position.y += 0.045 * hook;
        if (partSep) {
          // в доводке клинок делает оборот вокруг кольца на пальце — как в Standoff 2
          const ang = side * vm01(Math.max(0, Math.min(1, (t - 0.46) / 0.54))) * Math.PI * 2;
          part.rotation.z += ang;
          part.position.x += 0.012 * (1 - Math.cos(ang)) - 0.036 * Math.sin(ang);
          part.position.y += -0.036 * (1 - Math.cos(ang)) - 0.012 * Math.sin(ang);
        }
      } else if (kind === 'butterfly') {
        // бабочка: быстрый диагональный порез с перебросом в кисти после удара
        const windT = 0.16, strikeT = 0.22, recT = 0.62;
        const wind = vm01(t / windT);
        const strike = vmEaseOut((t - windT) / strikeT);
        const rec = vm01((t - recT) / (1 - recT));
        const env = (t < windT ? wind : 1) * (1 - rec);
        const blend = t < windT ? 0 : strike;
        const wx = 0.085 * side, wy = 0.07, wz = 0.045, wrx = 0.44, wry = -0.72 * side, wrz = 0.58 * side;
        const sx = -0.21 * side, sy = -0.055, sz = -0.22, srx = -0.48, sry = 1.65 * side, srz = -1.32 * side;
        mesh.position.x += env * (wx * (1 - blend) + sx * blend);
        mesh.position.y += env * (wy * (1 - blend) + sy * blend);
        mesh.position.z += env * (wz * (1 - blend) + sz * blend);
        mesh.rotation.x += env * (wrx * (1 - blend) + srx * blend);
        mesh.rotation.y += env * (wry * (1 - blend) + sry * blend);
        mesh.rotation.z += env * (wrz * (1 - blend) + srz * blend);
        const flick = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.5) / 0.5)));
        mesh.position.y += 0.02 * flick;
        if (partSep) {
          // в доводке нож перекидывается в кисти: оборот вокруг рукояти + флик клинком
          const ang = side * vm01(Math.max(0, Math.min(1, (t - 0.42) / 0.58))) * Math.PI * 2;
          part.rotation.y += ang;
          part.rotation.x += side * 1.15 * flick;
          part.position.x += -0.15 * Math.sin(ang);
          part.position.z += 0.15 * (1 - Math.cos(ang));
        }
      } else {
        const windT = 0.2, strikeT = 0.25, recT = 0.68;
        const wind = vm01(t / windT);
        const strike = vmEaseOut((t - windT) / strikeT);
        const rec = vm01((t - recT) / (1 - recT));
        const env = (t < windT ? wind : 1) * (1 - rec);
        const blend = t < windT ? 0 : strike;
        const wx = 0.065 * side, wy = 0.06, wz = 0.04, wrx = 0.32, wry = -0.58 * side, wrz = 0.45 * side;
        const sx = -0.19 * side, sy = -0.065, sz = -0.21, srx = -0.42, sry = 1.45 * side, srz = -1.22 * side;
        mesh.position.x += env * (wx * (1 - blend) + sx * blend);
        mesh.position.y += env * (wy * (1 - blend) + sy * blend);
        mesh.position.z += env * (wz * (1 - blend) + sz * blend);
        mesh.rotation.x += env * (wrx * (1 - blend) + srx * blend);
        mesh.rotation.y += env * (wry * (1 - blend) + sry * blend);
        mesh.rotation.z += env * (wrz * (1 - blend) + srz * blend);
        if (partSep) {
          // лёгкий перехват клинка в доводке (к концу удара возвращается в ноль)
          const kFlick = side * 0.85 * Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.45) / 0.55)));
          part.rotation.y += kFlick;
          part.position.x += -0.1 * Math.sin(kFlick);
          part.position.z += 0.1 * (1 - Math.cos(kFlick));
        }
      }
    }

    // ---- бабочка: рукояти раскрываются/складываются по vmBfOpen ----
    if (kind === 'butterfly') {
      if (!(G.vmInspectT > 0) && !(G.vmDrawT > 0)) {
        const o = G.vmBfOpen === undefined ? 1 : G.vmBfOpen;
        G.vmBfOpen = o + (1 - o) * Math.min(1, 16 * step);
      }
      const bf = mesh.userData && mesh.userData.butterfly;
      if (bf) {
        const open = Math.max(0, Math.min(1.15, G.vmBfOpen === undefined ? 1 : G.vmBfOpen));
        const closed = 1 - open;
        if (bf.hL) bf.hL.rotation.x = -Math.PI * closed;
        if (bf.hR) bf.hR.rotation.x = Math.PI * closed;
      }
    }

    if (kind === 'claws') {
      const paws = mesh.userData && mesh.userData.clawPaws;
      if (paws && paws.length) {
        // лёгкое «дыхание» рук в простое
        const idleLo = Math.sin(G.time * 1.6);
        prry += 0.025 * idleLo; plry += 0.025 * Math.sin(G.time * 1.6 + 0.9);
        pry += 0.004 * idleLo; ply += 0.004 * Math.sin(G.time * 1.6 + 0.5);
        applyClawPawPose(paws[0], clawExtR, clawSpR, prx, pry, prz, prrx, prry, prrz);
        if (paws[1]) applyClawPawPose(paws[1], clawExtL, clawSpL, plx, ply, plz, plrx, plry, plrz);
      }
    }

    // ---- применяем подвижные части (затворы, помпа, барабаны, ручные затворы, ракета) ----
    if (acts) {
      if (acts.slide) acts.slide.position.z += (acts.slide.userData.travel || 0.05) * Math.max(0, Math.min(1, aSlide));
      if (acts.bolt) acts.bolt.position.z += (acts.bolt.userData.travel || 0.05) * Math.max(0, Math.min(1, aBolt));
      if (acts.pump) acts.pump.position.z += (acts.pump.userData.travel || 0.085) * Math.max(0, Math.min(1, aPump));
      if (acts.break) acts.break.rotation.x -= (acts.break.userData.open || 0.55) * Math.max(0, Math.min(1, aBrk));
      if (acts.sbolt) {
        acts.sbolt.rotation.z += 0.95 * Math.max(0, Math.min(1, aSBoltLift));
        acts.sbolt.position.z += (acts.sbolt.userData.travel || 0.08) * Math.max(0, Math.min(1, aSBoltBack));
      }
      if (acts.cyl) acts.cyl.rotation.z += (G.vmCyl || 0) + aCylSpin;
      if (acts.rload) {
        acts.rload.visible = aLoadVis;
        if (aLoadVis) {
          const hp = acts.rload.userData.homePos;
          const to = acts.rload.userData.loadTo;
          acts.rload.position.z = hp.z + (to - hp.z) * Math.max(0, Math.min(1, aLoad));
        }
      }
    }
  }

  // ============================================================
  //  МОДЕЛИ ИГРОКОВ
  // ============================================================
  function teamMarkMats(team) {
    if (!G._teamMarkMats) {
      function basic(c, o) {
        return new THREE.MeshBasicMaterial({
          color: c, transparent: true, opacity: o, depthWrite: false,
          side: THREE.DoubleSide, toneMapped: false
        });
      }
      G._teamMarkMats = {
        atk: { fill: basic(0xff4a4a, 0.22), ring: basic(0xff5a5a, 0.95) },
        def: { fill: basic(0x3c9bff, 0.22), ring: basic(0x54acff, 0.95) }
      };
    }
    return G._teamMarkMats[team] || null;
  }

  // цветной круг команды под котом (красный — атака, синий — защита)
  function updateTeamMarks(p) {
    const m = p && p.model;
    const tm = m && m.userData && m.userData.teamMarks;
    if (!tm) return;
    const team = (isBombMode() && p.team) ? p.team : '';
    const show = !!team && !p.dead && m.visible;
    if (tm.fill.visible !== show) tm.fill.visible = show;
    if (tm.ring.visible !== show) tm.ring.visible = show;
    if (!show) return;
    const mats = teamMarkMats(team);
    if (mats) {
      if (tm.fill.material !== mats.fill) tm.fill.material = mats.fill;
      if (tm.ring.material !== mats.ring) tm.ring.material = mats.ring;
    }
  }

  function removeNameTag(p) {
    if (!G._nameTags || !p) return;
    const el = G._nameTags.get(p.id);
    if (el) {
      if (el.parentNode) el.parentNode.removeChild(el);
      G._nameTags.delete(p.id);
    }
  }

  function nameTagFor(p) {
    if (!G._nameTags) G._nameTags = new Map();
    let el = G._nameTags.get(p.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'ntag';
      el.innerHTML = '<i class="nt-dot"></i><span class="nt-name"></span>';
      const box = $('nameTags');
      if (box) box.appendChild(el);
      G._nameTags.set(p.id, el);
      el._ntName = '';
      el._ntCls = '';
    }
    return el;
  }

  // Имя над котом видно только тому, кто находится рядом с ним (до 12 м);
  // между камерой и головой не должно быть стен, ящиков и дыма.
  // Проверку делаем не каждый кадр, а ~12 раз в секунду, чтобы на телефоне
  // не гонять рейкасты по всем коллайдерам постоянно.
  const NAME_TAG_NEAR = 12;
  function nameTagVisible(p, tx, ty, tz) {
    const now = performance.now();
    if (p._ntVisAt && now - p._ntVisAt < 80) return p._ntVis !== false;
    let vis = true;
    if (G.camera && G.camera.position) {
      const ox = G.camera.position.x, oy = G.camera.position.y, oz = G.camera.position.z;
      const dx = tx - ox, dy = ty - oy, dz = tz - oz;
      const d = Math.hypot(dx, dy, dz);
      if (d > NAME_TAG_NEAR || inSmoke(tx, ty, tz)) {
        vis = false;
      } else if (d > 0.3) {
        const hit = World.raycast(ox, oy, oz, dx / d, dy / d, dz / d, d - 0.22);
        if (hit) vis = false;
      }
    }
    p._ntVisAt = now;
    p._ntVis = vis;
    return vis;
  }

  // подписи имён над котами (проекция мира в экран)
  function updateNameTags() {
    if (!G._nameTags) G._nameTags = new Map();
    const box = $('nameTags');
    const show = !!(box && G.state === 'play' && G.me && G.camera && !G.paused && !G.scoped);
    if (!show) {
      G._nameTags.forEach(function (el) { el.style.display = 'none'; });
      return;
    }
    const w = window.innerWidth, h = window.innerHeight;
    const v = G._ntV || (G._ntV = new THREE.Vector3());
    const seen = {};
    G.players.forEach(function (p) {
      if (p.isMe || !p.model) return;
      const el = nameTagFor(p);
      if (p.dead || !p.model.visible || !p.pos) { el.style.display = 'none'; return; }
      const team = (isBombMode() && p.team) ? p.team : '';
      const myTeam = (isBombMode() && G.me.team) ? G.me.team : '';
      const cls = 'ntag' + (team ? (team === myTeam ? ' ally' : ' enemy') : '');
      if (el._ntCls !== cls) { el._ntCls = cls; el.className = cls; }
      const nm = p.name || 'ИГРОК';
      if (el._ntName !== nm) {
        el._ntName = nm;
        const nEl = el.querySelector('.nt-name');
        if (nEl) nEl.textContent = nm;
      }
      const headH = 1.86 - (p.crouchAmt || 0) * 0.36;
      const tx = p.pos.x, ty = p.pos.y + headH, tz = p.pos.z;
      v.set(tx, ty, tz).project(G.camera);
      if (v.z < -1 || v.z > 1) { el.style.display = 'none'; return; }
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      if (sx < -60 || sx > w + 60 || sy < -30 || sy > h + 30) { el.style.display = 'none'; return; }
      // стены, крупные ящики, укрытия и дым скрывают имя вместе с игроком
      if (!nameTagVisible(p, tx, ty, tz)) { el.style.display = 'none'; return; }
      el.style.display = 'block';
      el.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) translate(-50%,-100%)';
      seen[p.id] = 1;
    });
    G._nameTags.forEach(function (el, id) {
      if (seen[id]) return;
      el.style.display = 'none';
      if (!G.players.has(id)) {
        if (el.parentNode) el.parentNode.removeChild(el);
        G._nameTags.delete(id);
      }
    });
  }

  function createModel(p) {
    const m = Models.buildCharacter(p.palette);
    // цветной круг команды под ногами (виден в режиме «Рыбабомба»)
    const tm0 = teamMarkMats('atk');
    const tFill = new THREE.Mesh(new THREE.CircleGeometry(0.58, 28), tm0.fill);
    tFill.rotation.x = -Math.PI / 2;
    tFill.position.y = 0.046;
    tFill.renderOrder = 2;
    tFill.visible = false;
    const tRing = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.72, 32), tm0.ring);
    tRing.rotation.x = -Math.PI / 2;
    tRing.position.y = 0.052;
    tRing.renderOrder = 3;
    tRing.visible = false;
    m.add(tFill);
    m.add(tRing);
    m.userData.teamMarks = { fill: tFill, ring: tRing };
    // мягкая контактная тень под персонажем: держит его на земле
    if (!G._blobMat && window.Tex && Tex.sprite) {
      G._blobMat = new THREE.MeshBasicMaterial({
        map: Tex.sprite('shadow'), transparent: true, opacity: 0.6,
        depthWrite: false, toneMapped: false
      });
    }
    if (G._blobMat) {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), G._blobMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.035;
      sh.renderOrder = 1;
      m.add(sh);
    }
    m.position.copy(p.pos);
    m.rotation.y = p.yaw;
    m.userData.lastPos = p.pos.clone();
    G.scene.add(m);
    p.model = m;
    updateTeamMarks(p);
  }

  function removeModel(p) {
    if (p.model) {
      G.scene.remove(p.model);
      p.model.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
      });
      p.model = null;
    }
    removeNameTag(p);
  }

  function updateRemoteModel(p, dt) {
    if (!p.model) return;
    updateTeamMarks(p);
    // Android LOD: дальше 12 м мелкие детали (глаза, усы, когти, ремешки)
    // меньше пикселя — не тратим на них draw call'ы; вблизи всё на месте
    if (window.__IS_ANDROID__) {
      const dm = p.model.userData && p.model.userData.detailMeshes;
      if (dm && dm.length) {
        const dx = p.pos.x - G.camera.position.x;
        const dy = p.pos.y - G.camera.position.y;
        const dz = p.pos.z - G.camera.position.z;
        const hide = (dx * dx + dy * dy + dz * dz) > 144;
        if (p._detailHidden !== hide) {
          p._detailHidden = hide;
          for (let i = 0; i < dm.length; i++) dm[i].visible = !hide;
        }
      }
    }
    if (p.dead) {
      p.deathT += dt;
      const tD = p.deathT;
      const fallK = 1 - Math.pow(1 - Math.min(1, tD / 0.68), 3);
      const hitK = Math.max(0, 1 - tD / 0.18);
      const bounce = Math.sin(Math.PI * Math.max(0, Math.min(1, (tD - 0.46) / 0.5))) * 0.09;
      const side = (p.deathSide !== undefined) ? p.deathSide : (String(p.id).length % 2 === 0 ? 1 : -1);
      p.deathSide = side;
      const dp = p.model.userData.parts;
      dp.body.rotation.x = -Math.PI / 2.05 * fallK + 0.26 * hitK;
      dp.body.rotation.y = side * 0.35 * fallK + Math.sin(tD * 34) * 0.04 * hitK;
      dp.body.rotation.z = side * (0.3 * fallK + 0.12 * hitK);
      dp.body.position.y = -0.04 * fallK + bounce * 0.35;
      dp.body.position.x = -side * 0.08 * hitK;
      if (dp.body.scale) {
        const sq = 1 + 0.07 * hitK - 0.04 * fallK;
        const sxz = 1 / Math.sqrt(Math.max(0.5, sq));
        dp.body.scale.set(sxz, sq, sxz);
      }
      if (dp.legL) { dp.legL.rotation.x = -0.75 * fallK - 0.45 * hitK; dp.legL.rotation.z = 0.15 + 0.18 * fallK; }
      if (dp.legR) { dp.legR.rotation.x = 0.55 * fallK + 0.35 * hitK; dp.legR.rotation.z = -0.15 - 0.14 * fallK; }
      if (dp.armL) { dp.armL.rotation.x = 0.95 * fallK + 0.3 * hitK; dp.armL.rotation.z = 0.45 + side * 0.55 * fallK; }
      if (dp.armR) { dp.armR.rotation.x = 0.8 * fallK - 0.2 * hitK; dp.armR.rotation.z = -0.22 - side * 0.48 * fallK; }
      if (dp.elbowL) dp.elbowL.rotation.x = 0.78 + 0.4 * fallK;
      if (dp.elbowR) dp.elbowR.rotation.x = 0.78 - 0.3 * fallK;
      if (dp.head) { dp.head.rotation.x = -0.35 * fallK + 0.25 * hitK; dp.head.rotation.z = side * 0.22 * fallK; }
      if (dp.tailSegs) {
        for (let i = 0; i < dp.tailSegs.length; i++) {
          dp.tailSegs[i].rotation.x = dp.tailSegs[i].userData.baseX - side * 0.045 * fallK * (i + 1);
        }
      }
      p.model.position.y = p.pos.y + Math.max(0, 0.34 * (1 - fallK)) + bounce;
      if (p.deathT > 4.5) p.model.visible = false;
      return;
    }
    p.model.position.copy(p.pos);
    p.model.rotation.y = p.yaw;

    // анимация ног и корпуса: бег, шаг, прыжок, присед, дыхание
    const moved = p.pos.distanceTo(p.lastPos);
    p.lastPos.copy(p.pos);
    const spd = moved / Math.max(dt, 0.001);
    const vy = (p.pos.y - (p._animY === undefined ? p.pos.y : p._animY)) / Math.max(dt, 0.001);
    p._animY = p.pos.y;
    const airTarget = ((p.onGround === false) || Math.abs(vy) > 2.6) ? 1 : 0;
    p._airK = (p._airK || 0) + (airTarget - (p._airK || 0)) * Math.min(1, 12 * dt);
    const airK = p._airK || 0;
    const nowGround = p.onGround !== false;
    if (p._animGround === false && nowGround) p._landA = 0.24;
    p._animGround = nowGround;
    p._landA = Math.max(0, (p._landA || 0) - dt);
    const landK = p._landA > 0 ? Math.sin((1 - p._landA / 0.24) * Math.PI) : 0;

    p.walkPhase += Math.min(spd, 7.2) * dt * 2.5;
    const parts = p.model.userData.parts;
    const runK = Math.min(1, spd / 5.0);
    const moveK = Math.min(1, spd / 0.4);
    const ph = p.walkPhase;
    const swing = Math.sin(ph) * (0.56 + 0.52 * runK) * moveK;

    // присед: ноги поджимаются, корпус опускается; приземление даёт сильную просадку
    const crouch = p.crouchAmt || 0;
    const bob = Math.abs(Math.cos(ph)) * (0.034 + 0.06 * runK) * moveK * (1 - airK);
    const idle = Math.sin(G.time * 2.1 + ((p.palette | 0) * 1.3)) * 0.014 * (1 - moveK);
    p.hurtT = Math.max(0, (p.hurtT || 0) - dt);
    const hurtEnv = p.hurtT > 0 ? Math.sin(Math.min(1, p.hurtT / 0.34) * Math.PI) : 0;
    const hside = p.hurtSide || 1;

    parts.body.rotation.set(
      Math.sin(ph * 2) * 0.02 * runK * moveK + landK * 0.12,
      Math.sin(ph) * 0.13 * runK * moveK * (1 - airK),
      0
    );
    parts.body.scale.set(1 + landK * 0.04, 1 - landK * 0.08 + airK * 0.03, 1 + landK * 0.04);
    parts.legL.rotation.x = swing * (1 - airK) - airK * 0.9 + crouch * 0.3 + landK * 0.3;
    parts.legR.rotation.x = -swing * (1 - airK) + airK * 0.58 + crouch * 0.3 + landK * 0.3;
    parts.legL.rotation.z = 0.02 + airK * 0.12 + Math.sin(ph) * 0.035 * runK * moveK * (1 - airK);
    parts.legR.rotation.z = -0.02 - airK * 0.12 - Math.sin(ph) * 0.035 * runK * moveK * (1 - airK);
    if (parts.legL.scale) {
      const legS = 1 - crouch * 0.44 - airK * 0.1 - landK * 0.18;
      parts.legL.scale.y = legS;
      parts.legR.scale.y = legS;
    }
    parts.body.position.y = bob - crouch * 0.42 + idle + airK * 0.09 - landK * 0.17;
    parts.body.position.x = Math.sin(ph) * 0.024 * runK * moveK * (1 - airK) - hside * hurtEnv * 0.055;

    // корпус наклоняется по прицелу, при беге, приседе, приземлении и попадании
    if (parts.upper) {
      parts.upper.position.y = 0.95 - crouch * 0.07 - landK * 0.055 - hurtEnv * 0.015;
      parts.upper.rotation.x = (p.pitch || 0) * 0.65 + crouch * 0.12 + runK * 0.22 * moveK * (1 - airK) - airK * 0.1 + landK * 0.16 - hurtEnv * 0.26;
      parts.upper.rotation.z = Math.sin(ph) * 0.1 * runK * moveK * (1 - airK) + landK * 0.07 + hside * hurtEnv * 0.34;
    }

    if (parts.armL && parts.armR) {
      parts.armL.rotation.x = 0.58 - swing * 0.26 - crouch * 0.09 - airK * 0.26 - landK * 0.13 - hurtEnv * 0.25;
      parts.armR.rotation.x = 0.52 + swing * 0.2 - crouch * 0.06 - airK * 0.2 - landK * 0.1 - hurtEnv * 0.18;
    }

    // голова: кивок на бегу, наклон за прицелом и флинч от попадания
    if (parts.head) {
      parts.head.rotation.x = -(p.pitch || 0) * 0.26 + Math.sin(ph * 2) * 0.045 * runK * moveK - airK * 0.1 - landK * 0.1 + hurtEnv * 0.22;
      parts.head.rotation.y = Math.sin(ph) * 0.09 * runK * moveK - hside * hurtEnv * 0.18;
      parts.head.rotation.z = hside * hurtEnv * 0.2;
    }

    // хвост: быстрая волна на бегу, поджимается в прыжке и от попадания
    if (parts.tailSegs) {
      const t = G.time * (2.6 + runK * 2.4) + ph * 0.5;
      const amp = 0.11 + runK * 0.08 + landK * 0.05 + hurtEnv * 0.06;
      for (let i = 0; i < parts.tailSegs.length; i++) {
        const s = parts.tailSegs[i];
        s.rotation.z = Math.sin(t - i * 0.5) * (amp + i * 0.012);
        s.rotation.x = s.userData.baseX + Math.sin(t * 0.7 - i * 0.4) * (0.07 + runK * 0.05) - airK * 0.06 * (i + 1) - hside * hurtEnv * 0.035 * (i + 1);
      }
    }

    // оружие в руках: модель по текущему стволу и анимации
    updateCharacterWeapon(p, dt, parts, spd);
  }

  // ============================================================
  //  ОРУЖИЕ В РУКАХ БОТОВ И СЕТЕВЫХ ИГРОКОВ
  // ============================================================
  function syncCharacterWeapon(p) {
    if (!p || !p.model) return;
    const parts = p.model.userData.parts;
    if (!parts || !parts.gunMount) return;
    const kind = p.weapon || DEFAULT_PISTOL;
    const sdef = (p.skinId && Skins.defById(p.skinId)) ? Skins.defById(p.skinId) : null;
    // у меня модель берёт палитру из надетого скина (для ножей — активного типа)
    let sPal = sdef ? sdef.palette : null;
    let key = sdef ? sdef.id : '';
    if (p.isMe && window.Profile && Profile.equippedItem) {
      const eq = Profile.equippedItem(kind);
      if (eq) {
        const ed = Skins.defById(eq.def);
        if (ed) { sPal = ed.palette; key = ed.id; }
      }
    }
    if (p.model.userData.weaponKind !== kind || p.model.userData.weaponSkin !== key) {
      Models.setCharacterWeapon(p.model, kind, sPal, key);
    }
  }

  function charWeaponAnim(p) {
    if (!p || !p.model) return null;
    let a = p.model.userData.anim;
    if (!a) {
      a = p.model.userData.anim = {
        kick: 0, reload: 0, reloadDur: 1.6,
        switchT: 0, switchDur: 0.3,
        swingT: 0, swingDur: 0.36, melee: false, bobT: 0,
        combo: 0, side: 1, kickSide: 0
      };
    }
    return a;
  }

  function charWeaponFire(p) {
    const a = charWeaponAnim(p);
    if (!a) return;
    a.kick = Math.min(2.4, (a.kick || 0) + 1.9);
    a.kickSide = (Math.random() - 0.5) * 2.4;
  }
  function charWeaponReload(p, dur) {
    const a = charWeaponAnim(p);
    if (!a) return;
    a.reload = Math.max(0.3, dur || 1.6);
    a.reloadDur = a.reload;
  }
  function charWeaponSwitch(p) {
    const a = charWeaponAnim(p);
    if (!a) return;
    const kind = p.weapon || 'knife';
    const dur = kind === 'butterfly' ? 0.62 : (kind === 'karambit' || kind === 'claws') ? 0.5 : (kind === 'knife' ? 0.34 : 0.3);
    a.switchT = a.switchDur = dur;
    a.reload = 0;
  }
  function charWeaponSwing(p) {
    const a = charWeaponAnim(p);
    if (!a) return;
    const kind = p.weapon || 'knife';
    const prof = vmProfile(kind);
    a.swingDur = prof.swing;
    a.swingT = prof.swing;
    a.combo = (a.combo || 0) + 1;
    a.side = (a.combo % 2 === 1) ? 1 : -1;
    a.meleeKind = kind;
  }

  function updateCharacterWeapon(p, dt, parts, spd) {
    const mount = parts.gunMount;
    if (!mount) return;
    syncCharacterWeapon(p);
    const a = charWeaponAnim(p);
    if (!a) return;
    const kind = p.weapon || DEFAULT_PISTOL;
    const isClaws = kind === 'claws';
    const isKarambit = kind === 'karambit';
    const isButterfly = kind === 'butterfly';
    const isKnife = kind === 'knife' || isKarambit || isButterfly || isClaws;
    const step = Math.max(0, Math.min(dt || 0, 0.05));
    // родные длинные когти больше не показываем: КЛИНКИ — это два клинка в руках
    if (parts.clawsL) parts.clawsL.visible = false;
    if (parts.clawsR) parts.clawsR.visible = false;
    if (!mount.userData.base) mount.userData.base = mount.position.clone();
    const base = mount.userData.base;

    a.kick = Math.max(0, (a.kick || 0) - step * 8.5);
    if (a.kickSide) a.kickSide *= Math.pow(0.015, step);

    // базовые углы рук и локтей и сброс скручивания корпуса
    if (parts.armL) parts.armL.rotation.z = parts.armL.userData.baseRotZ !== undefined ? parts.armL.userData.baseRotZ : 0.35;
    if (parts.armR) parts.armR.rotation.z = parts.armR.userData.baseRotZ !== undefined ? parts.armR.userData.baseRotZ : -0.16;
    if (parts.elbowL) { parts.elbowL.rotation.x = parts.elbowL.userData.baseRotX || 0.78; parts.elbowL.rotation.z = parts.elbowL.userData.baseRotZ || 0; }
    if (parts.elbowR) { parts.elbowR.rotation.x = parts.elbowR.userData.baseRotX || 0.78; parts.elbowR.rotation.z = parts.elbowR.userData.baseRotZ || 0; }
    if (parts.upper) parts.upper.rotation.y = 0;

    // смена оружия: 1 — опущено в начале, 0 — поднято в конце
    let sw = 0;
    if (a.switchT > 0) {
      a.switchT = Math.max(0, a.switchT - step);
      const u = Math.max(0, Math.min(1, 1 - a.switchT / (a.switchDur || 0.3)));
      sw = 1 - vm01(u);
    }

    let px = 0, py = 0, pz = 0, prx = 0, pry = 0, prz = 0;
    let extraArmL = 0, extraArmR = 0, extraElbL = 0, extraElbR = 0, bodyTwist = 0;

    if (a.swingT > 0) {
      a.swingT = Math.max(0, a.swingT - step);
      const dur = a.swingDur || 0.36;
      const t = Math.max(0, Math.min(1, 1 - a.swingT / dur));
      const side = a.side || 1;
      if (isKarambit) {
        const windT = 0.2, strikeT = 0.27, recT = 0.66;
        const wind = vm01(t / windT);
        const strike = vmEaseOut((t - windT) / strikeT);
        const rec = vm01((t - recT) / (1 - recT));
        const env = (t < windT ? wind : 1) * (1 - rec);
        const blend = t < windT ? 0 : strike;
        const wx = 0.055 * side, wy = 0.05, wz = 0.035, wrx = 0.35, wry = -0.55 * side, wrz = 0.5 * side;
        const sx = -0.15 * side, sy = -0.035, sz = -0.14, srx = -0.35, sry = 1.3 * side, srz = -1.0 * side;
        px = env * (wx * (1 - blend) + sx * blend);
        py = env * (wy * (1 - blend) + sy * blend);
        pz = env * (wz * (1 - blend) + sz * blend);
        prx = env * (wrx * (1 - blend) + srx * blend);
        pry = env * (wry * (1 - blend) + sry * blend);
        prz = env * (wrz * (1 - blend) + srz * blend);
        const hook = Math.sin(Math.PI * Math.max(0, Math.min(1, (t - 0.16) / 0.62)));
        prz += side * 0.55 * hook; prx += 0.18 * hook;
        bodyTwist += side * env * (-0.35 * blend + 0.15 * (1 - blend));
      } else {
        const windT = 0.2, strikeT = 0.25, recT = 0.68;
        const wind = vm01(t / windT);
        const strike = vmEaseOut((t - windT) / strikeT);
        const rec = vm01((t - recT) / (1 - recT));
        const env = (t < windT ? wind : 1) * (1 - rec);
        const blend = t < windT ? 0 : strike;
        const wx = 0.05 * side, wy = 0.05, wz = 0.03, wrx = 0.22, wry = -0.45 * side, wrz = 0.34 * side;
        const sx = -0.13 * side, sy = -0.04, sz = -0.15, srx = -0.3, sry = 1.08 * side, srz = -0.9 * side;
        px = env * (wx * (1 - blend) + sx * blend);
        py = env * (wy * (1 - blend) + sy * blend);
        pz = env * (wz * (1 - blend) + sz * blend);
        prx = env * (wrx * (1 - blend) + srx * blend);
        pry = env * (wry * (1 - blend) + sry * blend);
        prz = env * (wrz * (1 - blend) + srz * blend);
        bodyTwist += side * env * (-0.3 * blend + 0.12 * (1 - blend));
      }
      const envR = vm01(Math.min(1, t / 0.2)) * (1 - vm01((t - 0.68) / 0.32));
      extraArmR += envR * 0.36;
      extraElbR += -envR * 0.26;
      extraArmL += envR * 0.1;
    }

    // перезарядка: наклон, магазин, досылание, возврат
    if (a.reload > 0) {
      a.reload = Math.max(0, a.reload - step);
      const u = Math.max(0, Math.min(1, 1 - a.reload / (a.reloadDur || 1.6)));
      const down = vm01(u / 0.16) * (1 - vm01((u - 0.84) / 0.16));
      const magOut = Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.18) / 0.26)));
      const magIn = Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.5) / 0.24)));
      const rack = Math.sin(Math.PI * Math.max(0, Math.min(1, (u - 0.78) / 0.12)));
      const wob = Math.sin(Math.PI * 2 * u) * down;
      px += -0.11 * down + 0.022 * wob;
      py += -0.25 * down - 0.075 * magOut + 0.03 * magIn + 0.022 * rack;
      pz += 0.08 * down + 0.055 * rack;
      prx += -0.52 * down - 0.2 * magOut - 0.14 * magIn - 0.13 * rack;
      pry += 0.42 * down + 0.1 * wob;
      prz += 0.64 * down + 0.2 * wob - 0.19 * rack;
      extraArmL -= down * 0.62 + magOut * 0.24;
      extraArmR -= down * 0.18;
    }

    const moving = Math.min(1, (spd || 0) / 5.35);
    a.bobT = (a.bobT || 0) + step * (5 + moving * 9);
    const bobY = Math.abs(Math.sin(a.bobT)) * 0.012 * moving;
    const bobX = Math.sin(a.bobT) * 0.008 * moving;
    const kick = a.kick || 0;
    const kickSide = a.kickSide || 0;

    mount.position.set(
      base.x + bobX * 1.4 + px + kickSide * 0.035,
      base.y + bobY * 1.5 + py - sw * 0.28 - kick * 0.026,
      base.z + pz + kick * 0.11 + sw * 0.1
    );
    let mrx = kick * 0.36 + prx - sw * 0.95;
    let mry = -0.03 + pry + kickSide * 0.17;
    let mrz = prz - sw * 0.42 + kickSide * 0.28;
    if ((isKarambit || isButterfly || isClaws) && sw > 0) {
      const u = Math.max(0, Math.min(1, 1 - a.switchT / (a.switchDur || 0.5)));
      const spin = vmEaseOut(Math.max(0, Math.min(1, (u - 0.05) / 0.7))) * Math.PI * 2;
      mry += spin * (isButterfly ? 0.5 : isClaws ? 0.45 : 0.8);
      mrz += spin * (isButterfly ? 0.72 : isClaws ? 0.8 : 0.55);
    }
    mount.rotation.set(mrx, mry, mrz);
    if (parts.armR) parts.armR.rotation.x += extraArmR + (isKnife ? -prx * 0.25 : 0) + kick * 0.3;
    if (parts.armL) parts.armL.rotation.x += extraArmL + kick * 0.16;
    if (parts.elbowR) parts.elbowR.rotation.x += extraElbR - kick * 0.26;
    if (parts.elbowL) parts.elbowL.rotation.x += extraElbL - kick * 0.12;
    if (parts.upper) {
      parts.upper.rotation.y += bodyTwist - kickSide * 0.045;
      parts.upper.rotation.x += kick * 0.075;
      parts.upper.rotation.z += kickSide * 0.05;
    }
  }

  // ============================================================
  //  БОТЫ
  // ============================================================
  function createBot(i) {
    const id = 'bot' + i;
    const p = makePlayer(id, BOT_NAMES[i % BOT_NAMES.length], false);
    p.isBot = true;
    p.palette = 1 + i;
    // боты-«середнячки»: с ними можно играть, а не прятаться по углам
    p.skill = 0.32 + Math.random() * 0.28;
    G.players.set(id, p);
    createModel(p);
    addScore(id, p.name, 0, 0);
    respawn(p);
    return p;
  }

  // ============================================================
  //  НАВИГАЦИОННАЯ СЕТКА ДЛЯ БОТОВ
  // ============================================================
  const NAV_CELL = 1.0, NAV_X0 = -29, NAV_Z0 = -29, NAV_W = 59, NAV_H = 59;
  let navGrid = null, navForMap = null;

  function navBuild() {
    if (navGrid && navForMap === World.mapId) return;
    navForMap = World.mapId;
    const g = new Uint8Array(NAV_W * NAV_H);
    const R = PLAYER_R + 0.06;
    const cols = World.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.ramp || c.bulletOnly) continue;
      if (c.y0 > 1.45 || c.y1 < STEP_HEIGHT) continue;   // низкое перешагиваем
      const x0 = Math.max(0, Math.floor((c.x0 - R - NAV_X0) / NAV_CELL));
      const x1 = Math.min(NAV_W - 1, Math.floor((c.x1 + R - NAV_X0) / NAV_CELL));
      const z0 = Math.max(0, Math.floor((c.z0 - R - NAV_Z0) / NAV_CELL));
      const z1 = Math.min(NAV_H - 1, Math.floor((c.z1 + R - NAV_Z0) / NAV_CELL));
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) g[z * NAV_W + x] = 1;
      }
    }
    navGrid = g;
  }

  function navIdx(x, z) {
    const gx = Math.floor((x - NAV_X0) / NAV_CELL);
    const gz = Math.floor((z - NAV_Z0) / NAV_CELL);
    if (gx < 0 || gx >= NAV_W || gz < 0 || gz >= NAV_H) return -1;
    return gz * NAV_W + gx;
  }

  function navFreeAt(x, z) {
    navBuild();
    const i = navIdx(x, z);
    return i >= 0 && navGrid[i] === 0;
  }

  function navNearestFree(x, z) {
    const i0 = navIdx(x, z);
    if (i0 < 0) return -1;
    if (!navGrid[i0]) return i0;
    const cx = i0 % NAV_W, cz = (i0 / NAV_W) | 0;
    for (let r = 1; r <= 4; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = cx + dx, nz = cz + dz;
          if (nx < 0 || nx >= NAV_W || nz < 0 || nz >= NAV_H) continue;
          const ni = nz * NAV_W + nx;
          if (!navGrid[ni]) return ni;
        }
      }
    }
    return -1;
  }

  function navClear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.ceil(d / 0.35));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!navFreeAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false;
    }
    return true;
  }

  // A* по сетке. Возвращает массив точек {x,z} или null.
  // Буферы поиска переиспользуются между вызовами: без аллокаций на каждый путь.
  const NAV_N = NAV_W * NAV_H;
  const navG = new Float32Array(NAV_N);
  const navCame = new Int32Array(NAV_N);
  const navClosed = new Uint8Array(NAV_N);
  const navHeapF = new Float32Array(NAV_N * 4);
  const navHeapI = new Int32Array(NAV_N * 4);
  const NAV_DIRS = [1, 0, 1, -1, 0, 1, 0, 1, 1, 0, -1, 1,
    1, 1, 1.4142, 1, -1, 1.4142, -1, 1, 1.4142, -1, -1, 1.4142];

  function navFind(sx, sz, tx, tz) {
    navBuild();
    let s = navNearestFree(sx, sz);
    let t = navNearestFree(tx, tz);
    if (s < 0 || t < 0) return null;
    if (s === t) return [{ x: tx, z: tz }];

    const n = NAV_N;
    navG.fill(Infinity);
    navCame.fill(-1);
    navClosed.fill(0);
    const hx = t % NAV_W, hz = (t / NAV_W) | 0;
    const heur = function (i) {
      const x = i % NAV_W, z = (i / NAV_W) | 0;
      const dx = Math.abs(x - hx), dz = Math.abs(z - hz);
      return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
    };

    let heapLen = 0;
    const hpush = function (f, i) {
      let k = heapLen++;
      navHeapF[k] = f; navHeapI[k] = i;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (navHeapF[p] <= navHeapF[k]) break;
        const tf = navHeapF[p]; navHeapF[p] = navHeapF[k]; navHeapF[k] = tf;
        const ti = navHeapI[p]; navHeapI[p] = navHeapI[k]; navHeapI[k] = ti;
        k = p;
      }
    };
    const hpop = function () {
      const topI = navHeapI[0];
      heapLen--;
      if (heapLen > 0) {
        navHeapF[0] = navHeapF[heapLen]; navHeapI[0] = navHeapI[heapLen];
        let k = 0;
        for (;;) {
          let l = k * 2 + 1, r = l + 1, m = k;
          if (l < heapLen && navHeapF[l] < navHeapF[m]) m = l;
          if (r < heapLen && navHeapF[r] < navHeapF[m]) m = r;
          if (m === k) break;
          const tf = navHeapF[m]; navHeapF[m] = navHeapF[k]; navHeapF[k] = tf;
          const ti = navHeapI[m]; navHeapI[m] = navHeapI[k]; navHeapI[k] = ti;
          k = m;
        }
      }
      return topI;
    };

    navG[s] = 0;
    hpush(heur(s), s);
    let guard = 0;
    while (heapLen && guard++ < 3000) {
      const cur = hpop();
      if (navClosed[cur]) continue;
      navClosed[cur] = 1;
      if (cur === t) break;
      const cx = cur % NAV_W, cz = (cur / NAV_W) | 0;
      for (let di = 0; di < 8; di++) {
        const ddx = NAV_DIRS[di * 3], ddz = NAV_DIRS[di * 3 + 1], dc = NAV_DIRS[di * 3 + 2];
        const nx = cx + ddx, nz = cz + ddz;
        if (nx < 0 || nx >= NAV_W || nz < 0 || nz >= NAV_H) continue;
        const ni = nz * NAV_W + nx;
        if (navGrid[ni] || navClosed[ni]) continue;
        // по диагонали не срезаем углы
        if (ddx && ddz && (navGrid[cz * NAV_W + nx] || navGrid[nz * NAV_W + cx])) continue;
        const ng = navG[cur] + dc;
        if (ng < navG[ni]) {
          navG[ni] = ng;
          navCame[ni] = cur;
          hpush(ng + heur(ni), ni);
        }
      }
    }
    const came = navCame;
    if (came[t] === -1) return null;
    const path = [];
    let cur = t;
    while (cur !== -1 && cur !== s) {
      path.push({
        x: NAV_X0 + ((cur % NAV_W) + 0.5) * NAV_CELL,
        z: NAV_Z0 + (((cur / NAV_W) | 0) + 0.5) * NAV_CELL
      });
      cur = came[cur];
    }
    path.reverse();
    if (!navGrid[t]) path.push({ x: tx, z: tz });

    // сглаживание: выбрасываем точки, до которых есть прямая
    if (path.length > 2) {
      const out = [path[0]];
      let i = 0;
      while (i < path.length - 1) {
        let j = path.length - 1;
        for (; j > i + 1; j--) {
          if (navClear(path[i].x, path[i].z, path[j].x, path[j].z)) break;
        }
        out.push(path[j]);
        i = j;
      }
      return out;
    }
    return path;
  }

  function botRepath(b, gx, gz) {
    if (b.pathGoal && G.time < (b.pathT || 0) &&
        Math.hypot(b.pathGoal.x - gx, b.pathGoal.z - gz) < 1.2) return;
    b.path = navFind(b.pos.x, b.pos.z, gx, gz);
    b.pathI = 0;
    b.pathGoal = { x: gx, z: gz };
    b.pathT = G.time + 1.7;
  }

  function botFollow(b, gx, gz, speed, dt) {
    if ((b.stunT || 0) > 0) speed *= 0.45;
    botRepath(b, gx, gz);
    if (!b.path || !b.path.length) {
      // путь не нашёлся — идём напрямую, физика не даст пройти сквозь стену
      const sdx = gx - b.pos.x, sdz = gz - b.pos.z;
      const sd = Math.hypot(sdx, sdz) || 1;
      botDirect(b, sdx / sd * speed * 0.8, sdz / sd * speed * 0.8, dt);
      return;
    }
    let wp = b.path && b.path[b.pathI];
    let guard = 0;
    while (wp && Math.hypot(wp.x - b.pos.x, wp.z - b.pos.z) < 0.5 && guard++ < 8) {
      b.pathI++;
      wp = b.path[b.pathI];
    }
    if (!wp) {
      b.vel.x *= 0.86;
      b.vel.z *= 0.86;
      return;
    }
    const dx = wp.x - b.pos.x, dz = wp.z - b.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const k = Math.min(1, 9 * dt);
    b.vel.x += ((dx / d) * speed - b.vel.x) * k;
    b.vel.z += ((dz / d) * speed - b.vel.z) * k;
  }

  function botDirect(b, vx, vz, dt) {
    if ((b.stunT || 0) > 0) { vx *= 0.45; vz *= 0.45; }
    const k = Math.min(1, 10 * dt);
    b.vel.x += (vx - b.vel.x) * k;
    b.vel.z += (vz - b.vel.z) * k;
  }

  // ============================================================
  //  ДЕРЕВО ПОВЕДЕНИЯ БОТА (behavior3js)
  // ============================================================
  const B3 = window.b3;
  let botDt = 0.016;

  // цель бота с теми же ограничениями, что были в старом коде
  function botTarget(b) {
    const t = b.aimAt;
    if (!t || t.dead || t.pos.distanceTo(b.pos) > 40) return null;
    return t;
  }

  function btAction(name, fn) {
    return new (class extends B3.Action {
      constructor() { super({ name: name }); }
      tick(tick) { return fn(tick.target, tick) || B3.SUCCESS; }
    })();
  }

  function btCondition(name, fn) {
    return new (class extends B3.Condition {
      constructor() { super({ name: name }); }
      tick(tick) { return fn(tick.target, tick) ? B3.SUCCESS : B3.FAILURE; }
    })();
  }

  // --- действия дерева ---

  function actEnsureRetreat(b) {
    const t = botTarget(b);
    if (!t || b.retreat) return B3.SUCCESS;
    const ang = Math.atan2(b.pos.x - t.pos.x, b.pos.z - t.pos.z);
    // (отход теперь мягче — см. условие HurtAndClose)
    let best = null, bd = -1;
    for (let k = 0; k < 10; k++) {
      const a = ang + (Math.random() - 0.5) * 1.8;
      const gx = b.pos.x + Math.sin(a) * 9;
      const gz = b.pos.z + Math.cos(a) * 9;
      if (gx > 27.5 || gx < -27.5 || gz > 27.5 || gz < -27.5) continue;
      if (!navFreeAt(gx, gz)) continue;
      const dd = Math.hypot(gx - t.pos.x, gz - t.pos.z);
      if (dd > bd) { bd = dd; best = { x: gx, z: gz }; }
    }
    b.retreat = best || { x: b.pos.x + Math.sin(ang) * 6, z: b.pos.z + Math.cos(ang) * 6 };
    b.retreatT = 2.4;
    return B3.SUCCESS;
  }

  function actRetreatMove(b) {
    if (!b.retreat) return B3.FAILURE;
    b.retreatT -= botDt;
    botFollow(b, b.retreat.x, b.retreat.z, 3.6, botDt);
    if (b.retreatT <= 0 || Math.hypot(b.retreat.x - b.pos.x, b.retreat.z - b.pos.z) < 1.8) b.retreat = null;
    return B3.SUCCESS;
  }

  // видимость цели для перемещения кэшируем на 0.15 с: не надо стрелять лучом каждый кадр
  function botSees(b, t) {
    if (b._seeFor === t && b._seeT !== undefined && G.time - b._seeT < 0.15) return b._seeVal;
    b._seeFor = t;
    b._seeT = G.time;
    b._seeVal = hasLOS(b, t);
    return b._seeVal;
  }

  function actCombatMove(b) {
    const t = botTarget(b);
    if (!t) return B3.FAILURE;
    const tD = t.pos.distanceTo(b.pos);
    if (tD > 13) {
      if (botSees(b, t)) {
        botDirect(b, (t.pos.x - b.pos.x) / tD * 3.6, (t.pos.z - b.pos.z) / tD * 3.6, botDt);
      } else {
        botFollow(b, t.pos.x, t.pos.z, 3.4, botDt);
      }
    } else if (!botSees(b, t) && tD > 4) {
      botFollow(b, t.pos.x, t.pos.z, 3.3, botDt);
    } else {
      // бой: спокойный стрейф и небольшой подход/отход
      b.strafeT -= botDt;
      if (b.strafeT <= 0) {
        b.strafeT = 0.6 + Math.random() * 1.1;
        b.strafe = Math.random() < 0.5 ? -1 : 1;
      }
      const dx = (t.pos.x - b.pos.x) / tD;
      const dz = (t.pos.z - b.pos.z) / tD;
      const px = -dz, pz = dx;
      const adv = tD > 8 ? 0.5 : (tD < 4.5 ? -0.5 : 0.08);
      botDirect(b, (px * b.strafe * 0.85 + dx * adv) * 3.1,
                   (pz * b.strafe * 0.85 + dz * adv) * 3.1, botDt);
    }
    return B3.SUCCESS;
  }

  function actAimShoot(b) {
    const t = botTarget(b);
    if (!t) return B3.FAILURE;
    if ((b.stunT || 0) > 0) return B3.SUCCESS;
    const tD = t.pos.distanceTo(b.pos);

    const wantYaw = Math.atan2(-(t.pos.x - b.pos.x), -(t.pos.z - b.pos.z));
    let dy = wantYaw - b.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    // разворот медленнее: игрок успевает зайти сбоку или убежать
    const turn = (1.8 + b.skill * 1.8) * botDt;
    b.yaw += Math.max(-turn, Math.min(turn, dy));

    const wantPitch = Math.atan2(
      (t.pos.y + (t.crouch ? 0.82 : 1.1)) - (b.pos.y + 1.42),
      Math.max(0.1, tD)
    );
    b.pitch += (wantPitch - b.pitch) * Math.min(1, 6 * botDt);

    const aligned = Math.abs(dy) < 0.22;
    b.fireT -= botDt;
    if (!b.burst) b.burst = 0;
    if (aligned && b.reactT <= 0 && b.fireT <= 0) {
      if (b.burst <= 0) {
        b.burst = 2 + Math.floor(Math.random() * 2);
        b.fireT = 0.3 + Math.random() * 0.3;
      } else {
        botShoot(b, t, tD);
        b.burst--;
        b.fireT = 0.25;
        if (b.burst <= 0) b.fireT = 0.95 + Math.random() * 0.8;
      }
    }
    return B3.SUCCESS;
  }

  function actHuntMove(b) {
    botFollow(b, b.lastSeen.x, b.lastSeen.z, 3.5, botDt);
    if (Math.hypot(b.lastSeen.x - b.pos.x, b.lastSeen.z - b.pos.z) < 1.2) {
      b.lastSeen.t = -99;
      return B3.FAILURE;   // пришли — цель исчезла, дальше патруль
    }
    return B3.SUCCESS;
  }

  function actPickPatrol(b) {
    if (!b.waypoint || G.time > (b.wpT || 0) ||
        Math.hypot(b.waypoint.x - b.pos.x, b.waypoint.z - b.pos.z) < 1.6) {
      const base = (G.me && !G.me.dead) ? G.me.pos : null;
      let wp = null;
      for (let k = 0; k < 8; k++) {
        const bx = base ? base.x : (Math.random() - 0.5) * 40;
        const bz = base ? base.z : (Math.random() - 0.5) * 40;
        const gx = bx + (Math.random() - 0.5) * 22;
        const gz = bz + (Math.random() - 0.5) * 22;
        if (gx > 27 || gx < -27 || gz > 27 || gz < -27) continue;
        if (!navFreeAt(gx, gz)) continue;
        wp = { x: gx, z: gz };
        break;
      }
      if (!wp) {
        const s = World.spawns[Math.floor(Math.random() * World.spawns.length)];
        wp = { x: s.x, z: s.z };
      }
      b.waypoint = wp;
      b.wpT = G.time + 7;
    }
    return B3.SUCCESS;
  }

  function actPatrolMove(b) {
    if (!b.waypoint) return B3.FAILURE;
    botFollow(b, b.waypoint.x, b.waypoint.z, 2.8, botDt);
    return B3.SUCCESS;
  }

  // без цели смотрим по движению или оглядываемся
  function botLookIdle(b, dt) {
    const sp = Math.hypot(b.vel.x, b.vel.z);
    if (sp > 0.6) {
      const wantYaw = Math.atan2(-b.vel.x, -b.vel.z);
      let dy = wantYaw - b.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      b.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, dy));
    } else {
      b.yaw += Math.sin(G.time * 0.7 + b.skill * 20) * 0.6 * dt;
    }
    b.pitch += (Math.sin(G.time * 0.5 + b.skill * 9) * 0.16 - b.pitch) * Math.min(1, 2 * dt);
  }

  // Приоритет: отход → бой → поиск → патруль
  function makeBotTree() {
    const tree = new B3.BehaviorTree();
    tree.root = new B3.Priority({
      name: 'BotBrain',
      children: [
        new B3.Sequence({
          name: 'Retreat',
          children: [
            btCondition('HurtAndClose', function (b) {
              const t = botTarget(b);
              return !!(b.hp < 28 && t && b.pos.distanceTo(t.pos) < 8);
            }),
            btAction('EnsureRetreatPoint', actEnsureRetreat),
            btAction('RetreatMove', actRetreatMove),
            btAction('AimShoot', actAimShoot)
          ]
        }),
        new B3.Sequence({
          name: 'Fight',
          children: [
            btCondition('HasTarget', function (b) { return !!botTarget(b); }),
            btAction('CombatMove', actCombatMove),
            btAction('AimShoot', actAimShoot)
          ]
        }),
        new B3.Sequence({
          name: 'Hunt',
          children: [
            btCondition('SawEnemyRecently', function (b) { return G.time - b.lastSeen.t < 7; }),
            btAction('HuntMove', actHuntMove)
          ]
        }),
        new B3.Sequence({
          name: 'Patrol',
          children: [
            btAction('PickPatrolPoint', actPickPatrol),
            btAction('PatrolMove', actPatrolMove)
          ]
        })
      ]
    });
    return tree;
  }

  function updateBots(dt) {
    navBuild();
    botDt = dt;
    G.players.forEach(function (b) {
      if (!b.isBot) return;

      // модель бота живёт так же, как у сетевых игроков: ходьба, хвост, падение
      updateRemoteModel(b, dt);

      if (b.dead) {
        if (!isBombMode()) {
          b.respawnT -= dt;
          if (b.respawnT <= 0) { respawn(b); }
        }
        return;
      }
      if (b.blindT > 0) b.blindT = Math.max(0, b.blindT - dt);
      if (b.stunT > 0) b.stunT = Math.max(0, b.stunT - dt);
      if (G.noBotAI) { b.vel.set(0, 0, 0); return; }
      if (b.blindT > 0) {
        b.aimAt = null;
        b.vel.x = 0; b.vel.z = 0;
        b.vel.y -= GRAVITY * dt;
        physics(b, dt);
        b.speed2d = 0;
        return;
      }
      // в закупке и на итогах раунда боты стоят на месте
      if (G.matchActive && G.phase !== 'live') {
        b.vel.set(0, 0, 0);
        botLookIdle(b, dt);
        return;
      }

      if (!b.lastSeen) b.lastSeen = { x: b.pos.x, z: b.pos.z, t: -99 };
      if (b.reactT === undefined) b.reactT = 0;
      b.reactT = Math.max(0, b.reactT - dt);

      // поза: боты иногда приседают, чтобы бой выглядел живее
      b.crouchT = (b.crouchT || 0) - dt;
      if (b.crouchT <= 0) {
        const near = b.aimAt && !b.aimAt.dead;
        b.crouch = !b.crouch && !!near && Math.random() < 0.3;
        b.crouchT = b.crouch ? (0.9 + Math.random() * 0.9) : (2 + Math.random() * 2.5);
      }
      b.crouchAmt += ((b.crouch ? 1 : 0) - (b.crouchAmt || 0)) * Math.min(1, 10 * dt);

      // --- восприятие: ближайший видимый противник ---
      b.losT = (b.losT || 0) - dt;
      if (b.losT <= 0) {
        b.losT = 0.2;
        let best = null, bd = 1e9;
        G.players.forEach(function (o) {
          if (o === b || o.dead) return;
          if (!isEnemy(b, o)) return;
          const raw = o.pos.distanceTo(b.pos);
          if (raw > 27) return;
          // раньше боты намеренно охотились на игрока; теперь цель — ближайший
          // противник (игрок даже чуть в приоритете по дистанции, но без наводки)
          const score = raw * (o.isMe ? 1.08 : 1);
          if (score < bd && hasLOS(b, o)) { bd = score; best = o; }
        });
        if (best && best !== b.aimAt) b.reactT = 0.45 + Math.random() * 0.4;
        b.aimAt = best;
      }
      const target = botTarget(b);
      if (target) {
        b.lastSeen.x = target.pos.x;
        b.lastSeen.z = target.pos.z;
        b.lastSeen.t = G.time;
      }

      // --- решение: цель раунда (рыба) важнее патруля ---
      const objective = botBombTask(b, dt);
      if (objective) {
        if (target) actAimShoot(b);
        else botLookIdle(b, dt);
      } else {
        if (!b.bt) {
          b.bt = makeBotTree();
          b.bb = new B3.Blackboard();
        }
        b.bt.tick(b, b.bb);
        if (!target) botLookIdle(b, dt);
      }

      b.vel.y -= GRAVITY * dt;
      physics(b, dt);
      b.speed2d = Math.hypot(b.vel.x, b.vel.z);
    });
  }

  function hasLOS(a, b) {
    if (b && b.pos && inSmoke(b.pos.x, b.pos.y + 1.1, b.pos.z)) return false;
    const ox = a.pos.x, oy = a.pos.y + 1.42, oz = a.pos.z;
    const dx = b.pos.x - ox, dy = (b.pos.y + 1.2) - oy, dz = b.pos.z - oz;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.2) return true;
    const hit = World.raycast(ox, oy, oz, dx / d, dy / d, dz / d, d - 0.7);
    return !hit;
  }

  function botShoot(b, target, dist) {
    const eye = new THREE.Vector3(b.pos.x, b.pos.y + 1.45, b.pos.z);
    const aimY = target.pos.y + (Math.random() < 0.05 ? 1.46 : 1.05);
    const dir = new THREE.Vector3(target.pos.x - eye.x, aimY - eye.y, target.pos.z - eye.z).normalize();
    // разброс шире: попадания теперь не «все подряд», а через раз-два
    const err = 0.045 + (1 - b.skill) * 0.13;
    dir.x += (Math.random() - .5) * err * 2;
    dir.y += (Math.random() - .5) * err * 1.4;
    dir.z += (Math.random() - .5) * err * 2;
    dir.normalize();

    const wh = World.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 60);
    let ph = raycastPlayers(eye, dir, wh ? wh.t : 60, b.id);
    if (ph && isBombMode() && ph.p.team === b.team) ph = null;
    const endT = (ph && (!wh || ph.t < wh.t)) ? ph.t : (wh ? wh.t : 60);
    const end = eye.clone().addScaledVector(dir, endT);

    spawnTracer(eye, end);
    spawnFlash(eye, end);
    charWeaponFire(b);
    // звук выстрела бота
    const distToMe = b.pos.distanceTo(G.me ? G.me.pos : end);
    Snd.shot('rifle', distToMe, panOf(b.pos), false);

    if (ph) {
      // урон снижен: бот больше не убивает с трёх попаданий
      const w = { dmg: 3.5 + b.skill * 2.8, headMul: 1.5 };
      let dmg = w.dmg * Math.pow(0.985, Math.max(0, dist - 10));
      if (ph.head) dmg *= w.headMul;
      dmg = Math.round(dmg * dmgMul());
      if (ph.p.isMe) {
        damageLocal(dmg, ph.head, b.name, b.id, b.pos);
      } else {
        // бот против бота
        const t = ph.p;
        if (t.isBot && !t.dead) {
          t.hp -= dmg;
          if (t.hp <= 0) {
            t.hp = 0; t.dead = true; t.deathT = 0; t.respawnT = RESPAWN_TIME + 1;
            dropWeapons(t);
            if (t.model) t.model.userData.parts.body.rotation.x = -Math.PI / 2.2;
            addScore(b.id, b.name, 1, 0);
            addScore(t.id, t.name, 0, 1);
            addKillFeed(b.name, t.name, 'ak', ph.head, false);
          }
        }
      }
    } else if (wh) {
      spawnImpact(wh, dir);
    }
  }

  const _panV = new THREE.Vector3(), _panR = new THREE.Vector3(1, 0, 0);
  function panOf(pos) {
    if (!G.camera) return 0;
    _panV.subVectors(pos, G.camera.position).normalize();
    _panR.set(1, 0, 0).applyQuaternion(G.camera.quaternion);
    return Math.max(-1, Math.min(1, _panV.dot(_panR)));
  }

  // ============================================================
  //  СЕТЬ
  // ============================================================
  // все участники комнаты (в онлайне) — из списка Net.peers, одинакового у всех:
  // до старта матча удалённые игроки ещё не присылали state, поэтому G.players
  // у каждого клиента содержит только его самого
  function onlineRoster() {
    const ids = [];
    if (G.mode === 'online' && Net.peers) {
      (Net.peers() || []).forEach(function (pp) {
        if (pp && pp.id && ids.indexOf(pp.id) < 0) ids.push(pp.id);
      });
      if (G.me && ids.indexOf(G.me.id) < 0) ids.push(G.me.id);
      G.players.forEach(function (p) { if (!p.isBot && ids.indexOf(p.id) < 0) ids.push(p.id); });
    } else {
      G.players.forEach(function (p) { if (ids.indexOf(p.id) < 0) ids.push(p.id); });
      if (G.me && ids.indexOf(G.me.id) < 0) ids.push(G.me.id);
    }
    ids.sort();
    return ids;
  }

  function ensureOnlinePlayers() {
    if (G.mode !== 'online' || !Net.peers) return;
    (Net.peers() || []).forEach(function (pp) {
      if (!pp || !pp.id || (G.me && pp.id === G.me.id)) return;
      ensureRemotePlayer(pp.id, pp.name);
    });
  }

  function ensureRemotePlayer(id, name) {
    let p = G.players.get(id);
    if (p) {
      if (name && p.name !== name) p.name = name;
      return p;
    }
    p = makePlayer(id, name || id, false);
    p.palette = hashPalette(id);
    p.skinId = '';
    p.pos.set(0, 0, 0);
    G.players.set(id, p);
    createModel(p);
    p.model.visible = false;
    addScore(id, p.name, 0, 0);
    // подключился в бою: сразу выдаём команду
    if (isBombMode()) {
      if (G.teamMap && G.teamMap[id]) p.team = G.teamMap[id];
      else {
        const a = countTeam('atk'), d = countTeam('def');
        p.team = (a <= d) ? 'atk' : 'def';
      }
      if (G.matchActive && G.phase === 'live') respawn(p);
    }
    return p;
  }

  function hashPalette(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
    return h % 4;
  }

  function removeRemotePlayer(id) {
    const p = G.players.get(id);
    if (!p) return;
    removeModel(p);
    G.players.delete(id);
  }

  function handleNetMessage(msg) {
    if (msg.t === 'map') {
      if (msg.m && World.list.indexOf(msg.m) >= 0) {
        if (msg.h) {
          // выбор хоста — принимаем
          G.roomMap = msg.m;
          updateLobbyMap();
          renderLobbyMapPick();
        } else if (Net.isHost && Net.isHost()) {
          // предложение от другого игрока: хост принимает и подтверждает
          setRoomMap(msg.m, true);
        }
      }
      return;
    }
    if (msg.t === 'mode') {
      if (msg.m) {
        if (msg.h) { G.roomMode = msg.m; renderLobbyModePick(); }
        else if (Net.isHost && Net.isHost()) setRoomMode(msg.m, true);
      }
      return;
    }
    if (msg.t === 'mods') {
      // модификаторы меняет только хост и только в лобби до старта боя
      if (msg.h && G.state === 'lobby' && !G.matchActive) {
        const next = modsParse(msg.m);
        const changed = JSON.stringify(modsPack(next)) !== JSON.stringify(modsPack(G.roomMods));
        G.roomMods = next;
        if (changed) renderLobbyMods();
      }
      return;
    }
    if (msg.t === 'match') {
      if (msg.m && World.list.indexOf(msg.m) >= 0) G.roomMap = msg.m;
      if (msg.g) G.roomMode = msg.g;
      if (msg.mods) G.roomMods = modsParse(msg.mods);
      if (msg.tm) applyTeams(msg.tm);
      if (G.state !== 'play') startMatch(true);
      else if (msg.tm) applyTeams(msg.tm);
      return;
    }
    if (msg.t === 'teams') { applyTeams(msg.tm); return; }
    if (msg.t === 'matchEnd') {
      if (G.state === 'summary') return;
      hideRoundEnd();
      showSummary(G.roundWins > G.roundLoses);
      return;
    }
    if (msg.t === 'sync') { if (!isHost()) applySync(msg); return; }
    if (msg.t === 'buse') {
      const u = G.players.get(msg.f);
      if (u) u.useHold = !!msg.on;
      return;
    }
    if (msg.t === 'ready') {
      // готовность из другой фазы (лобби / прошлый раунд) не засчитываем
      const scopeNow = G.state === 'lobby' ? 'lobby' : G.phase;
      if (msg.sc && msg.sc !== scopeNow) return;
      if (!G.ready) G.ready = {};
      G.ready[msg.f] = !!msg.on;
      const rp = G.players.get(msg.f);
      if (rp) rp.ready = !!msg.on;
      renderStartButton();
      updateShopReadyLabel();
      if (G.state === 'lobby' && Net.peers) renderLobbyPlayers(Net.peers());
      // бой в закупке начинается только когда «В БОЙ» нажали все игроки
      checkBuyReady();
      return;
    }
    if (msg.t === 'dropReq') {
      if (!isHost() || !msg.list) return;
      msg.list.forEach(function (d) { spawnDrop(d.w, d.a, d.r, d.x, d.z, d.s, d.y); });
      return;
    }
    if (msg.t === 'pick') {
      if (G.drops) {
        let best = null, bd = 3;
        G.drops.forEach(function (d) {
          if (d.kind !== msg.k) return;
          const dist = Math.hypot(d.x - (msg.x || 0), d.z - (msg.z || 0));
          if (dist < bd) { bd = dist; best = d; }
        });
        if (best) removeDrop(best);
      }
      return;
    }
    if (msg.t === 'bomb') {
      if (!isBombMode()) return;
      if (msg.a === 'state') { applyBombState(msg); return; }
      if (msg.a === 'planted') {
        const B = G.bomb;
        if (B && !B.planted) {
          B.planted = true; B.carrier = null; B.site = msg.s || 'A';
          B.x = msg.x; B.z = msg.z; B.fuse = 40; B.dropped = false;
          placeBombMesh(B.x, B.z, true); updateCarrierVisuals();
        }
        return;
      }
      if (msg.a === 'defused') { if (G.bomb) G.bomb.defused = true; return; }
      if (msg.a === 'boom') { if (G.bomb) G.bomb.exploded = true; return; }
      if (msg.a === 'drop') { if (G.bomb) { G.bomb.carrier = null; G.bomb.dropped = true; G.bomb.x = msg.x; G.bomb.z = msg.z; placeBombMesh(msg.x, msg.z, false); updateCarrierVisuals(); } return; }
      if (msg.a === 'carry') { if (G.bomb) { G.bomb.carrier = msg.id; G.bomb.dropped = false; if (bombVis.mesh) bombVis.mesh.visible = false; updateCarrierVisuals(); } return; }
      return;
    }
    if (msg.t === 'round') {
      // раунды ведёт хост: закупка, бой, итоги
      const rn = (typeof msg.rn === 'number' && msg.rn > 0) ? msg.rn : G.round;
      if (msg.ph === 'buy') {
        G.round = rn;
        startRound(rn, true);
      } else if (msg.ph === 'live') {
        beginLive();
      } else if (msg.ph === 'end') {
        if (G.phase === 'live') endRound(msg.w, msg.r);
        G.endT = Math.max(G.endT || 0, 6);
      }
      return;
    }
    if (msg.t === 'state') {
      const p = ensureRemotePlayer(msg.f, msg.n);
      if (typeof msg.k === 'number' && p.palette !== msg.k && G.state === 'play') {
        p.palette = msg.k;
        removeModel(p);
        createModel(p);
        p.model.visible = true;
      }
      p.target.x = msg.x; p.target.y = msg.y; p.target.z = msg.z;
      p.target.yaw = msg.yaw; p.target.pitch = msg.pitch || 0;
      p.target.crouch = !!msg.c;
      // оружие и скин в руках удалённого игрока
      const sk = (typeof msg.sk === 'string' && Skins.defById(msg.sk)) ? msg.sk : '';
      if (sk !== (p.skinId || '')) {
        p.skinId = sk;
        if (p.model) syncCharacterWeapon(p);
      }
      if (msg.w && WEAPONS[msg.w] && p.weapon !== msg.w) {
        p.weapon = msg.w;
        if (p.model) { syncCharacterWeapon(p); charWeaponSwitch(p); }
      }
      const wasDead = p.dead;
      p.dead = !!msg.d;
      p.lastSeen = G.time;
      if (!p._init) {
        p._init = true;
        p.pos.set(msg.x, msg.y, msg.z);
        p.yaw = msg.yaw;
        p.lastPos.copy(p.pos);
        if (p.model) p.model.position.copy(p.pos);
      }
      // игрок возродился: убираем позу трупа и возвращаем модель в стойку
      if (wasDead && !p.dead && p.model) {
        p.deathT = 0;
        p.model.visible = true;
        p.model.userData.parts.body.rotation.x = 0;
        p.model.userData.parts.body.position.y = 0;
        p.model.position.copy(p.pos);
        p.lastPos.copy(p.pos);
      }
      if (p.model && !p.model.visible && !p.dead) p.model.visible = true;
      return;
    }
    if (msg.t === 'act') {
      const p = G.players.get(msg.f);
      if (!p || p.isMe) return;
      if (msg.a === 'reload') charWeaponReload(p, msg.d);
      else if (msg.a === 'swing') charWeaponSwing(p);
      else if (msg.a === 'switch') {
        if (msg.w && WEAPONS[msg.w]) {
          p.weapon = msg.w;
          if (p.model) { syncCharacterWeapon(p); charWeaponSwitch(p); }
        }
      }
      return;
    }
    if (msg.t === 'nade') { spawnRemoteNade(msg); return; }
    if (msg.t === 'gexp') {
      if (!msg.p) return;
      if (msg.id) removeRemoteProj(msg.id);
      const gt = (!msg.g || !GRENADES[msg.g]) ? 'he' : msg.g;
      const g = GRENADES[gt];
      const pos = new THREE.Vector3(msg.p[0], msg.p[1], msg.p[2]);
      if (gt === 'flash') flashBlast(pos, g);
      else if (gt === 'he') explode(pos, g.radius, g.dmg, msg.f, msg.n, 'he', true);
      else if (gt === 'smoke') spawnSmoke(pos, g);
      else if (gt === 'molotov') spawnFire(pos.x, pos.y, pos.z, g, true);
      return;
    }
    if (msg.t === 'shot') {
      const p = G.players.get(msg.f);
      if (!p) return;
      if (msg.w && WEAPONS[msg.w] && p.weapon !== msg.w) {
        p.weapon = msg.w;
        if (p.model) { syncCharacterWeapon(p); charWeaponSwitch(p); }
      }
      charWeaponFire(p);
      const o = msg.o ? new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2])
        : new THREE.Vector3(p.pos.x, p.pos.y + 1.5, p.pos.z);
      let end = null;
      if (msg.e) {
        end = new THREE.Vector3(msg.e[0], msg.e[1], msg.e[2]);
      } else if (msg.d) {
        const d = new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]).normalize();
        const wh = World.raycast(o.x, o.y, o.z, d.x, d.y, d.z, 130);
        end = wh ? new THREE.Vector3(wh.x, wh.y, wh.z) : o.clone().addScaledVector(d, 130);
      }
      if (!end) return;
      spawnTracer(o, end);
      spawnFlash(o, end);
      const wDef = WEAPONS[msg.w];
      const sndKind = (wDef && wDef.sound && wDef.sound !== 'melee') ? wDef.sound
        : msg.w === 'pistol' ? 'pistol' : msg.w === 'smg' ? 'smg'
          : msg.w === 'shotgun' ? 'shotgun' : 'rifle';
      Snd.shot(sndKind, p.pos.distanceTo(G.me.pos), panOf(p.pos), false);
      if (wDef && wDef.rocket) spawnRemoteRocket(msg);
      return;
    }
    if (msg.t === 'hit') {
      if (msg.to !== Net.id) return;
      const shooter = G.players.get(msg.f);
      const hitDef = WEAPONS[msg.w];
      const explosive = (msg.w === 'he' || msg.w === 'molotov' || !!(hitDef && hitDef.rocket));
      if (!shooter || (shooter.dead && !explosive)) return;
      let amount = Number(msg.amount);
      if (!isFinite(amount) || amount <= 0) return;
      // античит: урон и темп стрельбы проверяем по оружию, из которого стреляли
      const w = WEAPONS[msg.w];
      if (w) {
        // предел с учётом модификатора урона: его видят оба клиента из match
        const cap = (w.dmg * (msg.head ? Math.max(1, w.headMul) : 1) * 1.4 + 2) * dmgMul();
        if (amount > cap) amount = cap;
        const perShot = Math.max(1, w.pellets || 1);
        const maxPerSec = Math.max(6, (w.rpm / 60) * perShot * 1.8);
        G._hitRate = G._hitRate || {};
        const st = G._hitRate[msg.f] || (G._hitRate[msg.f] = { t: G.time, n: 0 });
        if (G.time - st.t > 1) { st.t = G.time; st.n = 0; }
        st.n++;
        if (st.n > maxPerSec) return;
      }
      damageLocal(amount, !!msg.head, msg.n || '?', msg.f, shooter.pos);
      return;
    }
    if (msg.t === 'died') {
      const victim = G.players.get(msg.f);
      if (victim) {
        victim.dead = true;
        victim.deathT = 0;
        victim.respawnT = RESPAWN_TIME;
        if (victim.model) victim.model.userData.parts.body.rotation.x = -Math.PI / 2.2;
      }
      // лежащее оружие создаёт только хост, остальные ждут sync
      if (isHost() && msg.f !== Net.id && msg.drop) {
        msg.drop.forEach(function (d) { spawnDrop(d.w, d.a, d.r, d.x, d.z, d.s, d.y, true); });
      }
      if (msg.byId && msg.byId !== 'undefined') addScore(msg.byId, msg.by || '?', 1, 0);
      addScore(msg.f, msg.n || '?', 0, 1);
      addKillFeed(msg.by || '?', msg.n || '?', msg.w || 'ak', !!msg.head, msg.byId === Net.id);
      if (msg.byId === Net.id) {
        showKillBanner(msg.head ? 'ХЕДШОТ' : 'ЛИКВИДАЦИЯ');
        Snd.killConfirmed();
        awardKillXp(!!msg.head);
        awardKillMoney(!!msg.head);
        checkWin();
      }
      return;
    }
    if (msg.t === 'spawn') {
      const p = ensureRemotePlayer(msg.f, msg.n);
      p.dead = false;
      p.target.x = msg.x; p.target.y = msg.y; p.target.z = msg.z;
      if (p.model) { p.model.visible = true; p.model.userData.parts.body.rotation.x = 0; }
      return;
    }
    if (msg.t === 'chat') {
      addChat(msg.n || '?', msg.m || '');
      return;
    }
  }

  function onPeers(list) {
    if (G.state === 'lobby') {
      renderLobbyPlayers(list);
      renderLobbyMods();
      if (list.length >= 2) maybeAutoStart();
    }
    // добавляем/убираем удалённых игроков
    const ids = new Set();
    list.forEach(function (p) { if (!p.me) ids.add(p.id); });
    G.players.forEach(function (p, id) {
      if (!p.isBot && !p.isMe && !ids.has(id)) removeRemotePlayer(id);
    });
  }

  function sendState() {
    if (G.mode !== 'online' || !G.me) return;
    const eq = Profile.equippedItem(G.me.weapon);
    Net.send({
      t: 'state',
      x: +G.me.pos.x.toFixed(2), y: +G.me.pos.y.toFixed(2), z: +G.me.pos.z.toFixed(2),
      yaw: +G.me.yaw.toFixed(3), pitch: +G.me.pitch.toFixed(3),
      c: G.me.crouch ? 1 : 0, d: G.me.dead ? 1 : 0, k: G.me.palette | 0,
      w: G.me.weapon, sk: eq ? eq.def : ''
    });
  }

  // ============================================================
  //  UI
  // ============================================================
  function updateAmmoHud() {
    const p = G.me;
    if (!p) return;
    const w = WEAPONS[p.weapon] || WEAPONS.pistol;
    const st = p.weapons[p.weapon] || { ammo: 0, reserve: 0 };
    let dispName = w.name;
    if (w.throwable) {
      const gd = GRENADES[p.nadeType] || { name: 'ГРАНАТА' };
      dispName = gd.name;
      const inf = nadeInf();
      el.ammoVal.textContent = inf ? '∞' : (p.nadeCount | 0);
      el.ammoRes.textContent = '';
      el.ammoVal.classList.toggle('low', !inf && !p.nadeCount);
    } else if (w.melee) {
      el.ammoVal.textContent = '∞';
      el.ammoRes.textContent = '';
      el.ammoVal.classList.remove('low');
    } else {
      el.ammoVal.textContent = st.ammo;
      el.ammoRes.textContent = '/ ∞';
      el.ammoVal.classList.toggle('low', st.ammo <= Math.ceil(magOf(w) * 0.25));
    }
    el.weaponName.textContent = dispName;
    const sw = $('btnSwitch');
    if (sw) sw.dataset.slot = w.slot || 'secondary';
    const swn = $('switchWeaponName');
    if (swn) swn.textContent = dispName;
  }

  // ============================================================
  //  МАГАЗИН И РАУНДЫ: ИНТЕРФЕЙС
  // ============================================================
  function updateRoundHud() {
    const rv = $('roundVal');
    if (rv) rv.textContent = (G.round || 1) + '/' + ROUNDS_TOTAL;
    const mv = $('moneyVal');
    if (mv) mv.textContent = '$' + Math.max(0, Math.round(G.money || 0));
    const sm = $('shopMoney');
    if (sm) sm.textContent = Math.max(0, Math.round(G.money || 0));
    const sr = $('shopRound');
    if (sr) sr.textContent = G.round || 1;
    const bsh = $('btnShop');
    if (bsh) {
      const show = G.state === 'play' && G.matchActive && G.phase === 'buy' && !G.me.dead;
      bsh.classList.toggle('hidden', !show);
    }
  }

  function openShop(force) {
    if (!G.me || G.state !== 'play') return;
    if (G.matchActive && G.phase !== 'buy' && !force) return;
    // снова открыли магазин во время закупки — значит ещё покупаем, снимаем готовность
    if (G.mode === 'online' && G.matchActive && G.phase === 'buy' && G.ready && G.ready[Net.id]) {
      setReady(false);
    }
    G.shopOpen = true;
    const box = $('shop');
    if (box) box.classList.remove('hidden');
    if (G.matchActive && G.phase === 'buy') G.me.phaseFreeze = true;
    renderShop();
    updateShopReadyLabel();
  }

  function closeShop(silent) {
    G.shopOpen = false;
    const box = $('shop');
    if (box) box.classList.add('hidden');
    if (!silent && G.matchActive && G.phase !== 'buy') G.me.phaseFreeze = false;
  }

  function toggleShop() {
    if (G.state !== 'play') return;
    if (G.shopOpen) closeShop(); else openShop();
  }

  function statK(w) {
    const dmgTotal = w.dmg * (w.pellets > 1 ? Math.min(w.pellets, 5) * 0.42 : 1);
    return {
      dmg: Math.min(1, dmgTotal / 110),
      rate: Math.min(1, w.rpm / 900),
      acc: Math.min(1, Math.max(0, (6 - (w.spreadAim || 0)) / 6)),
      ctrl: Math.min(1, Math.max(0, (3.4 - (w.recoil || 0)) / 3.4))
    };
  }

  function renderShop() {
    const grid = $('shopGrid');
    const cats = $('shopCats');
    if (!grid || !cats) return;
    updateRoundHud();
    const st = $('shopTime');
    if (st) st.textContent = Math.max(0, Math.ceil(G.buyTime || 0));

    cats.innerHTML = '';
    WEAPON_CATS.forEach(function (c) {
      const b = document.createElement('button');
      b.className = 'chip' + (G.shopCat === c.id ? ' on' : '');
      b.textContent = c.name;
      b.addEventListener('click', function () {
        Snd.ui();
        G.shopCat = c.id;
        renderShop();
      });
      cats.appendChild(b);
    });

    grid.innerHTML = '';
    if (G.shopCat === 'nade') {
      const inf = nadeInf();
      const nm = modOn('nades');
      Object.keys(GRENADES).forEach(function (id) {
        const g = GRENADES[id];
        const have = G.me.nadeType === id && (G.me.nadeCount > 0 || inf);
        const poor = !have && !nm && (G.money || 0) < g.price;
        const b = document.createElement('button');
        b.className = 'wcard' + (have ? ' owned' : '') + (poor ? ' poor' : '');
        b.innerHTML =
          '<div class="wc-top"><span class="wc-name">' + esc(g.name) + '</span>' +
          '<span class="wc-price">' + (have ? (inf ? '∞' : 'В РУКАХ') : (nm ? 'БЕСПЛАТНО' : ('$' + g.price))) + '</span></div>' +
          '<div class="wc-type">' + (inf ? 'ГРАНАТА · БЕСКОНЕЧНО' : (nm ? 'ГРАНАТА · ПО МОДИФИКАТОРУ' : 'ГРАНАТА · В БОЙ БЕРЁТСЯ ОДНА')) + '</div>' +
          '<div class="wc-type">' + esc(g.desc) + '</div>';
        b.addEventListener('click', function () { buyGrenade(id); });
        grid.appendChild(b);
      });
      return;
    }
    Object.keys(WEAPONS).forEach(function (id) {
      const w = WEAPONS[id];
      if (w.cat !== G.shopCat || w.throwable) return;
      const owned = ownsWeapon(G.me, id);
      const held = !isBombMode() && weaponInSlot(G.me, id);
      const poor = !owned && (G.money || 0) < w.price;
      const b = document.createElement('button');
      b.className = 'wcard' + (owned ? ' owned' : '') + (poor ? ' poor' : '');
      const typeName = (WEAPON_CATS.filter(function (c) { return c.id === w.cat; })[0] || {}).name || '';
      const k = statK(w);
      function bar(label, v) {
        return '<div class="wstat"><span>' + label + '</span><i><b style="width:' +
          Math.round(v * 100) + '%"></b></i></div>';
      }
      // в «Бойне» оружие не копится: в карточке — то, что сейчас в слоте, остальное по цене
      const priceLabel = held
        ? (G.me.weapon === id ? 'В РУКАХ' : 'У ВАС')
        : (owned ? 'КУПЛЕНО' : (w.price ? '$' + w.price : 'БЕСПЛАТНО'));
      b.innerHTML =
        '<div class="wc-top"><span class="wc-name">' + esc(w.name) + '</span>' +
        '<span class="wc-price">' + priceLabel + '</span></div>' +
        '<div class="wc-type">' + typeName + ' · ' + magOf(w) + ' патр. · ' + w.rpm + ' в/м' +
        (w.scope ? ' · ОПТИКА' : '') + '</div>' +
        '<div class="wc-stats">' + bar('УРОН', k.dmg) + bar('ТЕМП', k.rate) +
        bar('ТОЧНОСТЬ', k.acc) + bar('КОНТРОЛЬ', k.ctrl) + '</div>';
      b.addEventListener('click', function () {
        if (owned) {
          Snd.ui();
          equipWeapon(id);
          closeShop();
          return;
        }
        buyWeapon(id);
      });
      grid.appendChild(b);
    });
  }

  function shopDenied() {
    const card = $('shopGrid');
    if (!card) return;
    card.classList.remove('denied');
    void card.offsetWidth;
    card.classList.add('denied');
  }

  function buyWeapon(id) {
    const w = WEAPONS[id];
    const p = G.me;
    if (!w || !p) return false;
    if (G.matchActive && G.phase !== 'buy') return false;
    if (!isBombMode()) {
      // «Бойня»: оружие не копится — чтобы взять другое, надо купить его заново;
      // прежнее из того же слота (пистолет↔пистолет, основное↔основное) пропадает
      if (w.slot === 'knife' || weaponInSlot(p, id)) {
        if (p.weapon !== id) equipWeapon(id);
        return false;
      }
      if ((G.money || 0) < w.price) { shopDenied(); return false; }
      G.money -= w.price;
      const oldId = w.slot === 'primary' ? p.primary : p.secondary;
      if (oldId && oldId !== id) removeWeaponFromPlayer(p, oldId);
      if (!ownsWeapon(p, id)) giveWeapon(p, id);
      else {
        p.weapons[id] = { ammo: magOf(w), reserve: reserveOf(w) };
        if (w.slot === 'primary') p.primary = id; else p.secondary = id;
      }
      equipWeapon(id);
      Snd.buy();
      updateRoundHud();
      renderShop();
      return true;
    }
    if (ownsWeapon(p, id)) { equipWeapon(id); return false; }
    if ((G.money || 0) < w.price) { shopDenied(); return false; }
    G.money -= w.price;
    giveWeapon(p, id);
    equipWeapon(id);
    Snd.buy();
    updateRoundHud();
    renderShop();
    return true;
  }

  function buyGrenade(id) {
    const g = GRENADES[id], p = G.me;
    if (!g || !p) return false;
    if (G.matchActive && G.phase !== 'buy') return false;
    if (modOn('nades')) {
      if (p.nadeType === id && p.nadeCount > 0) return false;
      p.nadeType = id;
      p.nadeCount = nadeModCount();
      Snd.buy();
      updateRoundHud();
      renderShop();
      return true;
    }
    if (p.nadeType === id && p.nadeCount > 0) return false;
    if ((G.money || 0) < g.price) { shopDenied(); return false; }
    G.money -= g.price;
    p.nadeType = id;
    p.nadeCount = 1;
    Snd.buy();
    updateRoundHud();
    renderShop();
    return true;
  }

  function showRoundEnd(won, best, kills) {
    const box = $('roundEnd');
    if (!box) return;
    closeShop(true);
    $('reRound').textContent = G.round;
    const t = $('reTitle');
    t.textContent = won ? 'РАУНД ВАШ' : 'РАУНД ЗАВЕРШЁН';
    t.classList.toggle('lose', !won);
    $('reScore').textContent = G.roundReason
      ? (G.roundReason + ' · СЧЁТ ' + (G.teamWins.atk || 0) + ':' + (G.teamWins.def || 0))
      : ('ЛИДЕР: ' + ((best && best.name) || '—') + ' · ' + Math.max(0, kills) + ' УБИЙСТВ');
    const gain = won ? WIN_MONEY : LOSS_MONEY;
    $('reMoney').textContent = '+$' + gain + ' · ВСЕГО $' + Math.max(0, Math.round(G.money));
    $('reNext').textContent = Math.ceil(G.endT);
    box.classList.remove('hidden');
  }

  function hideRoundEnd() {
    const box = $('roundEnd');
    if (box) box.classList.add('hidden');
  }

  // ============================================================
  //  ПРИЦЕЛ СНАЙПЕРКИ
  // ============================================================
  function updateScope(dt) {
    const p = G.me;
    if (!p) return;
    const w = currentWeapon();
    const active = !p.dead && G.state === 'play' && (!G.matchActive || G.phase === 'live') && p.reloading <= 0;
    // плавный коэффициент прицеливания для зума и прицела
    const wantAds = (aiming() && active && !G.vmMelee) ? 1 : 0;
    G.adsK = (G.adsK || 0) + (wantAds - (G.adsK || 0)) * Math.min(1, (wantAds ? 14 : 11) * dt);
    if (G.adsK < 0.002) G.adsK = 0;
    const canScope = !!(w && w.scope) && aiming() && active;
    if (canScope !== G.scoped) {
      G.scoped = canScope;
      const hud = $('hud');
      if (hud) hud.classList.toggle('scoped', canScope);
      const sc = $('scope');
      if (sc) sc.classList.toggle('hidden', !canScope);
      if (canScope) Snd.scopeIn();
    }
    const base = G.fov || 74;
    // лёгкое приближение при прицеливании даже без оптики + короткий импульс FOV от выстрела/удара
    G.fovKick = (G.fovKick || 0) * Math.exp(-11 * Math.max(0, dt || 0));
    if (G.fovKick < 0.008) G.fovKick = 0;
    const adsFov = base * (1 - 0.12 * (G.adsK || 0));
    const target = G.scoped ? (w.zoomFov || 24) : (adsFov + (G.fovKick || 0));
    if (Math.abs(G.camera.fov - target) > 0.03) {
      const k = G.scoped ? 16 : 12;
      G.camera.fov += (target - G.camera.fov) * Math.min(1, k * dt);
      G.camera.updateProjectionMatrix();
    }
  }
  // ============================================================
  //  HUD РЫБЫ-БОМБЫ
  // ============================================================
  function updateBombHud() {
    const info = $('bombInfo');
    const tb = $('tbTeam');
    const btn = $('btnBomb');
    const show = isBombMode() && G.matchActive && G.state === 'play';
    if (info) info.classList.toggle('hidden', !show);
    if (tb) tb.classList.toggle('hidden', !show);
    if (!show) {
      if (btn) btn.classList.add('hidden');
      return;
    }
    const B = G.bomb;
    const mine = myTeam();
    const tv = $('teamVal');
    if (tv) {
      tv.textContent = (G.teamWins.atk || 0) + ' : ' + (G.teamWins.def || 0);
      tv.className = mine === 'atk' ? 'atk' : mine === 'def' ? 'def' : '';
    }
    if (!B || !info) return;

    const dist = (G.me && !G.me.dead) ? Math.hypot(G.me.pos.x - B.x, G.me.pos.z - B.z) : 999;
    const planted = !!(B.planted && !B.defused && !B.exploded);
    let title = 'РЫБА', hint = '', act = 0, actMax = 0, actLabel = '';

    // таймер фитиля
    if (planted) {
      const t = Math.max(0, B.fuse);
      title = 'РЫБА НА ' + B.site;
      hint = B.defuse > 0 ? 'ОБЕЗВРЕЖИВАНИЕ…'
        : (mine === 'def'
          ? (dist <= 2.2 ? 'ДЕРЖИТЕ E — РАЗМИНИРОВАТЬ' : 'ДОБЕРИТЕСЬ ДО РЫБЫ')
          : 'ОХРАНЯЙТЕ РЫБУ');
      if (B.defuse > 0 || (mine === 'def' && dist <= BOMB_USE_RANGE)) {
        act = B.defuse;
        actMax = BOMB_DEFUSE;
        actLabel = 'РАЗМИНИРОВАНИЕ';
      }
      const fw = $('bombFuseWrap'), fb = $('bombFuseBar'), fv = $('bombFuse'), ff = $('bombFuseFill');
      if (fw) fw.classList.remove('hidden');
      if (fb) fb.classList.remove('hidden');
      if (fv) {
        fv.textContent = Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
        fv.classList.toggle('low', t <= 10);
      }
      if (ff) ff.style.width = Math.round(Math.max(0, Math.min(1, t / BOMB_FUSE)) * 100) + '%';
    } else {
      const fw = $('bombFuseWrap'), fb = $('bombFuseBar');
      if (fw) fw.classList.add('hidden');
      if (fb) fb.classList.add('hidden');
      if (B.defused) {
        title = 'РЫБА ОБЕЗВРЕЖЕНА';
      } else if (B.exploded) {
        title = 'РЫБА ВЗОРВАЛАСЬ';
      } else if (B.carrier === (G.me && G.me.id)) {
        title = 'РЫБА У ВАС';
        const site = siteAt(G.me.pos.x, G.me.pos.z);
        if (site || B.plant > 0) {
          act = B.plant;
          actMax = BOMB_PLANT;
          actLabel = 'ЗАКЛАДКА';
        }
        hint = site ? 'ДЕРЖИТЕ E — ЗАЛОЖИТЬ НА ' + site.id : 'ИДИТЕ НА A ИЛИ B';
      } else if (B.carrier) {
        const c = G.players.get(B.carrier);
        const ally = c && c.team === mine;
        title = 'РЫБА У ' + (ally ? 'СОЮЗНИКА' : 'ВРАГА');
        hint = mine === 'def' ? 'НЕ ДАЙТЕ ЗАЛОЖИТЬ' : 'ПРИКРОЙТЕ НОСИЛЬЩИКА';
      } else if (B.dropped) {
        title = 'РЫБА НА ЗЕМЛЕ';
        hint = mine === 'def'
          ? 'НЕ ПОДПУСКАЙТЕ АТАКУЮЩИХ К РЫБЕ'
          : 'ПОДБЕРИТЕ ЕЁ';
      }
    }

    $('bombTitle').textContent = title;
    $('bombHint').textContent = hint;
    info.classList.toggle('def', mine === 'def');
    info.classList.toggle('alarm', planted);

    const actW = $('bombActWrap');
    if (actW) {
      actW.classList.toggle('hidden', !actMax);
      if (actMax) {
        $('bombActLabel').textContent = actLabel;
        $('bombActSec').textContent = act.toFixed(1) + ' / ' + actMax.toFixed(1);
        $('bombFill').style.width = Math.round(Math.max(0, Math.min(1, act / actMax)) * 100) + '%';
      }
    }

    const near = dist <= BOMB_USE_RANGE;
    const canPlant = !B.planted && G.me && B.carrier === G.me.id && !!siteAt(G.me.pos.x, G.me.pos.z);
    const canDefuse = B.planted && mine === 'def' && near && !B.defused;
    if (btn) {
      btn.classList.toggle('hidden', !(canPlant || canDefuse) || G.phase !== 'live' || !G.me || G.me.dead);
      const sp = btn.querySelector('span');
      if (sp) sp.textContent = canDefuse ? 'РАЗМИН' : 'ЗАЛОЖИТЬ';
    }
  }
  // ============================================================
  //  НАБЛЮДЕНИЕ ЗА СОЮЗНИКАМИ
  // ============================================================
  function spectateList() {
    const out = [];
    G.players.forEach(function (p) {
      if (!p || p === G.me || p.dead) return;
      if (isBombMode()) {
        if (!G.me || p.team !== G.me.team) return;
      }
      out.push(p);
    });
    return out;
  }

  function ensureSpectate() {
    const list = spectateList();
    if (!list.length) { G.spectate = null; return null; }
    let t = G.spectate ? G.players.get(G.spectate) : null;
    if (!t || t.dead) { t = list[0]; G.spectate = t.id; }
    return t;
  }

  function cycleSpectate(dir) {
    if (!G.me || !G.me.dead) return;
    const list = spectateList();
    if (!list.length) { G.spectate = null; updateSpectateHud(); return; }
    let i = 0;
    for (let k = 0; k < list.length; k++) if (list[k].id === G.spectate) { i = k; break; }
    i = (i + dir + list.length) % list.length;
    G.spectate = list[i].id;
    Snd.ui();
    updateSpectateHud();
  }

  function updateSpectateHud() {
    const box = $('spectate');
    if (!box) return;
    const show = isBombMode() && G.matchActive && G.state === 'play' && G.me && G.me.dead;
    box.classList.toggle('hidden', !show);
    const hud = document.getElementById('hud');
    if (hud) hud.classList.toggle('spectating', !!show);
    if (!show) return;
    const t = ensureSpectate();
    const name = $('specName');
    if (name) name.textContent = t ? t.name : 'НЕТ СОЮЗНИКОВ';
    const by = $('specBy');
    if (by) by.textContent = G.lastKillerName ? ('· ' + G.lastKillerName) : '';
  }

  function updateSpectateCamera() {
    if (!G.me || !G.me.dead || !isBombMode() || !G.matchActive) return false;
    const t = ensureSpectate();
    if (!t) return false;
    const eyeY = t.pos.y + (t.crouch ? 0.96 : 1.5);
    const cp = Math.cos(t.pitch);
    const fx = -Math.sin(t.yaw) * cp, fy = Math.sin(t.pitch), fz = -Math.cos(t.yaw) * cp;
    const rx = Math.cos(t.yaw), rz = -Math.sin(t.yaw);
    const ox = -fx * 1.85 + rx * 0.5;
    const oy = 0.38 - fy * 1.85;
    const oz = -fz * 1.85 + rz * 0.5;
    const od = Math.hypot(ox, oy, oz) || 1;
    let k = 1;
    const hit = World.raycast(t.pos.x, eyeY, t.pos.z, ox / od, oy / od, oz / od, od);
    if (hit && hit.t < od) k = Math.max(0.25, (hit.t - 0.25) / od);
    G.camera.position.set(t.pos.x + ox * k, eyeY + oy * k, t.pos.z + oz * k);
    G.camera.lookAt(t.pos.x + fx * 14, eyeY + fy * 14, t.pos.z + fz * 14);
    if (Math.abs(G.camera.fov - (G.fov || 74)) > 0.05) {
      G.camera.fov = G.fov || 74;
      G.camera.updateProjectionMatrix();
    }
    return true;
  }

  function clearScope() {
    G.scoped = false;
    const hud = $('hud');
    if (hud) hud.classList.remove('scoped');
    const sc = $('scope');
    if (sc) sc.classList.add('hidden');
  }
  // запись в DOM только при изменении значения — иначе каждые 80 мс
  // браузер пересчитывает стили и раскладку зря
  function setTxt(node, txt) {
    if (node && node._txt !== txt) { node._txt = txt; node.textContent = txt; }
  }
  function setCls(node, cls, on) {
    if (!node) return;
    const k = '_cl_' + cls;
    on = !!on;
    if (node[k] !== on) { node[k] = on; node.classList.toggle(cls, on); }
  }

  function updateHud(dt) {
    updateBombHud();
    const p = G.me;
    if (!p) return;

    // здоровье
    const hpR = Math.max(0, Math.round(p.hp));
    setTxt(el.hpText, String(hpR));
    if (G._hpDrawn !== hpR) { G._hpDrawn = hpR; drawHealthBar(p.hp); }

    // низкое здоровье: пульсирующая виньетка и сердцебиение
    const lowT = maxHp() * 0.35;
    const lowK = (!p.dead && p.hp <= lowT) ? Math.max(0, Math.min(1, (lowT - p.hp) / (maxHp() * 0.3))) : 0;
    const vg = $('vignette');
    if (vg) {
      setCls(vg, 'low', lowK > 0);
      if (lowK > 0) {
        const pulse = (0.55 + 0.45 * lowK).toFixed(2);
        if (G._vgPulse !== pulse) { G._vgPulse = pulse; vg.style.setProperty('--pulse', pulse); }
      }
    }
    setCls(el.hpText, 'low', lowK > 0.25);
    if (lowK > 0) {
      G.hbT = (G.hbT || 0) - dt;
      if (G.hbT <= 0) { G.hbT = 1.1 - 0.5 * lowK; Snd.heartbeat(lowK); }
    } else {
      G.hbT = 0;
    }

    // индикация включённых режимов на сенсорных кнопках
    setCls($('btnAim'), 'on', !!input.aimToggle);
    setCls($('btnCrouch'), 'on', p.crouch);
    // сброс оружия: показываем, только когда есть что выбросить
    const cw = WEAPONS[p.weapon];
    setCls($('btnDrop'), 'hidden', !(cw && cw.slot !== 'knife'));

    // прицел
    const w = currentWeapon();
    let spread = aiming() ? w.spreadAim : w.spreadHip;
    spread += (p.speed2d / 5.35) * w.moveSpread;
    if (!p.onGround) spread += 2.6;
    const px = (4 + spread * 3.2).toFixed(1);
    if (G._spreadPx !== px) {
      G._spreadPx = px;
      el.crosshair.style.setProperty('--spread', px + 'px');
    }

    // полоса перезарядки под прицелом
    const rb = $('reloadBar');
    if (rb) {
      const rl = !p.dead && p.reloading > 0 && w && w.reload > 0;
      setCls(rb, 'hidden', !rl);
      if (rl) {
        const rf = $('reloadFill');
        const k = Math.max(0, Math.min(1, 1 - p.reloading / w.reload));
        if (rf) rf.style.width = (k * 100).toFixed(1) + '%';
      }
    }
    // полоса силы броска гранаты (пока держим кнопку)
    const ncb = $('nadeCharge');
    if (ncb) {
      const nc = !p.dead && w && w.throwable && G.nadeCharge >= 0;
      setCls(ncb, 'hidden', !nc);
      if (nc) {
        const ncf = $('nadeChargeFill');
        const k = Math.max(0, Math.min(1, G.nadeCharge / NADE_CHARGE_MAX));
        if (ncf) {
          ncf.style.width = (k * 100).toFixed(1) + '%';
          ncf.style.background = k < 0.34 ? 'linear-gradient(90deg,#4fb36a,#8fd16a)'
            : k < 0.67 ? 'linear-gradient(90deg,#b9c24f,#ffd166)'
              : 'linear-gradient(90deg,#ff9d2e,#ff5a2e)';
        }
      }
    }
    // прицел слегка растворяется при прицеливании
    setCls(el.crosshair, 'ads', (G.adsK || 0) > 0.55);

    // радар: перерисовываем 10 раз в секунду
    if (G.time - (G.lastRadar || 0) > 0.1) {
      G.lastRadar = G.time;
      drawRadar();
    }
    // открытая таблица матча обновляется на лету
    if (G.scoreboardOpen && G.time - (G._sbT || 0) > 0.25) {
      G._sbT = G.time;
      renderScoreboard();
    }

    // таймер раунда / закупки
    if (G.matchActive) {
      const buy = G.phase === 'buy';
      const t = Math.max(0, buy ? G.buyTime : G.roundTime);
      const m = Math.floor(t / 60), s = Math.floor(t % 60);
      setTxt(el.timerVal, m + ':' + (s < 10 ? '0' : '') + s);
      setTxt($('timerLabel'), buy ? 'ЗАКУПКА' : (G.phase === 'end' ? 'ИЗМЕНЕНИЕ' : 'РАУНД'));
      setTxt($('roundVal'), (G.round || 1) + '/' + ROUNDS_TOTAL);
      setTxt($('moneyVal'), '$' + Math.max(0, Math.round(G.money || 0)));
      if (G.shopOpen) {
        setTxt($('shopMoney'), String(Math.max(0, Math.round(G.money || 0))));
        setTxt($('shopTime'), String(Math.max(0, Math.ceil(G.buyTime || 0))));
      }
    }

    // сеть: P2P, а при недоступности прямого канала — бесплатный релей Firebase
    if (G.mode === 'online') {
      const rtcOk = !!(window.RTC && RTC.supported && RTC.supported());
      const onRelay = !!(window.RTC && RTC.relay);
      if (onRelay) {
        const rp = (RTC.relayRtt && isFinite(RTC.relayRtt)) ? Math.round(RTC.relayRtt) : 0;
        setTxt(el.netVal, 'РЕЛЕЙ' + (rp ? ' ' + rp + ' мс' : ''));
        if (el.netVal._cls !== 'net-wait') { el.netVal._cls = 'net-wait'; el.netVal.className = 'net-wait'; }
      } else if (rtcOk && RTC.active && RTC.ready) {
        setTxt(el.netVal, 'P2P ' + Math.round(RTC.rtt) + ' мс' + (RTC.jitter > 12 ? ' ±' + Math.round(RTC.jitter) : ''));
        if (el.netVal._cls !== 'net-ok') { el.netVal._cls = 'net-ok'; el.netVal.className = 'net-ok'; }
      } else if (rtcOk) {
        setTxt(el.netVal, 'P2P…');
        if (el.netVal._cls !== 'net-wait') { el.netVal._cls = 'net-wait'; el.netVal.className = 'net-wait'; }
      } else {
        setTxt(el.netVal, 'P2P НЕТ');
        if (el.netVal._cls !== 'net-bad') { el.netVal._cls = 'net-bad'; el.netVal.className = 'net-bad'; }
      }
    } else {
      setTxt(el.netVal, 'ТРЕНИРОВКА');
      if (el.netVal._cls !== 'net-wait') { el.netVal._cls = 'net-wait'; el.netVal.className = 'net-wait'; }
    }

    // кнопка микрофона: только в онлайне и только если браузер умеет голос
    const vb = $('btnVoice');
    if (vb) {
      const canVoice = G.mode === 'online' && window.Voice && Voice.supported() && G.state === 'play';
      setCls(vb, 'hidden', !canVoice);
      setCls(vb, 'on', !!(canVoice && Voice.enabled));
    }
  }

  function drawHealthBar(hp) {
    const c = el.healthCanvas;
    const x = c.getContext('2d');
    const W = c.width, H = c.height;
    x.clearRect(0, 0, W, H);
    const w = 200, h = 16, ox = 20, oy = 18;

    // подложка
    x.fillStyle = 'rgba(8,10,12,.62)';
    x.beginPath();
    x.moveTo(ox - 6, oy);
    x.lineTo(ox + w + 6, oy);
    x.lineTo(ox + w, oy + h);
    x.lineTo(ox - 12, oy + h);
    x.closePath(); x.fill();

    // заполнение
    const mhp = maxHp();
    const k = Math.max(0, Math.min(1, hp / mhp));
    const col = k > 0.6 ? '#7fe0a0' : k > 0.3 ? '#ffcc55' : '#ff5a45';
    x.fillStyle = col;
    x.globalAlpha = 0.95;
    x.fillRect(ox, oy + 3, (w - 4) * k, h - 6);
    x.globalAlpha = 1;

    // насечки
    x.strokeStyle = 'rgba(0,0,0,.45)';
    x.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      x.beginPath();
      x.moveTo(ox + (w / 10) * i, oy + 2);
      x.lineTo(ox + (w / 10) * i, oy + h - 2);
      x.stroke();
    }
    // рамка
    x.strokeStyle = 'rgba(255,255,255,.25)';
    x.lineWidth = 1.2;
    x.strokeRect(ox, oy + 3, w - 4, h - 6);
  }

  // стены радара рисуются один раз на карту в отдельный холст,
  // а не перерисовываются сотнями прямоугольников каждые 0.12 с
  let radarWallsCanvas = null, radarWallsMap = null, radarWallsSize = 0, radarWallsRef = null;
  function radarWallsFor(S, half, scale) {
    if (radarWallsCanvas && radarWallsMap === World.mapId && radarWallsSize === S && radarWallsRef === World.colliders) return radarWallsCanvas;
    const rc = document.createElement('canvas');
    rc.width = rc.height = S;
    const y = rc.getContext('2d');
    y.fillStyle = 'rgba(230,220,190,.18)';
    for (let i = 0; i < World.colliders.length; i++) {
      const cd = World.colliders[i];
      if (cd.invisible) continue;
      if (cd.y1 - cd.y0 < 1.2) continue;
      const w = (cd.x1 - cd.x0) * scale, h = (cd.z1 - cd.z0) * scale;
      if (w * h < 40) continue;
      y.fillRect(half + cd.x0 * scale, half + cd.z0 * scale, w, h);
    }
    radarWallsCanvas = rc; radarWallsMap = World.mapId; radarWallsSize = S; radarWallsRef = World.colliders;
    return rc;
  }

  function drawRadar() {
    const c = el.radarCanvas;
    if (!c) return;
    const x = c.getContext('2d');
    const S = c.width, half = S / 2;
    const scale = S / 66;
    x.clearRect(0, 0, S, S);

    x.save();
    x.beginPath();
    x.arc(half, half, half - 2, 0, 6.283);
    x.clip();

    x.fillStyle = 'rgba(18,22,26,.55)';
    x.fillRect(0, 0, S, S);

    // стены (готовая подложка карты)
    x.drawImage(radarWallsFor(S, half, scale), 0, 0);

    if (G.me) {
      const R = half - 14;
      // точка на радаре с прижатием к краю, если далеко
      function rp(wx, wz) {
        let dx = (wx - G.me.pos.x) * scale;
        let dz = (wz - G.me.pos.z) * scale;
        const d = Math.hypot(dx, dz);
        let off = 0;
        if (d > R) { const k = R / d; dx *= k; dz *= k; off = 1; }
        return { x: half + dx, y: half + dz, off: off };
      }

      // площадки A и B
      if (isBombMode() && World.sites) {
        World.sites.forEach(function (s) {
          const p = rp(s.x, s.z);
          const rad = Math.max(11, (s.r || 2.7) * scale);
          const planted = G.bomb && G.bomb.planted && G.bomb.site === s.id;
          x.save();
          x.globalAlpha = p.off ? 0.65 : 0.95;
          x.strokeStyle = planted ? '#ff5a45' : 'rgba(255,157,46,.9)';
          x.lineWidth = 1.6;
          x.beginPath();
          const rr = p.off ? 10 : rad;
          x.arc(p.x, p.y, rr, 0, 6.283);
          x.stroke();
          x.fillStyle = 'rgba(255,157,46,.12)';
          x.beginPath();
          x.arc(p.x, p.y, rr, 0, 6.283);
          x.fill();
          x.font = 'bold ' + (p.off ? 17 : 20) + 'px Segoe UI, Arial, sans-serif';
          x.textAlign = 'center';
          x.textBaseline = 'middle';
          x.lineWidth = 3;
          x.strokeStyle = 'rgba(0,0,0,.85)';
          x.strokeText(s.id, p.x, p.y + 0.5);
          x.fillStyle = '#ffd166';
          x.fillText(s.id, p.x, p.y + 0.5);
          x.restore();
        });
      }

      // игроки
      G.players.forEach(function (p) {
        if (p.isMe || p.dead) return;
        const pt = rp(p.pos.x, p.pos.z);
        const ally = isBombMode() && G.me.team && p.team === G.me.team;
        x.fillStyle = ally ? '#7fe0a0' : '#ff5a45';
        x.beginPath();
        x.arc(pt.x, pt.y, 3.2, 0, 6.283);
        x.fill();
        // рыба у союзника-носильщика
        if (ally && G.bomb && G.bomb.carrier === p.id && !G.bomb.planted) {
          x.fillStyle = '#9fd8ff';
          x.beginPath();
          x.arc(pt.x + 4.5, pt.y - 4.5, 2.1, 0, 6.283);
          x.fill();
        }
      });

      // заложенная или выпавшая рыба
      if (isBombMode() && G.bomb && (G.bomb.planted || G.bomb.dropped) && !G.bomb.defused && !G.bomb.exploded) {
        const bp = rp(G.bomb.x, G.bomb.z);
        const blink = 0.55 + 0.45 * Math.abs(Math.sin(G.time * (G.bomb.planted ? 3.2 : 1.6)));
        x.save();
        x.globalAlpha = blink;
        // тело рыбы
        x.fillStyle = G.bomb.planted ? '#ff4b3e' : '#9fd8ff';
        x.beginPath();
        x.ellipse(bp.x, bp.y, 6.6, 3.5, 0, 0, 6.283);
        x.fill();
        // хвост
        x.beginPath();
        x.moveTo(bp.x + 5.2, bp.y);
        x.lineTo(bp.x + 10.2, bp.y - 4.2);
        x.lineTo(bp.x + 10.2, bp.y + 4.2);
        x.closePath();
        x.fill();
        // глаз
        x.fillStyle = '#0b0b0d';
        x.beginPath();
        x.arc(bp.x - 2.4, bp.y - 0.6, 0.9, 0, 6.283);
        x.fill();
        if (G.bomb.planted) {
          x.strokeStyle = 'rgba(255,75,62,.85)';
          x.lineWidth = 1.4;
          x.beginPath();
          x.arc(bp.x, bp.y, 10 + Math.sin(G.time * 4) * 2.4, 0, 6.283);
          x.stroke();
        }
        x.restore();
      }

      // свой маркер
      x.save();
      x.translate(half, half);
      x.rotate(-G.me.yaw);
      x.fillStyle = '#7fe0a0';
      x.beginPath();
      x.moveTo(0, -5.5); x.lineTo(4, 4.5); x.lineTo(0, 2.5); x.lineTo(-4, 4.5);
      x.closePath(); x.fill();
      x.restore();
    }
    x.restore();

    // кольцо
    x.strokeStyle = 'rgba(255,255,255,.12)';
    x.lineWidth = 1;
    x.beginPath(); x.arc(half, half, half - 3, 0, 6.283); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.06)';
    x.beginPath(); x.arc(half, half, half * 0.55, 0, 6.283); x.stroke();
  }

  function addKillFeed(killer, victim, weapon, head, isMe) {
    const d = document.createElement('div');
    d.className = 'kf';
    const wdef = WEAPONS[weapon];
    const wn = wdef ? wdef.name.replace(/[«»]/g, '').split(' ')[0] : '—';
    d.innerHTML = '<span class="' + (isMe ? 'kf-me' : '') + '">' + esc(killer) + '</span>' +
      '<span class="kf-w">' + wn + '</span>' +
      (head ? '<span class="kf-hs">HS</span>' : '') +
      '<span class="kf-v">' + esc(victim) + '</span>';
    el.killfeed.appendChild(d);
    setTimeout(function () {
      d.style.transition = 'opacity .4s';
      d.style.opacity = '0';
      setTimeout(function () { d.remove(); }, 420);
    }, 4200);
    while (el.killfeed.children.length > 5) el.killfeed.firstChild.remove();
  }

  function addChat(from, text) {
    const d = document.createElement('div');
    d.className = 'chat-line';
    d.innerHTML = '<b>' + esc(from) + ':</b> ' + esc(text);
    el.chatLog.appendChild(d);
    setTimeout(function () { d.remove(); }, 8000);
    while (el.chatLog.children.length > 4) el.chatLog.firstChild.remove();
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function awardKillXp(head) {
    const base = 100 + (head ? 50 : 0);
    // матч с модификаторами: без рейтинга, XP и заданий
    if (modsActive()) {
      G.matchKills = (G.matchKills || 0) + 1;
      if (head) G.matchHeadshots = (G.matchHeadshots || 0) + 1;
      return;
    }
    Profile.addKill(head);
    if (window.Missions) {
      const mdone = Missions.onKill(head);
      if (mdone && mdone.length) showKillBanner('ЗАДАНИЕ ВЫПОЛНЕНО', 'mission', 1200);
    }
    const statItem = G.me ? Profile.addStatKill(G.me.weapon) : null;
    G.matchKills = (G.matchKills || 0) + 1;
    G.matchXp = (G.matchXp || 0) + base;
    if (head) G.matchHeadshots = (G.matchHeadshots || 0) + 1;
    const res = Profile.addXp(base);
    showXpPop('+' + base + ' XP' + (statItem ? ' · ★ ' + statItem.kills : ''));
    if (res.leveled) {
      showKillBanner('УРОВЕНЬ ' + res.level);
      checkUnlocks(res.level);
      Snd.killConfirmed();
    }
  }

  function checkUnlocks(level) {
    // оружие не открывается за уровень; скины покупаются и продаются на рынке
    return level;
  }

  // Очередь баннеров: серия и мультикилл не перебивают друг друга
  function showKillBanner(text, kind, dur) {
    G.bannerQueue = G.bannerQueue || [];
    // обычная плашка убийства не нужна, если в этот же кадр уже ушёл баннер серии
    if (!kind && (text === 'ХЕДШОТ' || text === 'ЛИКВИДАЦИЯ') && G._specialBannerAt === G.time) return;
    if (G.bannerQueue.length > 6) G.bannerQueue.shift();
    G.bannerQueue.push({ text: text, kind: kind || 'info', dur: dur || 1100 });
    if (!G.bannerBusy) nextBanner();
  }
  function nextBanner() {
    const b = $('killBanner');
    if (!b) return;
    const q = G.bannerQueue || [];
    if (!q.length) { G.bannerBusy = false; b.classList.add('hidden'); return; }
    const item = q.shift();
    // при длинной очереди показываем быстрее, чтобы не отставать от боя
    if (q.length > 0) item.dur = Math.round(item.dur * 0.65);
    G.bannerBusy = true;
    b.textContent = item.text;
    b.setAttribute('data-kind', item.kind);
    b.classList.remove('hidden');
    // перезапуск pop-анимации
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = '';
    clearTimeout(b._t);
    b._t = setTimeout(function () {
      // короткая пауза, затем следующий баннер из очереди
      G.bannerBusy = false;
      if (G.bannerQueue && G.bannerQueue.length) {
        b.classList.add('hidden');
        setTimeout(nextBanner, 180);
      } else {
        b.classList.add('hidden');
      }
    }, item.dur);
  }

  // Серия и мультикиллы локального игрока
  function registerLocalKill() {
    const now = G.time;
    if (now - (G.lastKillAt === undefined ? -99 : G.lastKillAt) <= 3.2) G.multiN = (G.multiN || 1) + 1;
    else G.multiN = 1;
    G.lastKillAt = now;
    G.streak = (G.streak || 0) + 1;
    const qBefore = (G.bannerQueue || []).length + (G.bannerBusy ? 1 : 0);
    if (G.multiN === 2) showKillBanner('ДВОЙНОЕ УБИЙСТВО', 'multi', 1200);
    else if (G.multiN === 3) showKillBanner('ТРОЙНОЕ УБИЙСТВО', 'multi', 1300);
    else if (G.multiN >= 4) showKillBanner('МУЛЬТИКИЛЛ ×' + G.multiN, 'legend', 1500);
    const st = G.streak;
    if (st === 3) showKillBanner('СЕРИЯ 3 · РАЗОГРЕВ', 'streak', 1100);
    else if (st === 5) showKillBanner('СЕРИЯ 5 · ХИЩНИК', 'streak', 1200);
    else if (st === 8) showKillBanner('СЕРИЯ 8 · ЛЕГЕНДА', 'legend', 1600);
    else if (st > 8 && st % 4 === 0) showKillBanner('СЕРИЯ ' + st + ' · НЕОСТАНОВИМЫЙ', 'legend', 1400);
    if ((G.bannerQueue || []).length + (G.bannerBusy ? 1 : 0) > qBefore) G._specialBannerAt = G.time;
  }

  // ----- таблица матча (Tab или тап по счёту) -----
  function setScoreboard(open) {
    const sb = $('scoreboard');
    if (!sb) return;
    G.scoreboardOpen = !!open;
    sb.classList.toggle('hidden', !open);
    if (open) renderScoreboard();
  }
  function toggleScoreboardPin() {
    if (G.state !== 'play') return;
    G.sbPinned = !G.sbPinned;
    setScoreboard(G.sbPinned || !!G._sbHeld);
    Snd.ui();
  }
  function renderScoreboard() {
    const body = $('scoreBody');
    if (!body) return;
    const sub = $('sbSub');
    if (sub) {
      const mt = isBombMode() ? 'РЫБАБОМБА' : 'БОЙНЯ';
      const mapN = MAP_NAMES[World.mapId] || '';
      sub.textContent = (mapN ? mapN + ' · ' : '') + mt + ' · РАУНД ' + (G.round || 1) + '/' + ROUNDS_TOTAL;
    }
    const rows = [];
    G.scores.forEach(function (sc, id) {
      const pl = G.players.get(id);
      rows.push({
        id: id,
        name: sc.name || (pl && pl.name) || '—',
        kills: sc.kills || 0, deaths: sc.deaths || 0,
        me: !!(G.me && id === G.me.id),
        dead: !!(pl && pl.dead),
        bot: !!(pl && pl.isBot)
      });
    });
    if (!rows.length && G.me) rows.push({ id: G.me.id, name: G.me.name, kills: 0, deaths: 0, me: true, dead: !!G.me.dead, bot: false });
    rows.sort(function (a, b) { return b.kills - a.kills || a.deaths - b.deaths || (a.me ? -1 : b.me ? 1 : 0); });
    body.innerHTML = '';
    rows.forEach(function (r, i) {
      const d = document.createElement('div');
      d.className = 'sb-row' + (r.me ? ' me' : '') + (r.dead ? ' dead' : '');
      const kd = (r.deaths ? (r.kills / r.deaths) : r.kills).toFixed(2);
      d.innerHTML = '<span class="sb-rank">' + (i + 1) + '</span>' +
        '<span class="sb-name"><i class="sb-dot"></i>' + esc(r.name) +
          (r.me ? '<span class="sb-tag">ВЫ</span>' : (r.bot ? '<span class="sb-tag">БОТ</span>' : '')) + '</span>' +
        '<span class="sb-k">' + r.kills + '</span>' +
        '<span>' + r.deaths + '</span>' +
        '<span>' + kd + '</span>';
      body.appendChild(d);
    });
  }

  function flashDamage() {
    const f = $('damageFlash');
    f.style.opacity = '0.85';
    clearTimeout(f._t);
    f._t = setTimeout(function () { f.style.opacity = '0'; }, 90);
  }

  function showDeathScreen(byName, head) {
    // в командном режиме вместо тёмного экрана — наблюдение за союзниками
    if (isBombMode()) {
      $('deathScreen').classList.add('hidden');
      updateSpectateHud();
      return;
    }
    $('deathTitle').textContent = head ? 'ХЕДШОТ' : 'ЛИКВИДИРОВАН';
    $('deathBy').textContent = 'ВАС УСТРАНИЛ: ' + byName.toUpperCase();
    $('deathScreen').classList.remove('hidden');
  }
  function hideDeathScreen() { $('deathScreen').classList.add('hidden'); }

  function addScore(id, name, k, d) {
    const s = G.scores.get(id) || { name: name, kills: 0, deaths: 0 };
    s.name = name || s.name;
    s.kills += k; s.deaths += d;
    G.scores.set(id, s);
    if (G.me && id === G.me.id) {
      if (k > 0) registerLocalKill();
      el.scoreVal.textContent = s.kills;
      checkWin();
    }
  }

  function checkWin() {
    if (!G.matchActive || G.phase !== 'live') return;
    if (roundKillsOf(G.me.id) >= ROUND_KILL_LIMIT) endRound();
  }

  function renderLobbyPlayers(list) {
    const ul = $('playerList');
    ul.innerHTML = '';
    list.forEach(function (p) {
      const li = document.createElement('li');
      const ready = p.me ? !!(G.ready && G.ready[Net.id]) : !!(G.ready && G.ready[p.id]);
      li.innerHTML = '<span class="pl-dot' + (ready ? ' ready' : '') + '"></span><span>' + esc(p.name) + '</span>' +
        (p.host ? '<span class="pl-host">ХОСТ</span>' : '') +
        (p.me ? '<span class="pl-you">ВЫ</span>' : '');
      ul.appendChild(li);
    });
    renderStartButton();
  }

  // ============================================================
  //  МАТЧ: 5 РАУНДОВ ПО 4 МИНУТЫ, ЗАКУПКА И ДЕНЬГИ
  // ============================================================
  function startMatch(fromNet) {
    // в онлайне матч стартует, когда канал открыт у всех игроков (P2P или релей)
    if (!fromNet && G.mode === 'online' && (!window.RTC || !RTC.ready)) {
      setLobbyStatus('Канал связи ещё не готов — ждём соединения со всеми игроками…', 'wait');
      return;
    }
    // «Рыбабомба» онлайн: только 1×1 или 2×2
    if (!fromNet && G.mode === 'online' &&
        ((G.roomMode || Profile.data.mode) === 'bomb')) {
      const cnt = Net.peers().length;
      if (!bombSquadOk(cnt)) {
        setLobbyStatus(lobbySquadStatus(cnt), 'bad');
        return;
      }
    }
    stopLobbyTicker();
    G.state = 'play';
    G.paused = false;
    G.matchActive = true;
    clearReady();
    G.scores.clear();
    G.me.kills = 0;
    G.me.deaths = 0;
    G.players.forEach(function (p) { p.kills = 0; p.deaths = 0; });
    G.matchKills = 0;
    G.matchDeaths = 0;
    G.matchHeadshots = 0;
    G.matchXp = 0;
    G.roundWins = 0;
    G.roundLoses = 0;
    G.roundLog = [];
    // снимок модификаторов на матч: в тренировке их нет, в онлайне — выбор хоста в лобби
    G.mods = (G.mode === 'online') ? modsPack(G.roomMods) : {};
    G.money = modOn('money') ? Math.max(START_MONEY, Math.round(modVal('money'))) : START_MONEY;
    G.drops = [];
    G.dropSeq = 0;
    G.nearDrop = null;
    G.gameMode = (G.mode === 'online')
      ? ((G.roomMode || Profile.data.mode) === 'bomb' ? 'bomb' : 'dm')
      : (Profile.data.mode === 'bomb' ? 'bomb' : 'dm');
    G.teamWins = { atk: 0, def: 0 };
    G.roundReason = null;
    G.streak = 0; G.multiN = 0; G.lastKillAt = -99;
    G.bannerQueue = []; G.bannerBusy = false;
    G.sbPinned = false; G._sbHeld = false; setScoreboard(false);
    G.adsK = 0; G.vmAdsK = 0; G.camRoll = 0;

    // карта: в онлайне детерминированно из кода комнаты, в тренировке — из выбора
    const mapId = pickMap();
    if (World.mapId !== mapId) {
      clearEffects();
      World.build(G.scene, mapId);
      applyTheme();
    }
    if (G.mode === 'practice') clearBots();
    hideScreens();
    $('hud').classList.remove('hidden');
    $('controls').classList.remove('hidden');
    el.scoreVal.textContent = '0';
    Snd.resume();
    Snd.ambient(true, World.mapId);

    if (G.mode === 'practice') {
      for (let i = 0; i < 3; i++) createBot(i);
    }
    // в онлайне сразу заводим всех участников комнаты: иначе на первом раунде
    // у клиента ещё нет удалённых игроков, и команды/точки расставляются неверно
    if (G.mode === 'online') ensureOnlinePlayers();
    // команды назначает только хост; клиент принимает карту команд
    if (G.mode !== 'online' || isHost()) {
      assignTeams();
      if (G.mode === 'online' && !fromNet) {
        Net.send({ t: 'match', m: pickMap(), g: G.gameMode, tm: teamsPayload(), mods: modsPack(G.roomMods) });
      }
    } else {
      if (G.teamMap && Object.keys(G.teamMap).length) applyTeams(G.teamMap);
      else assignTeams();
    }
    startRound(1, fromNet);
    buildViewmodel();
    updateAmmoHud();
    if (modsActive()) showKillBanner('МОДИФИКАТОРЫ · БЕЗ РЕЙТИНГА', 'mission', 1500);
  }

  function startRound(n, fromNet) {
    G.roundReason = null;
    G.liveT = 0;
    G._lastUse = null;
    clearReady();
    // новый раунд всегда убирает карточку итогов предыдущего
    hideRoundEnd();
    G.round = n;
    G.streak = 0; G.multiN = 0;
    G.phase = 'buy';
    G.buyTime = BUY_TIME;
    G.roundTime = ROUND_TIME;
    G.endT = 0;
    closeShop(true);
    clearDrops();
    // снимок счёта: киллы именно этого раунда
    G.scores.forEach(function (s) { s.roundStart = s.kills || 0; s.roundKills = 0; });
    if (!G.scores.has(G.me.id)) addScore(G.me.id, G.me.name, 0, 0);

    // купленное оружие остаётся на следующие раунды; первый раунд — только пистолет
    G.players.forEach(function (p) {
      if (p.isBot) {
        if (n === 1 || !p.primary) { resetLoadout(p); botBuy(p); }
        else refillLoadout(p);
      }
    });
    if (n === 1) resetLoadout(G.me);
    else refillLoadout(G.me);
    G.me.phaseFreeze = true;

    // расставляем всех по точкам: индекс — позиция игрока в общем списке
    // участников комнаты (в онлайне он одинаков у всех и не зависит от того,
    // какие удалённые игроки уже успели прислать state), в командном режиме —
    // внутри своей команды; поэтому в одной точке никто не появляется
    if (G.mode === 'online') ensureOnlinePlayers();
    const roster = onlineRoster();
    const rosterAll = roster.slice();
    function teamOfId(id) {
      if (G.teamMap && G.teamMap[id]) return G.teamMap[id];
      const pp = G.players.get(id);
      return (pp && pp.team) || null;
    }
    const spawnOrder = [];
    G.players.forEach(function (p) { spawnOrder.push(p); });
    spawnOrder.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    const spawnUse = {};
    spawnOrder.forEach(function (p) {
      const key = (isBombMode() && p.team) ? p.team : 'all';
      let idx = -1;
      if (rosterAll.indexOf(p.id) >= 0) {
        const grp = key === 'all' ? rosterAll : rosterAll.filter(function (id) { return teamOfId(id) === key; });
        idx = grp.indexOf(p.id);
      }
      if (idx < 0) { idx = spawnUse[key] || 0; }
      spawnUse[key] = Math.max(spawnUse[key] || 0, idx + 1);
      respawn(p, idx);
    });

    // бомба: сброс; носильщика выбирает хост, клиент получает его в sync
    resetBomb();
    if (isBombMode() && roundHost()) assignCarrier();

    showKillBanner('РАУНД ' + n + ' / ' + ROUNDS_TOTAL);
    updateRoundHud();
    if (G.mode === 'practice' || isHost()) {
      if (!fromNet) Net.send({ t: 'round', rn: n, ph: 'buy' });
    }
    // магазин открывается сам — закупка идёт первые 15 секунд
    openShop(true);
  }

  function botBuy(p) {
    // боты богатеют к концу матча: к 5-му раунду у них уже автоматы и пулемёты
    const r = G.round || 1;
    const pool = r <= 1 ? ['groza']
      : r === 2 ? ['groza', 'smg', 'duplet']
        : r === 3 ? ['smg', 'ak', 'lynx', 'bars', 'vyuga']
          : r === 4 ? ['ak', 'lynx', 'harpoon', 'scythe', 'korshun', 'taifun']
            : ['harpoon', 'scythe', 'moloch', 'needle', 'taifun', 'bars'];
    const id = pool[Math.floor(Math.random() * pool.length)];
    giveWeapon(p, id);
    p.weapon = id;
  }

  function beginLive() {
    if (G.phase !== 'buy') return;
    G.phase = 'live';
    G.liveT = 0;
    G.buyTime = 0;
    G.me.phaseFreeze = false;
    closeShop(true);
    showKillBanner('В БОЙ');
    Snd.ui();
    updateRoundHud();
    if ((G.mode === 'practice' || isHost()) && !G.buyNetSkip) {
      Net.send({ t: 'round', rn: G.round, ph: 'live' });
    }
    G.buyNetSkip = false;
  }

  function roundKillsOf(id) {
    const s = G.scores.get(id);
    if (!s) return 0;
    return Math.max(0, (s.kills || 0) - (s.roundStart || 0));
  }

  function endRound(winner, reason) {
    if (G.phase !== 'live') return;
    const spBox = document.getElementById('spectate');
    if (spBox) spBox.classList.add('hidden');
    G.phase = 'end';
    G.endT = 6;
    G.me.phaseFreeze = true;
    let won = false, topName = '—', topKills = 0;

    if (isBombMode()) {
      const w = (winner === 'atk' || winner === 'def') ? winner : 'def';
      G.teamWins[w] = (G.teamWins[w] || 0) + 1;
      won = (w === myTeam());
      G.roundReason = reason || (w === 'atk' ? 'РЫБА ВЗОРВАЛАСЬ' : 'РЫБА ОБЕЗВРЕЖЕНА');
      topName = w === 'atk' ? 'АТАКА' : 'ЗАЩИТА';
      topKills = G.teamWins[w];
    } else {
      let best = null, bestK = -1;
      G.players.forEach(function (p) {
        const k = roundKillsOf(p.id);
        if (k > bestK) { bestK = k; best = p; }
      });
      won = !!(best && best.id === G.me.id && bestK > 0);
      topName = best ? best.name : '—';
      topKills = Math.max(0, bestK);
      G.roundReason = null;
    }

    if (won) { G.roundWins++; G.money += WIN_MONEY; }
    else { G.roundLoses++; G.money += LOSS_MONEY; }
    G.roundLog.push({ n: G.round, winner: topName, kills: topKills, won: won });
    showRoundEnd(won, { name: topName }, topKills);
    updateRoundHud();
    Snd.killConfirmed();
    if ((G.mode === 'practice' || isHost())) {
      Net.send({ t: 'round', rn: G.round, ph: 'end', w: winner || null, r: G.roundReason || null });
    }
  }
  function nextRound() {
    // всегда играем все 5 раундов: побеждает тот, кто взял больше раундов
    const over = G.round >= ROUNDS_TOTAL;
    if (over) {
      hideRoundEnd();
      showSummary(G.roundWins > G.roundLoses);
      // клиенты не ведут раунды сами, поэтому конец матча им сообщаем отдельно
      if (G.mode === 'online' && isHost()) Net.send({ t: 'matchEnd' });
      return;
    }
    hideRoundEnd();
    startRound(G.round + 1);
  }

  // ============================================================
  //  РЫБА-БОМБА: СОСТОЯНИЕ, ОБЪЕКТЫ, ЗАКЛАДКА
  // ============================================================
  const bombVis = { mesh: null, light: null, planted: false };

  function disposeObj(o) {
    if (!o) return;
    o.traverse(function (x) {
      if (x.geometry) x.geometry.dispose();
      if (x.material) {
        if (Array.isArray(x.material)) x.material.forEach(function (m) { m.dispose(); });
        else x.material.dispose();
      }
    });
  }

  function countTeam(team) {
    let n = 0;
    G.players.forEach(function (p) { if (p.team === team) n++; });
    return n;
  }

  function assignTeams() {
    G.players.forEach(function (p) { p.team = null; });
    G.teamMap = {};
    if (!isBombMode()) return;
    // состав берём из комнаты (в онлайне), а не из локального G.players:
    // иначе на старте первого раунда команды расходятся между клиентами
    let ids;
    if (G.mode === 'online' && Net.peers) {
      ids = onlineRoster();
    } else {
      ids = [];
      G.players.forEach(function (p) { if (!p.isBot) ids.push(p.id); });
      ids.sort();
    }
    ids.forEach(function (id, i) {
      const team = i % 2 === 0 ? 'atk' : 'def';
      G.teamMap[id] = team;
      const pp = G.players.get(id);
      if (pp) pp.team = team;
    });
    if (G.me && G.teamMap[G.me.id]) G.me.team = G.teamMap[G.me.id];
    let atk = 0, def = 0;
    ids.forEach(function (id) { if (G.teamMap[id] === 'atk') atk++; else def++; });
    G.players.forEach(function (p) {
      if (!p.isBot) return;
      if (atk <= def) { p.team = 'atk'; atk++; } else { p.team = 'def'; def++; }
    });
    // если одна команда пуста, но игроков на двоих хватает — перекидываем бота
    if (atk === 0 && def >= 2) {
      const dudes = [];
      G.players.forEach(function (p) { if (p.team === 'def' && p.isBot) dudes.push(p); });
      if (dudes.length) dudes[0].team = 'atk';
    }
    if (def === 0 && atk >= 2) {
      const dudes = [];
      G.players.forEach(function (p) { if (p.team === 'atk' && p.isBot) dudes.push(p); });
      if (dudes.length) dudes[dudes.length - 1].team = 'def';
    }
  }

  function teamsPayload() {
    const out = {};
    Object.keys(G.teamMap || {}).forEach(function (id) { if (G.teamMap[id]) out[id] = G.teamMap[id]; });
    G.players.forEach(function (p) { if (!p.isBot && p.team && !out[p.id]) out[p.id] = p.team; });
    return out;
  }

  function applyTeams(map) {
    if (!map) return;
    G.teamMap = map;
    G.players.forEach(function (p) { if (!p.isBot && map[p.id]) p.team = map[p.id]; });
  }

  function resetBomb() {
    G.bomb = {
      carrier: null, planted: false, site: null, x: 0, z: 0,
      fuse: BOMB_FUSE, plant: 0, planter: null,
      defuse: 0, defuser: null,
      dropped: false, exploded: false, defused: false,
      sitePref: null, beep: 0
    };
    if (World.sites && World.sites.length) {
      // атака идёт на ближайшую к своему спавну площадку
      let best = World.sites[0], bd = 1e9;
      const spawn = (World.teams && World.teams.atk && World.teams.atk[0]) || null;
      World.sites.forEach(function (s) {
        const d = spawn ? Math.hypot(s.x - spawn.x, s.z - spawn.z) : Math.random() * 100;
        if (d < bd) { bd = d; best = s; }
      });
      G.bomb.sitePref = best.id;
    }
    removeBombMesh();
    updateCarrierVisuals();
  }

  function assignCarrier() {
    if (!isBombMode() || !G.bomb) return;
    const atk = [];
    G.players.forEach(function (p) { if (p.team === 'atk' && !p.dead) atk.push(p); });
    if (!atk.length) return;
    let pick = atk[Math.floor(Math.random() * atk.length)];
    if (myTeam() === 'atk' && Math.random() < 0.6) pick = G.me;
    G.bomb.carrier = pick.id;
    G.bomb.dropped = false;
    updateCarrierVisuals();
    if (G.mode === 'online' && isHost()) Net.send({ t: 'bomb', a: 'carry', id: pick.id });
  }

  function ensureBombMesh() {
    if (bombVis.mesh) return;
    const g = Models.buildFish();
    g.visible = false;
    G.scene.add(g);
    bombVis.mesh = g;
    const l = new THREE.PointLight(0xff3a20, 0, 7, 2);
    l.position.set(0, 0.22, 0);
    g.add(l);
    bombVis.light = l;
  }

  function removeBombMesh() {
    if (bombVis.mesh) {
      if (bombVis.mesh.parent) bombVis.mesh.parent.remove(bombVis.mesh);
      disposeObj(bombVis.mesh);
      bombVis.mesh = null;
      bombVis.light = null;
    }
  }

  function placeBombMesh(x, z, planted) {
    ensureBombMesh();
    bombVis.mesh.visible = true;
    bombVis.mesh.position.set(x, planted ? 0.1 : 0.14, z);
    bombVis.planted = !!planted;
  }

  function updateCarrierVisuals() {
    G.players.forEach(function (p) {
      if (!p.model) return;
      const parts = p.model.userData.parts;
      if (!parts) return;
      const on = isBombMode() && G.bomb && G.bomb.carrier === p.id && !G.bomb.planted;
      if (on && !parts.fish) {
        const f = Models.buildFish();
        f.scale.setScalar(0.8);
        f.position.set(0, 0.34, 0.2);
        f.rotation.set(0.4, Math.PI, 0);
        parts.upper.add(f);
        parts.fish = f;
      } else if (!on && parts.fish) {
        if (parts.fish.parent) parts.fish.parent.remove(parts.fish);
        disposeObj(parts.fish);
        parts.fish = null;
      }
    });
  }

  function dropBomb(p) {
    const B = G.bomb;
    if (!B || B.planted) return;
    B.carrier = null;
    B.dropped = true;
    B.plant = 0;
    B.planter = null;
    // без объекта носильщика рыба остаётся там, где её видели последний раз
    B.x = p ? p.pos.x : (B.x || 0);
    B.z = p ? p.pos.z : (B.z || 0);
    placeBombMesh(B.x, B.z, false);
    updateCarrierVisuals();
    showKillBanner('РЫБА ПОТЕРЯНА');
    if (G.mode === 'online') Net.send({ t: 'bomb', a: 'drop', x: B.x, z: B.z });
  }

  function pickupBomb(p) {
    const B = G.bomb;
    if (!B || B.planted || B.carrier) return;
    B.carrier = p.id;
    B.dropped = false;
    if (bombVis.mesh) bombVis.mesh.visible = false;
    updateCarrierVisuals();
    if (p.isMe) showKillBanner('РЫБА У ВАС');
    if (G.mode === 'online') Net.send({ t: 'bomb', a: 'carry', id: p.id });
  }

  function plantBomb(by, site) {
    const B = G.bomb;
    if (!B || B.planted) return;
    B.planted = true;
    B.carrier = null;
    B.site = site ? site.id : 'A';
    B.x = by.pos.x;
    B.z = by.pos.z;
    B.fuse = BOMB_FUSE;
    B.plantT = G.time;
    B.plant = 0;
    B.planter = null;
    B.defuse = 0;
    B.defuser = null;
    if (bombVis.mesh) bombVis.mesh.visible = false;
    placeBombMesh(B.x, B.z, true);
    updateCarrierVisuals();
    showKillBanner('РЫБА ЗАЛОЖЕНА НА ' + B.site);
    Snd.killConfirmed();
    haptic([35, 40, 70]);
    if (G.mode === 'online') Net.send({ t: 'bomb', a: 'planted', x: B.x, z: B.z, s: B.site, f: by.id });
  }

  function defuseBomb(by) {
    const B = G.bomb;
    if (!B || !B.planted || B.defused) return;
    B.defused = true;
    B.defuse = BOMB_DEFUSE;
    showKillBanner('РЫБА ОБЕЗВРЕЖЕНА');
    Snd.hitmarker(true);
    haptic([35, 40, 90]);
    if (G.mode === 'online') Net.send({ t: 'bomb', a: 'defused', f: by ? by.id : null });
    endRound('def', 'РЫБА ОБЕЗВРЕЖЕНА');
  }

  function explodeBomb() {
    const B = G.bomb;
    if (!B || B.exploded) return;
    B.exploded = true;
    G.shake = 1.5;
    haptic([90, 60, 140, 60, 220]);
    const boom = new THREE.PointLight(0xff7a33, 320, 28, 2);
    boom.position.set(B.x, 2.2, B.z);
    G.scene.add(boom);
    setTimeout(function () {
      G.scene.remove(boom);
      if (boom.dispose) boom.dispose();
    }, 800);
    Snd.bombExplode();
    showKillBanner('РЫБА ВЗОРВАЛАСЬ');
    const fl = document.getElementById('boomFlash');
    if (fl) { fl.style.opacity = '0.92'; clearTimeout(fl._t); fl._t = setTimeout(function () { fl.style.opacity = '0'; }, 260); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xff8b3a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    ball.position.set(B.x, 0.9, B.z);
    ball.scale.setScalar(0.4);
    G.scene.add(ball);
    G._booms = G._booms || [];
    G._booms.push({ mesh: ball, t0: G.time });
    if (bombVis.mesh) bombVis.mesh.visible = false;
    if (G.mode === 'online') Net.send({ t: 'bomb', a: 'boom' });
    endRound('atk', 'РЫБА ВЗОРВАЛАСЬ');
  }

  // тактильная отдача и тик удержания на телефоне
  function haptic(pattern) {
    try { if (navigator && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { }
  }

  function pulseUseButton() {
    const b = document.getElementById('btnBomb');
    if (!b) return;
    b.classList.remove('tick');
    void b.offsetWidth;
    b.classList.add('tick');
    clearTimeout(b._tickT);
    b._tickT = setTimeout(function () { b.classList.remove('tick'); }, 180);
  }

  function useHoldTick(dt, planted, act, max) {
    G.useTickT = (G.useTickT || 0) - dt;
    if (G.useTickT > 0) return;
    G.useTickT = 0.5;
    const k = max ? Math.max(0, Math.min(1, act / max)) : 0;
    Snd.bombTick(planted ? 'defuse' : 'plant', k);
    haptic(16);
    pulseUseButton();
  }
  function nearBombXZ(p) {
    const B = G.bomb;
    if (!B) return 999;
    return Math.hypot(p.pos.x - B.x, p.pos.z - B.z);
  }

  function updateBombActors(dt) {
    const B = G.bomb;
    if (!B || G.phase !== 'live') return;
    if (!B.planted) {
      // --- закладка ---
      let who = null, site = null;
      if (G.me && !G.me.dead && G.me.team === 'atk' && B.carrier === G.me.id && input.use) {
        site = siteAt(G.me.pos.x, G.me.pos.z);
        if (site) who = G.me;
      }
      if (!who) {
        G.players.forEach(function (p) {
          if (who || p.dead || p.isMe || p.team !== 'atk' || B.carrier !== p.id) return;
          const hold = p.isBot ? p.bombHold : p.useHold;
          if (!hold) return;
          const s = siteAt(p.pos.x, p.pos.z);
          if (s) { who = p; site = s; }
        });
      }
      if (who) {
        B.planter = who.id;
        B.plant += dt * (who.isBot ? 0.85 : 1);
        if (who.isMe) useHoldTick(dt, false, B.plant, BOMB_PLANT);
        if (B.plant >= BOMB_PLANT) plantBomb(who, site);
      } else {
        B.planter = null;
        B.plant = Math.max(0, B.plant - dt * 1.6);
        if (G.me) G.useTickT = 0;
      }
    } else {
      // --- обезвреживание ---
      let who = null;
      // защитникам нужно время среагировать на закладку
      if (G.time - (B.plantT || 0) < 1.5) { B.defuse = 0; return; }
      if (G.me && !G.me.dead && G.me.team === 'def' && nearBombXZ(G.me) <= BOMB_USE_RANGE && input.use) who = G.me;
      if (!who) {
        G.players.forEach(function (p) {
          if (who || p.dead || p.isMe || p.team !== 'def') return;
          const hold = p.isBot ? p.bombHold : p.useHold;
          if (!hold) return;
          const lim = p.isBot ? 1.7 : BOMB_USE_RANGE;
          if (nearBombXZ(p) <= lim) who = p;
        });
      }
      if (who) {
        B.defuser = who.id;
        B.defuse += dt * (who.isBot ? 0.9 : 1);
        if (who.isMe) useHoldTick(dt, true, B.defuse, BOMB_DEFUSE);
        if (B.defuse >= BOMB_DEFUSE) defuseBomb(who);
      } else {
        B.defuser = null;
        B.defuse = Math.max(0, B.defuse - dt * 1.5);
        if (G.me) G.useTickT = 0;
      }
    }
  }

  function sendBombState() {
    const B = G.bomb;
    if (!B || G.mode !== 'online' || !isHost()) return;
    Net.send({
      t: 'bomb', a: 'state',
      c: B.carrier || 0, pl: B.planted ? 1 : 0, s: B.site || '',
      x: +B.x.toFixed(1), z: +B.z.toFixed(1),
      f: +B.fuse.toFixed(1), d: +B.defuse.toFixed(1), du: B.defuser || 0,
      ex: B.exploded ? 1 : 0, de: B.defused ? 1 : 0, dr: B.dropped ? 1 : 0,
      tw: G.teamWins
    });
  }

  function applyBombState(msg) {
    const B = G.bomb;
    if (!B) return;
    const wasPlanted = B.planted;
    B.carrier = msg.c || null;
    B.planted = !!msg.pl;
    B.site = msg.s || B.site;
    B.x = msg.x || 0;
    B.z = msg.z || 0;
    B.fuse = typeof msg.f === 'number' ? msg.f : B.fuse;
    B.defuse = msg.d || 0;
    B.defuser = msg.du || null;
    B.dropped = !!msg.dr;
    B.exploded = !!msg.ex;
    B.defused = !!msg.de;
    if (msg.tw) G.teamWins = { atk: msg.tw.atk || 0, def: msg.tw.def || 0 };
    if (B.planted) {
      if (!wasPlanted) placeBombMesh(B.x, B.z, true);
    } else if (B.dropped) {
      placeBombMesh(B.x, B.z, false);
    } else if (bombVis.mesh) {
      bombVis.mesh.visible = false;
    }
    updateCarrierVisuals();
  }

  function updateBooms() {
    if (!G._booms || !G._booms.length) return;
    for (let i = G._booms.length - 1; i >= 0; i--) {
      const b = G._booms[i];
      const k = (G.time - b.t0) / 0.65;
      if (k >= 1) {
        if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
        disposeObj(b.mesh);
        G._booms.splice(i, 1);
      } else {
        b.mesh.scale.setScalar(0.4 + k * 4.2);
        b.mesh.material.opacity = 0.95 * (1 - k);
      }
    }
  }

  function updateBomb(dt) {
    updateBooms();
    if (!isBombMode()) return;
    const B = G.bomb;
    if (!B) return;
    const authority = (G.mode !== 'online') || isHost();

    if (G.phase === 'live') {
      G.liveT = (G.liveT || 0) + dt;
      if (authority) {
        if (B.carrier) {
          const c = G.players.get(B.carrier);
          // держим актуальную позицию рыбы: если носильщик пропал из матча,
          // она останется на его последнем месте, а не уйдёт в 0,0
          if (c && !c.dead) { B.x = c.pos.x; B.z = c.pos.z; }
          if (!c || c.dead) dropBomb(c && !c.dead ? c : null);
        }
        if (!B.planted && !B.carrier && B.dropped) {
          G.players.forEach(function (p) {
            if (p.dead || p.team !== 'atk' || B.carrier) return;
            if (Math.hypot(p.pos.x - B.x, p.pos.z - B.z) <= BOMB_PICK_RANGE) pickupBomb(p);
          });
        }
        updateBombActors(dt);

        if (B.planted && !B.defused && !B.exploded) {
          B.fuse -= dt;
          B.beep -= dt;
          if (B.beep <= 0) {
            B.beep = Math.max(0.22, Math.min(1.15, B.fuse / 16));
            const d = G.me ? Math.hypot(G.me.pos.x - B.x, G.me.pos.z - B.z) : 99;
            if (d < 28) Snd.bombBeep(Math.max(0.2, 1 - d / 30));
          }
          if (B.fuse <= 0) explodeBomb();
        }

        // условия раунда
        let atkAlive = 0, defAlive = 0;
        G.players.forEach(function (p) {
          if (p.dead) return;
          if (p.team === 'atk') atkAlive++; else if (p.team === 'def') defAlive++;
        });
        // вайп засчитываем только когда в обеих командах вообще есть бойцы,
        // и не в первые секунды после старта (иначе раунд кончался мгновенно)
        const bothSquads = countTeam('atk') > 0 && countTeam('def') > 0;
        if (!B.planted && bothSquads && (G.liveT || 0) > 1.2) {
          if (!atkAlive) endRound('def', 'АТАКА ПРОИГРАНА');
          else if (!defAlive) endRound('atk', 'ЗАЩИТА УНИЧТОЖЕНА');
        }
      } else {
        // клиент: прогресс считает хост, здесь только визуал и запрос удержания
        if (input.use !== G._lastUse) {
          G._lastUse = input.use;
          Net.send({ t: 'buse', f: G.me.id, on: input.use ? 1 : 0 });
        }
        if (B.planted) {
          // плавный прогноз полосы между сообщениями хоста
          if (G.me && !G.me.dead && G.me.team === 'def' && input.use &&
              nearBombXZ(G.me) <= BOMB_USE_RANGE && !B.defused && !B.exploded) {
            B.defuse = Math.min(BOMB_DEFUSE - 0.05, (B.defuse || 0) + dt);
            useHoldTick(dt, true, B.defuse, BOMB_DEFUSE);
          } else if (G.me) {
            G.useTickT = 0;
          }
        } else if (G.me && !G.me.dead && G.me.team === 'atk' && B.carrier === G.me.id && input.use) {
          const site = siteAt(G.me.pos.x, G.me.pos.z);
          if (site) useHoldTick(dt, false, B.plant || 0.01, BOMB_PLANT);
        }
        if (B.planted && !B.defused && !B.exploded) {
          B.fuse = Math.max(0, B.fuse - dt);
          B.beep -= dt;
          if (B.beep <= 0) {
            B.beep = Math.max(0.22, Math.min(1.15, B.fuse / 16));
            const d = G.me ? Math.hypot(G.me.pos.x - B.x, G.me.pos.z - B.z) : 99;
            if (d < 28) Snd.bombBeep(Math.max(0.2, 1 - d / 30));
          }
        }
      }
    }

    // визуал рыбы
    if (bombVis.mesh && bombVis.mesh.visible) {
      const t = G.time;
      bombVis.mesh.rotation.y += dt * 0.8;
      bombVis.mesh.position.y = (bombVis.planted ? 0.1 : 0.14) + Math.sin(t * 2.4) * 0.03;
      if (bombVis.light) {
        const k = Math.max(0, Math.min(1, (B.fuse || BOMB_FUSE) / BOMB_FUSE));
        bombVis.light.intensity = (Math.sin(t * (8 - 5 * k)) > 0 ? 1 : 0) * (5 + 10 * (1 - k));
      }
    }

    if (authority && G.mode === 'online') {
      B.netT = (B.netT || 0) - dt;
      if (B.netT <= 0) { B.netT = 0.3; sendBombState(); }
    }
  }
  // бот-задача в режиме бомбы: вернуть true, если он занят целью
  function botBombTask(b, dt) {
    if (!isBombMode() || G.phase !== 'live') return false;
    const B = G.bomb;
    b.bombHold = false;
    if (!B) return false;
    const t = botTarget(b);
    const tD = t ? b.pos.distanceTo(t.pos) : 999;
    const enemyClose = tD < 12;

    if (b.team === 'def' && B.planted && !B.defused) {
      const d = Math.hypot(b.pos.x - B.x, b.pos.z - B.z);
      if (d <= 1.75) {
        if (tD > 9) { b.bombHold = true; b.vel.x *= 0.6; b.vel.z *= 0.6; return true; }
        return false;
      }
      if (tD > 7) { botFollow(b, B.x, B.z, 3.8, dt); return true; }
      return false;
    }

    if (b.team === 'atk' && !B.planted) {
      if (B.carrier === b.id) {
        const site = siteById(B.sitePref) || (World.sites && World.sites[0]);
        if (!site) return false;
        if (siteAt(b.pos.x, b.pos.z)) {
          if (tD > 6.5) { b.bombHold = true; b.vel.x *= 0.6; b.vel.z *= 0.6; return true; }
          return false;
        }
        if (tD > 8) { botFollow(b, site.x, site.z, 3.8, dt); return true; }
        return false;
      }
      if (!B.carrier && B.dropped && tD > 8) {
        botFollow(b, B.x, B.z, 3.8, dt);
        return true;
      }
    }
    return false;
  }
  function isHost() {
    return !!(G.mode === 'online' && Net.isHost && Net.isHost());
  }
  // кто ведёт раунд: тренировка — всегда локально, онлайн — только хост
  function roundHost() {
    return G.mode !== 'online' || isHost();
  }

  // ============================================================
  //  ГОТОВНОСТЬ: старт матча и боя поднимает один хост
  // ============================================================
  function clearReady() {
    G.ready = {};
    G.players.forEach(function (p) { p.ready = false; });
    renderStartButton();
    const sb = $('shopClose');
    if (sb) sb.textContent = 'В БОЙ';
  }

  function setReady(on, scope) {
    if (G.mode !== 'online') return;
    const id = Net.id || (G.me && G.me.id) || 'me';
    if (!G.ready) G.ready = {};
    G.ready[id] = !!on;
    if (G.me) G.me.ready = !!on;
    Net.send({ t: 'ready', f: id, on: on ? 1 : 0, sc: scope || G.phase });
    renderStartButton();
    updateShopReadyLabel();
    // хост запускает бой, когда готовы все (включая его самого)
    checkBuyReady();
  }

  // готовность в закупке: считаем всех участников комнаты, включая себя и хоста
  function buyReadyCount() {
    const out = { ready: 0, total: 0 };
    const ids = onlineRoster();
    out.total = ids.length;
    ids.forEach(function (id) { if (G.ready && G.ready[id]) out.ready++; });
    return out;
  }

  // досрочный старт боя в закупке — только когда «В БОЙ» нажали все игроки
  function checkBuyReady() {
    if (!isHost() || !G.matchActive || G.phase !== 'buy') return;
    const c = buyReadyCount();
    if (c.total > 0 && c.ready >= c.total) beginLive();
  }

  // подпись кнопки «В БОЙ» в магазине: сколько игроков уже готовы (считая себя)
  function updateShopReadyLabel() {
    const sb = $('shopClose');
    if (!sb) return;
    if (G.mode !== 'online' || G.phase !== 'buy') { sb.textContent = 'В БОЙ'; return; }
    const c = buyReadyCount();
    const mine = !!(G.ready && G.ready[Net.id]);
    const cnt = c.total > 1 ? ' · ' + c.ready + '/' + c.total : '';
    sb.textContent = mine ? ('ЖДЁМ' + cnt) : ('В БОЙ' + cnt);
  }

  function readyCount() {
    const out = { ready: 0, total: 0 };
    const list = Net.peers ? Net.peers() : [];
    const ids = list.map(function (p) { return p.id; }).filter(function (id) { return id !== Net.id; });
    out.total = ids.length;
    ids.forEach(function (id) { if (G.ready && G.ready[id]) out.ready++; });
    return out;
  }

  function allReadyInLobby() {
    const c = readyCount();
    return c.total > 0 && c.ready >= c.total;
  }

  function renderStartButton() {
    const b = $('btnStart');
    if (!b || G.state !== 'lobby') return;
    if (G.mode !== 'online') { b.textContent = 'В БОЙ'; return; }
    if (!isHost()) {
      const mine = !!(G.ready && G.ready[Net.id]);
      b.textContent = mine ? 'ГОТОВ ✓' : 'ГОТОВ';
      b.classList.toggle('primary', mine);
      return;
    }
    const c = readyCount();
    b.textContent = c.total ? 'В БОЙ · ГОТОВЫ ' + c.ready + '/' + c.total : 'В БОЙ';
    b.classList.add('primary');
  }

  // полный срез состояния от хоста: команды, раунд, таймеры, лежащее оружие
  function sendSync() {
    if (!isHost() || !G.matchActive) return;
    const B = G.bomb || null;
    Net.send({
      t: 'sync',
      tm: teamsPayload(),
      rn: G.round, ph: G.phase,
      b: +G.buyTime.toFixed(1), rt: +G.roundTime.toFixed(1),
      tw: { atk: G.teamWins.atk || 0, def: G.teamWins.def || 0 },
      bo: (B && isBombMode()) ? {
        c: B.carrier || 0, pl: B.planted ? 1 : 0, s: B.site || '',
        x: +(B.x || 0).toFixed(1), z: +(B.z || 0).toFixed(1),
        f: +(B.fuse || 0).toFixed(1), d: +(B.defuse || 0).toFixed(1), p: +(B.plant || 0).toFixed(1),
        du: B.defuser || 0, ex: B.exploded ? 1 : 0, de: B.defused ? 1 : 0,
        dr: B.dropped ? 1 : 0
      } : null,
      dr: (G.drops || []).map(function (d) {
        return { id: d.id, k: d.kind, a: d.ammo | 0, r: d.reserve | 0, s: d.slot, x: +d.x.toFixed(2), z: +d.z.toFixed(2), y: +d.y.toFixed(2) };
      })
    });
  }

  function syncDrops(list) {
    if (!list) return;
    if (!G.drops) G.drops = [];
    const seen = {};
    list.forEach(function (o) { seen[o.id] = 1; });
    for (let i = G.drops.length - 1; i >= 0; i--) {
      const d = G.drops[i];
      if (!seen[d.id]) removeDrop(d);
    }
    list.forEach(function (o) {
      let have = null;
      for (let i = 0; i < G.drops.length; i++) if (G.drops[i].id === o.id) { have = G.drops[i]; break; }
      if (have) return;
      // не воскрешаем ствол, который только что подобрали и хост ещё не подтвердил
      if (G._recentPick) {
        for (let i = G._recentPick.length - 1; i >= 0; i--) {
          const r = G._recentPick[i];
          if (G.time - r.t > 1.5) { G._recentPick.splice(i, 1); continue; }
          if (r.k === o.k && Math.hypot(r.x - o.x, r.z - o.z) < 2.5) return;
        }
      }
      const d = spawnDrop(o.k, o.a, o.r, o.x, o.z, o.s, o.y, true);
      if (d) {
        d.id = o.id;
        if (G.dropSeq < o.id) G.dropSeq = o.id;
      }
    });
  }

  function applySync(msg) {
    if (msg.tm) applyTeams(msg.tm);
    if (typeof msg.rn === 'number' && msg.rn > 0) G.round = msg.rn;
    if (typeof msg.b === 'number') G.buyTime = msg.b;
    if (typeof msg.rt === 'number') G.roundTime = msg.rt;
    if (msg.tw) G.teamWins = { atk: msg.tw.atk || 0, def: msg.tw.def || 0 };
    if (msg.bo) {
      const o = msg.bo, B = G.bomb;
      if (B) {
        const wasPlanted = B.planted;
        B.carrier = o.c || null;
        B.planted = !!o.pl;
        if (o.s) B.site = o.s;
        B.x = o.x || 0; B.z = o.z || 0;
        B.fuse = typeof o.f === 'number' ? o.f : B.fuse;
        B.defuse = o.d || 0;
        B.plant = o.p || 0;
        B.defuser = o.du || null;
        B.dropped = !!o.dr;
        B.exploded = !!o.ex;
        B.defused = !!o.de;
        if (B.planted && !wasPlanted) placeBombMesh(B.x, B.z, true);
        else if (!B.planted && B.dropped) placeBombMesh(B.x, B.z, false);
        else if (!B.planted && !B.dropped && bombVis.mesh) bombVis.mesh.visible = false;
        updateCarrierVisuals();
      }
    }
    if (msg.dr && G.mode === 'online' && !isHost()) syncDrops(msg.dr);
    if (msg.ph && msg.ph !== G.phase) {
      if (msg.ph === 'buy') { hideRoundEnd(); startRound(msg.rn || G.round, true); }
      else if (msg.ph === 'live') {
        if (G.phase !== 'buy') { hideRoundEnd(); startRound(msg.rn || G.round, true); }
        beginLive();
      }
    }
  }

  function awardKillMoney(head) {
    G.money += KILL_MONEY + (head ? HEAD_MONEY : 0);
    updateRoundHud();
  }

  function endMatch() {
    G.matchActive = false;
    G.state = 'menu';
    G.sbPinned = false; G._sbHeld = false; setScoreboard(false);
    G.streak = 0; G.multiN = 0; G.bannerQueue = []; G.bannerBusy = false;
    const kb = $('killBanner'); if (kb) kb.classList.add('hidden');
    G.quickMatch = false;
    G.searchDone = false;
    G.phase = 'idle';
    closeShop(true);
    cancelAutoStart();
    stopLobbyTicker();
    clearTimeout(G._searchTimer);
    $('hud').classList.add('hidden');
    $('controls').classList.add('hidden');
    showScreen('menu');
    Snd.ambient(false);
    clearDrops();
    clearBots();
  }
  function clearBots() {
    G.players.forEach(function (p, id) {
      if (p.isBot) { removeModel(p); G.players.delete(id); }
    });
  }

  function hideScreens() {
    ['menu', 'lobby', 'pause', 'profile', 'summary', 'settings', 'tutorial', 'missions', 'friends'].forEach(function (id) {
      const el = $(id);
      if (el) el.classList.add('hidden');
    });
  }
  function showScreen(id) {
    hideScreens();
    $(id).classList.remove('hidden');
  }

  // ============================================================
  //  ОСНОВНОЙ ЦИКЛ
  // ============================================================
  function update(dt) {
    G.time += dt;

    if (G.state === 'play' && !G.paused) {
      updateKeyboard();
      updateLocalPlayer(dt);
      updateWeapon(dt);
      updateBomb(dt);
      updateDrops(dt);
      updateBots(dt);

      // интерполяция удалённых
      G.players.forEach(function (p) {
        if (p.isMe || p.isBot) return;
        if (!p.model) return;
        const k = 1 - Math.exp(-13 * dt);
        p.pos.x += (p.target.x - p.pos.x) * k;
        p.pos.y += (p.target.y - p.pos.y) * k;
        p.pos.z += (p.target.z - p.pos.z) * k;
        let dy = p.target.yaw - p.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        p.yaw += dy * k;
        p.pitch += (p.target.pitch - p.pitch) * k;
        p.crouchAmt += ((p.target.crouch ? 1 : 0) - p.crouchAmt) * Math.min(1, 10 * dt);
        updateRemoteModel(p, dt);
      });

      // респавн
      if (G.me.dead) {
        if (isBombMode()) {
          $('respawnIn').textContent = 'ЖДЁМ КОНЦА РАУНДА';
          updateSpectateCamera();
          if (G.time - (G.lastSpecHud || 0) > 0.3) { G.lastSpecHud = G.time; updateSpectateHud(); }
        } else {
          G.me.respawnT -= dt;
          $('respawnIn').textContent = 'Возрождение через ' + Math.max(0, Math.ceil(G.me.respawnT));
          if (G.me.respawnT <= 0) respawn(G.me);
        }
      } else if (G.spectate) {
        G.spectate = null;
        updateSpectateHud();
      }

      // раунды: закупка → бой → итоги
      // переходы ведёт только хост; клиент тикает таймеры для HUD и ждёт сообщения
      if (G.matchActive) {
        const auth = roundHost();
        if (G.phase === 'buy') {
          G.buyTime -= dt;
          if (G.buyTime <= 0) { G.buyTime = 0; if (auth) beginLive(); }
        } else if (G.phase === 'live') {
          G.roundTime -= dt;
          if (G.roundTime <= 0) {
            G.roundTime = 0;
            if (auth) {
              if (isBombMode()) {
                if (!(G.bomb && G.bomb.planted)) endRound('def', 'ВРЕМЯ ВЫШЛО');
              } else {
                endRound();
              }
            }
          }
        } else if (G.phase === 'end') {
          G.endT -= dt;
          if (G.endT <= 0) { if (auth) nextRound(); }
          else if ($('reNext')) $('reNext').textContent = Math.max(0, Math.ceil(G.endT));
        }
      }

      // сеть
      if (G.mode === 'online' && G.time - G.lastNetSend > 0.066) {
        G.lastNetSend = G.time;
        sendState();
      }
      if (G.mode === 'online' && isHost() && G.time - (G.lastSync || 0) > 0.5) {
        G.lastSync = G.time;
        sendSync();
      }

      updateGrenades(dt);

      // HUD
      if (G.time - G.lastHud > 0.08) {
        G.lastHud = G.time;
        updateHud(dt);
      }
    }
  }

  function render() {
    const r = G.renderer;
    // Android: карта теней перерисовывается через кадр — экономим глубинный проход
    if (G.shadowThrottle && r.shadowMap.enabled) {
      G._shTick = (G._shTick || 0) + 1;
      if (G._shTick % (G.shadowEvery || 2) === 0) r.shadowMap.needsUpdate = true;
    }
    // сцена идёт в буфер, затем полноэкранный проход добавляет bloom и грейд
    if (window.PostFX && PostFX.enabled && PostFX.render(G.time)) {
      r.setRenderTarget(null);
    } else {
      r.clear();
      r.render(G.scene, G.camera);
    }
    r.clearDepth();
    if (G.weaponMesh && G.state === 'play' && !G.me.dead && !G.scoped) {
      r.render(G.viewScene, G.viewCamera);
    }
    updateNameTags();
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    // Android-экраны 120+ Гц: после замера частоты рисуем каждый второй кадр
    // (~60 fps) — нагрузка на GPU вдвое ниже, плавность та же.
    if (G._halfRate) {
      G._halfFlip = !G._halfFlip;
      if (G._halfFlip) return;
    }
    if (!G.lastFrame) G.lastFrame = ts;
    const rawDt = Math.max(0.0001, (ts - G.lastFrame) / 1000);
    let dt = rawDt;
    G.lastFrame = ts;
    if (dt > 0.06) dt = 0.06;
    // замер частоты экрана в меню: на 120+ Гц включаем половинную частоту
    if (G.isAndroid && !G._refreshChecked && G.state === 'menu' && !document.hidden) {
      if (rawDt < 0.05) {
        if (!G._refreshSamples) G._refreshSamples = [];
        G._refreshSamples.push(rawDt);
        if (G._refreshSamples.length >= 36) {
          const arr = G._refreshSamples.slice().sort(function (a, b) { return a - b; });
          const med = arr[arr.length >> 1];
          G._refreshChecked = true;
          if (med > 0 && med < 0.0096) G._halfRate = true;
          G._refreshSamples = null;
        }
      } else {
        G._refreshSamples = [];
      }
    }

    const tSec = ts * 0.001;
    if (G.sky) G.sky.material.uniforms.uTime.value = tSec;
    // вода, лужи и мерцание ламп живут и в меню
    if (window.World && World.update) World.update(tSec, dt);
    if (window.Weather) Weather.update(dt, tSec, G.state === 'play' && G.me ? G.camera.position : null);
    if (G.sun && G.sunOffset) {
      if (G.state === 'play' && G.me && !G.me.dead) {
        G._shHalf = 24;
        const sx2 = G.me.pos.x, sz2 = G.me.pos.z;
        if (!G._shX || Math.abs(sx2 - G._shX) > 0.25 || Math.abs(sz2 - G._shZ) > 0.25) {
          G._shX = sx2; G._shZ = sz2;
          updateSunShadow(sx2, sz2, 24);
        }
      } else if (G._shHalf !== 32) {
        G._shHalf = 32; G._shX = 0; G._shZ = 0;
        updateSunShadow(0, 0, 32);
      }
    }

    if (G.state === 'play') update(dt);
    if (G.fpsAcc === undefined) { G.fpsAcc = 0; G.fpsN = 0; }
    G.fpsAcc += rawDt; G.fpsN++;
    if (G.fpsAcc > 0.5) {
      const fps = G.fpsN / G.fpsAcc;
      if (el.fpsVal) el.fpsVal.textContent = Math.round(fps);
      // адаптивное разрешение в бою: не даём кадрам проваливаться
      // (в фоновой вкладке rAF тормозится браузером — не штрафуем разрешение)
      if (G.state === 'play' && G.quality >= 1 && !G.paused && !document.hidden) {
        G.perfT = (G.perfT || 0) + G.fpsAcc;
        G.perfSlow = (G.perfSlow || 0) + (fps < 50 ? 1 : 0);
        G.perfFast = (G.perfFast || 0) + (fps > 56 ? 1 : 0);
        G.perfN = (G.perfN || 0) + 1;
        if (G.perfT >= 1.6) {
          const slowK = G.perfSlow / Math.max(1, G.perfN);
          const fastK = G.perfFast / Math.max(1, G.perfN);
          let sc = G.adaptiveScale || 1;
          const floorSc = G.isAndroid ? 0.5 : 0.65;
          // адаптация только разрешением: постобработка, bloom и тени остаются
          // включёнными весь бой (их набор задаёт выбранное качество в настройках)
          if (slowK > 0.5 && sc > floorSc) {
            sc = Math.max(floorSc, sc - 0.12);
            updatePixelRatio(sc);
          } else if (fastK > 0.7 && sc < 1) {
            sc = Math.min(1, sc + 0.05);
            updatePixelRatio(sc);
          }
          // при просадке реже перерисовываем карту теней (тени остаются
          // включёнными, а кадры идут ровнее); при запасе возвращаем частоту
          if (G.isAndroid && G.shadowThrottle) {
            if (slowK > 0.5) G.shadowEvery = 3;
            else if (fastK > 0.7) G.shadowEvery = 2;
          }
          G.perfT = 0; G.perfN = 0; G.perfSlow = 0; G.perfFast = 0;
        }
      } else {
        G.perfT = 0; G.perfN = 0; G.perfSlow = 0; G.perfFast = 0;
      }
      G.fpsAcc = 0; G.fpsN = 0;
    }
    if (G.state === 'play') updateEffects(dt);
    render();
  }

  // ============================================================
  //  ВВОД
  // ============================================================
  // ============================================================
  //  РАСКЛАДКА И РЕДАКТОР СЕНСОРНЫХ КНОПОК
  // ============================================================
  const CTL_KEY = 'shootncats.controls.v1';
  const CTL_IDS = ['fire', 'aim', 'jump', 'crouch', 'switch', 'drop'];
  const CTL_DEFAULT = {
    fire:   { x: 86, y: 79, s: 96 },
    aim:    { x: 66, y: 71, s: 62 },
    jump:   { x: 87, y: 64, s: 52 },
    crouch: { x: 68, y: 55, s: 50 },
    switch: { x: 52, y: 86, s: 64 },
    drop:   { x: 46, y: 74, s: 52 }
  };
  let ctlLayout = null;
  let ctlSaved = null;
  let ctlEditing = false;
  let ctlSel = null;

  function ctlEl(id) {
    return $('btn' + id.charAt(0).toUpperCase() + id.slice(1));
  }

  function ctlDefaults() {
    // Кнопки по умолчанию компактнее на всех экранах: короткая сторона 360 px
    // даёт ~0.68, ПК и планшеты — 1.25 от базового размера.
    const mn = Math.min(innerWidth, innerHeight);
    const k = Math.max(0.68, Math.min(1.25, mn / 540));
    const out = {};
    for (let i = 0; i < CTL_IDS.length; i++) {
      const id = CTL_IDS[i], d = CTL_DEFAULT[id];
      out[id] = { x: d.x, y: d.y, s: Math.round(d.s * k) };
    }
    return out;
  }

  // Сохранённая раскладка могла остаться от старой версии без новых кнопок
  // (например, без «СМЕНЫ»): дополняем её значениями по умолчанию и чиним диапазоны.
  function ctlNormalize(o) {
    const def = ctlDefaults();
    const out = {};
    let any = false;
    for (let i = 0; i < CTL_IDS.length; i++) {
      const id = CTL_IDS[i];
      const src = (o && o[id] && isFinite(o[id].x) && isFinite(o[id].y) && isFinite(o[id].s)) ? o[id] : null;
      if (src) any = true;
      const v = src || def[id];
      out[id] = {
        x: Math.max(3, Math.min(97, +v.x)),
        y: Math.max(4, Math.min(96, +v.y)),
        s: Math.max(10, Math.min(600, +v.s))
      };
    }
    return any ? out : null;
  }

  function ctlRead() {
    try {
      const raw = localStorage.getItem(CTL_KEY);
      if (!raw) return null;
      return ctlNormalize(JSON.parse(raw));
    } catch (e) { }
    return null;
  }

  function ctlApply(layout) {
    if (!layout) return;
    const def = ctlDefaults();
    for (let i = 0; i < CTL_IDS.length; i++) {
      const id = CTL_IDS[i], el = ctlEl(id);
      if (!el) continue;
      let b = layout[id];
      if (!b || !isFinite(b.x) || !isFinite(b.y) || !isFinite(b.s)) {
        b = def[id];
        layout[id] = { x: b.x, y: b.y, s: b.s };
      }
      const w = id === 'switch' ? Math.round(b.s * 1.3) : b.s;
      const h = id === 'switch' ? Math.round(b.s * 0.8) : b.s;
      el.style.left = b.x + '%';
      el.style.top = b.y + '%';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      el.style.marginLeft = (-w / 2) + 'px';
      el.style.marginTop = (-h / 2) + 'px';
    }
  }

  function ctlSelect(id) {
    ctlSel = id;
    for (let i = 0; i < CTL_IDS.length; i++) {
      const el = ctlEl(CTL_IDS[i]);
      if (el) el.classList.toggle('sel', CTL_IDS[i] === id);
    }
  }

  function ctlOpen() {
    ctlSaved = ctlRead() || ctlDefaults();
    ctlLayout = JSON.parse(JSON.stringify(ctlSaved));
    ctlEditing = true;
    document.documentElement.classList.add('editing-controls');
    $('ctlEditor').classList.remove('hidden');
    const screens = document.querySelectorAll('.screen');
    for (let i = 0; i < screens.length; i++) screens[i].classList.add('hidden');
    $('controls').classList.remove('hidden');
    ctlApply(ctlLayout);
    ctlSelect('fire');
    Snd.ui();
  }

  function ctlClose(apply) {
    if (apply && ctlLayout) {
      ctlSaved = JSON.parse(JSON.stringify(ctlLayout));
      try { localStorage.setItem(CTL_KEY, JSON.stringify(ctlSaved)); } catch (e) { }
    }
    ctlEditing = false;
    document.documentElement.classList.remove('editing-controls');
    $('ctlEditor').classList.add('hidden');
    $('controls').classList.add('hidden');
    $('settings').classList.remove('hidden');
    ctlSelect(null);
    ctlApply(ctlSaved || ctlDefaults());
  }

  function ctlSize(delta) {
    if (!ctlEditing || !ctlSel || !ctlLayout) return;
    const b = ctlLayout[ctlSel];
    if (!b) return;
    b.s = Math.max(10, Math.min(600, b.s + delta));
    ctlApply(ctlLayout);
  }

  function setupControlsEditor() {
    for (let i = 0; i < CTL_IDS.length; i++) {
      (function (id) {
        const el = ctlEl(id);
        if (!el) return;
        el.addEventListener('pointerdown', function (e) {
          if (!ctlEditing) return;
          e.preventDefault();
          e.stopPropagation();
          ctlSelect(id);
          const r = el.getBoundingClientRect();
          const offX = e.clientX - (r.left + r.width / 2);
          const offY = e.clientY - (r.top + r.height / 2);
          const move = function (ev) {
            if (!ctlLayout[id]) return;
            const x = Math.max(3, Math.min(97, (ev.clientX - offX) / innerWidth * 100));
            const y = Math.max(4, Math.min(96, (ev.clientY - offY) / innerHeight * 100));
            ctlLayout[id].x = Math.round(x * 10) / 10;
            ctlLayout[id].y = Math.round(y * 10) / 10;
            ctlApply(ctlLayout);
          };
          const up = function () {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
          window.addEventListener('pointercancel', up);
        });
      })(CTL_IDS[i]);
    }
  }

  function setupSwitchSwipe() {
    const btn = $('btnSwitch');
    if (!btn) return;
    let swipe = null;

    function selectSlot(slot) {
      const p = G.me;
      if (!p || p.dead) return;
      let target = null;
      if (slot === 4) target = p.nadeCount > 0 ? 'grenade' : null;
      else if (slot === 3) target = p.knife || 'knife';
      else if (slot === 2) target = (p.secondary && ownsWeapon(p, p.secondary)) ? p.secondary : DEFAULT_PISTOL;
      else if (slot === 1 && p.primary && ownsWeapon(p, p.primary)) target = p.primary;
      if (!target) {
        btn.classList.remove('deny');
        void btn.offsetWidth;
        btn.classList.add('deny');
        setTimeout(function () { btn.classList.remove('deny'); }, 220);
        return;
      }
      const changed = p.weapon !== target;
      equipWeapon(target);
      if (changed) {
        if (isKnifeId(target)) Snd.knifeOut(); else Snd.switchWeapon(target);
      }
      btn.classList.remove('hit');
      void btn.offsetWidth;
      btn.classList.add('hit');
      setTimeout(function () { btn.classList.remove('hit'); }, 160);
    }

    const clearSwipe = function () {
      swipe = null;
      btn.classList.remove('held', 'swiping');
    };

    // тап по зоне смены оружия = перезарядка; нож или полный магазин — осмотр оружия
    function tapAction() {
      const p = G.me;
      if (!p || p.dead) return;
      const w = currentWeapon();
      const st = p.weapons[p.weapon] || { ammo: 0, reserve: 0 };
      if (!w.melee && p.reloading <= 0 && st.ammo < magOf(w) && st.reserve > 0) {
        startReload();
      } else {
        startInspect();
      }
      btn.classList.remove('hit');
      void btn.offsetWidth;
      btn.classList.add('hit');
      setTimeout(function () { btn.classList.remove('hit'); }, 160);
    }

    btn.addEventListener('pointerdown', function (e) {
      if (ctlEditing || G.state !== 'play') return;
      e.preventDefault();
      e.stopPropagation();
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, used: false };
      btn.classList.add('held', 'swiping');
      try { btn.setPointerCapture(e.pointerId); } catch (err) { }
    });

    btn.addEventListener('pointermove', function (e) {
      if (!swipe || e.pointerId !== swipe.id || swipe.used) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (Math.max(ax, ay) < 18) return;
      if (ax >= ay) {
        swipe.used = true;
        selectSlot(dx < 0 ? 3 : 2);
      } else if (dy > 0) {
        swipe.used = true;
        selectSlot(1);
      } else if (dy < 0) {
        swipe.used = true;
        selectSlot(4);
      }
      if (swipe.used) btn.classList.remove('held', 'swiping');
    });

    const endSwipe = function (e) {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      const tap = !swipe.used && Math.max(Math.abs(dx), Math.abs(dy)) < 16;
      clearSwipe();
      if (tap) tapAction();
    };
    const cancelSwipe = function (e) {
      if (!swipe || e.pointerId !== swipe.id) return;
      clearSwipe();
    };
    btn.addEventListener('pointerup', endSwipe);
    btn.addEventListener('pointercancel', cancelSwipe);
    btn.addEventListener('lostpointercapture', cancelSwipe);
  }

  function setupInput() {
    const canvas = $('c');

    // ---------- клавиатура / мышь (десктоп) ----------
    const keys = {};
    window.addEventListener('keydown', function (e) {
      keys[e.code] = true;
      if (G.state !== 'play') return;
      if (e.code === 'KeyR') input.reload = true;
      if (e.code === 'KeyQ') input.switchW = true;
      if (e.code === 'Digit1') input.slot1 = true;
      if (e.code === 'Digit2') input.slot2 = true;
      if (e.code === 'Digit3' || e.code === 'KeyV') input.slot3 = true;
      if (e.code === 'KeyB') { toggleShop(); e.preventDefault(); }
      if (e.code === 'KeyE') input.use = true;
      if (e.code === 'KeyF') cycleSpectate(1);
      if (e.code === 'KeyG') cycleSpectate(-1);
      if (e.code === 'KeyX' && !e.repeat) dropCurrentWeapon();
      if (e.code === 'Space') { input.jump = true; e.preventDefault(); }
      if (e.code === 'ControlLeft' || e.code === 'KeyC') input.crouch = true;
      if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat) { G._sbHeld = true; setScoreboard(true); }
      }
    });
    window.addEventListener('keyup', function (e) {
      keys[e.code] = false;
      if (e.code === 'KeyE') input.use = false;
      if (e.code === 'ControlLeft' || e.code === 'KeyC') input.crouch = false;
      if (e.code === 'Tab') { G._sbHeld = false; if (!G.sbPinned) setScoreboard(false); }
    });

    window.addEventListener('blur', function () {
      for (const k in keys) delete keys[k];
      input.mz = 0; input.mx = 0; input.fire = false;
      G.nadeCharge = -1;
      if (G._sbHeld) { G._sbHeld = false; if (!G.sbPinned && G.state === 'play') setScoreboard(false); }
    });

    canvas.addEventListener('click', function () {
      if (G.state === 'play' && !isMobile() && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock();
      }
    });

    document.addEventListener('mousemove', function (e) {
      if (G.state !== 'play') return;
      if (document.pointerLockElement === canvas) {
        input.lookX += e.movementX;
        input.lookY += e.movementY;
      }
    });

    canvas.addEventListener('mousedown', function (e) {
      if (G.state !== 'play') return;
      if (e.button === 0) {
        input.fire = true;
        if (!document.pointerLockElement && !isMobile()) canvas.requestPointerLock();
      } else if (e.button === 2) {
        input.aimToggle = !input.aimToggle;
      }
    });
    window.addEventListener('mouseup', function (e) {
      if (e.button === 0) input.fire = false;
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // ---------- тач ----------
    const stickZone = $('stickZone');
    const stickBase = $('stickBase');
    const stickKnob = $('stickKnob');
    const lookZone = $('lookZone');
    let stickId = null, lookId = null, stickOrigin = { x: 0, y: 0 };

    stickZone.addEventListener('pointerdown', function (e) {
      if (G.state !== 'play') return;
      e.preventDefault();
      stickId = e.pointerId;
      const r = stickZone.getBoundingClientRect();
      stickOrigin.x = e.clientX - r.left;
      stickOrigin.y = e.clientY - r.top;
      stickBase.style.left = (stickOrigin.x - 59) + 'px';
      stickBase.style.bottom = (r.height - stickOrigin.y - 59) + 'px';
      stickBase.style.top = 'auto';
      stickBase.classList.add('active');
      stickZone.setPointerCapture(e.pointerId);
      input.touchMove = true;
    });

    stickZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== stickId) return;
      const r = stickZone.getBoundingClientRect();
      let dx = (e.clientX - r.left) - stickOrigin.x;
      let dy = (e.clientY - r.top) - stickOrigin.y;
      const len = Math.hypot(dx, dy);
      const max = 46;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      stickKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      input.mx = dx / max;
      input.mz = dy / max;
    });

    const endStick = function (e) {
      if (e.pointerId !== stickId) return;
      stickId = null;
      input.mx = 0; input.mz = 0;
      stickKnob.style.transform = '';
      stickBase.classList.remove('active');
      stickBase.style.left = ''; stickBase.style.bottom = ''; stickBase.style.top = '';
    };
    stickZone.addEventListener('pointerup', endStick);
    stickZone.addEventListener('pointercancel', endStick);

    // обзор + тап-выстрел
    let lookLast = { x: 0, y: 0 };
    let tapT = 0, tapMoved = 0, tapX = 0, tapY = 0;
    lookZone.addEventListener('pointerdown', function (e) {
      if (G.state !== 'play') return;
      e.preventDefault();
      lookId = e.pointerId;
      lookLast.x = e.clientX; lookLast.y = e.clientY;
      tapX = e.clientX; tapY = e.clientY;
      tapT = performance.now();
      tapMoved = 0;
      try { lookZone.setPointerCapture(e.pointerId); } catch (err) { }
    });
    lookZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== lookId) return;
      const dx = e.clientX - lookLast.x;
      const dy = e.clientY - lookLast.y;
      lookLast.x = e.clientX; lookLast.y = e.clientY;
      input.lookX += dx;
      input.lookY += dy;
      tapMoved += Math.abs(dx) + Math.abs(dy);
    });
    const endLook = function (e) {
      if (e.pointerId !== lookId) return;
      lookId = null;
      const dt = performance.now() - tapT;
      if (dt < 200 && tapMoved < 16) tapFire();
    };
    lookZone.addEventListener('pointerup', endLook);
    lookZone.addEventListener('pointercancel', endLook);

    // кнопки
    function bindHold(id, on, off) {
      const b = $(id);
      b.addEventListener('pointerdown', function (e) {
        if (ctlEditing) return;
        e.preventDefault(); e.stopPropagation();
        b.classList.add('held');
        on();
      });
      const up = function (e) {
        b.classList.remove('held');
        if (off) off();
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    }

    bindHold('btnFire', function () { input.fire = true; }, function () { input.fire = false; });
    bindHold('btnAim', function () { input.aimToggle = !input.aimToggle; });
    bindHold('btnJump', function () { input.jump = true; });
    bindHold('btnBomb', function () { input.use = true; }, function () { input.use = false; });
    const pickupBtn = document.getElementById('pickupBtn');
    if (pickupBtn) pickupBtn.addEventListener('click', function () {
      const d = (G.nearDrop && G.drops) ? G.drops.filter(function (x) { return x.id === G.nearDrop; })[0] : null;
      if (d) { Snd.resume(); pickupDrop(d); }
    });
    const specNextBtn = document.getElementById('specNext');
    if (specNextBtn) specNextBtn.addEventListener('click', function () { Snd.ui(); cycleSpectate(1); });
    const specPrevBtn = document.getElementById('specPrev');
    if (specPrevBtn) specPrevBtn.addEventListener('click', function () { Snd.ui(); cycleSpectate(-1); });
    bindHold('btnCrouch', function () { input.crouch = !input.crouch; });
    setupSwitchSwipe();
    bindHold('btnDrop', function () { dropCurrentWeapon(); });

    // обновление клавиш в update
    G.keys = keys;
  }

  function isTouchDevice() {
    if (navigator.maxTouchPoints > 0) return true;
    if ('ontouchstart' in window) return true;
    try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; }
  }

  // Сенсорный интерфейс включается по возможностям устройства, а не по ширине окна:
  // иначе на телефоне в альбомной ориентации (шире 900px) кнопки исчезали.
  function applyTouchUi() {
    const mode = G.controlsMode || 'auto';
    const on = mode === 'on' || (mode === 'auto' && isTouchDevice());
    G.controlsOn = on;
    document.documentElement.classList.toggle('touch', on);
    document.documentElement.classList.toggle('no-touch', !on);
    if (!on) $('controls').classList.add('hidden');
  }

  function isMobile() {
    return !!G.controlsOn;
  }

  function updateKeyboard() {
    const k = G.keys || {};
    let mx = 0, mz = 0;
    if (k['KeyW'] || k['ArrowUp']) mz -= 1;
    if (k['KeyS'] || k['ArrowDown']) mz += 1;
    if (k['KeyA'] || k['ArrowLeft']) mx -= 1;
    if (k['KeyD'] || k['ArrowRight']) mx += 1;
    if (!input.touchMove) {
      input.mx = mx;
      input.mz = mz;
    }
    input.shiftAim = !!(k['ShiftLeft'] || k['ShiftRight']);
  }

  // ============================================================
  //  МЕНЮ
  // ============================================================
  const STORE_KEY = 'dustyard.settings.v1';

  function loadSettings() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      const ps = (window.Profile && Profile.data && Profile.data.settings && typeof Profile.data.settings === 'object') ? Profile.data.settings : {};
      const s = Object.assign({}, stored, ps);
      const pname = (window.Profile && Profile.data && Profile.data.name) ? Profile.data.name : '';
      const nm = pname || stored.name;
      if (nm) {
        const ni = $('nameInput'); if (ni) ni.value = nm;
        const pni = $('profNameInput'); if (pni) pni.value = nm;
        const disp = $('profNameDisp'); if (disp) disp.textContent = String(nm).trim().slice(0, 12) || 'КОТ';
        const pn = $('pbName'); if (pn) pn.textContent = String(nm).trim().slice(0, 12) || 'КОТ';
      }
      if (s.sens) { G.sens = s.sens; $('sensInput').value = s.sens; $('sensVal').textContent = (+s.sens).toFixed(2); }
      if (s.quality !== undefined) { G.quality = s.quality; $('qualInput').value = s.quality; }
      if (s.vol !== undefined) { G.vol = s.vol; $('volInput').value = s.vol; }
      if (s.fov) { G.fov = s.fov; $('fovInput').value = s.fov; }
      if (s.invert !== undefined) G.invertY = !!s.invert;
      if (s.dmg !== undefined) G.showDmg = !!s.dmg;
      if (s.ch) G.chColor = s.ch;
      if (s.controls) G.controlsMode = s.controls;
    } catch (e) { }
    syncSettingsUi();
  }
  function saveSettings() {
    const nameVal = $('nameInput') ? $('nameInput').value : '';
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        name: nameVal, sens: G.sens, quality: G.quality,
        vol: G.vol, fov: G.fov, invert: G.invertY, dmg: G.showDmg !== false, ch: G.chColor, controls: G.controlsMode || 'auto'
      }));
    } catch (e) { }
    if (window.Profile && Profile.setSettings) {
      try {
        if (Profile.setName) Profile.setName(nameVal);
        Profile.setSettings({
          sens: G.sens, quality: G.quality, vol: G.vol, fov: G.fov,
          invert: !!G.invertY, dmg: G.showDmg !== false, ch: G.chColor || '#eafff0', controls: G.controlsMode || 'auto'
        });
      } catch (e) { }
    }
  }

  function writeSettingsStore() {
    try {
      const ni = $('nameInput');
      const nm = (window.Profile && Profile.data && Profile.data.name) || (ni && ni.value) || 'КОТ';
      localStorage.setItem(STORE_KEY, JSON.stringify({
        name: nm, sens: G.sens, quality: G.quality,
        vol: G.vol, fov: G.fov, invert: G.invertY, dmg: G.showDmg !== false, ch: G.chColor || '#eafff0', controls: G.controlsMode || 'auto'
      }));
    } catch (e) { }
  }

  // Применить настройки, имя и раскладку из облачного профиля (после входа/синхронизации)
  function applyCloudSettings() {
    if (!window.Profile) return;
    const d = Profile.data || {};
    if (!G.camera) { writeSettingsStore(); return; }
    const cs = d.settings;
    if (cs && typeof cs === 'object') {
      if (typeof cs.sens === 'number' && isFinite(cs.sens)) {
        G.sens = cs.sens;
        if ($('sensInput')) $('sensInput').value = cs.sens;
        if ($('sensVal')) $('sensVal').textContent = (+cs.sens).toFixed(2);
      }
      if (cs.quality !== undefined && isFinite(cs.quality)) {
        G.quality = Math.max(0, Math.min(3, cs.quality | 0));
        if ($('qualInput')) $('qualInput').value = G.quality;
        applyQuality(G.quality);
      }
      if (typeof cs.vol === 'number' && isFinite(cs.vol)) {
        G.vol = cs.vol;
        if ($('volInput')) $('volInput').value = cs.vol;
        if (window.Snd && Snd.setVolume) Snd.setVolume(cs.vol);
      }
      if (typeof cs.fov === 'number' && isFinite(cs.fov)) {
        G.fov = cs.fov;
        if ($('fovInput')) $('fovInput').value = cs.fov;
        applyFov();
      }
      if (typeof cs.invert === 'boolean') G.invertY = cs.invert;
      if (typeof cs.dmg === 'boolean') G.showDmg = cs.dmg;
      if (typeof cs.ch === 'string' && cs.ch) G.chColor = cs.ch;
      if (typeof cs.controls === 'string') G.controlsMode = cs.controls;
      applyTouchUi();
      syncSettingsUi();
    }
    const tl = d.touchLayout;
    if (tl && typeof tl === 'object') {
      const n = ctlNormalize(tl);
      if (n) {
        ctlSaved = n;
        ctlLayout = JSON.parse(JSON.stringify(n));
      try { localStorage.setItem(CTL_KEY, JSON.stringify(ctlSaved)); } catch (e) { }
      if (window.Profile && Profile.setTouchLayout) { try { Profile.setTouchLayout(ctlSaved); } catch (e) { } }
        ctlApply(ctlSaved);
      }
    }
    const nm = d.name || '';
    if (nm) {
      const ni = $('nameInput'); if (ni) ni.value = nm;
      const pni = $('profNameInput'); if (pni && document.activeElement !== pni) pni.value = nm;
      const disp = $('profNameDisp'); if (disp) disp.textContent = String(nm).trim().slice(0, 12) || 'КОТ';
      const pn = $('pbName'); if (pn) pn.textContent = String(nm).trim().slice(0, 12) || 'КОТ';
      if (G.me) G.me.name = String(nm).trim().slice(0, 12) || 'КОТ';
    }
    writeSettingsStore();
    renderProfileBar();
    const prof = $('profile');
    if (prof && !prof.classList.contains('hidden')) renderProfileScreen();
  }

  // транспорт один — Firebase Realtime Database; MQTT остаётся в коде как резерв
  function currentTransport() { return 'firebase'; }

  function selectTransport() {
    window.Net = window.NetFB || window.NetMQTT;
    if (window.RTC) RTC.patch(window.Net);
  }

  function syncSettingsUi() {
    if ($('volVal')) $('volVal').textContent = Math.round((G.vol === undefined ? 0.9 : G.vol) * 100) + '%';
    if ($('fovVal')) $('fovVal').textContent = (G.fov || 74) + '°';
    const inv = $('invertBtn');
    if (inv) inv.classList.toggle('on', !!G.invertY);
    const dnb = $('dmgNumBtn');
    if (dnb) dnb.classList.toggle('on', G.showDmg !== false);
    const ch = G.chColor || '#eafff0';
    document.getElementById('crosshair').style.setProperty('--ch', ch);
    const chips = document.querySelectorAll('#chPick .chip');
    for (let i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('on', chips[i].getAttribute('data-ch') === ch);
    }

    // сенсорное управление
    const tm = G.controlsMode || 'auto';
    const tchips = document.querySelectorAll('#touchPick .chip');
    for (let i = 0; i < tchips.length; i++) {
      tchips[i].classList.toggle('on', tchips[i].getAttribute('data-tm') === tm);
    }
  }

  function applyFov() {
    const f = G.fov || 74;
    G.camera.fov = f;
    G.camera.updateProjectionMatrix();
  }

  const QUALITY = [
    { name: 'Низкая',  shadows: false, shadowSize: 512,  fogMul: 0.55, dust: false },
    { name: 'Средняя', shadows: true,  shadowSize: 1024, fogMul: 1.0,  dust: true },
    { name: 'Высокая', shadows: true,  shadowSize: 2048, fogMul: 1.25, dust: true },
    { name: 'Ультра',  shadows: true,  shadowSize: 4096, fogMul: 1.35, dust: true }
  ];

  function applyQuality(q) {
    q = Math.max(0, Math.min(3, q | 0));
    G.quality = q;
    const cfg = QUALITY[q];
    const dpr = window.devicePixelRatio || 1;
    const android = !!G.isAndroid;
    // Android-устройства уступают iPhone по пропускной способности пикселей:
    // им — пониженное разрешение и облегчённая постобработка; iPhone/ПК — как раньше
    let pr = android
      ? (q === 0 ? 0.6 : q === 1 ? Math.min(dpr, 0.85) : q === 2 ? Math.min(Math.max(dpr, 0.9), 1.0) : Math.min(Math.max(dpr, 1.0), 1.25))
      : (q === 0 ? 0.6
        : q === 1 ? Math.min(dpr, G.isMobile ? 1.0 : 1.25)
        : q === 2 ? (G.isMobile ? Math.min(Math.max(dpr, 1.0), 1.6) : Math.min(Math.max(dpr, 1.5), 2))
        : (G.isMobile ? Math.min(Math.max(dpr, 1.25), 1.75) : Math.min(Math.max(dpr, 1.75), 2)));
    if (android) {
      // планшетный экран (1280×800 CSS и больше) при PR 1.25 даёт 1.6 Мп —
      // ограничиваем число пикселей кадра по уровню качества: на телефоне
      // (≈844×390) лимит не срабатывает, на планшете экономит 25–40% заливки
      const maxPx = q === 0 ? 420000 : q === 1 ? 550000 : q === 2 ? 750000 : 950000;
      const cap = Math.sqrt(maxPx / Math.max(1, window.innerWidth * window.innerHeight));
      if (pr > cap) pr = Math.max(0.55, cap);
    }

    G.basePR = pr;
    G.adaptiveScale = 1;
    G.perfT = 0; G.perfN = 0; G.perfSlow = 0; G.perfFast = 0;
    G.renderer.setPixelRatio(pr);
    G.renderer.setSize(window.innerWidth, window.innerHeight, false);

    G.renderer.shadowMap.enabled = cfg.shadows;
    G.sun.castShadow = cfg.shadows;
    G.shadowThrottle = android && cfg.shadows;
    G.shadowEvery = (android && q >= 3) ? 3 : 2;
    G.renderer.shadowMap.type = android ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    G.renderer.shadowMap.autoUpdate = !G.shadowThrottle;
    G.renderer.shadowMap.needsUpdate = true;
    G._shTick = 0;
    // на телефоне высокое качество сохраняет тени, но карта теней меньше десктопной;
    // Android — ещё компактнее, чтобы тень не съедала кадры
    const shadowSize = android
      ? (q >= 3 ? 1024 : q >= 2 ? 768 : q >= 1 ? 512 : cfg.shadowSize)
      : (G.isMobile ? (q >= 3 ? 1536 : q >= 2 ? 1024 : cfg.shadowSize) : cfg.shadowSize);
    G.sun.shadow.mapSize.set(shadowSize, shadowSize);
    if (G.sun.shadow.map) {
      G.sun.shadow.map.dispose();
      G.sun.shadow.map = null;
    }
    G.fogMul = cfg.fogMul;
    if (G.dust) G.dust.visible = cfg.dust;

    // постобработка: низкая — без неё, средняя — грейд с MSAA 2x,
    // высокая — bloom (на телефоне MSAA 2x и один проход размытия).
    // Android: MSAA-таргеты не включаем; высокая = грейд без bloom, ультра = bloom в один проход.
    if (window.PostFX) {
      let fxKind = q >= 2 ? 'bloom' : 'grade';
      let samples = q >= 2 ? (G.isMobile ? 2 : 4) : (q >= 1 ? 2 : 0);
      if (android) {
        samples = 0;
        if (q === 2) fxKind = 'grade';
      }
      PostFX.setEnabled(q >= 1, fxKind, samples);
      PostFX.setSize(window.innerWidth, window.innerHeight, G.renderer.getPixelRatio());
    }
    if (window.Weather) Weather.setQuality(q);
    if (World.theme) applyTheme();

    G.scene.traverse(function (o) {
      if (o.isMesh && o.material) o.material.needsUpdate = true;
    });
    $('qualVal').textContent = cfg.name;
    if (G.viewScene) {
      G.viewScene.traverse(function (o) {
        if (o.isMesh && o.material) o.material.needsUpdate = true;
      });
    }
  }

  // адаптивное разрешение: при просадке FPS снижаем pixel ratio, при запасе — возвращаем
  function updatePixelRatio(scale) {
    const base = G.basePR || (window.devicePixelRatio || 1);
    const pr = Math.max(0.5, base * scale);
    G.adaptiveScale = scale;
    G.renderer.setPixelRatio(pr);
    G.renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (window.PostFX) PostFX.setSize(window.innerWidth, window.innerHeight, pr);
  }

  const MAP_NAMES = { yard: 'ПЫЛЬНЫЙ ДВОР', warehouse: 'СКЛАД', docks: 'НОЧНЫЕ ДОКИ', roofs: 'КРЫШИ' };

  function mapForRoom(room) {
    let h = 0;
    const s = String(room || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
    return World.list[h % World.list.length];
  }

  function pickMap() {
    if (G.mode === 'online') return G.roomMap || mapForRoom(Net.room);
    const m = Profile.data.map;
    if (m && m !== 'auto' && World.list.indexOf(m) >= 0) return m;
    return World.list[Math.floor(Math.random() * World.list.length)];
  }

  const MODE_ITEMS = [
    { id: 'dm', name: 'БОЙНЯ', sub: 'каждый сам за себя' },
    { id: 'bomb', name: 'РЫБАБОМБА', sub: 'закладка рыбы' }
  ];

  function modeName(id) { return id === 'bomb' ? 'РЫБАБОМБА' : 'БОЙНЯ'; }

  function renderModePick() {
    const box = $('modePick');
    if (!box) return;
    const cur = G.gameMode || Profile.data.mode || 'dm';
    box.innerHTML = '';
    MODE_ITEMS.forEach(function (it) {
      const b = document.createElement('button');
      b.className = 'chip' + (cur === it.id ? ' on' : '');
      b.innerHTML = it.name + '<small>' + it.sub + '</small>';
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        G.gameMode = it.id;
        Profile.setMode(it.id);
        renderModePick();
        renderModeHint();
      });
      box.appendChild(b);
    });
    renderModeHint();
  }

  function renderModeHint() {
    const hint = $('modeHint');
    if (!hint) return;
    hint.textContent = (G.gameMode === 'bomb')
      ? 'РЫБАБОМБА: 1×1 или 2×2. Атакующие закладывают рыбу на A или B, защитники разминируют. Одна жизнь на раунд.'
      : 'БОЙНЯ: свободный бой, респавн через 3 секунды, побеждает тот, кто наберёт больше убийств.';
  }

  function renderLobbyModePick() {
    const box = $('lobbyModePick');
    if (!box) return;
    const cur = G.roomMode || Profile.data.mode || 'dm';
    box.innerHTML = '';
    MODE_ITEMS.forEach(function (it) {
      const b = document.createElement('button');
      b.className = 'chip' + (cur === it.id ? ' on' : '');
      b.textContent = it.name;
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        setRoomMode(it.id, true);
      });
      box.appendChild(b);
    });
    const label = $('lobbyMode');
    if (label) label.textContent = modeName(cur);
  }

  function setRoomMode(id, broadcast) {
    G.roomMode = (id === 'bomb') ? 'bomb' : 'dm';
    Profile.setMode(G.roomMode);
    renderLobbyModePick();
    if (broadcast && G.mode === 'online') {
      Net.send({ t: 'mode', m: G.roomMode, h: (Net.isHost && Net.isHost()) ? 1 : 0 });
    }
  }

  // модификаторы можно менять только в лобби и только до старта боя
  function lobbyModsEditable() {
    return isHost() && G.state === 'lobby' && !G.matchActive;
  }

  function sendRoomMods() {
    if (G.mode === 'online') Net.send({ t: 'mods', m: modsPack(G.roomMods), h: 1 });
  }

  function modCardVal(m) {
    const cur = G.roomMods || {};
    if (cur[m.id] !== undefined) return cur[m.id];
    const last = G.roomModVals && G.roomModVals[m.id];
    return (last !== undefined) ? last : m.def;
  }

  function renderLobbyMods() {
    const box = $('lobbyModsPick');
    if (!box) return;
    const host = lobbyModsEditable();
    const cur = G.roomMods || {};
    box.innerHTML = '';
    MODIFIERS.forEach(function (m) {
      const on = cur[m.id] !== undefined;
      const val = modCardVal(m);
      const vals = m.values || [m.def];
      const idx = vals.indexOf(val);
      const canDec = host && on && idx > 0;
      const canInc = host && on && idx >= 0 && idx < vals.length - 1;
      const card = document.createElement('div');
      card.className = 'mod-card' + (on ? ' on' : '') + (host ? '' : ' locked');
      card.innerHTML =
        '<div class="mod-top">' +
          '<span class="mod-name">' + esc(m.name) + '</span>' +
          '<span class="mod-val">' + esc(m.fmt ? m.fmt(val) : String(val)) + '</span>' +
        '</div>' +
        '<div class="mod-ctl">' +
          '<button type="button" class="mod-btn dec"' + (canDec ? '' : ' disabled') + '>−</button>' +
          '<button type="button" class="mod-btn toggle"' + (host ? '' : ' disabled') + '>' + (on ? 'ВЫКЛ' : 'ВКЛ') + '</button>' +
          '<button type="button" class="mod-btn inc"' + (canInc ? '' : ' disabled') + '>+</button>' +
        '</div>';
      const deny = function (el) {
        if (window.Snd) Snd.ui();
        el.classList.remove('deny');
        void el.offsetWidth;
        el.classList.add('deny');
      };
      const toggle = card.querySelector('.toggle');
      toggle.addEventListener('click', function () {
        if (!host) { deny(card); return; }
        Snd.resume(); Snd.ui();
        setRoomMod(m.id, !on);
      });
      const dec = card.querySelector('.dec');
      dec.addEventListener('click', function () {
        if (!host || !canDec) return;
        Snd.resume(); Snd.ui();
        setRoomModVal(m.id, -1);
      });
      const inc = card.querySelector('.inc');
      inc.addEventListener('click', function () {
        if (!host || !canInc) return;
        Snd.resume(); Snd.ui();
        setRoomModVal(m.id, 1);
      });
      box.appendChild(card);
    });
    const hint = $('lobbyModsHint');
    const lockedHint = !isHost() ? '— только хост' : '— до старта боя';
    if (hint) hint.textContent = lockedHint;
    const note = $('lobbyModsNote');
    if (note) note.classList.toggle('hidden', !roomModsActive());
  }

  function setRoomMod(id, on) {
    if (!lobbyModsEditable()) return;
    const m = modById(id);
    if (!m) return;
    if (!G.roomMods) G.roomMods = {};
    if (on) {
      const last = G.roomModVals && G.roomModVals[id];
      G.roomMods[id] = (last !== undefined) ? modClamp(m, last) : m.def;
    } else {
      if (G.roomMods[id] !== undefined) {
        if (!G.roomModVals) G.roomModVals = {};
        G.roomModVals[id] = G.roomMods[id];
      }
      delete G.roomMods[id];
    }
    renderLobbyMods();
    sendRoomMods();
  }

  function setRoomModVal(id, dir) {
    if (!lobbyModsEditable()) return;
    const m = modById(id);
    if (!m || !G.roomMods || G.roomMods[id] === undefined) return;
    const vals = m.values || [m.def];
    const idx = vals.indexOf(G.roomMods[id]);
    const ni = Math.max(0, Math.min(vals.length - 1, (idx < 0 ? 0 : idx) + (dir < 0 ? -1 : 1)));
    G.roomMods[id] = vals[ni];
    if (!G.roomModVals) G.roomModVals = {};
    G.roomModVals[id] = vals[ni];
    renderLobbyMods();
    sendRoomMods();
  }
  function renderMapPick() {
    const box = $('mapPick');
    if (!box) return;
    box.innerHTML = '';
    const cur = Profile.data.map || 'auto';
    const items = [{ id: 'auto', name: 'ЛЮБАЯ', sub: 'каждый матч' }];
    World.list.forEach(function (id) {
      items.push({ id: id, name: MAP_NAMES[id] || id, sub: 'арена' });
    });
    items.forEach(function (it) {
      const b = document.createElement('button');
      b.className = 'chip' + (cur === it.id ? ' on' : '');
      b.innerHTML = it.name + '<small>' + it.sub + '</small>';
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        Profile.setMap(it.id);
        renderMapPick();
      });
      box.appendChild(b);
    });
  }

  function updateLobbyMap() {
    const el = $('lobbyMap');
    if (!el) return;
    if (G.mode !== 'online') { el.textContent = '—'; return; }
    const room = Net.room || $('roomCode').textContent;
    const id = G.roomMap || mapForRoom(room);
    el.textContent = MAP_NAMES[id] || id;
  }

  function renderLobbyMapPick() {
    const box = $('lobbyMapPick');
    if (!box) return;
    box.innerHTML = '';
    World.list.forEach(function (id) {
      const b = document.createElement('button');
      b.className = 'chip' + (G.roomMap === id ? ' on' : '');
      b.textContent = MAP_NAMES[id] || id;
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        // выбрать может любой: хост подтвердит выбор и разошлёт остальным
        setRoomMap(id, true);
      });
      box.appendChild(b);
    });
  }

  function setRoomMap(id, broadcast) {
    if (World.list.indexOf(id) < 0) return;
    G.roomMap = id;
    Profile.setMap(id);
    updateLobbyMap();
    renderLobbyMapPick();
    if (broadcast && G.mode === 'online') {
      const host = !!(Net.isHost && Net.isHost());
      Net.send({ t: 'map', m: id, h: host ? 1 : 0 });
    }
  }

  function randomRoom() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }

  function setupMenu() {
    const nameInput = $('nameInput');
    const roomInput = $('roomInput');

    // ---- дебаг-режим: секретный код в поле позывного ----
    function checkDebugCode() {
      if (!window.Profile || !Profile.debugCodeMatches) return;
      if (!Profile.debugCodeMatches(nameInput.value)) return;
      Profile.setDebug(true);
      nameInput.value = 'КОТ';
      saveSettings();
      if (window.Snd && Snd.buy) Snd.buy();
      renderProfileBar();
      if (window.Market && Market.render) Market.render();
    }
    nameInput.addEventListener('input', checkDebugCode);
    nameInput.addEventListener('change', checkDebugCode);
    const dbgBadge = $('debugBadge');
    if (dbgBadge) dbgBadge.addEventListener('click', function () {
      if (!window.Profile || !Profile.setDebug) return;
      Profile.setDebug(!Profile.isDebug());
      if (window.Snd) Snd.ui();
      renderProfileBar();
      if (window.Market && Market.render) Market.render();
    });

    $('btnPractice').addEventListener('click', function () {
      Snd.resume(); Snd.ui();
      G.mode = 'practice';
      G.me.name = (nameInput.value || 'КОТ').trim().slice(0, 12) || 'КОТ';
      saveSettings();
      startMatch(false);
    });

    $('btnQuick').addEventListener('click', function () {
      Snd.resume(); Snd.ui();
      G.me.name = (nameInput.value || 'КОТ').trim().slice(0, 12) || 'КОТ';
      saveSettings();
      quickMatch();
    });

    $('btnJoin').addEventListener('click', function () {
      const code = roomInput.value.trim().toUpperCase();
      if (code.length < 3) {
        roomInput.focus();
        return;
      }
      Snd.resume(); Snd.ui();
      G.mode = 'online';
      G.me.name = (nameInput.value || 'КОТ').trim().slice(0, 12) || 'КОТ';
      saveSettings();
      openLobby(code);
    });

    $('btnCopy').addEventListener('click', function () {
      const code = $('roomCode').textContent;
      const base = location.href.split('?')[0];
      const link = base + '?room=' + code;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(function () {
          $('btnCopy').textContent = 'СКОПИРОВАНО';
          setTimeout(function () { $('btnCopy').textContent = 'КОПИРОВАТЬ ССЫЛКУ'; }, 1600);
        }).catch(function () {
          $('btnCopy').textContent = 'КОД: ' + code;
        });
      } else {
        $('btnCopy').textContent = 'КОД: ' + code;
      }
    });

    $('btnStart').addEventListener('click', function () {
      Snd.ui();
      // матч запускает только хост, остальные отмечаются готовыми
      if (G.mode === 'online' && !isHost()) {
        const mine = !!(G.ready && G.ready[Net.id]);
        setReady(!mine, 'lobby');
        return;
      }
      if (G.mode === 'online' && lobbyBombMode()) {
        const n = Net.peers().length;
        if (!bombSquadOk(n)) { setLobbyStatus(lobbySquadStatus(n), 'bad'); return; }
      }
      cancelAutoStart();
      startMatch(false);
    });

    const shopBtn = $('shopClose');
    if (shopBtn) shopBtn.addEventListener('click', function () {
      Snd.ui();
      // бой начинается одновременно у всех и только когда «В БОЙ» нажали все:
      // каждый (включая хоста) отмечается готовым, хост стартует при полном составе
      if (G.mode === 'online') {
        if (G.phase === 'buy') {
          const mine = !!(G.ready && G.ready[Net.id]);
          setReady(!mine);
        } else if (isHost()) beginLive();
        closeShop();
        return;
      }
      beginLive();
      closeShop();
    });
    const shopOpenBtn = $('btnShop');
    if (shopOpenBtn) shopOpenBtn.addEventListener('click', function () {
      Snd.resume(); Snd.ui(); openShop();
    });
    const btnLeave = $('btnLeave');
    btnLeave.addEventListener('click', function () {
      Snd.ui();
      cancelAutoStart();
      stopLobbyTicker();
      clearTimeout(G._searchTimer);
      G.quickMatch = false;
      G.searchDone = false;
      Net.stop();
      showScreen('menu');
      G.state = 'menu';
    });

    function openProfile() {
      Snd.resume(); Snd.ui();
      renderProfileScreen();
      showScreen('profile');
    }
    $('profileBar').addEventListener('click', openProfile);
    const btnProf = $('btnProfile');
    if (btnProf) btnProf.addEventListener('click', openProfile);

    $('btnProfileBack').addEventListener('click', function () {
      Snd.ui();
      showScreen('menu');
      renderProfileBar();
    });

    // друзья, чат и приглашения (модуль js/social.js)
    const openFriends = function () {
      Snd.resume(); Snd.ui();
      if (window.Social) Social.open();
    };
    const btnFriends = $('btnFriends');
    if (btnFriends) btnFriends.addEventListener('click', openFriends);
    const btnProfFriends = $('btnProfileFriends');
    if (btnProfFriends) btnProfFriends.addEventListener('click', openFriends);

    // профиль: позывной и статус
    const profNameInp = $('profNameInput');
    if (profNameInp) {
      const applyProfName = function () {
        nameInput.value = String(profNameInp.value || '').slice(0, 24);
        if (window.Profile && Profile.setName) Profile.setName(nameInput.value);
        const nm = (profNameInp.value || 'КОТ').trim().slice(0, 12) || 'КОТ';
        const disp = $('profNameDisp'); if (disp) disp.textContent = nm;
        const pn = $('pbName'); if (pn) pn.textContent = nm;
        saveSettings();
        if (window.Social && Social.syncSoon) Social.syncSoon();
      };
      profNameInp.addEventListener('input', applyProfName);
      profNameInp.addEventListener('change', applyProfName);
    }
    const profBioInp = $('profBioInput');
    if (profBioInp) {
      const applyBio = function () {
        if (window.Profile && Profile.setBio) Profile.setBio(profBioInp.value);
        if (window.Social && Social.syncSoon) Social.syncSoon();
      };
      profBioInp.addEventListener('input', applyBio);
      profBioInp.addEventListener('change', applyBio);
    }

    // загрузка и удаление аватара (сжимаем в квадрат 128×128 JPEG)
    const avaPick = $('btnAvatarPick');
    const avaInput = $('profAvatarInput');
    const avaClearBtn = $('btnAvatarClear');
    const avaHint = $('avatarHint');
    const setAvaHint = function (text, bad) {
      if (!avaHint) return;
      avaHint.textContent = text || '';
      avaHint.style.color = bad ? '#ff9d92' : '#8e948d';
    };
    if (avaPick && avaInput) {
      avaPick.addEventListener('click', function () {
        if (window.Snd && Snd.resume) Snd.resume();
        avaInput.value = '';
        avaInput.click();
      });
      avaInput.addEventListener('change', function () {
        const f = avaInput.files && avaInput.files[0];
        if (!f) return;
        if (!/^image\//i.test(f.type || '')) { setAvaHint('Нужен файл изображения', true); return; }
        if (f.size > 8 * 1024 * 1024) { setAvaHint('Файл больше 8 МБ', true); return; }
        setAvaHint('Обработка…');
        const reader = new FileReader();
        reader.onerror = function () { setAvaHint('Не удалось прочитать файл', true); };
        reader.onload = function () {
          const img = new Image();
          img.onerror = function () { setAvaHint('Не удалось открыть картинку', true); };
          img.onload = function () {
            try {
              const S = 128;
              const cv = document.createElement('canvas');
              cv.width = S; cv.height = S;
              const ctx = cv.getContext('2d');
              ctx.fillStyle = '#14181d';
              ctx.fillRect(0, 0, S, S);
              const k = Math.max(S / img.width, S / img.height);
              const w = img.width * k, h = img.height * k;
              ctx.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
              let url = cv.toDataURL('image/jpeg', 0.82);
              if (url.length > 60000) url = cv.toDataURL('image/jpeg', 0.62);
              if (!Profile.setAvatar(url)) { setAvaHint('Не удалось сохранить аватар', true); return; }
              setAvaHint('Аватар сохранён');
              renderProfileBar();
              renderProfileScreen();
              if (window.Social && Social.syncSoon) Social.syncSoon();
            } catch (err) {
              setAvaHint('Ошибка обработки изображения', true);
            }
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(f);
      });
    }
    if (avaClearBtn) avaClearBtn.addEventListener('click', function () {
      if (window.Snd && Snd.ui) Snd.ui();
      if (window.Profile && Profile.clearAvatar) Profile.clearAvatar();
      setAvaHint('Аватар удалён');
      renderProfileBar();
      renderProfileScreen();
      if (window.Social && Social.syncSoon) Social.syncSoon();
    });
    const profCopy = $('profCopyId');
    if (profCopy) profCopy.addEventListener('click', function () {
      Snd.ui();
      const id = (window.Social && Social.uid) || (window.Market && Market.uid) || '';
      if (id && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(id).then(function () {
          profCopy.textContent = 'СКОПИРОВАНО';
          setTimeout(function () { profCopy.textContent = 'КОПИРОВАТЬ'; }, 1500);
        }).catch(function () { profCopy.textContent = id; });
      } else if (id) {
        profCopy.textContent = id;
      }
    });

    // синхронизация имени из главного меню с карточкой профиля
    nameInput.addEventListener('input', function () {
      const nm = (nameInput.value || 'КОТ').trim().slice(0, 12) || 'КОТ';
      const disp = $('profNameDisp'); if (disp) disp.textContent = nm;
      const pn = $('pbName'); if (pn) pn.textContent = nm;
      const pni = $('profNameInput'); if (pni && document.activeElement !== pni) pni.value = nameInput.value;
      if (window.Profile && Profile.setName) Profile.setName(nameInput.value);
      saveSettings();
      if (window.Social && Social.syncSoon) Social.syncSoon();
    });

    // обучение из меню и настроек
    const openTutorial = function () {
      Snd.ui();
      const t = $('tutorial');
      if (t) t.classList.remove('hidden');
    };
    const btnHowTo = $('btnHowTo');
    if (btnHowTo) btnHowTo.addEventListener('click', openTutorial);
    const btnTut = $('btnTutorial');
    if (btnTut) btnTut.addEventListener('click', openTutorial);

    const btnSettingsBack2 = $('btnSettingsBack2');
    if (btnSettingsBack2) btnSettingsBack2.addEventListener('click', function () {
      Snd.ui();
      saveSettings();
      showScreen('menu');
      renderProfileBar();
    });

    const btnMissions = $('btnMissions');
    if (btnMissions) btnMissions.addEventListener('click', function () {
      Snd.resume(); Snd.ui();
      renderMissionsScreen();
      showScreen('missions');
    });
    const btnMissionsBack = $('btnMissionsBack');
    if (btnMissionsBack) btnMissionsBack.addEventListener('click', function () {
      Snd.ui();
      showScreen('menu');
      renderProfileBar();
    });
    const dmgNumBtn = $('dmgNumBtn');
    if (dmgNumBtn) dmgNumBtn.addEventListener('click', function () {
      G.showDmg = G.showDmg === false;
      syncSettingsUi();
      saveSettings();
      Snd.ui();
    });
    const tbScoreBtn = $('tbScore');
    if (tbScoreBtn) tbScoreBtn.addEventListener('click', function () { toggleScoreboardPin(); });

    $('btnAgain').addEventListener('click', function () {
      Snd.ui();
      startMatch(false);
    });

    $('btnToMenu').addEventListener('click', function () {
      Snd.ui();
      endMatch();
    });

    $('btnReconnect').addEventListener('click', function () {
      Snd.ui();
      const code = $('roomCode').textContent;
      Net.stop();
      openLobby(code);
    });

    $('btnResume').addEventListener('click', function () {
      Snd.ui();
      if (G.setPaused) G.setPaused(false); else G.paused = false;
    });

    $('btnQuit').addEventListener('click', function () {
      Snd.ui();
      G.paused = false;
      if (G.mode === 'online') Net.stop();
      endMatch();
    });

    $('sensInput').addEventListener('input', function (e) {
      G.sens = parseFloat(e.target.value);
      $('sensVal').textContent = G.sens.toFixed(2);
      saveSettings();
    });

    $('qualInput').addEventListener('input', function (e) {
      applyQuality(parseInt(e.target.value, 10));
      saveSettings();
    });

    $('volInput').addEventListener('input', function (e) {
      G.vol = parseFloat(e.target.value);
      Snd.setVolume(G.vol);
      syncSettingsUi();
      saveSettings();
    });

    $('fovInput').addEventListener('input', function (e) {
      G.fov = parseInt(e.target.value, 10);
      applyFov();
      syncSettingsUi();
      saveSettings();
    });

    $('invertBtn').addEventListener('click', function () {
      G.invertY = !G.invertY;
      syncSettingsUi();
      saveSettings();
      Snd.ui();
    });

    const chChips = document.querySelectorAll('#chPick .chip');
    for (let i = 0; i < chChips.length; i++) {
      chChips[i].addEventListener('click', function () {
        G.chColor = this.getAttribute('data-ch');
        syncSettingsUi();
        saveSettings();
        Snd.ui();
      });
    }

    const touchChips = document.querySelectorAll('#touchPick .chip');
    for (let i = 0; i < touchChips.length; i++) {
      touchChips[i].addEventListener('click', function () {
        G.controlsMode = this.getAttribute('data-tm');
        syncSettingsUi();
        saveSettings();
        applyTouchUi();
        Snd.ui();
      });
    }

    $('btnCtlEdit').addEventListener('click', function () { ctlOpen(); });
    $('ctlApply').addEventListener('click', function () { Snd.ui(); ctlClose(true); });
    $('ctlClose').addEventListener('click', function () { Snd.ui(); ctlClose(false); });
    $('ctlReset').addEventListener('click', function () {
      Snd.ui();
      ctlLayout = ctlDefaults();
      ctlApply(ctlLayout);
      ctlSelect('fire');
    });
    $('ctlSizeUp').addEventListener('click', function () { Snd.ui(); ctlSize(6); });
    $('ctlSizeDown').addEventListener('click', function () { Snd.ui(); ctlSize(-6); });

    $('btnSettings').addEventListener('click', function () {
      Snd.resume(); Snd.ui();
      syncSettingsUi();
      showScreen('settings');
    });

    $('btnSettingsBack').addEventListener('click', function () {
      Snd.ui();
      saveSettings();
      showScreen('menu');
      renderProfileBar();
    });

    $('btnTutorialOk').addEventListener('click', function () {
      Snd.ui();
      Profile.seenTutorial(true);
      $('tutorial').classList.add('hidden');
    });

    bindSlider($('sensInput'));
    bindSlider($('qualInput'));
    bindSlider($('volInput'));
    bindSlider($('fovInput'));

    // пауза: Esc, кнопка, двойной тап по радару
    function setPaused(v) {
      if (G.state !== 'play') return;
      G.paused = v;
      if (v) {
        $('pause').classList.remove('hidden');
        $('hud').classList.add('hidden');
        $('controls').classList.add('hidden');
        if (document.pointerLockElement) document.exitPointerLock();
        updatePauseStats();
      } else {
        $('pause').classList.add('hidden');
        $('hud').classList.remove('hidden');
        $('controls').classList.remove('hidden');
      }
    }
    G.setPaused = setPaused;

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Escape' && G.state === 'play') setPaused(!G.paused);
    });

    $('btnPause').addEventListener('click', function () {
      Snd.ui();
      setPaused(true);
    });

    $('btnVoice').addEventListener('click', function () {
      if (!window.Voice) return;
      Snd.ui();
      Voice.toggle().then(function (ok) {
        const b = $('btnVoice');
        b.classList.toggle('on', Voice.enabled);
        b.textContent = Voice.enabled ? 'МИК' : (ok === false ? 'НЕТ' : 'МИК');
      });
    });

  }

  // Ползунки: своё перетаскивание — нативный drag на телефоне
  // блокируется из-за touch-action:none у body.
  function bindSlider(input) {
    let active = null;
    const apply = function (clientX) {
      const r = input.getBoundingClientRect();
      if (!r.width) return;
      let t = (clientX - r.left) / r.width;
      t = Math.max(0, Math.min(1, t));
      const min = parseFloat(input.min), max = parseFloat(input.max);
      const step = parseFloat(input.step) || 1;
      let v = min + t * (max - min);
      v = Math.round(v / step) * step;
      v = Math.max(min, Math.min(max, v));
      if (String(v) !== input.value) {
        input.value = String(v);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    input.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      active = e.pointerId;
      try { input.setPointerCapture(e.pointerId); } catch (err) { }
      apply(e.clientX);
    });
    input.addEventListener('pointermove', function (e) {
      if (e.pointerId !== active) return;
      e.preventDefault();
      apply(e.clientX);
    });
    const end = function (e) {
      if (e.pointerId !== active) return;
      active = null;
    };
    input.addEventListener('pointerup', end);
    input.addEventListener('pointercancel', end);
  }

  // ============================================================
  //  ПРОФИЛЬ, ОРУЖИЕ, ИТОГИ
  // ============================================================
  function catColorCss(i) {
    const cols = ['#ff9d2e', '#454b54', '#9aa3ad', '#ece9df'];
    return cols[((i | 0) % cols.length + cols.length) % cols.length];
  }

  function paintAvatar(el, avatar, fallbackCss, fallbackText) {
    if (!el) return;
    const av = (window.Profile && Profile.cleanAvatar) ? Profile.cleanAvatar(avatar) : '';
    if (av) {
      el.classList.add('has-avatar');
      el.textContent = '';
      el.style.background = 'url(' + av + ') center/cover no-repeat';
    } else {
      el.classList.remove('has-avatar');
      el.textContent = fallbackText || '🐱';
      el.style.background = 'radial-gradient(circle at 35% 30%, rgba(255,255,255,.35), transparent 48%), ' + fallbackCss;
    }
  }

  function renderProfileBar() {
    const li = Profile.levelInfo();
    $('pbLevel').textContent = li.level;
    $('pbFill').style.width = Math.round(li.pct * 100) + '%';
    $('pbXp').textContent = li.inLevel + ' / ' + li.need;
    const pf = $('pbFish');
    const dbg = !!(window.Profile && Profile.isDebug && Profile.isDebug());
    if (pf) pf.textContent = dbg ? '∞' : Profile.fish();
    const dbb = $('debugBadge');
    if (dbb) dbb.classList.toggle('hidden', !dbg);
    const pn = $('pbName');
    const inp = $('nameInput');
    if (pn) pn.textContent = ((inp && inp.value) || 'КОТ').trim().slice(0, 12) || 'КОТ';
    paintAvatar($('pbAva'), Profile.data.avatar, catColorCss(Profile.data.cat), '🐱');
    renderMissionsBadge();
  }

  function renderMissionsBadge() {
    const dot = $('missionsDot');
    if (!dot) return;
    const n = window.Missions ? Missions.claimableCount() : 0;
    dot.classList.toggle('hidden', n <= 0);
  }

  function updateMissionsTimer() {
    const t = $('missionsTimer');
    if (!t || !window.Missions) return;
    const ms = Missions.timeLeft();
    const h = Math.floor(ms / 3600000), mn = Math.floor((ms % 3600000) / 60000);
    t.textContent = 'СБРОС ЧЕРЕЗ ' + h + ' Ч ' + (mn < 10 ? '0' : '') + mn + ' МИН';
  }

  function renderMissionsScreen() {
    const box = $('missionsList');
    if (!box || !window.Missions) return;
    const items = Missions.list();
    box.innerHTML = '';
    items.forEach(function (m) {
      const card = document.createElement('div');
      card.className = 'mission' + (m.done ? ' done' : '') + (m.claimed ? ' claimed' : '');
      const pct = Math.round(Math.min(1, m.progress / m.goal) * 100);
      let btn;
      if (m.claimed) btn = '<button class="m-btn got" disabled>ПОЛУЧЕНО</button>';
      else if (m.canClaim) btn = '<button class="m-btn" data-mid="' + m.id + '">ЗАБРАТЬ<span class="m-reward">+' + m.reward + ' РЫБОК</span></button>';
      else btn = '<button class="m-btn wait" disabled>В ПРОЦЕССЕ</button>';
      card.innerHTML =
        '<div class="m-icon">' + m.icon + '</div>' +
        '<div class="m-body">' +
          '<div class="m-title">' + esc(m.title) + '</div>' +
          '<div class="m-desc">' + esc(m.desc) + '</div>' +
          '<div class="m-track"><i style="width:' + pct + '%"></i></div>' +
          '<div class="m-num">' + m.progress + ' / ' + m.goal + ' · награда ' + m.reward + ' рыбок</div>' +
        '</div>' + btn;
      box.appendChild(card);
    });
    const btns = box.querySelectorAll('.m-btn[data-mid]');
    for (let i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        const id = this.getAttribute('data-mid');
        const got = Missions.claim(id);
        if (got > 0) {
          Snd.buy();
          renderMissionsScreen();
          renderProfileBar();
        }
      });
    }
    updateMissionsTimer();
  }

  function renderCatPick() {
    const box = $('catPick');
    if (!box) return;
    box.innerHTML = '';
    Models.CATS.forEach(function (c, i) {
      const b = document.createElement('button');
      b.className = 'chip' + (Profile.data.cat === i ? ' on' : '');
      b.innerHTML = c.name + '<small>окрас</small>';
      b.style.color = '#' + ('000000' + c.accent.toString(16)).slice(-6);
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        Profile.setCat(i);
        if (G.me) G.me.palette = i;
        renderCatPick();
        renderProfileBar();
        paintAvatar($('profAva'), Profile.data.avatar, catColorCss(i), '🐱');
        if (window.Social && Social.syncSoon) Social.syncSoon();
        if (G.me && G.state === 'play') buildViewmodel();
      });
      box.appendChild(b);
    });
  }

  function fmtHistDate(ts) {
    const d = new Date(ts || 0);
    const dd = d.getDate(), mm = d.getMonth() + 1, hh = d.getHours(), mi = d.getMinutes();
    return (dd < 10 ? '0' : '') + dd + '.' + (mm < 10 ? '0' : '') + mm + ' ' +
      (hh < 10 ? '0' : '') + hh + ':' + (mi < 10 ? '0' : '') + mi;
  }

  const MAP_TITLES = { yard: 'ПЫЛЬНЫЙ ДВОР', warehouse: 'СКЛАД', docks: 'НОЧНЫЕ ДОКИ', roofs: 'КРЫШИ' };

  function renderProfileScreen() {
    const li = Profile.levelInfo();
    const d = Profile.data;
    const inp = $('nameInput');
    const rawName = inp && inp.value ? inp.value : 'КОТ';
    const nm = rawName.trim().slice(0, 12) || 'КОТ';
    const disp = $('profNameDisp'); if (disp) disp.textContent = nm;
    const pni = $('profNameInput'); if (pni && document.activeElement !== pni) pni.value = rawName;
    const pbi = $('profBioInput'); if (pbi && document.activeElement !== pbi) pbi.value = d.bio || '';
    paintAvatar($('profAva'), d.avatar, catColorCss(d.cat), '🐱');
    const avaClear = $('btnAvatarClear');
    if (avaClear) avaClear.classList.toggle('hidden', !d.avatar);
    const mid = $('profMyId');
    if (mid) mid.textContent = (window.Social && Social.uid) || (window.Market && Market.uid) || '—';

    $('profLevel').textContent = li.level;
    $('profFill').style.width = Math.round(li.pct * 100) + '%';
    $('profXp').textContent = li.inLevel + ' / ' + li.need + ' XP · всего ' + (d.xp || 0);

    const wr = Math.round((Profile.winrate ? Profile.winrate() : 0) * 100);
    $('profStats').innerHTML =
      '<div><span>УБИЙСТВА</span><b>' + (d.kills || 0) + '</b></div>' +
      '<div><span>СМЕРТИ</span><b>' + (d.deaths || 0) + '</b></div>' +
      '<div><span>K/D</span><b>' + Profile.kd().toFixed(2) + '</b></div>' +
      '<div><span>ХЕДШОТЫ</span><b>' + (d.headshots || 0) + '</b></div>' +
      '<div><span>МАТЧИ</span><b>' + (d.matches || 0) + '</b></div>' +
      '<div><span>ПОБЕДЫ</span><b>' + (d.wins || 0) + '</b></div>' +
      '<div><span>ВИНРЕЙТ</span><b>' + wr + '%</b></div>' +
      '<div><span>РЕКОРД УБИЙСТВ</span><b>' + (d.bestKills || 0) + '</b></div>' +
      '<div><span>ЛУЧШАЯ СЕРИЯ</span><b>' + (d.bestStreak || 0) + '</b></div>' +
      '<div><span>РЫБКИ</span><b>' + (Profile.isDebug() ? '∞' : Profile.fish()) + '</b></div>';

    const ab = $('profAch');
    if (ab) {
      const ach = Profile.achievements ? Profile.achievements() : [];
      const done = ach.filter(function (a) { return a.done; }).length;
      ab.innerHTML = '<div class="prof-ach-head">ОТКРЫТО ' + done + ' ИЗ ' + ach.length + '</div><div class="prof-ach-grid">' +
        ach.map(function (a) {
          return '<div class="ach' + (a.done ? ' done' : '') + '">' +
            '<span class="ach-ico">' + a.icon + '</span>' +
            '<span class="ach-main"><span class="ach-name">' + esc(a.name) + '</span>' +
            '<span class="ach-desc">' + esc(a.desc) + '</span>' +
            (a.done ? '<span class="ach-done">ВЫПОЛНЕНО</span>' : '<span class="ach-track"><i style="width:' + Math.round(a.pct * 100) + '%"></i></span>') +
            '</span></div>';
        }).join('') + '</div>';
    }

    const hb = $('profHistory');
    if (hb) {
      const hist = Array.isArray(d.history) ? d.history : [];
      if (!hist.length) {
        hb.innerHTML = '<div class="fr-empty">Пока нет сыгранных матчей. Сыграйте первый бой!</div>';
      } else {
        hb.innerHTML = '<div class="prof-hist">' + hist.slice(0, 10).map(function (h) {
          const kd = (h.deaths || 0) ? ((h.kills || 0) / h.deaths).toFixed(2) : (h.kills || 0);
          const mapName = MAP_TITLES[h.map] || h.map || '—';
          return '<div class="hist-row' + (h.won ? ' won' : '') + '">' +
            '<span class="hist-res">' + (h.won ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ') + '</span>' +
            '<span class="hist-main"><b>' + (h.kills || 0) + '/' + (h.deaths || 0) + '</b> <em>K/D ' + kd + '</em> · ' + (h.hs || 0) + ' хедшотов</span>' +
            '<span class="hist-sub">' + esc(mapName) + ' · ' + (h.mode === 'bomb' ? 'РЫБА-БОМБА' : 'БОЙНЯ') + ((h.rw || h.rl) ? ' · ' + (h.rw || 0) + ':' + (h.rl || 0) : '') + '</span>' +
            '<span class="hist-xp">+' + (h.xp || 0) + ' XP</span>' +
            '<span class="hist-date">' + fmtHistDate(h.ts) + '</span>' +
          '</div>';
        }).join('') + '</div>';
      }
    }
    renderCatPick();
  }

  function topScorer() {
    let id = null, kills = -1;
    G.scores.forEach(function (s, k) {
      if (s.kills > kills) { kills = s.kills; id = k; }
    });
    return { id: id, kills: Math.max(0, kills) };
  }

  function showSummary(won) {
    if (G.state === 'summary') return;
    const noRank = modsActive();
    const bonus = noRank ? 0 : 200 + (won ? 150 : 0);
    const totalXp = noRank ? 0 : (G.matchXp || 0) + bonus;
    const xpRes = noRank ? { fish: 0, leveled: false } : Profile.addXp(bonus);
    const matchGain = noRank ? { fish: 0 } : Profile.addMatch(won, G.matchKills || 0, {
      deaths: G.matchDeaths || 0,
      headshots: G.matchHeadshots || 0,
      xp: totalXp,
      map: World.mapId,
      mode: G.gameMode,
      roundsWon: G.roundWins || 0,
      roundsLose: G.roundLoses || 0,
      streak: G.streak || 0
    });
    if (window.Social && Social.refreshProfile) Social.refreshProfile();
    G._missionDone = 0;
    if (!noRank && window.Missions) {
      const mdone = Missions.onMatch(!!won);
      G._missionDone = mdone && mdone.length ? mdone.length : 0;
    }
    const fishGain = noRank ? 0 : (matchGain.fish || 0) + (xpRes.fish || 0);
    const li = Profile.levelInfo();

    $('sumTitle').textContent = won ? 'ПОБЕДА' : 'МАТЧ ЗАВЕРШЁН';
    $('sumStats').innerHTML =
      (noRank ? '<div>РЕЙТИНГ<b>БЕЗ РЕЙТИНГА</b></div>' : '') +
      '<div>УБИЙСТВA<b>' + (G.matchKills || 0) + '</b></div>' +
      '<div>СМЕРТИ<b>' + (G.matchDeaths || 0) + '</b></div>' +
      '<div>РЫБКИ<b>+' + fishGain + '</b></div>' +
      '<div>ХЕДШОТЫ<b>' + (G.matchHeadshots || 0) + '</b></div>' +
      '<div>РАУНДЫ<b>' + (G.roundWins || 0) + ' / ' + (G.roundLoses || 0) + '</b></div>' +
      '<div>K/D<b>' + ((G.matchDeaths || 0) ? ((G.matchKills || 0) / G.matchDeaths).toFixed(2) : (G.matchKills || 0)) + '</b></div>' +
      (G._missionDone ? '<div>ЗАДАНИЯ<b>ВЫПОЛНЕНО ' + G._missionDone + '</b></div>' : '');
    $('sumXp').textContent = noRank ? 'БЕЗ РЕЙТИНГА' : '+' + totalXp + ' XP';
    $('sumFill').style.width = Math.round(li.pct * 100) + '%';
    $('sumLevel').textContent = noRank
      ? 'МОДИФИКАТОРЫ · XP И РЫБКИ НЕ НАЧИСЛЕНЫ'
      : 'УРОВЕНЬ ' + li.level + ' · ' + li.inLevel + ' / ' + li.need;

    stopLobbyTicker();
    cancelAutoStart();
    G.state = 'summary';
    G.matchActive = false;
    $('hud').classList.add('hidden');
    $('controls').classList.add('hidden');
    hideRoundEnd();
    closeShop(true);
    showScreen('summary');
    renderProfileBar();
    if (window.Market && Market.ensureOnline) Market.ensureOnline();
    Snd.ambient(false);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function updatePauseStats() {
    let html = '';
    G.scores.forEach(function (s) {
      html += '<div>' + esc(s.name) + '<b>' + s.kills + ' / ' + s.deaths + '</b></div>';
    });
    $('pauseStats').innerHTML = html;
  }

  function setLobbyStatus(text, kind) {
    const s = $('lobbyStatus');
    if (!s) return;
    s.textContent = text;
    s.style.color = kind === 'bad' ? '#ff5a45' : kind === 'ok' ? '#54d18c' : kind === 'wait' ? '#ff9d2e' : '#8d9089';
  }

  // Лобби само обновляет статус: связь, подписка, число игроков.
  function startLobbyTicker() {
    stopLobbyTicker();
    G._lobbyTick = setInterval(function () {
      if (G.state !== 'lobby') { stopLobbyTicker(); return; }
      if (!Net.connected) { setLobbyStatus('Нет связи с брокером. Ждём переподключения…', 'bad'); return; }
      if (!Net.suback) { setLobbyStatus('Комната ' + Net.room + ' · брокер не подтверждает подписку…', 'bad'); return; }
      const n = Net.peers().length;
      renderLobbyMapPick();
      // хост раз в 3 с подтверждает карту комнаты — так её видят и опоздавшие
      if (Net.isHost && Net.isHost && Net.isHost()) {
        if (!G.roomMap) G.roomMap = mapForRoom(Net.room || 'ROOM');
        Net.send({ t: 'map', m: G.roomMap, h: 1 });
        Net.send({ t: 'mode', m: G.roomMode || Profile.data.mode || 'dm', h: 1 });
        Net.send({ t: 'mods', m: modsPack(G.roomMods), h: 1 });
      }
      if (G.searchDone && lobbyBombMode() && !bombSquadOk(n)) setLobbyStatus(lobbySquadStatus(n), 'bad');
      else if (G.searchDone && n >= 2 && window.RTC && !RTC.ready) setLobbyStatus('Комната ' + Net.room + ' · настраиваем канал со всеми игроками…', 'wait');
      else if (!G.searchDone) setLobbyStatus('Ищем свободную комнату…', 'wait');
      else if (n >= 2) setLobbyStatus('Комната ' + Net.room + ' · игроков: ' + n + (window.RTC && RTC.relay ? ' · РЕЛЕЙ' : ''), 'ok');
      else setLobbyStatus('Комната ' + Net.room + ' · ждём игроков…', 'wait');
    }, 3000);
  }

  function stopLobbyTicker() {
    if (G._lobbyTick) { clearInterval(G._lobbyTick); G._lobbyTick = null; }
  }

  function lobbyHandlers() {
    Net.setHandlers({
      onMessage: handleNetMessage,
      onPeers: onPeers,
      onStatus: function (text, kind) {
        if (!G.searchDone) setLobbyStatus(text, kind);
      }
    });
  }

  function openLobby(code) {
    G.mode = 'online';
    G.state = 'lobby';
    G.quickMatch = false;
    G.searchDone = true;
    G.roomMap = null;
    G.roomMods = {};
    G.roomModVals = {};
    cancelAutoStart();
    showScreen('lobby');
    $('lobbyTitle').textContent = 'ЛОББИ';
    $('roomCode').textContent = code;
    $('lobbyCountdown').classList.add('hidden');
    setLobbyStatus('Подключение к публичному брокеру…', 'wait');
    // хост задаёт карту по своему выбору, остальные принимают её
    if (Profile.data.map && Profile.data.map !== 'auto') G.roomMap = Profile.data.map;
    updateLobbyMap();
    renderLobbyMapPick();
    renderLobbyModePick();
    renderLobbyMods();
    lobbyHandlers();
    Net.connect(code, G.me.name);
    startLobbyTicker();
  }

  // ---------- друзья: комната для приглашения и вход по приглашению ----------
  function socialPrepareRoom() {
    // уже в лобби — приглашаем в текущую комнату
    if (G.mode === 'online' && G.state === 'lobby' && Net.room && G.searchDone) return Net.room;
    if (G.state === 'play') {
      G.paused = false;
      if (G.mode === 'online') Net.stop();
      endMatch();
    } else if (G.state === 'lobby') {
      stopLobbyTicker();
      cancelAutoStart();
      Net.stop();
    }
    G.me.name = ($('nameInput').value || 'КОТ').trim().slice(0, 12) || 'КОТ';
    saveSettings();
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    do {
      code = '';
      for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    } while (QUICK_ROOMS.indexOf(code) >= 0);
    openLobby(code);
    return code;
  }

  function socialJoinRoom(code) {
    code = String(code || '').trim().toUpperCase();
    if (!code) return;
    if (window.Snd) { Snd.resume(); if (Snd.ui) Snd.ui(); }
    if (G.state === 'play') {
      G.paused = false;
      if (G.mode === 'online') Net.stop();
      endMatch();
    } else if (G.state === 'lobby') {
      stopLobbyTicker();
      cancelAutoStart();
      Net.stop();
    }
    G.me.name = ($('nameInput').value || 'КОТ').trim().slice(0, 12) || 'КОТ';
    saveSettings();
    openLobby(code);
  }

  // ---------- быстрый подбор матча ----------
  function quickMatch() {
    G.mode = 'online';
    G.state = 'lobby';
    G.quickMatch = true;
    G.searchDone = false;
    G.roomMap = (Profile.data.map && Profile.data.map !== 'auto') ? Profile.data.map : null;
    G.roomMode = Profile.data.mode === 'bomb' ? 'bomb' : 'dm';
    G.roomMods = {};
    G.roomModVals = {};
    cancelAutoStart();
    showScreen('lobby');
    renderLobbyMapPick();
    renderLobbyModePick();
    renderLobbyMods();
    $('lobbyTitle').textContent = 'ПОДБОР МАТЧА';
    $('roomCode').textContent = '···';
    $('playerList').innerHTML = '';
    $('lobbyCountdown').classList.add('hidden');
    setLobbyStatus('Ищем свободную комнату…', 'wait');
    lobbyHandlers();
    Net.connectRooms(QUICK_ROOMS, G.me.name);
    startLobbyTicker();
    G._searchStart = performance.now();
    clearTimeout(G._searchTimer);
    G._searchTimer = setTimeout(resolveSearch, 700);
  }

  function resolveSearch() {
    if (G.state !== 'lobby' || !G.quickMatch || G.searchDone) return;
    const dt = performance.now() - (G._searchStart || 0);

    // ждём подключение (с запасом на перебор брокеров), потом ~2 с на активность
    if (!Net.connected) {
      if (dt < 18000) {
        setLobbyStatus('Подключение к брокеру…', 'wait');
        G._searchTimer = setTimeout(resolveSearch, 500);
        return;
      }
      G.searchDone = true;
      Net.setRoom(QUICK_ROOMS[0]);
      $('roomCode').textContent = QUICK_ROOMS[0];
      $('lobbyTitle').textContent = 'ЛОББИ';
      setLobbyStatus('Брокер недоступен. Комната ' + QUICK_ROOMS[0] + ' — нажмите «СЕТЬ» или смените сеть.', 'bad');
      return;
    }
    if (dt < 2400) {
      setLobbyStatus('Ищем свободную комнату…', 'wait');
      G._searchTimer = setTimeout(resolveSearch, 300);
      return;
    }

    let best = QUICK_ROOMS[0], bestN = -1;
    QUICK_ROOMS.forEach(function (r) {
      const n = Net.activityFor(r);
      if (n > bestN) { bestN = n; best = r; }
    });
    G.searchDone = true;
    Net.setRoom(best);
    $('lobbyTitle').textContent = 'ЛОББИ';
    $('roomCode').textContent = best;
    updateLobbyMap();
    renderLobbyPlayers(Net.peers());
    if (!Net.suback) setLobbyStatus('Комната ' + best + ' · ждём подтверждения подписки…', 'wait');
    else if (bestN > 0) setLobbyStatus('Комната ' + best + ' · в ней уже играют', 'ok');
    else setLobbyStatus('Свободных матчей нет — вы создали комнату ' + best, 'wait');

    maybeAutoStart();
  }

  // «Рыбабомба» играется только 1×1 или 2×2
  function lobbyBombMode() {
    return (G.mode === 'online' ? (G.roomMode || Profile.data.mode) : Profile.data.mode) === 'bomb';
  }
  function bombSquadOk(n) { return n === 2 || n === 4; }
  function lobbySquadStatus(n) {
    return 'РЫБАБОМБА: НУЖНО 2 ИЛИ 4 ИГРОКА · СЕЙЧАС ' + n;
  }
  function maybeAutoStart() {
    if (!G.quickMatch || G.state !== 'lobby' || !G.searchDone) return;
    const n = Net.peers().length;
    if (lobbyBombMode() && !bombSquadOk(n)) {
      cancelAutoStart();
      setLobbyStatus(lobbySquadStatus(n), 'bad');
      return;
    }
    if (n < 2) return;
    if (window.RTC && !RTC.ready) { cancelAutoStart(); return; }
    if (G._autoT) return;
    let left = 5;
    const el = $('lobbyCountdown');
    el.classList.remove('hidden');
    const tick = function () {
      if (G.state !== 'lobby') { cancelAutoStart(); return; }
      const now = Net.peers().length;
      if (lobbyBombMode() && !bombSquadOk(now)) {
        cancelAutoStart();
        setLobbyStatus(lobbySquadStatus(now), 'bad');
        return;
      }
      if (left <= 0) {
        cancelAutoStart();
        startMatch(false);
        return;
      }
      el.textContent = 'СТАРТ ЧЕРЕЗ ' + left;
      left--;
    };
    tick();
    G._autoT = setInterval(tick, 1000);
  }

  function cancelAutoStart() {
    if (G._autoT) { clearInterval(G._autoT); G._autoT = null; }
    const el = $('lobbyCountdown');
    if (el) el.classList.add('hidden');
  }

  // ============================================================
  //  СТАРТ
  // ============================================================
  function boot() {
    el.hud = $('hud');
    el.crosshair = $('crosshair');
    el.killfeed = $('killfeed');
    el.chatLog = $('chatLog');
    el.ammoVal = $('ammoVal');
    el.ammoRes = $('ammoRes');
    el.weaponName = $('weaponName');
    el.hpText = $('hpText');
    el.healthCanvas = $('healthCanvas');
    el.radarCanvas = $('radarCanvas');
    el.timerVal = $('timerVal');
    el.scoreVal = $('scoreVal');
    el.netVal = $('netVal');
    el.fpsVal = $('fpsVal');

    try {
      initThree();
    } catch (e) {
      $('loadText').textContent = 'WebGL недоступен: ' + e.message;
      return;
    }

    $('loadText').textContent = 'СБОРКА КАРТЫ…';
    World.build(G.scene, Profile.data.map && Profile.data.map !== 'auto' ? Profile.data.map : 'yard');
    applyTheme();
    initEffects();

    // выбор онлайн-транспорта до создания игрока (id общий для вкладки)
    selectTransport();

    G.me = makePlayer(Net.id, 'КОТ', true);
    G.me.palette = Profile.data.cat | 0;
    G.me.pos.set(-24, 0, -23);
    G.me.yaw = 2.4;
    G.players.set(G.me.id, G.me);

    setupInput();
    setupMenu();
    loadSettings();
    applyTouchUi();
    ctlSaved = ctlRead();
    if (window.Profile && Profile.data && Profile.data.touchLayout) {
      const pcl = ctlNormalize(Profile.data.touchLayout);
      if (pcl) { ctlSaved = pcl; try { localStorage.setItem(CTL_KEY, JSON.stringify(ctlSaved)); } catch (e) { } }
    }
    ctlLayout = ctlSaved || ctlDefaults();
    ctlApply(ctlLayout);
    setupControlsEditor();
    G.sens = parseFloat($('sensInput').value) || 1;
    const qv = parseInt($('qualInput').value, 10);
    applyQuality(isNaN(qv) ? 1 : qv);
    applyFov();
    Snd.setVolume(G.vol);
    syncSettingsUi();
    if (!Profile.data.seenTutorial) {
      $('tutorial').classList.remove('hidden');
    }

    const room = new URLSearchParams(location.search).get('room');
    if (room) {
      $('roomInput').value = room.toUpperCase();
    }

    $('loading').classList.add('hidden');
    G.state = 'menu';
    G.me.name = ($('nameInput').value || 'КОТ');
    renderProfileBar();
    renderModePick();
    renderMapPick();
    if (window.Market && Market.ensureOnline) Market.ensureOnline();
    if (window.Social && Social.init) Social.init();

    requestAnimationFrame(loop);

    // прицел в меню — просто камера над картой
    G.camera.position.set(-18, 9, -18);
    G.camera.lookAt(2, 1.5, 6);
    G.menuCam = true;

    // лёгкая «прогулка» камеры по карте в меню
    let t = 0;
    setInterval(function () {
      if (G.state !== 'menu') return;
      t += 0.006;
      const r = 26;
      G.camera.position.set(Math.cos(t) * r, 10 + Math.sin(t * 0.7) * 2, Math.sin(t) * r);
      G.camera.lookAt(0, 2, 0);
    }, 40);

    // совместимость с «Перейти в бой» из ссылки
    if (room) {
      $('roomInput').value = room.toUpperCase();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // ---- отладочные хуки (не влияют на игру) ----
  G._input = input;
  G._weapons = WEAPONS;
  G._aiming = aiming;
  G._scopeDebug = function () {
    const p = G.me, w = currentWeapon();
    return { hasW: !!(w && w.scope), weapon: p && p.weapon, aim: aiming(), dead: p && p.dead, state: G.state, phase: G.phase, matchActive: G.matchActive, reload: p && p.reloading, scoped: G.scoped };
  };
  G._currentWeapon = function () { return currentWeapon(); };
  G._beginLive = beginLive;
  G._endRound = endRound;
  G._nextRound = nextRound;
  G._startRound = startRound;
  G._buy = buyWeapon;
  G._carrierVisuals = updateCarrierVisuals;
  G._plantBomb = plantBomb;
  G._defuseBomb = defuseBomb;
  G._explodeBomb = explodeBomb;
  G._pickupBomb = pickupBomb;
  G._dropBomb = dropBomb;
  G._resetBomb = resetBomb;
  G._assignCarrier = assignCarrier;
  G._updateBomb = updateBomb;
  G._startMatch = startMatch;
  G._setScoreboard = setScoreboard;
  G._renderMissions = renderMissionsScreen;
  G._showDmgNumber = showDamageNumber;
  G._bombSquadOk = bombSquadOk;
  G._lobbyBombMode = lobbyBombMode;
  G._dropWeapons = dropWeapons;
  G._spawnDrop = spawnDrop;
  G._pickupDrop = pickupDrop;
  G._updateDrops = updateDrops;
  G._refillLoadout = refillLoadout;
  G._dropCurrentWeapon = dropCurrentWeapon;
  G._applySync = applySync;
  G._sendSync = sendSync;
  G._applyTeams = applyTeams;
  G._teamsPayload = teamsPayload;
  G._syncDrops = syncDrops;
  G._handleNet = handleNetMessage;
  G._roundHost = roundHost;
  G._updateScope = updateScope;
  G._update = update;
  G._render = render;
  G._step = function (dt, n) {
    for (let i = 0; i < (n || 1); i++) update(dt || 0.016);
  };
  G._fireOnce = tapFire;
  G._applyTouchUi = applyTouchUi;
  G._spawnPoint = spawnPoint;
  G._renderProfileBar = renderProfileBar;
  G._renderProfileScreen = renderProfileScreen;
  G._applyCloudSettings = applyCloudSettings;
  G._showScreen = showScreen;
  G._socialPrepareRoom = socialPrepareRoom;
  G._socialJoinRoom = socialJoinRoom;
  G._setRoomMap = setRoomMap;
  G._pickMap = pickMap;
  G._netMessage = handleNetMessage;
  G._physics = physics;
  G._resolveAxis = resolveAxis;
  G._anyOverlap = anyOverlap;
  G._overlaps = overlaps;
  G._navFind = navFind;
  G._navFreeAt = navFreeAt;
  G._ctlOpen = ctlOpen;
  G._ctlLayout = function () { return ctlLayout; };
  G._raycastPlayers = raycastPlayers;
  G._raySphere = raySphere;
  G._buildViewmodel = buildViewmodel;
  G._damage = damageLocal;
  G._applyDamage = applyDamage;
  G._flashBlast = flashBlast;
  G._showSummary = showSummary;
  G._reload = startReload;
  G._switch = switchWeapon;
  G._renderFrame = function () {
    G.renderer.clear();
    G.renderer.render(G.scene, G.camera);
    G.renderer.clearDepth();
    if (G.weaponMesh && G.state === 'play' && !G.me.dead && !G.scoped) {
      G.renderer.render(G.viewScene, G.viewCamera);
    }
  };

  // экспорт для отладки
  window.Game = G;
})();
