/* ============================================================
   SHOOT'N'CATS — общий рынок на Firebase Realtime Database.
   Один аккаунт на игрока (номер хранится в localStorage), общий
   список лотов, выставление/снятие/покупка — атомарной
   транзакцией над корнем /market (optimistic concurrency).
   Три вкладки: Магазин · Мои лоты · Инвентарь.
   ============================================================ */
window.Market = (function () {
  'use strict';

  const UID_KEY = 'dustyard.market.uid.v1';
  const MAX_PRICE = 1000000;
  const STALE = '__stale__';

  let tab = 'shop';
  let origin = 'menu';
  let uid = null;
  let db = null;
  let online = false;
  let connecting = false;
  let connectPromise = null;
  let busy = false;
  let listenerAttached = false;
  let marketRef = null;
  let marketData = { users: {}, listings: {}, receipts: {} };
  let lastAccSig = '';
  let revCache = {};
  let priceIid = null;
  let lastErr = '';
  let invSection = 'skins';
  let flt = { shop: { q: '', w: 'all' }, my: { q: '', w: 'all' }, inv: { q: '', w: 'all' } };
  const WGROUPS = [
    { id: 'all', name: 'ВСЕ' },
    { id: 'pistol', name: 'ПИСТОЛЕТЫ', list: ['pistol', 'groza', 'whirlwind', 'hornet'] },
    { id: 'rifle', name: 'АВТОМАТЫ', list: ['smg', 'ak', 'lynx', 'harpoon'] },
    { id: 'lmg', name: 'ПУЛЕМЁТЫ', list: ['scythe', 'moloch'] },
    { id: 'sniper', name: 'СНАЙПЕРКИ', list: ['needle'] },
    { id: 'shotgun', name: 'ДРОБОВИКИ', list: ['shotgun'] },
    { id: 'heavy', name: 'ТЯЖЁЛОЕ', list: ['bazooka'] },
    { id: 'knife', name: 'НОЖИ', list: ['knife', 'claws', 'karambit', 'butterfly'] }
  ];
  let caseBusy = false;
  let caseAnim = null;
  let crOpenCase = null;

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function playerName() {
    const inp = $('nameInput');
    const n = inp ? String(inp.value || '').trim().slice(0, 12) : '';
    return n || 'КОТ';
  }

  function toast(text, bad) {
    const el = $('mkToast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.classList.toggle('bad', !!bad);
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.add('hidden'); }, 3200);
  }

  function denied() {
    if (window.Snd && Snd.deny) Snd.deny();
  }
  function ui() {
    if (window.Snd && Snd.ui) Snd.ui();
  }
  function isOpen() {
    const m = $('market');
    return !!(m && !m.classList.contains('hidden'));
  }

  // ============================================================
  //  ДАННЫЕ
  // ============================================================
  function normMarket(raw) {
    const m = raw && typeof raw === 'object' ? raw : {};
    return {
      users: m.users && typeof m.users === 'object' ? m.users : {},
      listings: m.listings && typeof m.listings === 'object' ? m.listings : {},
      receipts: m.receipts && typeof m.receipts === 'object' ? m.receipts : {}
    };
  }

  function cleanItem(it) {
    if (!it || typeof it !== 'object') return null;
    const d = window.Skins && Skins.defById(it.def);
    if (!d) return null;
    return {
      iid: String(it.iid || ''),
      def: d.id,
      st: (it.st && d.canStatTrak) ? 1 : 0,
      kills: Math.max(0, Math.floor(it.kills || 0)),
      locked: !!it.locked
    };
  }

  function accountInvToList(inv) {
    const out = [];
    if (!inv || typeof inv !== 'object') return out;
    Object.keys(inv).forEach(function (k) {
      const c = cleanItem(inv[k]);
      if (c && c.iid) out.push(c);
    });
    return out;
  }

  function buildAccount(id) {
    const inv = {};
    Profile.invList().forEach(function (it) {
      const c = cleanItem(it);
      if (c && c.iid) inv[c.iid] = c;
    });
    return { pid: id, name: playerName(), fish: Profile.fish(), inv: inv, rev: 0 };
  }

  function newLotId() {
    return uid + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function newBuyerIid(inv) {
    let iid = '';
    do {
      iid = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    } while (inv && inv[iid]);
    return iid;
  }

  function uidNum() {
    if (!uid) return '—';
    if (/^u\d{8}$/.test(uid)) return uid.slice(1);
    return uid.length > 12 ? uid.slice(0, 8) + '…' : uid;
  }

  // ID аккаунта: Firebase Auth uid (28+ символов) или гостевой u12345678
  function validUid(id) {
    return /^u\d{8}$/.test(String(id || '')) || /^[A-Za-z0-9_-]{20,64}$/.test(String(id || ''));
  }

  // ============================================================
  //  FIREBASE / АККАУНТ
  // ============================================================
  function resolveUid() {
    if (window.Auth && Auth.uid) {
      uid = Auth.uid;
      return Promise.resolve();
    }
    let saved = null;
    try { saved = localStorage.getItem(UID_KEY); } catch (e) { }
    if (saved && /^u\d{8}$/.test(saved)) {
      uid = saved;
      return Promise.resolve();
    }
    let attempts = 0;
    function pick() {
      attempts++;
      if (attempts > 20) return Promise.reject(new Error('Не удалось получить номер игрока'));
      const cand = 'u' + Math.floor(10000000 + Math.random() * 90000000);
      // сохраняем ID сразу, до асинхронной проверки занятости: Social.initUid
      // стартует параллельно и должен увидеть тот же uNNNNNNNN
      uid = cand;
      try { localStorage.setItem(UID_KEY, uid); } catch (e) { }
      return db.ref('market/users/' + cand).once('value').then(function (snap) {
        if (snap.exists()) return pick();
      });
    }
    return pick();
  }

  function ownListedSet() {
    const ids = {};
    const ls = marketData && marketData.listings || {};
    Object.keys(ls).forEach(function (k) {
      const l = ls[k];
      if (l && l.seller === uid && l.item && l.item.iid) ids[l.item.iid] = 1;
    });
    return ids;
  }

  function applyOwnFromMarket(force) {
    if (!uid || !marketData || !marketData.users) return;
    const acc = marketData.users[uid];
    if (!acc) return;
    const serverList = accountInvToList(acc.inv);
    const serverIds = {};
    serverList.forEach(function (x) { serverIds[x.iid] = 1; });
    const ownListed = ownListedSet();
    // сохраняем локальные предметы, которых ещё нет в аккаунте (скины из кейсов,
    // офлайн-награды): иначе любой снимок рынка затирал бы их из инвентаря.
    // Предметы, уже выставленные нами на продажу, не сохраняем.
    const extras = [];
    const localOnly = Profile.localOnlyItems ? Profile.localOnlyItems() : [];
    localOnly.forEach(function (it) {
      const c = cleanItem(it);
      if (!c || !c.iid || serverIds[c.iid] || ownListed[c.iid]) return;
      serverIds[c.iid] = 1;
      extras.push(c);
    });
    const list = serverList.concat(extras);
    const sig = (acc.fish | 0) + '|' + list.map(function (x) {
      return x.iid + ':' + x.def + ':' + x.st + ':' + x.kills + ':' + (x.locked ? 1 : 0);
    }).join(';');
    if (!force && sig === lastAccSig) return;
    lastAccSig = sig;
    Profile.applyAccount(acc.fish, serverList, acc.fish, extras);
    if (typeof acc.rev === 'number') revCache[uid] = acc.rev;
    if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
  }

  // ---- фоновая досинхронизация локальных скинов в аккаунт рынка ----
  let invSyncT = null;
  function scheduleInventorySync(delay) {
    if (!online || !db || !uid) return;
    if (invSyncT) clearTimeout(invSyncT);
    invSyncT = setTimeout(function () { invSyncT = null; runInventorySync(); }, delay === undefined ? 350 : delay);
  }

  function runInventorySync() {
    if (!online || !db || !uid) return;
    if (busy) { scheduleInventorySync(500); return; }
    const locals = Profile.localOnlyItems ? Profile.localOnlyItems() : [];
    if (!locals.length) return;
    const ownListed = ownListedSet();
    const pending = [];
    const seen = {};
    locals.forEach(function (it) {
      const c = cleanItem(it);
      if (!c || !c.iid || seen[c.iid] || ownListed[c.iid]) return;
      seen[c.iid] = 1;
      pending.push(c);
    });
    if (!pending.length) return;
    busy = true;
    lastErr = '';
    db.ref('market/users/' + uid).once('value').then(function (snap) {
      const user = snap.val();
      if (!user) return { ok: false, mark: false };
      if (!user.inv) user.inv = {};
      let changed = false;
      pending.forEach(function (c) {
        if (!user.inv[c.iid]) { user.inv[c.iid] = c; changed = true; }
      });
      if (!changed) return { ok: true, mark: true };
      user.rev = (user.rev || 0) + 1;
      return db.ref('market/users/' + uid).set(user).then(function () {
        if (!marketData.users) marketData.users = {};
        marketData.users[uid] = user;
        if (typeof user.rev === 'number') revCache[uid] = user.rev;
        lastAccSig = '';
        return { ok: true, mark: true };
      });
    }).then(function (res) {
      busy = false;
      if (res && res.mark) {
        pending.forEach(function (c) { Profile.markSynced(c.iid); });
        if (isOpen()) render();
        if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      }
    }).catch(function () {
      busy = false;
    });
  }

  function onMarketSnap(snap) {
    marketData = normMarket(snap.val());
    const own = uid && marketData.users[uid];
    if (own && typeof own.rev === 'number') revCache[uid] = own.rev;
    if (busy) return;
    applyOwnFromMarket(false);
    if (isOpen()) render();
  }

  function attachListener() {
    if (listenerAttached || !db) return;
    listenerAttached = true;
    marketRef = db.ref('market');
    marketRef.on('value', onMarketSnap, function () {
      online = false;
      listenerAttached = false;
      if (isOpen()) render();
    });
  }

  function detachListener() {
    if (marketRef) {
      try { marketRef.off(); } catch (e) { }
      marketRef = null;
    }
    listenerAttached = false;
  }

  function ensureOnline() {
    if (online) {
      if (isOpen()) attachListener();
      return Promise.resolve(true);
    }
    if (connecting && connectPromise) return connectPromise;
    connecting = true;
    lastErr = '';
    if (isOpen()) render();
    connectPromise = Promise.resolve(window.Auth && Auth.whenReady ? Auth.whenReady() : null)
      .then(function () { return NetFB.ensureDb(); })
      .then(function (database) {
      db = database;
      return resolveUid();
    }).then(function () {
      return db.ref('market/users/' + uid).once('value');
    }).then(function (snap) {
      if (snap.exists()) {
        const acc = snap.val();
        if (typeof acc.rev === 'number') revCache[uid] = acc.rev;
        return { isNew: false, acc: acc };
      }
      return db.ref('market/users/' + uid).set(buildAccount(uid)).then(function () {
        revCache[uid] = 0;
        return { isNew: true, acc: null };
      });
    }).then(function (res) {
      if (!res || res.isNew) return null;
      // локальные рыбки, заработанные в матчах после прошлой синхронизации
      const delta = Profile.localFishDelta();
      if (!delta) return null;
      return db.ref('market/users/' + uid).once('value').then(function (snap) {
        const user = snap.val();
        if (!user) return null;
        user.fish = Math.max(0, Math.floor(user.fish || 0) + delta);
        user.rev = (user.rev || 0) + 1;
        return db.ref('market/users/' + uid).set(user).then(function () { return user; });
      });
    }).then(function () {
      return db.ref('market').once('value');
    }).then(function (snap) {
      marketData = normMarket(snap.val());
      const own = marketData.users[uid];
      if (own && typeof own.rev === 'number') revCache[uid] = own.rev;
      lastAccSig = '';
      applyOwnFromMarket(true);
      online = true;
      connecting = false;
      connectPromise = null;
      scheduleInventorySync(150);
      if (isOpen()) {
        attachListener();
        render();
      }
      if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      return true;
    }).catch(function () {
      online = false;
      connecting = false;
      connectPromise = null;
      if (isOpen()) render();
      return false;
    });
    return connectPromise;
  }

  function prepareEpoch() {
    if (Object.prototype.hasOwnProperty.call(revCache, uid)) return Promise.resolve(revCache[uid]);
    return db.ref('market/users/' + uid + '/rev').once('value').then(function (snap) {
      const v = snap.val();
      revCache[uid] = (typeof v === 'number') ? v : 0;
      return revCache[uid];
    });
  }

  // ============================================================
  //  АТОМАРНЫЕ ТРАНЗАКЦИИ
  // ============================================================
  function runTx(build) {
    if (!online || !db || !uid) return Promise.resolve({ ok: false, error: 'offline' });
    if (busy) return Promise.resolve({ ok: false, error: 'busy' });
    busy = true;
    lastErr = '';
    let txErr = '';
    return prepareEpoch().then(function (myRev) {
      // прогреваем локальный кэш, чтобы транзакция не получила null на первом шаге
      return db.ref('market').once('value').then(function () {
        // applyLocally=false: клиент не применяет транзакцию до подтверждения
        // сервером — при запрете правил иначе остаётся ложная локальная запись
        return db.ref('market').transaction(function (mkt) {
          txErr = '';
          if (mkt === null || mkt === undefined) {
            mkt = marketData ? {
              users: marketData.users || {},
              listings: marketData.listings || {},
              receipts: marketData.receipts || {}
            } : {};
          }
          if (!mkt.users) mkt.users = {};
          if (!mkt.listings) mkt.listings = {};
          if (!mkt.receipts) mkt.receipts = {};
          const root = { market: mkt };
          const out = build(root, mkt, myRev);
          if (!out || !out.ok) {
            txErr = (out && out.error) || 'Ошибка сделки';
            return; // abort: без локального применения
          }
          return mkt;
        }, undefined, false);
      });
    }).then(function (res) {
      busy = false;
      const mkt = res.snapshot.val();
      if (mkt) marketData = normMarket(mkt);
      const own = uid && marketData.users[uid];
      if (own && typeof own.rev === 'number') revCache[uid] = own.rev;
      lastAccSig = '';
      applyOwnFromMarket(true);
      if (!res.committed) {
        const err = txErr || 'Не удалось выполнить сделку';
        lastErr = err;
        if (isOpen()) render();
        return { ok: false, error: err === STALE ? 'Список обновился, попробуйте ещё раз' : err };
      }
      if (isOpen()) render();
      return { ok: true, value: res };
    }).catch(function () {
      busy = false;
      lastErr = 'network';
      if (isOpen()) render();
      return { ok: false, error: 'Нет связи с общим рынком' };
    });
  }

  function listItem(iid, price) {
    if (!online) {
      denied(); toast('Нет связи с общим рынком', true);
      return Promise.resolve({ ok: false, error: 'offline' });
    }
    const item = Profile.findSkin(iid);
    if (!item) { denied(); toast('Скин уже не в инвентаре', true); return Promise.resolve({ ok: false, error: 'no item' }); }
    if (item.locked) { denied(); toast('Этот скин нельзя продать', true); return Promise.resolve({ ok: false, error: 'locked' }); }
    price = parseInt(price, 10);
    if (!isFinite(price) || price < 1 || price > MAX_PRICE) {
      denied(); toast('Цена должна быть от 1 до ' + MAX_PRICE + ' рыбок', true);
      return Promise.resolve({ ok: false, error: 'price' });
    }
    const def = Skins.defById(item.def);
    const name = playerName();
    const lid = newLotId();
    const snap = cleanItem(item);
    const res = runTx(function (root, m, myRev) {
      const user = m.users[uid];
      if (!user) return { ok: false, error: 'Аккаунт не найден' };
      if ((user.rev || 0) !== myRev) return { ok: false, error: STALE };
      // скин мог быть только что выбит из кейса и ещё не успеть записаться
      // в аккаунт — берём его из локального инвентаря
      let it = (user.inv && user.inv[iid]) ? cleanItem(user.inv[iid]) : null;
      if (!it) {
        const local = Profile.findSkin(iid);
        if (local) it = cleanItem(local);
      }
      if (!it) return { ok: false, error: 'Скин уже не в инвентаре' };
      if (it.locked) return { ok: false, error: 'Этот скин нельзя продать' };
      for (const k in m.listings) {
        const l = m.listings[k];
        if (l && l.seller === uid && l.item && l.item.iid === iid) return { ok: false, error: 'Лот уже выставлен' };
      }
      if (user.inv) delete user.inv[iid];
      user.name = name;
      user.rev = (user.rev || 0) + 1;
      const itemSnap = { iid: it.iid, def: it.def, st: it.st, kills: it.kills, locked: false };
      const ts = Date.now();
      m.listings[lid] = {
        seller: uid, sellerName: name, sellerRev: user.rev,
        item: itemSnap, price: price, ts: ts
      };
      m.receipts[lid] = {
        buyer: uid, seller: uid, buyerRev: user.rev, sellerRev: user.rev,
        price: price, item: itemSnap, ts: ts
      };
      return { ok: true };
    });
    return res.then(function (r) {
      if (r.ok) {
        ui();
        toast('Лот выставлен: ' + (def ? def.name : snap.def) + ' · ' + price + ' рыб.');
      } else {
        denied();
        toast(r.error === 'offline' ? 'Нет связи с общим рынком' : r.error, true);
      }
      return r;
    });
  }

  function cancelItem(lid) {
    if (!online) {
      denied(); toast('Нет связи с общим рынком', true);
      return Promise.resolve({ ok: false, error: 'offline' });
    }
    let title = 'Скин';
    const res = runTx(function (root, m, myRev) {
      const listing = m.listings[lid];
      if (!listing) return { ok: false, error: 'Лот уже продан или снят' };
      if (listing.seller !== uid) return { ok: false, error: 'Это не ваш лот' };
      const user = m.users[uid];
      if (!user) return { ok: false, error: 'Аккаунт не найден' };
      if ((user.rev || 0) !== myRev) return { ok: false, error: STALE };
      const it = cleanItem(listing.item);
      if (!it) return { ok: false, error: 'Повреждённый лот' };
      const def = Skins.defById(it.def);
      title = def ? def.name + (it.st ? ' ★' : '') : it.def;
      it.locked = false;
      if (!user.inv) user.inv = {};
      let iid = it.iid;
      if (!iid || user.inv[iid]) iid = newBuyerIid(user.inv);
      it.iid = iid;
      user.inv[iid] = it;
      user.rev = (user.rev || 0) + 1;
      const oldItem = { iid: it.iid, def: it.def, st: it.st, kills: it.kills, locked: false };
      m.receipts[lid] = {
        buyer: uid, seller: uid, buyerRev: user.rev, sellerRev: listing.sellerRev,
        price: listing.price, item: oldItem, ts: Date.now()
      };
      delete m.listings[lid];
      return { ok: true };
    });
    return res.then(function (r) {
      if (r.ok) {
        cleanupReceipt(lid);
        ui();
        toast('Лот снят: ' + title + ' · скин возвращён в инвентарь');
      } else {
        denied();
        toast(r.error === 'offline' ? 'Нет связи с общим рынком' : r.error, true);
      }
      return r;
    });
  }

  function buyItem(lid) {
    if (!online) {
      denied(); toast('Нет связи с общим рынком', true);
      return Promise.resolve({ ok: false, error: 'offline' });
    }
    const known = marketData.listings[lid];
    if (!known) {
      denied(); toast('Лот уже продан или снят', true);
      return Promise.resolve({ ok: false, error: 'Лот уже продан или снят' });
    }
    if (known.seller === uid) {
      denied(); toast('Нельзя купить свой лот', true);
      return Promise.resolve({ ok: false, error: 'Нельзя купить свой лот' });
    }
    const price = Math.floor(known.price || 0);
    if (Profile.fish() < price) {
      denied(); toast('Не хватает рыбок: нужно ' + price + ' рыб.', true);
      return Promise.resolve({ ok: false, error: 'Не хватает рыбок' });
    }
    let bought = null;
    const res = runTx(function (root, m, myRev) {
      const listing = m.listings[lid];
      if (!listing) return { ok: false, error: 'Лот уже продан или снят' };
      if (listing.seller === uid) return { ok: false, error: 'Нельзя купить свой лот' };
      const buyer = m.users[uid];
      const seller = m.users[listing.seller];
      if (!buyer) return { ok: false, error: 'Аккаунт покупателя не найден' };
      if (!seller) return { ok: false, error: 'Аккаунт продавца не найден' };
      if ((buyer.rev || 0) !== myRev) return { ok: false, error: STALE };
      const p = Math.floor(listing.price || 0);
      if (p < 1) return { ok: false, error: 'Некорректная цена' };
      const dbgBuy = !!(window.Profile && Profile.isDebug && Profile.isDebug());
      if (!dbgBuy && (buyer.fish || 0) < p) return { ok: false, error: 'Не хватает рыбок' };
      const it = cleanItem(listing.item);
      if (!it) return { ok: false, error: 'Повреждённый лот' };
      if (!buyer.inv) buyer.inv = {};
      const newIid = newBuyerIid(buyer.inv);
      const boughtItem = { iid: newIid, def: it.def, st: it.st, kills: it.kills, locked: false };
      buyer.fish = Math.max(0, Math.floor(buyer.fish || 0) - p);
      buyer.inv[newIid] = boughtItem;
      buyer.rev = (buyer.rev || 0) + 1;
      seller.fish = Math.floor(seller.fish || 0) + p;
      seller.rev = (seller.rev || 0) + 1;
      m.receipts[lid] = {
        buyer: uid, seller: listing.seller, buyerRev: buyer.rev, sellerRev: listing.sellerRev,
        price: p, item: boughtItem, ts: Date.now()
      };
      delete m.listings[lid];
      const def = Skins.defById(it.def);
      bought = { def: def ? def.name : it.def, st: it.st, price: p, sellerName: listing.sellerName || 'ИГРОК' };
      return { ok: true };
    });
    return res.then(function (r) {
      if (r.ok) {
        cleanupReceipt(lid);
        if (window.Snd) Snd.buy();
        const b = bought || { def: 'Скин', price: price };
        toast('Куплено: ' + b.def + (b.st ? ' ★' : '') + ' · −' + b.price + ' рыб. у ' + (b.sellerName || 'игрока'));
        if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      } else {
        denied();
        toast(r.error === 'offline' ? 'Нет связи с общим рынком' : r.error, true);
      }
      return r;
    });
  }

  function cleanupReceipt(lid) {
    if (!db || !lid) return;
    try { db.ref('market/receipts/' + lid).remove().catch(function () { }); } catch (e) { }
  }

  // ============================================================
  //  ОТРИСОВКА
  // ============================================================
  function itemTitle(def, st) {
    return esc(def.name) + (st ? ' <span class="mk-star">★ ST</span>' : '');
  }

  function itemCardHead(def, st, extra) {
    const rar = Skins.rarityInfo(def.rarity);
    const img = Skins.previewDataUrl(def.id);
    return '<div class="mk-strip" style="background:' + rar.color + '"></div>' +
      '<div class="mk-preview" style="background-image:url(' + img + ');border-color:' + rar.color + '33">' +
      '<span class="mk-preview-kind">' + esc(Skins.weaponName(def.weapon)) + '</span>' +
      '<span class="mk-preview-style">' + esc(def.suffix) + '</span></div>' +
      '<div class="mk-name">' + itemTitle(def, st) + '</div>' +
      '<div class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> · ' + esc(def.collection) + '</div>' +
      (extra || '');
  }

  function sortedListings(all) {
    const arr = [];
    Object.keys(all || {}).forEach(function (id) {
      const l = all[id];
      if (l && l.item && l.id !== null) {
        const copy = l;
        copy._id = id;
        arr.push(copy);
      }
    });
    arr.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    return arr;
  }

  function weaponGroup(w) {
    for (let i = 1; i < WGROUPS.length; i++) {
      if (WGROUPS[i].list.indexOf(w) >= 0) return WGROUPS[i].id;
    }
    return 'all';
  }
  function passFilter(tabName, def) {
    const f = flt[tabName] || { q: '', w: 'all' };
    if (f.w !== 'all' && weaponGroup(def.weapon) !== f.w) return false;
    const q = String(f.q || '').trim().toLowerCase();
    if (q) {
      const hay = (def.name + ' ' + def.suffix + ' ' + def.collection + ' ' + (def.weaponName || '')).toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    return true;
  }
  function filterBar(tabName, shown, total) {
    const f = flt[tabName] || { q: '', w: 'all' };
    let html = '<div class="mk-filters">' +
      '<input id="mkSearch" class="mk-input mk-search" type="text" placeholder="ПОИСК ПО НАЗВАНИЮ…" autocomplete="off" spellcheck="false" value="' + esc(f.q) + '">' +
      '<div class="mk-fchips">';
    WGROUPS.forEach(function (g) {
      html += '<button class="chip' + (f.w === g.id ? ' on' : '') + '" data-act="fltw" data-w="' + g.id + '">' + g.name + '</button>';
    });
    html += '</div><div class="mk-count">ПОКАЗАНО ' + shown + ' ИЗ ' + total + '</div></div>';
    return html;
  }

  function renderDebugPanel() {
    if (!(window.Profile && Profile.isDebug && Profile.isDebug())) return '';
    const defs = (window.Skins && Skins.DEFS) ? Skins.DEFS : [];
    const owned = {};
    (Profile.invList ? Profile.invList() : []).forEach(function (it) { owned[it.def] = 1; });
    const missingAll = defs.filter(function (d) { return !owned[d.id]; });
    const missing = missingAll.filter(function (d) { return passFilter('inv', d); });
    let html = '<div class="mk-debug"><div class="mk-debug-head"><b>ДЕБАГ-РЕЖИМ</b>' +
      '<span>РЫБКИ ∞ · ЛЮБОЙ СКИН БЕСПЛАТНО</span>' +
      '<button class="btn small primary" data-act="dbgall">ВЫДАТЬ ВСЕ СКИНЫ' +
      (missingAll.length ? ' · ' + missingAll.length : '') + '</button></div>';
    if (!missingAll.length) {
      html += '<div class="mk-hint">Все скины уже в инвентаре — выбирайте и надевайте ниже.</div></div>';
      return html;
    }
    if (!missing.length) {
      html += '<div class="mk-hint">По фильтру недостающих скинов нет. Нажмите «ВЫДАТЬ ВСЕ СКИНЫ» или сбросьте фильтр.</div></div>';
      return html;
    }
    html += '<div class="mk-dbg-grid">';
    missing.forEach(function (d) {
      const rar = Skins.rarityInfo(d.rarity);
      const img = casePreview(d.id);
      html += '<button class="mk-dbg-item" data-act="dbgskin" data-def="' + esc(d.id) + '" style="border-color:' + rar.color + '" title="Взять бесплатно">' +
        '<span class="mk-dbg-img" style="background-image:url(' + img + ')"></span>' +
        '<span class="mk-dbg-name">' + esc(d.name) + '</span>' +
        '<span class="mk-dbg-sub" style="color:' + rar.color + '">' + rar.name + '</span></button>';
    });
    html += '</div></div>';
    return html;
  }

  function renderShopTab() {
    if (!online) {
      return '<p class="mk-hint">' + (connecting ? 'Подключение к общему рынку…' : 'Нет связи с общим рынком. Проверьте интернет — лоты появятся автоматически.') + '</p>';
    }
    const all = sortedListings(marketData.listings);
    const list = all.filter(function (l) { const def = Skins.defById(l.item.def); return def && passFilter('shop', def); });
    let html = filterBar('shop', list.length, all.length);
    html += '<p class="mk-hint">Общий рынок: лоты видят все игроки. Комиссии нет — продавец получает всю цену. Свои объявления серые, их можно снять.</p>';
    if (!all.length) {
      html += '<div class="mk-empty">Пока никто не выставил скины. Откройте «Инвентарь» → «Продать».</div>';
      return html;
    }
    if (!list.length) {
      html += '<div class="mk-empty">По фильтру ничего не нашлось. Сбросьте поиск или выберите «ВСЕ».</div>';
      return html;
    }
    html += '<div class="mk-grid">';
    list.forEach(function (l) {
      const def = Skins.defById(l.item.def);
      if (!def) return;
      const own = l.seller === uid;
      const poor = !own && Profile.fish() < (l.price || 0);
      const sellerNum = String(l.seller || '').replace(/^u/, '');
      let extra = '<div class="mk-sub">Продавец: <b>' + esc(l.sellerName || 'ИГРОК') + '</b>' +
        (sellerNum ? ' · ID ' + esc(sellerNum) : '') + '</div>';
      if (l.item.kills) extra += '<div class="mk-sub">Счётчик убийств: <b>' + (l.item.kills | 0) + '</b></div>';
      html += '<div class="mk-item' + (own ? ' own' : '') + (poor ? ' poor' : '') + '" style="border-color:' + Skins.rarityInfo(def.rarity).color + '">' +
        itemCardHead(def, l.item.st, extra) +
        '<div class="mk-row"><span class="mk-price">' + (l.price | 0) + ' рыб.</span>' +
        (own
          ? '<button class="btn small" data-act="cancel" data-id="' + esc(l._id) + '">СНЯТЬ</button>'
          : '<button class="btn small primary" data-act="buy" data-id="' + esc(l._id) + '">КУПИТЬ</button>') +
        '</div>' +
        (own ? '<div class="mk-ownmark">ВАШ ЛОТ</div>' : '') +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderMyLotsTab() {
    if (!online) {
      return '<p class="mk-hint">' + (connecting ? 'Подключение к общему рынку…' : 'Нет связи с общим рынком — список ваших лотов появится после подключения.') + '</p>';
    }
    const all = sortedListings(marketData.listings).filter(function (l) { return l.seller === uid; });
    const list = all.filter(function (l) { const def = Skins.defById(l.item.def); return def && passFilter('my', def); });
    let html = filterBar('my', list.length, all.length);
    html += '<p class="mk-hint">Только ваши активные объявления. Снятие возвращает скин в инвентарь.</p>';
    if (!all.length) {
      html += '<div class="mk-empty">У вас нет активных лотов. Выставить скин можно во вкладке «Инвентарь».</div>';
      return html;
    }
    if (!list.length) {
      html += '<div class="mk-empty">По фильтру ничего не нашлось. Сбросьте поиск или выберите «ВСЕ».</div>';
      return html;
    }
    html += '<div class="mk-grid">';
    list.forEach(function (l) {
      const def = Skins.defById(l.item.def);
      if (!def) return;
      const date = l.ts ? new Date(l.ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      html += '<div class="mk-item" style="border-color:' + Skins.rarityInfo(def.rarity).color + '">' +
        itemCardHead(def, l.item.st, '<div class="mk-sub">Выставлен: <b>' + esc(date) + '</b></div>' +
          (l.item.kills ? '<div class="mk-sub">Счётчик убийств: <b>' + (l.item.kills | 0) + '</b></div>' : '')) +
        '<div class="mk-row"><span class="mk-price">' + (l.price | 0) + ' рыб.</span>' +
        '<button class="btn small" data-act="cancel" data-id="' + esc(l._id) + '">СНЯТЬ</button></div>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function itemCardHtml(item) {
    const def = Skins.defById(item.def);
    if (!def) return '';
    const equipped = Profile.data.equipped[def.weapon] === item.iid;
    const eqRow = '<div class="mk-row">' +
      (equipped
        ? '<button class="btn small" data-act="unequip" data-iid="' + esc(item.iid) + '">СНЯТЬ СКИН</button>'
        : '<button class="btn small' + (item.locked ? '' : ' primary') + '" data-act="equip" data-iid="' + esc(item.iid) + '">ЭКИПИРОВАТЬ</button>') +
      '</div>';
    let sell;
    if (item.locked) {
      sell = '<div class="mk-locked">НЕ ДЛЯ ПРОДАЖИ</div>';
    } else {
      sell = '<div class="mk-row"><button class="btn small" data-act="sell" data-iid="' + esc(item.iid) + '"' + (online ? '' : ' disabled') + '>ПРОДАТЬ</button></div>';
    }
    const extra = (item.st ? '<div class="mk-sub">Счётчик убийств: <b>' + (item.kills || 0) + '</b></div>' : '') +
      '<div class="mk-sub">Ориентир цены: <b>' + Profile.itemPrice(item) + '</b> рыб.' + (item.st ? ' (StatTrak ×1.6)' : '') + '</div>';
    return '<div class="mk-item" style="border-color:' + Skins.rarityInfo(def.rarity).color + '">' +
      itemCardHead(def, item.st, extra) + eqRow + sell + '</div>';
  }

  // ============================================================
  //  КЕЙСЫ: ПОКУПКА, ОТКРЫТИЕ, РУЛЕТКА
  // ============================================================
  function casesMod() { return window.Cases || null; }

  function casePreview(defId) {
    if (window.Skins && Skins.previewDataUrl) {
      try { return Skins.previewDataUrl(defId); } catch (e) { }
    }
    return '';
  }

  function caseItemMini(item, opts) {
    const def = Skins.defById(item.def);
    if (!def) return '';
    const rar = Skins.rarityInfo(def.rarity);
    const img = casePreview(def.id);
    const w = (opts && opts.win) ? 1 : 0;
    return '<div class="cr-item' + (w ? ' win' : '') + '" data-rid="' + item.def + '">' +
      '<div class="cr-img" style="background-image:url(' + img + ');border-color:' + rar.color + '55"></div>' +
      '<div class="cr-item-name" style="color:' + rar.color + '">' + esc(def.name) + (item.st ? ' ★' : '') + '</div>' +
      '<div class="cr-item-sub">' + esc(rar.name) + '</div>' +
      '</div>';
  }

  function caseChanceText(c) {
    const kn = Math.round((c.knifeChance || 0) * 100);
    const st = Math.round((c.stChance || 0) * 100);
    const gw = c.gunWeights || {};
    const parts = [];
    ['common', 'uncommon', 'rare', 'epic', 'legendary', 'arcane', 'nameless'].forEach(function (r) {
      if (gw[r]) parts.push((r === 'common' ? 'обычные' : r === 'uncommon' ? 'необычные' : r === 'rare' ? 'редкие' : r === 'epic' ? 'эпические' : r === 'legendary' ? 'легендарные' : r === 'arcane' ? 'аркана' : 'безымянный') + ' ' + gw[r] + '%');
    });
    return 'Шанс ножа ' + kn + '% · StatTrak ' + st + '%<br>Оружие: ' + parts.join(' · ');
  }

  function renderCasesTab() {
    const C = casesMod();
    if (!C) return '<div class="mk-empty">Кейсы недоступны</div>';
    let html = '<p class="mk-hint">Купите кейс — он появится в «Инвентаре» во вкладке «КЕЙСЫ». Откройте его: стрелка остановится на выпавшем скине. Внутри пушки и ножи — НОЖ, КЛИНКИ, КЕРАМБИТ и БАБОЧКА.</p>';
    html += '<div class="mk-grid cases-grid">';
    C.CASES.forEach(function (c) {
      const own = Profile.caseCount ? Profile.caseCount(c.id) : 0;
      const poor = Profile.fish() < c.price;
      html += '<div class="mk-item case-card' + (poor ? ' poor' : '') + '" style="border-color:' + c.color + '">' +
        '<div class="mk-strip" style="background:' + c.color + '"></div>' +
        '<div class="case-thumb" style="--cc:' + c.accent + '">' +
        '<svg viewBox="0 0 100 62" aria-hidden="true"><rect x="8" y="22" width="84" height="32" rx="4" fill="rgba(0,0,0,.45)" stroke="' + c.color + '" stroke-width="2"/>' +
        '<path d="M8 24 L50 44 L92 24" fill="none" stroke="' + c.color + '" stroke-width="2"/>' +
        '<rect x="46" y="34" width="8" height="10" rx="2" fill="' + c.accent + '"/></svg>' +
        '<span class="case-tag">' + esc(c.tag) + '</span></div>' +
        '<div class="mk-name">' + esc(c.name) + '</div>' +
        '<div class="mk-sub">' + esc(c.desc) + '</div>' +
        '<div class="mk-sub mk-chance">' + caseChanceText(c) + '</div>' +
        (own ? '<div class="mk-sub">В инвентаре: <b>' + own + '</b></div>' : '') +
        '<div class="mk-row"><span class="mk-price">' + c.price + ' рыб.</span>' +
        '<button class="btn small' + (poor ? '' : ' primary') + '" data-act="buycase" data-case="' + c.id + '"' + (poor ? ' disabled' : '') + '>КУПИТЬ</button></div>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderCasesInv() {
    const C = casesMod();
    if (!C) return '<div class="mk-empty">Кейсы недоступны</div>';
    const owned = [];
    C.CASES.forEach(function (c) {
      const n = Profile.caseCount ? Profile.caseCount(c.id) : 0;
      if (n > 0) owned.push({ c: c, n: n });
    });
    if (!owned.length) {
      return '<div class="mk-empty">В инвентаре нет кейсов. Купите кейс во вкладке «КЕЙСЫ» в магазине.</div>';
    }
    let html = '<p class="mk-hint">Ваши кейсы. Нажмите «ОТКРЫТЬ» — рулетка остановится на выпавшем скине.</p>';
    html += '<div class="mk-grid cases-grid">';
    owned.forEach(function (o) {
      const c = o.c;
      html += '<div class="mk-item case-card" style="border-color:' + c.color + '">' +
        '<div class="mk-strip" style="background:' + c.color + '"></div>' +
        '<div class="case-thumb" style="--cc:' + c.accent + '">' +
        '<svg viewBox="0 0 100 62" aria-hidden="true"><rect x="8" y="22" width="84" height="32" rx="4" fill="rgba(0,0,0,.45)" stroke="' + c.color + '" stroke-width="2"/>' +
        '<path d="M8 24 L50 44 L92 24" fill="none" stroke="' + c.color + '" stroke-width="2"/>' +
        '<rect x="46" y="34" width="8" height="10" rx="2" fill="' + c.accent + '"/></svg></div>' +
        '<div class="mk-name">' + esc(c.name) + '</div>' +
        '<div class="mk-sub">Количество: <b>' + o.n + '</b></div>' +
        '<div class="mk-sub mk-chance">' + caseChanceText(c) + '</div>' +
        '<div class="mk-row"><span class="mk-price">×' + o.n + '</span>' +
        '<button class="btn small primary" data-act="opencase" data-case="' + c.id + '">ОТКРЫТЬ</button></div>' +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderInvTab() {
    let html = '';
    const sec = invSection === 'cases' ? 'cases' : 'skins';
    const casesN = (window.Cases && window.Cases.CASES || []).reduce(function (n, c) {
      return n + (Profile.caseCount ? Profile.caseCount(c.id) : 0);
    }, 0);
    html += '<div class="mk-subtabs chips">' +
      '<button class="chip' + (sec === 'skins' ? ' on' : '') + '" data-act="invsec" data-invsec="skins">СКИНЫ</button>' +
      '<button class="chip' + (sec === 'cases' ? ' on' : '') + '" data-act="invsec" data-invsec="cases">КЕЙСЫ' + (casesN ? ' · ' + casesN : '') + '</button>' +
      '</div>';
    if (sec === 'cases') {
      html += renderCasesInv();
      return html;
    }
    const inv = Profile.invList();
    html += '<p class="mk-hint">Ваши скины. «ПРОДАТЬ» спросит цену и выставит лот на общий рынок; пока лот активен, скин лежит в «Моих лотах».</p>';
    if (!inv.length) {
      html += renderDebugPanel();
      html += '<div class="mk-empty">Инвентарь пуст. Откройте кейс во вкладке «КЕЙСЫ» или купите скин в «Магазине».</div>';
      return html;
    }
    const allSkins = inv.slice().sort(function (a, b) {
      const da = Skins.defById(a.def), db = Skins.defById(b.def);
      const oa = da ? Skins.rarityInfo(da.rarity).order : 0;
      const ob = db ? Skins.rarityInfo(db.rarity).order : 0;
      if (oa !== ob) return ob - oa;
      return (b.st ? 1 : 0) - (a.st ? 1 : 0);
    });
    const items = allSkins.filter(function (it) { const d = Skins.defById(it.def); return d && passFilter('inv', d); });
    html += filterBar('inv', items.length, allSkins.length);
    html += renderDebugPanel();
    if (!items.length) {
      html += '<div class="mk-empty">По фильтру ничего не нашлось. Сбросьте поиск или выберите «ВСЕ».</div>';
      return html;
    }
    html += '<div class="mk-grid">';
    items.forEach(function (it) { html += itemCardHtml(it); });
    html += '</div>';
    return html;
  }

  function buyCase(caseId) {
    const C = casesMod();
    const c = C && C.caseById(caseId);
    if (!c) return;
    if (window.Profile && Profile.isDebug && Profile.isDebug()) {
      Profile.addCase(c.id, 1);
      ui();
      toast('ДЕБАГ: куплено ' + c.name + ' — лежит в инвентаре, вкладка «КЕЙСЫ»');
      render();
      if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      return;
    }
    if (busy) return;
    if (Profile.fish() < c.price) {
      denied(); toast('Не хватает рыбок: нужно ' + c.price, true);
      return;
    }
    // списание рыбок должно попасть в аккаунт рынка, иначе синхронизация вернёт старый баланс
    const finish = function () {
      if (!Profile.spendFish(c.price)) {
        denied(); toast('Не хватает рыбок: нужно ' + c.price, true);
        return;
      }
      Profile.addCase(c.id, 1);
      ui();
      toast('Куплено: ' + c.name + ' — лежит в инвентаре, вкладка «КЕЙСЫ»');
      if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      render();
    };
    if (online && db && uid) {
      busy = true;
      db.ref('market/users/' + uid).once('value').then(function (snap) {
        const user = snap.val();
        if (!user) return false;
        const cur = Math.max(0, Math.floor(user.fish || 0));
        if (cur < c.price) return false;
        user.fish = cur - c.price;
        user.rev = (user.rev || 0) + 1;
        return db.ref('market/users/' + uid).set(user).then(function () { return true; });
      }).then(function (ok) {
        busy = false;
        if (!ok) { denied(); toast('Не хватает рыбок: нужно ' + c.price, true); render(); return; }
        finish();
      }).catch(function () {
        busy = false;
        finish();
      });
    } else {
      finish();
    }
  }

  function openCase(caseId) {
    if (caseBusy || caseAnim) return;
    const C = casesMod();
    const c = C && C.caseById(caseId);
    if (!c) return;
    if ((Profile.caseCount ? Profile.caseCount(caseId) : 0) <= 0) {
      denied(); toast('Кейс закончился', true); return;
    }
    const roll = C.roll(caseId);
    if (!roll) { denied(); toast('Не удалось открыть кейс', true); return; }
    const def = Skins.defById(roll.def);
    if (!def) { denied(); toast('Не удалось открыть кейс', true); return; }
    const strip = C.buildStrip(caseId, roll.def, roll.st);
    const item = Profile.addSkin(roll.def, roll.st);
    Profile.removeCase(caseId);
    if (item) scheduleInventorySync(250);
    crOpenCase = c;
    caseBusy = true;
    const modal = $('caseModal');
    const title = $('crTitle');
    const stripEl = $('crStrip');
    const resultEl = $('crResult');
    const roulette = $('crRoulette');
    const crAgainBtn = $('crAgain'), crDoneBtn = $('crDone');
    if (crAgainBtn) crAgainBtn.disabled = true;
    if (crDoneBtn) crDoneBtn.disabled = true;
    if (title) title.textContent = c.name;
    if (resultEl) {
      const rar = Skins.rarityInfo(def.rarity);
      resultEl.innerHTML = '';
      resultEl.className = 'cr-result hidden';
      resultEl.style.removeProperty('--rc');
      resultEl._def = def;
      resultEl._st = roll.st;
      resultEl._rarity = rar;
    }
    if (stripEl) {
      stripEl.innerHTML = strip.items.map(function (it) { return caseItemMini(it, {}); }).join('');
      stripEl.style.transition = 'none';
      stripEl.style.transform = 'translate3d(0,0,0)';
    }
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.remove('won');
    }
    if (roulette) roulette.classList.remove('done');
    ui();
    // после отрисовки считаем позицию элемента-победителя и запускаем прокрутку
    requestAnimationFrame(function () {
      const winEl = stripEl && stripEl.children.length ? stripEl.children[strip.winIndex] : null;
      if (!winEl || !roulette) { finishCaseAnim(); return; }
      const rw = roulette.getBoundingClientRect();
      const ew = winEl.getBoundingClientRect();
      const sw = stripEl.getBoundingClientRect();
      const itemLeft = ew.left - sw.left;
      const target = itemLeft + ew.width / 2 - rw.width / 2 + (Math.random() * 0.34 - 0.17) * ew.width;
      const dur = 6200;
      caseAnim = { start: performance.now(), dur: dur, target: target, strip: stripEl, done: false };
      stripEl.style.transition = 'transform ' + dur + 'ms cubic-bezier(.08,.78,.2,1)';
      // лёгкая задержка, чтобы браузер успел применить нулевой transform
      requestAnimationFrame(function () {
        if (stripEl) stripEl.style.transform = 'translate3d(' + (-target) + 'px,0,0)';
      });
      setTimeout(function () { finishCaseAnim(); }, dur + 120);
    });
  }

  function finishCaseAnim() {
    if (!caseBusy && !caseAnim) return;
    caseBusy = false;
    caseAnim = null;
    const modal = $('caseModal');
    const roulette = $('crRoulette');
    const resultEl = $('crResult');
    if (roulette) roulette.classList.add('done');
    if (modal) modal.classList.add('won');
    const def = resultEl && resultEl._def;
    if (def && resultEl) {
      const rar = Skins.rarityInfo(def.rarity);
      const img = casePreview(def.id);
      resultEl.style.setProperty('--rc', rar.color);
      resultEl.innerHTML =
        '<div class="cr-win-label" style="color:' + rar.color + '">ВЫБИТО · ' + esc(rar.name) + '</div>' +
        '<div class="cr-win-img" style="background-image:url(' + img + ');border-color:' + rar.color + '"></div>' +
        '<div class="cr-win-name">' + esc(def.name) + (resultEl._st ? ' <span class="mk-star">★ ST</span>' : '') + '</div>' +
        '<div class="cr-win-sub">' + esc(rar.name) + ' · ' + esc(def.collection) + '</div>';
      resultEl.className = 'cr-result';
    }
    const crAgainBtn = $('crAgain'), crDoneBtn = $('crDone');
    if (crAgainBtn) crAgainBtn.disabled = false;
    if (crDoneBtn) crDoneBtn.disabled = false;
    if (window.Snd && Snd.buy) Snd.buy();
    if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
    render();
  }

  function closeCaseModal() {
    if (caseBusy) return;
    const modal = $('caseModal');
    if (modal) modal.classList.add('hidden');
    const crAgainBtn = $('crAgain'), crDoneBtn = $('crDone');
    if (crAgainBtn) crAgainBtn.disabled = false;
    if (crDoneBtn) crDoneBtn.disabled = false;
    crOpenCase = null;
    caseAnim = null;
    render();
  }

  function statusText() {
    if (online) return { text: 'РЫНОК ОНЛАЙН · ID ' + uidNum() + ' · ЛОТОВ: ' + Object.keys(marketData.listings || {}).length, cls: 'ok' };
    if (connecting) return { text: 'ПОДКЛЮЧЕНИЕ К РЫНКУ… · ID ' + uidNum(), cls: 'wait' };
    return { text: 'НЕТ СВЯЗИ С РЫНКОМ · ID ' + uidNum(), cls: 'bad' };
  }

  function render() {
    const fish = $('mkFish');
    if (fish) fish.textContent = (window.Profile && Profile.isDebug && Profile.isDebug()) ? '∞' : Profile.fish();
    const uidEl = $('mkUid'); if (uidEl) uidEl.textContent = ' · ID ' + uidNum();
    const st = statusText();
    const stEl = $('mkStatus');
    if (stEl) { stEl.textContent = st.text; stEl.className = 'mk-status ' + st.cls; }
    const tabs = $('mkTabs');
    if (tabs) {
      const btns = tabs.querySelectorAll('button[data-tab]');
      for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-tab') === tab);
    }
    const myN = sortedListings(marketData.listings).filter(function (l) { return l.seller === uid; }).length;
    const invSkins = (Profile.invList ? Profile.invList().length : 0);
    const invCases = (window.Cases && window.Cases.CASES ? window.Cases.CASES.reduce(function (n, cc) {
      return n + (Profile.caseCount ? Profile.caseCount(cc.id) : 0);
    }, 0) : 0);
    const bMy = $('mkNMy'), bInv = $('mkNInv');
    if (bMy) bMy.textContent = myN ? String(myN) : '';
    if (bInv) bInv.textContent = (invSkins + invCases) ? String(invSkins + invCases) : '';
    const body = $('mkBody');
    if (!body) return;
    if (tab === 'inv') body.innerHTML = renderInvTab();
    else if (tab === 'cases') body.innerHTML = renderCasesTab();
    else if (tab === 'my') body.innerHTML = renderMyLotsTab();
    else body.innerHTML = renderShopTab();
  }

  // ============================================================
  //  ДИАЛОГ ЦЕНЫ
  // ============================================================
  function openPriceDialog(iid) {
    const item = Profile.findSkin(iid);
    if (!item) return;
    if (item.locked) { denied(); toast('Этот скин нельзя продать', true); return; }
    if (!online) { denied(); toast('Нет связи с общим рынком', true); return; }
    const def = Skins.defById(item.def);
    priceIid = iid;
    const modal = $('mkPriceModal');
    const itemEl = $('mkPriceItem');
    const inp = $('mkPriceInput');
    if (itemEl) itemEl.textContent = (def ? def.name + (item.st ? ' ★' : '') : item.def);
    if (inp) {
      inp.value = String(Profile.itemPrice(item));
      inp.max = String(MAX_PRICE);
    }
    if (modal) modal.classList.remove('hidden');
    if (inp) {
      setTimeout(function () {
        try { inp.focus(); inp.select(); } catch (e) { }
      }, 0);
    }
  }

  function closePriceDialog() {
    priceIid = null;
    const modal = $('mkPriceModal');
    if (modal) modal.classList.add('hidden');
  }

  function confirmPriceDialog() {
    if (!priceIid) return;
    const inp = $('mkPriceInput');
    const raw = inp ? parseInt(String(inp.value).replace(/\s+/g, ''), 10) : NaN;
    if (!isFinite(raw) || raw < 1 || raw > MAX_PRICE) {
      denied();
      toast('Цена должна быть от 1 до ' + MAX_PRICE + ' рыбок', true);
      return;
    }
    const iid = priceIid;
    closePriceDialog();
    listItem(iid, raw);
  }

  // ============================================================
  //  ОТКРЫТИЕ / ЗАКРЫТИЕ / СОБЫТИЯ
  // ============================================================
  function open(t, from) {
    if (t === 'shop' || t === 'cases' || t === 'my' || t === 'inv') tab = t;
    else tab = 'shop';
    origin = from || 'menu';
    const src = $(origin);
    if (src) src.classList.add('hidden');
    const menu = $('menu'); if (menu) menu.classList.add('hidden');
    const prof = $('profile'); if (prof) prof.classList.add('hidden');
    const sum = $('summary'); if (sum && origin !== 'summary') sum.classList.add('hidden');
    const mkt = $('market'); if (mkt) mkt.classList.remove('hidden');
    render();
    if (online) {
      attachListener();
      db.ref('market').once('value').then(function (snap) {
        marketData = normMarket(snap.val());
        lastAccSig = '';
        applyOwnFromMarket(true);
        if (isOpen()) render();
      }).catch(function () { });
    } else {
      ensureOnline();
    }
  }

  function close() {
    detachListener();
    closePriceDialog();
    const cm = $('caseModal');
    if (cm) cm.classList.add('hidden');
    caseBusy = false; caseAnim = null; crOpenCase = null;
    const mkt = $('market'); if (mkt) mkt.classList.add('hidden');
    const back = $(origin);
    if (back) back.classList.remove('hidden');
    if (origin === 'profile' && window.Game && Game._renderProfileScreen) Game._renderProfileScreen();
    if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
  }

  function onClick(e) {
    const btn = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn) return;
    if (window.Snd) Snd.resume();
    const act = btn.getAttribute('data-act');
    if (act === 'dbgskin') {
      if (!(window.Profile && Profile.isDebug && Profile.isDebug() && Profile.debugGrantSkin)) return;
      const def = btn.getAttribute('data-def');
      const it = Profile.debugGrantSkin(def);
      const d = Skins.defById(def);
      if (it) {
        scheduleInventorySync(250);
        ui();
        toast('Взято: ' + (d ? d.name : def));
        render();
        if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      }
      return;
    }
    if (act === 'dbgall') {
      if (!(window.Profile && Profile.isDebug && Profile.isDebug() && Profile.debugGrantAllSkins)) return;
      const n = Profile.debugGrantAllSkins();
      scheduleInventorySync(250);
      ui();
      toast('Выдано скинов: ' + n);
      render();
      if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      return;
    }
    if (act === 'fltw') {
      if (!flt[tab]) flt[tab] = { q: '', w: 'all' };
      flt[tab].w = btn.getAttribute('data-w') || 'all';
      ui(); render(); return;
    }
    if (act === 'invsec') {
      invSection = btn.getAttribute('data-invsec') === 'cases' ? 'cases' : 'skins';
      ui(); render(); return;
    }
    if (act === 'buycase') { buyCase(btn.getAttribute('data-case')); return; }
    if (act === 'opencase') { openCase(btn.getAttribute('data-case')); return; }
    if (act === 'tab') {
      const t = btn.getAttribute('data-tab');
      if (t === 'shop' || t === 'cases' || t === 'my' || t === 'inv') { tab = t; ui(); render(); }
      return;
    }
    if (act === 'buy') { buyItem(btn.getAttribute('data-id')); return; }
    if (act === 'cancel') { cancelItem(btn.getAttribute('data-id')); return; }
    if (act === 'sell') { ui(); openPriceDialog(btn.getAttribute('data-iid')); return; }
    const iid = btn.getAttribute('data-iid');
    const item = iid ? Profile.findSkin(iid) : null;
    if (!item) return;
    const def = Skins.defById(item.def);
    if (!def) return;
    if (act === 'equip') {
      if (Profile.equipSkin(item.iid)) {
        if (window.Game && Game._buildViewmodel && window.Game.me && Game.state === 'play') Game._buildViewmodel();
        ui();
        toast('Надето: ' + def.name);
        render();
      }
      return;
    }
    if (act === 'unequip') {
      Profile.unequipSkin(def.weapon);
      if (window.Game && Game._buildViewmodel && window.Game.me && Game.state === 'play') Game._buildViewmodel();
      ui();
      render();
      return;
    }
  }

  function init() {
    const body = $('mkBody');
    if (body) {
      body.addEventListener('click', onClick);
      body.addEventListener('input', function (e) {
        const t = e.target;
        if (!t || t.id !== 'mkSearch') return;
        if (!flt[tab]) flt[tab] = { q: '', w: 'all' };
        flt[tab].q = String(t.value || '');
        render();
        const inp = $('mkSearch');
        if (inp) {
          try { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } catch (err) { }
        }
      });
    }
    const tabs = $('mkTabs');
    if (tabs) tabs.addEventListener('click', function (e) {
      const b = e.target.closest ? e.target.closest('button[data-tab]') : null;
      if (!b) return;
      if (window.Snd) { Snd.resume(); Snd.ui(); }
      const t = b.getAttribute('data-tab');
      if (t === 'shop' || t === 'cases' || t === 'my' || t === 'inv') { tab = t; render(); }
    });
    const crClose = $('crClose');
    if (crClose) crClose.addEventListener('click', function () { if (window.Snd) Snd.ui(); closeCaseModal(); });
    const crDone = $('crDone');
    if (crDone) crDone.addEventListener('click', function () { if (window.Snd) Snd.ui(); closeCaseModal(); });
    const crAgain = $('crAgain');
    if (crAgain) crAgain.addEventListener('click', function () {
      if (!crOpenCase) return;
      const id = crOpenCase.id;
      const modal = $('caseModal');
      const had = (Profile.caseCount ? Profile.caseCount(id) : 0) > 0;
      if (caseBusy) return;
      if (modal) modal.classList.add('hidden');
      if (!had) { ui(); toast('В инвентаре больше нет кейсов «' + crOpenCase.name + '»', true); return; }
      ui();
      openCase(id);
    });
    const bm = $('btnMarket');
    if (bm) bm.addEventListener('click', function () { if (window.Snd) { Snd.resume(); Snd.ui(); } open('shop', 'menu'); });
    const bpm = $('btnProfileMarket');
    if (bpm) bpm.addEventListener('click', function () { if (window.Snd) { Snd.resume(); Snd.ui(); } open('shop', 'profile'); });
    const back = $('btnMarketBack');
    if (back) back.addEventListener('click', function () { if (window.Snd) Snd.ui(); close(); });
    const ok = $('mkPriceOk');
    if (ok) ok.addEventListener('click', function () { confirmPriceDialog(); });
    const cancel = $('mkPriceCancel');
    if (cancel) cancel.addEventListener('click', function () { if (window.Snd) Snd.ui(); closePriceDialog(); });
    const input = $('mkPriceInput');
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); confirmPriceDialog(); }
      else if (e.key === 'Escape') { e.preventDefault(); closePriceDialog(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return {
    open: open,
    close: close,
    render: render,
    ensureOnline: ensureOnline,
    listItem: listItem,
    cancelItem: cancelItem,
    buyItem: buyItem,
    _whenReady: function () { return online ? Promise.resolve(true) : ensureOnline(); },
    _openPriceDialog: openPriceDialog,
    _closePriceDialog: closePriceDialog,
    _confirmPriceDialog: confirmPriceDialog,
    get uid() { return uid; },
    get online() { return online; },
    _debug: function () {
      return {
        uid: uid, online: online, connecting: connecting, busy: busy,     tab: tab, invSection: invSection,
        marketData: marketData, revCache: revCache, priceIid: priceIid, lastErr: lastErr
      };
    }
  };
})();

