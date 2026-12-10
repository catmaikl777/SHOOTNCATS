/* ============================================================
   DUST YARD — карта «Пыльный двор»
   Геометрия собирается из примитивов и сливается в один меш
   на материал (низкий draw call на телефоне).
   ============================================================ */
window.World = (function () {
  'use strict';

  const colliders = [];          // {x0,x1,y0,y1,z0,z1,mat,metal}
  const buckets = new Map();     // material -> {pos:[],nor:[],uv:[]}
  let root = null;
  let groundMesh = null;

  const MATDEF = {
    brick:    { tex: 'brick',    tile: 2.4, rough: 0.94, metal: 0.0, bump: 0.05 },
    plaster:  { tex: 'plaster',  tile: 3.0, rough: 0.95, metal: 0.0, bump: 0.045 },
    concrete: { tex: 'concrete', tile: 2.2, rough: 0.93, metal: 0.0, bump: 0.04 },
    wood:     { tex: 'wood',     tile: 1.3, rough: 0.88, metal: 0.0, bump: 0.03 },
    burlap:   { tex: 'burlap',   tile: 1.1, rough: 1.0,  metal: 0.0, bump: 0.05 },
    steel:    { tex: 'steel',    tile: 1.6, rough: 0.52, metal: 0.65, bump: 0.02 },
    floor:    { tex: 'floor',    tile: 2.0, rough: 0.86, metal: 0.0, bump: 0.03 },
    metalOrange: { tex: 'metalOrange', tile: 3.0, rough: 0.6, metal: 0.5, bump: 0.02 },
    metalBlue:   { tex: 'metalBlue',   tile: 3.0, rough: 0.6, metal: 0.5, bump: 0.02 },
    metalGreen:  { tex: 'metalGreen',  tile: 3.0, rough: 0.6, metal: 0.5, bump: 0.02 }
  };

  const materials = {};

  function buildMaterials() {
    for (const key in MATDEF) {
      const d = MATDEF[key];
      const m = new THREE.MeshStandardMaterial({
        map: Tex.get(d.tex),
        bumpMap: Tex.bump(d.tex),
        bumpScale: d.bump,
        roughness: d.rough,
        metalness: d.metal,
        color: 0xffffff
      });
      materials[key] = m;
    }
  }

  // ---------- геометрия ----------
  function uvScaleBox(g, w, h, d, tile) {
    const uv = g.attributes.uv;
    const sizes = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      const su = sizes[f][0] / tile, sv = sizes[f][1] / tile;
      for (let i = 0; i < 4; i++) {
        const idx = f * 4 + i;
        uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
      }
    }
  }

  function bucketOf(mat) {
    if (!buckets.has(mat)) buckets.set(mat, { pos: [], nor: [], uv: [] });
    return buckets.get(mat);
  }

  function emit(mat, geo, matrix) {
    geo.applyMatrix4(matrix);
    const b = bucketOf(mat);
    const p = geo.attributes.position.array;
    const n = geo.attributes.normal.array;
    const u = geo.attributes.uv ? geo.attributes.uv.array : null;
    for (let i = 0; i < p.length; i++) { b.pos.push(p[i]); b.nor.push(n[i]); }
    if (u) for (let i = 0; i < u.length; i++) b.uv.push(u[i]);
    else for (let i = 0; i < p.length / 3 * 2; i++) b.uv.push(0);
    geo.dispose();
  }

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3(1, 1, 1);

  // бокс: (cx,cy,cz) — центр, размеры w,h,d, поворот вокруг Y в градусах
  // opt: collide, ry, bulletOnly (бьётся пулей, но не мешает ходьбе)
  function box(cx, cy, cz, w, h, d, mat, opt) {
    opt = opt || {};
    const tile = (MATDEF[mat] || MATDEF.concrete).tile;
    const g = new THREE.BoxGeometry(w, h, d);
    uvScaleBox(g, w, h, d, tile);
    const ng = g.toNonIndexed();
    g.dispose();
    const ry = (opt.ry || 0) * Math.PI / 180;
    _e.set(0, ry, 0);
    _q.setFromEuler(_e);
    _m.compose(_v.set(cx, cy, cz), _q, _s);
    emit(mat, ng, _m);

    if (opt.collide !== false) {
      // AABB вокруг повёрнутого бокса
      const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
      const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
      colliders.push({
        x0: cx - hw, x1: cx + hw,
        y0: cy - h / 2, y1: cy + h / 2,
        z0: cz - hd, z1: cz + hd,
        mat: mat, metal: mat.indexOf('metal') === 0 || mat === 'steel',
        bulletOnly: !!opt.bulletOnly
      });
    }
    return { cx, cy, cz, w, h, d };
  }

  // опора на землю: cy = y0 + h/2
  function boxG(cx, cz, w, h, d, mat, y0, opt) {
    y0 = y0 || 0;
    return box(cx, y0 + h / 2, cz, w, h, d, mat, opt);
  }

  function cylinder(cx, cy, cz, r, h, mat, seg, opt) {
    opt = opt || {};
    const g = new THREE.CylinderGeometry(r, r, h, seg || 12, 1);
    const ng = g.toNonIndexed();
    g.dispose();
    _e.set(0, (opt.ry || 0) * Math.PI / 180, 0);
    _q.setFromEuler(_e);
    _m.compose(_v.set(cx, cy, cz), _q, _s);
    emit(mat, ng, _m);
    if (opt.collide !== false) {
      colliders.push({
        x0: cx - r, x1: cx + r, y0: cy - h / 2, y1: cy + h / 2,
        z0: cz - r, z1: cz + r, mat: mat, metal: true
      });
    }
  }

  // ============================================================
  //  ПОСТРОЙКА
  // ============================================================
  function build(scene) {
    buildMaterials();
    root = new THREE.Group();
    root.name = 'world';

    buildGround();
    buildOuterWalls();
    buildCentralBuilding();
    buildContainerYard();
    buildWestLane();
    buildEastLane();
    buildSpawnA();
    buildSpawnB();
    buildPlatform();
    buildClutter();

    flushBuckets();
    scene.add(root);

    return { root: root, colliders: colliders };
  }

  function buildGround() {
    const g = new THREE.PlaneGeometry(90, 90, 1, 1);
    const mat = new THREE.MeshStandardMaterial({
      map: Tex.get('sand'),
      bumpMap: Tex.bump('sand'),
      bumpScale: 0.06,
      roughness: 0.97,
      metalness: 0.0
    });
    mat.map.repeat.set(90 / 7, 90 / 7);
    mat.bumpMap.repeat.set(90 / 7, 90 / 7);
    groundMesh = new THREE.Mesh(g, mat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    groundMesh.position.y = 0;
    root.add(groundMesh);

    // «пятаки» утоптанной земли / бетона
    const patchMat = new THREE.MeshStandardMaterial({
      map: Tex.get('concrete'), roughness: .96, metalness: 0, color: 0xb6a888,
      transparent: true, opacity: .55, depthWrite: false
    });
    for (let i = 0; i < 7; i++) {
      const s = 4 + Math.random() * 7;
      const p = new THREE.Mesh(new THREE.CircleGeometry(s, 14), patchMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set((Math.random() - .5) * 46, 0.012 + i * 0.001, (Math.random() - .5) * 46);
      root.add(p);
    }
  }

  function buildOuterWalls() {
    const H = 7.5, T = 1.0;
    boxG(0, -30, 62, H, T, 'brick');
    boxG(0, 30, 62, H, T, 'brick');
    boxG(-30, 0, T, H, 60, 'brick');
    boxG(30, 0, T, H, 60, 'brick');

    // зубцы поверх стен
    for (let i = -28; i <= 28; i += 2.6) {
      boxG(i, -30, 0.9, 0.85, T * 0.85, 'brick', H);
      boxG(i, 30, 0.9, 0.85, T * 0.85, 'brick', H);
      boxG(-30, i, T * 0.85, 0.85, 0.9, 'brick', H);
      boxG(30, i, T * 0.85, 0.85, 0.9, 'brick', H);
    }
    // угловые башни
    [[-29, -29], [29, -29], [-29, 29], [29, 29]].forEach(function (c) {
      boxG(c[0], c[1], 4.2, 9.5, 4.2, 'brick', 0);
      boxG(c[0], c[1], 4.6, 0.5, 4.6, 'concrete', 9.5);
    });
  }

  // -------- центральное здание с арками --------
  function buildCentralBuilding() {
    const H = 4.8, T = 0.7, X = 10, Z = 8, GAP = 1.7;

    // запад/восток (стены вдоль Z)
    [-X, X].forEach(function (x) {
      boxG(x, -(Z + GAP) / 2, T, H, Z - GAP, 'plaster');
      boxG(x, (Z + GAP) / 2, T, H, Z - GAP, 'plaster');
      // перемычка над аркой
      boxG(x, 0, T, H - 3.2, GAP * 2, 'plaster', 3.2);
    });
    // север/юг (стены вдоль X)
    [-Z, Z].forEach(function (z) {
      boxG(-(X + GAP) / 2, z, X - GAP, H, T, 'plaster');
      boxG((X + GAP) / 2, z, X - GAP, H, T, 'plaster');
      boxG(0, z, GAP * 2, H - 3.2, T, 'plaster', 3.2);
    });
    // угловые пилоны
    [[-X, -Z], [X, -Z], [-X, Z], [X, Z]].forEach(function (p) {
      boxG(p[0], p[1], 1.5, H + .5, 1.5, 'plaster');
      boxG(p[0], p[1], 1.9, .3, 1.9, 'concrete', H + .5);
    });

    // балки под крышей
    for (let i = -1; i <= 1; i++) {
      box(0, 3.9, i * 3.4, 19.2, 0.3, 0.35, 'wood', { collide: false });
    }
    // внутренний подиум
    boxG(0, 0, 4.6, 0.9, 4.6, 'floor');
    boxG(0, 0, 4.2, 0.35, 4.2, 'concrete', 0.9);
    // ящики на подиуме
    boxG(-1.1, -1.1, 1.1, 1.1, 1.1, 'wood', 1.25);
    boxG(1.2, 1.0, 1.1, 1.1, 1.1, 'wood', 1.25);
    boxG(1.2, 1.0, 1.1, 1.1, 1.1, 'wood', 2.35);

    // колонны внутри по углам
    [[-7, -5], [7, -5], [-7, 5], [7, 5]].forEach(function (p) {
      boxG(p[0], p[1], 0.8, H, 0.8, 'concrete');
    });

    // мешки с песком у южного входа
    sandbagRow(-4.5, 9.6, 4, 0);
    sandbagRow(4.0, 9.6, 3, 0);
    // и у восточного входа
    sandbagRow(11.2, 2.6, 3, 90);
  }

  function sandbagRow(x, z, count, ry) {
    const dx = ry ? 0 : 1.05, dz = ry ? 1.05 : 0;
    for (let i = 0; i < count; i++) {
      const h = 0.55;
      boxG(x + dx * (i - (count - 1) / 2), z + dz * (i - (count - 1) / 2), 1.0, h, 0.66, 'burlap');
      boxG(x + dx * (i - (count - 1) / 2), z + dz * (i - (count - 1) / 2), 0.95, h, 0.6, 'burlap', h);
      if (i % 2 === 0) boxG(x + dx * (i - (count - 1) / 2), z + dz * (i - (count - 1) / 2), 0.9, h * .9, 0.55, 'burlap', h * 2);
    }
  }

  // -------- контейнерный двор (северо-восток) --------
  function buildContainerYard() {
    const c = [
      { x: 17, z: -19, w: 6.1, h: 2.6, d: 2.55, mat: 'metalOrange', ry: 0, y: 0 },
      { x: 17, z: -19, w: 6.1, h: 2.6, d: 2.55, mat: 'metalBlue', ry: 0, y: 2.6 },
      { x: 23.5, z: -13, w: 2.55, h: 2.6, d: 6.1, mat: 'metalGreen', ry: 0, y: 0 },
      { x: 12.5, z: -10.5, w: 2.55, h: 2.6, d: 6.1, mat: 'metalOrange', ry: 0, y: 0 },
      { x: 22, z: -23, w: 6.1, h: 2.6, d: 2.55, mat: 'metalBlue', ry: 0, y: 0 }
    ];
    c.forEach(function (b) {
      boxG(b.x, b.z, b.w, b.h, b.d, b.mat, b.y);
      // торцевые рёбра жёсткости
      const along = b.w > b.d;
      const ex = along ? b.w / 2 : 0, ez = along ? 0 : b.d / 2;
      const ew = along ? 0.12 : b.w * 0.98, ed = along ? b.d * 0.98 : 0.12;
      box(b.x + ex, b.y + b.h / 2, b.z + ez, ew, b.h * .96, ed, 'steel', { collide: false });
      box(b.x - ex, b.y + b.h / 2, b.z - ez, ew, b.h * .96, ed, 'steel', { collide: false });
      // крыша-рёбра
      for (let i = -2; i <= 2; i++) {
        box(b.x + (along ? i * 1.1 : 0), b.y + b.h + .04, b.z + (along ? 0 : i * 1.1),
          along ? .1 : b.w * .95, .08, along ? b.d * .95 : .1, 'steel', { collide: false });
      }
    });

    // лестница на контейнер: верхняя ступень упирается в торец (z = -7.45)
    stairs(12.6, -4.09, 0, -1, 1.6, 13, 0.2, 0.28, 'steel');

    // ящики между контейнерами
    crateStack(19.5, -9.5, 2);
    crateStack(9.0, -13.5, 1);
    crateStack(26.0, -19.5, 2);
    barrels(14.0, -22.5, 4);
  }

  // -------- западная линия --------
  function buildWestLane() {
    // грузовик
    truck(-19.5, -3.0, 0);

    // бетонные блоки-укрытия
    boxG(-24, -12, 3.0, 1.15, 0.45, 'concrete');
    boxG(-24.6, -11.4, 2.2, 0.55, 0.4, 'concrete');
    boxG(-13, -15.5, 0.45, 1.15, 3.0, 'concrete');
    boxG(-8.5, -20.5, 3.4, 1.2, 0.5, 'concrete');

    crateStack(-14.5, -8.0, 3);
    crateStack(-20.0, -19.0, 2);
    barrels(-9.5, -24.5, 5);
    barrels(-25.5, -18.5, 3);

    // разрушенная стена
    for (let i = 0; i < 5; i++) {
      const h = 1.2 + Math.random() * 1.5;
      boxG(-5.0, -26.0 + i * 0.9, 0.7, h, 0.8, 'brick');
    }
    // песчаные мешки
    sandbagRow(-16.5, 4.0, 4, 0);
    sandbagRow(-27.0, -7.0, 3, 90);
  }

  // -------- восточная линия --------
  function buildEastLane() {
    boxG(25, 6, 0.45, 1.2, 3.4, 'concrete');
    boxG(19, 13, 3.4, 1.2, 0.45, 'concrete');
    crateStack(26.5, 9.0, 2);
    crateStack(16.5, 20.0, 3);
    crateStack(9.5, 15.5, 1);
    barrels(27.5, 15.0, 4);
    barrels(13.0, 24.0, 3);
    sandbagRow(21.0, -2.0, 4, 90);
    sandbagRow(11.0, 21.0, 3, 0);

    // маленькая пристройка
    boxG(27.0, -2.0, 5.0, 3.2, 0.6, 'plaster');
    boxG(27.0, -2.0, 5.0, 0.25, 4.0, 'concrete', 3.2);
    boxG(24.7, -2.0, 0.6, 3.2, 3.4, 'plaster');
    boxG(29.4, -2.0, 0.6, 3.2, 3.4, 'plaster');
    boxG(24.7, -2.0, 0.6, 1.2, 3.4, 'plaster');
  }

  // -------- спавн A (северо-запад) --------
  function buildSpawnA() {
    boxG(-24, -26, 8.4, 2.6, 0.5, 'plaster');
    boxG(-24, -26, 8.4, 0.2, 3.2, 'concrete', 2.6);
    crateStack(-27.5, -23.0, 1);
    crateStack(-20.0, -27.5, 1);
    // знак
    boxG(-24, -25.4, 1.6, 0.5, 0.08, 'steel', 2.0, { collide: false });
  }

  // -------- спавн B (юго-восток) --------
  function buildSpawnB() {
    boxG(24, 26, 8.4, 2.6, 0.5, 'plaster');
    boxG(24, 26, 8.4, 0.2, 3.2, 'concrete', 2.6);
    crateStack(27.2, 22.8, 1);
    crateStack(20.2, 27.5, 1);
    boxG(24, 25.4, 1.6, 0.5, 0.08, 'steel', 2.0, { collide: false });
  }

  // -------- платформа (юго-запад) --------
  function buildPlatform() {
    const y = 2.9;
    boxG(-21, 16, 11.0, 0.45, 8.0, 'concrete', y - 0.45);
    // опоры
    [[-26, 12.5], [-16.2, 12.5], [-26, 19.5], [-16.2, 19.5]].forEach(function (p) {
      boxG(p[0], p[1], 0.6, y - 0.45, 0.6, 'concrete');
    });
    // ограждение
    for (let i = 0; i < 5; i++) {
      boxG(-26 + i * 2.4, 12.1, 2.2, 1.05, 0.15, 'steel', y);
    }
    boxG(-15.5, 16, 0.15, 1.05, 8.0, 'steel', y);
    // лестница с юга: ступени поднимаются к краю площадки (z = 20)
    stairs(-21, 24.2, 0, -1, 2.2, 15, 0.194, 0.3, 'concrete');
    // ящики на платформе
    crateStack(-24.5, 18.2, 1, y);
    crateStack(-18.0, 18.6, 2, y);
  }

  // -------- мелкий декор --------
  function buildClutter() {
    const rnd = Math.random;
    // покрышки
    for (let i = 0; i < 8; i++) {
      const x = (rnd() - .5) * 44, z = (rnd() - .5) * 44;
      if (Math.abs(x) < 12 && Math.abs(z) < 10) continue;
      const t = new THREE.TorusGeometry(0.42, 0.16, 6, 12);
      t.rotateX(Math.PI / 2);
      const ng = t.toNonIndexed(); t.dispose();
      _e.set(0, rnd() * 3, 0); _q.setFromEuler(_e);
      _m.compose(_v.set(x, 0.16 + (rnd() < .3 ? 0.32 : 0), z), _q, _s);
      emit('steel', ng, _m);
      colliders.push({ x0: x - .55, x1: x + .55, y0: 0, y1: .42, z0: z - .55, z1: z + .55, mat: 'steel', metal: true });
    }
    // поддоны
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - .5) * 40, z = (rnd() - .5) * 40;
      boxG(x, z, 1.4, 0.16, 1.1, 'wood', 0, { collide: false, ry: rnd() * 90 });
    }
    // обломки
    for (let i = 0; i < 26; i++) {
      const x = (rnd() - .5) * 52, z = (rnd() - .5) * 52;
      const s = 0.2 + rnd() * 0.45;
      boxG(x, z, s, s * .7, s * 1.2, 'concrete', 0, { collide: false, ry: rnd() * 180 });
    }
    // трубы вдоль стен
    for (let i = 0; i < 3; i++) {
      cylinder(-29.2, 1.4 + i * 0.9, -12 + i * 9, 0.16, 9, 'steel', 8, { collide: false });
    }
  }

  // ---------- составные объекты ----------
  function crateStack(x, z, levels, y0) {
    y0 = y0 || 0;
    for (let l = 0; l < levels; l++) {
      const n = l === 0 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const off = n > 1 ? (i - .5) * 1.3 : 0;
        const ry = (Math.random() < .5 ? 0 : 90);
        box(x + off, y0 + l * 1.18 + 0.59, z + (Math.random() - .5) * .3, 1.18, 1.18, 1.18, 'wood', { ry: ry });
      }
    }
    // малый ящик-ступенька
    boxG(x + 1.4, z + 1.1, 0.6, 0.55, 0.6, 'wood', y0);
  }

  function barrels(x, z, n) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const bx = x + Math.cos(a) * (1.0 + Math.random() * .5);
      const bz = z + Math.sin(a) * (1.0 + Math.random() * .5);
      const m = Math.random() < .5 ? 'metalOrange' : 'metalGreen';
      cylinder(bx, 0.58, bz, 0.4, 1.16, m, 12);
      cylinder(bx, 0.2, bz, 0.42, 0.1, 'steel', 12, { collide: false });
      cylinder(bx, 0.95, bz, 0.42, 0.1, 'steel', 12, { collide: false });
    }
  }

  function truck(x, z, ry) {
    // кабина
    box(x - 2.6, 1.35, z, 2.2, 2.1, 2.4, 'metalBlue');
    box(x - 2.6, 2.55, z, 2.0, 0.5, 2.2, 'metalBlue', { collide: false });
    // стекло
    box(x - 3.62, 1.75, z, 0.12, 0.85, 1.9, 'steel', { collide: false });
    // кузов
    box(x + 1.1, 1.45, z, 4.6, 2.5, 2.5, 'metalOrange');
    // колёса
    [[-2.8, -1.25], [-2.8, 1.25], [2.2, -1.25], [2.2, 1.25]].forEach(function (w) {
      const g = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12);
      g.rotateZ(Math.PI / 2);
      const ng = g.toNonIndexed(); g.dispose();
      _e.set(0, 0, 0); _q.setFromEuler(_e);
      _m.compose(_v.set(x + w[0], 0.55, z + w[1]), _q, _s);
      emit('steel', ng, _m);
    });
  }

  // Ступени: видимая геометрия + невидимый пандус для физики.
  // Пандус даёт плавный подъём без «прыжков» на каждой ступеньке.
  function stairs(x, z, dx, dz, width, steps, stepH, stepD, mat) {
    const totalH = steps * stepH;
    const totalD = steps * stepD;
    for (let i = 0; i < steps; i++) {
      const h = (i + 1) * stepH;
      const cx = x + (dx ? dx * (i * stepD + stepD / 2) : 0);
      const cz = z + (dz ? dz * (i * stepD + stepD / 2) : 0);
      const w = dx ? stepD : width;
      const d = dz ? stepD : width;
      boxG(cx, cz, w, h, d, mat, 0, { bulletOnly: true });
    }
    const a = dx ? x : z;
    const b = a + (dx ? dx : dz) * totalD;
    const halfW = width / 2;
    colliders.push({
      ramp: true,
      axis: dx ? 'x' : 'z',
      a: a, b: b, ha: 0, hb: totalH,
      x0: dx ? Math.min(a, b) : x - halfW,
      x1: dx ? Math.max(a, b) : x + halfW,
      z0: dz ? Math.min(a, b) : z - halfW,
      z1: dz ? Math.max(a, b) : z + halfW,
      mat: mat, metal: false
    });
  }

  // ---------- финализация ----------
  function flushBuckets() {
    buckets.forEach(function (b, mat) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, materials[mat]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      root.add(mesh);
    });
    buckets.clear();
  }

  // ============================================================
  //  КОЛЛИЗИИ И ЛУЧИ
  // ============================================================
  // Высота пола под точкой. pad расширяет footprint — чтобы можно было
  // встать на край ступеньки, когда центр тела ещё чуть сзади.
  function groundHeightAt(x, z, fromY, stepUp, pad) {
    let best = -Infinity;
    const p = pad || 0;
    const up = stepUp || 0.001;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x < c.x0 - p || x > c.x1 + p || z < c.z0 - p || z > c.z1 + p) continue;
      let h;
      if (c.ramp) {
        const v = c.axis === 'z' ? z : x;
        let t = (v - c.a) / (c.b - c.a || 1);
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        h = c.ha + (c.hb - c.ha) * t;
      } else {
        if (c.bulletOnly) continue;
        h = c.y1;
      }
      if (h <= fromY + up && h >= fromY - 0.65 && h > best) best = h;
    }
    return best;
  }

  // луч vs AABB (slab), возвращает t и нормаль
  function rayBox(ox, oy, oz, dx, dy, dz, c, maxT) {
    let tmin = 0, tmax = maxT, axis = -1, sign = 1;
    // X
    if (Math.abs(dx) < 1e-8) {
      if (ox < c.x0 || ox > c.x1) return null;
    } else {
      let t1 = (c.x0 - ox) / dx, t2 = (c.x1 - ox) / dx, s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = 0; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    // Y
    if (Math.abs(dy) < 1e-8) {
      if (oy < c.y0 || oy > c.y1) return null;
    } else {
      let t1 = (c.y0 - oy) / dy, t2 = (c.y1 - oy) / dy, s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = 1; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    // Z
    if (Math.abs(dz) < 1e-8) {
      if (oz < c.z0 || oz > c.z1) return null;
    } else {
      let t1 = (c.z0 - oz) / dz, t2 = (c.z1 - oz) / dz, s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = 2; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    if (tmin < 0 || tmin > maxT) return null;

    const n = [0, 0, 0];
    if (axis >= 0) n[axis] = sign;
    else return null;
    return { t: tmin, nx: n[0], ny: n[1], nz: n[2], col: c };
  }

  function raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    let best = null;
    for (let i = 0; i < colliders.length; i++) {
      if (colliders[i].ramp) continue;
      const h = rayBox(ox, oy, oz, dx, dy, dz, colliders[i], best ? best.t : maxDist);
      if (h && (!best || h.t < best.t)) best = h;
    }
    // земля
    if (dy < -1e-6) {
      const t = -oy / dy;
      if (t > 0 && t < (best ? best.t : maxDist)) {
        best = { t: t, nx: 0, ny: 1, nz: 0, col: { mat: 'sand', metal: false } };
      }
    }
    if (best) {
      best.x = ox + dx * best.t;
      best.y = oy + dy * best.t;
      best.z = oz + dz * best.t;
    }
    return best;
  }

  // точка свободна от геометрии
  function pointBlocked(x, y, z) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.ramp) continue;
      if (x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1 && z > c.z0 && z < c.z1) return c;
    }
    return null;
  }

  // ---------- точки появления ----------
  const spawns = [
    { x: -24, y: 0, z: -23, yaw: 135 },
    { x: -21, y: 0, z: -26, yaw: 150 },
    { x: -27, y: 0, z: -21, yaw: 120 },
    { x: 24, y: 0, z: 23, yaw: -45 },
    { x: 21, y: 0, z: 26, yaw: -30 },
    { x: 27, y: 0, z: 21, yaw: -60 },
    { x: -20, y: 0, z: 2, yaw: 90 },
    { x: 18, y: 0, z: -4, yaw: -90 },
    { x: 2, y: 0, z: 19, yaw: 180 },
    { x: -2, y: 0, z: -19, yaw: 0 }
  ];

  return {
    build: build,
    colliders: colliders,
    spawns: spawns,
    materials: materials,
    groundHeightAt: groundHeightAt,
    raycast: raycast,
    pointBlocked: pointBlocked,
    get root() { return root; }
  };
})();
