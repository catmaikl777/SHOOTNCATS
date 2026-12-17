/* ============================================================
   SHOOT'N'CATS вЂ” РѕР±С‰РёР№ СЂС‹РЅРѕРє РЅР° Firebase Realtime Database.
   РћРґРёРЅ Р°РєРєР°СѓРЅС‚ РЅР° РёРіСЂРѕРєР° (РЅРѕРјРµСЂ С…СЂР°РЅРёС‚СЃСЏ РІ localStorage), РѕР±С‰РёР№
   СЃРїРёСЃРѕРє Р»РѕС‚РѕРІ, РІС‹СЃС‚Р°РІР»РµРЅРёРµ/СЃРЅСЏС‚РёРµ/РїРѕРєСѓРїРєР° вЂ” Р°С‚РѕРјР°СЂРЅРѕР№
   С‚СЂР°РЅР·Р°РєС†РёРµР№ РЅР°Рґ РєРѕСЂРЅРµРј /market (optimistic concurrency).
   РўСЂРё РІРєР»Р°РґРєРё: РњР°РіР°Р·РёРЅ В· РњРѕРё Р»РѕС‚С‹ В· РРЅРІРµРЅС‚Р°СЂСЊ.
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

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function playerName() {
    const inp = $('nameInput');
    const n = inp ? String(inp.value || '').trim().slice(0, 12) : '';
    return n || 'РљРћРў';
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
  //  Р”РђРќРќР«Р•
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
    return uid ? String(uid).replace(/^u/, '') : 'вЂ”';
  }

  // ============================================================
  //  FIREBASE / РђРљРљРђРЈРќРў
  // ============================================================
  function resolveUid() {
    let saved = null;
    try { saved = localStorage.getItem(UID_KEY); } catch (e) { }
    if (saved && /^u\d{8}$/.test(saved)) {
      uid = saved;
      return Promise.resolve();
    }
    let attempts = 0;
    function pick() {
      attempts++;
      if (attempts > 20) return Promise.reject(new Error('РќРµ СѓРґР°Р»РѕСЃСЊ РїРѕР»СѓС‡РёС‚СЊ РЅРѕРјРµСЂ РёРіСЂРѕРєР°'));
      const cand = 'u' + Math.floor(10000000 + Math.random() * 90000000);
      return db.ref('market/users/' + cand).once('value').then(function (snap) {
        if (snap.exists()) return pick();
        uid = cand;
        try { localStorage.setItem(UID_KEY, uid); } catch (e) { }
      });
    }
    return pick();
  }

  function applyOwnFromMarket(force) {
    if (!uid || !marketData || !marketData.users) return;
    const acc = marketData.users[uid];
    if (!acc) return;
    const list = accountInvToList(acc.inv);
    const sig = (acc.fish | 0) + '|' + list.map(function (x) {
      return x.iid + ':' + x.def + ':' + x.st + ':' + x.kills + ':' + (x.locked ? 1 : 0);
    }).join(';');
    if (!force && sig === lastAccSig) return;
    lastAccSig = sig;
    Profile.applyAccount(acc.fish, list, acc.fish);
    if (typeof acc.rev === 'number') revCache[uid] = acc.rev;
    if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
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
    connectPromise = NetFB.ensureDb().then(function (database) {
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
  //  РђРўРћРњРђР РќР«Р• РўР РђРќР—РђРљР¦РР
  // ============================================================
  function runTx(build) {
    if (!online || !db || !uid) return Promise.resolve({ ok: false, error: 'offline' });
    if (busy) return Promise.resolve({ ok: false, error: 'busy' });
    busy = true;
    lastErr = '';
    let txErr = '';
    return prepareEpoch().then(function (myRev) {
      // РїСЂРѕРіСЂРµРІР°РµРј Р»РѕРєР°Р»СЊРЅС‹Р№ РєСЌС€, С‡С‚РѕР±С‹ С‚СЂР°РЅР·Р°РєС†РёСЏ РЅРµ РїРѕР»СѓС‡РёР»Р° null РЅР° РїРµСЂРІРѕРј С€Р°РіРµ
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
        const err = txErr || 'РќРµ СѓРґР°Р»РѕСЃСЊ РІС‹РїРѕР»РЅРёС‚СЊ СЃРґРµР»РєСѓ';
        lastErr = err;
        if (isOpen()) render();
        return { ok: false, error: err === STALE ? 'РЎРїРёСЃРѕРє РѕР±РЅРѕРІРёР»СЃСЏ, РїРѕРїСЂРѕР±СѓР№С‚Рµ РµС‰С‘ СЂР°Р·' : err };
      }
      if (isOpen()) render();
      return { ok: true, value: res };
    }).catch(function () {
      busy = false;
      lastErr = 'network';
      if (isOpen()) render();
      return { ok: false, error: 'РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј' };
    });
  }

  function listItem(iid, price) {
    if (!online) {
      denied(); toast('РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј', true);
      return Promise.resolve({ ok: false, error: 'offline' });
    }
    const item = Profile.findSkin(iid);
    if (!item) { denied(); toast('РЎРєРёРЅ СѓР¶Рµ РЅРµ РІ РёРЅРІРµРЅС‚Р°СЂРµ', true); return Promise.resolve({ ok: false, error: 'no item' }); }
    if (item.locked) { denied(); toast('Р­С‚РѕС‚ СЃРєРёРЅ РЅРµР»СЊР·СЏ РїСЂРѕРґР°С‚СЊ', true); return Promise.resolve({ ok: false, error: 'locked' }); }
    price = parseInt(price, 10);
    if (!isFinite(price) || price < 1 || price > MAX_PRICE) {
      denied(); toast('Р¦РµРЅР° РґРѕР»Р¶РЅР° Р±С‹С‚СЊ РѕС‚ 1 РґРѕ ' + MAX_PRICE + ' СЂС‹Р±РѕРє', true);
      return Promise.resolve({ ok: false, error: 'price' });
    }
    const def = Skins.defById(item.def);
    const name = playerName();
    const lid = newLotId();
    const snap = cleanItem(item);
    const res = runTx(function (root, m, myRev) {
      const user = m.users[uid];
      if (!user) return { ok: false, error: 'РђРєРєР°СѓРЅС‚ РЅРµ РЅР°Р№РґРµРЅ' };
      if ((user.rev || 0) !== myRev) return { ok: false, error: STALE };
      if (!user.inv || !user.inv[iid]) return { ok: false, error: 'РЎРєРёРЅ СѓР¶Рµ РЅРµ РІ РёРЅРІРµРЅС‚Р°СЂРµ' };
      const it = cleanItem(user.inv[iid]);
      if (!it) return { ok: false, error: 'РЎРєРёРЅ СѓР¶Рµ РЅРµ РІ РёРЅРІРµРЅС‚Р°СЂРµ' };
      if (it.locked) return { ok: false, error: 'Р­С‚РѕС‚ СЃРєРёРЅ РЅРµР»СЊР·СЏ РїСЂРѕРґР°С‚СЊ' };
      for (const k in m.listings) {
        const l = m.listings[k];
        if (l && l.seller === uid && l.item && l.item.iid === iid) return { ok: false, error: 'Р›РѕС‚ СѓР¶Рµ РІС‹СЃС‚Р°РІР»РµРЅ' };
      }
      delete user.inv[iid];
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
        toast('Р›РѕС‚ РІС‹СЃС‚Р°РІР»РµРЅ: ' + (def ? def.name : snap.def) + ' В· ' + price + ' СЂС‹Р±.');
      } else {
        denied();
        toast(r.error === 'offline' ? 'РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј' : r.error, true);
      }
      return r;
    });
  }

  function cancelItem(lid) {
    if (!online) {
      denied(); toast('РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј', true);
      return Promise.resolve({ ok: false, error: 'offline' });
    }
    let title = 'РЎРєРёРЅ';
    const res = runTx(function (root, m, myRev) {
      const listing = m.listings[lid];
      if (!listing) return { ok: false, error: 'Р›РѕС‚ СѓР¶Рµ РїСЂРѕРґР°РЅ РёР»Рё СЃРЅСЏС‚' };
      if (listing.seller !== uid) return { ok: false, error: 'Р­С‚Рѕ РЅРµ РІР°С€ Р»РѕС‚' };
      const user = m.users[uid];
      if (!user) return { ok: false, error: 'РђРєРєР°СѓРЅС‚ РЅРµ РЅР°Р№РґРµРЅ' };
      if ((user.rev || 0) !== myRev) return { ok: false, error: STALE };
      const it = cleanItem(listing.item);
      if (!it) return { ok: false, error: 'РџРѕРІСЂРµР¶РґС‘РЅРЅС‹Р№ Р»РѕС‚' };
      const def = Skins.defById(it.def);
      title = def ? def.name + (it.st ? ' в…' : '') : it.def;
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
        toast('Р›РѕС‚ СЃРЅСЏС‚: ' + title + ' В· СЃРєРёРЅ РІРѕР·РІСЂР°С‰С‘РЅ РІ РёРЅРІРµРЅС‚Р°СЂСЊ');
      } else {
        denied();
        toast(r.error === 'offline' ? 'РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј' : r.error, true);
      }
      return r;
    });
  }

  function buyItem(lid) {
    if (!online) {
      denied(); toast('РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј', true);
      return Promise.resolve({ ok: false, error: 'offline' });
    }
    const known = marketData.listings[lid];
    if (!known) {
      denied(); toast('Р›РѕС‚ СѓР¶Рµ РїСЂРѕРґР°РЅ РёР»Рё СЃРЅСЏС‚', true);
      return Promise.resolve({ ok: false, error: 'Р›РѕС‚ СѓР¶Рµ РїСЂРѕРґР°РЅ РёР»Рё СЃРЅСЏС‚' });
    }
    if (known.seller === uid) {
      denied(); toast('РќРµР»СЊР·СЏ РєСѓРїРёС‚СЊ СЃРІРѕР№ Р»РѕС‚', true);
      return Promise.resolve({ ok: false, error: 'РќРµР»СЊР·СЏ РєСѓРїРёС‚СЊ СЃРІРѕР№ Р»РѕС‚' });
    }
    const price = Math.floor(known.price || 0);
    if (Profile.fish() < price) {
      denied(); toast('РќРµ С…РІР°С‚Р°РµС‚ СЂС‹Р±РѕРє: РЅСѓР¶РЅРѕ ' + price + ' СЂС‹Р±.', true);
      return Promise.resolve({ ok: false, error: 'РќРµ С…РІР°С‚Р°РµС‚ СЂС‹Р±РѕРє' });
    }
    let bought = null;
    const res = runTx(function (root, m, myRev) {
      const listing = m.listings[lid];
      if (!listing) return { ok: false, error: 'Р›РѕС‚ СѓР¶Рµ РїСЂРѕРґР°РЅ РёР»Рё СЃРЅСЏС‚' };
      if (listing.seller === uid) return { ok: false, error: 'РќРµР»СЊР·СЏ РєСѓРїРёС‚СЊ СЃРІРѕР№ Р»РѕС‚' };
      const buyer = m.users[uid];
      const seller = m.users[listing.seller];
      if (!buyer) return { ok: false, error: 'РђРєРєР°СѓРЅС‚ РїРѕРєСѓРїР°С‚РµР»СЏ РЅРµ РЅР°Р№РґРµРЅ' };
      if (!seller) return { ok: false, error: 'РђРєРєР°СѓРЅС‚ РїСЂРѕРґР°РІС†Р° РЅРµ РЅР°Р№РґРµРЅ' };
      if ((buyer.rev || 0) !== myRev) return { ok: false, error: STALE };
      const p = Math.floor(listing.price || 0);
      if (p < 1) return { ok: false, error: 'РќРµРєРѕСЂСЂРµРєС‚РЅР°СЏ С†РµРЅР°' };
      if ((buyer.fish || 0) < p) return { ok: false, error: 'РќРµ С…РІР°С‚Р°РµС‚ СЂС‹Р±РѕРє' };
      const it = cleanItem(listing.item);
      if (!it) return { ok: false, error: 'РџРѕРІСЂРµР¶РґС‘РЅРЅС‹Р№ Р»РѕС‚' };
      if (!buyer.inv) buyer.inv = {};
      const newIid = newBuyerIid(buyer.inv);
      const boughtItem = { iid: newIid, def: it.def, st: it.st, kills: it.kills, locked: false };
      buyer.fish = Math.floor(buyer.fish || 0) - p;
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
      bought = { def: def ? def.name : it.def, st: it.st, price: p, sellerName: listing.sellerName || 'РР“Р РћРљ' };
      return { ok: true };
    });
    return res.then(function (r) {
      if (r.ok) {
        cleanupReceipt(lid);
        if (window.Snd) Snd.buy();
        const b = bought || { def: 'РЎРєРёРЅ', price: price };
        toast('РљСѓРїР»РµРЅРѕ: ' + b.def + (b.st ? ' в…' : '') + ' В· в€’' + b.price + ' СЂС‹Р±. Сѓ ' + (b.sellerName || 'РёРіСЂРѕРєР°'));
        if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      } else {
        denied();
        toast(r.error === 'offline' ? 'РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј' : r.error, true);
      }
      return r;
    });
  }

  function cleanupReceipt(lid) {
    if (!db || !lid) return;
    try { db.ref('market/receipts/' + lid).remove().catch(function () { }); } catch (e) { }
  }

  // ============================================================
  //  РћРўР РРЎРћР’РљРђ
  // ============================================================
  function itemTitle(def, st) {
    return esc(def.name) + (st ? ' <span class="mk-star">в… ST</span>' : '');
  }

  function itemCardHead(def, st, extra) {
    const rar = Skins.rarityInfo(def.rarity);
    const img = Skins.previewDataUrl(def.id);
    return '<div class="mk-strip" style="background:' + rar.color + '"></div>' +
      '<div class="mk-preview" style="background-image:url(' + img + ');border-color:' + rar.color + '33">' +
      '<span class="mk-preview-kind">' + esc(Skins.weaponName(def.weapon)) + '</span>' +
      '<span class="mk-preview-style">' + esc(def.suffix) + '</span></div>' +
      '<div class="mk-name">' + itemTitle(def, st) + '</div>' +
      '<div class="mk-sub"><span style="color:' + rar.color + '">' + rar.name + '</span> В· ' + esc(def.collection) + '</div>' +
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

  function renderShopTab() {
    if (!online) {
      return '<p class="mk-hint">' + (connecting ? 'РџРѕРґРєР»СЋС‡РµРЅРёРµ Рє РѕР±С‰РµРјСѓ СЂС‹РЅРєСѓвЂ¦' : 'РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј. РџСЂРѕРІРµСЂСЊС‚Рµ РёРЅС‚РµСЂРЅРµС‚ вЂ” Р»РѕС‚С‹ РїРѕСЏРІСЏС‚СЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё.') + '</p>';
    }
    const list = sortedListings(marketData.listings);
    let html = '<p class="mk-hint">РћР±С‰РёР№ СЂС‹РЅРѕРє: Р»РѕС‚С‹ РІРёРґСЏС‚ РІСЃРµ РёРіСЂРѕРєРё. РљРѕРјРёСЃСЃРёРё РЅРµС‚ вЂ” РїСЂРѕРґР°РІРµС† РїРѕР»СѓС‡Р°РµС‚ РІСЃСЋ С†РµРЅСѓ. РЎРІРѕРё РѕР±СЉСЏРІР»РµРЅРёСЏ СЃРµСЂС‹Рµ, РёС… РјРѕР¶РЅРѕ СЃРЅСЏС‚СЊ.</p>';
    if (!list.length) {
      html += '<div class="mk-empty">РџРѕРєР° РЅРёРєС‚Рѕ РЅРµ РІС‹СЃС‚Р°РІРёР» СЃРєРёРЅС‹. РћС‚РєСЂРѕР№С‚Рµ В«РРЅРІРµРЅС‚Р°СЂСЊВ» в†’ В«РџСЂРѕРґР°С‚СЊВ».</div>';
    }
    html += '<div class="mk-grid">';
    list.forEach(function (l) {
      const def = Skins.defById(l.item.def);
      if (!def) return;
      const own = l.seller === uid;
      const poor = !own && Profile.fish() < (l.price || 0);
      const sellerNum = String(l.seller || '').replace(/^u/, '');
      let extra = '<div class="mk-sub">РџСЂРѕРґР°РІРµС†: <b>' + esc(l.sellerName || 'РР“Р РћРљ') + '</b>' +
        (sellerNum ? ' В· ID ' + esc(sellerNum) : '') + '</div>';
      if (l.item.kills) extra += '<div class="mk-sub">РЎС‡С‘С‚С‡РёРє СѓР±РёР№СЃС‚РІ: <b>' + (l.item.kills | 0) + '</b></div>';
      html += '<div class="mk-item' + (own ? ' own' : '') + (poor ? ' poor' : '') + '" style="border-color:' + Skins.rarityInfo(def.rarity).color + '">' +
        itemCardHead(def, l.item.st, extra) +
        '<div class="mk-row"><span class="mk-price">' + (l.price | 0) + ' СЂС‹Р±.</span>' +
        (own
          ? '<button class="btn small" data-act="cancel" data-id="' + esc(l._id) + '">РЎРќРЇРўР¬</button>'
          : '<button class="btn small primary" data-act="buy" data-id="' + esc(l._id) + '">РљРЈРџРРўР¬</button>') +
        '</div>' +
        (own ? '<div class="mk-ownmark">Р’РђРЁ Р›РћРў</div>' : '') +
        '</div>';
    });
    html += '</div>';
    return html;
  }

  function renderMyLotsTab() {
    if (!online) {
      return '<p class="mk-hint">' + (connecting ? 'РџРѕРґРєР»СЋС‡РµРЅРёРµ Рє РѕР±С‰РµРјСѓ СЂС‹РЅРєСѓвЂ¦' : 'РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј вЂ” СЃРїРёСЃРѕРє РІР°С€РёС… Р»РѕС‚РѕРІ РїРѕСЏРІРёС‚СЃСЏ РїРѕСЃР»Рµ РїРѕРґРєР»СЋС‡РµРЅРёСЏ.') + '</p>';
    }
    const list = sortedListings(marketData.listings).filter(function (l) { return l.seller === uid; });
    let html = '<p class="mk-hint">РўРѕР»СЊРєРѕ РІР°С€Рё Р°РєС‚РёРІРЅС‹Рµ РѕР±СЉСЏРІР»РµРЅРёСЏ. РЎРЅСЏС‚РёРµ РІРѕР·РІСЂР°С‰Р°РµС‚ СЃРєРёРЅ РІ РёРЅРІРµРЅС‚Р°СЂСЊ.</p>';
    if (!list.length) {
      html += '<div class="mk-empty">РЈ РІР°СЃ РЅРµС‚ Р°РєС‚РёРІРЅС‹С… Р»РѕС‚РѕРІ. Р’С‹СЃС‚Р°РІРёС‚СЊ СЃРєРёРЅ РјРѕР¶РЅРѕ РІРѕ РІРєР»Р°РґРєРµ В«РРЅРІРµРЅС‚Р°СЂСЊВ».</div>';
    }
    html += '<div class="mk-grid">';
    list.forEach(function (l) {
      const def = Skins.defById(l.item.def);
      if (!def) return;
      const date = l.ts ? new Date(l.ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
      html += '<div class="mk-item" style="border-color:' + Skins.rarityInfo(def.rarity).color + '">' +
        itemCardHead(def, l.item.st, '<div class="mk-sub">Р’С‹СЃС‚Р°РІР»РµРЅ: <b>' + esc(date) + '</b></div>' +
          (l.item.kills ? '<div class="mk-sub">РЎС‡С‘С‚С‡РёРє СѓР±РёР№СЃС‚РІ: <b>' + (l.item.kills | 0) + '</b></div>' : '')) +
        '<div class="mk-row"><span class="mk-price">' + (l.price | 0) + ' СЂС‹Р±.</span>' +
        '<button class="btn small" data-act="cancel" data-id="' + esc(l._id) + '">РЎРќРЇРўР¬</button></div>' +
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
        ? '<button class="btn small" data-act="unequip" data-iid="' + esc(item.iid) + '">РЎРќРЇРўР¬ РЎРљРРќ</button>'
        : '<button class="btn small' + (item.locked ? '' : ' primary') + '" data-act="equip" data-iid="' + esc(item.iid) + '">Р­РљРРџРР РћР’РђРўР¬</button>') +
      '</div>';
    let sell;
    if (item.locked) {
      sell = '<div class="mk-locked">РќР• Р”Р›РЇ РџР РћР”РђР–Р</div>';
    } else {
      sell = '<div class="mk-row"><button class="btn small" data-act="sell" data-iid="' + esc(item.iid) + '"' + (online ? '' : ' disabled') + '>РџР РћР”РђРўР¬</button></div>';
    }
    const extra = (item.st ? '<div class="mk-sub">РЎС‡С‘С‚С‡РёРє СѓР±РёР№СЃС‚РІ: <b>' + (item.kills || 0) + '</b></div>' : '') +
      '<div class="mk-sub">РћСЂРёРµРЅС‚РёСЂ С†РµРЅС‹: <b>' + Profile.itemPrice(item) + '</b> СЂС‹Р±.' + (item.st ? ' (StatTrak Г—1.6)' : '') + '</div>';
    return '<div class="mk-item" style="border-color:' + Skins.rarityInfo(def.rarity).color + '">' +
      itemCardHead(def, item.st, extra) + eqRow + sell + '</div>';
  }

  function renderInvTab() {
    const inv = Profile.invList();
    let html = '<p class="mk-hint">Р’Р°С€Рё СЃРєРёРЅС‹. В«РџР РћР”РђРўР¬В» СЃРїСЂРѕСЃРёС‚ С†РµРЅСѓ Рё РІС‹СЃС‚Р°РІРёС‚ Р»РѕС‚ РЅР° РѕР±С‰РёР№ СЂС‹РЅРѕРє; РїРѕРєР° Р»РѕС‚ Р°РєС‚РёРІРµРЅ, СЃРєРёРЅ Р»РµР¶РёС‚ РІ В«РњРѕРёС… Р»РѕС‚Р°С…В».</p>';
    if (!inv.length) {
      html += '<div class="mk-empty">РРЅРІРµРЅС‚Р°СЂСЊ РїСѓСЃС‚. РљСѓРїРёС‚Рµ СЃРєРёРЅ РІ В«РњР°РіР°Р·РёРЅРµВ».</div>';
      return html;
    }
    const items = inv.slice().sort(function (a, b) {
      const da = Skins.defById(a.def), db = Skins.defById(b.def);
      const oa = da ? Skins.rarityInfo(da.rarity).order : 0;
      const ob = db ? Skins.rarityInfo(db.rarity).order : 0;
      if (oa !== ob) return ob - oa;
      return (b.st ? 1 : 0) - (a.st ? 1 : 0);
    });
    html += '<div class="mk-grid">';
    items.forEach(function (it) { html += itemCardHtml(it); });
    html += '</div>';
    return html;
  }

  function statusText() {
    if (online) return { text: 'Р Р«РќРћРљ РћРќР›РђР™Рќ В· ID ' + uidNum() + ' В· Р›РћРўРћР’: ' + Object.keys(marketData.listings || {}).length, cls: 'ok' };
    if (connecting) return { text: 'РџРћР”РљР›Р®Р§Р•РќРР• Рљ Р Р«РќРљРЈвЂ¦ В· ID ' + uidNum(), cls: 'wait' };
    return { text: 'РќР•Рў РЎР’РЇР—Р РЎ Р Р«РќРљРћРњ В· ID ' + uidNum(), cls: 'bad' };
  }

  function render() {
    const fish = $('mkFish'); if (fish) fish.textContent = Profile.fish();
    const uidEl = $('mkUid'); if (uidEl) uidEl.textContent = ' В· ID ' + uidNum();
    const st = statusText();
    const stEl = $('mkStatus');
    if (stEl) { stEl.textContent = st.text; stEl.className = 'mk-status ' + st.cls; }
    const tabs = $('mkTabs');
    if (tabs) {
      const btns = tabs.querySelectorAll('button[data-tab]');
      for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-tab') === tab);
    }
    const body = $('mkBody');
    if (!body) return;
    if (tab === 'inv') body.innerHTML = renderInvTab();
    else if (tab === 'my') body.innerHTML = renderMyLotsTab();
    else body.innerHTML = renderShopTab();
  }

  // ============================================================
  //  Р”РРђР›РћР“ Р¦Р•РќР«
  // ============================================================
  function openPriceDialog(iid) {
    const item = Profile.findSkin(iid);
    if (!item) return;
    if (item.locked) { denied(); toast('Р­С‚РѕС‚ СЃРєРёРЅ РЅРµР»СЊР·СЏ РїСЂРѕРґР°С‚СЊ', true); return; }
    if (!online) { denied(); toast('РќРµС‚ СЃРІСЏР·Рё СЃ РѕР±С‰РёРј СЂС‹РЅРєРѕРј', true); return; }
    const def = Skins.defById(item.def);
    priceIid = iid;
    const modal = $('mkPriceModal');
    const itemEl = $('mkPriceItem');
    const inp = $('mkPriceInput');
    if (itemEl) itemEl.textContent = (def ? def.name + (item.st ? ' в…' : '') : item.def);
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
      toast('Р¦РµРЅР° РґРѕР»Р¶РЅР° Р±С‹С‚СЊ РѕС‚ 1 РґРѕ ' + MAX_PRICE + ' СЂС‹Р±РѕРє', true);
      return;
    }
    const iid = priceIid;
    closePriceDialog();
    listItem(iid, raw);
  }

  // ============================================================
  //  РћРўРљР Р«РўРР• / Р—РђРљР Р«РўРР• / РЎРћР‘Р«РўРРЇ
  // ============================================================
  function open(t, from) {
    if (t === 'shop' || t === 'my' || t === 'inv') tab = t;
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
    if (act === 'tab') {
      const t = btn.getAttribute('data-tab');
      if (t === 'shop' || t === 'my' || t === 'inv') { tab = t; ui(); render(); }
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
        toast('РќР°РґРµС‚Рѕ: ' + def.name);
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
    if (body) body.addEventListener('click', onClick);
    const tabs = $('mkTabs');
    if (tabs) tabs.addEventListener('click', function (e) {
      const b = e.target.closest ? e.target.closest('button[data-tab]') : null;
      if (!b) return;
      if (window.Snd) { Snd.resume(); Snd.ui(); }
      const t = b.getAttribute('data-tab');
      if (t === 'shop' || t === 'my' || t === 'inv') { tab = t; render(); }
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
        uid: uid, online: online, connecting: connecting, busy: busy, tab: tab,
        marketData: marketData, revCache: revCache, priceIid: priceIid, lastErr: lastErr
      };
    }
  };
})();

