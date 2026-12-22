// ============================================================
//  ЕЖЕДНЕВНЫЕ ЗАДАНИЯ
//  Прогресс хранится в Profile.data.daily и сбрасывается в полночь
//  по локальному времени. Награда — рыбки (валюта рынка).
// ============================================================
window.Missions = (function () {
  'use strict';

  const DEFS = [
    { id: 'kills',   icon: '⚔', title: 'ЛИКВИДАТОР',     desc: 'Уничтожить 12 противников',        goal: 12, reward: 90 },
    { id: 'heads',   icon: '◎', title: 'МЕТКИЙ ГЛАЗ',    desc: '5 попаданий в голову',             goal: 5,  reward: 80 },
    { id: 'matches', icon: '★', title: 'БОЕВОЙ ВЫХОД',   desc: 'Сыграть 2 матча до конца',         goal: 2,  reward: 70 },
    { id: 'wins',    icon: '♛', title: 'ПОБЕДИТЕЛЬ',     desc: 'Одержать 1 победу в матче',        goal: 1,  reward: 150 }
  ];

  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function store() {
    if (!window.Profile || !Profile.data) return null;
    const d = Profile.data;
    if (!d.daily || typeof d.daily !== 'object' || d.daily.date !== todayKey()) {
      d.daily = { date: todayKey(), progress: {}, claimed: {} };
      try { Profile.save(); } catch (e) { }
    }
    if (!d.daily.progress) d.daily.progress = {};
    if (!d.daily.claimed) d.daily.claimed = {};
    return d.daily;
  }

  function defById(id) {
    for (let i = 0; i < DEFS.length; i++) if (DEFS[i].id === id) return DEFS[i];
    return null;
  }

  function list() {
    const st = store();
    return DEFS.map(function (m) {
      const prog = st ? Math.min(m.goal, st.progress[m.id] || 0) : 0;
      const claimed = !!(st && st.claimed[m.id]);
      return {
        id: m.id, icon: m.icon, title: m.title, desc: m.desc,
        goal: m.goal, reward: m.reward, progress: prog,
        done: prog >= m.goal, claimed: claimed,
        canClaim: prog >= m.goal && !claimed
      };
    });
  }

  function claimableCount() {
    let n = 0;
    list().forEach(function (m) { if (m.canClaim) n++; });
    return n;
  }

  // увеличивает прогресс; возвращает массив id задач, которые только что закрылись
  function bump(id, n) {
    const st = store();
    if (!st) return [];
    const def = defById(id);
    if (!def) return [];
    const before = Math.min(def.goal, st.progress[id] || 0);
    const after = Math.min(def.goal, before + (n || 1));
    if (after !== before) {
      st.progress[id] = after;
      try { Profile.save(); } catch (e) { }
    }
    return (before < def.goal && after >= def.goal) ? [id] : [];
  }

  function onKill(head) {
    let done = bump('kills', 1);
    if (head) done = done.concat(bump('heads', 1));
    return done;
  }

  function onMatch(won) {
    let done = bump('matches', 1);
    if (won) done = done.concat(bump('wins', 1));
    return done;
  }

  function claim(id) {
    const st = store();
    const def = defById(id);
    if (!st || !def) return 0;
    if ((st.progress[id] || 0) < def.goal || st.claimed[id]) return 0;
    st.claimed[id] = true;
    Profile.addFish(def.reward);
    try { Profile.save(); } catch (e) { }
    return def.reward;
  }

  // время до сброса заданий (мс)
  function timeLeft() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    return Math.max(0, next.getTime() - now.getTime());
  }

  return {
    list: list,
    claim: claim,
    claimableCount: claimableCount,
    onKill: onKill,
    onMatch: onMatch,
    timeLeft: timeLeft
  };
})();
