/* ============================================================
   SHOOT'N'CATS — карты
   Три арены: «Пыльный двор», «Склад», «Ночные доки».
   Геометрия собирается из примитивов и сливается в один меш
   на материал (низкий draw call на телефоне).
   ============================================================ */
window.World = (function () {
  'use strict';

  const colliders = [];          // {x0,x1,y0,y1,z0,z1,mat,metal}
  const buckets = new Map();     // material -> {pos:[],nor:[],uv:[]}
  let root = null;
  let groundMesh = null;
  let groundMat = null;
  let currentMap = 'yard';
  let currentTheme = null;
  let spawnsList = [];
  let sitesList = [];
  let teamSpawns = null;
  const mapLights = [];

  const MATDEF = {
    brick: { tex: 'brick', tile: 2.4, rough: 0.94, metal: 0.0, normal: 0.95, env: 0.35 },
    plaster: { tex: 'plaster', tile: 3.0, rough: 0.95, metal: 0.0, normal: 0.7, env: 0.3 },
    concrete: { tex: 'concrete', tile: 2.2, rough: 0.93, metal: 0.0, normal: 0.8, env: 0.3 },
    wood: { tex: 'wood', tile: 1.3, rough: 0.88, metal: 0.0, normal: 1.0, env: 0.35 },
    burlap: { tex: 'burlap', tile: 1.1, rough: 1.0, metal: 0.0, normal: 1.0, env: 0.25 },
    steel: { tex: 'steel', tile: 1.6, rough: 0.46, metal: 0.75, normal: 0.55, env: 0.95, color: 0xc9ced4 },
    floor: { tex: 'floor', tile: 2.0, rough: 0.84, metal: 0.0, normal: 0.85, env: 0.4 },
    metalOrange: { tex: 'metalOrange', tile: 3.0, rough: 0.55, metal: 0.55, normal: 0.65, env: 0.7 },
    metalBlue: { tex: 'metalBlue', tile: 3.0, rough: 0.55, metal: 0.55, normal: 0.65, env: 0.7 },
    metalGreen: { tex: 'metalGreen', tile: 3.0, rough: 0.55, metal: 0.55, normal: 0.65, env: 0.7 },
    darkMetal: { tex: 'steel', tile: 1.8, rough: 0.44, metal: 0.82, normal: 0.5, env: 0.9, color: 0x515861 },
    plastic: { tex: 'concrete', tile: 0.6, rough: 0.7, metal: 0.0, normal: 0.3, env: 0.35, color: 0xff7a2a },
    far: { basic: true, color: 0x1a2433 },
    farWarm: { basic: true, color: 0x2a2c38 },
    cable: { basic: true, color: 0x0b0d12 },
    neonWarm: { basic: true, color: 0xffd9a0, bright: 1.7 },
    neonRed: { basic: true, color: 0xff5040, bright: 1.5 },
    neonBlue: { basic: true, color: 0x67d4ff, bright: 1.6 },
    neonWhite: { basic: true, color: 0xeaf2ff, bright: 1.5 },
    coneWarm: { basic: true, color: 0xffd9a0, map: 'beam', transparent: true, opacity: 0.24, blending: 'additive', depthWrite: false, side: 'double', fog: false },
    coneRed: { basic: true, color: 0xff6a4a, map: 'beam', transparent: true, opacity: 0.18, blending: 'additive', depthWrite: false, side: 'double', fog: false },
    poolWarm: { basic: true, color: 0xffd9a0, map: 'lightpool', transparent: true, opacity: 0.34, blending: 'additive', depthWrite: false, fog: false },
    poolRed: { basic: true, color: 0xff5040, map: 'lightpool', transparent: true, opacity: 0.28, blending: 'additive', depthWrite: false, fog: false },
    patchLight: { tex: 'concrete', tile: 2.4, rough: 0.9, metal: 0, normal: 0, env: 0.2, color: 0xb6a888, transparent: true, opacity: 0.5, depthWrite: false },
    patchDark: { tex: 'concrete', tile: 2.4, rough: 0.9, metal: 0, normal: 0, env: 0.2, color: 0x2b3038, transparent: true, opacity: 0.55, depthWrite: false }
  };

  const materials = {};

  // ============================================================
  //  ТЕМЫ
  // ============================================================
  const THEMES = {
    yard: {
      skyTop: 0x79a6d8, skyMid: 0xe7d3aa, skyBot: 0xf0dcb4,
      sun: 0xfff0d6, sunPos: [26, 54, 34], sunInt: 2.9,
      hemiSky: 0xc3d8f0, hemiGround: 0xc39a63, hemiInt: 1.05,
      ambient: 0xffe2bd, ambInt: 0.32,
      fog: 0xd7c19a, fogNear: 55, fogFar: 165, exposure: 1.05, cloud: 0.85,
      far: 0xa39a86, farWarm: 0xb9a88f,
      ground: { tex: 'sand', repeat: 12.8, tint: 0xffffff, bump: 0.055, normal: 1.0 }
    },
    warehouse: {
      skyTop: 0x39424b, skyMid: 0x5c6064, skyBot: 0x3a3733,
      sun: 0xe6ecf2, sunPos: [-18, 46, 26], sunInt: 1.6,
      hemiSky: 0xb9c4d2, hemiGround: 0x6a5f4e, hemiInt: 1.55,
      ambient: 0xffe8c8, ambInt: 1.15,
      fog: 0x4a4b48, fogNear: 26, fogFar: 95, exposure: 1.22, cloud: 0.4,
      far: 0x30353a, farWarm: 0x3a3d42,
      ground: { tex: 'floor', repeat: 9, tint: 0xcac6bc, bump: 0.04, normal: 0.9 }
    },
    docks: {
      skyTop: 0x0d1730, skyMid: 0x22345a, skyBot: 0x33343f, stars: 1,
      sun: 0xa8c6ff, sunPos: [-34, 52, -22], sunInt: 1.15,
      hemiSky: 0x7d92bc, hemiGround: 0x3a342c, hemiInt: 0.95,
      ambient: 0x54689a, ambInt: 0.95,
      fog: 0x1a2438, fogNear: 26, fogFar: 115, exposure: 1.28, cloud: 0.55,
      far: 0x0d1524, farWarm: 0x131c2e,
      ground: { tex: 'concrete', repeat: 11, tint: 0xa2a2ad, bump: 0.04, normal: 0.85 }
    },
    roofs: {
      skyTop: 0x2f3d72, skyMid: 0xd8724a, skyBot: 0xf3b26e,
      sun: 0xffb070, sunPos: [-30, 24, 22], sunInt: 2.3,
      hemiSky: 0x9a8ad0, hemiGround: 0x6a4638, hemiInt: 1.05,
      ambient: 0xffc7a0, ambInt: 0.42,
      fog: 0xc47a5c, fogNear: 40, fogFar: 145, exposure: 1.12, cloud: 0.7,
      far: 0x4a3b5a, farWarm: 0x64475c,
      ground: { tex: 'concrete', repeat: 12, tint: 0xb9a69e, bump: 0.04, normal: 0.85 }
    }
  };

  function buildMaterials() {
    if (materials.brick) return;
    for (const key in MATDEF) {
      const d = MATDEF[key];
      if (d.basic) {
        const opts = { color: d.color, fog: d.fog !== false };
        if (d.transparent) {
          opts.transparent = true;
          opts.opacity = d.opacity === undefined ? 1 : d.opacity;
          opts.depthWrite = d.depthWrite !== false;
        }
        if (d.map && Tex.sprite) opts.map = Tex.sprite(d.map);
        if (d.blending === 'additive') opts.blending = THREE.AdditiveBlending;
        if (d.side === 'double') opts.side = THREE.DoubleSide;
        const m = new THREE.MeshBasicMaterial(opts);
        if (d.bright) m.color.multiplyScalar(d.bright);
        m.toneMapped = false;
        materials[key] = m;
        continue;
      }
      const physical = d.metal > 0.45 && !!THREE.MeshPhysicalMaterial && !window.__IS_ANDROID__;
      const def = {
        roughness: d.rough === undefined ? 0.9 : d.rough,
        metalness: d.metal || 0,
        color: d.color || 0xffffff
      };
      // Металл получает физический clearcoat-слой: блик от лампы читается
      // отдельно от диффузного цвета, как на настоящей окрашенной стали.
      if (physical) {
        def.clearcoat = d.metal > 0.7 ? 0.42 : 0.24;
        def.clearcoatRoughness = d.metal > 0.7 ? 0.16 : 0.26;
      }
      if (d.transparent) {
        def.transparent = true;
        def.opacity = d.opacity === undefined ? 1 : d.opacity;
        def.depthWrite = d.depthWrite !== false;
      }
      if (d.tex) {
        def.map = Tex.get(d.tex);
        if (d.normal !== 0 && Tex.normal) {
          def.normalMap = Tex.normal(d.tex);
          const ns = d.normal === undefined ? 0.8 : d.normal;
          def.normalScale = new THREE.Vector2(ns, ns);
        } else if (Tex.bump) {
          def.bumpMap = Tex.bump(d.tex);
          def.bumpScale = d.bump || 0.03;
        }
        // Карта шероховатости из того же рисунка: швы, ржавчина и грязь
        // становятся матовыми, а чистые участки ловят блики.
        if (Tex.rough && !d.transparent && d.roughMap !== false) {
          const rb = d.rough === undefined ? 0.86 : Math.min(1, d.rough + 0.06);
          def.roughnessMap = Tex.rough(d.tex, rb);
          def.roughness = 1.0;
        }
      }
      const Ctor = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
      const m = new Ctor(def);
      m.envMapIntensity = d.env === undefined ? 0.45 : d.env;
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
        shape: 'circle', cx: cx, cz: cz, r: r,
        x0: cx - r, x1: cx + r, y0: cy - h / 2, y1: cy + h / 2,
        z0: cz - r, z1: cz + r, mat: mat, metal: true
      });
    }
  }

  function glowBox(cx, cy, cz, w, h, d, color) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ color: color }));
    m.position.set(cx, cy, cz);
    root.add(m);
    return m;
  }

  // дополнительные материалы и атмосфера: дальние силуэты, провода,
  // неон, световые конусы, лужи и мелкий реквизит — всё дешёвое по draw call
  let cablePts = [];
  let puddleMat = null, puddleNormal = null;
  let waterMat = null, waterNormal = null;

  function cableSpan(x1, y1, z1, x2, y2, z2, sag, seg) {
    sag = sag === undefined ? 1.2 : sag;
    seg = seg || 10;
    let prev = null;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      const y = y1 + (y2 - y1) * t - Math.sin(Math.PI * t) * sag;
      if (prev) cablePts.push(prev[0], prev[1], prev[2], x, y, z);
      prev = [x, y, z];
    }
  }

  function flushCables() {
    if (!cablePts.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cablePts, 3));
    const m = new THREE.LineBasicMaterial({ color: 0x0a0c10, transparent: true, opacity: 0.85, fog: true });
    const line = new THREE.LineSegments(g, m);
    line.frustumCulled = false;
    root.add(line);
    cablePts = [];
  }

  // конусы света и световые пятна сливаются в батч по цвету (2 draw call на карту)
  function lightCone(x, y, z, color, radius, height, opacity) {
    const h = Math.max(0.5, height || y || 4);
    const g = new THREE.ConeGeometry(radius || 2.6, h, 10, 1, true);
    g.translate(0, -h / 2, 0);
    const ng = g.toNonIndexed(); g.dispose();
    _e.set(0, 0, 0); _q.setFromEuler(_e);
    _m.compose(_v.set(x, y, z), _q, _s);
    const red = (color === 0xff6a4a || color === 0xff5040);
    emit(red ? 'coneRed' : 'coneWarm', ng, _m);
  }

  function lightPool(x, z, color, size) {
    const g = new THREE.PlaneGeometry(size || 6, size || 6);
    g.rotateX(-Math.PI / 2);
    const ng = g.toNonIndexed(); g.dispose();
    _e.set(0, 0, 0); _q.setFromEuler(_e);
    _m.compose(_v.set(x, 0.028, z), _q, _s);
    const red = (color === 0xff5040 || color === 0xff6a4a);
    emit(red ? 'poolRed' : 'poolWarm', ng, _m);
    return null;
  }

  function lamp(x, y, z, color, intensity, dist) {
    glowBox(x, y, z, 0.6, 0.12, 0.6, color);
    lightCone(x, y - 0.06, z, color, Math.min(3.6, Math.max(1.9, y * 0.4)), y - 0.1, 0.045);
    lightPool(x, z, color, Math.min(7.2, Math.max(4.2, (dist || 20) * 0.26)), 0.24);
    const l = new THREE.PointLight(color, intensity, dist, 2);
    l.position.set(x, y - 0.3, z);
    l.userData.baseInt = intensity;
    l.userData.ph = mapLights.length * 1.37 + 0.6;
    root.add(l);
    mapLights.push(l);
    return l;
  }

  function farBox(cx, cy, cz, w, h, d, mat, ry) {
    const g = new THREE.BoxGeometry(w, h, d);
    const ng = g.toNonIndexed(); g.dispose();
    _e.set(0, (ry || 0) * Math.PI / 180, 0);
    _q.setFromEuler(_e);
    _m.compose(_v.set(cx, cy, cz), _q, _s);
    emit(mat || 'far', ng, _m);
  }
  function farCyl(cx, cy, cz, r, h, mat, seg) {
    const g = new THREE.CylinderGeometry(r, r, h, seg || 8, 1);
    const ng = g.toNonIndexed(); g.dispose();
    _e.set(0, 0, 0); _q.setFromEuler(_e);
    _m.compose(_v.set(cx, cy, cz), _q, _s);
    emit(mat || 'far', ng, _m);
  }
  function neonBox(cx, cy, cz, w, h, d, mat, ry) {
    farBox(cx, cy, cz, w, h, d, mat || 'neonWarm', ry);
  }

  function rotXZ(cx, cz, ox, oz, ryDeg) {
    const r = (ryDeg || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    return [cx + ox * c + oz * s, cz - ox * s + oz * c];
  }

  function neonSign(text, x, y, z, ryDeg, colorCss, w) {
    w = w || 7;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 192;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 192);
    let size = 112;
    g.font = '900 ' + size + 'px Arial, Segoe UI, sans-serif';
    while (g.measureText(text).width > 462 && size > 34) {
      size -= 4;
      g.font = '900 ' + size + 'px Arial, Segoe UI, sans-serif';
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = colorCss;
    g.shadowBlur = 30;
    g.fillStyle = colorCss;
    g.fillText(text, 256, 100);
    g.shadowBlur = 10;
    g.fillStyle = 'rgba(255,255,255,.93)';
    g.fillText(text, 256, 100);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false
    });
    const h = w * 192 / 512;
    const ry = (ryDeg || 0) * Math.PI / 180;
    const nx = Math.sin(ry), nz = Math.cos(ry);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    sign.position.set(x + nx * 0.075, y, z + nz * 0.075);
    sign.rotation.y = ry;
    sign.renderOrder = 2;
    root.add(sign);
    box(x, y, z, w + 0.34, h + 0.34, 0.1, 'darkMetal', { collide: false, ry: ryDeg || 0 });
    return sign;
  }

  function laneArrow(x, z, ryDeg, color) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = color || '#e8dcc0';
    g.globalAlpha = 0.8;
    g.beginPath();
    g.moveTo(64, 10); g.lineTo(110, 66); g.lineTo(82, 66);
    g.lineTo(82, 118); g.lineTo(46, 118); g.lineTo(46, 66);
    g.lineTo(18, 66); g.closePath(); g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.55, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -(ryDeg || 0) * Math.PI / 180;
    m.position.set(x, 0.026, z);
    root.add(m);
  }

  // глянцевый материал поверхности: на Android — Standard без clearcoat
  function glossMat(opts) {
    if (window.__IS_ANDROID__) {
      const o = Object.assign({}, opts);
      delete o.clearcoat;
      delete o.clearcoatRoughness;
      return new THREE.MeshStandardMaterial(o);
    }
    return new THREE.MeshPhysicalMaterial(opts);
  }

  function puddle(x, z, w, d, ryDeg) {
    if (!puddleMat) {
      if (Tex.normal) {
        puddleNormal = Tex.normal('water').clone();
        puddleNormal.needsUpdate = true;
        puddleNormal.wrapS = puddleNormal.wrapT = THREE.RepeatWrapping;
        puddleNormal.repeat.set(1.3, 1.3);
      }
      puddleMat = glossMat({
        color: 0x0a1420, roughness: 0.045, metalness: 0.82,
        clearcoat: 1.0, clearcoatRoughness: 0.035,
        transparent: true, opacity: 0.86, depthWrite: false, envMapIntensity: 2.4
      });
      if (puddleNormal) {
        puddleMat.normalMap = puddleNormal;
        puddleMat.normalScale = new THREE.Vector2(0.34, 0.34);
      }
    }
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), puddleMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = (ryDeg || 0) * Math.PI / 180;
    m.scale.set(w, d, 1);
    m.position.set(x, 0.023, z);
    root.add(m);
  }

  function waterMaterial() {
    if (waterMat) return waterMat;
    const map = Tex.get('water').clone();
    map.needsUpdate = true;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(10, 4);
    if (Tex.normal) {
      waterNormal = Tex.normal('water').clone();
      waterNormal.needsUpdate = true;
      waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
      waterNormal.repeat.set(10, 4);
    }
    waterMat = glossMat({
      color: 0xffffff, map: map, roughness: 0.1, metalness: 0.45,
      clearcoat: 1.0, clearcoatRoughness: 0.08, envMapIntensity: 1.9
    });
    if (waterNormal) {
      waterMat.normalMap = waterNormal;
      waterMat.normalScale = new THREE.Vector2(0.75, 0.75);
    }
    return waterMat;
  }

  function pallet(x, z, ryDeg, y0, withBox) {
    y0 = y0 || 0;
    for (let i = -1; i <= 1; i++) {
      const p = rotXZ(x, z, i * 0.45, 0, ryDeg);
      box(p[0], y0 + 0.06, p[1], 0.13, 0.12, 1.05, 'wood', { collide: false, ry: ryDeg });
    }
    for (let i = 0; i < 5; i++) {
      const p = rotXZ(x, z, 0, -0.44 + i * 0.22, ryDeg);
      box(p[0], y0 + 0.14, p[1], 1.12, 0.035, 0.16, 'wood', { collide: false, ry: ryDeg });
    }
    if (withBox) {
      const p = rotXZ(x, z, 0.05, 0.05, ryDeg);
      box(p[0], y0 + 0.6, p[1], 0.82, 0.86, 0.82, 'wood', { collide: false, ry: ryDeg + 12 });
    }
  }

  function trafficCone(x, z) {
    const g = new THREE.CylinderGeometry(0.035, 0.18, 0.58, 8);
    const ng = g.toNonIndexed(); g.dispose();
    _e.set(0, 0, 0); _q.setFromEuler(_e);
    _m.compose(_v.set(x, 0.32, z), _q, _s);
    emit('plastic', ng, _m);
    box(x, 0.03, z, 0.36, 0.06, 0.36, 'plastic', { collide: false });
  }

  function barrier(x, z, ryDeg) {
    box(x, 0.62, z, 1.9, 0.16, 0.08, 'steel', { collide: false, ry: ryDeg });
    box(x, 0.3, z, 1.9, 0.12, 0.06, 'steel', { collide: false, ry: ryDeg });
    [-0.82, 0.82].forEach(function (ox) {
      const p = rotXZ(x, z, ox, 0, ryDeg);
      box(p[0], 0.52, p[1], 0.1, 1.04, 0.62, 'darkMetal', { collide: false, ry: ryDeg });
    });
  }

  function acUnit(x, y, z, ryDeg) {
    const r = (ryDeg || 0) * Math.PI / 180;
    const nx = Math.sin(r), nz = Math.cos(r);
    box(x, y, z, 0.95, 0.64, 0.46, 'darkMetal', { collide: false, ry: ryDeg });
    box(x + nx * 0.24, y, z + nz * 0.24, 0.72, 0.44, 0.04, 'steel', { collide: false, ry: ryDeg });
  }

  function pipeRun(cx, y, cz, len, ryDeg, r) {
    r = r || 0.09;
    box(cx, y, cz, len, r * 2, r * 2, 'darkMetal', { collide: false, ry: ryDeg });
  }

  function utilityPole(x, z, h) {
    cylinder(x, h / 2, z, 0.12, h, 'darkMetal', 8, { collide: false });
    box(x, h - 0.5, z, 1.5, 0.12, 0.12, 'darkMetal', { collide: false });
    box(x, h - 1.0, z, 1.15, 0.1, 0.1, 'darkMetal', { collide: false });
  }

  // ============================================================
  //  ЗЕМЛЯ
  // ============================================================
  function buildGround() {
    const th = currentTheme.ground;
    const g = new THREE.PlaneGeometry(110, 110, 1, 1);
    const gNM = Tex.normal ? Tex.normal(th.tex).clone() : null;
    if (gNM) {
      gNM.needsUpdate = true;
      gNM.wrapS = gNM.wrapT = THREE.RepeatWrapping;
      gNM.repeat.set(th.repeat, th.repeat);
    }
    groundMat = new THREE.MeshStandardMaterial({
      map: Tex.get(th.tex),
      roughness: 0.92,
      metalness: 0.0,
      color: th.tint
    });
    if (gNM) {
      groundMat.normalMap = gNM;
      const nsc = th.normal === undefined ? 0.9 : th.normal;
      groundMat.normalScale = new THREE.Vector2(nsc, nsc);
    } else if (Tex.bump) {
      groundMat.bumpMap = Tex.bump(th.tex);
      groundMat.bumpScale = th.bump;
      groundMat.bumpMap.repeat.set(th.repeat, th.repeat);
    }
    if (Tex.rough) {
      const gRM = Tex.rough(th.tex, 0.95).clone();
      gRM.needsUpdate = true;
      gRM.wrapS = gRM.wrapT = THREE.RepeatWrapping;
      gRM.repeat.set(th.repeat, th.repeat);
      groundMat.roughnessMap = gRM;
      groundMat.roughness = 1.0;
    }
    groundMat.envMapIntensity = 0.6;
    groundMat.map.repeat.set(th.repeat, th.repeat);
    groundMesh = new THREE.Mesh(g, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    root.add(groundMesh);

    // пятна утоптанной земли / лужи — все в одном батче (1 draw call)
    const dark = currentMap === 'docks';
    const patchMat = dark ? 'patchDark' : 'patchLight';
    for (let i = 0; i < 9; i++) {
      const s = 3 + Math.random() * 8;
      const g = new THREE.PlaneGeometry(s, s);
      const uv = g.attributes.uv;
      for (let j = 0; j < uv.count; j++) {
        uv.setXY(j, uv.getX(j) * s * 0.45, uv.getY(j) * s * 0.45);
      }
      g.rotateX(-Math.PI / 2);
      const ng = g.toNonIndexed(); g.dispose();
      _e.set(0, 0, 0); _q.setFromEuler(_e);
      _m.compose(_v.set((Math.random() - .5) * 50, 0.012 + i * 0.001, (Math.random() - .5) * 50), _q, _s);
      emit(patchMat, ng, _m);
    }
  }

  // ============================================================
  //  ОБЩИЕ ОБЪЕКТЫ
  // ============================================================
  function sandbagRow(x, z, count, ry) {
    const dx = ry ? 0 : 1.05, dz = ry ? 1.05 : 0;
    for (let i = 0; i < count; i++) {
      const h = 0.55;
      boxG(x + dx * (i - (count - 1) / 2), z + dz * (i - (count - 1) / 2), 1.0, h, 0.66, 'burlap');
      boxG(x + dx * (i - (count - 1) / 2), z + dz * (i - (count - 1) / 2), 0.95, h, 0.6, 'burlap', h);
      if (i % 2 === 0) boxG(x + dx * (i - (count - 1) / 2), z + dz * (i - (count - 1) / 2), 0.9, h * .9, 0.55, 'burlap', h * 2);
    }
  }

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
    box(x - 2.6, 1.35, z, 2.2, 2.1, 2.4, 'metalBlue');
    box(x - 2.6, 2.55, z, 2.0, 0.5, 2.2, 'metalBlue', { collide: false });
    box(x - 3.62, 1.75, z, 0.12, 0.85, 1.9, 'steel', { collide: false });
    box(x + 1.1, 1.45, z, 4.6, 2.5, 2.5, 'metalOrange');
    [[-2.8, -1.25], [-2.8, 1.25], [2.2, -1.25], [2.2, 1.25]].forEach(function (w) {
      const g = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12);
      g.rotateZ(Math.PI / 2);
      const ng = g.toNonIndexed(); g.dispose();
      _e.set(0, 0, 0); _q.setFromEuler(_e);
      _m.compose(_v.set(x + w[0], 0.55, z + w[1]), _q, _s);
      emit('steel', ng, _m);
    });
  }

  function container(x, z, w, h, d, y, mat) {
    boxG(x, z, w, h, d, mat, y);
    const along = w > d;
    const ex = along ? w / 2 : 0, ez = along ? 0 : d / 2;
    const ew = along ? 0.12 : w * 0.98, ed = along ? d * 0.98 : 0.12;
    box(x + ex, y + h / 2, z + ez, ew, h * .96, ed, 'steel', { collide: false });
    box(x - ex, y + h / 2, z - ez, ew, h * .96, ed, 'steel', { collide: false });
    for (let i = -2; i <= 2; i++) {
      box(x + (along ? i * 1.1 : 0), y + h + .04, z + (along ? 0 : i * 1.1),
        along ? .1 : w * .95, .08, along ? d * .95 : .1, 'steel', { collide: false });
    }
  }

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
      // боковины: сквозь лестницу сбоку пройти нельзя
      if (dx) {
        boxG(cx, z - width / 2, stepD, h, 0.12, mat, 0);
        boxG(cx, z + width / 2, stepD, h, 0.12, mat, 0);
      } else {
        boxG(x - width / 2, cz, 0.12, h, stepD, mat, 0);
        boxG(x + width / 2, cz, 0.12, h, stepD, mat, 0);
      }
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
    // задняя стенка (у верхнего конца): под лестницу нельзя зайти сзади.
    // Сверху её торец на уровне площадки, поэтому наверх она не мешает.
    const th = 0.14;
    if (dx) boxG(b + dx * th / 2, z, th, totalH, width, mat, 0);
    else boxG(x, b + dz * th / 2, width, totalH, th, mat, 0);
  }

  // ============================================================
  //  КАРТА 1 — ПЫЛЬНЫЙ ДВОР
  // ============================================================
  // ============================================================
  //  ПЛОЩАДКИ ПОД БОМБУ (задел на режим «РЫБАБОМБА»)
  // ============================================================
  function siteMark(x, z, letter, color) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g2 = c.getContext('2d');
    g2.clearRect(0, 0, 128, 128);
    g2.strokeStyle = color;
    g2.lineWidth = 7;
    g2.beginPath(); g2.arc(64, 64, 53, 0, Math.PI * 2); g2.stroke();
    g2.globalAlpha = 0.2;
    g2.fillStyle = color;
    g2.beginPath(); g2.arc(64, 64, 52, 0, Math.PI * 2); g2.fill();
    g2.globalAlpha = 1;
    g2.fillStyle = color;
    g2.font = 'bold 76px Segoe UI, Arial, sans-serif';
    g2.textAlign = 'center';
    g2.textBaseline = 'middle';
    g2.fillText(letter, 64, 70);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 5.4),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.035, z);
    root.add(m);
    return m;
  }

  // гнездо снайпера: мешки по краю площадки + упор
  function nest(x, y, z, ry, w) {
    const m = (ry || 0) * Math.PI / 180;
    const dx = Math.cos(m), dz = -Math.sin(m);
    const px = -Math.sin(m), pz = -Math.cos(m);
    const n = Math.max(2, Math.round((w || 3) / 1.05));
    for (let i = 0; i < n; i++) {
      const t = (i - (n - 1) / 2) * 1.05;
      const bx0 = x + dx * t, bz0 = z + dz * t;
      boxG(bx0, bz0, 1.0, 0.55, 0.64, 'burlap', y);
      boxG(bx0, bz0, 0.94, 0.5, 0.58, 'burlap', y + 0.55);
      if (i % 2 === 0) boxG(bx0, bz0, 0.88, 0.42, 0.52, 'burlap', y + 1.05);
    }
    box(x + px * 0.35, y + 1.18, z + pz * 0.35, 0.4, 0.1, 0.5, 'wood', { collide: false });
  }
  function buildYardLegacy() {
    const H = 7.5, T = 1.0;
    boxG(0, -30, 62, H, T, 'brick');
    boxG(0, 30, 62, H, T, 'brick');
    boxG(-30, 0, T, H, 60, 'brick');
    boxG(30, 0, T, H, 60, 'brick');

    for (let i = -28; i <= 28; i += 2.6) {
      boxG(i, -30, 0.9, 0.85, T * 0.85, 'brick', H);
      boxG(i, 30, 0.9, 0.85, T * 0.85, 'brick', H);
      boxG(-30, i, T * 0.85, 0.85, 0.9, 'brick', H);
      boxG(30, i, T * 0.85, 0.85, 0.9, 'brick', H);
    }
    [[-29, -29], [29, -29], [-29, 29], [29, 29]].forEach(function (c) {
      boxG(c[0], c[1], 4.2, 9.5, 4.2, 'brick', 0);
      boxG(c[0], c[1], 4.6, 0.5, 4.6, 'concrete', 9.5);
    });

    // центральное здание
    const BH = 4.8, BT = 0.7, X = 10, Z = 8, GAP = 1.7;
    [-X, X].forEach(function (x) {
      boxG(x, -(Z + GAP) / 2, BT, BH, Z - GAP, 'plaster');
      boxG(x, (Z + GAP) / 2, BT, BH, Z - GAP, 'plaster');
      boxG(x, 0, BT, BH - 3.2, GAP * 2, 'plaster', 3.2);
    });
    [-Z, Z].forEach(function (z) {
      boxG(-(X + GAP) / 2, z, X - GAP, BH, BT, 'plaster');
      boxG((X + GAP) / 2, z, X - GAP, BH, BT, 'plaster');
      boxG(0, z, GAP * 2, BH - 3.2, BT, 'plaster', 3.2);
    });
    [[-X, -Z], [X, -Z], [-X, Z], [X, Z]].forEach(function (p) {
      boxG(p[0], p[1], 1.5, BH + .5, 1.5, 'plaster');
      boxG(p[0], p[1], 1.9, .3, 1.9, 'concrete', BH + .5);
    });
    for (let i = -1; i <= 1; i++) box(0, 3.9, i * 3.4, 19.2, 0.3, 0.35, 'wood', { collide: false });
    boxG(0, 0, 4.6, 0.9, 4.6, 'floor');
    boxG(0, 0, 4.2, 0.35, 4.2, 'concrete', 0.9);
    boxG(-1.1, -1.1, 1.1, 1.1, 1.1, 'wood', 1.25);
    boxG(1.2, 1.0, 1.1, 1.1, 1.1, 'wood', 1.25);
    boxG(1.2, 1.0, 1.1, 1.1, 1.1, 'wood', 2.35);
    [[-7, -5], [7, -5], [-7, 5], [7, 5]].forEach(function (p) {
      boxG(p[0], p[1], 0.8, BH, 0.8, 'concrete');
    });
    sandbagRow(-4.5, 9.6, 4, 0);
    sandbagRow(4.0, 9.6, 3, 0);
    sandbagRow(11.2, 2.6, 3, 90);

    // контейнерный двор
    const cont = [
      { x: 17, z: -19, w: 6.1, h: 2.6, d: 2.55, mat: 'metalOrange', y: 0 },
      { x: 17, z: -19, w: 6.1, h: 2.6, d: 2.55, mat: 'metalBlue', y: 2.6 },
      { x: 23.5, z: -13, w: 2.55, h: 2.6, d: 6.1, mat: 'metalGreen', y: 0 },
      { x: 12.5, z: -10.5, w: 2.55, h: 2.6, d: 6.1, mat: 'metalOrange', y: 0 },
      { x: 22, z: -23, w: 6.1, h: 2.6, d: 2.55, mat: 'metalBlue', y: 0 }
    ];
    cont.forEach(function (b) { container(b.x, b.z, b.w, b.h, b.d, b.y, b.mat); });
    stairs(12.6, -3.86, 0, -1, 1.6, 13, 0.2, 0.28, 'steel');
    crateStack(19.5, -9.5, 2);
    crateStack(9.0, -13.5, 1);
    crateStack(26.0, -19.5, 2);
    barrels(14.0, -22.5, 4);

    // западная линия
    truck(-19.5, -3.0, 0);
    boxG(-24, -12, 3.0, 1.15, 0.45, 'concrete');
    boxG(-24.6, -11.4, 2.2, 0.55, 0.4, 'concrete');
    boxG(-13, -15.5, 0.45, 1.15, 3.0, 'concrete');
    boxG(-8.5, -20.5, 3.4, 1.2, 0.5, 'concrete');
    crateStack(-14.5, -8.0, 3);
    crateStack(-20.0, -19.0, 2);
    barrels(-9.5, -24.5, 5);
    barrels(-25.5, -18.5, 3);
    for (let i = 0; i < 5; i++) boxG(-5.0, -26.0 + i * 0.9, 0.7, 1.2 + Math.random() * 1.5, 0.8, 'brick');
    sandbagRow(-16.5, 4.0, 4, 0);
    sandbagRow(-27.0, -7.0, 3, 90);

    // восточная линия
    boxG(25, 6, 0.45, 1.2, 3.4, 'concrete');
    boxG(19, 13, 3.4, 1.2, 0.45, 'concrete');
    crateStack(26.5, 9.0, 2);
    crateStack(16.5, 20.0, 3);
    crateStack(9.5, 15.5, 1);
    barrels(27.5, 15.0, 4);
    barrels(13.0, 24.0, 3);
    sandbagRow(21.0, -2.0, 4, 90);
    sandbagRow(11.0, 21.0, 3, 0);
    boxG(27.0, -2.0, 5.0, 3.2, 0.6, 'plaster');
    boxG(27.0, -2.0, 5.0, 0.25, 4.0, 'concrete', 3.2);
    boxG(24.7, -2.0, 0.6, 3.2, 3.4, 'plaster');
    boxG(29.4, -2.0, 0.6, 3.2, 3.4, 'plaster');

    // спавны
    boxG(-24, -26, 8.4, 2.6, 0.5, 'plaster');
    boxG(-24, -26, 8.4, 0.2, 3.2, 'concrete', 2.6);
    crateStack(-27.5, -23.0, 1);
    crateStack(-20.0, -27.5, 1);
    boxG(24, 26, 8.4, 2.6, 0.5, 'plaster');
    boxG(24, 26, 8.4, 0.2, 3.2, 'concrete', 2.6);
    crateStack(27.2, 22.8, 1);
    crateStack(20.2, 27.5, 1);

    // эстакада
    const PY = 2.9;
    boxG(-21, 16, 11.0, 0.45, 8.0, 'concrete', PY - 0.45);
    [[-26, 12.5], [-16.2, 12.5], [-26, 19.5], [-16.2, 19.5]].forEach(function (p) {
      boxG(p[0], p[1], 0.6, PY - 0.45, 0.6, 'concrete');
    });
    for (let i = 0; i < 5; i++) boxG(-26 + i * 2.4, 12.1, 2.2, 1.05, 0.15, 'steel', PY);
    boxG(-15.5, 16, 0.15, 1.05, 8.0, 'steel', PY);
    stairs(-21, 24.2, 0, -1, 2.2, 15, 0.194, 0.3, 'concrete');
    crateStack(-24.5, 18.2, 1, PY);
    crateStack(-18.0, 18.6, 2, PY);

    // ---- снайперские позиции ----
    // гнездо на эстакаде: прострел контейнерного двора
    nest(-16.35, 2.9, 16.0, 90, 5.2);
    boxG(-15.9, 12.7, 0.35, 0.95, 1.2, 'concrete', 2.9);
    // гнездо на контейнере: линия на западную линию
    nest(13.45, 2.6, -10.6, 90, 4.6);
    // башня на восточном складе: видно весь восточный проход
    stairs(23.6, 3.2, 0, -1, 1.4, 16, 0.2, 0.3, 'steel');
    nest(25.4, 3.2, -2.0, 90, 4.2);

    // ---- площадки под бомбу (режим «РЫБАБОМБА») ----
    siteMark(17, -13, 'A', '#ff9d2e');
    siteMark(-18, 6, 'B', '#67d4ff');
    boxG(-15.6, 4.4, 3.0, 1.0, 0.5, 'concrete');
    crateStack(14.2, -9.2, 1);

    // мелочь и атмосфера
    yardDecor();
    scatterClutter();

  }

  function scatterClutter() {
    const rnd = Math.random;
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
    for (let i = 0; i < 6; i++) {
      const x = (rnd() - .5) * 40, z = (rnd() - .5) * 40;
      boxG(x, z, 1.4, 0.16, 1.1, 'wood', 0, { collide: false, ry: rnd() * 90 });
    }
    for (let i = 0; i < 26; i++) {
      const x = (rnd() - .5) * 52, z = (rnd() - .5) * 52;
      const s = 0.2 + rnd() * 0.45;
      boxG(x, z, s, s * .7, s * 1.2, 'concrete', 0, { collide: false, ry: rnd() * 180 });
    }
  }

  // ============================================================
  //  КАРТА 2 — СКЛАД
  // ============================================================
  function buildWarehouseLegacy() {
    const W = 16, H = 9.2, T = 1.0;

    // стены и крыша
    boxG(0, -W, 2 * W + T, H, T, 'concrete');
    boxG(0, W, 2 * W + T, H, T, 'concrete');
    boxG(-W, 0, T, H, 2 * W, 'brick');
    boxG(W, 0, T, H, 2 * W, 'brick');
    box(0, H + 0.35, 0, 2 * W + 1.4, 0.7, 2 * W + 1.4, 'concrete', { collide: true });

    // балки
    for (let i = -12; i <= 12; i += 4) {
      box(i, H - 0.45, 0, 0.35, 0.5, 2 * W - 1, 'steel', { collide: false });
    }
    // фонари под потолком
    [-10, 0, 10].forEach(function (x) {
      lamp(x, H - 0.9, 0, 0xfff0c8, 170, 30);
    });


    // стеллажи: два ряда
    for (let row = -1; row <= 1; row += 2) {
      for (let i = -1; i <= 1; i++) {
        const x = i * 6.2, z = row * 8.2;
        boxG(x, z, 5.0, 2.7, 1.1, 'metalOrange');
        boxG(x - 2.4, z, 0.16, 2.7, 1.05, 'steel', 0, { collide: false });
        boxG(x + 2.4, z, 0.16, 2.7, 1.05, 'steel', 0, { collide: false });
        for (let k = 0; k < 3; k++) {
          boxG(x - 1.7 + k * 1.7, z, 1.5, 0.16, 1.5, 'steel', 2.7);
          if (Math.random() < 0.7) boxG(x - 1.7 + k * 1.7, z + (Math.random() - .5) * .2, 1.1, 1.0, 1.1, 'wood', 2.86);
        }
        crateStack(x - 2.9, z + 1.6, 1);
      }
    }

    // центральный проход: паллеты и погрузчик
    for (let i = 0; i < 4; i++) {
      boxG(-6 + i * 4, -1.5 + (i % 2) * 3.2, 1.3, 0.15, 1.1, 'wood', 0, { collide: false, ry: i * 25 });
    }
    forklift(7.5, 1.5);

    // разгрузочная платформа на юге
    boxG(-8, 12.2, 11.0, 1.2, 4.2, 'concrete');
    stairs(-0.58, 12.2, -1, 0, 2.4, 6, 0.2, 0.32, 'concrete');
    boxG(-3.2, 12.2, 0.3, 1.2, 4.2, 'steel');
    crateStack(-11.5, 12.4, 1, 1.2);
    crateStack(-5.0, 12.4, 1, 1.2);

    // офис в северо-восточном углу
    boxG(11.5, -13.2, 8.0, 3.0, 0.3, 'plaster');
    boxG(11.5, -9.0, 8.0, 3.0, 0.3, 'plaster');
    boxG(7.6, -11.1, 0.3, 3.0, 4.5, 'plaster');
    boxG(15.4, -11.1, 0.3, 3.0, 4.5, 'plaster');
    boxG(11.5, -11.1, 8.4, 0.25, 4.9, 'concrete', 3.0);
    glowBox(11.5, 2.2, -11.1, 3.0, 1.2, 0.06, 0x9fd0ff);
    // стеклянная дверь
    boxG(9.2, -11.1, 0.06, 2.0, 1.2, 'steel', 0, { collide: false });

    // грузовые ворота
    for (let i = -1; i <= 1; i += 2) {
      boxG(i * 9, -15.4, 4.6, 4.6, 0.2, 'steel');
      glowBox(i * 9, 4.7, -15.3, 1.4, 0.25, 0.1, 0xffc070);
    }

    // ящики и бочки по углам
    crateStack(-13.0, -12.5, 2);
    crateStack(-13.5, 4.0, 2);
    crateStack(12.8, 6.5, 1);
    barrels(-12.5, 8.5, 4);
    barrels(13.5, -4.0, 3);
    sandbagRow(2.0, 12.6, 3, 0);
    sandbagRow(-12.0, -3.0, 3, 90);

    // стойки у входа
    boxG(-2.5, -15.0, 0.5, 3.2, 0.5, 'steel');
    boxG(2.5, -15.0, 0.5, 3.2, 0.5, 'steel');

    // ---- балкон-галёрка вдоль северной стены: снайперская позиция ----
    const CATH = 3.4;
    boxG(0, -14.95, 27.0, 0.3, 1.7, 'steel', CATH - 0.3);
    for (let x = -12; x <= 12; x += 4) {
      boxG(x, -15.5, 0.18, CATH - 0.3, 0.18, 'steel');
    }
    // невысокий борт: за ним видно, но корпус прикрыт
    boxG(-12.35, -14.05, 1.9, 0.95, 0.12, 'steel', CATH);
    boxG(1.85, -14.05, 22.9, 0.95, 0.12, 'steel', CATH);
    boxG(0, -15.75, 26.6, 0.6, 0.1, 'steel', CATH + 0.55);
    stairs(-10.5, -8.9, 0, -1, 1.5, 17, 0.2, 0.3, 'steel');
    nest(10.9, CATH, -14.9, 90, 3.2);

    // ---- площадки под бомбу ----
    siteMark(5.5, -3.0, 'A', '#ff9d2e');
    siteMark(-8.0, 10.0, 'B', '#67d4ff');
    // укрытия в проходах: длинные линии простреливаются, но не насквозь
    boxG(0.5, -3.0, 2.0, 1.0, 0.8, 'wood');
    boxG(-6.5, 4.0, 0.8, 1.0, 2.4, 'wood');
    boxG(8.5, 8.0, 2.4, 1.0, 0.8, 'concrete');
    crateStack(-2.0, 1.5, 2);
    warehouseDecor();
  }

  function forklift(x, z) {
    boxG(x, z, 2.0, 1.5, 1.2, 'metalOrange');
    box(x, 1.75, z + 0.15, 1.4, 0.5, 0.9, 'steel', { collide: false });
    box(x, 2.1, z + 0.5, 1.2, 0.9, 0.15, 'steel', { collide: false });
    box(x - 1.1, 1.9, z, 0.12, 2.6, 0.5, 'steel', { collide: false });
    box(x - 1.1, 3.2, z, 0.12, 0.12, 1.6, 'steel', { collide: false });
    cylinder(x + 0.6, 0.35, z + 0.7, 0.35, 0.25, 'steel', 10);
    cylinder(x + 0.6, 0.35, z - 0.7, 0.35, 0.25, 'steel', 10);
    cylinder(x - 0.6, 0.35, z + 0.7, 0.35, 0.25, 'steel', 10);
    cylinder(x - 0.6, 0.35, z - 0.7, 0.35, 0.25, 'steel', 10);
  }

  // невидимая стена-коллайдер: только физика и пули, без геометрии
  function invisibleWall(x0, x1, z0, z1, y0, y1) {
    colliders.push({
      x0: Math.min(x0, x1), x1: Math.max(x0, x1),
      y0: Math.min(y0, y1), y1: Math.max(y0, y1),
      z0: Math.min(z0, z1), z1: Math.max(z0, z1),
      mat: 'concrete', metal: false, invisible: true
    });
  }

  // ============================================================
  //  КАРТА 2 (v2) — ТАКТИЧЕСКИЙ СКЛАД: 3 ЛИНИИ, 2 ТОЧКИ, ГАЛЁРКА
  // ============================================================
  function warehouseRack(cx, cz, len, alongZ, mat) {
    const t = 1.15, h = 2.7;
    const w = alongZ ? t : len, d = alongZ ? len : t;
    boxG(cx, cz, w, h, d, mat || 'metalOrange');
    if (alongZ) {
      boxG(cx, cz, t + 0.1, 0.16, len + 0.1, 'steel', h, { collide: false });
      boxG(cx - t / 2 - 0.02, cz, 0.08, h * 0.96, len * 0.98, 'steel', 0.04, { collide: false });
      boxG(cx + t / 2 + 0.02, cz, 0.08, h * 0.96, len * 0.98, 'steel', 0.04, { collide: false });
      const n = Math.max(1, Math.round(len / 2.3));
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * (len / n);
        box(cx + 0.04, h + 0.6, cz + off, 0.98, 0.95, 1.0, 'wood', { ry: (i % 2) * 90, collide: false });
      }
    } else {
      boxG(cx, cz, len + 0.1, 0.16, t + 0.1, 'steel', h, { collide: false });
      boxG(cx, cz - t / 2 - 0.02, len * 0.98, h * 0.96, 0.08, 'steel', 0.04, { collide: false });
      boxG(cx, cz + t / 2 + 0.02, len * 0.98, h * 0.96, 0.08, 'steel', 0.04, { collide: false });
      const n = Math.max(1, Math.round(len / 2.3));
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * (len / n);
        box(cx + off, h + 0.6, cz + 0.04, 1.0, 0.95, 0.98, 'wood', { ry: (i % 2) * 90, collide: false });
      }
    }
  }

  function buildWarehouseTactical() {
    const W = 16, H = 9.2, T = 1.0;
    // оболочка
    boxG(0, -W, 2 * W + T, H, T, 'concrete');
    boxG(0, W, 2 * W + T, H, T, 'concrete');
    boxG(-W, 0, T, H, 2 * W, 'brick');
    boxG(W, 0, T, H, 2 * W, 'brick');
    box(0, H + 0.35, 0, 2 * W + 1.4, 0.7, 2 * W + 1.4, 'concrete', { collide: true });
    for (let i = -12; i <= 12; i += 4) {
      box(i, H - 0.45, 0, 0.35, 0.5, 2 * W - 1, 'steel', { collide: false });
    }
    [-11, -3.5, 4.5, 11].forEach(function (x) {
      lamp(x, H - 0.9, 0, 0xfff0c8, 150, 30);
    });

    // северные грузовые ворота — декор под галёркой, не мешает проходу к лестницам
    [-9.2, 9.2].forEach(function (x) {
      box(x, 1.45, -15.46, 4.6, 2.9, 0.07, 'steel', { collide: false });
      for (let k = 0; k < 4; k++) box(x, 0.45 + k * 0.65, -15.4, 4.35, 0.08, 0.04, 'darkMetal', { collide: false });
      glowBox(x, 2.65, -15.38, 1.5, 0.2, 0.08, 0xffc070);
    });

    // стеллажи-разделители: разрывы слева и справа разнесены по Z,
    // чтобы не было сквозного прострела через весь склад
    [
      { z: -11.8, len: 4.0 }, { z: -5.5, len: 4.0 },
      { z: 0.8, len: 4.0 }, { z: 7.8, len: 3.6 }
    ].forEach(function (r) { warehouseRack(-6.6, r.z, r.len, true, 'metalOrange'); });
    [
      { z: -11.5, len: 6.0 }, { z: -4.25, len: 3.5 },
      { z: 2.5, len: 4.0 }, { z: 9.25, len: 4.5 }
    ].forEach(function (r) { warehouseRack(6.6, r.z, r.len, true, 'metalBlue'); });

    // центральный проход: укрытия со сдвигом, без прямой линии насквозь
    forklift(-1.2, -5.4);
    crateStack(1.4, -1.2, 2);
    boxG(-1.4, 3.2, 2.6, 1.0, 0.7, 'concrete');
    crateStack(1.6, 7.6, 1);
    pallet(-0.2, -9.1, 12, 0, false);

    // западная линия и точка B — зона погрузки
    boxG(-11.8, -3.2, 2.4, 1.0, 0.5, 'concrete');
    boxG(-10.8, 1.8, 3.0, 1.0, 0.45, 'concrete');
    sandbagRow(-10.5, 9.4, 3, 0);
    const PLAT_Y = 1.2;
    boxG(-10.8, 13.0, 7.0, PLAT_Y, 3.2, 'concrete');
    stairs(-5.38, 13.0, -1, 0, 2.0, 6, 0.2, 0.32, 'concrete');
    crateStack(-13.0, 12.8, 1, PLAT_Y);
    boxG(-10.8, 11.75, 3.0, 0.6, 0.55, 'burlap', PLAT_Y);
    boxG(-10.8, 11.75, 2.8, 0.35, 0.5, 'burlap', PLAT_Y + 0.6);

    // восточная линия и точка A — складская зона
    boxG(10.6, -2.1, 3.0, 1.0, 0.45, 'concrete');
    crateStack(13.6, -6.8, 1);
    crateStack(12.8, 6.6, 1);

    // северная галёрка — снайперская позиция с двумя лестницами
    const CATH = 3.4;
    boxG(0, -14.9, 27.0, 0.3, 1.8, 'steel', CATH - 0.3);
    for (let x = -12; x <= 12; x += 4) {
      boxG(x, -15.5, 0.18, CATH - 0.3, 0.18, 'steel');
    }
    stairs(-10.5, -8.9, 0, -1, 1.5, 17, 0.2, 0.3, 'steel');
    stairs(10.5, -8.9, 0, -1, 1.5, 17, 0.2, 0.3, 'steel');
    [[-12.43, 2.15], [-7.93, 3.45], [3.43, 12.45], [12.43, 2.15]].forEach(function (s) {
      boxG(s[0], -14.08, s[1], 0.95, 0.12, 'steel', CATH);
    });
    nest(-4.5, CATH, -14.25, 0, 3.2);

    // разметка точек
    siteMark(10.4, -5.1, 'A', '#ff9d2e');
    siteMark(-10.5, 7.0, 'B', '#67d4ff');

    warehouseDecorTactical();
  }

  // ============================================================
  //  КАРТА 3 — НОЧНЫЕ ДОКИ
  // ============================================================
  function buildDocksLegacy() {
    const W = 20, H = 4.6;
    // ограждение
    boxG(0, -W, 2 * W, H, 0.6, 'concrete');
    boxG(0, W, 2 * W, H, 0.6, 'concrete');
    boxG(-W, 0, 0.6, H, 2 * W, 'concrete');
    boxG(W, 0, 0.6, H, 2 * W, 'concrete');
    // вышки ограждения: свет — эмиссивная лампа, конус и пятно (без лишних PointLight)
    [[-W, -W], [W, -W], [-W, W], [W, W]].forEach(function (p) {
      boxG(p[0], p[1], 1.6, 6.4, 1.6, 'concrete');
      box(p[0], 6.35, p[1], 0.85, 0.12, 0.85, 'darkMetal', { collide: false });
      glowBox(p[0], 6.5, p[1], 0.5, 0.2, 0.5, 0xff5040);
      lightCone(p[0], 6.3, p[1], 0xff6a4a, 2.0, 5.6, 0.028);
      lightPool(p[0], p[1], 0xff5040, 6.0, 0.2);
    });
    // невидимые стены над ограждением: со стопки контейнеров и балкона нельзя выпрыгнуть за карту
    invisibleWall(-W - 0.35, -W + 0.35, -W - 1.2, W + 1.2, H - 0.5, 40);
    invisibleWall(W - 0.35, W + 0.35, -W - 1.2, W + 1.2, H - 0.5, 40);
    invisibleWall(-W - 1.2, W + 1.2, -W - 0.35, -W + 0.35, H - 0.5, 40);
    invisibleWall(-W - 1.2, W + 1.2, W - 0.35, W + 0.35, H - 0.5, 40);

    // склад-фасад на севере
    boxG(0, -18.5, 26, 7.0, 1.0, 'brick');
    boxG(0, -18.5, 26, 0.3, 2.4, 'concrete', 7.0);
    for (let i = -1; i <= 1; i++) {
      box(i * 8, 2.4, -18.0, 5.0, 4.4, 0.12, 'steel', { collide: false });
      glowBox(i * 8, 4.75, -17.85, 1.6, 0.22, 0.08, 0xffc070);
      if (i !== 0) {
        const l = new THREE.PointLight(0xffb060, 90, 22, 2);
        l.position.set(i * 8, 4.2, -16.8);
        root.add(l); mapLights.push(l);
      }
    }

    // фонарные столбы
    [[-11, 8], [11, 8], [-12, -7], [14, -2.2]].forEach(function (p, idx) {
      cylinder(p[0], 3.0, p[1], 0.13, 6.0, 'steel', 8);
      boxG(p[0], p[1], 0.8, 0.18, 0.8, 'steel', 5.9, { collide: false });
      lamp(p[0], 5.85, p[1], 0xffe0a8, idx === 0 ? 220 : 150, 30);
    });

    // контейнерный лабиринт
    container(-13, 2, 6.1, 2.6, 2.55, 0, 'metalBlue');
    container(-13, 2, 6.1, 2.6, 2.55, 2.6, 'metalOrange');
    container(-7, 6.5, 2.55, 2.6, 6.1, 0, 'metalGreen');
    container(2, -6, 6.1, 2.6, 2.55, 0, 'metalOrange');
    container(2, -6, 6.1, 2.6, 2.55, 2.6, 'metalBlue');
    container(9, 1, 2.55, 2.6, 6.1, 0, 'metalGreen');
    container(15, -8, 6.1, 2.6, 2.55, 0, 'metalBlue');
    container(-2, 12, 6.1, 2.6, 2.55, 0, 'metalGreen');
    container(-2, 12, 6.1, 2.6, 2.55, 2.6, 'metalOrange');

    stairs(-7, 13.19, 0, -1, 1.6, 13, 0.2, 0.28, 'steel');

    // грузовик и штабели
    truck(13, 12, 0);
    crateStack(-16, -10, 2);
    crateStack(6, 9, 2);
    crateStack(16, -14, 1);
    crateStack(-4, -12, 1);
    barrels(-9, -14, 5);
    barrels(17, 4, 4);
    barrels(3, 15, 3);
    sandbagRow(-16, 14, 4, 0);
    sandbagRow(12, -2, 3, 90);
    boxG(5, 3, 0.45, 1.2, 3.2, 'concrete');
    boxG(-4, 2, 3.2, 1.2, 0.45, 'concrete');

    // ---- снайперские позиции ----
    // лестница на крышу двойного контейнера
    stairs(13.7, -6.0, -1, 0, 1.5, 26, 0.2, 0.3, 'steel');
    nest(2.0, 5.2, -7.2, 0, 4.4);
    boxG(-0.4, -4.7, 1.0, 0.9, 0.15, 'steel', 5.2);
    // балкон у фасада склада
    boxG(-1.0, -17.2, 16.0, 0.25, 1.5, 'steel', 3.35);
    boxG(-1.0, -16.5, 15.6, 0.9, 0.12, 'steel', 3.35);
    for (let x = -8; x <= 6; x += 4) boxG(x, -17.85, 0.16, 3.35, 0.16, 'steel');
    stairs(12.6, -17.2, -1, 0, 1.5, 18, 0.2, 0.3, 'steel');
    nest(-7.4, 3.35, -17.2, 0, 3.0);

    // ---- площадки под бомбу ----
    siteMark(-6.0, -12.5, 'A', '#ff9d2e');
    siteMark(11.0, 9.0, 'B', '#67d4ff');
    boxG(-3.0, -9.5, 2.6, 1.0, 0.5, 'concrete');
    boxG(8.0, 6.0, 0.5, 1.0, 2.4, 'concrete');
    crateStack(-8.5, -8.0, 2);

    // «вода» за оградой — тёмная плоскость
    const water = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), waterMaterial());
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.4, 34);
    root.add(water);

    docksDecor();
    scatterClutter();
  }

  // ============================================================
  //  АТМОСФЕРА И ДЕКОР КАРТ
  // ============================================================
  function yardDecor() {
    // дальние кварталы за стеной
    const bld = [
      [-46, -34, 14, 18, 10], [-34, -44, 10, 11, 9], [-10, -48, 16, 15, 10],
      [14, -46, 12, 12, 9], [36, -38, 15, 20, 11], [46, -14, 10, 14, 18],
      [48, 12, 12, 10, 16], [42, 36, 14, 16, 12], [22, 46, 13, 12, 10],
      [-6, 48, 18, 19, 10], [-28, 44, 11, 10, 12], [-46, 24, 10, 15, 16],
      [-48, -8, 11, 9, 14]
    ];
    bld.forEach(function (b) { farBox(b[0], b[3] / 2, b[1], b[2], b[3], b[4]); });
    // водонапорная башня и антенна
    farCyl(-38, 11, 38, 2.4, 5, 'far', 10);
    farCyl(-38, 15.5, 38, 3.0, 4, 'far', 10);
    farBox(-38, 18, 38, 0.5, 3.5, 0.5, 'far');
    farBox(32, 22, -42, 0.35, 10, 0.35, 'far');
    // неон на стенах
    neonSign('РЫБНЫЙ ДВОР', 29.42, 5.3, -14, -90, '#ff9d2e', 8);
    neonSign("SHOOT'N'CATS", 29.42, 5.1, 14, -90, '#67d4ff', 8);
    neonSign('РЫБА', -29.42, 4.8, -8, 90, '#ff5040', 4.4);
    // столбы и провода вдоль западной стены
    [[-29.0, -24], [-29.0, -8], [-29.0, 8], [-29.0, 24]].forEach(function (p) { utilityPole(p[0], p[1], 8.8); });
    cableSpan(-29, 8.35, -29, -29, 8.35, -24, 0.4, 4);
    cableSpan(-29, 8.35, -24, -29, 8.35, -8, 0.95, 8);
    cableSpan(-29, 8.35, -8, -29, 8.35, 8, 0.95, 8);
    cableSpan(-29, 8.35, 8, -29, 8.35, 24, 0.95, 8);
    cableSpan(-29, 8.35, 24, -29, 8.35, 29, 0.4, 4);
    // провода через двор высоко над ареной
    cableSpan(-29, 9.2, -29, 29, 9.2, 29, 2.4, 16);
    cableSpan(-29, 9.2, 29, 29, 9.2, -29, 2.4, 16);
    // паллеты, конусы, ограждения, разметка
    pallet(21.6, -8.7, 18, 0, true);
    pallet(-13.1, -6.2, 70, 0, false);
    pallet(28.2, 11.6, 10, 0, true);
    trafficCone(13.0, -5.6); trafficCone(14.4, -5.2); trafficCone(-23.4, -1.0);
    barrier(-16.2, 12.6, 0); barrier(23.4, -6.3, 90);
    laneArrow(-6, -14, 90, '#e8dcc0'); laneArrow(6, 20, -90, '#e8dcc0');
    // лужи после недавнего дождя: ловят небо и неон
    puddle(-6, 3.2, 2.6, 1.2, 18);
    puddle(15.5, -11.5, 3.0, 1.4, 70);
    puddle(-17, 10.6, 2.2, 1.0, 35);
    puddle(8, 21, 2.6, 1.2, 110);
    puddle(20.5, -22, 2.0, 0.9, 0);
  }

  function warehouseDecor() {
    neonSign('СКЛАД №7', -15.42, 6.6, 5, 90, '#ff9d2e', 7.2);
    neonSign('РЫБА', 15.42, 6.2, -6, -90, '#ff5040', 4.2);
    // светящиеся лампы под потолком
    [-11, -5, 1, 7, 12].forEach(function (x) {
      neonBox(x, 8.28, -5.4, 2.6, 0.05, 0.12, 'neonWarm');
      neonBox(x, 8.28, 5.4, 2.6, 0.05, 0.12, 'neonWarm');
    });
    // трубы, кондиционеры, подвесные цепи с сигнальными огнями
    pipeRun(-15.36, 6.5, 6, 12, 90, 0.08);
    pipeRun(-15.36, 7.1, 6, 12, 90, 0.06);
    acUnit(-15.12, 7.2, -2, 90);
    acUnit(-15.12, 7.2, 13, 90);
    acUnit(15.12, 7.0, 9, -90);
    for (let i = 0; i < 3; i++) {
      cableSpan(-10 + i * 10, 8.55, 4, -10 + i * 10, 6.4 + i * 0.4, 4, 0.0, 2);
      neonBox(-10 + i * 10, 6.35 + i * 0.4, 4, 0.18, 0.55, 0.18, 'neonRed');
    }
    // паллеты, конусы, ограждения, разметка
    pallet(-4.4, 4.9, 20, 0, true);
    pallet(3.2, 5.0, 75, 0, false);
    pallet(-11.5, 6.2, 5, 0, true);
    trafficCone(1.2, 8.4); trafficCone(5.8, 8.2); trafficCone(-6.4, -5.2);
    barrier(0.6, 10.2, 0); barrier(-9.5, 12.8, 0);
    laneArrow(-2.2, -5.2, 0, '#ffd166'); laneArrow(2.2, 6.2, 180, '#ffd166');
    puddle(-5, 3, 2.8, 1.2, 20);
    puddle(9, 9, 2.2, 1.0, 60);
    puddle(-10, -9, 2.2, 1.0, 0);
    puddle(2, -10, 1.8, 0.9, 40);
  }

  function warehouseDecorTactical() {
    neonSign('СКЛАД №7', -15.42, 6.6, 5.0, 90, '#ff9d2e', 7.2);
    neonSign('РЫБА', 15.42, 6.2, -6.0, -90, '#ff5040', 4.2);
    [-11, -4, 3, 10].forEach(function (x) {
      neonBox(x, 8.28, -5.2, 2.3, 0.05, 0.12, 'neonWarm');
      neonBox(x, 8.28, 5.2, 2.3, 0.05, 0.12, 'neonWarm');
    });
    // трубы, кондиционеры, подвесные цепи
    pipeRun(-15.36, 6.5, 6, 12, 90, 0.08);
    pipeRun(-15.36, 7.1, 6, 12, 90, 0.06);
    acUnit(-15.12, 7.2, -2, 90);
    acUnit(-15.12, 7.2, 13, 90);
    acUnit(15.12, 7.0, 9, -90);
    for (let i = 0; i < 3; i++) {
      cableSpan(-10 + i * 10, 8.55, 4, -10 + i * 10, 6.4 + i * 0.4, 4, 0.0, 2);
      neonBox(-10 + i * 10, 6.35 + i * 0.4, 4, 0.18, 0.55, 0.18, 'neonRed');
    }
    // невысокий декор у стен, не мешает проходам
    pallet(-14.6, 1.0, 90, 0, true);
    pallet(14.4, 2.4, 90, 0, false);
    pallet(0.4, -10.9, 15, 0, false);
    trafficCone(-12.6, 8.9); trafficCone(11.2, 1.7); trafficCone(1.4, 9.0);
    barrier(-14.2, 9.4, 90); barrier(14.3, 3.9, 90);
    laneArrow(-10.6, 1.0, 180, '#ffd166');
    laneArrow(10.5, 1.0, 180, '#ffd166');
    laneArrow(0.0, -10.8, 0, '#e8dcc0');
    puddle(-10.8, 0.6, 2.4, 1.0, 15);
    puddle(1.0, 4.8, 2.2, 0.9, 55);
    puddle(10.6, -9.2, 2.0, 0.9, 0);
    puddle(-1.4, -7.4, 1.9, 0.8, 30);
  }

  function docksDecor() {
    // грузовой корабль на воде
    farBox(-4, 1.2, 36, 26, 3.6, 5.2, 'far');
    farBox(-4, 3.25, 36, 24, 0.8, 4.6, 'farWarm');
    farBox(6, 4.2, 36, 4.2, 2.4, 4.2, 'far');
    farBox(6, 6.0, 36, 1.8, 2.2, 1.8, 'far');
    neonBox(6, 5.25, 33.82, 2.8, 0.32, 0.06, 'neonWarm');
    for (let i = 0; i < 4; i++) {
      boxG(-14 + i * 4.2, 36, 4.0, 2.2, 2.2, i % 2 ? 'metalBlue' : 'metalOrange', 3.6, { collide: false });
    }
    // портовые краны
    function crane(x, z, dir) {
      farBox(x, 7, z, 1.2, 14, 1.2, 'far');
      farBox(x + dir * 6, 13.4, z, 13, 0.9, 0.9, 'far');
      farBox(x - dir * 4.2, 13.4, z, 0.5, 0.9, 0.8, 'far');
      farBox(x + dir * 5.5, 12.2, z, 0.16, 2.4, 0.16, 'far');
      neonBox(x + dir * 5.5, 10.9, z, 0.26, 0.26, 0.26, 'neonRed');
    }
    crane(-24, 29, 1);
    crane(21, 27, -1);
    // маяк
    farCyl(-28, 5, 26, 1.6, 10, 'far', 10);
    farBox(-28, 10.2, 26, 2.4, 1.2, 2.4, 'farWarm');
    neonBox(-28, 10.75, 26, 1.0, 0.5, 1.0, 'neonWhite');
    // дальний город и огни
    for (let i = 0; i < 13; i++) {
      const x = -60 + i * 10;
      const h = 10 + ((i * 7) % 13);
      farBox(x, h / 2, 56 + (i % 3) * 3, 7 + (i % 3) * 2, h, 8, i % 2 ? 'far' : 'farWarm');
    }
    for (let i = 0; i < 14; i++) {
      const x = -54 + ((i * 23) % 108);
      neonBox(x, 4 + ((i * 5) % 9), 52.2, 0.35, 0.5, 0.1, i % 3 === 0 ? 'neonBlue' : 'neonWarm');
    }
    // неон
    neonSign('НОЧНЫЕ ДОКИ', 0, 5.75, -17.85, 0, '#67d4ff', 7.5);
    neonSign('13', 19.62, 2.9, -8, -90, '#ff5040', 3.2);
    // гирлянда между фонарями
    cableSpan(-11, 5.7, 8, 11, 5.7, 8, 0.9, 12);
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const x = -11 + 22 * t;
      const y = 5.7 - Math.sin(Math.PI * t) * 0.9;
      neonBox(x, y - 0.12, 8, 0.14, 0.18, 0.14, i % 2 ? 'neonWarm' : 'neonRed');
    }
    // лужи с отражением окружения
    puddle(6, 5, 2.6, 1.2, 20);
    puddle(-11, -3, 3.4, 1.5, 0);
    puddle(12, 11, 2.2, 1.0, 40);
    puddle(-4, 15, 2.8, 1.3, 80);
    // реквизит
    pallet(-15.5, 11.5, 10, 0, true);
    pallet(8.0, 13.5, 80, 0, false);
    trafficCone(4.2, -4.4); trafficCone(5.0, 8.2); trafficCone(-15.6, 5.6);
    barrier(12.0, 10.4, 90); barrier(-4.8, -13.4, 0);
    laneArrow(0.8, 10.2, 90, '#67d4ff'); laneArrow(-8, -12.5, -45, '#ff9d2e');
  }

  // ============================================================
  //  КАРТА 4 — КРЫШИ
  // ============================================================
  function buildRoofsLegacy() {
    const W = 22, T = 0.7, PH = 1.7;
    // парапет по краю крыши
    boxG(0, -W, 2 * W + T, PH, T, 'concrete');
    boxG(0, W, 2 * W + T, PH, T, 'concrete');
    boxG(-W, 0, T, PH, 2 * W, 'concrete');
    boxG(W, 0, T, PH, 2 * W, 'concrete');
    // столбики на парапете
    for (let i = -18; i <= 18; i += 6) {
      boxG(i, -W, 1.0, PH + 0.45, T * 1.2, 'brick');
      boxG(i, W, 1.0, PH + 0.45, T * 1.2, 'brick');
      boxG(-W, i, T * 1.2, PH + 0.45, 1.0, 'brick');
      boxG(W, i, T * 1.2, PH + 0.45, 1.0, 'brick');
    }
    // невидимые стены над парапетом: с северной галереи (2.6 м) нельзя выпрыгнуть за крышу
    invisibleWall(-W - 0.4, -W + 0.4, -W - 1.2, W + 1.2, PH - 0.1, 40);
    invisibleWall(W - 0.4, W + 0.4, -W - 1.2, W + 1.2, PH - 0.1, 40);
    invisibleWall(-W - 1.2, W + 1.2, -W - 0.4, -W + 0.4, PH - 0.1, 40);
    invisibleWall(-W - 1.2, W + 1.2, W - 0.4, W + 0.4, PH - 0.1, 40);

    // угловые надстройки (выходы на крышу)
    [[-19, -19], [19, 19]].forEach(function (c) {
      boxG(c[0], c[1], 4.4, 4.2, 4.4, 'plaster');
      boxG(c[0], c[1], 4.9, 0.4, 4.9, 'concrete', 4.2);
      const sy = c[1] < 0 ? c[1] + 2.24 : c[1] - 2.24;
      glowBox(c[0], 2.5, sy, 1.2, 0.9, 0.06, 0xffd08a);
    });

    // освещение
    lamp(-15.5, 4.6, -15.5, 0xffd7a0, 110, 24);
    lamp(15.5, 4.6, 15.5, 0xffd7a0, 110, 24);
    lamp(0, 6.5, 8, 0xffb070, 90, 26);

    // центральный световой фонарь (стеклянная крыша)
    boxG(0, 0, 7.0, 0.95, 4.6, 'concrete');
    glowBox(0, 1.02, 0, 5.8, 0.06, 3.4, 0x8fd0ff);
    box(0, 1.05, -2.3, 7.0, 0.12, 0.2, 'steel', { collide: false });
    box(0, 1.05, 2.3, 7.0, 0.12, 0.2, 'steel', { collide: false });

    // северная галерея — снайперская позиция
    boxG(0, -18.8, 18.0, 0.35, 3.3, 'steel', 2.25);
    boxG(0, -20.4, 18.0, 0.6, 0.12, 'steel', 2.6);
    boxG(-8.95, -18.8, 0.12, 0.6, 3.3, 'steel', 2.6);
    boxG(8.95, -18.8, 0.12, 0.6, 3.3, 'steel', 2.6);
    for (let x = -7; x <= 7; x += 3.5) {
      boxG(x, -18.8, 0.18, 2.25, 0.18, 'steel', 0, { collide: false });
    }
    stairs(-6, -13.6, 0, -1, 1.6, 13, 0.2, 0.28, 'steel');
    nest(-1.5, 2.6, -20.1, 90, 3.4);

    // водонапорный бак на северо-востоке
    cylinder(15, 1.75, -15, 2.0, 3.5, 'metalBlue', 14);
    cylinder(15, 3.62, -15, 2.08, 0.24, 'steel', 14, { collide: false });
    cylinder(15, 0.12, -15, 2.12, 0.24, 'darkMetal', 14, { collide: false });

    // вентиляция и кондиционеры
    boxG(10.5, -13.5, 1.2, 1.1, 1.2, 'steel');
    boxG(10.5, -13.5, 0.7, 0.5, 0.7, 'darkMetal', 1.1);
    acUnit(-14.2, 0.35, -8.0, 90);
    acUnit(-14.2, 0.35, -6.4, 90);
    acUnit(11.0, 0.35, 7.6, 0);
    acUnit(12.4, 0.35, 7.6, 0);
    pipeRun(-14.2, 0.95, -7.2, 4.4, 90, 0.1);
    boxG(-12.0, 12.0, 1.4, 1.9, 1.4, 'metalOrange');
    boxG(-12.0, 12.0, 1.0, 0.5, 1.0, 'darkMetal', 1.9);

    // антенна
    utilityPole(14.5, 18.5, 5.6);
    lamp(14.5, 5.2, 18.5, 0xff6a4a, 40, 12);

    // укрытия и реквизит
    crateStack(-6, 5.5, 2);
    crateStack(7, -5.5, 1);
    crateStack(8.2, -4.2, 2);
    barrels(11.5, 2.5, 4);
    barrels(-12.5, -9.5, 3);
    sandbagRow(-4.0, 12.2, 4, 0);
    sandbagRow(9.6, 9.2, 3, 90);
    sandbagRow(4.6, -9.8, 3, 0);
    boxG(-8.0, -9.0, 2.4, 1.0, 0.8, 'concrete');
    boxG(5.0, 13.5, 0.8, 1.0, 2.6, 'brick');
    barrier(-2.0, -10.6, 0);
    pallet(4.2, 16.0, 20, 0, true);
    pallet(-15.5, 8.0, 70, 0, false);
    pallet(15.2, 13.0, 15, 0, true);
    trafficCone(-9.2, 6.2); trafficCone(10.6, -8.4); trafficCone(3.0, 8.4);

    // разметка площадок и вывеска
    siteMark(7.5, 8.0, 'A', '#ff9d2e');
    siteMark(-8.5, -7.0, 'B', '#67d4ff');
    neonSign('КРЫШИ', 0, 3.9, -21.35, 0, '#ffb057', 6.5);

    // лужи после дождя
    puddle(6.0, 5.4, 2.4, 1.1, 15);
    puddle(-9.0, 10.6, 2.8, 1.2, 0);
    puddle(-4.0, -6.6, 2.0, 0.9, 40);

    // дальние дома и огни закатного города
    for (let i = 0; i < 14; i++) {
      const x = -66 + i * 10;
      const h = 11 + ((i * 7) % 14);
      farBox(x, h / 2, 54 + (i % 3) * 4, 7 + (i % 3) * 2, h, 8, i % 2 ? 'far' : 'farWarm');
      farBox(x + 4, h / 2 - 4, -56 - (i % 3) * 4, 8 + (i % 4) * 2, h, 8, i % 3 ? 'farWarm' : 'far');
    }
    for (let i = 0; i < 14; i++) {
      const x = -54 + ((i * 23) % 108);
      neonBox(x, 5 + ((i * 5) % 10), 50.6, 0.35, 0.5, 0.1, i % 3 === 0 ? 'neonWarm' : 'neonBlue');
    }
  }

  // ============================================================
  //  КАРТА 1 (v2) — ТАКТИЧЕСКИЙ ПЫЛЬНЫЙ ДВОР
  // ============================================================
  function yardDecorTactical() {
    const bld = [
      [-46, -34, 14, 18, 10], [-34, -44, 10, 11, 9], [-10, -48, 16, 15, 10],
      [14, -46, 12, 12, 9], [36, -38, 15, 20, 11], [46, -14, 10, 14, 18],
      [48, 12, 12, 10, 16], [42, 36, 14, 16, 12], [22, 46, 13, 12, 10],
      [-6, 48, 18, 19, 10], [-28, 44, 11, 10, 12], [-46, 24, 10, 15, 16],
      [-48, -8, 11, 9, 14]
    ];
    bld.forEach(function (b) { farBox(b[0], b[3] / 2, b[1], b[2], b[3], b[4]); });
    farCyl(-38, 11, 38, 2.4, 5, 'far', 10);
    farCyl(-38, 15.5, 38, 3.0, 4, 'far', 10);
    farBox(-38, 18, 38, 0.5, 3.5, 0.5, 'far');
    farBox(32, 22, -42, 0.35, 10, 0.35, 'far');
    neonSign('РЫБНЫЙ ДВОР', 29.42, 5.3, -14, -90, '#ff9d2e', 8);
    neonSign("SHOOT'N'CATS", 29.42, 5.1, 14, -90, '#67d4ff', 8);
    neonSign('РЫБА', -29.42, 4.8, -8, 90, '#ff5040', 4.4);
    [[-29.0, -24], [-29.0, -8], [-29.0, 8], [-29.0, 24]].forEach(function (p) { utilityPole(p[0], p[1], 8.8); });
    cableSpan(-29, 8.35, -29, -29, 8.35, -24, 0.4, 4);
    cableSpan(-29, 8.35, -24, -29, 8.35, -8, 0.95, 8);
    cableSpan(-29, 8.35, -8, -29, 8.35, 8, 0.95, 8);
    cableSpan(-29, 8.35, 8, -29, 8.35, 24, 0.95, 8);
    cableSpan(-29, 8.35, 24, -29, 8.35, 29, 0.4, 4);
    cableSpan(-29, 9.2, -29, 29, 9.2, 29, 2.4, 16);
    cableSpan(-29, 9.2, 29, 29, 9.2, -29, 2.4, 16);
    pallet(21.0, 8.2, 15, 0, true);
    pallet(-14.5, 10.0, 70, 0, false);
    trafficCone(14.0, 12.7); trafficCone(-24.8, 8.4); trafficCone(12.2, -3.5);
    barrier(-7.8, -17.2, 0); barrier(7.2, 15.2, 90);
    laneArrow(-18.5, 3.2, 0, '#ffd166'); laneArrow(18.5, -2.2, 180, '#ffd166');
    puddle(-12.5, 10.5, 2.6, 1.2, 25);
    puddle(12.0, -10.0, 2.8, 1.2, 70);
    puddle(-8.0, 2.5, 2.2, 1.0, 10);
    puddle(8.5, 8.0, 2.0, 0.9, 45);
  }

  function buildYardTactical() {
    const H = 7.5, T = 1.0;
    // граница: кирпичные стены с зубцами и угловыми башнями
    boxG(0, -30, 62, H, T, 'brick');
    boxG(0, 30, 62, H, T, 'brick');
    boxG(-30, 0, T, H, 60, 'brick');
    boxG(30, 0, T, H, 60, 'brick');
    for (let i = -28; i <= 28; i += 2.6) {
      boxG(i, -30, 0.9, 0.85, T * 0.85, 'brick', H);
      boxG(i, 30, 0.9, 0.85, T * 0.85, 'brick', H);
      boxG(-30, i, T * 0.85, 0.85, 0.9, 'brick', H);
      boxG(30, i, T * 0.85, 0.85, 0.9, 'brick', H);
    }
    [[-29, -29], [29, -29], [-29, 29], [29, 29]].forEach(function (c) {
      boxG(c[0], c[1], 4.2, 9.5, 4.2, 'brick', 0);
      boxG(c[0], c[1], 4.6, 0.5, 4.6, 'concrete', 9.5);
    });

    // центральные ремонтные боксы — делят двор на три линии
    const NH = 4.6, SH = 4.2;
    boxG(0, -12.0, 9.0, NH, 6.0, 'plaster');
    boxG(0, -12.0, 9.6, 0.35, 6.5, 'concrete', NH);
    boxG(0, 10.5, 9.0, SH, 6.0, 'plaster');
    boxG(0, 10.5, 9.6, 0.35, 6.5, 'concrete', SH);
    [-12, 10.5].forEach(function (z, bi) {
      const h = bi === 0 ? NH : SH;
      const face = bi === 0 ? 3.02 : -3.02;
      const signZ = bi === 0 ? 3.07 : -3.07;
      box(0, 1.6, z + face, 2.8, 3.2, 0.08, 'darkMetal', { collide: false });
      for (let k = 0; k < 4; k++) box(0, 0.45 + k * 0.72, z + signZ, 2.6, 0.07, 0.04, 'steel', { collide: false });
      glowBox(0, h - 0.55, z + (bi === 0 ? 3.06 : -3.06), 1.4, 0.16, 0.05, 0xffc070);
    });

    // центральная группа укрытий: разрывает диагональные прострелы
    container(0, 0.8, 6.8, 2.6, 2.6, 0, 'metalBlue');
    container(-0.8, -3.6, 5.2, 2.4, 2.2, 0, 'metalOrange');
    crateStack(2.4, 4.6, 1);

    // западная линия и точка B — зона погрузки
    const PY = 2.4;
    boxG(-22, 14.5, 8.0, PY, 7.0, 'concrete');
    boxG(-22, 14.5, 8.0, 0.18, 7.0, 'steel', PY - 0.18, { collide: false });
    stairs(-20.0, 21.6, 0, -1, 2.0, 12, 0.2, 0.3, 'concrete');
    crateStack(-24.6, 12.3, 1, PY);
    boxG(-18.08, 12.1, 0.12, 0.95, 1.8, 'steel', PY);
    boxG(-18.08, 16.95, 0.12, 0.95, 1.7, 'steel', PY);
    nest(-18.35, PY, 14.5, 90, 3.4);
    boxG(-23.4, 4.6, 3.2, 1.15, 0.5, 'concrete');
    boxG(-13.5, 6.5, 0.5, 1.2, 3.4, 'concrete');
    sandbagRow(-24.6, 1.0, 3, 90);
    truck(-21.0, -11.0, 0);
    boxG(-14.6, -3.2, 0.5, 1.2, 3.2, 'concrete');
    crateStack(-14.2, 2.6, 1);

    // восточная линия и точка A — складская зона
    const EH = 3.2;
    [[18.0, -17.2], [25.0, -17.2], [18.0, -11.8], [25.0, -11.8]].forEach(function (p) {
      boxG(p[0], p[1], 0.55, EH - 0.4, 0.55, 'concrete');
    });
    boxG(21.5, -14.5, 8.0, 0.4, 7.0, 'steel', EH - 0.4);
    stairs(13.02, -14.5, 1, 0, 2.0, 16, 0.2, 0.28, 'steel');
    boxG(25.44, -14.5, 0.12, 0.95, 6.9, 'steel', EH);
    boxG(21.5, -17.94, 7.9, 0.95, 0.12, 'steel', EH);
    boxG(17.56, -16.75, 0.12, 0.95, 2.5, 'steel', EH);
    boxG(17.56, -12.25, 0.12, 0.95, 2.5, 'steel', EH);
    boxG(18.35, -11.06, 1.7, 0.95, 0.12, 'steel', EH);
    boxG(24.65, -11.06, 1.7, 0.95, 0.12, 'steel', EH);
    nest(21.5, EH, -11.28, 0, 4.0);
    boxG(18.5, -2.0, 3.4, 1.15, 0.5, 'concrete');
    container(23.5, 3.0, 2.55, 2.6, 6.1, 0, 'metalGreen');
    crateStack(14.5, 4.0, 2);
    sandbagRow(19.5, 12.5, 3, 0);
    boxG(12.8, 14.8, 0.5, 1.2, 3.2, 'concrete');

    // северный и южный поперечные проходы
    sandbagRow(0, -19.5, 3, 0);
    boxG(-10.0, -19.5, 3.2, 1.15, 0.5, 'concrete');
    crateStack(10.0, -18.2, 1);
    boxG(-11.0, 19.5, 3.2, 1.15, 0.5, 'concrete');
    sandbagRow(8.5, 16.5, 3, 0);
    crateStack(14.5, 19.5, 1);

    // навесы и укрытия у спавнов
    boxG(-22.5, -27.5, 8.0, 2.4, 0.5, 'plaster');
    boxG(-22.5, -27.5, 8.2, 0.2, 3.2, 'concrete', 2.4);
    boxG(22.5, 27.5, 8.0, 2.4, 0.5, 'plaster');
    boxG(22.5, 27.5, 8.2, 0.2, 3.2, 'concrete', 2.4);
    crateStack(-26.5, -24.5, 1);
    crateStack(26.5, 25.5, 1);

    // разметка площадок
    siteMark(18.5, -6.8, 'A', '#ff9d2e');
    siteMark(-18.5, 7.5, 'B', '#67d4ff');

    yardDecorTactical();
  }

  // ============================================================
  //  КАРТА 3 (v2) — ТАКТИЧЕСКИЕ НОЧНЫЕ ДОКИ
  // ============================================================
  function docksDecorTactical() {
    // грузовой корабль на воде
    farBox(-4, 1.2, 36, 26, 3.6, 5.2, 'far');
    farBox(-4, 3.25, 36, 24, 0.8, 4.6, 'farWarm');
    farBox(6, 4.2, 36, 4.2, 2.4, 4.2, 'far');
    farBox(6, 6.0, 36, 1.8, 2.2, 1.8, 'far');
    neonBox(6, 5.25, 33.82, 2.8, 0.32, 0.06, 'neonWarm');
    for (let i = 0; i < 4; i++) {
      boxG(-14 + i * 4.2, 36, 4.0, 2.2, 2.2, i % 2 ? 'metalBlue' : 'metalOrange', 3.6, { collide: false });
    }
    // портовые краны
    function crane(x, z, dir) {
      farBox(x, 7, z, 1.2, 14, 1.2, 'far');
      farBox(x + dir * 6, 13.4, z, 13, 0.9, 0.9, 'far');
      farBox(x - dir * 4.2, 13.4, z, 0.5, 0.9, 0.8, 'far');
      farBox(x + dir * 5.5, 12.2, z, 0.16, 2.4, 0.16, 'far');
      neonBox(x + dir * 5.5, 10.9, z, 0.26, 0.26, 0.26, 'neonRed');
    }
    crane(-24, 29, 1);
    crane(21, 27, -1);
    // маяк
    farCyl(-28, 5, 26, 1.6, 10, 'far', 10);
    farBox(-28, 10.2, 26, 2.4, 1.2, 2.4, 'farWarm');
    neonBox(-28, 10.75, 26, 1.0, 0.5, 1.0, 'neonWhite');
    // дальний город и огни
    for (let i = 0; i < 13; i++) {
      const x = -60 + i * 10;
      const h = 10 + ((i * 7) % 13);
      farBox(x, h / 2, 56 + (i % 3) * 3, 7 + (i % 3) * 2, h, 8, i % 2 ? 'far' : 'farWarm');
    }
    for (let i = 0; i < 14; i++) {
      const x = -54 + ((i * 23) % 108);
      neonBox(x, 4 + ((i * 5) % 9), 52.2, 0.35, 0.5, 0.1, i % 3 === 0 ? 'neonBlue' : 'neonWarm');
    }
    // неон
    neonSign('НОЧНЫЕ ДОКИ', 0, 5.75, -17.85, 0, '#67d4ff', 7.5);
    neonSign('13', 19.62, 2.9, -8, -90, '#ff5040', 3.2);
    // гирлянда между фонарями
    cableSpan(-11, 5.7, 8, 11, 5.7, 8, 0.9, 12);
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const x = -11 + 22 * t;
      const y = 5.7 - Math.sin(Math.PI * t) * 0.9;
      neonBox(x, y - 0.12, 8, 0.14, 0.18, 0.14, i % 2 ? 'neonWarm' : 'neonRed');
    }
    // лужи с отражением окружения
    puddle(5.8, 10.6, 2.4, 1.1, 20);
    puddle(-10.5, -4.6, 2.8, 1.3, 0);
    puddle(11.5, 12.0, 2.0, 0.9, 40);
    puddle(-5.5, 15.5, 2.2, 1.0, 80);
    puddle(8.6, -6.8, 2.0, 0.9, 55);
    // реквизит (не мешает проходам)
    pallet(-17.2, 15.6, 10, 0, true);
    pallet(16.2, 15.8, 80, 0, false);
    pallet(-13.0, 5.2, 45, 0, false);
    trafficCone(-13.0, 10.5); trafficCone(3.8, 4.6); trafficCone(11.5, -13.8);
    barrier(8.2, -13.4, 0); barrier(-4.5, -13.9, 90);
    laneArrow(-9.5, -1.6, 0, '#67d4ff'); laneArrow(9.8, 4.2, 180, '#ff9d2e');
  }

  function buildDocksTactical() {
    const W = 20, H = 4.6;
    // ограждение
    boxG(0, -W, 2 * W, H, 0.6, 'concrete');
    boxG(0, W, 2 * W, H, 0.6, 'concrete');
    boxG(-W, 0, 0.6, H, 2 * W, 'concrete');
    boxG(W, 0, 0.6, H, 2 * W, 'concrete');
    // вышки ограждения
    [[-W, -W], [W, -W], [-W, W], [W, W]].forEach(function (p) {
      boxG(p[0], p[1], 1.6, 6.4, 1.6, 'concrete');
      box(p[0], 6.35, p[1], 0.85, 0.12, 0.85, 'darkMetal', { collide: false });
      glowBox(p[0], 6.5, p[1], 0.5, 0.2, 0.5, 0xff5040);
      lightCone(p[0], 6.3, p[1], 0xff6a4a, 2.0, 5.6, 0.028);
      lightPool(p[0], p[1], 0xff5040, 6.0, 0.2);
    });
    // невидимые стены над ограждением
    invisibleWall(-W - 0.35, -W + 0.35, -W - 1.2, W + 1.2, H - 0.5, 40);
    invisibleWall(W - 0.35, W + 0.35, -W - 1.2, W + 1.2, H - 0.5, 40);
    invisibleWall(-W - 1.2, W + 1.2, -W - 0.35, -W + 0.35, H - 0.5, 40);
    invisibleWall(-W - 1.2, W + 1.2, W - 0.35, W + 0.35, H - 0.5, 40);

    // склад-фасад на севере
    boxG(0, -18.5, 26, 7.0, 1.0, 'brick');
    boxG(0, -18.5, 26, 0.3, 2.4, 'concrete', 7.0);
    for (let i = -1; i <= 1; i++) {
      box(i * 8, 2.4, -18.0, 5.0, 4.4, 0.12, 'steel', { collide: true });
      glowBox(i * 8, 4.75, -17.85, 1.6, 0.22, 0.08, 0xffc070);
      if (i !== 0) {
        const l = new THREE.PointLight(0xffb060, 90, 22, 2);
        l.position.set(i * 8, 4.2, -16.8);
        root.add(l); mapLights.push(l);
      }
    }

    // фонарные столбы
    [[-12.5, 9.5], [12.5, -7.5], [-13.5, -8.0], [14.0, 13.0]].forEach(function (p, idx) {
      cylinder(p[0], 3.0, p[1], 0.13, 6.0, 'steel', 8);
      boxG(p[0], p[1], 0.8, 0.18, 0.8, 'steel', 5.9, { collide: false });
      lamp(p[0], 5.85, p[1], 0xffe0a8, idx === 0 ? 220 : 150, 30);
    });

    // контейнерные линии: запад, центр, восток
    container(-15.0, -11.0, 6.1, 2.6, 2.55, 0, 'metalBlue');
    container(-15.0, -3.0, 2.55, 2.6, 6.1, 0, 'metalGreen');
    container(-2.0, -9.0, 2.55, 2.6, 6.1, 0, 'metalOrange');
    container(2.5, 2.0, 6.1, 2.6, 2.55, 0, 'metalBlue');
    container(-1.5, 9.0, 2.55, 2.6, 6.1, 0, 'metalGreen');
    container(14.5, 3.0, 2.55, 2.6, 6.1, 0, 'metalGreen');
    forklift(5.2, -4.2);

    // восточная контейнерная вышка — снайперская позиция
    const TH = 5.2;
    container(13.0, -10.0, 6.1, 2.6, 2.55, 0, 'metalBlue');
    container(13.0, -10.0, 6.1, 2.6, 2.55, 2.6, 'metalOrange');
    boxG(13.0, -10.0, 7.2, 0.3, 4.6, 'steel', TH - 0.3);
    stairs(1.6, -10.0, 1, 0, 1.6, 26, 0.2, 0.3, 'steel');
    boxG(16.54, -10.0, 0.12, 0.95, 4.5, 'steel', TH);
    boxG(13.0, -12.24, 7.1, 0.95, 0.12, 'steel', TH);
    boxG(9.46, -11.55, 0.12, 0.95, 1.5, 'steel', TH);
    boxG(9.46, -8.45, 0.12, 0.95, 1.5, 'steel', TH);
    boxG(10.2, -7.76, 1.6, 0.95, 0.12, 'steel', TH);
    boxG(15.8, -7.76, 1.6, 0.95, 0.12, 'steel', TH);
    nest(13.0, TH, -8.15, 0, 4.0);

    // северный балкон склада — вторая снайперская позиция
    const BAL = 3.2;
    boxG(-1.0, -17.4, 20.0, 0.25, 1.8, 'steel', BAL - 0.25);
    [-10.4, -4.0, 2.0, 8.4].forEach(function (x) {
      boxG(x, -18.0, 0.18, BAL - 0.25, 0.18, 'steel');
    });
    stairs(-8.0, -12.02, 0, -1, 1.6, 16, 0.2, 0.28, 'steel');
    stairs(6.0, -12.02, 0, -1, 1.6, 16, 0.2, 0.28, 'steel');
    [[-9.9, 2.2], [-4.65, 5.1], [3.65, 3.1], [7.9, 2.2]].forEach(function (s) {
      boxG(s[0], -16.56, s[1], 0.95, 0.12, 'steel', BAL);
    });
    nest(0, BAL, -16.85, 0, 4.0);

    // укрытия западной линии и точки A
    boxG(-10.8, -1.5, 0.5, 1.2, 3.0, 'concrete');
    crateStack(-8.2, 5.5, 1);
    sandbagRow(-9.0, 12.6, 3, 0);

    // укрытия восточной линии и точки B
    boxG(6.2, 8.3, 0.5, 1.2, 2.8, 'concrete');
    crateStack(16.5, 10.5, 1);
    truck(9.0, 14.0, 0);
    boxG(2.5, 14.8, 3.2, 1.15, 0.5, 'concrete');

    // защитные стенки у спавнов
    boxG(-16.0, 18.8, 5.0, 2.2, 0.5, 'concrete');
    boxG(16.0, -18.8, 5.0, 2.2, 0.5, 'concrete');

    // разметка площадок
    siteMark(-9.5, -7.0, 'A', '#ff9d2e');
    siteMark(9.8, 7.6, 'B', '#67d4ff');

    // «вода» за оградой
    const water = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), waterMaterial());
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.4, 34);
    root.add(water);

    docksDecorTactical();
  }

  // ============================================================
  //  КАРТА 4 (v2) — ТАКТИЧЕСКИЕ КРЫШИ
  // ============================================================
  function roofsDecorTactical() {
    // дальние дома и огни закатного города
    for (let i = 0; i < 14; i++) {
      const x = -66 + i * 10;
      const h = 11 + ((i * 7) % 14);
      farBox(x, h / 2, 54 + (i % 3) * 4, 7 + (i % 3) * 2, h, 8, i % 2 ? 'far' : 'farWarm');
      farBox(x + 4, h / 2 - 4, -56 - (i % 3) * 4, 8 + (i % 4) * 2, h, 8, i % 3 ? 'farWarm' : 'far');
    }
    for (let i = 0; i < 14; i++) {
      const x = -54 + ((i * 23) % 108);
      neonBox(x, 5 + ((i * 5) % 10), 50.6, 0.35, 0.5, 0.1, i % 3 === 0 ? 'neonWarm' : 'neonBlue');
    }
    neonSign('КРЫШИ', 0, 3.9, -21.35, 0, '#ffb057', 6.5);
    utilityPole(19.6, -2.8, 5.8);
    lamp(19.6, 5.4, -2.8, 0xff6a4a, 45, 12);
    // мелкий реквизит
    pallet(4.2, 16.2, 20, 0, true);
    pallet(-15.5, 8.0, 70, 0, false);
    pallet(17.8, 10.8, 15, 0, true);
    trafficCone(-9.2, 6.2); trafficCone(10.6, -8.6); trafficCone(3.0, 8.4);
    barrier(-17.0, -4.5, 90); barrier(7.8, -11.0, 0);
    puddle(-5.5, 11.0, 2.4, 1.1, 15);
    puddle(7.0, 3.0, 2.2, 1.0, 55);
    puddle(-13.5, -2.0, 2.0, 0.9, 35);
    puddle(11.5, -11.5, 2.0, 0.9, 70);
  }

  function buildRoofsTactical() {
    const W = 22, T = 0.7, PH = 1.7;
    // парапет по краю крыши
    boxG(0, -W, 2 * W + T, PH, T, 'concrete');
    boxG(0, W, 2 * W + T, PH, T, 'concrete');
    boxG(-W, 0, T, PH, 2 * W, 'concrete');
    boxG(W, 0, T, PH, 2 * W, 'concrete');
    for (let i = -18; i <= 18; i += 6) {
      boxG(i, -W, 1.0, PH + 0.45, T * 1.2, 'brick');
      boxG(i, W, 1.0, PH + 0.45, T * 1.2, 'brick');
      boxG(-W, i, T * 1.2, PH + 0.45, 1.0, 'brick');
      boxG(W, i, T * 1.2, PH + 0.45, 1.0, 'brick');
    }
    // невидимые стены над парапетом
    invisibleWall(-W - 0.4, -W + 0.4, -W - 1.2, W + 1.2, PH - 0.1, 40);
    invisibleWall(W - 0.4, W + 0.4, -W - 1.2, W + 1.2, PH - 0.1, 40);
    invisibleWall(-W - 1.2, W + 1.2, -W - 0.4, -W + 0.4, PH - 0.1, 40);
    invisibleWall(-W - 1.2, W + 1.2, W - 0.4, W + 0.4, PH - 0.1, 40);

    // угловые надстройки (выходы на крышу)
    [[-19, -19], [19, 19]].forEach(function (c) {
      boxG(c[0], c[1], 4.4, 4.2, 4.4, 'plaster');
      boxG(c[0], c[1], 4.9, 0.4, 4.9, 'concrete', 4.2);
      const sy = c[1] < 0 ? c[1] + 2.24 : c[1] - 2.24;
      glowBox(c[0], 2.5, sy, 1.2, 0.9, 0.06, 0xffd08a);
    });

    // освещение
    lamp(-15.5, 4.6, -15.5, 0xffd7a0, 110, 24);
    lamp(15.5, 4.6, 15.5, 0xffd7a0, 110, 24);
    lamp(0, 6.5, 8, 0xffb070, 90, 26);

    // северная галерея — снайперская позиция с двумя лестницами
    const GH = 3.0;
    boxG(-3.0, -20.4, 20.0, 0.3, 2.2, 'steel', GH - 0.3);
    [-12, -6, 0, 6].forEach(function (x) {
      boxG(x, -20.7, 0.18, GH - 0.3, 0.18, 'steel');
    });
    stairs(-10.0, -14.8, 0, -1, 1.6, 15, 0.2, 0.3, 'steel');
    stairs(4.0, -14.8, 0, -1, 1.6, 15, 0.2, 0.3, 'steel');
    [[-11.9, 2.2], [-7.15, 4.1], [1.15, 4.1], [5.9, 2.2]].forEach(function (s) {
      boxG(s[0], -19.36, s[1], 0.95, 0.12, 'steel', GH);
    });
    boxG(-12.94, -20.4, 0.12, 0.95, 2.0, 'steel', GH);
    boxG(6.94, -20.4, 0.12, 0.95, 2.0, 'steel', GH);
    nest(-3.0, GH, -19.65, 0, 4.0);

    // вентиляционная надстройка на востоке — вторая снайперская позиция
    const VH = 2.4;
    boxG(13.5, 1.0, 7.0, VH, 6.0, 'concrete');
    boxG(13.5, 1.0, 7.3, 0.18, 6.3, 'steel', VH, { collide: false });
    stairs(6.4, 1.0, 1, 0, 1.8, 12, 0.2, 0.3, 'concrete');
    boxG(10.04, -0.95, 0.12, 0.95, 2.1, 'steel', VH);
    boxG(10.04, 2.95, 0.12, 0.95, 2.1, 'steel', VH);
    boxG(16.96, 1.0, 0.12, 0.95, 5.8, 'steel', VH);
    boxG(13.5, -1.96, 6.8, 0.95, 0.12, 'steel', VH);
    boxG(13.5, 3.96, 6.8, 0.95, 0.12, 'steel', VH);
    nest(15.8, VH, 1.0, -90, 3.2);
    boxG(11.8, 3.2, 1.2, 1.0, 1.2, 'steel', VH);

    // водонапорный бак на юго-востоке
    cylinder(13.8, 1.75, 15.5, 1.8, 3.5, 'metalBlue', 14);
    cylinder(13.8, 3.62, 15.5, 1.88, 0.24, 'steel', 14, { collide: false });
    cylinder(13.8, 0.12, 15.5, 1.92, 0.24, 'darkMetal', 14, { collide: false });

    // центральные световые фонари с остеклением
    boxG(-1.0, -4.5, 8.0, 1.8, 5.0, 'concrete');
    glowBox(-1.0, 1.83, -4.5, 7.2, 0.06, 4.2, 0x8fd0ff);
    [-1.5, 1.5].forEach(function (z) {
      box(-1.0, 1.87, -4.5 + z, 8.0, 0.08, 0.18, 'steel', { collide: false });
    });
    boxG(1.0, 4.5, 7.0, 1.6, 4.6, 'concrete');
    glowBox(1.0, 1.63, 4.5, 6.2, 0.06, 3.8, 0x8fd0ff);
    [-1.3, 1.3].forEach(function (z) {
      box(1.0, 1.67, 4.5 + z, 7.0, 0.08, 0.18, 'steel', { collide: false });
    });
    crateStack(0.0, 0.2, 2);

    // укрытия западной линии и точки B
    boxG(-9.5, -2.8, 3.2, 1.15, 0.5, 'concrete');
    boxG(-5.0, -9.8, 0.5, 1.2, 3.0, 'concrete');
    sandbagRow(-14.5, -7.5, 3, 90);
    crateStack(-14.5, 3.0, 2);
    boxG(-8.0, 3.2, 3.0, 1.15, 0.5, 'concrete');
    sandbagRow(-13.0, 10.5, 3, 0);

    // укрытия восточной линии и точки A
    boxG(5.3, 11.0, 0.5, 1.2, 3.0, 'concrete');
    sandbagRow(9.5, 5.7, 3, 0);
    boxG(9.8, 15.0, 3.2, 1.15, 0.5, 'concrete');
    boxG(14.5, -7.0, 3.0, 1.15, 0.5, 'concrete');
    crateStack(16.0, 8.0, 1);
    sandbagRow(6.0, -8.0, 3, 90);

    // разметка площадок
    siteMark(9.5, 10.5, 'A', '#ff9d2e');
    siteMark(-9.5, -7.5, 'B', '#67d4ff');

    roofsDecorTactical();
  }

  // ============================================================
  //  СБОРКА
  // ============================================================
  // Откат карт: true — новый тактический макет, false — старая версия.
  // Старые билдеры, спавны, точки и команды сохранены в MAPS[id].legacy.
  const MAP_REWORK = { warehouse: true, yard: true, docks: true, roofs: true };
  const WAREHOUSE_REWORK = MAP_REWORK.warehouse;

  const MAPS = {
    yard: {
      name: 'ПЫЛЬНЫЙ ДВОР',
      build: function () {
        return MAP_REWORK.yard ? buildYardTactical() : buildYardLegacy();
      },
      spawns: [
        { x: -24, y: 0, z: -23 }, { x: -21, y: 0, z: -24 }, { x: -27, y: 0, z: -21 },
        { x: 24, y: 0, z: 23 }, { x: 21, y: 0, z: 24 }, { x: 27, y: 0, z: 21 },
        { x: -12.0, y: 0, z: 22.5 }, { x: 12.0, y: 0, z: -23.0 },
        { x: -25.0, y: 0, z: -5.5 }, { x: 25.0, y: 0, z: -3.5 }
      ],
      sites: [
        { id: 'A', x: 18.5, z: -6.8, r: 2.7 },
        { id: 'B', x: -18.5, z: 7.5, r: 2.7 }
      ],
      teams: {
        atk: [{ x: -24, z: -23 }, { x: -21, z: -24 }, { x: -27, z: -21 }],
        def: [{ x: 24, z: 23 }, { x: 21, z: 24 }, { x: 27, z: 21 }]
      },
      legacy: {
        spawns: [
          { x: -24, y: 0, z: -23 }, { x: -21, y: 0, z: -24 }, { x: -27, y: 0, z: -21 },
          { x: 24, y: 0, z: 23 }, { x: 21, y: 0, z: 24 }, { x: 27, y: 0, z: 21 },
          { x: -20, y: 0, z: 2 }, { x: 18, y: 0, z: -4 }, { x: 2, y: 0, z: 19 }, { x: -2, y: 0, z: -19 }
        ],
        sites: [
          { id: 'A', x: 17, z: -13, r: 2.7 },
          { id: 'B', x: -18, z: 6, r: 2.7 }
        ],
        teams: {
          atk: [{ x: -24, z: -23 }, { x: -21, z: -24 }, { x: -27, z: -21 }],
          def: [{ x: 24, z: 23 }, { x: 21, z: 24 }, { x: 27, z: 21 }]
        }
      }
    },
    warehouse: {
      name: 'СКЛАД',
      build: function () {
        return WAREHOUSE_REWORK ? buildWarehouseTactical() : buildWarehouseLegacy();
      },
      spawns: [
        { x: -13.4, y: 0, z: -13.0 }, { x: -13.0, y: 0, z: -10.2 }, { x: -13.8, y: 0, z: -7.4 },
        { x: 13.2, y: 0, z: 12.8 }, { x: 11.8, y: 0, z: 10.9 }, { x: 10.8, y: 0, z: 13.4 },
        { x: 13.5, y: 0, z: -13.5 }, { x: 0.5, y: 0, z: -10.5 },
        { x: -14.2, y: 0, z: 0.2 }, { x: 14.2, y: 0, z: 0.8 }, { x: 0.8, y: 0, z: 11.2 }
      ],
      sites: [
        { id: 'A', x: 10.4, z: -5.1, r: 2.7 },
        { id: 'B', x: -10.5, z: 7.0, r: 2.7 }
      ],
      teams: {
        atk: [{ x: -13.4, z: -13.0 }, { x: -13.0, z: -10.2 }, { x: -13.8, z: -7.4 }],
        def: [{ x: 13.2, z: 12.8 }, { x: 11.8, z: 10.9 }, { x: 10.8, z: 13.4 }]
      },
      legacy: {
        spawns: [
          { x: -14, y: 0, z: -14 }, { x: -14, y: 0, z: -10 }, { x: -13, y: 0, z: -10 },
          { x: 12, y: 0, z: 12 }, { x: 9, y: 0, z: 12.5 }, { x: 13, y: 0, z: 9 },
          { x: 0, y: 0, z: -14 }, { x: -13, y: 0, z: 0 }, { x: 13, y: 0, z: 0 }, { x: 0, y: 0, z: 6 }
        ],
        sites: [
          { id: 'A', x: 5.5, z: -3, r: 2.7 },
          { id: 'B', x: -8, z: 10, r: 2.7 }
        ],
        teams: {
          atk: [{ x: -14, z: -14 }, { x: -14, z: -10 }, { x: -13, z: -8 }],
          def: [{ x: 12, z: 12 }, { x: 9, z: 12.5 }, { x: 13, z: 9 }]
        }
      }
    },
    docks: {
      name: 'НОЧНЫЕ ДОКИ',
      build: function () {
        return MAP_REWORK.docks ? buildDocksTactical() : buildDocksLegacy();
      },
      spawns: [
        { x: -15.5, y: 0, z: 15.0 }, { x: -12.5, y: 0, z: 16.5 }, { x: -17.0, y: 0, z: 12.0 },
        { x: 15.5, y: 0, z: -15.0 }, { x: 12.5, y: 0, z: -16.5 }, { x: 17.0, y: 0, z: -12.0 },
        { x: -8.0, y: 0, z: 17.0 }, { x: 8.0, y: 0, z: -16.0 },
        { x: -17.0, y: 0, z: -1.0 }, { x: 17.0, y: 0, z: 15.0 }
      ],
      sites: [
        { id: 'A', x: -9.5, z: -7.0, r: 2.7 },
        { id: 'B', x: 9.8, z: 7.6, r: 2.7 }
      ],
      teams: {
        atk: [{ x: -15.5, z: 15.0 }, { x: -12.5, z: 16.5 }, { x: -17.0, z: 12.0 }],
        def: [{ x: 15.5, z: -15.0 }, { x: 12.5, z: -16.5 }, { x: 17.0, z: -12.0 }]
      },
      legacy: {
        spawns: [
          { x: -16, y: 0, z: 16 }, { x: -13, y: 0, z: 17 }, { x: -17, y: 0, z: 13 },
          { x: 16, y: 0, z: -16 }, { x: 13, y: 0, z: -17 }, { x: 16.5, y: 0, z: -11.5 },
          { x: -16, y: 0, z: -4 }, { x: 8, y: 0, z: 16 }, { x: 0, y: 0, z: 3 }, { x: -2, y: 0, z: -12 }
        ],
        sites: [
          { id: 'A', x: -6, z: -12.5, r: 2.7 },
          { id: 'B', x: 11, z: 9, r: 2.7 }
        ],
        teams: {
          atk: [{ x: -16, z: 16 }, { x: -13, z: 17 }, { x: -17, z: 13 }],
          def: [{ x: 16, z: -16 }, { x: 13, z: -17 }, { x: 16.5, z: -11.5 }]
        }
      }
    },
    roofs: {
      name: 'КРЫШИ',
      build: function () {
        return MAP_REWORK.roofs ? buildRoofsTactical() : buildRoofsLegacy();
      },
      spawns: [
        { x: -16.0, y: 0, z: 15.0 }, { x: -13.0, y: 0, z: 16.5 }, { x: -17.5, y: 0, z: 12.0 },
        { x: 16.0, y: 0, z: -15.0 }, { x: 13.0, y: 0, z: -16.5 }, { x: 17.5, y: 0, z: -12.0 },
        { x: -14.0, y: 0, z: -12.0 }, { x: 14.0, y: 0, z: 10.0 },
        { x: -3.0, y: 0, z: -16.0 }, { x: 3.0, y: 0, z: 16.0 }
      ],
      sites: [
        { id: 'A', x: 9.5, z: 10.5, r: 2.7 },
        { id: 'B', x: -9.5, z: -7.5, r: 2.7 }
      ],
      teams: {
        atk: [{ x: -16.0, z: 15.0 }, { x: -13.0, z: 16.5 }, { x: -17.5, z: 12.0 }],
        def: [{ x: 16.0, z: -15.0 }, { x: 13.0, z: -16.5 }, { x: 17.5, z: -12.0 }]
      },
      legacy: {
        spawns: [
          { x: -17, y: 0, z: 17 }, { x: -14.5, y: 0, z: 18 }, { x: -18, y: 0, z: 14 },
          { x: 17, y: 0, z: -17 }, { x: 14.5, y: 0, z: -18 }, { x: 18, y: 0, z: -14 },
          { x: -17, y: 0, z: -14 }, { x: 17, y: 0, z: 14 }, { x: -4, y: 0, z: 15 }, { x: 6, y: 0, z: -14 }
        ],
        sites: [
          { id: 'A', x: 7.5, z: 8, r: 2.7 },
          { id: 'B', x: -8.5, z: -7, r: 2.7 }
        ],
        teams: {
          atk: [{ x: -17, z: 17 }, { x: -14.5, z: 18 }, { x: -18, z: 14 }],
          def: [{ x: 17, z: -17 }, { x: 14.5, z: -18 }, { x: 18, z: -14 }]
        }
      }
    }
  };

  const MAP_ORDER = ['yard', 'warehouse', 'docks', 'roofs'];

  function buildMaterialsOnce() { buildMaterials(); }

  function build(scene, id) {
    dispose();
    currentMap = MAPS[id] ? id : 'yard';
    currentTheme = THEMES[currentMap];
    if (materials.far) materials.far.color.setHex(currentTheme.far || 0x1a2433);
    if (materials.farWarm) materials.farWarm.color.setHex(currentTheme.farWarm || 0x2a2c38);
    const def = MAPS[currentMap];
    const old = (MAP_REWORK[currentMap] === false && def.legacy) ? def.legacy : null;
    spawnsList = (old && old.spawns) || def.spawns;
    sitesList = (old && old.sites) || def.sites || [];
    teamSpawns = (old && old.teams) || def.teams || null;
    buckets.clear();
    buildMaterialsOnce();

    root = new THREE.Group();
    root.name = 'world-' + currentMap;

    buildGround();
    MAPS[currentMap].build();
    flushBuckets();
    flushCables();

    scene.add(root);
    return { root: root, colliders: colliders, theme: currentTheme };
  }

  function dispose() {
    if (root && root.parent) root.parent.remove(root);
    if (root) {
      root.traverse(function (o) {
        if ((o.isMesh || o.isPoints) && o.geometry) o.geometry.dispose();
      });
    }
    if (groundMesh && groundMesh.geometry) groundMesh.geometry.dispose();
    if (groundMat) groundMat.dispose();
    if (puddleMat) { puddleMat.dispose(); puddleMat = null; }
    if (puddleNormal) { puddleNormal.dispose(); puddleNormal = null; }
    cablePts = [];
    groundMesh = null;
    groundMat = null;
    root = null;
    colliders.length = 0;
    buckets.clear();
    mapLights.length = 0;
  }

  function flushBuckets() {
    buckets.forEach(function (b, mat) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.computeBoundingSphere();
      const material = materials[mat];
      const mesh = new THREE.Mesh(g, material);
      const basic = !!(material && material.isMeshBasicMaterial);
      const transparent = !!(material && material.transparent);
      mesh.castShadow = !basic && !transparent;
      mesh.receiveShadow = !basic && !transparent;
      if (transparent) mesh.renderOrder = 1;
      mesh.frustumCulled = false;
      root.add(mesh);
    });
    buckets.clear();
  }

  // ============================================================
  //  КОЛЛИЗИИ И ЛУЧИ
  // ============================================================
  function groundHeightAt(x, z, fromY, stepUp, pad, down) {
    let best = -Infinity;
    const p = pad || 0;
    const up = stepUp || 0.001;
    const dn = down || 0.65;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.shape === 'circle') {
        const dx = x - c.cx, dz = z - c.cz;
        if (dx * dx + dz * dz > (c.r + p) * (c.r + p)) continue;
      } else if (x < c.x0 - p || x > c.x1 + p || z < c.z0 - p || z > c.z1 + p) continue;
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
      if (h <= fromY + up && h >= fromY - dn && h > best) best = h;
    }
    return best;
  }

  function rayCylinder(ox, oy, oz, dx, dy, dz, c, maxT) {
    let ty0 = 0, ty1 = maxT;
    if (Math.abs(dy) < 1e-8) {
      if (oy < c.y0 || oy > c.y1) return null;
    } else {
      let a = (c.y0 - oy) / dy, b = (c.y1 - oy) / dy;
      if (a > b) { const t = a; a = b; b = t; }
      ty0 = Math.max(0, a); ty1 = Math.min(maxT, b);
      if (ty0 > ty1) return null;
    }
    const fx = ox - c.cx, fz = oz - c.cz;
    const qa = dx * dx + dz * dz;
    let t0, t1;
    if (qa < 1e-9) {
      if (fx * fx + fz * fz > c.r * c.r) return null;
      t0 = 0; t1 = maxT;
    } else {
      const b = 2 * (fx * dx + fz * dz);
      const cc = fx * fx + fz * fz - c.r * c.r;
      const disc = b * b - 4 * qa * cc;
      if (disc < 0) return null;
      const sq = Math.sqrt(disc);
      t0 = (-b - sq) / (2 * qa);
      t1 = (-b + sq) / (2 * qa);
      if (t1 < 0) return null;
      if (t0 < 0) t0 = 0;
    }
    const tmin = Math.max(t0, ty0);
    const tmax2 = Math.min(t1, ty1);
    if (tmin > tmax2) return null;
    let nx = 0, ny = 0, nz = 0;
    if (ty0 > t0) {
      ny = dy > 0 ? -1 : 1;
    } else {
      const hx = ox + dx * tmin - c.cx, hz = oz + dz * tmin - c.cz;
      const hl = Math.hypot(hx, hz) || 1;
      nx = hx / hl; nz = hz / hl;
    }
    return { t: tmin, nx: nx, ny: ny, nz: nz, col: c };
  }

  function rayBox(ox, oy, oz, dx, dy, dz, c, maxT) {
    if (c.shape === 'circle') return rayCylinder(ox, oy, oz, dx, dy, dz, c, maxT);
    let tmin = 0, tmax = maxT, axis = -1, sign = 1;
    if (Math.abs(dx) < 1e-8) {
      if (ox < c.x0 || ox > c.x1) return null;
    } else {
      let t1 = (c.x0 - ox) / dx, t2 = (c.x1 - ox) / dx, s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = 0; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    if (Math.abs(dy) < 1e-8) {
      if (oy < c.y0 || oy > c.y1) return null;
    } else {
      let t1 = (c.y0 - oy) / dy, t2 = (c.y1 - oy) / dy, s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = 1; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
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

  function pointBlocked(x, y, z) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.ramp) continue;
      if (y <= c.y0 || y >= c.y1) continue;
      if (c.shape === 'circle') {
        const dx = x - c.cx, dz = z - c.cz;
        if (dx * dx + dz * dz < c.r * c.r) return c;
        continue;
      }
      if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return c;
    }
    return null;
  }

  // анимация воды, луж и лёгкое мерцание ламп
  function update(time, dt) {
    if (puddleNormal) puddleNormal.offset.set(time * 0.014, Math.sin(time * 0.35) * 0.025);
    if (waterNormal) waterNormal.offset.set(time * 0.016, time * 0.006);
    if (waterMat && waterMat.map) waterMat.map.offset.set(time * 0.007, time * 0.003);
    for (let i = 0; i < mapLights.length; i++) {
      const l = mapLights[i];
      if (l.userData.baseInt === undefined) l.userData.baseInt = l.intensity;
      const ph = l.userData.ph || 0;
      const f = 1 + Math.sin(time * 5.7 + ph) * 0.035 + Math.sin(time * 17.3 + ph * 2.1) * 0.018;
      l.intensity = l.userData.baseInt * f;
    }
  }

  return {
    build: build,
    dispose: dispose,
    update: update,
    colliders: colliders,
    list: MAP_ORDER,
    get spawns() { return spawnsList; },
    get sites() { return sitesList; },
    get teams() { return teamSpawns; },
    get mapId() { return currentMap; },
    // покрытие под ногами: по нему выбирается звук шага
    get surface() {
      if (currentMap === 'warehouse') return 'concrete';
      if (currentMap === 'docks') return 'wood';
      if (currentMap === 'roofs') return 'concrete';
      return 'sand';
    },
    get mapName() { return (MAPS[currentMap] && MAPS[currentMap].name) || ''; },
    get theme() { return currentTheme; },
    get root() { return root; },
    materials: materials,
    groundHeightAt: groundHeightAt,
    raycast: raycast,
    pointBlocked: pointBlocked
  };
})();
