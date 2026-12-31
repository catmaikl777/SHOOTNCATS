/* ============================================================
   SHOOT'N'CATS — локальный профиль игрока:
   опыт и уровни, рыбки, инвентарь скинов и экипировка.
   Общий рынок хранит копию рыбалки и инвентаря в Firebase
   (см. js/market.js); здесь — локальный кэш и офлайн-прогресс.
   ============================================================ */
window.Profile = (function () {
  'use strict';

  const KEY = 'dustyard.profile.v1';
  const SETTINGS_KEY = 'dustyard.settings.v1';
  const CTL_KEY = 'shootncats.controls.v1';
  const CTL_IDS = ['fire', 'aim', 'jump', 'crouch', 'switch', 'drop'];

  const WEAPON_UNLOCK = { ak: 1, pistol: 1, smg: 3, shotgun: 5 };

  const FISH_START = 500;
  const FISH_MATCH = 20;
  const FISH_WIN = 20;
  const FISH_LEVEL = 10;

  const defaults = {
    xp: 0,
    kills: 0,
    deaths: 0,
    headshots: 0,
    matches: 0,
    wins: 0,
    primary: 'ak',
    skin: 0,
    cat: 0,
    seenTutorial: false,
    map: 'auto',
    mode: 'dm',
    fish: FISH_START,
    inv: [],
    equipped: {},
    cases: {},
    syncedIids: [],
    skinSeq: 0,
    starterGranted: false,
    debug: false,
    name: 'КОТ',
    avatar: '',
    bio: '',
    settings: null,
    touchLayout: null,
    history: [],
    bestKills: 0,
    bestStreak: 0
  };

  const KNIFE_IDS = ['knife', 'claws', 'karambit', 'butterfly'];

  let data = Object.assign({}, defaults);

  function cleanName(v) {
    const s = String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 24);
    return s || 'КОТ';
  }

  function clampNum(v, min, max, def) {
    const n = Number(v);
    if (!isFinite(n)) return def;
    return Math.min(max, Math.max(min, n));
  }

  function cleanSettings(src) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return null;
    const out = {};
    if (src.sens !== undefined) out.sens = clampNum(src.sens, 0.1, 10, 1);
    if (src.quality !== undefined) out.quality = Math.round(clampNum(src.quality, 0, 3, 1));
    if (src.vol !== undefined) out.vol = clampNum(src.vol, 0, 1, 0.9);
    if (src.fov !== undefined) out.fov = Math.round(clampNum(src.fov, 50, 120, 74));
    if (src.invert !== undefined) out.invert = !!src.invert;
    if (src.dmg !== undefined) out.dmg = !!src.dmg;
    if (src.ch !== undefined) out.ch = String(src.ch || '').slice(0, 16);
    if (src.controls !== undefined) out.controls = (src.controls === 'on' || src.controls === 'off') ? src.controls : 'auto';
    return Object.keys(out).length ? out : null;
  }

  function cleanTouchLayout(src) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return null;
    const out = {};
    let any = false;
    CTL_IDS.forEach(function (id) {
      const b = src[id];
      if (!b || typeof b !== 'object') return;
      if (!isFinite(b.x) || !isFinite(b.y) || !isFinite(b.s)) return;
      any = true;
      out[id] = {
        x: clampNum(b.x, 3, 97, 50),
        y: clampNum(b.y, 4, 96, 50),
        s: clampNum(b.s, 10, 600, 50)
      };
    });
    return any ? out : null;
  }

  function cleanItem(it) {
    if (!it || typeof it !== 'object') return null;
    const d = it.def && window.Skins ? Skins.defById(it.def) : null;
    if (!d) return null;
    return {
      iid: String(it.iid || ''),
      def: d.id,
      st: (it.st && d.canStatTrak) ? 1 : 0,
      kills: Math.max(0, Math.floor(it.kills || 0)),
      locked: !!it.locked
    };
  }

  function load() {
    let savedSynced = false;
    let savedName = '';
    let savedSettings = null;
    let savedTouch = null;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === 'object') {
          savedSynced = Array.isArray(s.syncedIids);
          savedName = typeof s.name === 'string' ? s.name : '';
          savedSettings = (s.settings && typeof s.settings === 'object' && !Array.isArray(s.settings)) ? s.settings : null;
          savedTouch = (s.touchLayout && typeof s.touchLayout === 'object' && !Array.isArray(s.touchLayout)) ? s.touchLayout : null;
          data = Object.assign({}, defaults, s);
        }
      }
    } catch (e) { }
    // при первом запуске новой версии подхватываем имя и настройки, которые
    // раньше хранились только в localStorage (dustyard.settings.v1 и раскладка кнопок)
    let localSettings = null;
    try {
      const st = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      if (st && typeof st === 'object') localSettings = st;
    } catch (e) { }
    if (!savedName && localSettings && typeof localSettings.name === 'string') savedName = localSettings.name;
    data.name = cleanName(savedName);
    data.settings = savedSettings ? cleanSettings(savedSettings) : cleanSettings(localSettings);
    data.touchLayout = savedTouch ? cleanTouchLayout(savedTouch) : null;
    if (!data.touchLayout) {
      try { data.touchLayout = cleanTouchLayout(JSON.parse(localStorage.getItem(CTL_KEY) || 'null')); } catch (e) { data.touchLayout = null; }
    }
    if (typeof data.fish !== 'number' || !isFinite(data.fish)) data.fish = FISH_START;
    if (!Array.isArray(data.inv)) data.inv = [];
    if (!data.equipped || typeof data.equipped !== 'object') data.equipped = {};
    if (!data.cases || typeof data.cases !== 'object' || Array.isArray(data.cases)) data.cases = {};
    data.avatar = cleanAvatar(data.avatar);
    const cleanCases = {};
    Object.keys(data.cases).forEach(function (id) {
      const n = Math.floor(Number(data.cases[id]) || 0);
      if (n > 0) cleanCases[id] = n;
    });
    data.cases = cleanCases;
    if (!Array.isArray(data.syncedIids)) data.syncedIids = [];
    if (typeof data.skinSeq !== 'number' || !isFinite(data.skinSeq)) data.skinSeq = 0;
    data.debug = !!data.debug;
    // расширенный профиль: статус, история матчей, личные рекорды
    data.bio = String(data.bio || '').slice(0, 80);
    if (!Array.isArray(data.history)) data.history = [];
    data.history = data.history.filter(function (h) { return h && typeof h === 'object' && typeof h.ts === 'number'; }).slice(0, 20);
    if (typeof data.bestKills !== 'number' || !isFinite(data.bestKills)) data.bestKills = 0;
    if (typeof data.bestStreak !== 'number' || !isFinite(data.bestStreak)) data.bestStreak = 0;
    // удаляем устаревшие поля старой валюты/рынка
    delete data.coins;
    delete data.market;
    // миграция старых экземпляров
    const fixed = [];
    data.inv.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      delete it.wear;
      if (it.st === undefined) it.st = 0;
      if (typeof it.kills !== 'number') it.kills = 0;
      if (it.locked === undefined) it.locked = false;
      if (!it.iid) it.iid = 's' + (++data.skinSeq);
      const c = cleanItem(it);
      if (c) fixed.push(c);
    });
    data.inv = fixed;
    // в старых профилях список синхронизированных предметов не хранился:
    // на первом подключении к рынку недостающие в аккаунте скины будут
    // аккуратно подняты в аккаунт, а не потеряны при перезаписи
    if (!savedSynced) data.syncedIids = [];
    else data.syncedIids = data.syncedIids.filter(function (id) { return typeof id === 'string' && id; });
    // стартовый скин: нельзя продать (статус «не для продажи»), но можно надеть
    if (!data.starterGranted) {
      data.starterGranted = true;
      const has = data.inv.some(function (it) { return it.def === 'pistol_common'; });
      if (!has) {
        data.inv.push({ iid: 's' + (++data.skinSeq), def: 'pistol_common', st: 0, kills: 0, locked: true });
      }
    }
    // equipped должен ссылаться на существующие предметы
    for (const w in data.equipped) {
      const it = findSkin(data.equipped[w]);
      const d = it && window.Skins ? Skins.defById(it.def) : null;
      if (!d || d.weapon !== w) delete data.equipped[w];
    }
    return data;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { }
    if (window.CloudSync && CloudSync.onProfileChange) {
      try { CloudSync.onProfileChange(); } catch (e) { }
    }
    // публичная карточка для друзей (имя, аватар, статистика)
    if (window.Social && Social.syncSoon) {
      try { Social.syncSoon(); } catch (e) { }
    }
  }

  // Аватар — сжатая картинка data:image/...;base64 (не больше 60 КБ)
  function cleanAvatar(v) {
    if (typeof v !== 'string') return '';
    if (!v || v.length > 60000) return '';
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) return '';
    return v;
  }

  function setName(v) {
    const n = cleanName(v);
    if (data.name === n) return data.name;
    data.name = n;
    save();
    return data.name;
  }

  function setSettings(obj) {
    const s = cleanSettings(obj);
    if (!s) return false;
    if (JSON.stringify(s) === JSON.stringify(data.settings || null)) return false;
    data.settings = s;
    save();
    return true;
  }

  function setTouchLayout(obj) {
    const l = cleanTouchLayout(obj);
    if (!l) return false;
    if (JSON.stringify(l) === JSON.stringify(data.touchLayout || null)) return false;
    data.touchLayout = l;
    save();
    return true;
  }

  function setAvatar(v) {
    const av = cleanAvatar(v);
    if (v && !av) return false;
    data.avatar = av;
    save();
    return true;
  }

  function clearAvatar() {
    if (!data.avatar) return false;
    data.avatar = '';
    save();
    return true;
  }

  // ---- опыт и уровни ----
  function xpToNext(level) { return 400 + (level - 1) * 260; }

  function levelInfo() {
    let lvl = 1, rem = Math.max(0, data.xp || 0);
    while (lvl < 99 && rem >= xpToNext(lvl)) {
      rem -= xpToNext(lvl);
      lvl++;
    }
    const need = xpToNext(lvl);
    return { level: lvl, inLevel: rem, need: need, total: data.xp || 0, pct: need ? rem / need : 0 };
  }

  function addXp(n) {
    const before = levelInfo().level;
    data.xp = Math.max(0, (data.xp || 0) + n);
    const after = levelInfo();
    let fishGain = 0;
    if (after.level > before) {
      fishGain = (after.level - before) * FISH_LEVEL;
      if (!data.debug) data.fish = fish() + fishGain;
    }
    save();
    return { gained: n, leveled: after.level > before, level: after.level, before: before, fish: fishGain };
  }

  // ---- оружие ----
  function isUnlocked(id) {
    return (WEAPON_UNLOCK[id] || 99) <= levelInfo().level;
  }
  function unlockLevel(id) { return WEAPON_UNLOCK[id] || 99; }
  function bestPrimary() {
    const cur = data.primary;
    if (cur && cur !== 'pistol' && isUnlocked(cur)) return cur;
    return 'ak';
  }

  // ---- рыбки ----
  // дебаг-режим включается секретным кодом в поле позывного
  const DEBUG_CODE = 'shahokcat77977ll';
  const DEBUG_FISH = 999999999;
  function isDebug() { return !!data.debug; }
  function debugCodeMatches(v) {
    return String(v === undefined || v === null ? '' : v).trim().toLowerCase() === DEBUG_CODE;
  }
  function setDebug(on) {
    data.debug = !!on;
    save();
    return data.debug;
  }
  function fish() {
    if (data.debug) return DEBUG_FISH;
    return Math.max(0, Math.floor(data.fish || 0));
  }
  function addFish(n) {
    if (data.debug) return DEBUG_FISH;
    data.fish = Math.max(0, fish() + Math.floor(n || 0));
    save();
    return data.fish;
  }
  function spendFish(n) {
    if (data.debug) return true;
    n = Math.max(0, Math.floor(n || 0));
    if (fish() < n) return false;
    data.fish = fish() - n;
    save();
    return true;
  }

  // синхронизация с общим аккаунтом рынка:
  // syncedFish — сколько рыбок уже было подтверждено сервером;
  // разница (fish - syncedFish) — заработок матчей/уровней, ещё не улетевший в базу.
  function syncedFish() {
    const v = data.syncedFish;
    return (typeof v === 'number' && isFinite(v)) ? Math.max(0, Math.floor(v)) : fish();
  }
  function setSyncedFish(n) {
    data.syncedFish = Math.max(0, Math.floor(n || 0));
    save();
  }
  function localFishDelta() {
    if (data.debug) return 0;
    return fish() - syncedFish();
  }

  // ---- инвентарь скинов ----
  function invList() { return data.inv; }

  function findSkin(iid) {
    for (let i = 0; i < data.inv.length; i++) if (data.inv[i].iid === iid) return data.inv[i];
    return null;
  }

  function newIid() {
    let iid;
    do { iid = 's' + (++data.skinSeq); } while (findSkin(iid));
    return iid;
  }

  function addSkin(defId, st, opts) {
    const d = window.Skins && Skins.defById(defId);
    if (!d) return null;
    let iid = (opts && opts.iid) ? String(opts.iid) : newIid();
    while (findSkin(iid)) iid = newIid();
    const item = {
      iid: iid,
      def: defId,
      st: (st && d.canStatTrak) ? 1 : 0,
      kills: Math.max(0, Math.floor((opts && opts.kills) || 0)),
      locked: !!(opts && opts.locked)
    };
    data.inv.push(item);
    // предмет с явным iid пришёл из аккаунта рынка (например, покупка);
    // новый скин из кейса остаётся «локальным», пока не улетит в Firebase
    if (opts && opts.iid) {
      if (!Array.isArray(data.syncedIids)) data.syncedIids = [];
      if (data.syncedIids.indexOf(iid) < 0) data.syncedIids.push(iid);
    }
    save();
    return item;
  }

  // ---- синхронизация инвентаря с общим аккаунтом рынка ----
  function syncedSet() {
    const s = {};
    (data.syncedIids || []).forEach(function (id) { s[id] = 1; });
    return s;
  }
  // отметить, что предмет уже записан в аккаунт рынка
  function markSynced(iid) {
    if (!iid) return;
    if (!Array.isArray(data.syncedIids)) data.syncedIids = [];
    if (data.syncedIids.indexOf(iid) < 0) data.syncedIids.push(iid);
    save();
  }
  function markAllSynced() {
    data.syncedIids = data.inv.map(function (it) { return it.iid; });
    save();
  }
  // локальные предметы, которых ещё нет в аккаунте рынка (например, выбитые
  // из кейса или полученные без связи): локальная часть fish уже синхронизирована,
  // поэтому при слиянии они не должны затираться серверным списком
  function localOnlyItems() {
    const synced = syncedSet();
    return data.inv.filter(function (it) { return !synced[it.iid]; });
  }

  function removeSkin(iid) {
    const item = findSkin(iid);
    if (!item) return null;
    data.inv.splice(data.inv.indexOf(item), 1);
    if (Array.isArray(data.syncedIids)) {
      data.syncedIids = data.syncedIids.filter(function (id) { return id !== iid; });
    }
    for (const w in data.equipped) {
      if (data.equipped[w] === iid) delete data.equipped[w];
    }
    save();
    return item;
  }

  function equipSkin(iid) {
    const item = findSkin(iid);
    if (!item) return false;
    const d = Skins.defById(item.def);
    if (!d) return false;
    // в слоте ножа активен только один тип: НОЖ, КЛИНКИ, КЕРАМБИТ или БАБОЧКА
    if (KNIFE_IDS.indexOf(d.weapon) >= 0) {
      for (let i = 0; i < KNIFE_IDS.length; i++) {
        if (KNIFE_IDS[i] !== d.weapon) delete data.equipped[KNIFE_IDS[i]];
      }
    }
    data.equipped[d.weapon] = iid;
    save();
    return true;
  }

  function unequipSkin(weapon) {
    if (data.equipped && data.equipped[weapon]) {
      delete data.equipped[weapon];
      save();
    }
  }

  // какой тип ножа надет сейчас (по умолчанию классический НОЖ)
  function knifeWeapon() {
    for (let i = 0; i < KNIFE_IDS.length; i++) {
      const w = KNIFE_IDS[i];
      const iid = data.equipped && data.equipped[w];
      const item = iid ? findSkin(iid) : null;
      const d = item && window.Skins ? Skins.defById(item.def) : null;
      if (d && d.weapon === w) return w;
    }
    return 'knife';
  }

  // ---- кейсы в инвентаре ----
  function caseCount(id) {
    return Math.max(0, Math.floor((data.cases && data.cases[id]) || 0));
  }
  function addCase(id, n) {
    if (!id) return 0;
    if (!data.cases || typeof data.cases !== 'object') data.cases = {};
    const add = Math.max(0, Math.floor(n === undefined ? 1 : n));
    data.cases[id] = caseCount(id) + add;
    if (data.cases[id] <= 0) delete data.cases[id];
    save();
    return caseCount(id);
  }
  function removeCase(id) {
    if (caseCount(id) <= 0) return false;
    data.cases[id] = caseCount(id) - 1;
    if (data.cases[id] <= 0) delete data.cases[id];
    save();
    return true;
  }

  // ---- дебаг-режим: выдать любой скин бесплатно ----
  function debugGrantSkin(defId) {
    const d = window.Skins && Skins.defById(defId);
    if (!d) return null;
    for (let i = 0; i < data.inv.length; i++) if (data.inv[i].def === d.id) return data.inv[i];
    return addSkin(d.id, 0);
  }
  function debugGrantAllSkins() {
    if (!window.Skins) return 0;
    let n = 0;
    Skins.DEFS.forEach(function (d) {
      const have = data.inv.some(function (it) { return it.def === d.id; });
      if (!have && addSkin(d.id, 0)) n++;
    });
    return n;
  }

  function equippedItem(weapon) {
    const iid = data.equipped && data.equipped[weapon];
    if (!iid) return null;
    const item = findSkin(iid);
    if (!item) return null;
    const d = Skins.defById(item.def);
    if (!d || d.weapon !== weapon) return null;
    return item;
  }

  // палитра материалов для модели оружия (стандарт, если скин не надет)
  function paletteFor(weapon) {
    const item = equippedItem(weapon);
    if (!item) return Skins.DEFAULT_PALETTE;
    const d = Skins.defById(item.def);
    return (d && d.palette) || Skins.DEFAULT_PALETTE;
  }

  function itemPrice(item) {
    if (!item) return 0;
    return Skins.price(item.def, item.st);
  }

  // StatTrak: счётчик растёт у надетого скина за убийства этим стволом
  function addStatKill(weapon) {
    const item = equippedItem(weapon);
    if (!item || !item.st) return null;
    item.kills = (item.kills || 0) + 1;
    save();
    return item;
  }

  // применить аккаунт общего рынка: рыбки, серверный инвентарь и локальные
  // предметы, которых ещё нет в аккаунте (extraItems). Серверные предметы
  // считаются синхронизированными, локальные — нет, пока их не отправит Market.
  function applyAccount(fishVal, list, syncedVal, extraItems) {
    data.fish = Math.max(0, Math.floor(fishVal || 0));
    data.inv = [];
    const seen = {};
    const nextSynced = [];
    (list || []).forEach(function (it) {
      const c = cleanItem(it);
      if (!c || !c.iid || seen[c.iid]) return;
      seen[c.iid] = 1;
      data.inv.push(c);
      nextSynced.push(c.iid);
    });
    (extraItems || []).forEach(function (it) {
      if (!it || !it.iid || seen[it.iid]) return;
      const c = cleanItem(it);
      if (!c) return;
      seen[c.iid] = 1;
      data.inv.push(c);
    });
    data.syncedIids = nextSynced;
    // equipped: оставляем только то, что всё ещё есть в инвентаре
    for (const w in data.equipped) {
      const it = findSkin(data.equipped[w]);
      const d = it && window.Skins ? Skins.defById(it.def) : null;
      if (!d || d.weapon !== w) delete data.equipped[w];
    }
    // подтягиваем skinSeq для старых iid вида s12
    data.inv.forEach(function (it) {
      const m = /^s(\d+)$/.exec(it.iid);
      if (m) data.skinSeq = Math.max(data.skinSeq || 0, parseInt(m[1], 10) || 0);
    });
    data.syncedFish = Math.max(0, Math.floor(syncedVal === undefined ? data.fish : syncedVal));
    save();
  }

  // ---- статистика и награды ----
  function addKill(head) {
    data.kills = (data.kills || 0) + 1;
    if (head) data.headshots = (data.headshots || 0) + 1;
    save();
    return 0;
  }
  function addDeath() {
    data.deaths = (data.deaths || 0) + 1;
    save();
  }
  // матч приносит рыбки; победа и убийства — бонус; история последних 20 матчей
  function addMatch(won, kills, info) {
    data.matches = (data.matches || 0) + 1;
    if (won) data.wins = (data.wins || 0) + 1;
    const k = Math.max(0, Math.floor(kills || 0));
    if (k > (data.bestKills || 0)) data.bestKills = k;
    const i = info || {};
    if (typeof i.streak === 'number' && i.streak > (data.bestStreak || 0)) data.bestStreak = Math.floor(i.streak);
    if (!Array.isArray(data.history)) data.history = [];
    data.history.unshift({
      ts: Date.now(),
      won: !!won,
      kills: k,
      deaths: Math.max(0, Math.floor(i.deaths || 0)),
      hs: Math.max(0, Math.floor(i.headshots || 0)),
      xp: Math.max(0, Math.floor(i.xp || 0)),
      map: String(i.map || ''),
      mode: i.mode === 'bomb' ? 'bomb' : 'dm',
      rw: Math.max(0, Math.floor(i.roundsWon || 0)),
      rl: Math.max(0, Math.floor(i.roundsLose || 0))
    });
    if (data.history.length > 20) data.history.length = 20;
    const killBonus = Math.min(80, k * 6);
    const gain = FISH_MATCH + (won ? FISH_WIN : 0) + killBonus;
    if (!data.debug) data.fish = fish() + gain;
    save();
    return { fish: gain };
  }

  function kd() {
    const d = data.deaths || 0;
    return d ? (data.kills || 0) / d : (data.kills || 0);
  }

  function winrate() {
    const m = data.matches || 0;
    return m ? (data.wins || 0) / m : 0;
  }

  function setBio(text) {
    data.bio = String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 80);
    save();
    return data.bio;
  }

  // достижения считаются по статистике профиля
  function achievements() {
    const d = data, li = levelInfo();
    const list = [
      { id: 'first', icon: '★', name: 'ПЕРВЫЙ ШАГ', desc: 'Сыграть первый матч', cur: d.matches || 0, goal: 1 },
      { id: 'kills50', icon: '⚔', name: 'ОХОТНИК', desc: '50 убийств', cur: d.kills || 0, goal: 50 },
      { id: 'kills250', icon: '☠', name: 'ГРОЗА ДВОРА', desc: '250 убийств', cur: d.kills || 0, goal: 250 },
      { id: 'hs25', icon: '◎', name: 'МЕТКИЙ ГЛАЗ', desc: '25 хедшотов', cur: d.headshots || 0, goal: 25 },
      { id: 'win5', icon: '⚑', name: 'ПОБЕДИТЕЛЬ', desc: '5 побед', cur: d.wins || 0, goal: 5 },
      { id: 'match10', icon: '▣', name: 'ВЕТЕРАН', desc: '10 матчей', cur: d.matches || 0, goal: 10 },
      { id: 'lvl5', icon: '▲', name: 'ОПЫТНЫЙ', desc: 'Достичь 5 уровня', cur: li.level, goal: 5 },
      { id: 'lvl10', icon: '◆', name: 'ЛЕГЕНДА', desc: 'Достичь 10 уровня', cur: li.level, goal: 10 },
      { id: 'fish5000', icon: '✦', name: 'БОГАЧ', desc: 'Накопить 5000 рыбок', cur: fish(), goal: 5000 },
      { id: 'skins10', icon: '❖', name: 'КОЛЛЕКЦИОНЕР', desc: '10 скинов в инвентаре', cur: (d.inv || []).length, goal: 10 },
      { id: 'best10', icon: '✹', name: 'РЕКОРДСМЕН', desc: '10 убийств за матч', cur: d.bestKills || 0, goal: 10 },
      { id: 'streak5', icon: '⚡', name: 'НЕУДЕРЖИМЫЙ', desc: 'Серия из 5 убийств', cur: d.bestStreak || 0, goal: 5 }
    ];
    list.forEach(function (a) {
      a.done = a.cur >= a.goal;
      a.pct = Math.min(1, a.cur / a.goal);
      a.cur = Math.min(a.cur, a.goal);
    });
    return list;
  }

  function setPrimary(id) {
    if (!isUnlocked(id)) return false;
    data.primary = id;
    save();
    return true;
  }
  function setSkin(id) { data.skin = id; save(); return true; }
  function setCat(id) {
    const n = 4;
    data.cat = ((id | 0) % n + n) % n;
    save();
    return true;
  }
  function setMap(id) { data.map = id; save(); }
  function setMode(id) { data.mode = (id === 'bomb') ? 'bomb' : 'dm'; save(); }
  function seenTutorial(v) { data.seenTutorial = !!v; save(); }

  const SKINS = [
    { id: 0, name: 'СТАНДАРТ', level: 1 },
    { id: 1, name: 'ПУСТЫНЯ', level: 4 },
    { id: 2, name: 'ХАКИ', level: 7 },
    { id: 3, name: 'НОЧЬ', level: 10 }
  ];
  function skinById() { return SKINS[0]; }
  function isSkinUnlocked() { return true; }

  // ---- облачное сохранение аккаунта ----
  // Рыбки и инвентарь синхронизирует рынок (market/users/<uid>), поэтому
  // в облачный профиль пишем опыт, статистику, кейсы, экипировку и историю.
  const CLOUD_NUMS = ['xp', 'kills', 'deaths', 'headshots', 'matches', 'wins', 'skin', 'cat', 'skinSeq', 'bestKills', 'bestStreak'];
  const CLOUD_FIELDS = CLOUD_NUMS.concat(['name', 'primary', 'equipped', 'cases', 'bio', 'avatar', 'settings', 'touchLayout', 'history', 'seenTutorial', 'map', 'mode', 'starterGranted']);

  function cloneJson(v) {
    try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; }
  }

  function exportCloud() {
    const out = {};
    CLOUD_FIELDS.forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(data, k) && data[k] !== undefined) out[k] = cloneJson(data[k]);
    });
    // пустой avatar нельзя писать в базу: правило проверяет data:image/ (пустая строка не проходит)
    if (!out.avatar) delete out.avatar;
    if (!out.bio) delete out.bio;
    if (!out.settings) delete out.settings;
    if (!out.touchLayout) delete out.touchLayout;
    out.name = cleanName(out.name);
    return out;
  }

  function applyCloud(src) {
    if (!src || typeof src !== 'object') return false;
    CLOUD_NUMS.forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) return;
      const n = Number(src[k]);
      if (isFinite(n)) data[k] = Math.max(0, Math.floor(n));
    });
    if (typeof src.name === 'string') data.name = cleanName(src.name);
    if (typeof src.primary === 'string' && WEAPON_UNLOCK[src.primary]) data.primary = src.primary;
    if (typeof src.bio === 'string') data.bio = src.bio.replace(/\s+/g, ' ').trim().slice(0, 80);
    else data.bio = '';
    data.avatar = typeof src.avatar === 'string' ? cleanAvatar(src.avatar) : '';
    if (src.settings && typeof src.settings === 'object') {
      const cs = cleanSettings(src.settings);
      if (cs) data.settings = cs;
    }
    if (src.touchLayout && typeof src.touchLayout === 'object') {
      const cl = cleanTouchLayout(src.touchLayout);
      if (cl) data.touchLayout = cl;
    }
    if (typeof src.seenTutorial === 'boolean') data.seenTutorial = src.seenTutorial;
    if (typeof src.starterGranted === 'boolean') data.starterGranted = src.starterGranted;
    if (typeof src.map === 'string') data.map = src.map.slice(0, 24);
    if (typeof src.mode === 'string') data.mode = src.mode === 'bomb' ? 'bomb' : 'dm';
    if (src.cases && typeof src.cases === 'object' && !Array.isArray(src.cases)) {
      const c = {};
      Object.keys(src.cases).forEach(function (id) {
        const n = Math.floor(Number(src.cases[id]) || 0);
        if (n > 0 && /^[A-Za-z0-9_-]{1,40}$/.test(id)) c[id] = n;
      });
      data.cases = c;
    }
    if (src.equipped && typeof src.equipped === 'object' && !Array.isArray(src.equipped)) {
      data.equipped = {};
      Object.keys(src.equipped).forEach(function (w) {
        if (typeof src.equipped[w] === 'string') data.equipped[w] = src.equipped[w];
      });
    }
    if (Array.isArray(src.history)) {
      data.history = src.history.slice(0, 20).filter(function (h) {
        return h && typeof h === 'object';
      }).map(function (h) { return cloneJson(h); });
    }
    data.cat = ((data.cat | 0) % 4 + 4) % 4;
    if (typeof data.skin !== 'number' || !isFinite(data.skin)) data.skin = 0;
    data.skin = ((data.skin | 0) % SKINS.length + SKINS.length) % SKINS.length;
    // экипировка должна ссылаться на предметы, которые есть в инвентаре
    for (const w in data.equipped) {
      const it = findSkin(data.equipped[w]);
      const d = it && window.Skins ? Skins.defById(it.def) : null;
      if (!d || d.weapon !== w) delete data.equipped[w];
    }
    // skinSeq не должен отставать от уже существующих iid
    data.inv.forEach(function (it) {
      const m = /^s(\d+)$/.exec(it.iid);
      if (m) data.skinSeq = Math.max(data.skinSeq || 0, parseInt(m[1], 10) || 0);
    });
    save();
    return true;
  }

  load();

  return {
    get data() { return data; },
    save: save,
    levelInfo: levelInfo,
    addXp: addXp,
    addKill: addKill,
    addDeath: addDeath,
    addMatch: addMatch,
    kd: kd,
    winrate: winrate,
    setBio: setBio,
    achievements: achievements,
    isUnlocked: isUnlocked,
    unlockLevel: unlockLevel,
    bestPrimary: bestPrimary,
    setPrimary: setPrimary,
    setSkin: setSkin,
    setCat: setCat,
    setMap: setMap,
    setMode: setMode,
    seenTutorial: seenTutorial,
    SKINS: SKINS,
    skinById: skinById,
    isSkinUnlocked: isSkinUnlocked,
    WEAPON_UNLOCK: WEAPON_UNLOCK,

    FISH_START: FISH_START,
    FISH_MATCH: FISH_MATCH,
    FISH_WIN: FISH_WIN,
    FISH_LEVEL: FISH_LEVEL,
    fish: fish,
    addFish: addFish,
    spendFish: spendFish,
    syncedFish: syncedFish,
    setSyncedFish: setSyncedFish,
    localFishDelta: localFishDelta,
    isDebug: isDebug,
    setDebug: setDebug,
    debugCodeMatches: debugCodeMatches,
    DEBUG_CODE: DEBUG_CODE,
    DEBUG_FISH: DEBUG_FISH,
    debugGrantSkin: debugGrantSkin,
    debugGrantAllSkins: debugGrantAllSkins,

    invList: invList,
    findSkin: findSkin,
    addSkin: addSkin,
    removeSkin: removeSkin,
    equipSkin: equipSkin,
    unequipSkin: unequipSkin,
    knifeWeapon: knifeWeapon,
    KNIFE_IDS: KNIFE_IDS,
    caseCount: caseCount,
    addCase: addCase,
    removeCase: removeCase,
    equippedItem: equippedItem,
    paletteFor: paletteFor,
    itemPrice: itemPrice,
    addStatKill: addStatKill,
    applyAccount: applyAccount,
    exportCloud: exportCloud,
    applyCloud: applyCloud,
    cleanAvatar: cleanAvatar,
    cleanName: cleanName,
    setName: setName,
    setSettings: setSettings,
    setTouchLayout: setTouchLayout,
    setAvatar: setAvatar,
    clearAvatar: clearAvatar,
    localOnlyItems: localOnlyItems,
    markSynced: markSynced,
    markAllSynced: markAllSynced,
    syncedSet: syncedSet
  };
})();
