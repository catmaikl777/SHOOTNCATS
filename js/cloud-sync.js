/* ============================================================
   SHOOT'N'CATS — облачное сохранение профиля аккаунта.
   Рыбки и инвентарь уже хранятся в market/users/<uid> (рынок),
   а здесь — опыт, статистика, кейсы, экипировка, история матчей
   в market/accounts/<uid>/profile (ветка market открыта правилами).
   ============================================================ */
window.CloudSync = (function () {
  'use strict';

  const BASE = 'market/accounts';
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
      if (window.Game && Game._renderProfileBar) Game._renderProfileBar();
      const prof = document.getElementById('profile');
      if (window.Game && Game._renderProfileScreen && prof && !prof.classList.contains('hidden')) Game._renderProfileScreen();
      if (window.Social && Social.syncSoon) Social.syncSoon();
    } catch (e) { }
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

  function snapshot() {
    let snap = {};
    try { snap = Profile.exportCloud ? Profile.exportCloud() : {}; } catch (e) { snap = {}; }
    snap.v = 1;
    snap.updatedAt = Date.now();
    return snap;
  }

  function schedule(ms) {
    clearTimeout(timer);
    timer = setTimeout(function () { timer = null; pushNow(); }, ms === undefined ? PUSH_DELAY : ms);
  }

  function pushNow() {
    if (!uid || !db || !ready) return Promise.resolve(false);
    if (saving) { return Promise.resolve(false); }
    clearTimeout(timer); timer = null;
    saving = true;
    const u = uid;
    const myRev = rev;
    const data = snapshot();
    const at = data.updatedAt;
    setStatus('СОХРАНЕНИЕ В ОБЛАКО…', 'wait');
    return db.ref(BASE + '/' + u + '/profile').set(data).then(function () {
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
      setStatus('СОХРАНЕНО В ОБЛАКЕ', 'ok');
      return true;
    }).catch(function () {
      saving = false;
      dirty = true;
      writeMeta();
      setStatus('НЕТ СВЯЗИ С ОБЛАКОМ — ПОВТОРИМ ПОЗЖЕ', 'bad');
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
        return db.ref(BASE + '/' + u + '/profile').once('value');
      })
      .then(function (snap) {
        if (uid !== u) return false;
        starting = null;
        ready = true;
        const remote = snap.val();
        if (remote && typeof remote === 'object') {
          const rAt = Number(remote.updatedAt) || 0;
          if (dirty && metaTs >= rAt) {
            // на этом устройстве есть несохранённые изменения — они новее облака
            return pushNow();
          }
          if (!dirty && rAt <= metaTs) {
            setStatus('ПРОГРЕСС В ОБЛАКЕ АКТУАЛЕН', 'ok');
            return true;
          }
          return applyRemote(remote);
        }
        // первого облачного сохранения ещё нет — переносим текущий прогресс
        return pushNow();
      })
      .catch(function () {
        if (uid === u) { starting = null; ready = false; }
        setStatus('НЕТ СВЯЗИ С ОБЛАКОМ', 'bad');
        return false;
      });
    return starting;
  }

  function stop() {
    clearTimeout(timer); timer = null;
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
    });
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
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
    _debug: function () {
      return { uid: uid, ready: ready, applying: applying, saving: saving, dirty: dirty, metaTs: metaTs, rev: rev, savedRev: savedRev };
    }
  };
})();
