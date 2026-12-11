/* ============================================================
   DUST YARD — модели оружия и бойцов (собраны из примитивов)
   ============================================================ */
window.Models = (function () {
  'use strict';

  const mats = {};
  function M(name, color, rough, metal, emissive) {
    if (!mats[name]) {
      mats[name] = new THREE.MeshStandardMaterial({
        color: color,
        roughness: rough === undefined ? 0.6 : rough,
        metalness: metal === undefined ? 0.2 : metal,
        emissive: emissive || 0x000000,
        emissiveIntensity: emissive ? 1.4 : 0
      });
    }
    return mats[name];
  }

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

  // ============================================================
  //  ОРУЖИЕ В РУКАХ (вид от первого лица)
  // ============================================================
  function buildWeapon(kind, skin) {
    const g = new THREE.Group();
    // своя палитра на каждый вьюмодель, чтобы скин не влиял на бойцов
    const sc = skin || { metal: 0x50555c, wood: 0x7d4a22, dark: 0x272a2e };
    const metal = new THREE.MeshStandardMaterial({ color: sc.metal, roughness: 0.42, metalness: 0.65 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x777d85, roughness: 0.32, metalness: 0.8 });
    const dark = new THREE.MeshStandardMaterial({ color: sc.dark, roughness: 0.68, metalness: 0.12 });
    const wood = new THREE.MeshStandardMaterial({ color: sc.wood, roughness: 0.7, metalness: 0.0 });
    const glow = M('sightGlow', 0xff3a1e, 0.3, 0.0, 0xff2a10);
    const glove = M('glove', 0x35322c, 0.9, 0.0);
    const sleeve = M('sleeve', 0x4a4a3c, 0.9, 0.0);

    if (kind === 'smg') {
      // ---------- ПП ----------
      bx(0.052, 0.082, 0.30, 0, 0, 0.02, metal, g);
      bx(0.058, 0.062, 0.14, 0, -0.004, -0.22, dark, g);      // цевьё
      cyl(0.012, 0.012, 0.16, 0, 0.014, -0.36, steel, g, 8);   // ствол
      bx(0.036, 0.036, 0.10, 0, 0.014, -0.42, dark, g);        // кожух
      bx(0.05, 0.046, 0.10, 0, 0.062, 0.02, dark, g);          // верх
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
      // руки
      const rh = bx(0.072, 0.08, 0.1, 0.004, -0.055, 0.11, glove, g);
      rh.rotation.x = -0.3;
      bx(0.085, 0.072, 0.12, -0.012, -0.012, -0.235, glove, g);
      bx(0.07, 0.07, 0.17, 0.03, -0.13, 0.24, sleeve, g).rotation.x = 0.55;
      bx(0.066, 0.066, 0.18, -0.05, -0.09, -0.1, sleeve, g).rotation.x = 0.65;
      g.userData.muzzle = new THREE.Vector3(0, 0.014, -0.47);
      g.userData.kick = 0.8;
      return g;
    }

    if (kind === 'shotgun') {
      // ---------- дробовик ----------
      bx(0.05, 0.075, 0.26, 0, 0, 0.02, metal, g);             // коробка
      bx(0.058, 0.06, 0.16, 0, 0.004, -0.2, wood, g);          // цевьё-помпа
      cyl(0.014, 0.014, 0.44, 0, 0.026, -0.46, steel, g, 10);   // ствол
      cyl(0.011, 0.011, 0.36, 0, -0.008, -0.42, steel, g, 8);   // подствольный магазин
      bx(0.012, 0.03, 0.014, 0, 0.048, -0.66, glow, g);         // мушка
      bx(0.038, 0.075, 0.24, 0, 0.004, 0.28, wood, g);          // приклад
      bx(0.045, 0.09, 0.035, 0, 0.0, 0.41, dark, g);
      const grip = bx(0.04, 0.1, 0.055, 0, -0.07, 0.13, wood, g);
      grip.rotation.x = -0.3;
      bx(0.03, 0.02, 0.09, 0, -0.05, -0.16, dark, g);           // спусковая скоба
      // руки
      const rh = bx(0.072, 0.082, 0.1, 0.004, -0.055, 0.11, glove, g);
      rh.rotation.x = -0.3;
      const lh = bx(0.09, 0.078, 0.14, -0.012, 0.0, -0.2, glove, g);
      lh.rotation.x = 0.05;
      bx(0.07, 0.07, 0.17, 0.03, -0.13, 0.25, sleeve, g).rotation.x = 0.55;
      bx(0.07, 0.07, 0.19, -0.05, -0.1, -0.08, sleeve, g).rotation.x = 0.6;
      g.userData.muzzle = new THREE.Vector3(0, 0.026, -0.68);
      g.userData.kick = 1.6;
      return g;
    }

    if (kind === 'pistol') {
      bx(0.05, 0.07, 0.22, 0, 0, -0.02, metal, g);
      bx(0.044, 0.10, 0.07, 0, -0.08, 0.05, dark, g).rotation.x = -0.2;
      cyl(0.016, 0.016, 0.1, 0, 0.01, -0.16, steel, g);
      bx(0.012, 0.02, 0.028, 0, 0.04, -0.08, glow, g);
      // руки
      bx(0.08, 0.09, 0.13, 0.002, -0.075, 0.045, glove, g);
      bx(0.075, 0.08, 0.12, -0.055, -0.07, 0.02, glove, g);
      bx(0.075, 0.075, 0.18, 0.02, -0.12, 0.19, sleeve, g).rotation.x = 0.5;
      bx(0.075, 0.075, 0.18, -0.09, -0.11, 0.16, sleeve, g).rotation.x = 0.5;
      g.userData.muzzle = new THREE.Vector3(0, 0.01, -0.22);
      g.userData.kick = 0.9;
      return g;
    }

    // ---------- АК-74 ----------
    // ствольная коробка
    bx(0.056, 0.088, 0.34, 0, 0, 0, metal, g);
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

    // правая рука на рукояти
    const rh = bx(0.075, 0.085, 0.105, 0.004, -0.055, 0.10, glove, g);
    rh.rotation.x = -0.32;
    bx(0.07, 0.07, 0.17, 0.03, -0.13, 0.24, sleeve, g).rotation.x = 0.55;

    // левая рука на цевье
    const lh = bx(0.085, 0.075, 0.13, -0.01, -0.012, -0.27, glove, g);
    lh.rotation.x = 0.08;
    bx(0.072, 0.072, 0.19, -0.05, -0.09, -0.12, sleeve, g).rotation.x = 0.6;
    bx(0.072, 0.072, 0.14, -0.075, -0.15, 0.02, sleeve, g).rotation.x = 0.9;

    // мушка-точка (эмиссив)
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 8), glow);
    dot.position.set(0, 0.072, -0.66);
    g.add(dot);

    g.userData.muzzle = new THREE.Vector3(0, 0.022, -0.72);
    g.userData.kick = 1.0;
    return g;
  }

  // ============================================================
  //  БОЕЦ
  // ============================================================
  const PALETTES = [
    { uni: 0xb59a63, vest: 0x6b6247, helm: 0x8a7a54, skin: 0xb98a63, boot: 0x33291d, accent: 0xff9d2e },
    { uni: 0x4e5a63, vest: 0x333b42, helm: 0x49525a, skin: 0xc79b73, boot: 0x22282b, accent: 0x5ec2ff },
    { uni: 0x6a5c46, vest: 0x423a2d, helm: 0x574b39, skin: 0x9c6f4c, boot: 0x2a2118, accent: 0x8aff6a },
    { uni: 0x5b4a52, vest: 0x3a3036, helm: 0x4b3f47, skin: 0xb08058, boot: 0x241c20, accent: 0xff6ad5 }
  ];

  function buildCharacter(paletteIndex) {
    const p = PALETTES[paletteIndex % PALETTES.length];
    const uni = new THREE.MeshStandardMaterial({ color: p.uni, roughness: 0.85, metalness: 0.05 });
    const vest = new THREE.MeshStandardMaterial({ color: p.vest, roughness: 0.8, metalness: 0.1 });
    const helm = new THREE.MeshStandardMaterial({ color: p.helm, roughness: 0.62, metalness: 0.25 });
    const skinM = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.85, metalness: 0.0 });
    const bootM = new THREE.MeshStandardMaterial({ color: p.boot, roughness: 0.9, metalness: 0.1 });
    const metalM = new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.4, metalness: 0.8 });

    const root = new THREE.Group();
    const body = new THREE.Group();       // для анимации падения
    root.add(body);

    // ноги
    const legL = new THREE.Group();
    const legR = new THREE.Group();
    legL.position.set(-0.11, 0.86, 0);
    legR.position.set(0.11, 0.86, 0);
    body.add(legL); body.add(legR);
    const thighGeo = new THREE.BoxGeometry(0.155, 0.46, 0.17);
    const shinGeo = new THREE.BoxGeometry(0.14, 0.42, 0.15);
    [[legL, -1], [legR, 1]].forEach(function (pair) {
      const g = pair[0];
      const th = new THREE.Mesh(thighGeo, uni); th.position.y = -0.22; g.add(th);
      const sh = new THREE.Mesh(shinGeo, uni); sh.position.y = -0.62; g.add(sh);
      const bt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.24), bootM);
      bt.position.set(0, -0.83, 0.03); g.add(bt);
      // наколенник
      const kn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), vest);
      kn.position.set(0, -0.46, -0.09); g.add(kn);
    });

    // торс
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.26), uni);
    torso.position.y = 1.16;
    body.add(torso);
    const vestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.40, 0.31), vest);
    vestMesh.position.y = 1.18;
    body.add(vestMesh);
    // подсумки
    for (let i = -1; i <= 1; i++) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.07), vest);
      pouch.position.set(i * 0.14, 1.02, -0.18);
      body.add(pouch);
    }
    // пояс
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.28), bootM);
    belt.position.y = 0.9; body.add(belt);
    // ранец
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.32, 0.16), vest);
    pack.position.set(0, 1.2, 0.20); body.add(pack);

    // голова
    const head = new THREE.Group();
    head.position.y = 1.56;
    body.add(head);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), skinM);
    neck.position.y = -0.06; head.add(neck);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.235, 0.225), skinM);
    skull.position.y = 0.075; head.add(skull);
    // шлем
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.15, 0.265), helm);
    helmet.position.y = 0.155; head.add(helmet);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, 0.09), helm);
    brim.position.set(0, 0.10, -0.15); head.add(brim);
    // очки / маска
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.06, 0.02), new THREE.MeshStandardMaterial({ color: 0x151a1c, roughness: 0.2, metalness: 0.6 }));
    goggles.position.set(0, 0.10, -0.12); head.add(goggles);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), vest);
    mask.position.set(0, 0.0, -0.10); head.add(mask);
    // узкая полоска-идентификатор на шлеме
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.02),
      new THREE.MeshBasicMaterial({ color: p.accent }));
    marker.position.set(0, 0.20, -0.135);
    head.add(marker);

    // руки
    const armL = new THREE.Group(), armR = new THREE.Group();
    armL.position.set(-0.27, 1.36, 0);
    armR.position.set(0.27, 1.36, 0);
    body.add(armL); body.add(armR);
    [[armL, -1], [armR, 1]].forEach(function (pair) {
      const g = pair[0];
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.30, 0.13), uni);
      up.position.y = -0.15; g.add(up);
      const lo = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.30, 0.115), uni);
      lo.position.set(pair[1] * 0.03, -0.42, -0.06); g.add(lo);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.10, 0.10), bootM);
      hand.position.set(pair[1] * 0.05, -0.57, -0.12); g.add(hand);
    });

    // оружие в руках
    const gun = new THREE.Group();
    const gm = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.45, metalness: 0.75 });
    const gd = new THREE.MeshStandardMaterial({ color: 0x191b1e, roughness: 0.7, metalness: 0.1 });
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.09, 0.44), gm);
    rec.position.set(0, 0, 0); gun.add(rec);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), gm);
    bar.rotation.x = Math.PI / 2; bar.position.set(0, 0.02, -0.38); gun.add(bar);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.08), gd);
    mag.position.set(0, -0.11, -0.06); mag.rotation.x = 0.25; gun.add(mag);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.2), gd);
    stock.position.set(0, 0, 0.3); gun.add(stock);
    gun.position.set(0.12, 1.18, -0.28);
    gun.rotation.y = 0.12;
    body.add(gun);

    // позиции для попаданий
    root.userData.parts = { head: head, body: body, legL: legL, legR: legR, gun: gun };
    root.userData.palette = p;
    root.userData.marker = marker;

    root.traverse(function (o) {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });

    return root;
  }

  return { buildWeapon: buildWeapon, buildCharacter: buildCharacter, PALETTES: PALETTES };
})();
