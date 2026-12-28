/* ============================================================
   SHOOT'N'CATS — аккаунты игроков (Firebase Authentication).
   Вход через Google и по почте/паролю. Гостевой режим остаётся:
   без входа игрок играет со своим локальным ID uNNNNNNNN.
   ============================================================ */
window.Auth = (function () {
  'use strict';

  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const PENDING_KEY = 'dustyard.auth.pending.v1';
  const PROFILE_KEY = 'dustyard.profile.v1';
  const GUEST_PROFILE_KEY = 'dustyard.profile.guest.v1';
  const CLOUD_KEY_PREFIX = 'dustyard.cloudsync.v1.';

  let auth = null;
  let user = null;
  let readyPromise = null;
  let uiBound = false;
  let mode = 'login';
  let busy = false;
  let initError = '';
  let msg = { text: '', bad: false };
  let syncStatus = { text: '', kind: '' };
  const listeners = [];

  function $(id) { return document.getElementById(id); }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Не загрузился ' + src)); };
      document.head.appendChild(s);
    });
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      let done = false;
      const t = setTimeout(function () {
        if (done) return;
        done = true;
        reject(new Error('timeout'));
      }, ms);
      Promise.resolve(promise).then(function (v) {
        if (done) return;
        done = true;
        clearTimeout(t);
        resolve(v);
      }, function (e) {
        if (done) return;
        done = true;
        clearTimeout(t);
        reject(e);
      });
    });
  }

  function setPending(kind) {
    try { sessionStorage.setItem(PENDING_KEY, kind || 'google'); } catch (e) { }
  }
  function readPending() {
    try { return sessionStorage.getItem(PENDING_KEY) || ''; } catch (e) { return ''; }
  }
  function clearPending() {
    try { sessionStorage.removeItem(PENDING_KEY); } catch (e) { }
  }

  // Гостевой прогресс сохраняем перед входом и возвращаем после выхода,
  // чтобы данные аккаунта не смешивались с локальным профилем гостя.
  function backupGuestProfile() {
    try {
      const cur = localStorage.getItem(PROFILE_KEY);
      if (cur) localStorage.setItem(GUEST_PROFILE_KEY, cur);
    } catch (e) { }
  }
  function restoreGuestProfile() {
    try {
      const g = localStorage.getItem(GUEST_PROFILE_KEY);
      if (g) {
        localStorage.setItem(PROFILE_KEY, g);
        localStorage.removeItem(GUEST_PROFILE_KEY);
      }
    } catch (e) { }
  }

  function errorText(err) {
    const code = err && err.code ? String(err.code) : '';
    const raw = String((err && err.message) || err || '');
    const all = code + ' ' + raw;
    if (/CONFIGURATION_NOT_FOUND|configuration-not-found/i.test(all)) {
      return 'Вход пока не настроен: включите Email/Password и Google в Firebase Console → Authentication → Sign-in method.';
    }
    if (/OPERATION_NOT_ALLOWED|operation-not-allowed/i.test(all)) {
      return 'Этот способ входа не включён в Firebase Console → Authentication → Sign-in method.';
    }
    if (/UNAUTHORIZED_DOMAIN|unauthorized-domain/i.test(all)) {
      return 'Домен игры не добавлен в Firebase Console → Authentication → Settings → Authorized domains.';
    }
    if (raw === 'timeout' || /timeout|не загрузился/i.test(raw)) {
      return 'Сервер аккаунтов не отвечает. Проверьте интернет и попробуйте ещё раз.';
    }
    switch (code) {
      case 'auth/invalid-email': return 'Некорректный адрес почты.';
      case 'auth/missing-email': return 'Введите адрес почты.';
      case 'auth/missing-password': return 'Введите пароль.';
      case 'auth/weak-password': return 'Пароль слишком простой — нужно минимум 6 символов.';
      case 'auth/email-already-in-use': return 'Эта почта уже зарегистрирована — попробуйте войти.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials': return 'Неверная почта или пароль.';
      case 'auth/too-many-requests': return 'Слишком много попыток. Попробуйте позже.';
      case 'auth/network-request-failed': return 'Нет связи с сервером. Проверьте интернет.';
      case 'auth/popup-closed-by-user': return 'Вход через Google отменён.';
      case 'auth/popup-blocked': return 'Браузер заблокировал окно Google — перенаправляю…';
      case 'auth/cancelled-popup-request': return '';
      case 'auth/account-exists-with-different-credential':
        return 'Эта почта уже привязана к другому способу входа.';
      case 'auth/user-disabled': return 'Аккаунт заблокирован.';
      case 'auth/requires-recent-login': return 'Войдите заново, чтобы выполнить действие.';
      case 'auth/web-storage-unsupported': return 'Браузер не разрешает сохранение входа. Включите cookies/хранилище.';
      default:
        return 'Не удалось выполнить вход' + (code ? ' (' + code + ')' : raw ? ': ' + raw.slice(0, 120) : '') + '.';
    }
  }

  function isHandheld() {
    try {
      if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')) return true;
      if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    } catch (e) { }
    return false;
  }

  function ensureSdk() {
    if (window.firebase && window.firebase.auth) return Promise.resolve();
    if (window.NetFB && NetFB.ensureDb) {
      // NetFB уже загружает firebase-app-compat и инициализирует общее приложение
      return NetFB.ensureDb().then(function () {
        if (window.firebase && window.firebase.auth) return null;
        return loadScript(SDK + 'firebase-auth-compat.js');
      });
    }
    return loadScript(SDK + 'firebase-app-compat.js')
      .then(function () { return loadScript(SDK + 'firebase-auth-compat.js'); });
  }

  function notify() {
    renderEntry();
    renderUi();
    for (let i = 0; i < listeners.length; i++) {
      try { listeners[i](user); } catch (e) { }
    }
  }

  function init() {
    if (readyPromise) return readyPromise;
    readyPromise = withTimeout(ensureSdk(), 9000).then(function () {
      if (!window.firebase || !window.firebase.auth) throw new Error('auth sdk не загружен');
      auth = window.firebase.auth();
      initError = '';
      // локальный эмулятор Auth (как и ?emulator= у NetFB) — только для разработки
      try {
        const ahost = new URLSearchParams(location.search).get('authemulator');
        if (ahost && auth.useEmulator) {
          auth.useEmulator(/^https?:\/\//.test(ahost) ? ahost : 'http://' + ahost);
        }
      } catch (e) { }
      try {
        const sp = auth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL);
        if (sp && sp.catch) sp.catch(function () { });
      } catch (e) { }
      return new Promise(function (resolve) {
        const pending = readPending();
        let gotState = false;
        let redirectDone = !pending;
        let resolved = false;

        function tryResolve() {
          if (resolved || !gotState || !redirectDone) return;
          resolved = true;
          resolve(user);
        }

        auth.onAuthStateChanged(function (u) {
          user = u || null;
          gotState = true;
          notify();
          tryResolve();
        }, function (err) {
          initError = errorText(err);
          gotState = true;
          redirectDone = true;
          tryResolve();
        });

        if (auth.getRedirectResult) {
          auth.getRedirectResult().then(function (res) {
            if (res && res.user) {
              user = res.user;
              clearPending();
              notify();
            }
            redirectDone = true;
            clearPending();
            tryResolve();
          }).catch(function (err) {
            redirectDone = true;
            clearPending();
            const code = err && err.code;
            if (err && code !== 'auth/no-auth-event' && code !== 'auth/cancelled-popup-request') {
              showMsg(errorText(err), true);
            }
            tryResolve();
          });
          if (pending) {
            setTimeout(function () {
              if (!redirectDone) { redirectDone = true; tryResolve(); }
            }, 4500);
          }
        } else {
          redirectDone = true;
          tryResolve();
        }
      });
    }).catch(function (e) {
      initError = errorText(e);
      user = null;
      readyPromise = null;
      notify();
      return null;
    });
    return readyPromise;
  }

  function whenReady() {
    return init().then(function () { return user; }, function () { return null; });
  }

  function displayName() {
    if (!user) return 'ИГРОК';
    if (user.displayName) return String(user.displayName).slice(0, 24);
    if (user.email) return String(user.email).split('@')[0].slice(0, 24);
    return 'ИГРОК';
  }

  function providerLabel() {
    const p = (user && user.providerData) || [];
    for (let i = 0; i < p.length; i++) {
      if (p[i] && p[i].providerId === 'google.com') return 'GOOGLE';
    }
    for (let i = 0; i < p.length; i++) {
      if (p[i] && p[i].providerId === 'password') return 'ПОЧТА И ПАРОЛЬ';
    }
    return 'АККАУНТ';
  }

  function showMsg(text, bad) {
    msg = { text: text || '', bad: !!bad };
    renderMsg();
  }

  function renderMsg() {
    const el = $('authMsg');
    if (!el) return;
    if (!msg.text) {
      el.textContent = '';
      el.className = 'auth-msg hidden';
      return;
    }
    el.textContent = msg.text;
    el.className = 'auth-msg ' + (msg.bad ? 'bad' : 'ok');
  }

  function renderEntry() {
    const signed = !!user;
    const short = signed ? displayName().slice(0, 14) : '';
    const b = $('btnAccount');
    if (b) {
      b.textContent = signed ? '👤 ' + short : '👤 ВОЙТИ';
      b.title = signed ? ((user.email || 'аккаунт') + ' · нажмите, чтобы открыть аккаунт') : 'Войти через Google или по почте';
      b.classList.toggle('on', signed);
    }
    const pb = $('profAccountBtn');
    if (pb) pb.textContent = signed ? 'АККАУНТ · ' + short : 'АККАУНТ · ВОЙТИ';
  }

  function renderUi() {
    const modal = $('authModal');
    if (!modal) return;
    const signed = !!user;
    const signedBox = $('authSigned');
    const forms = $('authForms');
    if (signedBox) signedBox.classList.toggle('hidden', !signed);
    if (forms) forms.classList.toggle('hidden', signed);

    if (signed) {
      const nm = $('authUserName'); if (nm) nm.textContent = displayName();
      const em = $('authUserEmail'); if (em) em.textContent = user.email || 'вход через Google';
      const meta = $('authUserMeta'); if (meta) meta.textContent = providerLabel() + (user.uid ? ' · ID ' + user.uid : '');
      const st = $('authSync');
      if (st) {
        st.textContent = syncStatus.text || 'ПРОГРЕСС ХРАНИТСЯ В ОБЛАКЕ';
        st.className = 'auth-sync ' + (syncStatus.kind || 'ok');
      }
    }

    const sub = $('authSub');
    if (sub) sub.textContent = signed
      ? 'Аккаунт активен — прогресс сохраняется в облаке и доступен на других устройствах'
      : 'Войдите, чтобы сохранять прогресс между устройствами';

    const tl = $('authTabLogin'), tr = $('authTabReg');
    if (tl) tl.classList.toggle('on', mode === 'login');
    if (tr) tr.classList.toggle('on', mode === 'reg');
    const nw = $('authNameWrap');
    if (nw) nw.classList.toggle('hidden', mode !== 'reg');
    const subbtn = $('authSubmit');
    if (subbtn) subbtn.textContent = mode === 'reg' ? 'СОЗДАТЬ АККАУНТ' : (busy ? 'ВХОД…' : 'ВОЙТИ');
    const forgot = $('authForgot');
    if (forgot) forgot.classList.toggle('hidden', mode !== 'login');
    const guest = $('authGuest');
    if (guest) guest.textContent = signed ? 'ЗАКРЫТЬ' : 'ПРОДОЛЖИТЬ БЕЗ АККАУНТА';

    renderMsg();
  }

  function setBusy(v) {
    busy = !!v;
    ['authGoogle', 'authSubmit', 'authForgot', 'authLogout', 'authTabLogin', 'authTabReg'].forEach(function (id) {
      const el = $(id);
      if (el) el.disabled = busy;
    });
    const g = $('authGoogle');
    if (g) g.innerHTML = '<b>G</b> ' + (busy ? 'ПОДОЖДИТЕ…' : 'ВОЙТИ ЧЕРЕЗ GOOGLE');
    renderUi();
  }

  function setMode(next) {
    mode = next === 'reg' ? 'reg' : 'login';
    msg = { text: '', bad: false };
    renderUi();
    const el = mode === 'reg' ? $('authName') : $('authEmail');
    if (el) { try { el.focus(); } catch (e) { } }
  }

  function runtimeSignedIn(u) {
    msg = { text: 'Вход выполнен. Загружаем аккаунт…', bad: false };
    renderMsg();
    try { if (window.CloudSync && CloudSync.flush) CloudSync.flush(); } catch (e) { }
    setTimeout(function () { window.location.reload(); }, 220);
  }

  function signInGoogle() {
    if (busy) return;
    init().then(function () {
      if (!auth) {
        showMsg(initError || 'Сервер аккаунтов недоступен. Проверьте интернет.', true);
        return;
      }
      let provider;
      try {
        provider = new window.firebase.auth.GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
      } catch (e) {
        showMsg(errorText(e), true);
        return;
      }
      setBusy(true);
      msg = { text: '', bad: false };
      renderMsg();

      if (isHandheld()) {
        backupGuestProfile();
        setPending('google');
        showMsg('Перенаправление в Google…', false);
        auth.signInWithRedirect(provider).catch(function (err) {
          clearPending();
          setBusy(false);
          showMsg(errorText(err), true);
        });
        return;
      }

      backupGuestProfile();
      auth.signInWithPopup(provider).then(function (res) {
        if (res && res.user) runtimeSignedIn(res.user);
        else setBusy(false);
      }).catch(function (err) {
        const code = err && err.code;
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          backupGuestProfile();
          setPending('google');
          showMsg('Перенаправление в Google…', false);
          return auth.signInWithRedirect(provider).catch(function (e2) {
            clearPending();
            setBusy(false);
            showMsg(errorText(e2), true);
          });
        }
        setBusy(false);
        if (code === 'auth/cancelled-popup-request') return;
        if (code === 'auth/popup-closed-by-user') { showMsg('Вход через Google отменён.', true); return; }
        showMsg(errorText(err), true);
      });
    });
  }

  function submitEmail() {
    if (busy) return;
    init().then(function () {
      if (!auth) {
        showMsg(initError || 'Сервер аккаунтов недоступен. Проверьте интернет.', true);
        return;
      }
      const emailEl = $('authEmail');
      const passEl = $('authPassword');
      const nameEl = $('authName');
      const email = String(emailEl && emailEl.value || '').trim();
      const pass = String(passEl && passEl.value || '');
      if (!email) { showMsg('Введите адрес почты.', true); if (emailEl) emailEl.focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showMsg('Некорректный адрес почты.', true); if (emailEl) emailEl.focus(); return; }
      if (!pass) { showMsg('Введите пароль.', true); if (passEl) passEl.focus(); return; }
      if (mode === 'reg' && pass.length < 6) { showMsg('Пароль слишком короткий — нужно минимум 6 символов.', true); if (passEl) passEl.focus(); return; }

      setBusy(true);
      msg = { text: '', bad: false };
      renderMsg();
      backupGuestProfile();
      let task;
      if (mode === 'reg') {
        const nick = String(nameEl && nameEl.value || '').trim().slice(0, 24);
        task = auth.createUserWithEmailAndPassword(email, pass).then(function (cred) {
          if (nick && cred && cred.user && cred.user.updateProfile) {
            return cred.user.updateProfile({ displayName: nick }).catch(function () { }).then(function () { return cred; });
          }
          return cred;
        });
      } else {
        task = auth.signInWithEmailAndPassword(email, pass);
      }
      task.then(function (cred) {
        if (cred && cred.user) runtimeSignedIn(cred.user);
        else setBusy(false);
      }).catch(function (err) {
        setBusy(false);
        showMsg(errorText(err), true);
      });
    });
  }

  function sendReset() {
    if (busy) return;
    init().then(function () {
      if (!auth) { showMsg(initError || 'Сервер аккаунтов недоступен.', true); return; }
      const emailEl = $('authEmail');
      const email = String(emailEl && emailEl.value || '').trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showMsg('Введите почту, на которую зарегистрирован аккаунт.', true);
        if (emailEl) emailEl.focus();
        return;
      }
      setBusy(true);
      auth.sendPasswordResetEmail(email).then(function () {
        setBusy(false);
        showMsg('Письмо для сброса пароля отправлено на ' + email + '.', false);
      }).catch(function (err) {
        setBusy(false);
        showMsg(errorText(err), true);
      });
    });
  }

  function logout() {
    if (busy) return;
    const wasUid = user && user.uid;
    setBusy(true);
    const done = function () {
      try { if (window.CloudSync) CloudSync.stop(); } catch (e) { }
      try { if (wasUid) localStorage.removeItem(CLOUD_KEY_PREFIX + wasUid); } catch (e) { }
      restoreGuestProfile();
      window.location.reload();
    };
    if (!auth) { done(); return; }
    auth.signOut().then(done).catch(function (err) {
      setBusy(false);
      showMsg(errorText(err), true);
    });
  }

  function open() {
    const modal = $('authModal');
    if (!modal) return;
    if (window.Snd && Snd.ui) Snd.ui();
    modal.classList.remove('hidden');
    init();
    renderEntry();
    renderUi();
    if (!user && initError && !msg.text) {
      init().then(function () {
        if (!user && initError && !msg.text) showMsg(initError, true);
      });
    }
    setTimeout(function () {
      const el = user ? $('authLogout') : (mode === 'reg' ? $('authName') : $('authEmail'));
      if (el && el.focus) { try { el.focus(); } catch (e) { } }
    }, 60);
  }

  function close() {
    const modal = $('authModal');
    if (modal) modal.classList.add('hidden');
  }

  function bindUi() {
    if (uiBound) return;
    uiBound = true;
    const modal = $('authModal');
    if (!modal) return;

    const openIds = ['btnAccount', 'profAccountBtn'];
    openIds.forEach(function (id) {
      const b = $(id);
      if (b) b.addEventListener('click', function () { open(); });
    });
    const x = $('authClose');
    if (x) x.addEventListener('click', function () { if (window.Snd && Snd.ui) Snd.ui(); close(); });
    const guest = $('authGuest');
    if (guest) guest.addEventListener('click', function () { if (window.Snd && Snd.ui) Snd.ui(); close(); });
    modal.addEventListener('click', function (e) {
      if (e.target === modal) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) close();
    });

    const g = $('authGoogle');
    if (g) g.addEventListener('click', signInGoogle);
    const submit = $('authSubmit');
    if (submit) submit.addEventListener('click', submitEmail);
    const forgot = $('authForgot');
    if (forgot) forgot.addEventListener('click', sendReset);
    const logoutBtn = $('authLogout');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);
    const tl = $('authTabLogin');
    if (tl) tl.addEventListener('click', function () { if (!busy) setMode('login'); });
    const tr = $('authTabReg');
    if (tr) tr.addEventListener('click', function () { if (!busy) setMode('reg'); });
    ['authEmail', 'authPassword', 'authName'].forEach(function (id) {
      const el = $(id);
      if (el) el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); if (mode === 'login' || id !== 'authEmail') submitEmail(); }
      });
    });

    renderEntry();
    init();
  }

  function notifySync(text, kind) {
    syncStatus = { text: text || '', kind: kind || '' };
    const st = $('authSync');
    if (st) {
      st.textContent = syncStatus.text || 'ПРОГРЕСС ХРАНИТСЯ В ОБЛАКЕ';
      st.className = 'auth-sync ' + (syncStatus.kind || 'ok');
    }
  }

  function onChange(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindUi);
  } else {
    bindUi();
  }

  return {
    init: init,
    whenReady: whenReady,
    open: open,
    close: close,
    onChange: onChange,
    notifySync: notifySync,
    signOut: logout,
    get uid() { return user ? user.uid : null; },
    get user() { return user; },
    get email() { return user && user.email ? user.email : ''; },
    get displayName() { return displayName(); },
    _debug: function () {
      return { uid: user ? user.uid : null, email: user ? user.email : '', provider: user ? providerLabel() : '', initError: initError, busy: busy, sync: syncStatus };
    }
  };
})();
