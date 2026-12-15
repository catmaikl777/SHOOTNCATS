// ============================================================
//  ГОЛОСОВОЙ ЧАТ
//  Микрофон добавляется в те же WebRTC-соединения, что несёт
//  данные игры (см. net-rtc.js). Firebase для голоса не нужен.
//  Включается одной кнопкой «МИК» в HUD; по умолчанию выключен.
// ============================================================
window.Voice = (function () {
  let stream = null;
  let enabled = false;
  let lastError = '';
  const audios = new Map();   // peerId -> HTMLAudioElement

  function supported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.RTCPeerConnection);
  }

  function enable() {
    if (!supported()) { lastError = 'Нет доступа к микрофону'; return Promise.resolve(false); }
    if (enabled && stream) return Promise.resolve(true);
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    }).then(function (s) {
      stream = s;
      enabled = true;
      lastError = '';
      if (window.RTC && RTC.refresh) RTC.refresh();
      return true;
    }).catch(function (err) {
      lastError = (err && err.name === 'NotAllowedError') ? 'Микрофон запрещён' : 'Микрофон недоступен';
      return false;
    });
  }

  function disable() {
    if (!enabled && !stream) return;
    enabled = false;
    if (stream) {
      stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { } });
      stream = null;
    }
    if (window.RTC && RTC.refresh) RTC.refresh();
  }

  function toggle() {
    if (enabled) { disable(); return Promise.resolve(false); }
    return enable();
  }

  // пришёл голос от игрока
  function onTrack(peerId, ev) {
    let a = audios.get(peerId);
    if (!a) {
      a = document.createElement('audio');
      a.autoplay = true;
      a.playsInline = true;
      a.style.display = 'none';
      document.body.appendChild(a);
      audios.set(peerId, a);
    }
    let src = ev.streams && ev.streams[0] ? ev.streams[0] : null;
    if (!src) {
      src = new MediaStream();
      src.addTrack(ev.track);
    }
    a.srcObject = src;
    const p = a.play();
    if (p && p.catch) p.catch(function () { });
  }

  function onPeerGone(peerId) {
    const a = audios.get(peerId);
    if (!a) return;
    try { a.pause(); a.srcObject = null; } catch (e) { }
    if (a.parentNode) a.parentNode.removeChild(a);
    audios.delete(peerId);
  }

  function stopAll() {
    disable();
    Array.from(audios.keys()).forEach(onPeerGone);
  }

  return {
    supported: supported,
    enable: enable,
    disable: disable,
    toggle: toggle,
    onTrack: onTrack,
    onPeerGone: onPeerGone,
    stopAll: stopAll,
    get enabled() { return enabled; },
    get stream() { return stream; },
    get error() { return lastError; },
    get heard() { return audios.size; }
  };
})();
