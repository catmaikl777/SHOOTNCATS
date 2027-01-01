/* ============================================================
   SHOOT'N'CATS — облачное сохранение профиля аккаунта.
   Рыбки и инвентарь уже хранятся в market/users/<uid> (рынок),
   а здесь — опыт, статистика, кейсы, экипировка, история матчей
   в accounts/<uid>/profile. Ветка accounts закрыта правилами:
   читать и писать её может только владелец (auth.uid == $uid).
   ============================================================ */
window.CloudSync = (function () {
  'use strict';

  const BASE = 'accounts';
  const KEY_PREFIX = 'dustyard.cloudsync.v1.';
  const PUSH_DELAY = 1400;

  let uid = null;
  let db = null;
  let starting = null;
  let ready = false;
  let applying = false;
  let saving = false;
  let dirty = false;
  let timer = null;
  let metaTs = 0;
  let rev = 0;
  let savedRev = 0;
  let listenersBound = false;
  let retryTimer = null;
  let retryDelay = 4000;
  let startTimer = null;

  function keyFor(u) { return KEY_PREFIX + u; }

  function readMeta(u) {
    try {
      const raw = localStorage.getItem(keyFor(u));
      const m = raw ? JSON.parse(raw) : null;
      if (m && typeof m === 'object') {
        return { ts: Number(m.ts) || 0, dirty: !!m.dirty };
      }
    } catch (e) { }
    return { ts: 0, dirty: false };
  }

  function writeMeta() {
    if (!uid) return;
    try {
      localStorage.setItem(keyFor(uid), JSON.stringify({ ts: metaTs, dirty: dirty }));
    } catch (e) { }
  }

  function setStatus(text, kind) {
    try { if (window.Auth && Auth.notifySync) Auth.notifySync(text, kind || ''); } catch (e) { }
  }

  function refreshUi() {
    try {
      if (window.Game && Game._applyCloudSettings) Game._applyCloudSettings();
      if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      const prof = document.getElementById('profile');
      if (window.Game && Game._renderProfileScreen && prof && !prof.classList.contains('hidden')) Game._renderProfileScreen();
      if (window.Social && Social.syncSoon) Social.syncSoon();
    } catch (e) { }
  }

  // В старых облачных профилях нет имени (раньше оно хранилось только локально).
  // Подставляем позывной из публичной карточки social/users или из аккаунта Auth.
  function fillMissingName(remote) {
    if (remote && typeof remote.name === 'string' && remote.name.trim()) return Promise.resolve();
    const applyName = function (nm) {
      if (!nm) return;
      if (window.Profile && Profile.setName) {
        try {
          Profile.setName(nm);
          refreshUi();
          schedule(200);
        } catch (e) { }
      }
    };
    return db.ref('social/users/' + uid).once('value').then(function (snap) {
      const c = snap.val();
      if (c && c.name) { applyName(c.name); return; }
      throw new Error('no-name');
    }).catch(function () {
      let guess = '';
      try {
        if (window.Auth) {
          if (Auth.user && Auth.user.displayName) guess = Auth.user.displayName;
          else if (Auth.email) guess = Auth.email.split('@')[0];
        }
      } catch (e) { }
      applyName(guess);
    });
  }

  function applyRemote(remote) {
    if (!remote || typeof remote !== 'object') return false;
    applying = true;
    try {
      if (window.Profile && Profile.applyCloud) Profile.applyCloud(remote);
    } finally {
      applying = false;
    }
    metaTs = Number(remote.updatedAt) || Date.now();
    dirty = false;
    savedRev = rev;
    writeMeta();
    setStatus('ПРОГРЕСС ЗАГРУЖЕН ИЗ ОБЛАКА', 'ok');
    refreshUi();
    return true;
  }

  function clampNum(v, min, max) {
    const n = Number(v);
    if (!isFinite(n)) return null;
    return Math.max(min, Math.min(max, n));
  }

  // Настройки и раскладка кнопок — только поля и диапазоны из database.rules.json
  function cleanSettingsCloud(src) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return null;
    const out = {};
    const sens = clampNum(src.sens, 0, 100); if (sens !== null) out.sens = sens;
    const q = clampNum(src.quality, 0, 3); if (q !== null) out.quality = Math.round(q);
    const vol = clampNum(src.vol, 0, 1); if (vol !== null) out.vol = vol;
    const fov = clampNum(src.fov, 30, 150); if (fov !== null) out.fov = fov;
    if (typeof src.invert === 'boolean') out.invert = src.invert;
    if (typeof src.dmg === 'boolean') out.dmg = src.dmg;
    if (typeof src.ch === 'string') out.ch = src.ch.slice(0, 16);
    if (typeof src.controls === 'string') out.controls = src.controls.slice(0, 8);
    return Object.keys(out).length ? out : null;
  }

  const CTL_BTN_IDS = ['fire', 'aim', 'jump', 'crouch', 'switch', 'drop'];
  function cleanTouchCloud(src) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) return null;
    const out = {};
    let any = false;
    CTL_BTN_IDS.forEach(function (id) {
      const b = src[id];
      if (!b || typeof b !== 'object') return;
      const x = clampNum(b.x, 0, 100), y = clampNum(b.y, 0, 100), s = clampNum(b.s, 1, 1000);
      if (x === null || y === null || s === null) return;
      out[id] = { x: x, y: y, s: s };
      any = true;
    });
    return any ? out : null;
  }

  // Приводим снимок к полям и диапазонам, которые разрешены правилами базы
  // (database.rules.json). Пустой avatar, лишние поля и т.п. отбрасываются:
  // иначе вся запись отклоняется с PERMISSION_DENIED и облако «пропадает».
  function sanitizeCloud(src) {
    const s = (src && typeof src === 'object') ? src : {};
    const out = {};
    ['xp', 'kills', 'deaths', 'headshots', 'matches', 'wins', 'skinSeq', 'bestKills', 'bestStreak'].forEach(function (k) {
      if (s[k] === undefined) return;
      const n = Number(s[k]);
      if (isFinite(n) && n >= 0) out[k] = Math.floor(n);
    });
    if (s.skin !== undefined) { const n = clampNum(s.skin, 0, 99); if (n !== null) out.skin = Math.floor(n); }
    if (s.cat !== undefined) { const n = clampNum(s.cat, 0, 99); if (n !== null) out.cat = Math.floor(n); }
    if (typeof s.primary === 'string') out.primary = s.primary.slice(0, 24);
    if (typeof s.bio === 'string') out.bio = s.bio.slice(0, 80);
    // пустой или неподходящий аватар не проходит правило data:image/ — просто не пишем его
    if (typeof s.avatar === 'string' && s.avatar.indexOf('data:image/') === 0 && s.avatar.length <= 60000) out.avatar = s.avatar;
    if (typeof s.seenTutorial === 'boolean') out.seenTutorial = s.seenTutorial;
    if (typeof s.starterGranted === 'boolean') out.starterGranted = s.starterGranted;
    if (typeof s.map === 'string') out.map = s.map.slice(0, 24);
    if (typeof s.mode === 'string') out.mode = s.mode.slice(0, 8);
    if (typeof s.name === 'string' && s.name.trim()) out.name = s.name.trim().slice(0, 24);
    const st = cleanSettingsCloud(s.settings);
    if (st) out.settings = st;
    const tl = cleanTouchCloud(s.touchLayout);
    if (tl) out.touchLayout = tl;
    if (s.equipped && typeof s.equipped === 'object' && !Array.isArray(s.equipped)) {
      const eq = {};
      let any = false;
      Object.keys(s.equipped).forEach(function (w) {
        if (typeof s.equipped[w] === 'string' && s.equipped[w].length <= 40) { eq[w] = s.equipped[w]; any = true; }
      });
      if (any) out.equipped = eq;
    }
    if (s.cases && typeof s.cases === 'object' && !Array.isArray(s.cases)) {
      const cs = {};
      let any = false;
      Object.keys(s.cases).forEach(function (id) {
        const n = Number(s.cases[id]);
        if (isFinite(n) && n >= 0) { cs[id] = Math.floor(n); any = true; }
      });
      if (any) out.cases = cs;
    }
    if (Array.isArray(s.history)) {
      const hist = [];
      for (let i = 0; i < s.history.length && hist.length < 20; i++) {
        const h = s.history[i];
        if (!h || typeof h !== 'object') continue;
        const row = {};
        let any = false;
        Object.keys(h).forEach(function (f) {
          const v = h[f];
          if (typeof v === 'string') { row[f] = v.slice(0, 64); any = true; }
          else if (typeof v === 'boolean') { row[f] = v; any = true; }
          else if (typeof v === 'number' && isFinite(v)) { row[f] = v; any = true; }
        });
        if (any) hist.push(row);
      }
      out.history = hist;
    }
    return out;
  }

  function snapshot() {
    let snap = {};
    try { snap = Profile.exportCloud ? Profile.exportCloud() : {}; } catch (e) { snap = {}; }
    snap = sanitizeCloud(snap);
    snap.v = 1;
    snap.updatedAt = Date.now();
    return snap;
  }

  // profile — прежние поля (рыбки/статистика/экипировка/аватар),
  // extra — имя, настройки и раскладка кнопок. Отдельная ветка не требует
  // менять правила profile и работает вместе со старыми правилами базы.
  const EXTRA_KEYS = ['name', 'settings', 'touchLayout'];

  function splitData(data) {
    const profile = Object.assign({}, data);
    const extra = {};
    EXTRA_KEYS.forEach(function (k) {
      if (profile[k] !== undefined) {
        extra[k] = profile[k];
        delete profile[k];
      }
    });
    return { profile: profile, extra: extra };
  }

  function mergeExtra(profile, extra) {
    if (!profile && !extra) return null;
    const out = Object.assign({}, profile || {});
    if (extra && typeof extra === 'object') {
      EXTRA_KEYS.forEach(function (k) {
        if (extra[k] !== undefined) out[k] = extra[k];
      });
    }
    return out;
  }

  function writeSnapshot(u, data) {
    const parts = splitData(data);
    const upd = { profile: parts.profile };
    upd.extra = Object.keys(parts.extra).length ? parts.extra : null;
    return db.ref(BASE + '/' + u).update(upd);
  }

  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(function () { timer = null; pushNow(); }, ms === undefined ? PUSH_DELAY : ms);
  }

  function clearRetry() {
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  }

  // Автоповтор сохранения после обрыва связи: 4 с → 6.8 с → … → 30 с
  function scheduleRetry() {
    if (!uid || !db || !ready) return;
    if (retryTimer) return;
    const delay = retryDelay;
    retryDelay = Math.min(30000, Math.round(retryDelay * 1.7));
    retryTimer = setTimeout(function () {
      retryTimer = null;
      if (uid && db && ready && dirty) pushNow();
    }, delay);
  }

  function scheduleStartRetry(u) {
    if (startTimer) clearTimeout(startTimer);
    startTimer = setTimeout(function () {
      startTimer = null;
      if (uid === u && !ready && !starting) start(u);
    }, 6000);
  }

  function pushNow() {
    if (!uid || !db || !ready) return Promise.resolve(false);
    if (saving) { return Promise.resolve(false); }
    clearTimeout(timer); timer = null;
    clearRetry();
    saving = true;
    const u = uid;
    const myRev = rev;
    const data = snapshot();
    const at = data.updatedAt;
    setStatus('СОХРАНЕНИЕ В ОБЛАКО…', 'wait');
    return writeSnapshot(u, data).then(function () {
      saving = false;
      if (uid !== u) return false;
      metaTs = at;
      if (rev !== myRev) {
        dirty = true;
        savedRev = myRev;
        writeMeta();
        // изменения пришли во время записи — отправим ещё раз чуть позже
        schedule(500);
        return false;
      }
      dirty = false;
      savedRev = myRev;
      writeMeta();
      retryDelay = 4000;
      setStatus('СОХРАНЕНО В ОБЛАКЕ', 'ok');
      return true;
    }).catch(function (err) {
      saving = false;
      dirty = true;
      writeMeta();
      const why = String((err && (err.code || err.message)) || '');
      if (/PERMISSION_DENIED|permission|denied/i.test(why)) setStatus('ОБЛАКО ОТКЛОНИЛО ЗАПИСЬ — ПОВТОРИМ ПОЗЖЕ', 'bad');
      else setStatus('НЕТ СВЯЗИ С ОБЛАКОМ — ПОВТОРИМ ПОЗЖЕ', 'bad');
      scheduleRetry();
      return false;
    });
  }

  function start(u) {
    if (!u) return Promise.resolve(false);
    if ((starting || ready) && uid === u) return starting || Promise.resolve(true);
    stop();
    uid = u;
    const meta = readMeta(u);
    metaTs = meta.ts;
    dirty = meta.dirty;
    ready = false;
    rev = 0;
    savedRev = 0;
    setStatus('ЗАГРУЗКА ПРОГРЕССА…', 'wait');

    starting = (window.NetFB && NetFB.ensureDb ? NetFB.ensureDb() : Promise.reject(new Error('Firebase недоступен')))
      .then(function (database) {
        db = database;
        return db.ref(BASE + '/' + u).once('value').then(function (snap) {
          const val = snap.val() || {};
          if (val.profile && typeof val.profile === 'object') {
            return { remote: mergeExtra(val.profile, val.extra), legacy: false };
          }
          // старый путь market/accounts (до закрытия правил) — переносим один раз
          return db.ref('market/accounts/' + u + '/profile').once('value').then(function (old) {
            if (old.exists()) return { remote: mergeExtra(old.val(), val.extra), legacy: true };
            if (val.extra && typeof val.extra === 'object') return { remote: mergeExtra({}, val.extra), legacy: false };
            return { remote: null, legacy: false };
          }).catch(function () {
            if (val.extra && typeof val.extra === 'object') return { remote: mergeExtra({}, val.extra), legacy: false };
            return { remote: null, legacy: false };
          });
        });
      })
      .then(function (res) {
        if (uid !== u) return false;
        starting = null;
        ready = true;
        const legacy = !!(res && res.legacy);
        const remote = res && res.remote;
        const cleanupLegacy = function () {
          if (!legacy) return Promise.resolve();
          return db.ref('market/accounts/' + u).remove().catch(function () { });
        };
        const migrateNew = function () {
          if (!legacy) return Promise.resolve(true);
          return writeSnapshot(u, remote).then(cleanupLegacy).catch(function () {
            setStatus('НЕ УДАЛОСЬ ПЕРЕНЕСТИ ПРОФИЛЬ', 'bad');
            return false;
          });
        };
        if (remote && typeof remote === 'object') {
          const rAt = Number(remote.updatedAt) || 0;
          if (dirty && metaTs >= rAt) {
            // на этом устройстве есть несохранённые изменения — они новее облака
            return pushNow().then(function (ok) {
              if (ok) return cleanupLegacy().then(function () { return true; });
              return ok;
            });
          }
          if (!dirty && rAt <= metaTs) {
            return migrateNew().then(function (ok) {
              if (ok) setStatus('ПРОГРЕСС В ОБЛАКЕ АКТУАЛЕН', 'ok');
              return ok;
            });
          }
          const applied = applyRemote(remote);
          if (!applied) return applied;
          const after = legacy ? migrateNew() : Promise.resolve(true);
          return after.then(function (ok) {
            if (!ok) return ok;
            return fillMissingName(remote).then(function () { return true; });
          });
        }
        // первого облачного сохранения ещё нет — переносим текущий прогресс
        return pushNow();
      })
      .catch(function (err) {
        if (uid === u) { starting = null; ready = false; }
        const why = String((err && (err.code || err.message)) || '');
        if (/PERMISSION_DENIED|permission|denied/i.test(why)) setStatus('ОБЛАКО ОТКЛОНИЛО ЗАПРОС — ПРОВЕРЬТЕ ПРАВИЛА', 'bad');
        else setStatus('НЕТ СВЯЗИ С ОБЛАКОМ', 'bad');
        if (uid === u) scheduleStartRetry(u);
        return false;
      });
    return starting;
  }

  function stop() {
    clearTimeout(timer); timer = null;
    clearRetry();
    if (startTimer) { clearTimeout(startTimer); startTimer = null; }
    retryDelay = 4000;
    uid = null;
    db = null;
    starting = null;
    ready = false;
    saving = false;
    dirty = false;
    metaTs = 0;
    rev = 0;
    savedRev = 0;
  }

  function onProfileChange() {
    if (!uid || !ready || applying) return;
    rev++;
    dirty = true;
    writeMeta();
    schedule(PUSH_DELAY);
  }

  function flush() {
    if (!uid || !db || !ready) return;
    if (timer) { clearTimeout(timer); timer = null; }
    if (dirty || rev !== savedRev) pushNow();
  }

  function bindLifecycle() {
    if (listenersBound) return;
    listenersBound = true;
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) flush();
      else if (uid && !ready && !starting) start(uid);
    });
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    window.addEventListener('online', function () {
      if (!uid) return;
      if (!ready) start(uid);
      else if (dirty) { clearRetry(); pushNow(); }
    });
  }

  bindLifecycle();

  // Автозапуск, когда Firebase Auth сообщает о вошедшем пользователе.
  if (window.Auth) {
    try {
      Auth.onChange(function (u) {
        if (u) { if (uid !== u.uid) start(u.uid); }
        else stop();
      });
      Auth.whenReady().then(function (u) {
        if (u) start(u.uid);
      });
    } catch (e) { }
  }

  return {
    start: start,
    stop: stop,
    pushNow: pushNow,
    flush: flush,
    onProfileChange: onProfileChange,
    get uid() { return uid; },
    get ready() { return ready; },
    get dirty() { return dirty; },
    _sanitize: sanitizeCloud,
    _debug: function () {
      return { uid: uid, ready: ready, applying: applying, saving: saving, dirty: dirty, metaTs: metaTs, rev: rev, savedRev: savedRev };
    }
  };
})();
