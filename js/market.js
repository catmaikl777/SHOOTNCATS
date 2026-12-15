/* ============================================================
   SHOOT'N'CATS — рынок и контейнеры в духе Standoff 2:
   рыбки (рынок, комиссия 20%), монетки (Box/Crate),
   лоты игроков и запросы на покупку, StatTrak, крафт 10→1
   ============================================================ */
window.Market = (function () {
  'use strict';

  const LIST_COUNT = 10;
  const ORDERS_COUNT = 8;
  const LIST_TTL = 3 * 60 * 1000;
  const SELL_MIN_T = 30000;
  const SELL_MAX_T = 90000;
  const FEE = 0.2;
  const MARKET_RARITY_W = [
    ['common', 35], ['uncommon', 28], ['rare', 20], ['epic', 10],
    ['legendary', 5], ['arcane', 1.5], ['nameless', 0.5]
  ];

  let tab = 'market';
  let origin = 'menu';
  let tickTimer = null;
  let lastContainer = null;
  const drafts = {};
  let buyDraft = { defId: null, st: 0, price: 0 };
  let craftRarity = 'common';

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function curName(c) { return c === 'coins' ? 'монеток' : 'рыбок'; }

  function toast(text, bad) {
    const el = $('mkToast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.classList.toggle('bad', !!bad);
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.add('hidden'); }, 3000);
  }

  function denied() {
    if (window.Snd && Snd.deny) Snd.deny();
  }

  // ---------- случайные предметы для витрины ----------
  function pickMarketRarity() {
    const total = MARKET_RARITY_W.reduce(function (s, r) { return s + r[1]; }, 0);
    let r = Math.random() * total;
    for (let i = 0; i < MARKET_RARITY_W.length; i++) {
      r -= MARKET_RARITY_W[i][1];
      if (r <= 0) return MARKET_RARITY_W[i][0];
    }
    return 'common';
  }

  function pickMarketDef() {
    const rar = pickMarketRarity();
    return Skins.randomDefOfRarity(rar);
  }

  function listingPrice(defId, st) {
    const base = Skins.price(defId, st);
    return Math.max(1, Math.round(base * (0.85 + Math.random() * 0.35)));
  }

  function orderPrice(defId, st) {
    const base = Skins.price(defId, st);
    return Math.max(1, Math.round(base * (0.68 + Math.random() * 0.24)));
  }

  function makeListing() {
    const def = pickMarketDef();
    const st = (def.canStatTrak && Math.random() < 0.18) ? 1 : 0;
    return { id: Profile.nextLotId('l'), def: def.id, st: st, price: listingPrice(def.id, st) };
  }

  function makeOrder() {
    const def = pickMarketDef();
    const st = (def.canStatTrak && Math.random() < 0.12) ? 1 : 0;
    return { id: Profile.nextLotId('b'), def: def.id, st: st, price: orderPrice(def.id, st) };
  }

  function validListing(l) { return l && Skins.defById(l.def); }

  function ensureMarketData() {
    const m = Profile.market();
    const now = Date.now();
    let changed = false;
    if (!m.listings.length || m.nextRefresh <= now) {
      // часть старых лотов остаётся, остальное — новые лоты и запросы
      const keep = m.listings.filter(validListing).slice(0, Math.min(3, m.listings.length));
      const fresh = keep.slice();
      while (fresh.length < LIST_COUNT) fresh.push(makeListing());
      for (let i = fresh.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = fresh[i]; fresh[i] = fresh[j]; fresh[j] = t;
      }
      m.listings = fresh;
      const ord = [];
      while (ord.length < ORDERS_COUNT) ord.push(makeOrder());
      m.orders = ord;
      m.nextRefresh = now + LIST_TTL;
      changed = true;
    }
    // чистим и добиваем до нужного количества
    const lc = m.listings.filter(validListing);
    if (lc.length !== m.listings.length) { m.listings = lc; changed = true; }
    while (m.listings.length < LIST_COUNT) { m.listings.push(makeListing()); changed = true; }
    const oc = m.orders.filter(validListing);
    if (oc.length !== m.orders.length) { m.orders = oc; changed = true; }
    while (m.orders.length < ORDERS_COUNT) { m.orders.push(makeOrder()); changed = true; }
    if (changed) Profile.save();
  }

  // запросы игрока исполняются, если на витрине есть подходящий лот не дороже запроса
  function executePlayerOrders() {
    const m = Profile.market();
    let bought = 0;
    for (let oi = m.myOrders.length - 1; oi >= 0; oi--) {
      const o = m.myOrders[oi];
      let idx = -1;
      for (let i = 0; i < m.listings.length; i++) {
        const l = m.listings[i];
        if (l.def !== o.def || (l.st ? 1 : 0) !== (o.st ? 1 : 0)) continue;
        if (l.price > o.price) continue;
        if (idx < 0 || l.price < m.listings[idx].price) idx = i;
      }
      if (idx < 0) continue;
      const l = m.listings[idx];
      const taken = Profile.takeBuyOrder(o.id);
      if (!taken) continue;
      m.listings.splice(idx, 1);
      m.listings.push(makeListing());
      Profile.addSkin(o.def, o.st);
      bought++;
      toast('Запрос исполнен: ' + Skins.defById(o.def).name + (o.st ? ' ★' : '') + ' · ' + o.price + ' рыб.');
    }
    if (bought) Profile.save();
    return bought;
  }

  // ---------- покупка/продажа ----------
  function buyListing(id) {
    const m = Profile.market();
    let idx = -1;
    for (let i = 0; i < m.listings.length; i++) if (m.listings[i].id === id) { idx = i; break; }
    if (idx < 0) return;
    const l = m.listings[idx];
    const def = Skins.defById(l.def);
    if (!def) return;
    if (Profile.fish() < l.price || !Profile.spendFish(l.price)) {
      denied();
      toast('Не хватает рыбок: нужно ' + l.price + ' рыб.', true);
      return;
    }
    m.listings.splice(idx, 1);
    m.listings.push(makeListing());
    Profile.addSkin(l.def, l.st);
    Profile.save();
    if (window.Snd) Snd.buy();
    toast('Куплено: ' + def.name + (l.st ? ' ★' : '') + ' · −' + l.price + ' рыб.');
    render();
  }

  function sellToOrder(item, order) {
    if (!item || !order || item.locked) return false;
    const m = Profile.market();
    const idx = m.orders.indexOf(order);
    const removed = Profile.removeSkin(item.iid);
    if (!removed) return false;
    if (idx >= 0) m.orders.splice(idx, 1);
    m.orders.push(makeOrder());
    const net = Math.max(1, Math.round(order.price * (1 - FEE)));
    Profile.addFish(net);
    Profile.save();
    delete drafts[item.iid];
    if (window.Snd) Snd.buy();
    const def = Skins.defById(item.def);
    toast('Продано по запросу: ' + (def ? def.name : item.def) + ' · +' + net + ' рыб. (комиссия 20%)');
    render();
    return true;
  }

  function bestOrderFor(item) {
    const m = Profile.market();
    let best = null;
    for (let i = 0; i < m.orders.length; i++) {
      const o = m.orders[i];
      if (o.def !== item.def || (o.st ? 1 : 0) !== (item.st ? 1 : 0)) continue;
      if (!best || o.price > best.price) best = o;
    }
    return best;
  }

  function draftPriceFor(item) {
    if (drafts[item.iid] === undefined) drafts[item.iid] = Profile.itemPrice(item);
    return Math.max(1, Math.round(drafts[item.iid]));
  }

  function listItem(item) {
    if (item.locked) { denied(); toast('Этот предмет нельзя продать', true); return; }
    const price = draftPriceFor(item);
    const best = bestOrderFor(item);
    // как в Standoff 2: если есть запрос дороже — продажа пройдёт по нему сразу
    if (best && price <= best.price) {
      sellToOrder(item, best);
      return;
    }
    const dur = SELL_MIN_T + Math.random() * (SELL_MAX_T - SELL_MIN_T);
    if (!Profile.listSkin(item.iid, price, Date.now() + dur)) { denied(); return; }
    if (window.Snd) Snd.ui();
    toast('Лот выставлен: ' + Skins.defById(item.def).name + ' · ' + price + ' рыб.');
    render();
  }

  // ---------- вкладка «РЫНОК» ----------
  function itemTitle(def, st) {
    return esc(def.name) + (st ? ' <span class="mk-star">★ ST</span>' : '');
  }

  function renderMarketTab() {
    const m = Profile.market();
    let html = '<p class="mk-hint">Внутриигровой рынок: торговля только за рыбки, комиссия с продажи — 20%. ' +
      'Лоты и запросы обновляются сами; если ваш запрос выгоднее, продавец продаст вам автоматически.</p>';

    html += '<div class="mk-sec">ЛОТЫ ИГРОКОВ</div><div class="mk-grid">';
    m.listings.forEach(function (l) {
      const def = Skins.defById(l.def);
      if (!def) return;
      const rar = Skins.rarityInfo(def.rarity);
      const poor = Profile.fish() < l.price;
      html += '<div class="mk-item' + (poor ? ' poor' : '') + '" style="border-color:' + rar.color + '">' +
        '<div class="mk-strip" style="background:' + rar.color + '"></div>' +
        '<div class="mk-name">' + itemTitle(def, l.st) + '</div>' +
        '<div class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · ' + esc(def.collection) + '</div>' +
        '<div class="mk-row"><span class="mk-price">' + l.price + ' рыб.</span>' +
        '<button class="btn small primary" data-act="buy" data-id="' + l.id + '">КУПИТЬ</button></div>' +
        '</div>';
    });
    html += '</div>';

    // запросы других игроков
    html += '<div class="mk-sec">ЗАПРОСЫ НА ПОКУПКУ</div><div class="mk-grid">';
    m.orders.forEach(function (o) {
      const def = Skins.defById(o.def);
      if (!def) return;
      const rar = Skins.rarityInfo(def.rarity);
      html += '<div class="mk-item mk-order" style="border-color:' + rar.color + '">' +
        '<div class="mk-strip" style="background:' + rar.color + '"></div>' +
        '<div class="mk-name">' + itemTitle(def, o.st) + '</div>' +
        '<div class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · запрос игрока</div>' +
        '<div class="mk-row"><span class="mk-price">' + o.price + ' рыб.</span>' +
        '<span class="mk-tag">ПОКУПАЮТ</span></div>' +
        '</div>';
    });
    html += '</div>';

    // мои запросы
    if (m.myOrders.length) {
      html += '<div class="mk-sec">МОИ ЗАПРОСЫ НА ПОКУПКУ</div><div class="mk-grid">';
      m.myOrders.forEach(function (o) {
        const def = Skins.defById(o.def);
        if (!def) return;
        const rar = Skins.rarityInfo(def.rarity);
        html += '<div class="mk-item" style="border-color:' + rar.color + '">' +
          '<div class="mk-strip" style="background:' + rar.color + '"></div>' +
          '<div class="mk-name">' + itemTitle(def, o.st) + '</div>' +
          '<div class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · рыбки зарезервированы</div>' +
          '<div class="mk-row"><span class="mk-price">' + o.price + ' рыб.</span>' +
          '<button class="btn small" data-act="cancel-order" data-id="' + o.id + '">СНЯТЬ</button></div>' +
          '</div>';
      });
      html += '</div>';
    }

    // создание запроса
    if (buyDraft.defId === null) {
      buyDraft.defId = 'ak_rare';
      buyDraft.st = 0;
      buyDraft.price = Skins.price('ak_rare', 0);
    }
    const bd = Skins.defById(buyDraft.defId) || Skins.DEFS[0];
    let opts = '';
    Skins.DEFS.forEach(function (d) {
      opts += '<option value="' + d.id + '"' + (d.id === bd.id ? ' selected' : '') + '>' +
        esc(d.name) + ' · ' + Skins.rarityInfo(d.rarity).name + '</option>';
    });
    html += '<div class="mk-sec">СОЗДАТЬ ЗАПРОС НА ПОКУПКУ</div>' +
      '<div class="mk-order-form">' +
      '<select data-form="buyDef" class="mk-input">' + opts + '</select>' +
      '<label class="mk-check"><input type="checkbox" data-form="buySt"' + (buyDraft.st ? ' checked' : '') +
      (bd.canStatTrak ? '' : ' disabled') + '> ★ STATTRAK</label>' +
      '<input type="number" min="1" step="1" class="mk-input mk-num" data-form="buyPrice" value="' + Math.max(1, Math.round(buyDraft.price)) + '">' +
      '<button class="btn small primary" data-act="order">СОЗДАТЬ ЗАПРОС</button>' +
      '</div><p class="mk-hint">Рыбки списываются сразу и возвращаются, если снять запрос. Исполнится, когда появится подходящий лот не дороже вашей цены.</p>';

    return html;
  }

  // ---------- вкладка «ИНВЕНТАРЬ» ----------
  function itemCardHtml(item) {
    const def = Skins.defById(item.def);
    if (!def) return '';
    const rar = Skins.rarityInfo(def.rarity);
    const base = Profile.itemPrice(item);
    const draft = draftPriceFor(item);
    const equipped = Profile.data.equipped[def.weapon] === item.iid;
    const lot = Profile.mineFor(item.iid);
    const best = item.locked ? null : bestOrderFor(item);

    let actions = '';
    const eqRow = '<div class="mk-row">' +
      (equipped
        ? '<button class="btn small" data-act="unequip" data-iid="' + item.iid + '">СНЯТЬ СКИН</button>'
        : '<button class="btn small primary" data-act="equip" data-iid="' + item.iid + '">ЭКИПИРОВАТЬ</button>') +
      '</div>';

    if (lot) {
      actions = eqRow +
        '<div class="mk-lotline">ЛОТ НА РЫНКЕ · <span data-lot-end="' + lot.endT + '">' +
        Math.max(0, Math.ceil((lot.endT - Date.now()) / 1000)) + ' с</span></div>' +
        '<div class="mk-row"><span class="mk-price">' + lot.price + ' рыб.</span>' +
        '<button class="btn small" data-act="cancel" data-id="' + lot.id + '">СНЯТЬ ЛОТ</button></div>';
    } else if (item.locked) {
      actions = eqRow + '<div class="mk-locked">НЕ ДЛЯ ПРОДАЖИ</div>';
    } else {
      const netBest = best ? Math.max(1, Math.round(best.price * (1 - FEE))) : 0;
      actions = eqRow +
        '<div class="mk-row mk-sell">' +
        '<button class="btn small" data-act="price-" data-iid="' + item.iid + '">−5%</button>' +
        '<span class="mk-price">' + draft + ' рыб.</span>' +
        '<button class="btn small" data-act="price+" data-iid="' + item.iid + '">+5%</button>' +
        '</div>' +
        '<div class="mk-row">' +
        '<button class="btn small" data-act="list" data-iid="' + item.iid + '">ВЫСТАВИТЬ ЛОТ</button>' +
        (best
          ? '<button class="btn small primary" data-act="sell-order" data-iid="' + item.iid + '" data-oid="' + best.id + '">ПРОДАТЬ · +' + netBest + '</button>'
          : '<span class="mk-tag">НЕТ ЗАПРОСОВ</span>') +
        '</div>';
    }

    return '<div class="mk-item" style="border-color:' + rar.color + '">' +
      '<div class="mk-strip" style="background:' + rar.color + '"></div>' +
      '<div class="mk-name">' + itemTitle(def, item.st) + '</div>' +
      '<div class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · ' + esc(def.collection) + '</div>' +
      (item.st ? '<div class="mk-sub">Счётчик убийств: <b>' + (item.kills || 0) + '</b></div>' : '') +
      '<div class="mk-sub">Цена рынка: <b>' + base + '</b> рыб.' + (item.st ? ' (StatTrak ×1.6)' : '') + '</div>' +
      actions +
      '</div>';
  }

  function renderInvTab() {
    const inv = Profile.invList();
    if (!inv.length) {
      return '<p class="mk-hint">Инвентарь пуст. Купи скин на вкладке «РЫНОК» или открой контейнер.</p>' +
        '<div class="btn-row"><button class="btn small primary" data-act="tab" data-tab="market">НА РЫНОК</button>' +
        '<button class="btn small" data-act="tab" data-tab="cont">КОНТЕЙНЕРЫ</button></div>';
    }
    let html = '<p class="mk-hint">Комиссия рынка — 20% с продажи. «ПРОДАТЬ» — мгновенная сделка по лучшему запросу; ' +
      'лот висит 30–90 секунд, если запроса по вашей цене нет.</p><div class="mk-grid">';
    const items = inv.slice().sort(function (a, b) {
      const da = Skins.defById(a.def), db = Skins.defById(b.def);
      const oa = da ? Skins.rarityInfo(da.rarity).order : 0;
      const ob = db ? Skins.rarityInfo(db.rarity).order : 0;
      if (oa !== ob) return ob - oa;
      return (b.st ? 1 : 0) - (a.st ? 1 : 0);
    });
    items.forEach(function (it) { html += itemCardHtml(it); });
    html += '</div>';
    return html;
  }

  // ---------- вкладка «КОНТЕЙНЕРЫ» ----------
  function pct(v) { return Math.round(v * 10000) / 100 + '%'; }

  function renderContTab() {
    let html = '';
    if (lastContainer) {
      const def = Skins.defById(lastContainer.defId);
      const rar = Skins.rarityInfo(def.rarity);
      html += '<div class="mk-case-res" style="border-color:' + rar.color + '">' +
        '<span class="mk-sub">ИЗ КОНТЕЙНЕРА ВЫПАЛО</span>' +
        '<b>' + itemTitle(def, lastContainer.st) + '</b>' +
        '<span class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · ' + esc(def.collection) + '</span>' +
        '</div>';
    }
    html += '<p class="mk-hint">Контейнеры открываются без ключей. Box и Crate — за монетки, Case — за рыбки и может выдать StatTrak.</p>';
    html += '<div class="mk-grid">';
    Skins.CONTAINERS.forEach(function (c) {
      const odds = c.odds.slice().reverse().map(function (o) {
        const info = Skins.rarityInfo(o[0]);
        return '<span style="color:' + info.color + '">' + info.name + ' ' + pct(o[1]) + '</span>';
      }).join(' · ');
      const canPay = c.currency === 'coins' ? Profile.coins() >= c.price : Profile.fish() >= c.price;
      html += '<div class="mk-case' + (canPay ? '' : ' poor') + '">' +
        '<h3>' + esc(c.name) + '</h3>' +
        '<div class="mk-case-price">' + c.price + ' ' + curName(c.currency) + '</div>' +
        '<p class="mk-chances">' + odds + '</p>' +
        (c.statChance > 0 ? '<p class="mk-hint">Может выдать StatTrak: ' + pct(c.statChance) + ' (кроме ножей)</p>' : '') +
        (c.official ? '' : '<p class="mk-hint">Повышенные шансы редких (ориентир сообщества)</p>') +
        '<div class="btn-row"><button class="btn primary" data-act="open-cont" data-id="' + c.id + '">ОТКРЫТЬ</button></div>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function openContainer(id) {
    const c = Skins.CONTAINER_BY_ID[id];
    if (!c) return;
    const paid = c.currency === 'coins' ? Profile.spendCoins(c.price) : Profile.spendFish(c.price);
    if (!paid) {
      denied();
      toast('Не хватает ' + curName(c.currency) + ': нужно ' + c.price, true);
      return;
    }
    const roll = Skins.rollContainer(c.id);
    if (!roll) return;
    const item = Profile.addSkin(roll.defId, roll.st);
    lastContainer = { defId: roll.defId, st: roll.st };
    const def = Skins.defById(roll.defId);
    if (window.Snd) Snd.buy();
    toast('Из ' + c.short + ': ' + def.name + (roll.st ? ' ★ StatTrak' : ''));
    render();
  }

  // ---------- вкладка «КРАФТ» ----------
  const CRAFTABLE = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

  function craftPool(rarity) {
    return Profile.invList().filter(function (it) {
      const d = Skins.defById(it.def);
      if (!d || d.rarity !== rarity) return false;
      if (it.locked || Profile.isListed(it.iid)) return false;
      return true;
    }).sort(function (a, b) {
      const ea = Profile.data.equipped[Skins.defById(a.def).weapon] === a.iid ? 1 : 0;
      const eb = Profile.data.equipped[Skins.defById(b.def).weapon] === b.iid ? 1 : 0;
      if (ea !== eb) return ea - eb;
      return Profile.itemPrice(a) - Profile.itemPrice(b);
    });
  }

  function renderCraftTab() {
    let html = '<p class="mk-hint">Крафт: 10 скинов одной редкости → 1 случайный скин следующей редкости. ' +
      'АРКАНА не крафтится; предметы «не для продажи» и выставленные на рынок не используются.</p><div class="mk-craft">';
    CRAFTABLE.forEach(function (rarId) {
      const info = Skins.rarityInfo(rarId);
      const next = Skins.rarityInfo(Skins.RARITY_ORDER[Skins.RARITY_ORDER.indexOf(rarId) + 1]);
      const pool = craftPool(rarId);
      const n = pool.length;
      const ready = n >= 10;
      html += '<div class="mk-item" style="border-color:' + info.color + '">' +
        '<div class="mk-strip" style="background:' + info.color + '"></div>' +
        '<div class="mk-name"><span style="color:' + info.color + '">' + info.name + '</span> → ' +
        '<span style="color:' + next.color + '">' + next.name + '</span></div>' +
        '<div class="mk-sub">Есть скинов: <b>' + n + '</b> / 10</div>' +
        '<div class="mk-row"><button class="btn small' + (ready ? ' primary' : '') + '" data-act="craft" data-rar="' + rarId + '"' + (ready ? '' : ' disabled') + '>' +
        'СКРАФТИТЬ 10</button></div>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function craft(rarity) {
    if (CRAFTABLE.indexOf(rarity) < 0) return;
    const pool = craftPool(rarity);
    if (pool.length < 10) { denied(); return; }
    const next = Skins.RARITY_ORDER[Skins.RARITY_ORDER.indexOf(rarity) + 1];
    if (!next) return;
    const used = pool.slice(0, 10);
    used.forEach(function (it) { Profile.removeSkin(it.iid); });
    const def = Skins.randomDefOfRarity(next);
    const item = Profile.addSkin(def.id, 0);
    if (window.Snd) Snd.buy();
    toast('Крафт: ' + def.name);
    render();
    return item;
  }

  // ---------- общая отрисовка ----------
  function render() {
    const m = Profile.market();
    executePlayerOrders();
    const fish = $('mkFish'); if (fish) fish.textContent = Profile.fish();
    const coins = $('mkCoins'); if (coins) coins.textContent = Profile.coins();
    const tabs = $('mkTabs');
    if (tabs) {
      const btns = tabs.querySelectorAll('button[data-tab]');
      for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-tab') === tab);
    }
    const body = $('mkBody');
    if (!body) return;
    if (tab === 'inv') body.innerHTML = renderInvTab();
    else if (tab === 'cont') body.innerHTML = renderContTab();
    else if (tab === 'craft') body.innerHTML = renderCraftTab();
    else body.innerHTML = renderMarketTab();
    refreshTimers();
  }

  function refreshTimers() {
    const els = document.querySelectorAll('[data-lot-end]');
    const now = Date.now();
    for (let i = 0; i < els.length; i++) {
      const t = parseInt(els[i].getAttribute('data-lot-end'), 10) || 0;
      els[i].textContent = Math.max(0, Math.ceil((t - now) / 1000)) + ' с';
    }
  }

  function settle() {
    const done = Profile.settleListings(Date.now());
    if (done.length) {
      let sum = 0;
      done.forEach(function (d) { sum += d.net; });
      if (window.Snd) Snd.buy();
      toast('Лот продан · +' + sum + ' рыб. (после комиссии 20%)');
      if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
    }
    return done.length;
  }

  function tick() {
    if ($('market').classList.contains('hidden')) return;
    let needRender = false;
    if (settle()) needRender = true;
    const m = Profile.market();
    if (m.nextRefresh <= Date.now()) {
      ensureMarketData();
      needRender = true;
    }
    if (executePlayerOrders()) needRender = true;
    if (needRender) render();
    else refreshTimers();
  }

  function open(t, from) {
    if (t) tab = t;
    origin = from || 'menu';
    Profile.settleListings(Date.now());
    ensureMarketData();
    executePlayerOrders();
    const src = $(origin);
    if (src) src.classList.add('hidden');
    $('menu').classList.add('hidden');
    $('profile').classList.add('hidden');
    $('market').classList.remove('hidden');
    render();
    if (!tickTimer) tickTimer = setInterval(tick, 1000);
  }

  function close() {
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    $('market').classList.add('hidden');
    const back = $(origin);
    if (back) back.classList.remove('hidden');
    if (origin === 'profile' && window.Game && Game._renderProfileScreen) Game._renderProfileScreen();
    if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
  }

  // ---------- события ----------
  function onInput(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const form = t.getAttribute('data-form');
    if (form === 'buyDef') {
      const d = Skins.defById(t.value);
      if (!d) return;
      buyDraft.defId = d.id;
      if (!d.canStatTrak) buyDraft.st = 0;
      buyDraft.price = Skins.price(d.id, buyDraft.st);
      render();
    } else if (form === 'buySt') {
      buyDraft.st = t.checked ? 1 : 0;
      buyDraft.price = Skins.price(buyDraft.defId, buyDraft.st);
      render();
    } else if (form === 'buyPrice') {
      buyDraft.price = Math.max(1, parseInt(t.value, 10) || 1);
    }
  }

  function onClick(e) {
    const btn = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn) return;
    if (window.Snd) Snd.resume();
    const act = btn.getAttribute('data-act');
    const iid = btn.getAttribute('data-iid');
    const item = iid ? Profile.findSkin(iid) : null;
    if (window.Snd && Snd.ui && act !== 'buy' && act !== 'open-cont') Snd.ui();

    if (act === 'buy') { buyListing(btn.getAttribute('data-id')); return; }
    if (act === 'tab') { tab = btn.getAttribute('data-tab') || 'market'; render(); return; }
    if (act === 'open-cont') { openContainer(btn.getAttribute('data-id')); return; }
    if (act === 'craft') { craft(btn.getAttribute('data-rar')); return; }
    if (act === 'exchange') {
      if (Profile.exchangeFishToCoins()) {
        if (window.Snd) Snd.buy();
        toast('Обмен: 10 рыбок → 100 монеток');
        if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
        render();
      } else {
        denied();
        toast('Не хватает рыбок для обмена (нужно 10)', true);
      }
      return;
    }
    if (act === 'order') {
      if (buyDraft.defId === null) return;
      const price = Math.max(1, Math.round(buyDraft.price));
      const o = Profile.placeBuyOrder(buyDraft.defId, buyDraft.st, price);
      if (!o) {
        denied();
        toast('Не хватает рыбок: запрос стоит ' + price + ' рыб.', true);
        return;
      }
      toast('Запрос создан: ' + Skins.defById(o.def).name + ' · ' + o.price + ' рыб.');
      render();
      return;
    }
    if (act === 'cancel-order') {
      const o = Profile.cancelBuyOrder(btn.getAttribute('data-id'));
      if (o) toast('Запрос снят · возвращено ' + o.price + ' рыб.');
      render();
      return;
    }

    if (!item) return;
    const def = Skins.defById(item.def);
    if (!def) return;

    if (act === 'equip') {
      if (Profile.equipSkin(item.iid)) {
        if (window.Game && Game._buildViewmodel && window.Game.me && Game.state === 'play') Game._buildViewmodel();
        if (window.Snd) Snd.ui();
        toast('Надето: ' + def.name);
        render();
      }
      return;
    }
    if (act === 'unequip') {
      Profile.unequipSkin(def.weapon);
      if (window.Game && Game._buildViewmodel && window.Game.me && Game.state === 'play') Game._buildViewmodel();
      render();
      return;
    }
    if (act === 'price-' || act === 'price+') {
      if (Profile.isListed(item.iid)) return;
      const base = Profile.itemPrice(item);
      const step = Math.max(1, Math.round(base * 0.05));
      let p = draftPriceFor(item);
      p += act === 'price+' ? step : -step;
      p = Math.max(1, Math.min(Math.round(base * 3), Math.round(p)));
      drafts[item.iid] = p;
      render();
      return;
    }
    if (act === 'list') {
      if (Profile.isListed(item.iid)) return;
      listItem(item);
      return;
    }
    if (act === 'sell-order') {
      if (Profile.isListed(item.iid) || item.locked) return;
      const m = Profile.market();
      let order = null;
      const oid = btn.getAttribute('data-oid');
      for (let i = 0; i < m.orders.length; i++) if (m.orders[i].id === oid) { order = m.orders[i]; break; }
      if (!order) { denied(); toast('Запрос уже неактуален', true); render(); return; }
      sellToOrder(item, order);
      return;
    }
    if (act === 'cancel') {
      Profile.cancelListing(btn.getAttribute('data-id'));
      render();
      return;
    }
  }

  function init() {
    const body = $('mkBody');
    if (body) {
      body.addEventListener('click', onClick);
      body.addEventListener('change', onInput);
      body.addEventListener('input', onInput);
    }
    const tabs = $('mkTabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        const b = e.target.closest ? e.target.closest('button[data-tab]') : null;
        if (!b) return;
        if (window.Snd) { Snd.resume(); Snd.ui(); }
        tab = b.getAttribute('data-tab') || 'market';
        render();
      });
    }
    const bm = $('btnMarket');
    if (bm) bm.addEventListener('click', function () { if (window.Snd) { Snd.resume(); Snd.ui(); } open('market', 'menu'); });
    const bpm = $('btnProfileMarket');
    if (bpm) bpm.addEventListener('click', function () { if (window.Snd) { Snd.resume(); Snd.ui(); } open('market', 'profile'); });
    const exch = $('btnExchange');
    if (exch) exch.addEventListener('click', function () {
      if (window.Snd) { Snd.resume(); Snd.ui(); }
      if (Profile.exchangeFishToCoins()) {
        if (window.Snd) Snd.buy();
        toast('Обмен: 10 рыбок → 100 монеток');
        if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
        render();
      } else {
        toast('Не хватает рыбок для обмена (нужно 10)', true);
      }
    });
    const back = $('btnMarketBack');
    if (back) back.addEventListener('click', function () { if (window.Snd) Snd.ui(); close(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return {
    open: open, close: close, render: render,
    buyListing: buyListing, openContainer: openContainer, craft: craft,
    listItem: listItem, sellToOrder: sellToOrder, bestOrderFor: bestOrderFor,
    ensureMarketData: ensureMarketData, executePlayerOrders: executePlayerOrders,
    _debugState: function () { return { tab: tab, drafts: drafts, buyDraft: buyDraft, craftRarity: craftRarity }; }
  };
})();
