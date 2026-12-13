/* ============================================================
   SHOOT'N'CATS — профиль игрока: опыт, уровни, разблокировки
   Всё хранится локально, сервер не нужен.
   ============================================================ */
window.Profile = (function () {
  'use strict';

  const KEY = 'dustyard.profile.v1';

  const WEAPON_UNLOCK = { ak: 1, pistol: 1, smg: 3, shotgun: 5 };

  const SKINS = [
    { id: 0, name: 'СТАНДАРТ', level: 1, metal: 0x50555c, wood: 0x7d4a22, dark: 0x272a2e },
    { id: 1, name: 'ПУСТЫНЯ', level: 4, metal: 0x9c8256, wood: 0x8a5a2a, dark: 0x4a4030 },
    { id: 2, name: 'ХАКИ', level: 7, metal: 0x5c6a4a, wood: 0x5f5230, dark: 0x2f3a28 },
    { id: 3, name: 'НОЧЬ', level: 10, metal: 0x2a2f3a, wood: 0x3a2f2a, dark: 0x161a22 }
  ];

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
    mode: 'dm'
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

  // ---- оружие и скины ----
  function isUnlocked(id) {
    return (WEAPON_UNLOCK[id] || 99) <= levelInfo().level;
  }
  function unlockLevel(id) { return WEAPON_UNLOCK[id] || 99; }

  function bestPrimary() {
    const cur = data.primary;
    if (cur && cur !== 'pistol' && isUnlocked(cur)) return cur;
    return 'ak';
  }

  function skinById(id) {
    for (let i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i];
    return SKINS[0];
  }
  function isSkinUnlocked(id) {
    const s = skinById(id);
    return s.level <= levelInfo().level;
  }

  // ---- статистика ----
  function addKill(head) {
    data.kills = (data.kills || 0) + 1;
    if (head) data.headshots = (data.headshots || 0) + 1;
    save();
  }
  function addDeath() {
    data.deaths = (data.deaths || 0) + 1;
    save();
  }
  function addMatch(won, kills) {
    data.matches = (data.matches || 0) + 1;
    if (won) data.wins = (data.wins || 0) + 1;
    save();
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
  function setSkin(id) {
    if (!isSkinUnlocked(id)) return false;
    data.skin = id;
    save();
    return true;
  }
  function setCat(id) {
    const n = 4;
    data.cat = ((id | 0) % n + n) % n;
    save();
    return true;
  }
  function setMap(id) { data.map = id; save(); }
  function setMode(id) { data.mode = (id === 'bomb') ? 'bomb' : 'dm'; save(); }
  function seenTutorial(v) { data.seenTutorial = !!v; save(); }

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
    WEAPON_UNLOCK: WEAPON_UNLOCK
  };
})();
