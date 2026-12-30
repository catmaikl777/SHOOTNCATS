/* ============================================================
   SHOOT'N'CATS — проверка обновлений игры.
   Service worker держит оболочку в офлайн-кэше. Когда выходит новая
   версия (меняется sw.js), браузер устанавливает новый воркер, тот
   забирает управление, а страница замечает смену контроллера и
   показывает игроку баннер + системное уведомление «Доступно обновление».
   ============================================================ */
window.Update = (function () {
  'use strict';

  const CHECK_MS = 3 * 60 * 1000;
  let reg = null;
  let hadController = false;
  let prompted = false;
  let reloading = false;
  let checkBusy = false;
  let timer = null;
  let started = false;

  function $(id) { return document.getElementById(id); }

  function supported() {
    return typeof navigator !== 'undefined' && 'serviceWorker' in navigator &&
      (location.protocol === 'http:' || location.protocol === 'https:');
  }

  function bindUi() {
    const btnApply = $('ubApply');
    const btnLater = $('ubLater');
    if (btnApply) btnApply.addEventListener('click', applyUpdate);
    if (btnLater) btnLater.addEventListener('click', hideBanner);
  }

  function showBanner() {
    const el = $('updateBanner');
    if (el) el.classList.remove('hidden');
  }

  function hideBanner() {
    const el = $('updateBanner');
    if (el) el.classList.add('hidden');
  }

  function showSystem() {
    try {
      if (window.Social && typeof Social.systemNotify === 'function') {
        Social.systemNotify(
          'Доступно обновление',
          'Вышла новая версия SHOOT\'N\'CATS — нажмите, чтобы обновить игру',
          { kind: 'update', t: 'update', tag: 'sc-update', update: true }
        );
      }
    } catch (e) { }
  }

  function promptUpdate() {
    if (prompted) return;
    prompted = true;
    showBanner();
    showSystem();
  }

  function onControllerChange() {
    if (!hadController) {
      // первая установка service worker: страница и так загружена свежей
      hadController = true;
      return;
    }
    promptUpdate();
  }

  function applyUpdate() {
    if (reloading) return;
    reloading = true;
    hideBanner();
    function doReload() {
      try { location.reload(); } catch (e) {
        try { location.href = location.href; } catch (e2) { }
      }
    }
    if (reg && reg.waiting) {
      try { reg.waiting.postMessage({ t: 'SKIP_WAITING' }); } catch (e) { }
      try {
        navigator.serviceWorker.addEventListener('controllerchange', doReload, { once: true });
      } catch (e) { }
      setTimeout(doReload, 1200);
      return;
    }
    doReload();
  }

  function trackWorker(worker) {
    if (!worker) return;
    if (worker.state === 'installed' && hadController) promptUpdate();
    worker.addEventListener('statechange', function () {
      if (worker.state === 'installed' && hadController) promptUpdate();
    });
  }

  function check() {
    if (!reg || checkBusy) return Promise.resolve(false);
    if (reg.waiting && hadController) promptUpdate();
    checkBusy = true;
    let p;
    try { p = reg.update(); } catch (e) { checkBusy = false; return Promise.resolve(false); }
    return Promise.resolve(p).catch(function () { return null; }).then(function () {
      checkBusy = false;
      if (reg && reg.waiting && hadController) promptUpdate();
      return true;
    });
  }

  function watch(registration) {
    reg = registration;
    trackWorker(reg.installing);
    if (reg.waiting && hadController) promptUpdate();
    try {
      reg.addEventListener('updatefound', function () { trackWorker(reg.installing); });
    } catch (e) { }
  }

  function init() {
    if (started) return;
    started = true;
    bindUi();
    // В нативном APK сайт лежит внутри приложения: service worker и веб-обновления не нужны
    try {
      if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return;
    } catch (e) { }
    if (!supported()) return;
    try { hadController = !!navigator.serviceWorker.controller; } catch (e) { hadController = false; }
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    navigator.serviceWorker.addEventListener('message', function (ev) {
      const d = ev && ev.data;
      if (!d) return;
      if (d.t === 'update' || d.kind === 'update' || d.t === 'sw-update') {
        promptUpdate();
        if (d.action === 'update') applyUpdate();
      }
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (registration) {
      watch(registration);
      if (navigator.serviceWorker.controller) hadController = true;
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) check();
      });
      window.addEventListener('online', check);
      window.addEventListener('focus', function () { check(); });
      if (timer) clearInterval(timer);
      timer = setInterval(check, CHECK_MS);
      setTimeout(check, 1200);
    }).catch(function () {
      // file:// или браузер без service worker — игра работает без проверки обновлений
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return {
    init: init,
    check: check,
    apply: applyUpdate,
    dismiss: hideBanner,
    _debug: function () {
      return {
        supported: supported(), hadController: hadController, prompted: prompted,
        hasReg: !!reg, waiting: !!(reg && reg.waiting), reloading: reloading
      };
    },
    _show: promptUpdate
  };
})();
