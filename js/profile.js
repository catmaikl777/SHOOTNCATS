/* ============================================================
   SHOOT'N'CATS — профиль игрока: опыт, уровни, рыбки, скины и рынок
   Всё хранится локально, сервер не нужен.
   ============================================================ */
window.Profile = (function () {
  'use strict';

  const KEY = 'dustyard.profile.v1';

  const WEAPON_UNLOCK = { ak: 1, pistol: 1, smg: 3, shotgun: 5 };

  const FISH_START = 300;
  const FISH_KILL = 2;
  const FISH_HEAD = 1;
  const FISH_MATCH = 15;
  const FISH_WIN = 15;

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
    skinSeq: 0,
    market: null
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
    if (!Array.isArray(data.inv)) data.inv = [];
    if (!data.equipped || typeof data.equipped !== 'object') data.equipped = {};
    if (typeof data.skinSeq !== 'number') data.skinSeq = 0;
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
    save();
    return { gained: n, leveled: after.level > before, level: after.level, before: before };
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
  function fish() { return Math.max(0, Math.floor(data.fish || 0)); }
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

  // ---- инвентарь скинов ----
  function invList() { return data.inv; }

  function findSkin(iid) {
    for (let i = 0; i < data.inv.length; i++) if (data.inv[i].iid === iid) return data.inv[i];
    return null;
  }

  function addSkin(defId, wear) {
    const d = window.Skins && Skins.defById(defId);
    if (!d) return null;
    const item = {
      iid: 's' + (++data.skinSeq),
      def: defId,
      wear: wear || Skins.rollWear()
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
    return Skins.price(item.def, item.wear);
  }

  // ---- рынок: лоты ----
  function ensureMarket() {
    if (!data.market || typeof data.market !== 'object') {
      data.market = { listings: [], mine: [], nextRefresh: 0, seq: 0 };
    }
    const m = data.market;
    if (!Array.isArray(m.listings)) m.listings = [];
    if (!Array.isArray(m.mine)) m.mine = [];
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
    const lot = {
      id: nextLotId('m'),
      iid: iid,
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

  // завершить созревшие лоты: скин уходит покупателю, рыбки — в профиль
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
      data.fish = fish() + lot.price;
      done.push({ lot: lot, item: item });
    }
    if (done.length) save();
    return done;
  }

  // ---- статистика и награды ----
  function addKill(head) {
    data.kills = (data.kills || 0) + 1;
    if (head) data.headshots = (data.headshots || 0) + 1;
    data.fish = fish() + FISH_KILL + (head ? FISH_HEAD : 0);
    save();
    return FISH_KILL + (head ? FISH_HEAD : 0);
  }
  function addDeath() {
    data.deaths = (data.deaths || 0) + 1;
    save();
  }
  function addMatch(won, kills) {
    data.matches = (data.matches || 0) + 1;
    if (won) data.wins = (data.wins || 0) + 1;
    const gain = FISH_MATCH + (won ? FISH_WIN : 0);
    data.fish = fish() + gain;
    save();
    return gain;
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
  // старые глобальные палитры оставлены для совместимости с сохранениями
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

  // старый список палитр (совместимость; скины теперь в Skins)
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
    fish: fish,
    addFish: addFish,
    spendFish: spendFish,
    invList: invList,
    findSkin: findSkin,
    addSkin: addSkin,
    removeSkin: removeSkin,
    equipSkin: equipSkin,
    unequipSkin: unequipSkin,
    equippedItem: equippedItem,
    paletteFor: paletteFor,
    itemPrice: itemPrice,

    market: market,
    nextLotId: nextLotId,
    mineFor: mineFor,
    isListed: isListed,
    listSkin: listSkin,
    cancelListing: cancelListing,
    settleListings: settleListings
  };
})();
