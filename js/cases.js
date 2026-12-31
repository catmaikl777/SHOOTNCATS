/* ============================================================
   SHOOT'N'CATS — кейсы: покупка в инвентарь, шансы и рулетка.
   Внутри — скины на пушки и на ножи (НОЖ / КЛИНКИ / КЕРАМБИТ / БАБОЧКА).
   ============================================================ */
window.Cases = (function () {
  'use strict';

  const KNIFE_IDS = ['knife', 'claws', 'karambit', 'butterfly'];
  const STRIP_COUNT = 60;
  const WIN_INDEX = 54;

  const CASES = [
    {
      id: 'fish', name: 'РЫБНЫЙ КЕЙС', tag: 'СТАРТОВЫЙ', price: 180,
      color: '#3fc9f2', accent: '#7fd4ff',
      desc: 'Базовые стволы и первые ножи. Внутри скины на всё оружие, включая КЛИНКИ, КЕРАМБИТ и БАБОЧКУ.',
      knifeChance: 0.05, stChance: 0.10,
      gunWeights: { common: 54, uncommon: 28, rare: 13, epic: 4, legendary: 1 },
      knifeWeights: { common: 26, uncommon: 30, rare: 26, epic: 13, legendary: 4, arcane: 1 }
    },
    {
      id: 'hunter', name: 'КЕЙС ОХОТНИКА', tag: 'СРЕДНИЙ', price: 420,
      color: '#a35cff', accent: '#c89bff',
      desc: 'Больше редких и эпических скинов. Шанс выбить нож выше, чем в рыбном кейсе.',
      knifeChance: 0.08, stChance: 0.12,
      gunWeights: { common: 30, uncommon: 32, rare: 24, epic: 10, legendary: 3, arcane: 1 },
      knifeWeights: { uncommon: 18, rare: 30, epic: 26, legendary: 16, arcane: 8, nameless: 2 }
    },
    {
      id: 'leviathan', name: 'КЕЙС ЛЕВИАФАНА', tag: 'ЭЛИТНЫЙ', price: 950,
      color: '#f2c94c', accent: '#ffd97a',
      desc: 'Лучшие коллекции и максимальный шанс на нож: КЛИНКИ, КЕРАМБИТ, БАБОЧКА или классический НОЖ.',
      knifeChance: 0.12, stChance: 0.15,
      gunWeights: { common: 10, uncommon: 20, rare: 28, epic: 24, legendary: 12, arcane: 5, nameless: 1 },
      knifeWeights: { rare: 15, epic: 30, legendary: 28, arcane: 20, nameless: 7 }
    }
  ];

  const BY_ID = {};
  CASES.forEach(function (c) { BY_ID[c.id] = c; });

  // Пушки группируются по редкости скина, ножи — по редкости коллекции:
  // все скины на ножи теперь БЕЗЫМЯННЫЕ, а шансы кейсов остались по коллекциям.
  const GUN_POOL = {};
  const KNIFE_POOL = {};
  if (window.Skins) {
    Skins.RARITY_ORDER.forEach(function (r) {
      GUN_POOL[r] = [];
      KNIFE_POOL[r] = [];
    });
    Skins.DEFS.forEach(function (d) {
      if (KNIFE_IDS.indexOf(d.weapon) >= 0) {
        const sr = d.styleRarity || d.rarity;
        if (KNIFE_POOL[sr]) KNIFE_POOL[sr].push(d);
      } else if (GUN_POOL[d.rarity]) {
        GUN_POOL[d.rarity].push(d);
      }
    });
  }

  function caseById(id) { return BY_ID[id] || null; }

  function weightedPick(weights, rand) {
    const keys = Object.keys(weights || {});
    let total = 0;
    keys.forEach(function (k) { total += Math.max(0, weights[k] || 0); });
    if (total <= 0) return keys[0] || 'common';
    let roll = (rand || Math.random)() * total;
    for (let i = 0; i < keys.length; i++) {
      roll -= Math.max(0, weights[keys[i]] || 0);
      if (roll <= 0) return keys[i];
    }
    return keys[keys.length - 1];
  }

  function pickFromPool(rarity, knifeOnly, rand) {
    const rnd = rand || Math.random;
    if (knifeOnly) {
      let pool = KNIFE_POOL[rarity];
      if (!pool || !pool.length) {
        pool = [];
        Object.keys(KNIFE_POOL).forEach(function (k) { pool = pool.concat(KNIFE_POOL[k]); });
      }
      if (!pool.length) return null;
      return pool[Math.floor(rnd() * pool.length) % pool.length];
    }
    const pool = GUN_POOL[rarity];
    if (!pool || !pool.length) return null;
    return pool[Math.floor(rnd() * pool.length) % pool.length];
  }

  // Один прокрут: сначала решаем, нож это или пушка, потом редкость и конкретный скин.
  function roll(caseId, rand) {
    const c = caseById(caseId);
    if (!c) return null;
    const rnd = rand || Math.random;
    const isKnife = rnd() < (c.knifeChance || 0);
    const rarity = weightedPick(isKnife ? c.knifeWeights : c.gunWeights, rnd);
    const def = pickFromPool(rarity, isKnife, rnd);
    if (!def) return null;
    const st = (!isKnife && def.canStatTrak && rnd() < (c.stChance || 0)) ? 1 : 0;
    return { def: def.id, st: st, isKnife: isKnife, rarity: rarity };
  }

  function buildStrip(caseId, winDefId, winSt, rand) {
    const c = caseById(caseId);
    const rnd = rand || Math.random;
    const out = [];
    for (let i = 0; i < STRIP_COUNT; i++) {
      if (i === WIN_INDEX) {
        out.push({ def: winDefId, st: winSt ? 1 : 0, win: true });
      } else {
        const r = roll(caseId, rnd);
        if (r) out.push({ def: r.def, st: r.st, win: false });
        else out.push({ def: winDefId, st: 0, win: false });
      }
    }
    return { items: out, winIndex: WIN_INDEX };
  }

  return {
    CASES: CASES,
    KNIFE_IDS: KNIFE_IDS,
    caseById: caseById,
    roll: roll,
    buildStrip: buildStrip
  };
})();
