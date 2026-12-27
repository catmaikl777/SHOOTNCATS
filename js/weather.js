// ============================================================
//  ПОГОДА И АТМОСФЕРА
//  Лёгкая процедурная система частиц на three.js Points/LineSegments:
//  · yard      — тёплая пыльца в воздухе и редкие листья, гонимые ветром
//  · warehouse — пылинки в лучах прожекторов
//  · docks     — дождь со штрихами капель и холодная морось
//  Частицы «заворачиваются» вокруг камеры, поэтому не зависят от размера карты.
// ============================================================
window.Weather = (function () {
  let scene = null, mapId = null, root = null;
  let quality = 1;
  let dust = null, leaves = null, rain = null;
  let dMax = 0, lMax = 0, rMax = 0, rActive = 0;
  let dPos = null, dMeta = null, lPos = null, lMeta = null, rPos = null, rMeta = null;
  let dCos = null, dSin = null, lCos = null, lSin = null;
  let windT = 0;
  let wxAcc = 0;

  const Q = [0, 0.55, 1.0, 1.5]; // множитель плотности по качеству (Low..Ultra)

  function disposeObj(o) {
    if (!o) return;
    if (o.parent) o.parent.remove(o);
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  }

  function dispose() {
    if (root && root.parent) root.parent.remove(root);
    disposeObj(dust); disposeObj(leaves); disposeObj(rain);
    dust = leaves = rain = null;
    dPos = dMeta = lPos = lMeta = rPos = rMeta = null;
    dCos = dSin = lCos = lSin = null;
    wxAcc = 0;
    dActive = 0; lActive = 0; rActive = 0;
    scene = null; mapId = null; root = null;
  }

  function rnd(a, b) { return a + Math.random() * (b - a); }

  // мягкие пылинки: тёплые на дворе, холодные в цеху и порту
  function makeDust(color, size, opacity) {
    const S = 34;
    dMax = 420;
    const pos = new Float32Array(dMax * 3);
    const meta = new Float32Array(dMax * 4); // vx, vy, vz, фаза
    for (let i = 0; i < dMax; i++) {
      pos[i * 3] = rnd(-S / 2, S / 2);
      pos[i * 3 + 1] = rnd(0.2, 9);
      pos[i * 3 + 2] = rnd(-S / 2, S / 2);
      meta[i * 4] = rnd(-0.18, 0.18);
      meta[i * 4 + 1] = rnd(-0.05, 0.12);
      meta[i * 4 + 2] = rnd(-0.18, 0.18);
      meta[i * 4 + 3] = rnd(0, 6.283);
    }
    // cos/sin фазы считаем один раз при создании: в цикле обновления
    // тригонометрия времени берётся на кадр, а не на каждую частицу
    const cosPh = new Float32Array(dMax), sinPh = new Float32Array(dMax);
    for (let i = 0; i < dMax; i++) {
      const ph = meta[i * 4 + 3];
      cosPh[i] = Math.cos(ph); sinPh[i] = Math.sin(ph);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({
      map: Tex.sprite('glow'), color: color, size: size, transparent: true,
      opacity: opacity, depthWrite: false, blending: THREE.AdditiveBlending,
      sizeAttenuation: true, fog: false
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    p.renderOrder = 5;
    dPos = pos; dMeta = meta; dCos = cosPh; dSin = sinPh;
    return p;
  }

  // листья: те же точки, но обычное смешивание и спрайт дыма как «комок»
  function makeLeaves() {
    const S = 36;
    lMax = 90;
    const pos = new Float32Array(lMax * 3);
    const meta = new Float32Array(lMax * 4); // vx, vy, vz, фаза
    for (let i = 0; i < lMax; i++) {
      pos[i * 3] = rnd(-S / 2, S / 2);
      pos[i * 3 + 1] = rnd(0.1, 5.5);
      pos[i * 3 + 2] = rnd(-S / 2, S / 2);
      meta[i * 4] = rnd(0.9, 2.4);      // ветер по X
      meta[i * 4 + 1] = rnd(-0.55, -0.18); // падение
      meta[i * 4 + 2] = rnd(-0.6, 0.6);
      meta[i * 4 + 3] = rnd(0, 6.283);
    }
    const cosPh = new Float32Array(lMax), sinPh = new Float32Array(lMax);
    for (let i = 0; i < lMax; i++) {
      const ph = meta[i * 4 + 3];
      cosPh[i] = Math.cos(ph); sinPh[i] = Math.sin(ph);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({
      map: Tex.sprite('smoke'), color: 0xc9802f, size: 0.26, transparent: true,
      opacity: 0.72, depthWrite: false, sizeAttenuation: true, fog: true
    });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    lPos = pos; lMeta = meta; lCos = cosPh; lSin = sinPh;
    return p;
  }

  // дождь: отрезки-штрихи, падающие с ветром
  function makeRain() {
    rMax = 1600;
    rPos = new Float32Array(rMax * 6);
    rMeta = new Float32Array(rMax * 4); // x, y, z, speed
    for (let i = 0; i < rMax; i++) {
      rMeta[i * 4] = rnd(-17, 17);
      rMeta[i * 4 + 1] = rnd(0, 16);
      rMeta[i * 4 + 2] = rnd(-17, 17);
      rMeta[i * 4 + 3] = rnd(17, 26);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(rPos, 6));
    const m = new THREE.LineBasicMaterial({
      color: 0xa9c8ff, transparent: true, opacity: 0.34, depthWrite: false,
      blending: THREE.AdditiveBlending, fog: false
    });
    const p = new THREE.LineSegments(g, m);
    p.frustumCulled = false;
    p.renderOrder = 6;
    return p;
  }

  function build(sc, id) {
    dispose();
    scene = sc;
    mapId = id || 'yard';
    root = new THREE.Group();
    root.name = 'weather';
    scene.add(root);

    if (mapId === 'docks') {
      dust = makeDust(0x8fb4ff, 0.075, 0.34);
      rain = makeRain();
      root.add(dust); root.add(rain);
    } else if (mapId === 'warehouse') {
      dust = makeDust(0xfff0d0, 0.085, 0.4);
      root.add(dust);
    } else {
      dust = makeDust(0xffe3b0, 0.1, 0.5);
      leaves = makeLeaves();
      root.add(dust); root.add(leaves);
    }
    applyQuality();
  }

  function applyQuality() {
    const k = Q[Math.max(0, Math.min(3, quality | 0))];
    if (!root) return;
    root.visible = k > 0;
    // Android: меньше частиц пыли, листьев и дождя — меньше перерисовки прозрачных спрайтов
    const pk = window.__IS_ANDROID__ ? 0.6 : 1;
    if (dust && dust.geometry) dust.geometry.setDrawRange(0, Math.round((mapId === 'docks' ? 180 : mapId === 'warehouse' ? 300 : 240) * k * pk));
    dActive = dust && dust.geometry ? dust.geometry.drawRange.count : 0;
    if (dActive === Infinity || dActive > dMax) dActive = dMax;
    if (leaves && leaves.geometry) {
      lActive = Math.min(lMax, Math.round(44 * k * pk));
      leaves.geometry.setDrawRange(0, lActive);
    }
    if (rain) {
      rActive = Math.min(rMax, Math.round((k >= 1.4 ? 1600 : 950) * Math.min(1, k) * pk));
      rain.geometry.setDrawRange(0, rActive * 2);
      rain.material.opacity = mapId === 'docks' ? 0.3 + 0.08 * k : 0.3;
    }
  }
  let dActive = 0, lActive = 0;

  function setQuality(q) {
    quality = q | 0;
    applyQuality();
  }

  function update(dt, time, cam) {
    if (!root || !root.visible) return;
    // частицы пересчитываем ~30 раз в секунду: на глаз неотличимо,
    // зато вдвое меньше тригонометрии и загрузки буферов каждый кадр
    wxAcc += dt;
    if (wxAcc < 0.033) return;
    dt = wxAcc;
    wxAcc = 0;
    const cx = cam ? cam.x : 0, cy = cam ? cam.y : 1.6, cz = cam ? cam.z : 0;
    const S = 34, H = S / 2;
    windT = time || 0;
    const gust = 0.7 + Math.sin(windT * 0.31) * 0.25 + Math.sin(windT * 0.83) * 0.1;

    if (dust && dActive > 0) {
      // sin(w*t+ф) = sin(w*t)*cos(ф) + cos(w*t)*sin(ф): фаза посчитана заранее
      const s06 = Math.sin(windT * 0.6), c06 = Math.cos(windT * 0.6);
      const s13 = Math.sin(windT * 1.3), c13 = Math.cos(windT * 1.3);
      const s05 = Math.sin(windT * 0.5), c05 = Math.cos(windT * 0.5);
      for (let i = 0; i < dActive; i++) {
        const j = i * 3, k = i * 4;
        const cp = dCos[i], sp = dSin[i];
        let x = dPos[j] + (dMeta[k] + (s06 * cp + c06 * sp) * 0.12) * dt;
        let y = dPos[j + 1] + (dMeta[k + 1] + (s13 * cp + c13 * sp) * 0.06) * dt;
        let z = dPos[j + 2] + (dMeta[k + 2] + (c05 * cp - s05 * sp) * 0.12) * dt;
        // заворачиваем в коробке вокруг камеры
        if (x < cx - H) x += S; else if (x > cx + H) x -= S;
        if (z < cz - H) z += S; else if (z > cz + H) z -= S;
        if (y < 0.05) y += 9; else if (y > 9.2) y -= 9;
        if (Math.abs(x - cx) > H || Math.abs(z - cz) > H) { x = cx + rnd(-H, H); z = cz + rnd(-H, H); }
        dPos[j] = x; dPos[j + 1] = y; dPos[j + 2] = z;
      }
      dust.geometry.attributes.position.needsUpdate = true;
    }

    if (leaves && lActive > 0) {
      const s21 = Math.sin(windT * 2.1), c21 = Math.cos(windT * 2.1);
      const s27 = Math.sin(windT * 2.7), c27 = Math.cos(windT * 2.7);
      const s17 = Math.sin(windT * 1.7), c17 = Math.cos(windT * 1.7);
      for (let i = 0; i < lActive; i++) {
        const j = i * 3, k = i * 4;
        const cp = lCos[i], sp = lSin[i];
        let x = lPos[j] + (lMeta[k] * gust + (s21 * cp + c21 * sp) * 0.5) * dt;
        let y = lPos[j + 1] + (lMeta[k + 1] + (c27 * cp - s27 * sp) * 0.22) * dt;
        let z = lPos[j + 2] + (lMeta[k + 2] + (c17 * cp - s17 * sp) * 0.4) * dt;
        if (x > cx + H) x -= S; else if (x < cx - H) x += S;
        if (z > cz + H) z -= S; else if (z < cz - H) z += S;
        if (y < -0.1) { y = rnd(4.5, 7.5); x = cx - H + rnd(0, S * 0.6); z = cz + rnd(-H, H); }
        lPos[j] = x; lPos[j + 1] = y; lPos[j + 2] = z;
      }
      leaves.geometry.attributes.position.needsUpdate = true;
    }

    if (rain && rActive > 0) {
      const wx = 0.14, wz = 0.05;
      for (let i = 0; i < rActive; i++) {
        const k = i * 4, j = i * 6;
        const sp = rMeta[k + 3];
        let x = rMeta[k] + wx * sp * dt;
        let y = rMeta[k + 1] - sp * dt;
        const z = rMeta[k + 2] + wz * sp * dt;
        if (y < -0.2) {
          y = rnd(11, 16);
          x = cx + rnd(-17, 17) - wx * 8;
          rMeta[k + 2] = cz + rnd(-17, 17) - wz * 8;
          rMeta[k] = x;
        } else if (Math.abs(x - cx) > 18 || Math.abs(rMeta[k + 2] - cz) > 18) {
          x = cx + rnd(-17, 17);
          rMeta[k + 2] = cz + rnd(-17, 17);
        }
        rMeta[k] = x; rMeta[k + 1] = y;
        const len = 0.55 + sp * 0.022;
        rPos[j] = x; rPos[j + 1] = y; rPos[j + 2] = rMeta[k + 2];
        rPos[j + 3] = x - wx * len * 2.2; rPos[j + 4] = y + len; rPos[j + 5] = rMeta[k + 2] - wz * len * 2.2;
      }
      rain.geometry.attributes.position.needsUpdate = true;
    }
  }

  return {
    build: build,
    dispose: dispose,
    setQuality: setQuality,
    update: update,
    get mapId() { return mapId; },
    get active() { return { dust: dActive, leaves: lActive, rain: rActive }; }
  };
})();
