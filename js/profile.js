/* ============================================================
   SHOOT'N'CATS — профиль игрока в духе Standoff 2:
   опыт и уровни, рыбки (рынок) и монетки (контейнеры),
   инвентарь скинов со StatTrak и лоты рынка
   ============================================================ */
window.Profile = (function () {
  'use strict';

  const KEY = 'dustyard.profile.v1';

  const WEAPON_UNLOCK = { ak: 1, pistol: 1, smg: 3, shotgun: 5 };

  const FISH_START = 500;
  const COINS_START = 100;
  const COINS_MATCH = 20;
  const COINS_WIN = 20;
  const COINS_LEVEL = 10;

  // рынок: комиссия 20%, обмен 10 рыбок → 100 монеток
  const MARKET_FEE = 0.2;
  const EXCHANGE_FISH = 10;
  const EXCHANGE_COINS = 100;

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
    coins: COINS_START,
    inv: [],
    equipped: {},
    skinSeq: 0,
    market: null,
    starterGranted: false
  };

  let data = Object.assign({}, defaults);

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && typeof s === 'object') data = Object.assign({}, defaults, s);
      }
    } catch (e) { }
    if (typeof data.fish !== 'number' || !isFinite(data.fish)) data.fish = FISH_START;
    if (typeof data.coins !== 'number' || !isFinite(data.coins)) data.coins = COINS_START;
    if (!Array.isArray(data.inv)) data.inv = [];
    if (!data.equipped || typeof data.equipped !== 'object') data.equipped = {};
    if (typeof data.skinSeq !== 'number') data.skinSeq = 0;
    // миграция старых экземпляров: износа больше нет, добавляем StatTrak/замок
    data.inv.forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      delete it.wear;
      if (it.st === undefined) it.st = 0;
      if (typeof it.kills !== 'number') it.kills = 0;
      if (it.locked === undefined) it.locked = false;
      if (!it.iid) it.iid = 's' + (++data.skinSeq);
    });
    // стартовый скин: надеть нельзя продать (статус «не для продажи»)
    if (!data.starterGranted) {
      data.starterGranted = true;
      const has = data.inv.some(function (it) { return it.def === 'pistol_common'; });
      if (!has) {
        data.inv.push({ iid: 's' + (++data.skinSeq), def: 'pistol_common', st: 0, kills: 0, locked: true });
      }
    }
    ensureMarket();
    return data;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { }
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
    let coinsGain = 0;
    if (after.level > before) {
      coinsGain = (after.level - before) * COINS_LEVEL;
      data.coins = coins() + coinsGain;
    }
    save();
    return { gained: n, leveled: after.level > before, level: after.level, before: before, coins: coinsGain };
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

  // ---- валюты: рыбки (рынок) и монетки (контейнеры) ----
  function fish() { return Math.max(0, Math.floor(data.fish || 0)); }
  function coins() { return Math.max(0, Math.floor(data.coins || 0)); }
  function addFish(n) {
    data.fish = Math.max(0, fish() + Math.floor(n || 0));
    save();
    return data.fish;
  }
  function spendFish(n) {
    n = Math.max(0, Math.floor(n || 0));
    if (fish() < n) return false;
    data.fish = fish() - n;
    save();
    return true;
  }
  function addCoins(n) {
    data.coins = Math.max(0, coins() + Math.floor(n || 0));
    save();
    return data.coins;
  }
  function spendCoins(n) {
    n = Math.max(0, Math.floor(n || 0));
    if (coins() < n) return false;
    data.coins = coins() - n;
    save();
    return true;
  }
  // обмен как в Standoff 2: 10 рыбок → 100 монеток (обратно нельзя)
  function exchangeFishToCoins() {
    if (fish() < EXCHANGE_FISH) return false;
    data.fish = fish() - EXCHANGE_FISH;
    data.coins = coins() + EXCHANGE_COINS;
    save();
    return true;
  }

  // ---- инвентарь скинов ----
  function invList() { return data.inv; }

  function findSkin(iid) {
    for (let i = 0; i < data.inv.length; i++) if (data.inv[i].iid === iid) return data.inv[i];
    return null;
  }

  function addSkin(defId, st, opts) {
    const d = window.Skins && Skins.defById(defId);
    if (!d) return null;
    const item = {
      iid: 's' + (++data.skinSeq),
      def: defId,
      st: (st && d.canStatTrak) ? 1 : 0,
      kills: 0,
      locked: !!(opts && opts.locked)
    };
    data.inv.push(item);
    save();
    return item;
  }

  function removeSkin(iid) {
    const item = findSkin(iid);
    if (!item) return null;
    data.inv.splice(data.inv.indexOf(item), 1);
    for (const w in data.equipped) {
      if (data.equipped[w] === iid) delete data.equipped[w];
    }
    save();
    return item;
  }

  function equipSkin(iid) {
    const item = findSkin(iid);
    if (!item || isListed(iid)) return false;
    const d = Skins.defById(item.def);
    if (!d) return false;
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

  // ---- рынок: лоты, запросы на покупку ----
  function ensureMarket() {
    if (!data.market || typeof data.market !== 'object') {
      data.market = { listings: [], orders: [], myOrders: [], mine: [], nextRefresh: 0, seq: 0 };
    }
    const m = data.market;
    ['listings', 'orders', 'myOrders', 'mine'].forEach(function (k) {
      if (!Array.isArray(m[k])) m[k] = [];
    });
    if (typeof m.nextRefresh !== 'number') m.nextRefresh = 0;
    if (typeof m.seq !== 'number') m.seq = 0;
    return m;
  }
  function market() { return ensureMarket(); }

  function nextLotId(prefix) {
    const m = ensureMarket();
    m.seq++;
    return (prefix || 'l') + m.seq;
  }

  function mineFor(iid) {
    const m = ensureMarket();
    for (let i = 0; i < m.mine.length; i++) if (m.mine[i].iid === iid) return m.mine[i];
    return null;
  }
  function isListed(iid) { return !!mineFor(iid); }

  function listSkin(iid, price, endT) {
    const m = ensureMarket();
    const item = findSkin(iid);
    if (!item || mineFor(iid)) return null;
    if (item.locked) return null; // «не для продажи»
    const lot = {
      id: nextLotId('m'),
      iid: iid,
      def: item.def,
      st: item.st ? 1 : 0,
      price: Math.max(1, Math.floor(price || 0)),
      endT: endT || (Date.now() + 45000)
    };
    m.mine.push(lot);
    save();
    return lot;
  }

  function cancelListing(id) {
    const m = ensureMarket();
    for (let i = 0; i < m.mine.length; i++) {
      if (m.mine[i].id === id) {
        const lot = m.mine.splice(i, 1)[0];
        save();
        return lot;
      }
    }
    return null;
  }

  // завершить созревшие лоты: скин уходит покупателю, на баланс — цена минус 20%
  function settleListings(now) {
    const m = ensureMarket();
    const t = now || Date.now();
    const done = [];
    for (let i = m.mine.length - 1; i >= 0; i--) {
      const lot = m.mine[i];
      if (lot.endT > t) continue;
      m.mine.splice(i, 1);
      const item = removeSkin(lot.iid);
      if (!item) continue;
      const net = Math.max(1, Math.round(lot.price * (1 - MARKET_FEE)));
      data.fish = fish() + net;
      done.push({ lot: lot, item: item, net: net });
    }
    if (done.length) save();
    return done;
  }

  function placeBuyOrder(defId, st, price) {
    const d = window.Skins && Skins.defById(defId);
    if (!d) return null;
    const p = Math.max(1, Math.floor(price || 0));
    if (fish() < p) return null;
    data.fish = fish() - p;
    const m = ensureMarket();
    const order = {
      id: nextLotId('o'),
      def: defId,
      st: (st && d.canStatTrak) ? 1 : 0,
      price: p
    };
    m.myOrders.push(order);
    save();
    return order;
  }

  // снять свой запрос на покупку с возвратом рыбок
  function cancelBuyOrder(id) {
    const m = ensureMarket();
    for (let i = 0; i < m.myOrders.length; i++) {
      if (m.myOrders[i].id === id) {
        const o = m.myOrders.splice(i, 1)[0];
        data.fish = fish() + o.price;
        save();
        return o;
      }
    }
    return null;
  }

  // исполнить свой запрос (деньги уже списаны при создании)
  function takeBuyOrder(id) {
    const m = ensureMarket();
    for (let i = 0; i < m.myOrders.length; i++) {
      if (m.myOrders[i].id === id) {
        const o = m.myOrders.splice(i, 1)[0];
        save();
        return o;
      }
    }
    return null;
  }

  // ---- статистика и награды ----
  // убийства дают опыт; рыбки не начисляются (рынок, как в Standoff 2)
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
  // матч даёт монетки (аналог Silver в Standoff 2), победа — бонус
  function addMatch(won, kills) {
    data.matches = (data.matches || 0) + 1;
    if (won) data.wins = (data.wins || 0) + 1;
    const gain = COINS_MATCH + (won ? COINS_WIN : 0);
    data.coins = coins() + gain;
    save();
    return { coins: gain };
  }

  function kd() {
    const d = data.deaths || 0;
    return d ? (data.kills || 0) / d : (data.kills || 0);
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
  function skinById(id) { return SKINS[0]; }
  function isSkinUnlocked(id) { return true; }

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
    COINS_START: COINS_START,
    MARKET_FEE: MARKET_FEE,
    EXCHANGE_FISH: EXCHANGE_FISH,
    EXCHANGE_COINS: EXCHANGE_COINS,
    fish: fish,
    coins: coins,
    addFish: addFish,
    spendFish: spendFish,
    addCoins: addCoins,
    spendCoins: spendCoins,
    exchangeFishToCoins: exchangeFishToCoins,

    invList: invList,
    findSkin: findSkin,
    addSkin: addSkin,
    removeSkin: removeSkin,
    equipSkin: equipSkin,
    unequipSkin: unequipSkin,
    equippedItem: equippedItem,
    paletteFor: paletteFor,
    itemPrice: itemPrice,
    addStatKill: addStatKill,

    market: market,
    nextLotId: nextLotId,
    mineFor: mineFor,
    isListed: isListed,
    listSkin: listSkin,
    cancelListing: cancelListing,
    settleListings: settleListings,
    placeBuyOrder: placeBuyOrder,
    cancelBuyOrder: cancelBuyOrder,
    takeBuyOrder: takeBuyOrder
  };
})();
