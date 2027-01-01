/* ============================================================
   SHOOT'N'CATS — модели оружия и котов-бойцов
   Собраны из примитивов, но с шерстью, мордой, ушами и хвостом.
   ============================================================ */
window.Models = (function () {
  'use strict';

  const mats = {};
  function M(name, color, rough, metal, emissive) {
    if (!mats[name]) {
      const m = new THREE.MeshStandardMaterial({
        color: color,
        roughness: rough === undefined ? 0.6 : rough,
        metalness: metal === undefined ? 0.2 : metal,
        emissive: emissive || 0x000000,
        emissiveIntensity: emissive ? 1.4 : 0
      });
      // мелкие детали (когти, усы, рот) не рисуем в карту теней и без чтения теней
      if (name === 'claw' || name === 'whisker' || name === 'mouth') m.userData.noShadow = true;
      mats[name] = m;
    }
    return mats[name];
  }
  function noSh(m) { if (m) m.userData.noShadow = true; return m; }

  function bx(w, h, d, x, y, z, mat, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function cyl(r1, r2, h, x, y, z, mat, parent, seg) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 10), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    m.castShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function cap(r, len, x, y, z, mat, parent, seg) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 5, seg || 12), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function sph(r, x, y, z, mat, parent, seg) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg || 14, Math.max(8, (seg || 14) - 2)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    if (parent) parent.add(m);
    return m;
  }

  // Android: меньше сегментов на когтях/лапах — нагрузка на GPU заметно ниже,
  // силуэт на экране телефона не меняется.
  function segCount(n, min) {
    if (!window.__IS_ANDROID__) return n;
    return Math.max(min || 2, Math.round(n * 0.62));
  }

  // Изогнутый коготь: сужающаяся трубка по параболе, направлена в -Z и загнута вниз.
  function curvedClawGeo(len, r0, bend, seg, ringSeg) {
    const N = segCount(seg || 7, 3), S = segCount(ringSeg || 6, 4);
    const pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const z = -len * t;
      const y = -(bend || 0) * t * t;
      const r = Math.max(0.0006, r0 * Math.pow(1 - t, 1.16));
      for (let j = 0; j < S; j++) {
        const a = (j / S) * Math.PI * 2;
        pos.push(Math.cos(a) * r, y + Math.sin(a) * r, z);
      }
    }
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < S; j++) {
        const a = i * S + j, b = i * S + (j + 1) % S;
        const c = (i + 1) * S + j, d = (i + 1) * S + (j + 1) % S;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  function curvedClawMesh(mat, len, r0, bend, seg, ringSeg) {
    const m = new THREE.Mesh(curvedClawGeo(len, r0, bend, seg, ringSeg), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  // Android: веер из четырёх когтей одним мешем — один draw call и один шарнир
  // вместо четырёх. Форма и разворот те же, анимация раскрытия/втягивания работает
  // масштабом и поворотом всего веера.
  function curvedClawFanGeo(positions, seg, ringSeg) {
    const N = segCount(seg || 8, 4), S = segCount(ringSeg || 6, 4);
    const pos = [], idx = [];
    let base = 0;
    for (let k = 0; k < positions.length; k++) {
      const p = positions[k];
      const len = p.len, r0 = p.r0, bend = p.bend || 0;
      const yaw = p.yaw || 0, cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const z = -len * t;
        const y = -bend * t * t;
        const r = Math.max(0.0006, r0 * Math.pow(1 - t, 1.16));
        for (let j = 0; j < S; j++) {
          const a = (j / S) * Math.PI * 2;
          const dx = Math.cos(a) * r, dz = z;
          pos.push(p.x + dx * cy + dz * sy, p.y + y + Math.sin(a) * r, p.z - dx * sy + dz * cy);
        }
      }
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < S; j++) {
          const a = base + i * S + j, b = base + i * S + (j + 1) % S;
          const c = base + (i + 1) * S + j, d = base + (i + 1) * S + (j + 1) % S;
          idx.push(a, c, b, b, c, d);
        }
      }
      base += (N + 1) * S;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // Плоский клинок произвольного контура: координаты shape — (вперёд, вверх),
  // после поворота «вперёд» становится -Z, толщина ложится по X.
  function bladeGeo(points, thickness, bevel) {
    const sh = new THREE.Shape();
    sh.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) sh.lineTo(points[i][0], points[i][1]);
    sh.closePath();
    // На Android клинок без фаски: убирает лишние рёбра и треугольники.
    const bev = !window.__IS_ANDROID__;
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: thickness, bevelEnabled: bev,
      bevelThickness: bevel || 0.0015, bevelSize: bevel || 0.0015,
      bevelSegments: bev ? 2 : 0, steps: 1, curveSegments: 1
    });
    geo.translate(0, 0, -thickness / 2);
    geo.rotateY(Math.PI / 2);
    geo.computeVertexNormals();
    return geo;
  }

  // Склейка статических мешей внутри одной группы по материалам.
  // Кот собран из десятков примитивов, и каждый рисовался отдельным
  // draw call'ом (и в основном проходе, и в карте теней). Группы
  // (ноги, руки, голова, хвост) остаются — анимация не страдает.
  function mergeStatic(group) {
    const buckets = new Map();
    const kids = group.children.slice();
    for (let i = 0; i < kids.length; i++) {
      const ch = kids[i];
      if (!ch.isMesh || ch.isSkinnedMesh || Array.isArray(ch.material)) continue;
      let arr = buckets.get(ch.material);
      if (!arr) { arr = []; buckets.set(ch.material, arr); }
      arr.push(ch);
    }
    buckets.forEach(function (list, mat) {
      if (list.length < 2) return;
      let total = 0;
      const geos = list.map(function (m) {
        m.updateMatrix();
        const src = m.geometry;
        const g = src.index ? src.toNonIndexed() : src.clone();
        g.applyMatrix4(m.matrix);
        total += g.attributes.position.count;
        return g;
      });
      const pos = new Float32Array(total * 3);
      const nor = new Float32Array(total * 3);
      const uv = new Float32Array(total * 2);
      let off = 0;
      geos.forEach(function (g) {
        const n = g.attributes.position.count;
        pos.set(g.attributes.position.array, off * 3);
        if (g.attributes.normal) nor.set(g.attributes.normal.array, off * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2);
        off += n;
        g.dispose();
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      list.forEach(function (m) {
        group.remove(m);
        m.geometry.dispose();
      });
    });
  }

  function mergeTree(root) {
    const groups = [];
    root.traverse(function (o) { if (o.isGroup) groups.push(o); });
    for (let i = groups.length - 1; i >= 0; i--) mergeStatic(groups[i]);
  }

  // ============================================================
  //  ПОРОДЫ / ОКРАСЫ
  // ============================================================
  const CATS = [
    { id: 0, name: 'РЫЖИЙ', fur: 0xc98a48, belly: 0xf0ddc0, ear: 0xe3a3a3, eye: 0x94e86a, vest: 0x5b5a45, accent: 0xffa63a },
    { id: 1, name: 'ЧЁРНЫЙ', fur: 0x35353d, belly: 0x4d4d56, ear: 0xc98f8f, eye: 0xffcc55, vest: 0x333c47, accent: 0x63c8ff },
    { id: 2, name: 'СЕРЫЙ', fur: 0x8d9199, belly: 0xdad8d1, ear: 0xd6a0a0, eye: 0x6ad4ff, vest: 0x464c3d, accent: 0x8dff6a },
    { id: 3, name: 'БЕЛЫЙ', fur: 0xdcd8cc, belly: 0xf6f3ea, ear: 0xe6b2b2, eye: 0x7de3a4, vest: 0x4b4054, accent: 0xff74d8 }
  ];

  function catIndex(i) {
    const n = CATS.length;
    return ((i | 0) % n + n) % n;
  }

  function furMaterial(color) {
    if (window.__IS_ANDROID__) {
      return new THREE.MeshStandardMaterial({
        color: color,
        map: Tex.get('fur'),
        bumpMap: Tex.bump('fur'),
        bumpScale: 0.008,
        roughness: 0.94,
        metalness: 0.0
      });
    }
    const mat = new THREE.MeshPhysicalMaterial({
      color: color,
      map: Tex.get('fur'),
      bumpMap: Tex.bump('fur'),
      bumpScale: 0.008,
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.18,
      sheenColor: new THREE.Color(0xffc59a),
      sheenRoughness: 0.72,
      clearcoat: 0.025,
      clearcoatRoughness: 0.8
    });
    return mat;
  }

  function catMats(idx) {
    const c = CATS[idx];
    return {
      c: c,
      fur: furMaterial(c.fur),
      belly: noSh(furMaterial(c.belly)),
      ear: noSh(new THREE.MeshStandardMaterial({ color: c.ear, roughness: 0.85, metalness: 0 })),
      eye: noSh(new THREE.MeshStandardMaterial({ color: c.eye, emissive: c.eye, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0 })),
      pupil: noSh(new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.2, metalness: 0 })),
      glint: noSh(new THREE.MeshBasicMaterial({ color: 0xffffff })),
      vest: new THREE.MeshStandardMaterial({ color: c.vest, roughness: 0.78, metalness: 0.12 }),
      strap: noSh(new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.88, metalness: 0.05 })),
      accent: noSh(new THREE.MeshStandardMaterial({ color: c.accent, roughness: 0.45, metalness: 0.3 })),
      metal: noSh(new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.4, metalness: 0.8 })),
      pad: noSh(new THREE.MeshStandardMaterial({ color: 0xe79a9a, roughness: 0.72, metalness: 0 }))
    };
  }

  // ============================================================
  //  ЛАПА (для вида от первого лица)
  // ============================================================
  function pawMesh(furMat, padMat, mirror) {
    const g = new THREE.Group();
    const clawMat = M('claw', 0xd9d2c2, 0.5, 0.1);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), furMat);
    palm.scale.set(1.06, 0.9, 1.28);
    g.add(palm);
    // пушистое запястье прикрывает стык с предплечьем
    const cuff = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10), furMat);
    cuff.scale.set(1.1, 1.0, 0.85);
    cuff.position.set(0, 0.004, 0.048);
    g.add(cuff);
    // три передних пальца: сустав, подушечка и изогнутый коготь
    for (let i = -1; i <= 1; i++) {
      const tx = i * 0.026;
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 10, 8), furMat);
      toe.position.set(tx, 0.013, -0.054 - Math.abs(i) * 0.006);
      toe.scale.set(1, 0.94, 1.5);
      g.add(toe);
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 8, 6), furMat);
      knuckle.position.set(tx, 0.024, -0.04);
      g.add(knuckle);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.0072, 0.024, 6), clawMat);
      claw.rotation.x = -Math.PI / 2 + 0.28;
      claw.rotation.z = i * 0.1;
      claw.position.set(tx, 0.004, -0.084);
      g.add(claw);
    }
    // отставленный большой палец сбоку
    const sx = mirror ? 1 : -1;
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), furMat);
    thumb.position.set(sx * 0.04, 0.006, -0.022);
    thumb.scale.set(1, 0.9, 1.35);
    g.add(thumb);
    const thumbClaw = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.018, 6), clawMat);
    thumbClaw.rotation.set(-Math.PI / 2 + 0.35, 0, sx * -0.45);
    thumbClaw.position.set(sx * 0.05, 0.0, -0.04);
    g.add(thumbClaw);
    // подушечки: большая сбоку и маленькая у пальцев
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 8), padMat);
    pad.scale.set(1.25, 0.42, 1.05);
    pad.position.set(mirror ? 0.038 : -0.038, 0.027, -0.006);
    g.add(pad);
    const pad2 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), padMat);
    pad2.scale.set(1.0, 0.45, 1.1);
    pad2.position.set(mirror ? 0.02 : -0.02, 0.022, -0.034);
    g.add(pad2);
    return g;
  }

  // ============================================================
  //  ОРУЖИЕ В ЛАПАХ (вид от первого лица)
  // ============================================================
  // ============================================================
  //  РЫБА-БОМБА
  // ============================================================
  // ============================================================
  //  ОРУЖИЕ, ЛЕЖАЩЕЕ НА ЗЕМЛЕ (упрощённый силуэт без лап)
  // ============================================================
  function buildWeaponProp(kind) {
    if (kind === 'claws' || kind === 'karambit' || kind === 'butterfly') {
      const w = buildWeaponRaw(kind, null, 0, true);
      mergeTree(w);
      w.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      w.rotation.z = Math.PI / 2;
      w.position.y = 0.1;
      return w;
    }
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: 0x4b5056, roughness: 0.55, metalness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x25282c, roughness: 0.72, metalness: 0.15 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x7d4a22, roughness: 0.8, metalness: 0 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.35, metalness: 0.75 });
    function part(w, h, d, x, y, z, mat) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true; m.receiveShadow = true;
      g.add(m);
      return m;
    }
    if (kind === 'bazooka' || kind === 'grom' || kind === 'kope') {
      const kope = kind === 'kope';
      const grom = kind === 'grom';
      part(0.11, 0.11, kope ? 1.05 : grom ? 0.86 : 0.95, 0, 0, 0, metal);
      part(0.12, 0.12, 0.1, 0, 0, kope ? -0.56 : -0.5, dark);
      part(0.05, 0.1, 0.06, 0, -0.1, 0.05, wood);
      if (grom) part(0.17, 0.14, 0.14, 0, -0.05, 0, dark);
      g.rotation.z = Math.PI / 2;
      g.position.y = 0.1;
      return g;
    }
    if (kind === 'grenade') {
      part(0.11, 0.11, 0.13, 0, 0, 0, dark);
      g.position.y = 0.07;
      return g;
    }
    const pistol = kind === 'pistol' || kind === 'groza' || kind === 'whirlwind' || kind === 'hornet';
    if (pistol) {
      const long = kind === 'whirlwind' || kind === 'hornet';
      part(0.06, 0.11, long ? 0.3 : 0.24, 0, 0, 0, metal);
      part(0.05, 0.12, 0.07, 0, -0.09, 0.04, dark);
      part(0.04, 0.04, 0.12, 0, 0.02, -0.18, steel);
      if (kind === 'whirlwind') part(0.07, 0.07, 0.08, 0, 0.0, -0.02, steel);
    } else {
      const lmg = kind === 'scythe' || kind === 'moloch' || kind === 'vyuga';
      const sniper = kind === 'needle' || kind === 'korshun' || kind === 'taifun';
      const shotgun = kind === 'shotgun' || kind === 'duplet' || kind === 'bars';
      const body = sniper ? 0.46 : lmg ? 0.42 : 0.36;
      part(0.08, 0.12, body, 0, 0, 0, metal);
      part(0.06, 0.05, 0.2, 0, 0.07, 0.02, dark);
      part(0.05, 0.05, sniper ? 0.55 : 0.34, 0, 0.015, -body / 2 - 0.16, steel);
      part(0.05, shotgun ? 0.12 : 0.16, 0.07, 0, -0.1, -0.02, dark);
      part(0.05, 0.09, 0.18, 0, 0, body / 2 + 0.1,
        kind === 'ak' || shotgun || kind === 'korshun' || kind === 'duplet' ? wood : dark);
      if (sniper) {
        part(0.06, 0.06, 0.24, 0, 0.13, -0.02, dark);
        part(0.02, 0.02, 0.03, 0, 0.13, -0.15, steel);
      }
      if (lmg) part(0.1, 0.14, 0.14, 0, -0.1, 0.06, dark);
    }
    // кладём на землю: ствол вдоль z, лежит на боку
    g.rotation.z = Math.PI / 2;
    g.position.y = 0.1;
    return g;
  }
  function buildFish() {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0x9fc3d6, roughness: 0.34, metalness: 0.45 });
    const belly = new THREE.MeshStandardMaterial({ color: 0xe6f1f6, roughness: 0.55, metalness: 0.15 });
    const finM = new THREE.MeshStandardMaterial({ color: 0x6f95ab, roughness: 0.5, metalness: 0.3 });
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.15, metalness: 0.1 });
    const redM = new THREE.MeshStandardMaterial({
      color: 0xff4b3e, emissive: 0xff2a10, emissiveIntensity: 0.5, roughness: 0.35, metalness: 0.2
    });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.3, metalness: 0.8 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), skin);
    body.scale.set(0.72, 1.0, 1.75);
    g.add(body);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), belly);
    b2.scale.set(0.62, 0.62, 1.5);
    b2.position.y = -0.04;
    g.add(b2);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.18, 4), finM);
    tail.rotation.x = -Math.PI / 2;
    tail.rotation.z = Math.PI / 4;
    tail.position.z = 0.2;
    tail.scale.set(1, 1, 0.28);
    g.add(tail);

    const top = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 3), finM);
    top.position.set(0, 0.1, -0.01);
    top.rotation.x = 0.25;
    top.scale.set(1, 1, 0.3);
    g.add(top);
    [-1, 1].forEach(function (s) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 3), finM);
      f.position.set(s * 0.075, -0.005, -0.02);
      f.rotation.z = s * 1.1;
      f.scale.set(1, 0.3, 1);
      g.add(f);
    });

    [-1, 1].forEach(function (s) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), eyeM);
      e.position.set(s * 0.055, 0.025, -0.13);
      g.add(e);
    });
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 5, 10, Math.PI), eyeM);
    mouth.position.set(0, -0.02, -0.165);
    mouth.rotation.set(Math.PI, 0, 0);
    g.add(mouth);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 14), redM);
    band.rotation.x = Math.PI / 2;
    band.position.z = 0.02;
    g.add(band);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6), steel);
    ant.position.set(0, 0.14, 0.03);
    g.add(ant);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), redM);
    led.position.set(0, 0.215, 0.03);
    g.add(led);

    g.userData.led = led;
    g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }
  function buildWeapon(kind, skin, cat, noArms) {
    const g = buildWeaponRaw(kind, skin, cat, noArms);
    mergeTree(g);
    return g;
  }
  function buildWeaponRaw(kind, skin, cat, noArms) {
    const g = new THREE.Group();
    // в руках соперников оружие чуть светлее и с мягкой подсветкой, чтобы читалось
    // на любом фоне и в тени, даже если скин не передан
    const sc = skin || (noArms
      ? { metal: 0x8a939d, steel: 0xc2cad4, dark: 0x3c424a, wood: 0xa66532 }
      : { metal: 0x50555c, wood: 0x7d4a22, dark: 0x272a2e });
    const maps = (window.Skins && sc.style && Skins.textures) ? Skins.textures(sc.style, sc.seed) : null;
    const glowCol = sc.glow || 0x000000;
    const glowI = sc.glowI || 0;
    const rimCol = noArms && !glowI ? 0x141a21 : glowCol;
    const rimI = noArms && !glowI ? 0.36 : glowI;
    function weaponMat(color, map, rough, metalness, emMul) {
      const shiny = metalness > 0.4 && !!THREE.MeshPhysicalMaterial && !window.__IS_ANDROID__;
      const opts = {
        color: map ? 0xffffff : color,
        map: map || null,
        roughness: rough,
        metalness: metalness,
        emissive: rimCol,
        emissiveIntensity: rimI * emMul
      };
      // оружейная сталь получает лаковый слой: вьюмодель ловит блики лампы
      // и выглядит «дорого» даже на процедурных текстурах
      if (shiny) {
        opts.clearcoat = metalness > 0.7 ? 0.55 : 0.35;
        opts.clearcoatRoughness = Math.min(0.5, rough * 0.7);
        opts.envMapIntensity = 1.15;
      }
      const m = shiny ? new THREE.MeshPhysicalMaterial(opts) : new THREE.MeshStandardMaterial(opts);
      return m;
    }
    const metal = weaponMat(sc.metal, maps && maps.metal,
      sc.metalRough !== undefined ? sc.metalRough : 0.42,
      sc.metalMetal !== undefined ? sc.metalMetal : 0.65, 1);
    const steel = weaponMat(sc.steel === undefined ? 0x777d85 : sc.steel, maps && maps.steel,
      sc.steelRough !== undefined ? sc.steelRough : 0.32,
      sc.steelMetal !== undefined ? sc.steelMetal : 0.8, 0.65);
    const dark = weaponMat(sc.dark, maps && maps.dark,
      sc.darkRough !== undefined ? sc.darkRough : 0.68,
      sc.darkMetal !== undefined ? sc.darkMetal : 0.12, 0.5);
    const wood = weaponMat(sc.wood, maps && maps.wood,
      sc.woodRough !== undefined ? sc.woodRough : 0.7,
      sc.woodMetal !== undefined ? sc.woodMetal : 0.0, 0.35);
    const glow = M('sightGlow', 0xff3a1e, 0.3, 0.0, 0xff2a10);

    // -------- Подвижные части оружия (затвор, помпа, барабан, ручной затвор) --------
    // Каждая часть — отдельная группа: mergeTree склеивает меши внутри неё, но сама
    // группа остаётся подвижной. Ссылки лежат в g.userData.acts, исходная поза — в
    // homePos/homeRot узла; анимации из game.js двигают эти группы.
    function act(name, x, y, z, rx, ry, rz) {
      const p = new THREE.Group();
      p.position.set(x || 0, y || 0, z || 0);
      if (rx) p.rotation.x = rx;
      if (ry) p.rotation.y = ry;
      if (rz) p.rotation.z = rz;
      p.userData.homePos = p.position.clone();
      p.userData.homeRot = p.rotation.clone();
      g.add(p);
      if (!g.userData.acts) g.userData.acts = {};
      g.userData.acts[name] = p;
      return p;
    }

    const ci = catIndex(cat === undefined ? 0 : cat);
    const furMat = furMaterial(CATS[ci].fur);
    const padMat = new THREE.MeshStandardMaterial({ color: 0xe0a0a0, roughness: 0.75, metalness: 0 });

    // в мире оружие носят без «рук» вьюмодели
    function paw(x, y, z, rx, ry, rz, mirror) {
      if (noArms) return null;
      const p = pawMesh(furMat, padMat, mirror);
      p.position.set(x, y, z);
      p.rotation.set(rx || 0, ry || 0, rz || 0);
      p.scale.setScalar(0.96);
      g.add(p);
      return p;
    }
    function forearm(x, y, z, rx, len) {
      if (noArms) return null;
      const L = (len || 0.16) * 0.85 + 0.05;
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      grp.rotation.x = rx || 0;
      // предплечье сужается к запястью
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.041, L, 12, 1), furMat);
      grp.add(m);
      // локтевой пух
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10), furMat);
      elbow.position.set(0, -L / 2 + 0.01, 0.004);
      grp.add(elbow);
      // манжета-перчатка у запястья
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0095, 6, 14),
        M('cuff', 0x2b3037, 0.74, 0.12));
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, L / 2 - 0.022, 0);
      grp.add(cuff);
      // пряди шерсти на внешней стороне предплечья
      for (let i = 0; i < 3; i++) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.048, 5), furMat);
        tuft.position.set((i - 1) * 0.017, 0.03 - i * 0.036, 0.028);
        tuft.rotation.x = 1.25;
        grp.add(tuft);
      }
      g.add(grp);
      return grp;
    }

    if (kind === 'smg') {
      // ---------- ПП ----------
      bx(0.052, 0.082, 0.30, 0, 0, 0.02, metal, g);
      bx(0.058, 0.062, 0.14, 0, -0.004, -0.22, dark, g);      // цевьё
      cyl(0.012, 0.012, 0.16, 0, 0.014, -0.36, steel, g, 8);   // ствол
      bx(0.036, 0.036, 0.10, 0, 0.014, -0.42, dark, g);        // кожух
      bx(0.05, 0.046, 0.10, 0, 0.062, 0.02, dark, g);          // верх
      // рукоятка затвора справа
      const smgBolt = act('bolt');
      bx(0.04, 0.016, 0.024, 0.038, 0.028, 0.03, steel, smgBolt);
      smgBolt.userData.travel = 0.045;
      // коллиматор
      bx(0.042, 0.03, 0.06, 0, 0.095, -0.06, dark, g);
      bx(0.012, 0.012, 0.008, 0, 0.095, -0.09, glow, g);
      // магазин вертикальный
      bx(0.038, 0.19, 0.06, 0, -0.13, -0.02, dark, g);
      // рукоять и складной приклад
      const grip = bx(0.04, 0.11, 0.055, 0, -0.075, 0.13, dark, g);
      grip.rotation.x = -0.28;
      bx(0.028, 0.05, 0.16, 0, -0.02, 0.24, steel, g);
      bx(0.05, 0.075, 0.03, 0, -0.02, 0.32, dark, g);
      // лапы
      paw(0.006, -0.062, 0.115, -0.35, 0.1, 0.1, true);
      paw(-0.012, -0.008, -0.235, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.245, -1.0);
      forearm(-0.105, -0.2, -0.11, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.014, -0.47);
      g.userData.kick = 0.8;
      return g;
    }

    if (kind === 'bazooka') {
      // ---------- базука: длинная труба на плече (со скинами) ----------
      const tubeMat = weaponMat(sc.metal, maps && maps.metal,
        sc.metalRough !== undefined ? sc.metalRough : 0.55,
        sc.metalMetal !== undefined ? sc.metalMetal : 0.45, 1);
      cyl(0.055, 0.055, 0.95, 0, 0.05, -0.2, tubeMat, g, 12);
      cyl(0.075, 0.055, 0.12, 0, 0.05, -0.72, dark, g, 12);
      cyl(0.075, 0.075, 0.05, 0, 0.05, 0.3, dark, g, 12);
      // стальные обручи и окантовка — на них тоже ложится текстура скина
      cyl(0.062, 0.062, 0.055, 0, 0.05, -0.52, steel, g, 12);
      cyl(0.062, 0.062, 0.05, 0, 0.05, 0.12, steel, g, 12);
      cyl(0.058, 0.058, 0.04, 0, 0.05, -0.34, steel, g, 12);
      bx(0.03, 0.11, 0.06, 0, -0.06, 0.05, wood, g);
      bx(0.024, 0.09, 0.05, 0, -0.03, -0.26, dark, g);
      bx(0.03, 0.05, 0.05, 0, 0.125, -0.1, dark, g);
      paw(0.006, -0.06, 0.06, -0.3, 0.1, 0.1, true);
      paw(-0.012, -0.04, -0.26, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.2, -1.0);
      forearm(-0.105, -0.2, -0.1, -1.15);
      // ракета для анимации заряжания: скрыта, пока не идёт перезарядка
      const bzLoad = act('rload', 0, 0.05, -1.15);
      bzLoad.visible = false;
      cyl(0.03, 0.03, 0.34, 0, 0, 0, steel, bzLoad, 8);
      const bzTip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.12, 8), dark);
      bzTip.rotation.x = -Math.PI / 2; bzTip.position.z = -0.23; bzLoad.add(bzTip);
      bx(0.09, 0.012, 0.07, 0, 0, 0.15, steel, bzLoad);
      bzLoad.userData.loadTo = -0.42;
      g.userData.muzzle = new THREE.Vector3(0, 0.05, -0.8);
      g.userData.kick = 2.2;
      return g;
    }
    if (kind === 'grenade') {
      sph(0.06, 0, 0.02, -0.04, dark, g, 12);
      bx(0.026, 0.012, 0.026, 0, 0.085, -0.04, steel, g);
      paw(0.002, -0.045, 0.05, -0.2, 0.08, 0.1, true);
      forearm(0.03, -0.15, 0.16, 0.5, 0.14);
      g.userData.muzzle = new THREE.Vector3(0, 0.05, -0.08);
      g.userData.kick = 0.3;
      return g;
    }
    if (kind === 'shotgun') {
      // ---------- дробовик ----------
      bx(0.05, 0.075, 0.26, 0, 0, 0.02, metal, g);             // коробка
      // цевьё-помпа на подвижной группе
      const sPump = act('pump');
      bx(0.058, 0.06, 0.16, 0, 0.004, -0.2, wood, sPump);
      for (let i = 0; i < 4; i++) bx(0.06, 0.062, 0.011, 0, 0.004, -0.26 + i * 0.04, dark, sPump);
      sPump.userData.travel = 0.085;
      cyl(0.014, 0.014, 0.44, 0, 0.026, -0.46, steel, g, 10);   // ствол
      cyl(0.011, 0.011, 0.36, 0, -0.008, -0.42, steel, g, 8);   // подствольный магазин
      bx(0.012, 0.03, 0.014, 0, 0.048, -0.66, glow, g);         // мушка
      bx(0.038, 0.075, 0.24, 0, 0.004, 0.28, wood, g);          // приклад
      bx(0.045, 0.09, 0.035, 0, 0.0, 0.41, dark, g);
      const grip = bx(0.04, 0.1, 0.055, 0, -0.07, 0.13, wood, g);
      grip.rotation.x = -0.3;
      bx(0.03, 0.02, 0.09, 0, -0.05, -0.16, dark, g);           // спусковая скоба
      // лапы
      paw(0.006, -0.062, 0.115, -0.35, 0.1, 0.1, true);
      paw(-0.012, -0.006, -0.2, 0.12, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.245, -1.0);
      forearm(-0.105, -0.2, -0.11, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.026, -0.68);
      g.userData.kick = 1.6;
      return g;
    }

    if (kind === 'knife' || kind === 'claws' || kind === 'karambit' || kind === 'butterfly') {
      const bladeM = new THREE.MeshStandardMaterial({
        color: maps && maps.steel ? 0xffffff : 0xdde6f0,
        map: maps && maps.steel ? maps.steel : null,
        roughness: 0.22,
        metalness: maps ? Math.max(0.72, sc.steelMetal !== undefined ? sc.steelMetal : 0.85) : 0.5,
        emissive: rimCol, emissiveIntensity: rimI * 0.7
      });
      const gripM = new THREE.MeshStandardMaterial({
        color: maps && maps.dark ? 0xffffff : (sc.dark !== undefined ? sc.dark : 0x272a2e),
        map: maps && maps.dark ? maps.dark : null,
        roughness: sc.darkRough !== undefined ? sc.darkRough : 0.68,
        metalness: sc.darkMetal !== undefined ? sc.darkMetal : 0.12,
        emissive: rimCol, emissiveIntensity: rimI * 0.35
      });
      if (kind === 'knife') {
        // Оружие — в отдельной группе wp: во viewmodel вращается только нож,
        // а лапа с предплечьем остаются в корневой группе и не крутятся вместе с ним.
        const wp = new THREE.Group();
        g.add(wp);
        // ---------- КЛАССИЧЕСКИЙ НОЖ: клинок с долом, гарда, ребристая рукоять ----------
        bx(0.036, 0.052, 0.135, 0, -0.012, 0.102, gripM, wp);
        bx(0.041, 0.058, 0.014, 0, -0.012, 0.055, steel, wp);
        bx(0.041, 0.058, 0.014, 0, -0.012, 0.100, steel, wp);
        bx(0.041, 0.058, 0.014, 0, -0.012, 0.145, steel, wp);
        bx(0.048, 0.064, 0.022, 0, -0.014, 0.180, steel, wp);
        // гарда с упором
        bx(0.096, 0.022, 0.026, 0, 0.012, 0.030, steel, wp);
        bx(0.026, 0.040, 0.022, 0, -0.012, 0.030, steel, wp);
        // клинок: полотно, светлая режущая кромка, дол и остриё
        bx(0.016, 0.062, 0.30, 0, 0.036, -0.152, bladeM, wp);
        bx(0.008, 0.018, 0.28, 0, 0.070, -0.150, steel, wp);
        bx(0.006, 0.010, 0.17, 0.0092, 0.038, -0.115, dark, wp);
        bx(0.006, 0.010, 0.17, -0.0092, 0.038, -0.115, dark, wp);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.033, 0.105, 4), bladeM);
        tip.rotation.x = -Math.PI / 2;
        tip.rotation.z = Math.PI / 4;
        tip.position.set(0, 0.040, -0.352);
        wp.add(tip);
        // лапа на рукояти и предплечье (не вращаются при трюках)
        paw(0.002, -0.04, 0.10, -0.2, 0.1, 0.12, true);
        forearm(0.03, -0.13, 0.2, 0.5, 0.14);
        g.userData.muzzle = new THREE.Vector3(0, 0.04, -0.42);
        g.userData.kick = 0.45;
        g.userData.weaponPart = wp;
        return g;
      }
      if (kind === 'butterfly') {
        // ---------- НОЖ-БАБОЧКА (балисонг): клинок-боуи и две шарнирные рукояти ----------
        // Рукояти вращаются вокруг оси X в точках шарнира: в раскрытом положении
        // лежат вдоль +Z, в сложенном — повёрнуты на ±180° вдоль клинка.
        // оружие — в отдельной группе wp, лапа и предплечье остаются снаружи
        const wp = new THREE.Group();
        g.add(wp);
        const pivZ = 0.012;
        const bladeG = new THREE.Group();
        bladeG.position.set(0, 0, pivZ);
        wp.add(bladeG);
        const bp = [
          [0.000, -0.030], [0.000, 0.032], [0.185, 0.032], [0.235, 0.020],
          [0.278, 0.002], [0.252, -0.012], [0.196, -0.022], [0.095, -0.031],
          [0.048, -0.036]
        ];
        const bl = new THREE.Mesh(bladeGeo(bp, 0.008, 0.0012), bladeM);
        bl.castShadow = true;
        bladeG.add(bl);
        // светлая режущая кромка
        const ep = [
          [0.002, -0.031], [0.048, -0.037], [0.095, -0.032], [0.196, -0.023],
          [0.252, -0.013], [0.279, 0.001], [0.262, -0.004], [0.193, -0.017],
          [0.095, -0.026], [0.050, -0.031], [0.002, -0.026]
        ];
        const ed = new THREE.Mesh(bladeGeo(ep, 0.009, 0.0008), steel);
        ed.castShadow = true;
        bladeG.add(ed);
        // дол вдоль клинка
        bx(0.010, 0.005, 0.105, 0, 0.014, -0.105, dark, bladeG);
        // гарда-пята с пинами
        bx(0.036, 0.014, 0.014, 0, 0, 0.002, steel, bladeG);
        sph(0.0075, 0, 0.0, 0.002, steel, bladeG, 8);
        // рукоять-половинка: щёчка в цвет скина, стальная вставка и винты
        const bfHandle = function (mirror) {
          const h = new THREE.Group();
          h.position.set(0, 0, pivZ);
          const ox = mirror ? 0.0125 : -0.0125;
          bx(0.017, 0.036, 0.255, ox, 0, 0.134, metal, h);
          bx(0.0185, 0.013, 0.150, ox, 0.012, 0.140, steel, h);
          bx(0.0185, 0.007, 0.070, ox, -0.015, 0.170, dark, h);
          for (let i = 0; i < 3; i++) {
            const sz = i === 0 ? 0.016 : (i === 1 ? 0.128 : 0.245);
            const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.021, 8), steel);
            screw.rotation.z = Math.PI / 2;
            screw.position.set(ox, 0, sz);
            screw.castShadow = true;
            h.add(screw);
          }
          bx(0.010, 0.024, 0.026, ox, -0.021, 0.252, steel, h);
          return h;
        };
        const hL = bfHandle(false);
        const hR = bfHandle(true);
        wp.add(hL); wp.add(hR);
        // лапа на рукояти и предплечье (не вращаются при трюках)
        paw(0.002, -0.046, 0.125, -0.2, 0.1, 0.12, true);
        forearm(0.03, -0.14, 0.2, 0.5, 0.14);
        g.userData.muzzle = new THREE.Vector3(0, 0.045, -0.33);
        g.userData.kick = 0.45;
        g.userData.butterfly = { blade: bladeG, hL: hL, hR: hR, pivotZ: 0.15 };
        g.userData.weaponPart = wp;
        return g;
      }
      if (kind === 'claws') {
        // ---------- КЛИНКИ: два мини-ножа (dual daggers) в лапах ----------
        // Вместо кошачьих когтей — парные стилеты; у каждой лапы свой клинок,
        // поэтому анимации двигают и вращают их независимо. Материалы bladeM /
        // gripM / steel / metal берут палитру надетого скина (claws_*).
        const makeDagger = function () {
          const kg = new THREE.Group();
          // клинок-стилет: обоюдоострый, с долом и светлой кромкой
          const bp = [
            [0.000, 0.022], [0.052, 0.027], [0.128, 0.023], [0.215, 0.000],
            [0.165, -0.020], [0.062, -0.027], [0.000, -0.023]
          ];
          const bl = new THREE.Mesh(bladeGeo(bp, 0.008, 0.0012), bladeM);
          bl.castShadow = true;
          kg.add(bl);
          const ep = [
            [0.004, -0.023], [0.062, -0.028], [0.165, -0.021], [0.214, -0.001],
            [0.200, 0.002], [0.155, -0.016], [0.062, -0.022], [0.006, -0.018]
          ];
          const ed = new THREE.Mesh(bladeGeo(ep, 0.009, 0.0008), steel);
          ed.castShadow = true;
          kg.add(ed);
          // дол
          bx(0.009, 0.006, 0.085, 0, 0.005, -0.080, dark, kg);
          // гарда
          bx(0.060, 0.014, 0.014, 0, 0, 0.012, steel, kg);
          // рукоять: тёмная обмотка, вставки в цвет скина и стальное навершие
          bx(0.024, 0.032, 0.102, 0, 0, 0.070, gripM, kg);
          bx(0.027, 0.034, 0.020, 0, 0, 0.040, metal, kg);
          bx(0.027, 0.034, 0.020, 0, 0, 0.076, metal, kg);
          bx(0.027, 0.034, 0.018, 0, 0, 0.108, steel, kg);
          bx(0.031, 0.038, 0.014, 0, 0, 0.124, steel, kg);
          return kg;
        };
        const buildBladeHand = function (mirror, withArm) {
          const paw = new THREE.Group();
          const palm = sph(0.064, 0, 0, 0, furMat, paw, 16);
          palm.scale.set(1.12, 0.84, 1.2);
          const knuckle = sph(0.05, 0, 0.016, -0.02, furMat, paw, 14);
          knuckle.scale.set(1.08, 0.7, 1.1);
          const mainPad = sph(0.03, 0, -0.038, -0.004, padMat, paw, 10);
          mainPad.scale.set(1.25, 0.38, 1.0);
          // пальцы обхватывают рукоять клинка
          const xs = [-0.038, -0.013, 0.013, 0.038];
          for (let i = 0; i < xs.length; i++) {
            const toe = sph(0.022, xs[i], -0.012, -0.045, furMat, paw, 9);
            toe.scale.set(1.0, 0.9, 1.45);
            const tPad = sph(0.013, xs[i], -0.033, -0.050, padMat, paw, 7);
            tPad.scale.set(1.0, 0.42, 1.15);
          }
          const sx = mirror ? 0.062 : -0.062;
          const thumb = sph(0.021, sx, -0.012, -0.028, furMat, paw, 10);
          thumb.scale.set(1, 0.88, 1.25);
          // клинок в лапе: рукоять проходит через пальцы, гарда впереди лапы,
          // острие вперёд (-Z)
          const dagger = makeDagger();
          dagger.position.set(0, -0.004, -0.092);
          paw.add(dagger);
          if (withArm) {
            const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.058, 0.3, 12, 1), furMat);
            arm.rotation.x = Math.PI / 2;
            arm.position.set(0, -0.012, 0.18);
            arm.castShadow = true;
            paw.add(arm);
            const fluff = sph(0.06, 0, -0.012, 0.34, furMat, paw, 12);
            fluff.scale.set(1.0, 0.95, 0.9);
            const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.013, 6, 16), M('cuff', 0x2b3037, 0.74, 0.12));
            cuff.position.z = 0.085;
            paw.add(cuff);
            for (let i = 0; i < 4; i++) {
              const a = (i / 4) * Math.PI * 2 + 0.4;
              const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.05, 5), furMat);
              tuft.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.045 - 0.012, 0.14);
              tuft.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.6);
              paw.add(tuft);
            }
          }
          paw.userData.clawPivots = [];
          paw.userData.dagger = dagger;
          paw.userData.basePos = paw.position.clone();
          paw.userData.baseRot = paw.rotation.clone();
          return paw;
        };
        if (noArms) {
          // в руках персонажа (третье лицо) и на земле: два клинка рядом, без лап
          const dR = makeDagger();
          dR.position.set(0.13, 0.04, 0.02);
          dR.rotation.set(0.08, -0.1, 0);
          const dL = makeDagger();
          dL.position.set(-0.13, 0.04, 0.02);
          dL.rotation.set(0.08, 0.1, 0);
          g.add(dR); g.add(dL);
          g.userData.bladeDaggers = [dR, dL];
        } else {
          const pR = buildBladeHand(true, true);
          pR.position.set(0.055, -0.005, 0.0);
          pR.rotation.set(0.4, 0.16, -0.22);
          pR.userData.basePos = pR.position.clone();
          pR.userData.baseRot = pR.rotation.clone();
          const pL = buildBladeHand(false, true);
          pL.position.set(-0.235, -0.075, 0.02);
          pL.rotation.set(0.36, -0.2, 0.24);
          pL.userData.basePos = pL.position.clone();
          pL.userData.baseRot = pL.rotation.clone();
          g.add(pR); g.add(pL);
          g.userData.clawPaws = [pR, pL];
          g.userData.clawPivots = [];
          g.userData.bladeDaggers = [pR.userData.dagger, pL.userData.dagger];
        }
        g.userData.muzzle = new THREE.Vector3(0, 0.0, -0.32);
        g.userData.kick = 0.55;
        g.userData.isClaws = true;
        g.userData.isBlades = true;
        return g;
      }
      // ---------- «КЕРАМБИТ» v2: изогнутая рукоять, кольцо и клинок-ястреб ----------
      // Оружие — в отдельной группе wp: лапа и предплечье остаются в корневой
      // группе g и не вращаются вместе с керамбитом при оборотах и доставании.
      const wp = new THREE.Group();
      g.add(wp);
      const g1 = cyl(0.025, 0.029, 0.10, 0.007, -0.021, 0.075, gripM, wp, 12);
      g1.rotation.x = Math.PI / 2 - 0.15;
      const g2 = cyl(0.022, 0.026, 0.08, 0.006, -0.008, 0.142, gripM, wp, 12);
      g2.rotation.x = Math.PI / 2 - 0.05;
      [0.062, 0.09, 0.118].forEach(function (z) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.0045, 6, 18), steel);
        band.position.set(0.007, -0.012 - (z - 0.09) * 0.14, z);
        wp.add(band);
      });
      // кольцо для пальца: двойной обод и шейка
      const ringSeg = window.__IS_ANDROID__ ? [8, 18] : [12, 28];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, ringSeg[0], ringSeg[1]), steel);
      ring.position.set(0.012, -0.036, 0.168);
      ring.rotation.y = Math.PI / 2;
      wp.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, ringSeg[0], ringSeg[1]), steel);
      ring2.position.set(0.024, -0.036, 0.168);
      ring2.rotation.y = Math.PI / 2;
      wp.add(ring2);
      const neck = cyl(0.012, 0.016, 0.04, 0.008, -0.03, 0.145, steel, wp, 10);
      neck.rotation.x = Math.PI / 2;
      // гарда-упор
      bx(0.044, 0.076, 0.028, 0.0, 0.02, 0.018, steel, wp);
      const bolster = cyl(0.019, 0.019, 0.046, 0.0, 0.02, 0.016, steel, wp, 12);
      bolster.rotation.z = Math.PI / 2;
      // клинок-ястреб: плавная кривая из двух дуг и светлая режущая кромка
      const bp = [], ep = [];
      const N = 18;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const f = 0.305 * t;
        const yc = 0.022 + 0.13 * Math.pow(t, 2.0);
        const hw = 0.029 * Math.pow(1 - t, 0.78) + 0.0018;
        bp.push([f, yc + hw]);
      }
      for (let i = N; i >= 0; i--) {
        const t = i / N;
        const f = 0.305 * t;
        const yc = 0.022 + 0.13 * Math.pow(t, 2.0);
        const hw = 0.027 * Math.pow(1 - t, 0.74) + 0.0016;
        bp.push([f + 0.004, yc - hw * 0.86]);
      }
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const f = 0.305 * t;
        const yc = 0.022 + 0.13 * Math.pow(t, 2.0);
        const hw = 0.027 * Math.pow(1 - t, 0.74) + 0.0016;
        ep.push([f + 0.004, yc - hw * 0.86]);
      }
      for (let i = N; i >= 0; i--) {
        const t = i / N;
        const f = 0.305 * t;
        const yc = 0.022 + 0.13 * Math.pow(t, 2.0);
        const hw = 0.027 * Math.pow(1 - t, 0.74) + 0.0016;
        ep.push([f + 0.004, yc - hw * 0.86 + 0.005 * (1 - t) + 0.001]);
      }
      const blade = new THREE.Mesh(bladeGeo(bp, 0.008, 0.0012), bladeM);
      blade.position.set(-0.003, 0.004, 0.02);
      blade.castShadow = true;
      wp.add(blade);
      const edge = new THREE.Mesh(bladeGeo(ep, 0.0092, 0.0007), steel);
      edge.position.set(-0.003, 0.004, 0.0195);
      edge.castShadow = true;
      wp.add(edge);
      paw(0.006, -0.043, 0.115, -0.18, 0.12, 0.12, true);
      forearm(0.035, -0.14, 0.205, 0.52, 0.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.075, -0.26);
      g.userData.kick = 0.5;
      g.userData.karambit = { blade: blade, ring: ring };
      g.userData.weaponPart = wp;
      return g;
    }
    if (kind === 'pistol') {
      // рамка и рукоять
      bx(0.046, 0.036, 0.2, 0, -0.012, -0.02, metal, g);
      bx(0.03, 0.014, 0.06, 0, -0.046, 0.035, dark, g);
      bx(0.044, 0.10, 0.07, 0, -0.08, 0.05, dark, g).rotation.x = -0.2;
      cyl(0.012, 0.012, 0.12, 0, 0.012, -0.16, steel, g);
      // затвор на подвижной группе: при выстреле уходит назад и возвращается
      const pSlide = act('slide');
      bx(0.052, 0.036, 0.235, 0, 0.022, -0.025, metal, pSlide);
      bx(0.054, 0.026, 0.008, 0, 0.022, 0.05, dark, pSlide);
      bx(0.054, 0.026, 0.008, 0, 0.022, 0.066, dark, pSlide);
      bx(0.004, 0.012, 0.045, 0.027, 0.028, -0.03, dark, pSlide); // окно выбрасывателя
      bx(0.03, 0.01, 0.012, 0, 0.047, 0.06, dark, pSlide);
      bx(0.01, 0.012, 0.014, 0, 0.05, -0.11, dark, pSlide);
      bx(0.006, 0.007, 0.007, 0, 0.058, -0.11, glow, pSlide);
      pSlide.userData.travel = 0.05;
      // лапы
      paw(0.002, -0.078, 0.05, -0.25, 0.08, 0.12, true);
      paw(-0.058, -0.07, 0.025, -0.18, -0.2, -0.3, false);
      forearm(0.02, -0.2, 0.24, -1.0, 0.14);
      forearm(-0.11, -0.2, 0.2, -1.1, 0.14);
      g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.225);
      g.userData.kick = 0.9;
      return g;
    }

    // ---------- пистолеты: «ГРОЗА», «ВИХРЬ», «ШЕРШЕНЬ» ----------
    function optic(y, z, len, r) {
      cyl(r || 0.026, r || 0.026, len, 0, y, z, dark, g, 12);
      cyl((r || 0.026) * 1.25, (r || 0.026) * 1.1, 0.018, 0, y, z - len / 2, steel, g, 12);
      bx(0.006, 0.006, 0.006, 0, y, z - len / 2 - 0.012, glow, g);
    }

    if (kind === 'groza') {
      bx(0.046, 0.036, 0.23, 0, -0.008, -0.03, metal, g);
      cyl(0.012, 0.012, 0.14, 0, 0.016, -0.2, steel, g);
      bx(0.04, 0.13, 0.055, 0, -0.085, 0.05, dark, g).rotation.x = -0.18;
      bx(0.034, 0.1, 0.048, 0, -0.06, -0.03, dark, g);
      // затвор на подвижной группе
      const gzSlide = act('slide');
      bx(0.052, 0.04, 0.25, 0, 0.022, -0.03, metal, gzSlide);
      bx(0.03, 0.014, 0.22, 0, 0.05, -0.03, dark, gzSlide);
      bx(0.054, 0.03, 0.008, 0, 0.022, 0.04, dark, gzSlide);
      bx(0.054, 0.03, 0.008, 0, 0.022, 0.056, dark, gzSlide);
      bx(0.004, 0.012, 0.045, 0.027, 0.026, -0.04, dark, gzSlide);
      bx(0.014, 0.03, 0.018, 0, 0.066, -0.16, dark, gzSlide);
      bx(0.012, 0.014, 0.012, 0, 0.07, -0.16, glow, gzSlide);
      gzSlide.userData.travel = 0.05;
      paw(0.002, -0.078, 0.05, -0.25, 0.08, 0.12, true);
      paw(-0.058, -0.07, 0.025, -0.18, -0.2, -0.3, false);
      forearm(0.02, -0.2, 0.24, -1.0, 0.14);
      forearm(-0.11, -0.2, 0.2, -1.1, 0.14);
      g.userData.muzzle = new THREE.Vector3(0, 0.012, -0.275);
      g.userData.kick = 0.95;
      return g;
    }

    if (kind === 'whirlwind') {
      bx(0.05, 0.085, 0.22, 0, 0, 0.02, metal, g);
      bx(0.032, 0.016, 0.2, 0, 0.064, -0.1, metal, g); // верхняя планка над барабаном
      // барабан на подвижной группе: проворачивается на 60° за выстрел
      const wCyl = act('cyl', 0, 0.0, -0.02);
      cyl(0.052, 0.052, 0.09, 0, 0, 0, steel, wCyl, 12);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        cyl(0.012, 0.012, 0.092, Math.cos(a) * 0.033, Math.sin(a) * 0.033, 0, dark, wCyl, 8);
      }
      // метка на одном патроне — вращение барабана хорошо заметно
      cyl(0.008, 0.008, 0.094, 0, 0.033, 0, glow, wCyl, 6);
      wCyl.userData.spin = Math.PI / 3;
      cyl(0.016, 0.016, 0.26, 0, 0.022, -0.25, steel, g, 10);
      bx(0.012, 0.05, 0.02, 0, 0.066, -0.34, dark, g);
      const wg = bx(0.042, 0.13, 0.06, 0, -0.085, 0.1, wood, g);
      wg.rotation.x = -0.34;
      paw(0.002, -0.084, 0.115, -0.3, 0.08, 0.12, true);
      paw(-0.058, -0.07, 0.02, -0.16, -0.2, -0.28, false);
      forearm(0.02, -0.2, 0.24, -1.0, 0.14);
      forearm(-0.11, -0.2, 0.2, -1.1, 0.14);
      g.userData.muzzle = new THREE.Vector3(0, 0.022, -0.38);
      g.userData.kick = 2.1;
      return g;
    }

    if (kind === 'hornet') {
      bx(0.048, 0.036, 0.18, 0, -0.006, -0.02, metal, g);
      cyl(0.015, 0.015, 0.1, 0, 0.022, -0.15, steel, g);
      bx(0.036, 0.22, 0.05, 0, -0.12, 0.045, dark, g);          // длинный магазин
      bx(0.04, 0.11, 0.055, 0, -0.075, 0.07, dark, g).rotation.x = -0.2;
      // затвор на подвижной группе
      const hnSlide = act('slide');
      bx(0.054, 0.038, 0.2, 0, 0.03, -0.02, dark, hnSlide);
      bx(0.05, 0.012, 0.16, 0, 0.053, -0.03, metal, hnSlide);
      bx(0.056, 0.028, 0.008, 0, 0.03, 0.04, metal, hnSlide);
      bx(0.056, 0.028, 0.008, 0, 0.03, 0.056, metal, hnSlide);
      bx(0.004, 0.012, 0.04, 0.028, 0.034, -0.04, metal, hnSlide);
      bx(0.012, 0.012, 0.012, 0, 0.062, -0.1, glow, hnSlide);
      hnSlide.userData.travel = 0.045;
      paw(0.002, -0.078, 0.075, -0.25, 0.08, 0.12, true);
      paw(-0.058, -0.07, 0.02, -0.18, -0.2, -0.3, false);
      forearm(0.02, -0.2, 0.24, -1.0, 0.14);
      forearm(-0.11, -0.2, 0.2, -1.1, 0.14);
      g.userData.muzzle = new THREE.Vector3(0, 0.02, -0.21);
      g.userData.kick = 0.62;
      return g;
    }

    // ---------- автоматы «РЫСЬ» и «ГАРПУН» ----------
    if (kind === 'lynx') {
      bx(0.056, 0.082, 0.34, 0, 0, 0, metal, g);               // коробка
      // рукоятка затвора справа
      const lxBolt = act('bolt');
      bx(0.04, 0.015, 0.024, 0.04, 0.028, 0.03, steel, lxBolt);
      lxBolt.userData.travel = 0.045;
      bx(0.05, 0.028, 0.3, 0, 0.055, -0.01, dark, g);          // планка
      for (let i = 0; i < 6; i++) bx(0.052, 0.01, 0.016, 0, 0.074, -0.14 + i * 0.042, steel, g);
      bx(0.06, 0.05, 0.2, 0, 0.004, -0.27, dark, g);           // цевьё
      for (let i = 0; i < 4; i++) bx(0.064, 0.008, 0.014, 0, 0.03, -0.34 + i * 0.045, steel, g);
      cyl(0.012, 0.012, 0.34, 0, 0.022, -0.5, steel, g, 10);
      cyl(0.017, 0.017, 0.07, 0, 0.022, -0.68, dark, g, 10);
      bx(0.014, 0.05, 0.02, 0, 0.055, -0.62, dark, g);
      bx(0.042, 0.17, 0.065, 0, -0.105, -0.01, dark, g);       // прямой магазин
      bx(0.02, 0.05, 0.03, 0, 0.09, -0.02, dark, g);           // коллиматор
      bx(0.014, 0.014, 0.006, 0, 0.09, -0.037, glow, g);
      bx(0.042, 0.11, 0.06, 0, -0.075, 0.12, dark, g).rotation.x = -0.3;
      cyl(0.018, 0.018, 0.14, 0, 0.01, 0.24, steel, g, 10);    // труба приклада
      bx(0.05, 0.09, 0.04, 0, 0.0, 0.33, dark, g);
      paw(0.006, -0.062, 0.12, -0.35, 0.1, 0.1, true);
      paw(-0.012, -0.006, -0.24, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.25, -1.0);
      forearm(-0.105, -0.2, -0.12, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.022, -0.72);
      g.userData.kick = 0.9;
      return g;
    }

    if (kind === 'harpoon') {
      bx(0.056, 0.09, 0.4, 0, 0, 0.02, metal, g);              // bullpup-корпус
      const hpBolt = act('bolt');
      bx(0.04, 0.016, 0.024, 0.044, 0.03, 0.08, steel, hpBolt);
      hpBolt.userData.travel = 0.045;
      bx(0.05, 0.03, 0.35, 0, 0.062, 0.02, dark, g);
      bx(0.062, 0.055, 0.26, 0, 0.006, -0.3, dark, g);         // цевьё
      cyl(0.012, 0.012, 0.3, 0, 0.026, -0.53, steel, g, 10);
      cyl(0.018, 0.018, 0.07, 0, 0.026, -0.7, dark, g, 10);
      bx(0.014, 0.05, 0.02, 0, 0.062, -0.64, dark, g);
      optic(0.1, -0.02, 0.14, 0.022);
      bx(0.042, 0.16, 0.07, 0, -0.1, 0.13, dark, g);           // магазин за рукоятью
      bx(0.042, 0.11, 0.06, 0, -0.075, 0.2, dark, g).rotation.x = -0.3;
      bx(0.05, 0.095, 0.05, 0, -0.005, 0.38, dark, g);         // затыльник
      paw(0.006, -0.062, 0.2, -0.3, 0.1, 0.1, true);
      paw(-0.012, -0.006, -0.26, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.33, -0.9);
      forearm(-0.105, -0.2, -0.14, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.026, -0.74);
      g.userData.kick = 1.05;
      return g;
    }

    // ---------- пулемёты ----------
    if (kind === 'scythe' || kind === 'moloch') {
      const big = kind === 'moloch';
      const L = big ? 0.46 : 0.4;
      bx(0.064, 0.095, L, 0, 0, 0.02, metal, g);               // коробка
      const lmgBolt = act('bolt');
      bx(0.042, 0.018, 0.024, 0.05, 0.028, 0.04, steel, lmgBolt);
      lmgBolt.userData.travel = 0.06;
      bx(0.056, 0.03, L * 0.9, 0, 0.066, 0.02, dark, g);
      bx(0.068, 0.06, 0.24, 0, 0.004, -L / 2 - 0.09, dark, g); // цевьё
      cyl(0.013, 0.013, big ? 0.46 : 0.38, 0, 0.026, -L / 2 - 0.28, steel, g, 10);
      // кожух ствола с отверстиями
      for (let i = 0; i < 5; i++) cyl(0.021, 0.021, 0.03, 0, 0.026, -L / 2 - 0.16 - i * 0.06, dark, g, 8);
      bx(0.014, 0.055, 0.022, 0, 0.07, -L / 2 - 0.36, dark, g);
      bx(0.09, big ? 0.14 : 0.11, 0.12, big ? -0.03 : 0, -0.12, 0.1, dark, g);  // короб с лентой
      if (big) bx(0.03, 0.12, 0.1, 0.085, -0.1, 0.12, dark, g);
      bx(0.042, 0.11, 0.06, 0, -0.08, 0.16, dark, g).rotation.x = -0.28;
      bx(0.05, 0.09, 0.05, 0, 0.0, 0.36, dark, g);
      // сошки
      const b1 = bx(0.012, 0.24, 0.012, -0.05, -0.13, -L / 2 - 0.1, steel, g);
      b1.rotation.z = 0.42;
      const b2 = bx(0.012, 0.24, 0.012, 0.05, -0.13, -L / 2 - 0.1, steel, g);
      b2.rotation.z = -0.42;
      optic(0.1, 0.0, 0.12, 0.02);
      paw(0.006, -0.062, 0.165, -0.32, 0.1, 0.1, true);
      paw(-0.014, -0.01, -0.2, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.3, -1.0);
      forearm(-0.11, -0.2, -0.06, -1.1);
      g.userData.muzzle = new THREE.Vector3(0, 0.026, -L / 2 - 0.52);
      g.userData.kick = big ? 1.7 : 1.3;
      return g;
    }

    // ---------- снайперка «ИГЛА» ----------
    if (kind === 'needle') {
      bx(0.058, 0.09, 0.42, 0, 0, 0.02, metal, g);
      bx(0.05, 0.028, 0.38, 0, 0.06, 0.0, dark, g);
      bx(0.062, 0.05, 0.2, 0, 0.004, -0.33, dark, g);
      cyl(0.012, 0.012, 0.62, 0, 0.024, -0.72, steel, g, 10);
      cyl(0.017, 0.017, 0.08, 0, 0.024, -1.0, dark, g, 10);
      cyl(0.011, 0.011, 0.012, 0, 0.024, -1.05, steel, g, 8);
      // затвор с рукояткой: поднимается, отходит назад и возвращается
      const ndBolt = act('sbolt', 0.032, 0.042, 0.06, 0, 0, 0.5);
      bx(0.075, 0.014, 0.016, 0.038, 0, 0, steel, ndBolt);
      sph(0.015, 0.08, 0, 0, steel, ndBolt, 8);
      ndBolt.userData.travel = 0.08;
      // магазин
      bx(0.042, 0.12, 0.075, 0, -0.085, 0.0, dark, g);
      // приклад с упором для щеки
      bx(0.048, 0.072, 0.16, 0, 0.006, 0.25, wood, g);
      bx(0.048, 0.026, 0.11, 0, 0.052, 0.22, dark, g);
      bx(0.042, 0.11, 0.06, 0, -0.075, 0.17, dark, g).rotation.x = -0.3;
      // большой прицел
      bx(0.03, 0.035, 0.02, 0, 0.1, -0.16, dark, g);
      optic(0.115, -0.03, 0.26, 0.031);
      cyl(0.034, 0.034, 0.016, 0, 0.115, -0.17, steel, g, 12);
      bx(0.012, 0.012, 0.004, 0, 0.115, -0.18, glow, g);
      paw(0.006, -0.062, 0.17, -0.32, 0.1, 0.1, true);
      paw(-0.014, -0.008, -0.28, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.31, -1.0);
      forearm(-0.11, -0.2, -0.14, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.024, -1.06);
      g.userData.kick = 2.6;
      return g;
    }

    // ---------- новые пулемёты, снайперки, дробовики и тяжёлое ----------
    if (kind === 'vyuga') {
      // компактный ручной пулемёт: кожух ствола, барабан и сошки
      bx(0.06, 0.092, 0.36, 0, 0, 0.02, metal, g);
      const vyBolt = act('bolt');
      bx(0.04, 0.016, 0.024, 0.044, 0.028, -0.02, steel, vyBolt);
      vyBolt.userData.travel = 0.055;
      bx(0.052, 0.03, 0.32, 0, 0.066, 0.01, dark, g);
      bx(0.064, 0.058, 0.21, 0, 0.002, -0.26, dark, g);
      cyl(0.013, 0.013, 0.34, 0, 0.026, -0.5, steel, g, 10);
      for (let i = 0; i < 4; i++) cyl(0.021, 0.021, 0.028, 0, 0.026, -0.38 - i * 0.065, dark, g, 8);
      bx(0.014, 0.05, 0.02, 0, 0.066, -0.62, dark, g);
      const vdrum = cyl(0.062, 0.062, 0.12, 0, -0.115, 0.01, steel, g, 14);
      vdrum.rotation.z = Math.PI / 2;
      bx(0.045, 0.075, 0.05, 0, -0.075, 0.16, dark, g).rotation.x = -0.28;
      bx(0.032, 0.04, 0.19, 0, 0.004, 0.29, steel, g);
      bx(0.052, 0.085, 0.035, 0, 0.004, 0.4, dark, g);
      optic(0.1, -0.02, 0.12, 0.02);
      const vb1 = bx(0.012, 0.22, 0.012, -0.045, -0.13, -0.44, steel, g);
      vb1.rotation.z = 0.4;
      const vb2 = bx(0.012, 0.22, 0.012, 0.045, -0.13, -0.44, steel, g);
      vb2.rotation.z = -0.4;
      paw(0.006, -0.06, 0.165, -0.32, 0.1, 0.1, true);
      paw(-0.014, -0.008, -0.25, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.3, -1.0);
      forearm(-0.11, -0.2, -0.12, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.026, -0.68);
      g.userData.kick = 1.2;
      return g;
    }

    if (kind === 'korshun') {
      // лёгкая снайперская винтовка с деревянным цевьём и ручным затвором
      bx(0.052, 0.08, 0.34, 0, 0, 0.02, metal, g);
      bx(0.06, 0.056, 0.24, 0, 0.002, -0.27, wood, g);
      bx(0.05, 0.024, 0.3, 0, 0.06, 0.0, dark, g);
      cyl(0.011, 0.011, 0.54, 0, 0.024, -0.65, steel, g, 10);
      cyl(0.016, 0.016, 0.06, 0, 0.024, -0.94, dark, g, 8);
      // ручной затвор: рукоятка поднимается, отходит назад, идёт вперёд и опускается
      const krBolt = act('sbolt', 0.03, 0.04, 0.07, 0, 0, 0.55);
      bx(0.075, 0.014, 0.016, 0.038, 0, 0, steel, krBolt);
      sph(0.015, 0.08, 0, 0, steel, krBolt, 8);
      krBolt.userData.travel = 0.08;
      bx(0.038, 0.06, 0.09, 0, -0.07, 0.0, dark, g);
      bx(0.04, 0.1, 0.055, 0, -0.075, 0.13, wood, g).rotation.x = -0.3;
      bx(0.046, 0.07, 0.2, 0, 0.008, 0.25, wood, g);
      bx(0.05, 0.024, 0.12, 0, 0.052, 0.24, dark, g);
      bx(0.052, 0.09, 0.03, 0, 0.002, 0.36, dark, g);
      optic(0.103, -0.02, 0.21, 0.026);
      paw(0.006, -0.062, 0.145, -0.32, 0.1, 0.1, true);
      paw(-0.014, -0.008, -0.28, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.28, -1.0);
      forearm(-0.11, -0.2, -0.14, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.024, -0.97);
      g.userData.kick = 2.3;
      return g;
    }

    if (kind === 'taifun') {
      // самозарядная снайперская винтовка в модульном шасси
      bx(0.058, 0.092, 0.44, 0, 0, 0.02, metal, g);
      const tfBolt = act('bolt');
      bx(0.04, 0.016, 0.024, 0.042, 0.03, 0.06, steel, tfBolt);
      tfBolt.userData.travel = 0.05;
      bx(0.05, 0.03, 0.4, 0, 0.062, 0.01, dark, g);
      bx(0.064, 0.052, 0.23, 0, 0.004, -0.31, dark, g);
      cyl(0.011, 0.011, 0.5, 0, 0.024, -0.66, steel, g, 10);
      cyl(0.019, 0.019, 0.09, 0, 0.024, -0.92, dark, g, 10);
      bx(0.05, 0.02, 0.14, 0, 0.068, -0.22, steel, g);
      optic(0.112, -0.03, 0.25, 0.028);
      bx(0.042, 0.15, 0.085, 0, -0.1, 0.02, dark, g);
      bx(0.04, 0.11, 0.055, 0, -0.075, 0.14, dark, g).rotation.x = -0.25;
      bx(0.052, 0.075, 0.2, 0, 0.01, 0.31, dark, g);
      bx(0.032, 0.05, 0.11, 0, 0.05, 0.27, dark, g);
      bx(0.052, 0.095, 0.032, 0, 0.002, 0.425, dark, g);
      paw(0.006, -0.062, 0.16, -0.3, 0.1, 0.1, true);
      paw(-0.014, -0.01, -0.29, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.33, -0.96);
      forearm(-0.11, -0.2, -0.14, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.024, -0.97);
      g.userData.kick = 1.95;
      return g;
    }

    if (kind === 'duplet') {
      // короткий двуствольный дробовик с двумя курками
      bx(0.074, 0.082, 0.25, 0, 0.01, 0.02, metal, g);
      // ствольный блок на шарнире: при перезарядке «раскрывается» вниз
      const dpBrk = act('break', 0, 0.0, -0.09);
      cyl(0.015, 0.015, 0.52, -0.021, 0.03, -0.31, steel, dpBrk, 10);
      cyl(0.015, 0.015, 0.52, 0.021, 0.03, -0.31, steel, dpBrk, 10);
      bx(0.07, 0.024, 0.12, 0, 0.006, -0.11, wood, dpBrk);
      bx(0.046, 0.02, 0.06, 0, 0.055, -0.43, dark, dpBrk);
      dpBrk.userData.open = 0.55;
      bx(0.042, 0.1, 0.055, 0, -0.072, 0.11, wood, g).rotation.x = -0.3;
      bx(0.052, 0.078, 0.25, 0, 0.004, 0.26, wood, g);
      bx(0.056, 0.098, 0.032, 0, 0.0, 0.39, dark, g);
      bx(0.04, 0.018, 0.075, 0, -0.045, 0.05, dark, g);
      const dh1 = bx(0.012, 0.04, 0.02, -0.024, 0.066, 0.11, steel, g);
      dh1.rotation.x = 0.5;
      const dh2 = bx(0.012, 0.04, 0.02, 0.024, 0.066, 0.11, steel, g);
      dh2.rotation.x = 0.5;
      paw(0.006, -0.06, 0.11, -0.32, 0.1, 0.1, true);
      paw(-0.014, -0.01, -0.2, 0.08, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.24, -1.0);
      forearm(-0.11, -0.2, -0.1, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.03, -0.67);
      g.userData.kick = 2.0;
      return g;
    }

    if (kind === 'bars') {
      // тактический самозарядный дробовик с коробчатым магазином
      bx(0.056, 0.085, 0.3, 0, 0, 0.02, metal, g);
      const bsBolt = act('bolt');
      bx(0.04, 0.016, 0.024, 0.042, 0.03, 0.03, steel, bsBolt);
      bsBolt.userData.travel = 0.045;
      bx(0.05, 0.028, 0.25, 0, 0.06, 0.0, dark, g);
      bx(0.064, 0.055, 0.18, 0, 0.004, -0.23, dark, g);
      cyl(0.014, 0.014, 0.38, 0, 0.026, -0.45, steel, g, 10);
      cyl(0.023, 0.023, 0.07, 0, 0.026, -0.66, dark, g, 10);
      bx(0.014, 0.052, 0.02, 0, 0.062, -0.6, dark, g);
      optic(0.1, -0.07, 0.08, 0.017);
      bx(0.042, 0.16, 0.075, 0, -0.104, 0.02, dark, g);
      bx(0.04, 0.11, 0.055, 0, -0.075, 0.13, dark, g).rotation.x = -0.28;
      bx(0.046, 0.082, 0.18, 0, 0.006, 0.27, dark, g);
      bx(0.052, 0.095, 0.032, 0, 0.002, 0.38, dark, g);
      bx(0.034, 0.05, 0.13, 0, -0.052, -0.27, dark, g);
      paw(0.006, -0.06, 0.11, -0.34, 0.1, 0.1, true);
      paw(-0.014, -0.01, -0.24, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.24, -1.0);
      forearm(-0.11, -0.2, -0.12, -1.15);
      g.userData.muzzle = new THREE.Vector3(0, 0.026, -0.71);
      g.userData.kick = 1.15;
      return g;
    }

    if (kind === 'grom') {
      // ручной гранатомёт: короткий ствол, массивный барабан и рукоять
      bx(0.072, 0.1, 0.34, 0, 0, 0.04, metal, g);
      bx(0.06, 0.036, 0.28, 0, 0.07, 0.03, dark, g);
      cyl(0.04, 0.04, 0.38, 0, 0.03, -0.38, dark, g, 12);
      cyl(0.055, 0.055, 0.08, 0, 0.03, -0.59, steel, g, 12);
      // барабан-револьвер на подвижной группе: 6 гнёзд, проворот на 60° за выстрел
      const grCyl = act('cyl', 0, -0.085, 0.0);
      cyl(0.082, 0.082, 0.14, 0, 0, 0, steel, grCyl, 12);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        cyl(0.02, 0.02, 0.145, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0, dark, grCyl, 8);
      }
      cyl(0.012, 0.012, 0.148, 0.05, 0, 0, glow, grCyl, 6);
      grCyl.userData.spin = Math.PI / 3;
      bx(0.1, 0.03, 0.12, 0, 0.115, 0.05, dark, g);
      bx(0.04, 0.11, 0.06, 0, -0.075, 0.2, dark, g).rotation.x = -0.28;
      bx(0.05, 0.1, 0.2, 0, 0.01, 0.31, dark, g);
      bx(0.056, 0.11, 0.035, 0, 0.0, 0.42, dark, g);
      bx(0.042, 0.13, 0.052, 0, -0.095, -0.3, dark, g);
      paw(0.006, -0.06, 0.2, -0.32, 0.1, 0.1, true);
      paw(-0.014, -0.01, -0.3, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.2, 0.33, -1.0);
      forearm(-0.11, -0.2, -0.14, -1.15);
      // граната для анимации заряжания (скрыта вне перезарядки)
      const grLoad = act('rload', 0, 0.03, -0.95);
      grLoad.visible = false;
      cyl(0.028, 0.028, 0.26, 0, 0, 0, steel, grLoad, 8);
      const grTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 8), dark);
      grTip.rotation.x = -Math.PI / 2; grTip.position.z = -0.18; grLoad.add(grTip);
      grLoad.userData.loadTo = -0.42;
      g.userData.muzzle = new THREE.Vector3(0, 0.03, -0.65);
      g.userData.kick = 1.5;
      return g;
    }

    if (kind === 'kope') {
      // одноразовый реактивный гранатомёт: длинная тонкая труба, прицел и упор
      cyl(0.044, 0.048, 0.86, 0, 0.06, -0.18, metal, g, 12);
      cyl(0.068, 0.044, 0.11, 0, 0.06, -0.66, dark, g, 12);
      cyl(0.062, 0.062, 0.075, 0, 0.06, 0.29, dark, g, 12);
      cyl(0.05, 0.05, 0.045, 0, 0.06, -0.38, steel, g, 12);
      bx(0.038, 0.12, 0.06, 0, -0.035, 0.13, wood, g);
      bx(0.03, 0.07, 0.05, 0, 0.14, -0.1, dark, g);
      bx(0.014, 0.03, 0.02, 0, 0.17, -0.12, glow, g);
      bx(0.07, 0.095, 0.07, 0, 0.015, 0.34, dark, g);
      paw(0.006, -0.045, 0.1, -0.3, 0.1, 0.1, true);
      paw(-0.012, -0.02, -0.3, 0.05, -0.15, -0.15, false);
      forearm(0.035, -0.18, 0.22, -1.0);
      forearm(-0.105, -0.18, -0.12, -1.15);
      // ракета для анимации заряжания (скрыта вне перезарядки)
      const kpLoad = act('rload', 0, 0.06, -1.05);
      kpLoad.visible = false;
      cyl(0.026, 0.026, 0.3, 0, 0, 0, steel, kpLoad, 8);
      const kpTip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.11, 8), dark);
      kpTip.rotation.x = -Math.PI / 2; kpTip.position.z = -0.2; kpLoad.add(kpTip);
      bx(0.075, 0.012, 0.06, 0, 0, 0.16, steel, kpLoad);
      kpLoad.userData.loadTo = -0.42;
      g.userData.muzzle = new THREE.Vector3(0, 0.06, -0.7);
      g.userData.kick = 2.1;
      return g;
    }
    // ---------- АК-74 ----------
    // ствольная коробка
    bx(0.056, 0.088, 0.34, 0, 0, 0, metal, g);
    // затвор с рукояткой перезаряжания справа
    const akBolt = act('bolt');
    bx(0.045, 0.018, 0.024, 0.05, 0.028, -0.02, steel, akBolt);
    akBolt.userData.travel = 0.06;
    // крышка ствольной коробки
    bx(0.05, 0.032, 0.27, 0, 0.058, 0.01, metal, g);
    // цевьё (дерево)
    bx(0.062, 0.052, 0.19, 0, 0.002, -0.26, wood, g);
    // газовая трубка
    bx(0.032, 0.028, 0.17, 0, 0.056, -0.26, steel, g);
    // ствол
    cyl(0.011, 0.011, 0.30, 0, 0.022, -0.49, steel, g, 10);
    // дульный тормоз
    cyl(0.019, 0.022, 0.08, 0, 0.022, -0.67, metal, g, 10);
    // мушка
    bx(0.014, 0.052, 0.022, 0, 0.062, -0.65, dark, g);
    // целик
    bx(0.028, 0.014, 0.055, 0, 0.078, -0.05, dark, g);
    // магазин
    const mag = bx(0.044, 0.17, 0.075, 0, -0.10, -0.02, dark, g);
    mag.rotation.x = 0.3;
    mag.position.set(0, -0.115, -0.035);
    // рукоять
    const grip = bx(0.042, 0.115, 0.06, 0, -0.075, 0.115, dark, g);
    grip.rotation.x = -0.3;
    // приклад
    bx(0.044, 0.062, 0.2, 0, 0.004, 0.27, wood, g);
    bx(0.052, 0.088, 0.035, 0, 0.004, 0.375, dark, g);
    // спусковая скоба
    bx(0.03, 0.018, 0.06, 0, -0.045, 0.07, dark, g);

    // правая лапа на рукояти
    paw(0.006, -0.058, 0.1, -0.32, 0.1, 0.1, true);
    forearm(0.035, -0.2, 0.245, -1.0);

    // левая лапа на цевье
    paw(-0.01, -0.014, -0.27, 0.08, -0.12, -0.15, false);
    forearm(-0.1, -0.19, -0.13, -1.12);

    // мушка-точка (эмиссив)
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), glow);
    dot.position.set(0, 0.072, -0.66);
    g.add(dot);

    g.userData.muzzle = new THREE.Vector3(0, 0.022, -0.72);
    g.userData.kick = 1.0;
    return g;
  }

  // ============================================================
  //  КОТ-БОЕЦ
  // ============================================================
  function buildCharacter(paletteIndex) {
    const idx = catIndex(paletteIndex);
    const mt = catMats(idx);
    // тёмные полоски и контурные детали меха
    const furDark = noSh(new THREE.MeshStandardMaterial({
      color: new THREE.Color(CATS[idx].fur).multiplyScalar(0.66).getHex(),
      map: Tex.get('fur'), bumpMap: Tex.bump('fur'), bumpScale: 0.008,
      roughness: 0.94, metalness: 0
    }));
    const root = new THREE.Group();
    const body = new THREE.Group();       // для анимации падения
    root.add(body);

    // верхняя часть тела вращается вокруг пояса: наклон по прицелу и присед
    const upperPivot = new THREE.Group();
    upperPivot.position.y = 0.95;
    body.add(upperPivot);
    const upper = new THREE.Group();
    upper.position.y = -0.95;
    upperPivot.add(upper);

    // ---------- ноги ----------
    const legL = new THREE.Group();
    const legR = new THREE.Group();
    legL.position.set(-0.105, 0.80, 0);
    legR.position.set(0.105, 0.80, 0);
    body.add(legL); body.add(legR);
    [[legL, -1], [legR, 1]].forEach(function (pair) {
      const g = pair[0];
      // бедро и голень
      cap(0.078, 0.24, 0, -0.17, 0, mt.fur, g, 14);
      cap(0.062, 0.2, 0, -0.44, 0.01, mt.fur, g, 14);
      // пушистая манжета на щиколотке
      const ank = sph(0.068, 0, -0.56, 0.005, mt.fur, g, 10);
      ank.scale.set(1.05, 0.55, 1.05);
      // лапа с пальцами и когтями
      const paw = sph(0.085, 0, -0.655, -0.03, mt.fur, g, 16);
      paw.scale.set(1.0, 0.52, 1.5);
      for (let i = -1; i <= 1; i++) {
        const toe = sph(0.028, i * 0.045, -0.66, -0.125, mt.fur, g, 10);
        toe.scale.set(1, 0.8, 1.5);
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.03, 5), M('claw', 0xd9d2c2, 0.5, 0.1));
        claw.rotation.x = -Math.PI / 2 + 0.25;
        claw.position.set(i * 0.045, -0.668, -0.152);
        g.add(claw);
      }
      const pad = sph(0.026, 0, -0.695, -0.055, mt.pad, g, 10);
      pad.scale.set(1.15, 0.35, 1.2);
      // наколенник и щиток голени
      const kn = sph(0.07, 0, -0.33, -0.07, mt.vest, g, 12);
      kn.scale.set(1, 1.1, 0.5);
      const shin = bx(0.095, 0.13, 0.028, 0, -0.45, -0.064, mt.vest, g);
      shin.rotation.x = -0.08;
    });

    // ---------- торс ----------
    const torso = cap(0.195, 0.32, 0, 1.08, 0, mt.fur, upper, 18);
    torso.scale.z = 0.88;
    // светлый живот и грудь
    const belly = cap(0.105, 0.18, 0, 1.07, -0.115, mt.belly, upper, 14);
    belly.scale.z = 0.7;
    // бронежилет
    const vest = cap(0.212, 0.24, 0, 1.12, 0.035, mt.vest, upper, 16);
    vest.scale.z = 0.82;
    // подсумки
    for (let i = -1; i <= 1; i++) {
      bx(0.095, 0.11, 0.06, i * 0.115, 0.98, -0.16, mt.vest, body);
      bx(0.099, 0.022, 0.066, i * 0.115, 1.033, -0.159, mt.strap, body);
    }
    // лямки
    [-1, 1].forEach(function (s) {
      const strap = bx(0.055, 0.3, 0.028, s * 0.10, 1.22, -0.152, mt.strap, body);
      strap.rotation.z = s * 0.12;
      strap.rotation.x = -0.06;
    });
    // пояс и пряжка
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 8, 22), mt.strap);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.92;
    belt.scale.set(1, 0.88, 1);
    belt.castShadow = true;
    upper.add(belt);
    bx(0.055, 0.042, 0.02, 0, 0.92, -0.176, mt.accent, body);

    // ---------- голова ----------
    const head = new THREE.Group();
    head.position.y = 1.46;
    upper.add(head);

    const neck = cap(0.075, 0.04, 0, -0.145, 0, mt.fur, head, 12);
    neck.scale.z = 0.9;

    const skull = sph(0.165, 0, 0, 0, mt.fur, head, 22);
    skull.scale.set(1, 0.94, 0.96);

    // пухлые щёки
    [-1, 1].forEach(function (s) {
      const cheek = sph(0.082, s * 0.098, -0.03, -0.045, mt.fur, head, 14);
      cheek.scale.set(1, 0.9, 1.05);
    });

    // морда
    const muzzle = sph(0.075, 0, -0.052, -0.135, mt.belly, head, 16);
    muzzle.scale.set(1.3, 0.85, 1.05);

    // нос
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.03, 4), mt.pad);
    nose.rotation.x = -Math.PI / 2;
    nose.rotation.z = Math.PI / 4;
    nose.position.set(0, -0.028, -0.212);
    head.add(nose);

    // глаза с зрачками и бликом
    [-1, 1].forEach(function (s) {
      sph(0.039, s * 0.072, 0.038, -0.132, mt.eye, head, 16);
      sph(0.015, s * 0.072, 0.038, -0.168, mt.pupil, head, 10);
      sph(0.006, s * 0.072 - 0.009, 0.052, -0.176, mt.glint, head, 8);
    });

    // уши с розовой подкладкой
    [-1, 1].forEach(function (s) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.16, 4), mt.fur);
      ear.position.set(s * 0.105, 0.155, 0.015);
      ear.rotation.z = s * 0.2;
      ear.rotation.y = Math.PI / 4;
      ear.castShadow = true;
      head.add(ear);

      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.11, 4), mt.ear);
      inner.position.set(s * 0.105, 0.152, -0.004);
      inner.rotation.z = s * 0.2;
      inner.rotation.y = Math.PI / 4;
      head.add(inner);
    });

    // полоски на лбу, брови и пушистые щёки — выразительная морда
    [-1, 0, 1].forEach(function (k) {
      const st = sph(0.032, k * 0.045, 0.125 - Math.abs(k) * 0.012, -0.06 + Math.abs(k) * 0.01, furDark, head, 10);
      st.scale.set(0.75, 0.4, 1.5);
      st.rotation.y = k * 0.25;
    });
    [-1, 1].forEach(function (s) {
      const brow = bx(0.055, 0.013, 0.022, s * 0.072, 0.088, -0.15, furDark, head);
      brow.rotation.z = -s * 0.26;
      brow.rotation.y = s * 0.2;
      // пряди шерсти на щеках
      const tuft1 = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5), mt.fur);
      tuft1.position.set(s * 0.155, -0.045, -0.03);
      tuft1.rotation.z = s * -1.15;
      tuft1.rotation.x = 0.2;
      head.add(tuft1);
      const tuft2 = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 5), mt.fur);
      tuft2.position.set(s * 0.14, -0.085, -0.05);
      tuft2.rotation.z = s * -1.35;
      head.add(tuft2);
    });
    // рот
    const mouth = bx(0.026, 0.009, 0.012, 0, -0.08, -0.2, M('mouth', 0x2a1c1a, 0.8, 0.05), head);
    mouth.rotation.x = 0.15;

    // усы
    [-1, 1].forEach(function (s) {
      for (let k = 0; k < 3; k++) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.17, 4),
          M('whisker', 0xf2eee2, 0.5, 0.05));
        w.position.set(s * (0.085 + k * 0.008), -0.05 - k * 0.012, -0.175);
        w.rotation.z = Math.PI / 2;
        w.rotation.y = s * (0.35 + k * 0.16);
        head.add(w);
      }
    });

    // ошейник и бирка
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.016, 8, 22), mt.accent);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -0.135;
    collar.castShadow = true;
    head.add(collar);
    const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 12), mt.metal);
    tag.rotation.x = Math.PI / 2;
    tag.position.set(0, -0.155, -0.095);
    head.add(tag);

    // ---------- лапы-руки ----------
    // держат оружие перед собой: плечи вперёд, предплечья сведены к стволу
    const armL = new THREE.Group(), armR = new THREE.Group();
    armL.position.set(-0.225, 1.28, 0);
    armR.position.set(0.225, 1.28, 0);
    upper.add(armL); upper.add(armR);
    let elbowL = null, elbowR = null, clawL = null, clawR = null;
    const bigClawMat = new THREE.MeshStandardMaterial({ color: 0xece4d4, roughness: 0.26, metalness: 0.16 });
    [[armL, -1, 0.58, 0.35], [armR, 1, 0.52, -0.16]].forEach(function (pair) {
      const g = pair[0], s = pair[1];
      sph(0.072, 0, 0, 0, mt.fur, g, 12);                 // плечо
      cap(0.055, 0.14, 0, -0.12, 0, mt.fur, g, 12);       // плечо-предплечье
      g.rotation.x = pair[2];
      g.rotation.z = pair[3];
      g.userData.baseRotZ = pair[3];

      // локоть
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.22, 0);
      elbow.rotation.x = 0.78;
      elbow.rotation.z = -pair[3] * 1.3;
      elbow.userData.baseRotX = elbow.rotation.x;
      elbow.userData.baseRotZ = elbow.rotation.z;
      g.add(elbow);
      if (s < 0) elbowL = elbow; else elbowR = elbow;

      cap(0.047, 0.13, 0, -0.08, 0, mt.fur, elbow, 12);
      // манжета-перчатка на запястье
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 14), mt.strap);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.145, 0);
      elbow.add(cuff);
      // лапа с пальцами, когтями и подушечкой
      const paw = sph(0.064, 0, -0.19, 0, mt.fur, elbow, 14);
      paw.scale.set(1, 0.92, 1.2);
      for (let i = -1; i <= 1; i++) {
        const toe = sph(0.022, i * 0.028, -0.2, -0.04, mt.fur, elbow, 8);
        toe.scale.set(1, 0.9, 1.35);
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.024, 5), M('claw', 0xd9d2c2, 0.5, 0.1));
        claw.rotation.x = -Math.PI / 2 + 0.25;
        claw.position.set(i * 0.028, -0.206, -0.072);
        elbow.add(claw);
      }
      const pad = sph(0.024, -s * 0.03, -0.19, 0.02, mt.pad, elbow, 8);
      pad.scale.set(0.55, 1, 1.2);
      // длинные кошачьи когти для оружия «Когти» — продолжают родную лапу
      // Когти кладём сразу мешами в clawSet: mergeTree склеит их в один меш на лапу
      // (одна-две лишние draw call вместо восьми на каждого персонажа).
      const clawSet = new THREE.Group();
      clawSet.visible = false;
      for (let ci = -1; ci <= 1; ci++) {
        const c = curvedClawMesh(bigClawMat, ci === 0 ? 0.095 : 0.084, 0.012, 0.03, 6, 5);
        c.position.set(ci * 0.036, -0.204, -0.068);
        c.rotation.set(-0.15, ci * 0.16, 0);
        clawSet.add(c);
      }
      const sideC = curvedClawMesh(bigClawMat, 0.066, 0.01, 0.022, 5, 5);
      sideC.position.set(s * 0.035, -0.194, -0.03);
      sideC.rotation.set(-0.16, s * 0.62, 0);
      clawSet.add(sideC);
      elbow.add(clawSet);
      if (s < 0) clawL = clawSet; else clawR = clawSet;
    });

    // ---------- хвост ----------
    const tail = new THREE.Group();
    tail.position.set(0, 0.9, 0.19);
    tail.rotation.x = 0.72;
    body.add(tail);
    const tailSegs = [];
    let parentSeg = tail;
    const TAIL_N = 7;
    for (let i = 0; i < TAIL_N; i++) {
      const seg = new THREE.Group();
      seg.position.y = i === 0 ? 0 : 0.105;
      seg.rotation.x = -0.1;
      seg.userData.baseX = -0.1;
      const m = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.029 - i * 0.0025, 0.082, 4, 10),
        i >= TAIL_N - 1 ? mt.belly : (i % 2 === 1 ? furDark : mt.fur)
      );
      m.position.y = 0.05;
      m.castShadow = true;
      seg.add(m);
      parentSeg.add(seg);
      parentSeg = seg;
      tailSegs.push(seg);
    }
    // белый кончик
    const tip = sph(0.019, 0, 0.095, 0, mt.belly, parentSeg, 10);
    tip.scale.set(1, 1.25, 1);

    // ---------- оружие в руках ----------
    // сюда подставляется модель текущего ствола (Models.setCharacterWeapon)
    const gunMount = new THREE.Group();
    gunMount.position.set(0.15, 1.12, -0.38);
    upper.add(gunMount);

    // ---------- premium silhouette pass ----------
    // Дорогой читаемый силуэт: фасетированные наплечники, пластины брони,
    // швы и светящийся идентификатор. Все детали остаются частью рига.
    const armorOpts = {
      color: mt.vest.color,
      roughness: 0.48,
      metalness: 0.42,
      envMapIntensity: 1.15
    };
    let armor;
    if (window.__IS_ANDROID__) {
      armor = new THREE.MeshStandardMaterial(armorOpts);
    } else {
      armorOpts.clearcoat = 0.35;
      armorOpts.clearcoatRoughness = 0.24;
      armor = new THREE.MeshPhysicalMaterial(armorOpts);
    }
    const armorDark = new THREE.MeshStandardMaterial({
      color: 0x15191f, roughness: 0.62, metalness: 0.55,
      emissive: 0x05070a, emissiveIntensity: 0.3
    });
    const trim = noSh(new THREE.MeshStandardMaterial({
      color: mt.c.accent, roughness: 0.28, metalness: 0.5,
      emissive: mt.c.accent, emissiveIntensity: 0.16
    }));
    function plate(w, h, d, x, y, z, mat, parent) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      p.position.set(x, y, z); p.castShadow = true; p.receiveShadow = true;
      (parent || upper).add(p); return p;
    }
    // raised chest plate with bevel-like layered construction
    plate(0.23, 0.22, 0.035, 0, 1.14, -0.218, armor, upper);
    plate(0.16, 0.12, 0.012, 0, 1.14, -0.241, armorDark, upper);
    plate(0.09, 0.012, 0.006, 0, 1.19, -0.251, trim, upper);
    // shoulder shells follow the arm pivot and make factions readable at distance
    [-1, 1].forEach(function (s) {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), armor);
      sh.scale.set(1.15, 0.62, 0.82); sh.position.set(s * 0.205, 1.285, -0.015);
      sh.rotation.z = s * 0.16; sh.castShadow = true; upper.add(sh);
      const stripe = plate(0.012, 0.075, 0.018, s * 0.205, 1.29, -0.094, trim, upper);
      stripe.rotation.z = s * 0.16;
    });
    // compact comms backpack and collar hardware (visible in profile / third person)
    plate(0.22, 0.26, 0.085, 0, 1.12, 0.15, armorDark, upper);
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.012, 8, 24), trim);
    collarRing.rotation.x = Math.PI / 2; collarRing.position.set(0, 1.315, -0.01);
    collarRing.castShadow = true; upper.add(collarRing);
    const comm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.07, 0.018), trim);
    comm.position.set(0.135, 1.36, 0.01); comm.rotation.z = -0.35; comm.castShadow = true; upper.add(comm);
    // пушистая грудка под ошейником
    [-1, 0, 1].forEach(function (k) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 5), mt.belly);
      tuft.position.set(k * 0.05, 1.3 - Math.abs(k) * 0.015, -0.17);
      tuft.rotation.x = Math.PI - 0.3;
      tuft.rotation.z = k * 0.2;
      upper.add(tuft);
    });

    // позиции для попаданий
    root.userData.parts = {
      head: head, body: body, legL: legL, legR: legR,
      armL: armL, armR: armR, elbowL: elbowL, elbowR: elbowR,
      clawsL: clawL, clawsR: clawR,
      gunMount: gunMount, gun: gunMount, tail: tail, tailSegs: tailSegs, upper: upperPivot
    };
    root.userData.weaponKind = null;
    root.userData.weaponModel = null;
    root.userData.anim = null;
    root.userData.cat = mt.c;
    root.userData.catIndex = idx;

    root.traverse(function (o) {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    // после склейки частей остаются только группы для анимации
    mergeTree(root);
    // мелкие детали (глаза, усы, когти, ремешки, пряжки) не рисуем в карту
    // теней и не заставляем их шейдеры читать теневую карту — силуэт кота
    // не меняется, а вызовов в проходе теней становится заметно меньше
    const detailMeshes = [];
    root.traverse(function (o) {
      if (!o.isMesh) return;
      const ns = o.material && o.material.userData && o.material.userData.noShadow;
      if (ns) { o.castShadow = false; o.receiveShadow = false; detailMeshes.push(o); }
    });
    root.userData.detailMeshes = detailMeshes;
    // на Android хвост из 7 сегментов даёт 8 лишних вызовов в карту теней;
    // его тонкая тень почти не читается, поэтому на мобильных её не рисуем
    if (window.__IS_ANDROID__) {
      const ap = root.userData.parts;
      if (ap && ap.tailSegs) {
        ap.tailSegs.forEach(function (g) {
          g.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
        });
      }
      // когти-оружие тоже без тени на мобильных (как и стволы в руках)
      if (ap && ap.clawsL) ap.clawsL.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
      if (ap && ap.clawsR) ap.clawsR.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
    }

    return root;
  }

  // ---------- оружие в руках персонажа (боты и сетевые игроки) ----------
  function setCharacterWeapon(model, kind, palette, skinKey) {
    if (!model) return;
    const parts = model.userData && model.userData.parts;
    if (!parts || !parts.gunMount) return;
    const k = kind || 'pistol';
    const key = skinKey || '';
    if (model.userData.weaponKind === k && model.userData.weaponSkin === key && parts.weaponModel) return;
    const mount = parts.gunMount;
    if (parts.weaponModel) {
      mount.remove(parts.weaponModel);
      parts.weaponModel.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
      parts.weaponModel = null;
    }
    const isClaws = k === 'claws';
    // родные длинные когти кота больше не используются: КЛИНКИ — это два мини-ножа в руках
    if (parts.clawsL) parts.clawsL.visible = false;
    if (parts.clawsR) parts.clawsR.visible = false;
    const isKnife = k === 'knife' || k === 'claws' || k === 'karambit' || k === 'butterfly';
    let w = null;
    try { w = buildWeapon(k, palette || null, model.userData.catIndex || 0, true); } catch (e) { w = null; }
    if (w) {
      w.scale.setScalar(k === 'karambit' ? 1.08 : isKnife ? 1.05 : 0.95);
      w.position.set(0, isKnife ? 0.05 : 0, isKnife ? 0.07 : -0.06);
      w.traverse(function (o) { if (o.isMesh) o.castShadow = !window.__IS_ANDROID__; });
      mount.add(w);
      parts.weaponModel = w;
    }
    model.userData.weaponKind = k;
    model.userData.weaponSkin = key;
    parts.weaponKind = k;
    const swDur = k === 'butterfly' ? 0.62 : k === 'karambit' ? 0.5 : k === 'claws' ? 0.5 : 0.3;
    const swingDur = k === 'karambit' ? 0.42 : k === 'claws' ? 0.32 : 0.36;
    // смена оружия/доставание: свой темп для керамбита, когтей, обычного ножа и стволов
    model.userData.anim = {
      kick: 0, reload: 0, reloadDur: 1.6,
      switchT: swDur, switchDur: swDur,
      swingT: 0, swingDur: swingDur, melee: isKnife,
      bobT: 0, combo: 0, side: 1
    };
  }

  return {
    buildWeapon: buildWeapon, buildCharacter: buildCharacter, buildFish: buildFish,
    buildWeaponProp: buildWeaponProp, setCharacterWeapon: setCharacterWeapon,
    CATS: CATS, catIndex: catIndex
  };
})();
