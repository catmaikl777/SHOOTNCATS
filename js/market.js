/* ============================================================
   SHOOT'N'CATS — рынок скинов: витрина, инвентарь, кейс
   Валюта — рыбки. Лоты «других игроков» и продажи локальные.
   ============================================================ */
window.Market = (function () {
  'use strict';

  const LIST_COUNT = 10;
  const LIST_TTL = 3 * 60 * 1000;       // витрина обновляется раз в 3 минуты
  const SELL_MIN_T = 30000;
  const SELL_MAX_T = 90000;
  const QUICK_SELL = 0.7;

  let tab = 'market';
  let origin = 'menu';
  let tickTimer = null;
  let lastCase = null;
  const drafts = {};

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function toast(text, bad) {
    const el = $('mkToast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.classList.toggle('bad', !!bad);
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.add('hidden'); }, 2600);
  }

  function denied() {
    if (window.Snd && Snd.deny) Snd.deny();
  }

  // ---------- витрина ----------
  function randListingPrice(defId, wear) {
    const base = Skins.price(defId, wear);
    return Math.max(1, Math.round(base * (0.85 + Math.random() * 0.35)));
  }

  function makeListing() {
    const r = Skins.pickRarity();
    const def = Skins.randomDefOfRarity(r);
    const wear = Skins.rollWear();
    return {
      id: Profile.nextLotId('l'),
      def: def.id,
      wear: wear,
      price: randListingPrice(def.id, wear)
    };
  }

  function ensureListings() {
    const m = Profile.market();
    const now = Date.now();
    let changed = false;
    if (!m.listings.length || m.nextRefresh <= now) {
      const keep = m.listings.slice(0, Math.min(3, m.listings.length));
      const out = keep.filter(function (l) { return Skins.defById(l.def); });
      while (out.length < LIST_COUNT) out.push(makeListing());
      // перемешаем, чтобы старые лоты не всегда были сверху
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = out[i]; out[i] = out[j]; out[j] = t;
      }
      m.listings = out;
      m.nextRefresh = now + LIST_TTL;
      changed = true;
    }
    const clean = m.listings.filter(function (l) { return Skins.defById(l.def); });
    while (clean.length < LIST_COUNT) { clean.push(makeListing()); changed = true; }
    if (clean.length !== m.listings.length) { m.listings = clean; changed = true; }
    if (changed) Profile.save();
  }

  // ---------- покупка ----------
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
    Profile.addSkin(l.def, l.wear);
    Profile.save();
    if (window.Snd) Snd.buy();
    toast('Куплено: ' + def.name + ' · −' + l.price + ' рыб.');
    render();
  }

  // ---------- инвентарь ----------
  function itemCardHtml(item) {
    const def = Skins.defById(item.def);
    if (!def) return '';
    const rar = Skins.rarityInfo(def.rarity);
    const wear = Skins.wearById(item.wear);
    const base = Profile.itemPrice(item);
    if (drafts[item.iid] === undefined) drafts[item.iid] = base;
    const draft = Math.max(1, Math.round(drafts[item.iid]));
    const equipped = Profile.data.equipped[def.weapon] === item.iid;
    const lot = Profile.mineFor(item.iid);
    const quick = Math.max(1, Math.round(base * QUICK_SELL));
    let actions = '';
    if (lot) {
      actions =
        '<div class="mk-lotline">ЛОТ НА РЫНКЕ · ' +
        '<span data-lot-end="' + lot.endT + '">' + Math.max(0, Math.ceil((lot.endT - Date.now()) / 1000)) + ' с</span></div>' +
        '<div class="mk-row"><span class="mk-price">' + lot.price + ' рыб.</span>' +
        '<button class="btn small" data-act="cancel" data-id="' + lot.id + '">СНЯТЬ ЛОТ</button></div>';
    } else {
      actions =
        '<div class="mk-row">' +
        (equipped
          ? '<button class="btn small" data-act="unequip" data-iid="' + item.iid + '">СНЯТЬ СКИН</button>'
          : '<button class="btn small primary" data-act="equip" data-iid="' + item.iid + '">ЭКИПИРОВАТЬ</button>') +
        '</div>' +
        '<div class="mk-row mk-sell">' +
        '<button class="btn small" data-act="price-" data-iid="' + item.iid + '">−5%</button>' +
        '<span class="mk-price">' + draft + ' рыб.</span>' +
        '<button class="btn small" data-act="price+" data-iid="' + item.iid + '">+5%</button>' +
        '</div>' +
        '<div class="mk-row">' +
        '<button class="btn small" data-act="list" data-iid="' + item.iid + '">ВЫСТАВИТЬ ЛОТ</button>' +
        '<button class="btn small" data-act="quick" data-iid="' + item.iid + '">БЫСТРО · ' + quick + '</button>' +
        '</div>';
    }
    return '<div class="mk-item" style="border-color:' + rar.color + '">' +
      '<div class="mk-strip" style="background:' + rar.color + '"></div>' +
      '<div class="mk-name">' + esc(def.name) + '</div>' +
      '<div class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · ' + esc(wear.name) + '</div>' +
      '<div class="mk-sub">Рыночная цена: <b>' + base + '</b> рыб.</div>' +
      actions +
      '</div>';
  }

  function renderInvTab() {
    const inv = Profile.invList();
    if (!inv.length) {
      return '<p class="mk-hint">Инвентарь пуст. Купи скин на вкладке «РЫНОК» или открой «РЫБНЫЙ ЯЩИК».</p>' +
        '<div class="btn-row"><button class="btn small primary" data-act="tab" data-tab="market">НА РЫНОК</button>' +
        '<button class="btn small" data-act="tab" data-tab="case">ОТКРЫТЬ КЕЙС</button></div>';
    }
    let html = '<p class="mk-hint">Продажа: «БЫСТРО» даёт 70% цены сразу, лот продаётся 30–90 секунд по выбранной цене.</p><div class="mk-grid">';
    const items = inv.slice().sort(function (a, b) {
      const da = Skins.defById(a.def), db = Skins.defById(b.def);
      const oa = da ? Skins.rarityInfo(da.rarity).order : 0;
      const ob = db ? Skins.rarityInfo(db.rarity).order : 0;
      return ob - oa;
    });
    items.forEach(function (it) { html += itemCardHtml(it); });
    html += '</div>';
    return html;
  }

  // ---------- кейс ----------
  function renderCaseTab() {
    let html = '';
    if (lastCase) {
      const def = Skins.defById(lastCase.def);
      const rar = Skins.rarityInfo(def.rarity);
      const wear = Skins.wearById(lastCase.wear);
      html += '<div class="mk-case-res" style="border-color:' + rar.color + '">' +
        '<span class="mk-sub">ИЗ ЯЩИКА ВЫПАЛО</span>' +
        '<b>' + esc(def.name) + '</b>' +
        '<span class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · ' + esc(wear.name) + '</span>' +
        '</div>';
    }
    const chances = Skins.CASE_TABLE.slice().reverse().map(function (r) {
      const info = Skins.rarityInfo(r[0]);
      return '<span style="color:' + info.color + '">' + info.name + ' ' + Math.round(r[1] * 1000) / 10 + '%</span>';
    }).join(' · ');
    html += '<div class="mk-case">' +
      '<h3>РЫБНЫЙ ЯЩИК</h3>' +
      '<p class="mk-hint">Случайный скин на любой ствол. Износ выпадает случайно.</p>' +
      '<p class="mk-chances">' + chances + '</p>' +
      '<div class="btn-row"><button class="btn primary" data-act="case">ОТКРЫТЬ · ' + Skins.CASE_PRICE + ' рыб.</button></div>' +
      '</div>';
    return html;
  }

  function openCase() {
    if (Profile.fish() < Skins.CASE_PRICE || !Profile.spendFish(Skins.CASE_PRICE)) {
      denied();
      toast('Не хватает рыбок: кейс стоит ' + Skins.CASE_PRICE + ' рыб.', true);
      return;
    }
    const roll = Skins.rollCase();
    const item = Profile.addSkin(roll.defId, roll.wear);
    lastCase = { def: roll.defId, wear: roll.wear };
    const def = Skins.defById(roll.defId);
    if (window.Snd) Snd.buy();
    toast('Из ящика: ' + def.name);
    render();
  }

  // ---------- отрисовка ----------
  function renderMarketTab() {
    const m = Profile.market();
    let html = '<p class="mk-hint">Лоты других игроков. Витрина обновляется сама; купленный скин попадёт в инвентарь.</p><div class="mk-grid">';
    m.listings.forEach(function (l) {
      const def = Skins.defById(l.def);
      if (!def) return;
      const rar = Skins.rarityInfo(def.rarity);
      const wear = Skins.wearById(l.wear);
      const poor = Profile.fish() < l.price;
      html += '<div class="mk-item' + (poor ? ' poor' : '') + '" style="border-color:' + rar.color + '">' +
        '<div class="mk-strip" style="background:' + rar.color + '"></div>' +
        '<div class="mk-name">' + esc(def.name) + '</div>' +
        '<div class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · ' + esc(wear.name) + '</div>' +
        '<div class="mk-row"><span class="mk-price">' + l.price + ' рыб.</span>' +
        '<button class="btn small primary" data-act="buy" data-id="' + l.id + '">КУПИТЬ</button></div>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function render() {
    const fish = $('mkFish');
    if (fish) fish.textContent = Profile.fish();
    const tabs = $('mkTabs');
    if (tabs) {
      const btns = tabs.querySelectorAll('button[data-tab]');
      for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-tab') === tab);
    }
    const body = $('mkBody');
    if (!body) return;
    if (tab === 'inv') body.innerHTML = renderInvTab();
    else if (tab === 'case') body.innerHTML = renderCaseTab();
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
      done.forEach(function (d) { sum += d.lot.price; });
      if (window.Snd) Snd.buy();
      toast('Лот продан · +' + sum + ' рыб.');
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
      ensureListings();
      needRender = true;
    }
    if (needRender) render();
    else refreshTimers();
  }

  function open(t, from) {
    if (t) tab = t;
    origin = from || 'menu';
    Profile.settleListings(Date.now());
    ensureListings();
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

  function onClick(e) {
    const btn = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn) return;
    if (window.Snd) { Snd.resume(); }
    const act = btn.getAttribute('data-act');
    const iid = btn.getAttribute('data-iid');
    const item = iid ? Profile.findSkin(iid) : null;
    if (window.Snd && Snd.ui) Snd.ui();

    if (act === 'buy') { buyListing(btn.getAttribute('data-id')); return; }
    if (act === 'tab') { tab = btn.getAttribute('data-tab') || 'market'; render(); return; }
    if (act === 'case') { openCase(); return; }

    if (!item) return;
    const def = Skins.defById(item.def);
    if (!def) return;

    if (act === 'equip') {
      if (Profile.equipSkin(item.iid)) {
        if (window.Game && Game._buildViewmodel && window.Game.me && Game.state === 'play') Game._buildViewmodel();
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
      const base = Profile.itemPrice(item);
      const step = Math.max(1, Math.round(base * 0.05));
      let p = drafts[item.iid] === undefined ? base : drafts[item.iid];
      p += act === 'price+' ? step : -step;
      p = Math.max(1, Math.min(Math.round(base * 3), Math.round(p)));
      drafts[item.iid] = p;
      render();
      return;
    }
    if (act === 'quick') {
      if (Profile.isListed(item.iid)) return;
      const gain = Math.max(1, Math.round(Profile.itemPrice(item) * QUICK_SELL));
      if (!Profile.removeSkin(item.iid)) return;
      Profile.addFish(gain);
      delete drafts[item.iid];
      if (window.Snd) Snd.buy();
      toast('Продано: ' + def.name + ' · +' + gain + ' рыб.');
      if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      render();
      return;
    }
    if (act === 'list') {
      if (Profile.isListed(item.iid)) return;
      const price = Math.max(1, Math.round(drafts[item.iid] === undefined ? Profile.itemPrice(item) : drafts[item.iid]));
      const dur = SELL_MIN_T + Math.random() * (SELL_MAX_T - SELL_MIN_T);
      if (!Profile.listSkin(item.iid, price, Date.now() + dur)) { denied(); return; }
      toast('Лот выставлен: ' + def.name + ' · ' + price + ' рыб.');
      render();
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
    if (body) body.addEventListener('click', onClick);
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
    const back = $('btnMarketBack');
    if (back) back.addEventListener('click', function () { if (window.Snd) Snd.ui(); close(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return { open: open, close: close, render: render, refresh: render };
})();
