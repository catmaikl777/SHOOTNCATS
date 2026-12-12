/* ============================================================
   SHOOT'N'CATS — игровая логика
   ============================================================ */
(function () {
  'use strict';

  // ============================================================
  //  КОНСТАНТЫ
  // ============================================================
  const WEAPONS = {
    ak: {
      id: 'ak', name: 'AK-74', mag: 30, reserve: 90, rpm: 600, auto: true,
      dmg: 31, headMul: 4.0, range: 130, spreadHip: 1.35, spreadAim: 0.45,
      moveSpread: 1.6, recoil: 1.0, reload: 2.35, kick: 1.0, sound: 'rifle',
      pellets: 1, slot: 'primary'
    },
    smg: {
      id: 'smg', name: 'ПП-9 «ОСА»', mag: 30, reserve: 120, rpm: 900, auto: true,
      dmg: 15, headMul: 3.0, range: 75, spreadHip: 1.9, spreadAim: 0.75,
      moveSpread: 1.2, recoil: 0.6, reload: 1.95, kick: 0.8, sound: 'smg',
      pellets: 1, slot: 'primary'
    },
    shotgun: {
      id: 'shotgun', name: 'ТОЗ-97', mag: 6, reserve: 24, rpm: 75, auto: false,
      dmg: 9, headMul: 2.2, range: 30, spreadHip: 4.6, spreadAim: 3.1,
      moveSpread: 1.4, recoil: 1.7, reload: 3.4, kick: 1.6, sound: 'shotgun',
      pellets: 8, falloff: 0.78, slot: 'primary'
    },
    pistol: {
      id: 'pistol', name: 'ПМ-9', mag: 12, reserve: 48, rpm: 340, auto: false,
      dmg: 38, headMul: 3.2, range: 80, spreadHip: 1.1, spreadAim: 0.55,
      moveSpread: 1.1, recoil: 0.85, reload: 1.55, kick: 0.8, sound: 'pistol',
      pellets: 1, slot: 'secondary'
    },
    knife: {
      id: 'knife', name: 'НОЖ', mag: 1, reserve: 0, rpm: 150, auto: false,
      dmg: 150, headMul: 1, range: 1.9, spreadHip: 0, spreadAim: 0,
      moveSpread: 0, recoil: 0, reload: 99, kick: 0.3, sound: 'melee',
      pellets: 0, melee: true, slot: 'knife'
    }
  };

  const BOT_NAMES = ['МУРКА', 'БАРСИК', 'ПУШОК', 'ТИГРА'];
  // общие «открытые» комнаты для быстрого подбора
  const QUICK_ROOMS = ['Q7X2', 'M4K9', 'Z3P8'];
  const MATCH_TIME = 8 * 60;
  const KILL_LIMIT = 25;
  const RESPAWN_TIME = 3.0;

  const STEP_HEIGHT = 0.56;
  const PLAYER_R = 0.37;
  const STAND_H = 1.72;
  const CROUCH_H = 1.15;
  const GRAVITY = 21;
  const JUMP_V = 8;

  // ============================================================
  //  СОСТОЯНИЕ
  // ============================================================
  const G = {
    state: 'boot',              // boot | menu | lobby | play
    mode: 'practice',           // practice | online
    scene: null, camera: null, renderer: null,
    viewScene: null, viewCamera: null,
    me: null,
    players: new Map(),
    scores: new Map(),
    effects: null,
    weaponMesh: null,
    time: 0,
    lastFrame: 0,
    matchTime: MATCH_TIME,
    matchActive: false,
    quality: 1,
    sens: 1,
    vol: 0.9,
    fov: 74,
    invertY: false,
    chColor: '#eafff0',
    audioReady: false,
    paused: false,
    clock: 0,
    lastNetSend: 0,
    lastHud: 0,
    lastRadar: 0,
    kills: 0
  };

  const input = {
    mx: 0, mz: 0,
    lookX: 0, lookY: 0,
    fire: false, aimToggle: false, shiftAim: false, jump: false,
    crouch: false, reload: false, switchW: false,
    touchMove: false
  };

  function aiming() { return input.aimToggle || input.shiftAim; }

  const el = {};
  function $(id) { return document.getElementById(id); }

  // ============================================================
  //  ИНИЦИАЛИЗАЦИЯ СЦЕНЫ
  // ============================================================
  function initThree() {
    const canvas = $('c');
    const renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: window.devicePixelRatio < 2,
      powerPreference: 'high-performance',
      stencil: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.autoClear = false;
    G.renderer = renderer;

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xd7c19a, 55, 165);
    G.scene = scene;

    const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.03, 260);
    camera.rotation.order = 'YXZ';
    G.camera = camera;

    // ---- небо ----
    const skyGeo = new THREE.SphereGeometry(200, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(0x79a6d8) },
        mid: { value: new THREE.Color(0xe7d3aa) },
        bot: { value: new THREE.Color(0xf0dcb4) },
        sun: { value: new THREE.Vector3(26, 54, 34).normalize() },
        stars: { value: 0.0 },
        sunCol: { value: new THREE.Color(0xfff0d6) }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sun; uniform vec3 sunCol; uniform float stars;',
        'varying vec3 vDir;',
        'void main(){',
        '  float h = clamp(vDir.y, -1.0, 1.0);',
        '  vec3 c = h > 0.0 ? mix(mid, top, smoothstep(0.0, 0.62, h)) : mix(mid, bot, smoothstep(0.0, 0.35, -h));',
        '  float d = max(dot(normalize(vDir), normalize(sun)), 0.0);',
        '  c += sunCol * pow(d, 22.0) * 1.1;',
        '  c += sunCol * pow(d, 4.0) * 0.12;',
        '  vec3 sd = normalize(vDir);',
        '  vec2 st = vec2(atan(sd.z, sd.x) * 45.0, asin(clamp(sd.y, -1.0, 1.0)) * 45.0);',
        '  vec2 cell = floor(st);',
        '  vec2 gv = fract(st) - 0.5;',
        '  float sn = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);',
        '  float star = step(0.985, sn) * smoothstep(0.24, 0.0, length(gv));',
        '  star *= smoothstep(0.02, 0.35, sd.y) * stars;',
        '  c += vec3(0.86, 0.92, 1.0) * star;',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.frustumCulled = false;
    scene.add(sky);
    G.sky = sky;

    // ---- ореол солнца/луны ----
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: Tex.sprite('glow'), color: 0xffe6b0,
      blending: THREE.AdditiveBlending, transparent: true,
      depthWrite: false, fog: false, opacity: 0.38
    }));
    halo.scale.setScalar(34);
    scene.add(halo);
    G.sunHalo = halo;

    // ---- свет ----
    const hemi = new THREE.HemisphereLight(0xc3d8f0, 0xc39a63, 1.05);
    scene.add(hemi);
    G.hemi = hemi;
    const ambient = new THREE.AmbientLight(0xffe2bd, 0.32);
    scene.add(ambient);
    G.ambient = ambient;

    const sun = new THREE.DirectionalLight(0xfff0d6, 2.9);
    sun.position.set(26, 54, 34);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -38;
    sun.shadow.camera.right = 38;
    sun.shadow.camera.top = 38;
    sun.shadow.camera.bottom = -38;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    scene.add(sun.target);
    G.sun = sun;

    const fill = new THREE.DirectionalLight(0xa9c4e8, 0.35);
    fill.position.set(-30, 24, 30);
    scene.add(fill);

    // ---- сцена прицела (viewmodel) ----
    const vs = new THREE.Scene();
    const vc = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.01, 6);
    vs.add(vc);
    vs.add(new THREE.HemisphereLight(0xe8f0fa, 0x5a4c38, 1.8));
    const vl = new THREE.DirectionalLight(0xfff2dd, 3.4);
    vl.position.set(0.6, 1.2, 1.0);
    vs.add(vl);
    const vl2 = new THREE.DirectionalLight(0xffc890, 1.6);
    vl2.position.set(-1.0, 0.4, -0.6);
    vs.add(vl2);
    G.viewScene = vs;
    G.viewCamera = vc;

    window.addEventListener('resize', onResize);
  }

  // переносим палитру карты в сцену: небо, солнце, туман, экспозиция
  function applyTheme() {
    const t = World.theme;
    if (!t || !G.sun) return;
    G.sun.color.setHex(t.sun);
    G.sun.intensity = t.sunInt;
    G.sun.position.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]);
    G.sun.target.position.set(0, 0, 0);
    G.hemi.color.setHex(t.hemiSky);
    G.hemi.groundColor.setHex(t.hemiGround);
    G.hemi.intensity = t.hemiInt;
    G.ambient.color.setHex(t.ambient);
    G.ambient.intensity = t.ambInt;
    if (G.scene.fog) {
      G.scene.fog.color.setHex(t.fog);
      G.scene.fog.near = t.fogNear;
      G.scene.fog.far = t.fogFar * (G.fogMul || 1);
    }
    if (G.sky) {
      const u = G.sky.material.uniforms;
      u.top.value.setHex(t.skyTop);
      u.mid.value.setHex(t.skyMid);
      u.bot.value.setHex(t.skyBot);
      u.sun.value.set(t.sunPos[0], t.sunPos[1], t.sunPos[2]).normalize();
      if (u.stars) u.stars.value = t.stars || 0;
      if (u.sunCol) u.sunCol.value.setHex(t.sun);
    }
    G.renderer.toneMappingExposure = t.exposure || 1.05;
    if (G.sunHalo) {
      const sd = new THREE.Vector3(t.sunPos[0], t.sunPos[1], t.sunPos[2]).normalize();
      G.sunHalo.position.copy(sd.multiplyScalar(150));
      G.sunHalo.material.color.setHex(t.sun);
      G.sunHalo.material.opacity = (t.stars ? 0.5 : 0.38);
    }
  }

  function clearEffects() {
    const fx = G.effects;
    if (!fx) return;
    fx.tracers.forEach(function (t) { t.mesh.visible = false; t.life = 0; });
    fx.decals.forEach(function (d) { d.visible = false; });
    fx.puffs.forEach(function (p) { p.sprite.visible = false; });
    fx.shells.forEach(function (s) { s.mesh.visible = false; s.life = 0; });
    if (fx.sparks) {
      const arr = fx.sparks.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) arr[i + 1] = -999;
      fx.sparks.geometry.attributes.position.needsUpdate = true;
    }
  }

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    G.camera.aspect = w / h;
    G.camera.updateProjectionMatrix();
    G.viewCamera.aspect = w / h;
    G.viewCamera.updateProjectionMatrix();
    G.renderer.setSize(w, h);
  }

  // ============================================================
  //  ИГРОК
  // ============================================================
  function makePlayer(id, name, isMe) {
    return {
      id: id, name: name, isMe: !!isMe, isBot: false,
      pos: new THREE.Vector3(0, 0, 0),
      vel: new THREE.Vector3(0, 0, 0),
      target: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 },
      yaw: 0, pitch: 0,
      hp: 100, dead: false,
      onGround: true, crouch: false, crouchAmt: 0,
      primary: 'ak',
      weapon: 'ak',
      weapons: {
        ak: { ammo: WEAPONS.ak.mag, reserve: WEAPONS.ak.reserve },
        smg: { ammo: WEAPONS.smg.mag, reserve: WEAPONS.smg.reserve },
        shotgun: { ammo: WEAPONS.shotgun.mag, reserve: WEAPONS.shotgun.reserve },
        pistol: { ammo: WEAPONS.pistol.mag, reserve: WEAPONS.pistol.reserve },
      knife: { ammo: 1, reserve: 0 }
      },
      reloading: 0, nextShot: 0, recoilIdx: 0,
      recPitch: 0, recYaw: 0,
      model: null, palette: 0,
      walkPhase: 0, speed2d: 0, lastPos: new THREE.Vector3(),
      deathT: 0, respawnT: 0,
      aimAt: null, fireT: 0, strafe: 1, strafeT: 0, waypoint: null,
      lastSeen: 0, muzzleT: 0,
      kills: 0, deaths: 0
    };
  }

  function spawnPoint(p, spawnIdx) {
    const list = World.spawns;
    const n = list.length;
    if (!n) return { x: 0, y: 0, z: 0 };
    // занятые точки: рядом (4 м) уже стоит живой игрок
    const taken = new Array(n).fill(false);
    G.players.forEach(function (o) {
      if (!p || o === p || o.dead) return;
      for (let i = 0; i < n; i++) {
        const dx = o.pos.x - list[i].x, dz = o.pos.z - list[i].z;
        if (dx * dx + dz * dz < 16) taken[i] = true;
      }
    });
    // стартовый индекс зависит от id: разные игроки не выберут одну точку
    const id = (p && p.id) ? p.id : '';
    let h = 2166136261 >>> 0;
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const seed = (h ^ (h >>> 15)) >>> 0;
    const start = (spawnIdx !== undefined && spawnIdx >= 0) ? (spawnIdx | 0) : seed;

    // свободные точки, отсортированные по удалённости от живых игроков
    const cand = [];
    for (let i = 0; i < n; i++) {
      if (taken[i]) continue;
      let dmin = 1e9;
      G.players.forEach(function (o) {
        if (!p || o === p || o.dead) return;
        const dx = o.pos.x - list[i].x, dz = o.pos.z - list[i].z;
        const d = dx * dx + dz * dz;
        if (d < dmin) dmin = d;
      });
      cand.push({ i: i, score: (dmin === 1e9 ? 1e6 : dmin) + Math.random() * 6 });
    }
    if (!cand.length) return list[(seed + Math.floor(Math.random() * n)) % n];
    cand.sort(function (a, b) { return b.score - a.score; });
    // обходим самые дальние точки по кругу от индекса игрока:
    // у разных игроков старт разный, поэтому и точки разные
    for (let k = 0; k < cand.length; k++) {
      const c = cand[(start + k) % cand.length];
      if (!taken[c.i]) return list[c.i];
    }
    return list[cand[0].i];
  }

  function respawn(p, spawnIdx) {
    const s = spawnPoint(p, spawnIdx);
    p.pos.set(s.x, 0, s.z);
    p.vel.set(0, 0, 0);
    // смотрим в сторону центра карты
    p.yaw = Math.atan2(s.x, s.z);
    p.pitch = 0;
    p.hp = 100;
    p.dead = false;
    p.deathT = 0;
    p.crouch = false;
    p.reloading = 0;
    p.recoilIdx = 0;
    p.recPitch = 0; p.recYaw = 0;
    for (const k in p.weapons) {
      p.weapons[k].ammo = WEAPONS[k].mag;
      p.weapons[k].reserve = WEAPONS[k].reserve;
    }
    p.weapon = p.primary || 'ak';
    if (p.model) {
      p.model.visible = true;
      p.model.userData.parts.body.rotation.x = 0;
      p.model.position.copy(p.pos);
      p.model.rotation.set(0, p.yaw, 0);
    }
    if (p.isMe) {
      G.camY = p.pos.y + eyeHeight(p);
      G.camera.position.set(p.pos.x, G.camY, p.pos.z);
      hideDeathScreen();
      Snd.spawn();
    }
  }

  function eyeHeight(p) {
    return p.crouch ? 0.96 : 1.5;
  }

  // ============================================================
  //  ФИЗИКА ИГРОКА
  // ============================================================
  function overlaps(c, x, z, y, r, h) {
    if (!(y + h > c.y0 && y < c.y1)) return false;
    if (c.shape === 'circle') {
      const dx = x - c.cx, dz = z - c.cz;
      return dx * dx + dz * dz < (r + c.r) * (r + c.r);
    }
    return x + r > c.x0 && x - r < c.x1 &&
      z + r > c.z0 && z - r < c.z1;
  }

  function anyOverlap(p, r, h) {
    const list = World.colliders;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.ramp || c.bulletOnly) continue;
      if (overlaps(c, p.pos.x, p.pos.z, p.pos.y, r, h)) return true;
    }
    return false;
  }

  // Выталкивание по одной оси. Возвращает число задетых препятствий.
  function resolveAxis(p, axis, r, h) {
    const list = World.colliders;
    let hits = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.ramp || c.bulletOnly) continue;
      // боксы, на которых стоим (верх на уровне ног), не толкают вбок
      if (axis !== 'y' && c.y1 <= p.pos.y + 0.06) continue;
      if (!overlaps(c, p.pos.x, p.pos.z, p.pos.y, r, h)) continue;
      hits++;
      if (c.shape === 'circle') {
        // выталкиваем по радиусу: бочка круглая, углов у неё нет
        let dx = p.pos.x - c.cx, dz = p.pos.z - c.cz;
        const need = c.r + r;
        let d = Math.hypot(dx, dz);
        if (d < need) {
          if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
          const nx = dx / d, nz = dz / d;
          p.pos.x = c.cx + nx * need;
          p.pos.z = c.cz + nz * need;
          const vn = p.vel.x * nx + p.vel.z * nz;
          if (vn < 0) { p.vel.x -= vn * nx; p.vel.z -= vn * nz; }
        }
        continue;
      }
      if (axis === 'x') {
        const dl = (p.pos.x + r) - c.x0;
        const dr = c.x1 - (p.pos.x - r);
        if (dl < dr) p.pos.x = c.x0 - r; else p.pos.x = c.x1 + r;
        p.vel.x = 0;
      } else if (axis === 'z') {
        const dl = (p.pos.z + r) - c.z0;
        const dr = c.z1 - (p.pos.z - r);
        if (dl < dr) p.pos.z = c.z0 - r; else p.pos.z = c.z1 + r;
        p.vel.z = 0;
      } else {
        if (p.vel.y > 0) {
          // потолок только если его низ выше ног; иначе это стена,
          // и прыжок у стены телепортировал игрока вниз
          if (c.y0 <= p.pos.y + 0.2) continue;
          p.pos.y = c.y0 - h - 0.001;
          p.vel.y = 0;
        } else {
          // приземление только если ноги у самой кромки: иначе это стенка,
          // и «затягивать» игрока наверх нельзя
          if (c.y1 - p.pos.y > 0.34) continue;
          p.pos.y = c.y1;
          p.vel.y = 0;
          p.onGround = true;
        }
      }
    }
    return hits;
  }

  // Движение по горизонтали с полноценным «шагом»: если упёрлись —
  // пробуем подняться ровно на высоту ступени и пройти дальше.
  function moveAxis(p, axis, delta, r, h) {
    const sx = p.pos.x, sy = p.pos.y, sz = p.pos.z;
    p.pos[axis] += delta;
    const hits = resolveAxis(p, axis, r, h);
    if (!hits || !p.onGround) return;

    const pushedX = p.pos.x, pushedZ = p.pos.z;
    p.pos.x = sx; p.pos.z = sz; p.pos.y = sy + STEP_HEIGHT;
    p.pos[axis] += delta;
    if (!anyOverlap(p, r, h)) {
      const gy = World.groundHeightAt(p.pos.x, p.pos.z, p.pos.y, STEP_HEIGHT + 0.015, 0.1);
      p.pos.y = (gy > -Infinity && gy <= p.pos.y + 0.001) ? gy : p.pos.y;
      return;
    }
    // ступенька слишком высокая — остаёмся на вытолкнутом месте
    p.pos.x = pushedX;
    p.pos.z = pushedZ;
    p.pos.y = sy;
  }

  function physics(p, dt) {
    const h = p.crouch ? CROUCH_H : STAND_H;
    const r = PLAYER_R;

    moveAxis(p, 'x', p.vel.x * dt, r, h);
    moveAxis(p, 'z', p.vel.z * dt, r, h);

    // вертикаль: запоминаем, где были ноги до шага, и ищем пол на всю
    // глубину падения — иначе на большой скорости игрок проскакивает сквозь
    const fromY = p.pos.y;
    const dy = p.vel.y * dt;
    p.pos.y += dy;
    resolveAxis(p, 'y', r, h);

    if (p.vel.y <= 0.001) {
      const down = Math.max(0.7, -dy + 0.35);
      const gy = World.groundHeightAt(p.pos.x, p.pos.z, fromY + 0.02, 0.3, 0.06, down);
      const ground = gy > -Infinity ? gy : 0;
      const landed = ground <= fromY + 0.3 &&
        (p.pos.y <= ground + 0.001 || (p.pos.y - ground) < 0.14);
      if (landed) {
        p.pos.y = ground;
        p.vel.y = 0;
        p.onGround = true;
      } else {
        p.onGround = false;
      }
    } else {
      p.onGround = false;
    }

    // не выпадаем за карту
    p.pos.x = Math.max(-29.2, Math.min(29.2, p.pos.x));
    p.pos.z = Math.max(-29.2, Math.min(29.2, p.pos.z));
    if (p.pos.y < -5) { p.pos.y = 0; p.vel.y = 0; }
  }

  function updateLocalPlayer(dt) {
    const p = G.me;
    if (!p || p.dead) return;

    // поворот
    if (input.lookX || input.lookY) {
      const s = 0.0022 * G.sens * (aiming() ? 0.6 : 1);
      p.yaw -= input.lookX * s;
      p.pitch -= input.lookY * s * (G.invertY ? -1 : 1);
      p.pitch = Math.max(-1.45, Math.min(1.45, p.pitch));
      input.lookX = 0; input.lookY = 0;
    }

    // присед
    p.crouch = input.crouch;
    p.crouchAmt += ((p.crouch ? 1 : 0) - p.crouchAmt) * Math.min(1, 12 * dt);

    // движение
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    let wx = fx * (-input.mz) + rx * input.mx;
    let wz = fz * (-input.mz) + rz * input.mx;
    const wl = Math.hypot(wx, wz);
    if (wl > 1) { wx /= wl; wz /= wl; }

    let speed = p.crouch ? 2.35 : 5.35;
    if (aiming()) speed *= 0.62;
    const targetVX = wx * speed, targetVZ = wz * speed;

    const accel = p.onGround ? 15 : 4.4;
    const k = 1 - Math.exp(-accel * dt);
    p.vel.x += (targetVX - p.vel.x) * k;
    p.vel.z += (targetVZ - p.vel.z) * k;

    if (p.onGround) p.vel.y = Math.max(p.vel.y - GRAVITY * dt, -1);
    else p.vel.y -= GRAVITY * dt;

    // прыжок с буфером и «коойот-таймом»: нажатие за пару кадров до/после
    // приземления не теряется
    if (p.onGround) G.coyote = 0.12;
    else G.coyote = Math.max(0, (G.coyote || 0) - dt);
    if (input.jump) {
      G.jumpBuf = 0.16;
      input.jump = false;
    } else {
      G.jumpBuf = Math.max(0, (G.jumpBuf || 0) - dt);
    }
    if (G.jumpBuf > 0 && G.coyote > 0) {
      p.vel.y = JUMP_V;
      p.onGround = false;
      G.coyote = 0;
      G.jumpBuf = 0;
      Snd.footstep('sand', 0, 0, true);
    }

    p.speed2d = Math.hypot(p.vel.x, p.vel.z);
    physics(p, dt);

    // шаги: один звук на длину шага в метрах (примерно 3 шага в секунду бегом)
    const moved = p.speed2d * dt;
    p.walkPhase += moved * (p.crouch ? 2.4 : 2.0);
    if (p.onGround && p.speed2d > 0.55) {
      p.stepDist = (p.stepDist || 0) + moved;
      const stride = p.crouch ? 1.25 : (aiming() ? 1.15 : 1.8);
      if (p.stepDist >= stride) {
        p.stepDist = 0;
        Snd.footstep('sand', 0, 0, true);
      }
    } else {
      p.stepDist = 0;
    }

    // камера: по высоте сглаживаем, чтобы ступеньки и мелкие неровности
    // не дёргали картинку
    const eye = eyeHeight(p);
    const targetY = p.pos.y + eye;
    if (G.camY === undefined || Math.abs(targetY - G.camY) > 1.8) {
      G.camY = targetY;
    } else {
      G.camY += (targetY - G.camY) * Math.min(1, 20 * dt);
    }
    G.camera.position.set(p.pos.x, G.camY, p.pos.z);
    G.camera.rotation.set(p.pitch + p.recPitch, p.yaw + p.recYaw, 0);

    // тряска от выстрелов и урона
    if (G.shake > 0.002) {
      const t = G.time * 37;
      G.camera.rotation.x += Math.sin(t) * 0.007 * G.shake;
      G.camera.rotation.y += Math.cos(t * 1.31) * 0.007 * G.shake;
      G.camera.rotation.z += Math.sin(t * 0.7) * 0.004 * G.shake;
      G.shake *= Math.pow(0.02, dt);
    } else {
      G.shake = 0;
    }

    // затухание отдачи
    const rec = 1 - Math.exp(-7 * dt);
    p.recPitch += (0 - p.recPitch) * rec;
    p.recYaw += (0 - p.recYaw) * rec;
  }

  // ============================================================
  //  ОРУЖИЕ
  // ============================================================
  function currentWeapon() { return WEAPONS[G.me.weapon]; }

  function startReload() {
    const p = G.me;
    const w = currentWeapon();
    const st = p.weapons[p.weapon];
    if (p.reloading > 0) return;
    if (st.ammo >= w.mag) return;
    if (st.reserve <= 0) return;
    p.reloading = w.reload;
    Snd.reload(p.weapon);
  }

  function switchWeapon() {
    const p = G.me;
    if (p.reloading > 0) return;
    // слоты: основное оружие → пистолет → нож → основное
    if (p.weapon === 'pistol') {
      p.weapon = 'knife';
    } else if (p.weapon === 'knife') {
      p.weapon = WEAPONS[p.primary] ? p.primary : 'ak';
    } else {
      p.weapon = 'pistol';
    }
    p.nextShot = 0;
    p.reloading = 0;
    buildViewmodel();
    if (p.weapon === 'knife') Snd.knifeOut(); else Snd.switchWeapon();
    updateAmmoHud();
    $('weaponName').textContent = WEAPONS[p.weapon].name;
  }

  function updateWeapon(dt) {
    const p = G.me;
    if (!p || p.dead) return;

    if (p.reloading > 0) {
      p.reloading -= dt;
      if (p.reloading <= 0) {
        p.reloading = 0;
        const w = currentWeapon();
        const st = p.weapons[p.weapon];
        const need = w.mag - st.ammo;
        const take = Math.min(need, st.reserve);
        st.ammo += take;
        st.reserve -= take;
        updateAmmoHud();
      }
    }

    if (input.reload) { input.reload = false; startReload(); }
    if (input.switchW) { input.switchW = false; switchWeapon(); }
    if (input.knife) {
      input.knife = false;
      if (p.weapon !== 'knife') {
        p.weapon = 'knife';
        p.nextShot = 0;
        p.reloading = 0;
        buildViewmodel();
        Snd.knifeOut();
        updateAmmoHud();
      }
    }

    const wNow = currentWeapon();
    if (wNow.melee) {
      if (input.fire && G.time >= p.nextShot) {
        meleeAttack(p, wNow);
        input.fire = false;
      }
    } else if (input.fire && p.reloading <= 0) {
      const w = wNow;
      const st = p.weapons[p.weapon];
      const now = G.time;
      // одиночные (пистолет, дробовик): строго один выстрел на нажатие
      const canFire = w.auto || !p.fireLatch;
      if (canFire && now >= p.nextShot) {
        if (st.ammo > 0) {
          fireShot(p, w, st);
          p.nextShot = now + 60 / w.rpm;
          if (!w.auto) p.fireLatch = true;
        } else {
          p.nextShot = now + 0.25;
          Snd.empty();
          startReload();
        }
      }
    }
    if (!input.fire) p.fireLatch = false;

    // анимация рук
    updateViewmodel(dt);
  }

  function tapFire() {
    const p = G.me;
    if (!p || p.dead || p.reloading > 0) return;
    const w = currentWeapon();
    const st = p.weapons[p.weapon];
    if (G.time < p.nextShot) return;
    if (st.ammo <= 0) {
      p.nextShot = G.time + 0.25;
      Snd.empty();
      startReload();
      return;
    }
    fireShot(p, w, st);
    p.nextShot = G.time + 60 / w.rpm;
  }

  // удар ножом: короткая дистанция, попадание в секторе перед собой
  function meleeAttack(p, w) {
    p.nextShot = G.time + 60 / w.rpm;
    G.vmSwingT = 0.36;
    Snd.melee();
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let best = null, bestD = 1e9;
    G.players.forEach(function (o) {
      if (o === p || o.dead) return;
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > w.range || Math.abs(o.pos.y - p.pos.y) > 1.3) return;
      const dot = d < 0.001 ? 1 : (dx * fx + dz * fz) / d;
      if (dot < 0.4) return;
      if (d < bestD) { bestD = d; best = o; }
    });
    if (best) {
      applyDamage(best, { dmg: w.dmg, headMul: 1 }, bestD, false, p.id, p.name, 'knife');
      Snd.meleeHit();
      hitFeedback(false);
    }
  }

  function fireShot(p, w, st) {
    st.ammo--;
    updateAmmoHud();

    const origin = G.camera.position.clone();
    const baseDir = new THREE.Vector3(0, 0, -1).applyQuaternion(G.camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(G.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(G.camera.quaternion);

    // разброс
    let spreadDeg = (aiming() ? w.spreadAim : w.spreadHip);
    spreadDeg += (p.speed2d / 5.35) * w.moveSpread * (p.onGround ? 1 : 2.2);
    if (!p.onGround) spreadDeg += 2.5;
    if (p.crouch) spreadDeg *= 0.72;
    const s = spreadDeg * Math.PI / 180;

    const pellets = w.pellets || 1;
    let bestEnd = null, bestT = 0, anyHit = false, anyHead = false, hitPlayer = null;

    for (let i = 0; i < pellets; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * s;
      const dir = baseDir.clone()
        .addScaledVector(right, Math.cos(a) * Math.tan(r))
        .addScaledVector(up, Math.sin(a) * Math.tan(r))
        .normalize();

      const worldHit = World.raycast(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, w.range);
      const playerHit = raycastPlayers(origin, dir, worldHit ? worldHit.t : w.range, p.id);

      let endT = w.range, impact = null;
      if (worldHit) { endT = worldHit.t; impact = worldHit; }
      if (playerHit && (!worldHit || playerHit.t < worldHit.t)) {
        endT = playerHit.t;
        impact = null;
        hitPlayer = playerHit.p;
        anyHit = true;
        if (playerHit.head) anyHead = true;
        applyDamage(playerHit.p, w, playerHit.t, playerHit.head, p.id, p.name, p.weapon);
        if (i < 2) spawnBlood(origin.clone().addScaledVector(dir, endT), dir);
      }
      if (i === 0 || (endT > bestT && Math.random() < 0.5)) {
        bestT = endT;
        bestEnd = origin.clone().addScaledVector(dir, endT);
        if (impact) {
          spawnImpact(impact, dir);
          if (i === 0) Snd.impact(0, 0, impact.col.metal);
        }
      }
      // трассеров много не надо: один на выстрел, для дроби — три
      if (i < (pellets > 1 ? 3 : 1) && bestEnd) spawnTracer(origin, origin.clone().addScaledVector(dir, endT));
    }

    if (anyHit) hitFeedback(anyHead);

    Snd.shot(w.sound, 0, 0, true);
    spawnShell();
    G.shake = Math.min(1, (G.shake || 0) + w.kick * 0.22);

    // отдача
    p.recPitch += 0.011 * w.recoil * (0.85 + Math.random() * 0.3);
    p.recYaw += (Math.random() - 0.5) * 0.008 * w.recoil;
    p.recoilIdx++;

    // сеть: сообщаем выстрел (для трейсеров и звука у других)
    if (G.mode === 'online' && bestEnd) {
      Net.send({
        t: 'shot', w: p.weapon,
        o: [+origin.x.toFixed(2), +origin.y.toFixed(2), +origin.z.toFixed(2)],
        e: [+bestEnd.x.toFixed(2), +bestEnd.y.toFixed(2), +bestEnd.z.toFixed(2)],
        hit: hitPlayer ? hitPlayer.id : 0
      });
    }
    kickViewmodel(w.kick);
  }

  function hitFeedback(head) {
    const hm = $('hitmarker');
    hm.classList.add('on');
    hm.classList.toggle('head', !!head);
    hm.classList.remove('kill');
    clearTimeout(hm._t);
    hm._t = setTimeout(function () { hm.classList.remove('on'); }, 110);
    Snd.hitmarker(head);
  }

  // ============================================================
  //  ПОПАДАНИЯ
  // ============================================================
  function raySphere(o, d, cx, cy, cz, r) {
    const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
    const b = ox * d.x + oy * d.y + oz * d.z;
    const c = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    return t > 0 ? t : null;
  }

  function rayAABB(o, d, x0, y0, z0, x1, y1, z1, maxT) {
    let tmin = 0, tmax = maxT;
    const ax = [x0, x1], ay = [y0, y1], az = [z0, z1];
    const oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
    for (let i = 0; i < 3; i++) {
      if (Math.abs(dd[i]) < 1e-8) {
        if (oo[i] < ax[i === 0 ? 0 : 0] && i === 0) { /* noop */ }
        if (oo[i] < (i === 0 ? x0 : i === 1 ? y0 : z0) || oo[i] > (i === 0 ? x1 : i === 1 ? y1 : z1)) return null;
      } else {
        let t1 = ((i === 0 ? x0 : i === 1 ? y0 : z0) - oo[i]) / dd[i];
        let t2 = ((i === 0 ? x1 : i === 1 ? y1 : z1) - oo[i]) / dd[i];
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return null;
      }
    }
    return tmin;
  }

  function raycastPlayers(origin, dir, maxDist, ignoreId) {
    let best = null;
    G.players.forEach(function (p) {
      if (p.dead || p.id === ignoreId) return;
      const crouch = p.crouchAmt > 0.5;
      const headY = p.pos.y + (crouch ? 0.98 : 1.46);
      const th = raySphere(origin, dir, p.pos.x, headY, p.pos.z, 0.21);
      if (th && th < maxDist && (!best || th < best.t)) {
        best = { t: th, p: p, head: true };
      }
      const h = crouch ? 1.04 : 1.38;
      const bt = rayAABB(origin, dir,
        p.pos.x - 0.3, p.pos.y + 0.02, p.pos.z - 0.3,
        p.pos.x + 0.3, p.pos.y + h, p.pos.z + 0.3, maxDist);
      if (bt !== null && bt < maxDist && (!best || bt < best.t)) {
        best = { t: bt, p: p, head: false };
      }
      const lt = rayAABB(origin, dir,
        p.pos.x - 0.26, p.pos.y, p.pos.z - 0.26,
        p.pos.x + 0.26, p.pos.y + 0.52, p.pos.z + 0.26, maxDist);
      if (lt !== null && lt < maxDist && (!best || lt < best.t)) {
        best = { t: lt, p: p, head: false, leg: true };
      }
    });
    return best;
  }

  function applyDamage(target, w, dist, head, fromId, fromName, weaponId) {
    let dmg = w.dmg * Math.pow(0.985, Math.max(0, dist - 12));
    if (head) dmg *= w.headMul;
    if (dist > 45) dmg *= 0.85;
    dmg = Math.round(dmg);

    if (target.isMe) {
      damageLocal(dmg, head, fromName, fromId);
      return;
    }
    if (target.isBot) {
      damageBot(target, dmg, head, fromId, fromName, weaponId);
      return;
    }
    // удалённый игрок: сообщаем ему
    if (G.mode === 'online') {
      Net.send({ t: 'hit', to: target.id, amount: dmg, head: head ? 1 : 0, w: weaponId });
    }
  }

  function damageLocal(dmg, head, fromName, fromId, srcPos) {
    const p = G.me;
    if (p.dead) return;
    p.hp -= dmg;
    p.lastHitBy = fromId || null;
    p.lastHitByName = fromName || '?';
    Snd.hurt();
    flashDamage();
    showDamageDir(srcPos);
    G.shake = Math.min(1.2, (G.shake || 0) + 0.45);
    if (p.hp <= 0) {
      p.hp = 0;
      dieLocal(fromName || '?', fromId || null, head);
    }
  }

  function damageBot(bot, dmg, head, fromId, fromName, weaponId) {
    if (bot.dead) return;
    bot.hp -= dmg;
    bot.lastHit = G.time;
    // запомнили, откуда прилетело: бот пойдёт проверять
    if (fromId) {
      const src = G.players.get(fromId);
      if (src && !src.dead) {
        bot.lastSeen = { x: src.pos.x, z: src.pos.z, t: G.time };
        bot.reactT = Math.min(bot.reactT || 0, 0.25);
      }
    }
    if (bot.hp <= 0) {
      bot.hp = 0;
      bot.dead = true;
      bot.deathT = 0;
      bot.respawnT = RESPAWN_TIME + 1;
      if (fromId === G.me.id) {
        G.me.kills++;
        addScore(G.me.id, G.me.name, 1, 0);
        showKillBanner(head ? 'ХЕДШОТ' : 'ЛИКВИДАЦИЯ');
        addKillFeed(G.me.name, bot.name, weaponId, head, true);
        Snd.killConfirmed();
        awardKillXp(head);
      } else {
        addScore(fromId, fromName, 1, 0);
        addKillFeed(fromName, bot.name, weaponId, head, false);
      }
      if (bot.model) bot.model.userData.parts.body.rotation.x = -Math.PI / 2.2;
    }
  }

  function dieLocal(byName, byId, head) {
    const p = G.me;
    p.dead = true;
    p.deathT = 0;
    p.respawnT = RESPAWN_TIME;
    addScore(p.id, p.name, 0, 1);
    p.deaths++;
    Profile.addDeath();
    G.matchDeaths = (G.matchDeaths || 0) + 1;
    if (byId) addScore(byId, byName, 1, 0);
    addKillFeed(byName, p.name, p.weapon, head, false);
    showDeathScreen(byName, head);
    Snd.death();
    if (G.mode === 'online') {
      Net.send({
        t: 'died', by: byName || '?', byId: byId || null,
        w: p.weapon, head: head ? 1 : 0
      });
    }
  }

  // ============================================================
  //  ЭФФЕКТЫ
  // ============================================================
  function initEffects() {
    const scene = G.scene;
    const fx = {
      tracers: [], tracerIdx: 0,
      decals: [], decalIdx: 0,
      puffs: [], puffIdx: 0,
      shells: [], shellIdx: 0,
      sparks: null, sparkData: [], sparkIdx: 0
    };

    // --- трассеры ---
    const trGeo = new THREE.BoxGeometry(0.022, 0.022, 1);
    trGeo.translate(0, 0, 0.5);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({
        color: 0xffe3a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      fx.tracers.push({ mesh: m, life: 0 });
    }

    // --- дырки от пуль ---
    const decalMat = new THREE.MeshBasicMaterial({
      map: Tex.sprite('hole'), transparent: true, depthWrite: false, opacity: 0.95
    });
    const dGeo = new THREE.PlaneGeometry(0.34, 0.34);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(dGeo, decalMat);
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      fx.decals.push(m);
    }

    // --- пыль от попаданий / кровь ---
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: Tex.sprite('smoke'), color: 0xd8c8a8, transparent: true, opacity: 0, depthWrite: false
      }));
      s.visible = false;
      s.scale.set(0.5, 0.5, 0.5);
      scene.add(s);
      fx.puffs.push({ sprite: s, life: 0, max: 0.6, vy: 0 });
    }

    // --- гильзы ---
    const shellGeo = new THREE.BoxGeometry(0.018, 0.018, 0.042);
    const shellMat = new THREE.MeshStandardMaterial({
      color: 0xc9a24a, metalness: 0.85, roughness: 0.35, emissive: 0x2a1c05, emissiveIntensity: 0.6
    });
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(shellGeo, shellMat);
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      fx.shells.push({ mesh: m, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0 });
    }

    // --- искры ---
    const sparkCount = 220;
    const sg = new THREE.BufferGeometry();
    const pos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      pos[i * 3] = 0; pos[i * 3 + 1] = -999; pos[i * 3 + 2] = 0;
      fx.sparkData.push({ vx: 0, vy: 0, vz: 0, life: 0 });
    }
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sm = new THREE.PointsMaterial({
      size: 0.10, map: Tex.sprite('spark'), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffc070, sizeAttenuation: true
    });
    fx.sparks = new THREE.Points(sg, sm);
    fx.sparks.frustumCulled = false;
    scene.add(fx.sparks);

    G.effects = fx;

    // --- вспышка выстрела в мире ---
    G.muzzleLight = new THREE.PointLight(0xffc070, 0, 12, 2);
    scene.add(G.muzzleLight);

    // --- пыль в воздухе ---
    const dustCount = 260;
    const dg = new THREE.BufferGeometry();
    const dpos = new Float32Array(dustCount * 3);
    G.dustData = [];
    for (let i = 0; i < dustCount; i++) {
      const x = (Math.random() - .5) * 58, y = Math.random() * 7 + 0.3, z = (Math.random() - .5) * 58;
      dpos[i * 3] = x; dpos[i * 3 + 1] = y; dpos[i * 3 + 2] = z;
      G.dustData.push({ vx: (Math.random() - .5) * .15, vy: Math.random() * .07 + .01, vz: (Math.random() - .5) * .15, ph: Math.random() * 6.28 });
    }
    dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
    const dm = new THREE.PointsMaterial({
      size: 0.075, color: 0xf0dfbc, transparent: true, opacity: 0.45,
      depthWrite: false, sizeAttenuation: true
    });
    const dust = new THREE.Points(dg, dm);
    dust.frustumCulled = false;
    scene.add(dust);
    G.dust = dust;
  }

  function spawnTracer(from, to) {
    const fx = G.effects;
    const t = fx.tracers[fx.tracerIdx++ % fx.tracers.length];
    t.mesh.position.copy(from);
    t.mesh.lookAt(to);
    const len = from.distanceTo(to);
    t.mesh.scale.set(1, 1, Math.max(0.1, len));
    t.mesh.material.opacity = 0.85;
    t.mesh.visible = true;
    t.life = 0.055;
  }

  function spawnImpact(hit, dir) {
    const fx = G.effects;
    // дырка
    const d = fx.decals[fx.decalIdx++ % fx.decals.length];
    d.position.set(hit.x, hit.y, hit.z).addScaledVector(
      new THREE.Vector3(hit.nx, hit.ny, hit.nz), 0.012);
    d.lookAt(hit.x + hit.nx, hit.y + hit.ny, hit.z + hit.nz);
    d.rotation.z = Math.random() * 6.28;
    d.visible = true;
    d.scale.setScalar(0.8 + Math.random() * 0.5);

    // пыль
    const p = fx.puffs[fx.puffIdx++ % fx.puffs.length];
    p.sprite.position.set(hit.x, hit.y, hit.z).addScaledVector(new THREE.Vector3(hit.nx, hit.ny, hit.nz), 0.1);
    p.sprite.material.opacity = 0.55;
    p.sprite.material.color.setHex(hit.col.metal ? 0xbdbdbd : 0xcbb894);
    p.sprite.scale.setScalar(0.25);
    p.sprite.visible = true;
    p.life = 0;
    p.max = 0.45 + Math.random() * 0.3;

    // искры
    const n = hit.col.metal ? 9 : 5;
    const arr = fx.sparks.geometry.attributes.position.array;
    for (let i = 0; i < n; i++) {
      const idx = fx.sparkIdx++ % fx.sparkData.length;
      const sd = fx.sparkData[idx];
      arr[idx * 3] = hit.x; arr[idx * 3 + 1] = hit.y; arr[idx * 3 + 2] = hit.z;
      sd.vx = hit.nx * (1.5 + Math.random() * 2) + dir.x * -1.2 + (Math.random() - .5) * 2.2;
      sd.vy = hit.ny * (1.5 + Math.random() * 2) + Math.random() * 2.4;
      sd.vz = hit.nz * (1.5 + Math.random() * 2) + dir.z * -1.2 + (Math.random() - .5) * 2.2;
      sd.life = 0.28 + Math.random() * 0.3;
    }
    fx.sparks.geometry.attributes.position.needsUpdate = true;
  }

  function spawnShell() {
    const fx = G.effects;
    if (!fx || !fx.shells.length || !G.camera) return;
    const s = fx.shells[fx.shellIdx++ % fx.shells.length];
    const q = G.camera.quaternion;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const p = G.camera.position.clone()
      .addScaledVector(right, 0.16)
      .addScaledVector(fwd, 0.4)
      .addScaledVector(up, -0.13);
    s.mesh.position.copy(p);
    s.vx = right.x * 2.3 + (Math.random() - 0.5) * 0.7;
    s.vy = 2.0 + Math.random() * 0.9;
    s.vz = right.z * 2.3 + (Math.random() - 0.5) * 0.7;
    s.rx = (Math.random() - 0.5) * 22;
    s.ry = (Math.random() - 0.5) * 22;
    s.life = 1.5;
    s.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    s.mesh.visible = true;
  }

  function spawnBlood(pos, dir) {
    const fx = G.effects;
    if (!fx || !fx.puffs.length) return;
    const p = fx.puffs[fx.puffIdx++ % fx.puffs.length];
    p.sprite.position.copy(pos).addScaledVector(dir, -0.06);
    p.sprite.material.color.setHex(0x8e1410);
    p.sprite.material.opacity = 0.8;
    p.sprite.scale.setScalar(0.16 + Math.random() * 0.1);
    p.sprite.visible = true;
    p.life = 0;
    p.max = 0.3;
  }

  function showDamageDir(src) {
    if (!src || !G.me) return;
    const dx = src.x - G.me.pos.x, dz = src.z - G.me.pos.z;
    const yaw = G.me.yaw;
    const fwd = -Math.sin(yaw) * dx - Math.cos(yaw) * dz;
    const rgt = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
    const ang = Math.atan2(rgt, fwd);
    const el = $('dmgDir');
    if (!el) return;
    el.style.transform = 'rotate(' + ang + 'rad)';
    el.classList.add('on');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('on'); }, 700);
  }

  function showXpPop(text) {
    const el = $('xpPop');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.add('hidden'); }, 950);
  }

  function updateEffects(dt) {
    const fx = G.effects;
    if (!fx) return;

    // гильзы
    for (let i = 0; i < fx.shells.length; i++) {
      const s = fx.shells[i];
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vy -= 9 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      if (s.mesh.position.y < 0.03) {
        s.mesh.position.y = 0.03;
        s.vy = Math.abs(s.vy) * 0.32;
        s.vx *= 0.55; s.vz *= 0.55;
        s.rx *= 0.5; s.ry *= 0.5;
      }
      s.mesh.rotation.x += s.rx * dt;
      s.mesh.rotation.y += s.ry * dt;
      if (s.life <= 0) s.mesh.visible = false;
    }

    for (let i = 0; i < fx.tracers.length; i++) {
      const t = fx.tracers[i];
      if (t.life > 0) {
        t.life -= dt;
        t.mesh.material.opacity = Math.max(0, t.life / 0.055) * 0.85;
        if (t.life <= 0) t.mesh.visible = false;
      }
    }
    for (let i = 0; i < fx.puffs.length; i++) {
      const p = fx.puffs[i];
      if (!p.sprite.visible) continue;
      p.life += dt;
      const k = p.life / p.max;
      if (k >= 1) { p.sprite.visible = false; continue; }
      p.sprite.material.opacity = 0.55 * (1 - k);
      p.sprite.scale.setScalar(0.25 + k * 1.1);
      p.sprite.position.y += dt * 0.35;
    }
    const arr = fx.sparks.geometry.attributes.position.array;
    let dirty = false;
    for (let i = 0; i < fx.sparkData.length; i++) {
      const sd = fx.sparkData[i];
      if (sd.life <= 0) continue;
      sd.life -= dt;
      sd.vy -= 14 * dt;
      arr[i * 3] += sd.vx * dt;
      arr[i * 3 + 1] += sd.vy * dt;
      arr[i * 3 + 2] += sd.vz * dt;
      if (sd.life <= 0) arr[i * 3 + 1] = -999;
      dirty = true;
    }
    if (dirty) fx.sparks.geometry.attributes.position.needsUpdate = true;

    if (G.muzzleLight && G.muzzleLight.intensity > 0) {
      G.muzzleLight.intensity *= Math.pow(0.0015, dt);
      if (G.muzzleLight.intensity < 0.02) G.muzzleLight.intensity = 0;
    }

    // пыль в воздухе
    if (G.dust) {
      const pos = G.dust.geometry.attributes.position.array;
      for (let i = 0; i < G.dustData.length; i++) {
        const d = G.dustData[i];
        pos[i * 3] += (d.vx + Math.sin(G.time * 0.6 + d.ph) * 0.08) * dt;
        pos[i * 3 + 1] += d.vy * dt;
        pos[i * 3 + 2] += (d.vz + Math.cos(G.time * 0.5 + d.ph) * 0.08) * dt;
        if (pos[i * 3 + 1] > 8) pos[i * 3 + 1] = 0.3;
      }
      G.dust.geometry.attributes.position.needsUpdate = true;
    }
  }

  // ============================================================
  //  VIEWMODEL
  // ============================================================
  function buildViewmodel() {
    if (G.weaponMesh) {
      G.viewCamera.remove(G.weaponMesh);
      G.weaponMesh.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    }
    const skin = Profile.skinById(Profile.data.skin);
    const w = Models.buildWeapon(G.me.weapon, skin, Profile.data.cat);
    w.position.set(0.21, -0.18, -0.78);
    if (G.me.weapon === 'knife') {
      w.position.set(0.19, -0.2, -0.7);
      w.rotation.set(-0.32, 0.28, 0.16);
    } else {
      w.rotation.set(0.035, 0.13, 0);
    }
    w.scale.setScalar(0.9);
    G.viewCamera.add(w);
    G.weaponMesh = w;
    G.vmBase = w.position.clone();
    G.vmSwingT = 0;
    G.vmMelee = !!(WEAPONS[G.me.weapon] && WEAPONS[G.me.weapon].melee);
    G.vmKick = 0;
    G.vmBob = 0;
    G.vmReloadT = 0;

    // вспышка
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: Tex.sprite('flash'), blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true, opacity: 0
    }));
    flash.position.copy(w.userData.muzzle);
    flash.scale.setScalar(0.34);
    flash.visible = false;
    w.add(flash);
    G.vmFlash = flash;
  }

  function kickViewmodel(k) {
    G.vmKick = Math.min(1.4, G.vmKick + 0.55 * k);
    if (G.vmFlash) {
      G.vmFlash.visible = true;
      G.vmFlash.material.opacity = 1;
      G.vmFlash.material.rotation = Math.random() * 6.28;
      G.vmFlash.scale.setScalar(0.26 + Math.random() * 0.16);
      clearTimeout(G.vmFlash._t);
      G.vmFlash._t = setTimeout(function () { if (G.vmFlash) G.vmFlash.visible = false; }, 65);
    }
    if (G.muzzleLight) {
      const o = G.camera.position.clone();
      const d = new THREE.Vector3(0, 0, -1).applyQuaternion(G.camera.quaternion);
      G.muzzleLight.position.copy(o).addScaledVector(d, 1.0);
      G.muzzleLight.position.y -= 0.15;
      G.muzzleLight.intensity = 14;
    }
  }

  function updateViewmodel(dt) {
    if (!G.weaponMesh) return;
    const p = G.me;
    G.vmKick = Math.max(0, G.vmKick - dt * 7.5);

    const moving = Math.min(1, p.speed2d / 5.35);
    G.vmBob += dt * (6 + moving * 7);
    const bobX = Math.sin(G.vmBob) * 0.006 * moving;
    const bobY = Math.abs(Math.cos(G.vmBob)) * 0.006 * moving;

    // анимация перезарядки
    let rl = 0, rr = 0, ry = 0;
    if (p.reloading > 0) {
      const w = currentWeapon();
      const t = 1 - p.reloading / w.reload;
      const s = Math.sin(Math.PI * Math.min(1, t * 1.05));
      rl = -s * 0.28;
      rr = -s * 0.9;
      ry = Math.sin(Math.PI * t) * 0.5;
    }

    const aimK = aiming() ? 1 : 0;

    // на узком экране (портрет) оружие чуть уменьшаем и прижимаем к краю
    const aspect = G.camera.aspect || 1.7;
    const port = Math.min(1, aspect / 1.75);
    const sc = (0.82 + 0.18 * port) * (1 - aimK * 0.06);
    G.weaponMesh.scale.setScalar(sc);

    const baseX = G.vmBase.x - aimK * 0.185 - (1 - port) * 0.155;
    const baseY = G.vmBase.y + aimK * 0.082;
    const baseZ = G.vmBase.z + aimK * 0.12 + (1 - port) * 0.2;

    G.weaponMesh.position.set(
      baseX + bobX - G.vmKick * 0.02,
      baseY + bobY - G.vmKick * 0.014 + rl,
      baseZ + G.vmKick * 0.055
    );
    G.weaponMesh.rotation.set(
      G.vmKick * 0.16 + rr,
      -0.02 + ry * 0.2,
      ry * 0.5
    );

    // анимация ножа: замах → быстрый удар → возврат
    if (G.vmMelee && G.vmSwingT > 0) {
      G.vmSwingT = Math.max(0, G.vmSwingT - dt);
      const DUR = 0.36;
      const t = 1 - G.vmSwingT / DUR;
      let pitch = 0, yaw = 0, roll = 0, push = 0;
      if (t < 0.24) {
        const u = t / 0.24;
        const e = u * u * (3 - 2 * u);
        pitch = 0.55 * e; yaw = -0.55 * e; roll = 0.35 * e; push = 0.06 * e;
      } else if (t < 0.5) {
        const u = (t - 0.24) / 0.26;
        const e = 1 - Math.pow(1 - u, 3);
        pitch = 0.55 - 1.2 * e;
        yaw = -0.55 + 1.55 * e;
        roll = 0.35 - 1.05 * e;
        push = 0.06 - 0.3 * e;
      } else {
        const u = (t - 0.5) / 0.5;
        const e = u * u * (3 - 2 * u);
        pitch = -0.65 * (1 - e);
        yaw = 1.0 * (1 - e);
        roll = -0.7 * (1 - e);
        push = -0.24 * (1 - e);
      }
      G.weaponMesh.rotation.x += pitch;
      G.weaponMesh.rotation.y += yaw;
      G.weaponMesh.rotation.z += roll;
      G.weaponMesh.position.z += push;
      G.weaponMesh.position.x += yaw * 0.06;
      G.weaponMesh.position.y += pitch * 0.04;
    }
  }

  // ============================================================
  //  МОДЕЛИ ИГРОКОВ
  // ============================================================
  function createModel(p) {
    const m = Models.buildCharacter(p.palette);
    m.position.copy(p.pos);
    m.rotation.y = p.yaw;
    m.userData.lastPos = p.pos.clone();
    G.scene.add(m);
    p.model = m;
  }

  function removeModel(p) {
    if (p.model) {
      G.scene.remove(p.model);
      p.model.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
      });
      p.model = null;
    }
  }

  function updateRemoteModel(p, dt) {
    if (!p.model) return;
    if (p.dead) {
      p.deathT += dt;
      const k = Math.min(1, p.deathT / 0.45);
      p.model.userData.parts.body.rotation.x = -Math.PI / 2.1 * k;
      p.model.position.y = p.pos.y + Math.max(0, 0.25 * (1 - k));
      if (p.deathT > 4.5) p.model.visible = false;
      return;
    }
    p.model.position.copy(p.pos);
    p.model.rotation.y = p.yaw;

    // анимация ног
    const moved = p.pos.distanceTo(p.lastPos);
    p.lastPos.copy(p.pos);
    const spd = moved / Math.max(dt, 0.001);
    p.walkPhase += Math.min(spd, 6) * dt * 2.2;
    const parts = p.model.userData.parts;
    const swing = Math.sin(p.walkPhase) * Math.min(0.55, spd * 0.12);

    // присед: ноги поджимаются, корпус опускается
    const crouch = p.crouchAmt || 0;
    const bob = Math.abs(Math.sin(p.walkPhase)) * Math.min(0.045, spd * 0.01);
    parts.legL.rotation.x = swing + crouch * 0.25;
    parts.legR.rotation.x = -swing + crouch * 0.25;
    if (parts.legL.scale) {
      parts.legL.scale.y = 1 - crouch * 0.38;
      parts.legR.scale.y = 1 - crouch * 0.38;
    }
    parts.body.position.y = bob - crouch * 0.36;

    // корпус наклоняется по прицелу и при приседе
    if (parts.upper) {
      parts.upper.position.y = 0.95 - crouch * 0.06;
      parts.upper.rotation.x = (p.pitch || 0) * 0.55 + crouch * 0.1;
    }

    if (parts.armL && parts.armR) {
      parts.armL.rotation.x = -0.34 - swing * 0.16;
      parts.armR.rotation.x = -0.42 + swing * 0.16;
    }

    // хвост живёт своей жизнью
    if (parts.tailSegs) {
      const t = G.time * 2.2 + p.walkPhase * 0.5;
      for (let i = 0; i < parts.tailSegs.length; i++) {
        const s = parts.tailSegs[i];
        s.rotation.z = Math.sin(t - i * 0.5) * (0.07 + i * 0.008);
        s.rotation.x = s.userData.baseX + Math.sin(t * 0.7 - i * 0.4) * 0.045;
      }
    }
  }

  // ============================================================
  //  БОТЫ
  // ============================================================
  function createBot(i) {
    const id = 'bot' + i;
    const p = makePlayer(id, BOT_NAMES[i % BOT_NAMES.length], false);
    p.isBot = true;
    p.palette = 1 + i;
    p.skill = 0.55 + Math.random() * 0.35;
    G.players.set(id, p);
    createModel(p);
    addScore(id, p.name, 0, 0);
    respawn(p);
    return p;
  }

  // ============================================================
  //  НАВИГАЦИОННАЯ СЕТКА ДЛЯ БОТОВ
  // ============================================================
  const NAV_CELL = 1.0, NAV_X0 = -29, NAV_Z0 = -29, NAV_W = 59, NAV_H = 59;
  let navGrid = null, navForMap = null;

  function navBuild() {
    if (navGrid && navForMap === World.mapId) return;
    navForMap = World.mapId;
    const g = new Uint8Array(NAV_W * NAV_H);
    const R = PLAYER_R + 0.06;
    const cols = World.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.ramp || c.bulletOnly) continue;
      if (c.y0 > 1.45 || c.y1 < STEP_HEIGHT) continue;   // низкое перешагиваем
      const x0 = Math.max(0, Math.floor((c.x0 - R - NAV_X0) / NAV_CELL));
      const x1 = Math.min(NAV_W - 1, Math.floor((c.x1 + R - NAV_X0) / NAV_CELL));
      const z0 = Math.max(0, Math.floor((c.z0 - R - NAV_Z0) / NAV_CELL));
      const z1 = Math.min(NAV_H - 1, Math.floor((c.z1 + R - NAV_Z0) / NAV_CELL));
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) g[z * NAV_W + x] = 1;
      }
    }
    navGrid = g;
  }

  function navIdx(x, z) {
    const gx = Math.floor((x - NAV_X0) / NAV_CELL);
    const gz = Math.floor((z - NAV_Z0) / NAV_CELL);
    if (gx < 0 || gx >= NAV_W || gz < 0 || gz >= NAV_H) return -1;
    return gz * NAV_W + gx;
  }

  function navFreeAt(x, z) {
    navBuild();
    const i = navIdx(x, z);
    return i >= 0 && navGrid[i] === 0;
  }

  function navNearestFree(x, z) {
    const i0 = navIdx(x, z);
    if (i0 < 0) return -1;
    if (!navGrid[i0]) return i0;
    const cx = i0 % NAV_W, cz = (i0 / NAV_W) | 0;
    for (let r = 1; r <= 4; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const nx = cx + dx, nz = cz + dz;
          if (nx < 0 || nx >= NAV_W || nz < 0 || nz >= NAV_H) continue;
          const ni = nz * NAV_W + nx;
          if (!navGrid[ni]) return ni;
        }
      }
    }
    return -1;
  }

  function navClear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.ceil(d / 0.35));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!navFreeAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false;
    }
    return true;
  }

  // A* по сетке. Возвращает массив точек {x,z} или null.
  function navFind(sx, sz, tx, tz) {
    navBuild();
    if (!navClear(sx, sz, tx, tz)) {
      // цель вне сетки — не страшно, идём по клеткам
    }
    let s = navNearestFree(sx, sz);
    let t = navNearestFree(tx, tz);
    if (s < 0 || t < 0) return null;
    if (s === t) return [{ x: tx, z: tz }];

    const n = NAV_W * NAV_H;
    const gScore = new Float32Array(n);
    for (let i = 0; i < n; i++) gScore[i] = Infinity;
    const came = new Int32Array(n);
    for (let i = 0; i < n; i++) came[i] = -1;
    const closed = new Uint8Array(n);
    const hx = t % NAV_W, hz = (t / NAV_W) | 0;
    const heur = function (i) {
      const x = i % NAV_W, z = (i / NAV_W) | 0;
      const dx = Math.abs(x - hx), dz = Math.abs(z - hz);
      return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz);
    };

    const heap = [];
    function hpush(f, i) {
      heap.push([f, i]);
      let k = heap.length - 1;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        const tmp = heap[p]; heap[p] = heap[k]; heap[k] = tmp;
        k = p;
      }
    }
    function hpop() {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          let l = k * 2 + 1, r = l + 1, m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          const tmp = heap[m]; heap[m] = heap[k]; heap[k] = tmp;
          k = m;
        }
      }
      return top;
    }

    gScore[s] = 0;
    hpush(heur(s), s);
    const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
                  [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
    let guard = 0;
    while (heap.length && guard++ < 4000) {
      const cur = hpop()[1];
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === t) break;
      const cx = cur % NAV_W, cz = (cur / NAV_W) | 0;
      for (let di = 0; di < 8; di++) {
        const d = dirs[di];
        const nx = cx + d[0], nz = cz + d[1];
        if (nx < 0 || nx >= NAV_W || nz < 0 || nz >= NAV_H) continue;
        const ni = nz * NAV_W + nx;
        if (navGrid[ni] || closed[ni]) continue;
        // по диагонали не срезаем углы
        if (d[0] && d[1] && (navGrid[cz * NAV_W + nx] || navGrid[nz * NAV_W + cx])) continue;
        const ng = gScore[cur] + d[2];
        if (ng < gScore[ni]) {
          gScore[ni] = ng;
          came[ni] = cur;
          hpush(ng + heur(ni), ni);
        }
      }
    }
    if (came[t] === -1) return null;
    const path = [];
    let cur = t;
    while (cur !== -1 && cur !== s) {
      path.push({
        x: NAV_X0 + ((cur % NAV_W) + 0.5) * NAV_CELL,
        z: NAV_Z0 + (((cur / NAV_W) | 0) + 0.5) * NAV_CELL
      });
      cur = came[cur];
    }
    path.reverse();
    if (!navGrid[t]) path.push({ x: tx, z: tz });

    // сглаживание: выбрасываем точки, до которых есть прямая
    if (path.length > 2) {
      const out = [path[0]];
      let i = 0;
      while (i < path.length - 1) {
        let j = path.length - 1;
        for (; j > i + 1; j--) {
          if (navClear(path[i].x, path[i].z, path[j].x, path[j].z)) break;
        }
        out.push(path[j]);
        i = j;
      }
      return out;
    }
    return path;
  }

  function botRepath(b, gx, gz) {
    if (b.pathGoal && G.time < (b.pathT || 0) &&
        Math.hypot(b.pathGoal.x - gx, b.pathGoal.z - gz) < 1.2) return;
    b.path = navFind(b.pos.x, b.pos.z, gx, gz);
    b.pathI = 0;
    b.pathGoal = { x: gx, z: gz };
    b.pathT = G.time + 1.3;
  }

  function botFollow(b, gx, gz, speed, dt) {
    botRepath(b, gx, gz);
    if (!b.path || !b.path.length) {
      // путь не нашёлся — идём напрямую, физика не даст пройти сквозь стену
      const sdx = gx - b.pos.x, sdz = gz - b.pos.z;
      const sd = Math.hypot(sdx, sdz) || 1;
      botDirect(b, sdx / sd * speed * 0.8, sdz / sd * speed * 0.8, dt);
      return;
    }
    let wp = b.path && b.path[b.pathI];
    let guard = 0;
    while (wp && Math.hypot(wp.x - b.pos.x, wp.z - b.pos.z) < 0.5 && guard++ < 8) {
      b.pathI++;
      wp = b.path[b.pathI];
    }
    if (!wp) {
      b.vel.x *= 0.86;
      b.vel.z *= 0.86;
      return;
    }
    const dx = wp.x - b.pos.x, dz = wp.z - b.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const k = Math.min(1, 9 * dt);
    b.vel.x += ((dx / d) * speed - b.vel.x) * k;
    b.vel.z += ((dz / d) * speed - b.vel.z) * k;
  }

  function botDirect(b, vx, vz, dt) {
    const k = Math.min(1, 10 * dt);
    b.vel.x += (vx - b.vel.x) * k;
    b.vel.z += (vz - b.vel.z) * k;
  }

  // ============================================================
  //  ДЕРЕВО ПОВЕДЕНИЯ БОТА (behavior3js)
  // ============================================================
  const B3 = window.b3;
  let botDt = 0.016;

  // цель бота с теми же ограничениями, что были в старом коде
  function botTarget(b) {
    const t = b.aimAt;
    if (!t || t.dead || t.pos.distanceTo(b.pos) > 40) return null;
    return t;
  }

  function btAction(name, fn) {
    return new (class extends B3.Action {
      constructor() { super({ name: name }); }
      tick(tick) { return fn(tick.target, tick) || B3.SUCCESS; }
    })();
  }

  function btCondition(name, fn) {
    return new (class extends B3.Condition {
      constructor() { super({ name: name }); }
      tick(tick) { return fn(tick.target, tick) ? B3.SUCCESS : B3.FAILURE; }
    })();
  }

  // --- действия дерева ---

  function actEnsureRetreat(b) {
    const t = botTarget(b);
    if (!t || b.retreat) return B3.SUCCESS;
    const ang = Math.atan2(b.pos.x - t.pos.x, b.pos.z - t.pos.z);
    let best = null, bd = -1;
    for (let k = 0; k < 10; k++) {
      const a = ang + (Math.random() - 0.5) * 1.8;
      const gx = b.pos.x + Math.sin(a) * 9;
      const gz = b.pos.z + Math.cos(a) * 9;
      if (gx > 27.5 || gx < -27.5 || gz > 27.5 || gz < -27.5) continue;
      if (!navFreeAt(gx, gz)) continue;
      const dd = Math.hypot(gx - t.pos.x, gz - t.pos.z);
      if (dd > bd) { bd = dd; best = { x: gx, z: gz }; }
    }
    b.retreat = best || { x: b.pos.x + Math.sin(ang) * 6, z: b.pos.z + Math.cos(ang) * 6 };
    b.retreatT = 2.4;
    return B3.SUCCESS;
  }

  function actRetreatMove(b) {
    if (!b.retreat) return B3.FAILURE;
    b.retreatT -= botDt;
    botFollow(b, b.retreat.x, b.retreat.z, 4.7, botDt);
    if (b.retreatT <= 0 || Math.hypot(b.retreat.x - b.pos.x, b.retreat.z - b.pos.z) < 1.8) b.retreat = null;
    return B3.SUCCESS;
  }

  function actCombatMove(b) {
    const t = botTarget(b);
    if (!t) return B3.FAILURE;
    const tD = t.pos.distanceTo(b.pos);
    if (tD > 13) {
      if (hasLOS(b, t)) {
        botDirect(b, (t.pos.x - b.pos.x) / tD * 4.6, (t.pos.z - b.pos.z) / tD * 4.6, botDt);
      } else {
        botFollow(b, t.pos.x, t.pos.z, 4.4, botDt);
      }
    } else if (!hasLOS(b, t) && tD > 4) {
      botFollow(b, t.pos.x, t.pos.z, 4.2, botDt);
    } else {
      // бой: стрейф и подход/отход
      b.strafeT -= botDt;
      if (b.strafeT <= 0) {
        b.strafeT = 0.45 + Math.random() * 0.9;
        b.strafe = Math.random() < 0.5 ? -1 : 1;
      }
      const dx = (t.pos.x - b.pos.x) / tD;
      const dz = (t.pos.z - b.pos.z) / tD;
      const px = -dz, pz = dx;
      const adv = tD > 8 ? 0.6 : (tD < 4.5 ? -0.7 : 0.1);
      botDirect(b, (px * b.strafe * 0.95 + dx * adv) * 4.2,
                   (pz * b.strafe * 0.95 + dz * adv) * 4.2, botDt);
    }
    return B3.SUCCESS;
  }

  function actAimShoot(b) {
    const t = botTarget(b);
    if (!t) return B3.FAILURE;
    const tD = t.pos.distanceTo(b.pos);

    const wantYaw = Math.atan2(-(t.pos.x - b.pos.x), -(t.pos.z - b.pos.z));
    let dy = wantYaw - b.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    const turn = (3.0 + b.skill * 3.0) * botDt;
    b.yaw += Math.max(-turn, Math.min(turn, dy));

    const wantPitch = Math.atan2(
      (t.pos.y + (t.crouch ? 0.82 : 1.16)) - (b.pos.y + 1.42),
      Math.max(0.1, tD)
    );
    b.pitch += (wantPitch - b.pitch) * Math.min(1, 8 * botDt);

    const aligned = Math.abs(dy) < 0.15;
    b.fireT -= botDt;
    if (!b.burst) b.burst = 0;
    if (aligned && b.reactT <= 0 && b.fireT <= 0) {
      if (b.burst <= 0) {
        b.burst = 3 + Math.floor(Math.random() * 3);
        b.fireT = 0.16 + Math.random() * 0.22;
      } else {
        botShoot(b, t, tD);
        b.burst--;
        b.fireT = 0.15;
        if (b.burst <= 0) b.fireT = 0.75 + Math.random() * 0.7;
      }
    }
    return B3.SUCCESS;
  }

  function actHuntMove(b) {
    botFollow(b, b.lastSeen.x, b.lastSeen.z, 4.5, botDt);
    if (Math.hypot(b.lastSeen.x - b.pos.x, b.lastSeen.z - b.pos.z) < 1.2) {
      b.lastSeen.t = -99;
      return B3.FAILURE;   // пришли — цель исчезла, дальше патруль
    }
    return B3.SUCCESS;
  }

  function actPickPatrol(b) {
    if (!b.waypoint || G.time > (b.wpT || 0) ||
        Math.hypot(b.waypoint.x - b.pos.x, b.waypoint.z - b.pos.z) < 1.6) {
      const base = (G.me && !G.me.dead) ? G.me.pos : null;
      let wp = null;
      for (let k = 0; k < 8; k++) {
        const bx = base ? base.x : (Math.random() - 0.5) * 40;
        const bz = base ? base.z : (Math.random() - 0.5) * 40;
        const gx = bx + (Math.random() - 0.5) * 22;
        const gz = bz + (Math.random() - 0.5) * 22;
        if (gx > 27 || gx < -27 || gz > 27 || gz < -27) continue;
        if (!navFreeAt(gx, gz)) continue;
        wp = { x: gx, z: gz };
        break;
      }
      if (!wp) {
        const s = World.spawns[Math.floor(Math.random() * World.spawns.length)];
        wp = { x: s.x, z: s.z };
      }
      b.waypoint = wp;
      b.wpT = G.time + 7;
    }
    return B3.SUCCESS;
  }

  function actPatrolMove(b) {
    if (!b.waypoint) return B3.FAILURE;
    botFollow(b, b.waypoint.x, b.waypoint.z, 3.4, botDt);
    return B3.SUCCESS;
  }

  // без цели смотрим по движению или оглядываемся
  function botLookIdle(b, dt) {
    const sp = Math.hypot(b.vel.x, b.vel.z);
    if (sp > 0.6) {
      const wantYaw = Math.atan2(-b.vel.x, -b.vel.z);
      let dy = wantYaw - b.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      b.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, dy));
    } else {
      b.yaw += Math.sin(G.time * 0.7 + b.skill * 20) * 0.6 * dt;
    }
    b.pitch += (Math.sin(G.time * 0.5 + b.skill * 9) * 0.16 - b.pitch) * Math.min(1, 2 * dt);
  }

  // Приоритет: отход → бой → поиск → патруль
  function makeBotTree() {
    const tree = new B3.BehaviorTree();
    tree.root = new B3.Priority({
      name: 'BotBrain',
      children: [
        new B3.Sequence({
          name: 'Retreat',
          children: [
            btCondition('HurtAndClose', function (b) {
              const t = botTarget(b);
              return !!(b.hp < 38 && t && b.pos.distanceTo(t.pos) < 10);
            }),
            btAction('EnsureRetreatPoint', actEnsureRetreat),
            btAction('RetreatMove', actRetreatMove),
            btAction('AimShoot', actAimShoot)
          ]
        }),
        new B3.Sequence({
          name: 'Fight',
          children: [
            btCondition('HasTarget', function (b) { return !!botTarget(b); }),
            btAction('CombatMove', actCombatMove),
            btAction('AimShoot', actAimShoot)
          ]
        }),
        new B3.Sequence({
          name: 'Hunt',
          children: [
            btCondition('SawEnemyRecently', function (b) { return G.time - b.lastSeen.t < 7; }),
            btAction('HuntMove', actHuntMove)
          ]
        }),
        new B3.Sequence({
          name: 'Patrol',
          children: [
            btAction('PickPatrolPoint', actPickPatrol),
            btAction('PatrolMove', actPatrolMove)
          ]
        })
      ]
    });
    return tree;
  }

  function updateBots(dt) {
    navBuild();
    botDt = dt;
    G.players.forEach(function (b) {
      if (!b.isBot) return;

      // модель бота живёт так же, как у сетевых игроков: ходьба, хвост, падение
      updateRemoteModel(b, dt);

      if (b.dead) {
        b.respawnT -= dt;
        if (b.respawnT <= 0) { respawn(b); }
        return;
      }

      if (!b.lastSeen) b.lastSeen = { x: b.pos.x, z: b.pos.z, t: -99 };
      if (b.reactT === undefined) b.reactT = 0;
      b.reactT = Math.max(0, b.reactT - dt);

      // поза: боты иногда приседают, чтобы бой выглядел живее
      b.crouchT = (b.crouchT || 0) - dt;
      if (b.crouchT <= 0) {
        const near = b.aimAt && !b.aimAt.dead;
        b.crouch = !b.crouch && !!near && Math.random() < 0.3;
        b.crouchT = b.crouch ? (0.9 + Math.random() * 0.9) : (2 + Math.random() * 2.5);
      }
      b.crouchAmt += ((b.crouch ? 1 : 0) - (b.crouchAmt || 0)) * Math.min(1, 10 * dt);

      // --- восприятие: ближайший видимый противник ---
      b.losT = (b.losT || 0) - dt;
      if (b.losT <= 0) {
        b.losT = 0.2;
        let best = null, bd = 1e9;
        G.players.forEach(function (o) {
          if (o === b || o.dead) return;
          const raw = o.pos.distanceTo(b.pos);
          if (raw > 34) return;
          // живого игрока боты выбирают охотнее, чем друг друга
          const score = raw * (o.isMe ? 0.78 : 1);
          if (score < bd && hasLOS(b, o)) { bd = score; best = o; }
        });
        if (best && best !== b.aimAt) b.reactT = 0.22 + Math.random() * 0.3;
        b.aimAt = best;
      }
      const target = botTarget(b);
      if (target) {
        b.lastSeen.x = target.pos.x;
        b.lastSeen.z = target.pos.z;
        b.lastSeen.t = G.time;
      }

      // --- решение дерева поведения ---
      if (!b.bt) {
        b.bt = makeBotTree();
        b.bb = new B3.Blackboard();
      }
      b.bt.tick(b, b.bb);
      if (!target) botLookIdle(b, dt);

      b.vel.y -= GRAVITY * dt;
      physics(b, dt);
      b.speed2d = Math.hypot(b.vel.x, b.vel.z);
    });
  }

  function hasLOS(a, b) {
    const ox = a.pos.x, oy = a.pos.y + 1.42, oz = a.pos.z;
    const dx = b.pos.x - ox, dy = (b.pos.y + 1.2) - oy, dz = b.pos.z - oz;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.2) return true;
    const hit = World.raycast(ox, oy, oz, dx / d, dy / d, dz / d, d - 0.7);
    return !hit;
  }

  function botShoot(b, target, dist) {
    const eye = new THREE.Vector3(b.pos.x, b.pos.y + 1.45, b.pos.z);
    const aimY = target.pos.y + (Math.random() < 0.12 ? 1.46 : 1.15);
    const dir = new THREE.Vector3(target.pos.x - eye.x, aimY - eye.y, target.pos.z - eye.z).normalize();
    const err = (1 - b.skill) * 0.12;
    dir.x += (Math.random() - .5) * err * 2;
    dir.y += (Math.random() - .5) * err * 1.4;
    dir.z += (Math.random() - .5) * err * 2;
    dir.normalize();

    const wh = World.raycast(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z, 60);
    const ph = raycastPlayers(eye, dir, wh ? wh.t : 60, b.id);
    const endT = (ph && (!wh || ph.t < wh.t)) ? ph.t : (wh ? wh.t : 60);
    const end = eye.clone().addScaledVector(dir, endT);

    spawnTracer(eye, end);
    // звук выстрела бота
    const distToMe = b.pos.distanceTo(G.me ? G.me.pos : end);
    Snd.shot('rifle', distToMe, panOf(b.pos), false);

    if (ph) {
      const w = { dmg: 5 + b.skill * 4, headMul: 2.0 };
      let dmg = w.dmg * Math.pow(0.99, Math.max(0, dist - 10));
      if (ph.head) dmg *= w.headMul;
      dmg = Math.round(dmg);
      if (ph.p.isMe) {
        damageLocal(dmg, ph.head, b.name, b.id, b.pos);
      } else {
        // бот против бота
        const t = ph.p;
        if (t.isBot && !t.dead) {
          t.hp -= dmg;
          if (t.hp <= 0) {
            t.hp = 0; t.dead = true; t.deathT = 0; t.respawnT = RESPAWN_TIME + 1;
            if (t.model) t.model.userData.parts.body.rotation.x = -Math.PI / 2.2;
            addScore(b.id, b.name, 1, 0);
            addScore(t.id, t.name, 0, 1);
            addKillFeed(b.name, t.name, 'ak', ph.head, false);
          }
        }
      }
    } else if (wh) {
      spawnImpact(wh, dir);
    }
  }

  function panOf(pos) {
    if (!G.camera) return 0;
    const d = new THREE.Vector3().subVectors(pos, G.camera.position).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(G.camera.quaternion);
    return Math.max(-1, Math.min(1, d.dot(right)));
  }

  // ============================================================
  //  СЕТЬ
  // ============================================================
  function ensureRemotePlayer(id, name) {
    let p = G.players.get(id);
    if (p) {
      if (name && p.name !== name) p.name = name;
      return p;
    }
    p = makePlayer(id, name || id, false);
    p.palette = hashPalette(id);
    p.pos.set(0, 0, 0);
    G.players.set(id, p);
    createModel(p);
    p.model.visible = false;
    addScore(id, p.name, 0, 0);
    return p;
  }

  function hashPalette(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
    return h % 4;
  }

  function removeRemotePlayer(id) {
    const p = G.players.get(id);
    if (!p) return;
    removeModel(p);
    G.players.delete(id);
  }

  function handleNetMessage(msg) {
    if (msg.t === 'map') {
      if (msg.m && World.list.indexOf(msg.m) >= 0) {
        if (msg.h) {
          // выбор хоста — принимаем
          G.roomMap = msg.m;
          updateLobbyMap();
          renderLobbyMapPick();
        } else if (Net.isHost && Net.isHost()) {
          // предложение от другого игрока: хост принимает и подтверждает
          setRoomMap(msg.m, true);
        }
      }
      return;
    }
    if (msg.t === 'match') {
      if (msg.m && World.list.indexOf(msg.m) >= 0) G.roomMap = msg.m;
      if (G.state !== 'play') startMatch(true);
      return;
    }
    if (msg.t === 'state') {
      const p = ensureRemotePlayer(msg.f, msg.n);
      if (typeof msg.k === 'number' && p.palette !== msg.k && G.state === 'play') {
        p.palette = msg.k;
        removeModel(p);
        createModel(p);
        p.model.visible = true;
      }
      p.target.x = msg.x; p.target.y = msg.y; p.target.z = msg.z;
      p.target.yaw = msg.yaw; p.target.pitch = msg.pitch || 0;
      p.target.crouch = !!msg.c;
      const wasDead = p.dead;
      p.dead = !!msg.d;
      p.lastSeen = G.time;
      if (!p._init) {
        p._init = true;
        p.pos.set(msg.x, msg.y, msg.z);
        p.yaw = msg.yaw;
        p.lastPos.copy(p.pos);
        if (p.model) p.model.position.copy(p.pos);
      }
      // игрок возродился: убираем позу трупа и возвращаем модель в стойку
      if (wasDead && !p.dead && p.model) {
        p.deathT = 0;
        p.model.visible = true;
        p.model.userData.parts.body.rotation.x = 0;
        p.model.userData.parts.body.position.y = 0;
        p.model.position.copy(p.pos);
        p.lastPos.copy(p.pos);
      }
      if (p.model && !p.model.visible && !p.dead) p.model.visible = true;
      return;
    }
    if (msg.t === 'shot') {
      const p = G.players.get(msg.f);
      if (!p) return;
      const o = msg.o ? new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2])
        : new THREE.Vector3(p.pos.x, p.pos.y + 1.5, p.pos.z);
      let end = null;
      if (msg.e) {
        end = new THREE.Vector3(msg.e[0], msg.e[1], msg.e[2]);
      } else if (msg.d) {
        const d = new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]).normalize();
        const wh = World.raycast(o.x, o.y, o.z, d.x, d.y, d.z, 130);
        end = wh ? new THREE.Vector3(wh.x, wh.y, wh.z) : o.clone().addScaledVector(d, 130);
      }
      if (!end) return;
      spawnTracer(o, end);
      const sndKind = msg.w === 'pistol' ? 'pistol' : msg.w === 'smg' ? 'smg'
        : msg.w === 'shotgun' ? 'shotgun' : 'rifle';
      Snd.shot(sndKind, p.pos.distanceTo(G.me.pos), panOf(p.pos), false);
      return;
    }
    if (msg.t === 'hit') {
      if (msg.to !== Net.id) return;
      const shooter = G.players.get(msg.f);
      damageLocal(msg.amount || 10, !!msg.head, msg.n || '?', msg.f, shooter ? shooter.pos : null);
      return;
    }
    if (msg.t === 'died') {
      const victim = G.players.get(msg.f);
      if (victim) {
        victim.dead = true;
        victim.deathT = 0;
        victim.respawnT = RESPAWN_TIME;
        if (victim.model) victim.model.userData.parts.body.rotation.x = -Math.PI / 2.2;
      }
      if (msg.byId && msg.byId !== 'undefined') addScore(msg.byId, msg.by || '?', 1, 0);
      addScore(msg.f, msg.n || '?', 0, 1);
      addKillFeed(msg.by || '?', msg.n || '?', msg.w || 'ak', !!msg.head, msg.byId === Net.id);
      if (msg.byId === Net.id) {
        showKillBanner(msg.head ? 'ХЕДШОТ' : 'ЛИКВИДАЦИЯ');
        Snd.killConfirmed();
        awardKillXp(!!msg.head);
        checkWin();
      }
      return;
    }
    if (msg.t === 'spawn') {
      const p = ensureRemotePlayer(msg.f, msg.n);
      p.dead = false;
      p.target.x = msg.x; p.target.y = msg.y; p.target.z = msg.z;
      if (p.model) { p.model.visible = true; p.model.userData.parts.body.rotation.x = 0; }
      return;
    }
    if (msg.t === 'chat') {
      addChat(msg.n || '?', msg.m || '');
      return;
    }
  }

  function onPeers(list) {
    if (G.state === 'lobby') {
      renderLobbyPlayers(list);
      if (list.length >= 2) maybeAutoStart();
    }
    // добавляем/убираем удалённых игроков
    const ids = new Set();
    list.forEach(function (p) { if (!p.me) ids.add(p.id); });
    G.players.forEach(function (p, id) {
      if (!p.isBot && !p.isMe && !ids.has(id)) removeRemotePlayer(id);
    });
  }

  function sendState() {
    if (G.mode !== 'online' || !Net.connected || !G.me) return;
    Net.send({
      t: 'state',
      x: +G.me.pos.x.toFixed(2), y: +G.me.pos.y.toFixed(2), z: +G.me.pos.z.toFixed(2),
      yaw: +G.me.yaw.toFixed(3), pitch: +G.me.pitch.toFixed(3),
      c: G.me.crouch ? 1 : 0, d: G.me.dead ? 1 : 0, k: G.me.palette | 0
    });
  }

  // ============================================================
  //  UI
  // ============================================================
  function updateAmmoHud() {
    const p = G.me;
    if (!p) return;
    const w = WEAPONS[p.weapon];
    const st = p.weapons[p.weapon];
    if (w.melee) {
      el.ammoVal.textContent = '∞';
      el.ammoRes.textContent = '';
      el.ammoVal.classList.remove('low');
    } else {
      el.ammoVal.textContent = st.ammo;
      el.ammoRes.textContent = '/ ' + st.reserve;
      el.ammoVal.classList.toggle('low', st.ammo <= Math.ceil(w.mag * 0.25));
    }
    el.weaponName.textContent = w.name;
  }

  function updateHud(dt) {
    const p = G.me;
    if (!p) return;

    // здоровье
    el.hpText.textContent = Math.max(0, Math.round(p.hp));
    drawHealthBar(p.hp);

    // индикация включённых режимов на сенсорных кнопках
    const aimBtn = $('btnAim');
    if (aimBtn) aimBtn.classList.toggle('on', !!input.aimToggle);
    const crouchBtn = $('btnCrouch');
    if (crouchBtn) crouchBtn.classList.toggle('on', !!(G.me && G.me.crouch));

    // прицел
    const w = currentWeapon();
    let spread = aiming() ? w.spreadAim : w.spreadHip;
    spread += (p.speed2d / 5.35) * w.moveSpread;
    if (!p.onGround) spread += 2.6;
    const px = 4 + spread * 3.2;
    el.crosshair.style.setProperty('--spread', px.toFixed(1) + 'px');

    // таймер
    if (G.matchActive) {
      const t = Math.max(0, G.matchTime);
      const m = Math.floor(t / 60), s = Math.floor(t % 60);
      el.timerVal.textContent = m + ':' + (s < 10 ? '0' : '') + s;
    }

    // сеть
    if (G.mode === 'online') {
      if (Net.connected) {
        el.netVal.textContent = 'СЕТЬ ' + Math.round(Net.rtt) + ' мс';
        el.netVal.className = 'net-ok';
      } else {
        el.netVal.textContent = 'НЕТ СВЯЗИ';
        el.netVal.className = 'net-bad';
      }
    } else {
      el.netVal.textContent = 'ТРЕНИРОВКА';
      el.netVal.className = 'net-wait';
    }
  }

  function drawHealthBar(hp) {
    const c = el.healthCanvas;
    const x = c.getContext('2d');
    const W = c.width, H = c.height;
    x.clearRect(0, 0, W, H);
    const w = 200, h = 16, ox = 20, oy = 18;

    // подложка
    x.fillStyle = 'rgba(8,10,12,.62)';
    x.beginPath();
    x.moveTo(ox - 6, oy);
    x.lineTo(ox + w + 6, oy);
    x.lineTo(ox + w, oy + h);
    x.lineTo(ox - 12, oy + h);
    x.closePath(); x.fill();

    // заполнение
    const k = Math.max(0, Math.min(1, hp / 100));
    const col = hp > 60 ? '#7fe0a0' : hp > 30 ? '#ffcc55' : '#ff5a45';
    x.fillStyle = col;
    x.globalAlpha = 0.95;
    x.fillRect(ox, oy + 3, (w - 4) * k, h - 6);
    x.globalAlpha = 1;

    // насечки
    x.strokeStyle = 'rgba(0,0,0,.45)';
    x.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      x.beginPath();
      x.moveTo(ox + (w / 10) * i, oy + 2);
      x.lineTo(ox + (w / 10) * i, oy + h - 2);
      x.stroke();
    }
    // рамка
    x.strokeStyle = 'rgba(255,255,255,.25)';
    x.lineWidth = 1.2;
    x.strokeRect(ox, oy + 3, w - 4, h - 6);
  }

  function drawRadar() {
    const c = el.radarCanvas;
    const x = c.getContext('2d');
    const S = c.width, half = S / 2;
    const scale = S / 66;
    x.clearRect(0, 0, S, S);

    x.save();
    x.beginPath();
    x.arc(half, half, half - 2, 0, 6.283);
    x.clip();

    x.fillStyle = 'rgba(18,22,26,.55)';
    x.fillRect(0, 0, S, S);

    // стены
    x.fillStyle = 'rgba(230,220,190,.18)';
    for (let i = 0; i < World.colliders.length; i++) {
      const cd = World.colliders[i];
      if (cd.y1 - cd.y0 < 1.2) continue;
      const w = (cd.x1 - cd.x0) * scale, h = (cd.z1 - cd.z0) * scale;
      if (w * h < 40) continue;
      x.fillRect(half + cd.x0 * scale, half + cd.z0 * scale, w, h);
    }

    if (G.me) {
      // игроки
      G.players.forEach(function (p) {
        if (p.isMe || p.dead) return;
        const dx = (p.pos.x - G.me.pos.x) * scale;
        const dz = (p.pos.z - G.me.pos.z) * scale;
        x.fillStyle = '#ff5a45';
        x.beginPath();
        x.arc(half + dx, half + dz, 3.2, 0, 6.283);
        x.fill();
      });

      // свой маркер
      x.save();
      x.translate(half, half);
      x.rotate(-G.me.yaw);
      x.fillStyle = '#7fe0a0';
      x.beginPath();
      x.moveTo(0, -5.5); x.lineTo(4, 4.5); x.lineTo(0, 2.5); x.lineTo(-4, 4.5);
      x.closePath(); x.fill();
      x.restore();
    }
    x.restore();

    // кольцо
    x.strokeStyle = 'rgba(255,255,255,.12)';
    x.lineWidth = 1;
    x.beginPath(); x.arc(half, half, half - 3, 0, 6.283); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.06)';
    x.beginPath(); x.arc(half, half, half * 0.55, 0, 6.283); x.stroke();
  }

  function addKillFeed(killer, victim, weapon, head, isMe) {
    const d = document.createElement('div');
    d.className = 'kf';
    const wn = weapon === 'pistol' ? 'ПМ' : 'АК';
    d.innerHTML = '<span class="' + (isMe ? 'kf-me' : '') + '">' + esc(killer) + '</span>' +
      '<span class="kf-w">' + wn + '</span>' +
      (head ? '<span class="kf-hs">HS</span>' : '') +
      '<span class="kf-v">' + esc(victim) + '</span>';
    el.killfeed.appendChild(d);
    setTimeout(function () {
      d.style.transition = 'opacity .4s';
      d.style.opacity = '0';
      setTimeout(function () { d.remove(); }, 420);
    }, 4200);
    while (el.killfeed.children.length > 5) el.killfeed.firstChild.remove();
  }

  function addChat(from, text) {
    const d = document.createElement('div');
    d.className = 'chat-line';
    d.innerHTML = '<b>' + esc(from) + ':</b> ' + esc(text);
    el.chatLog.appendChild(d);
    setTimeout(function () { d.remove(); }, 8000);
    while (el.chatLog.children.length > 4) el.chatLog.firstChild.remove();
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function awardKillXp(head) {
    const base = 100 + (head ? 50 : 0);
    Profile.addKill(head);
    G.matchKills = (G.matchKills || 0) + 1;
    G.matchXp = (G.matchXp || 0) + base;
    if (head) G.matchHeadshots = (G.matchHeadshots || 0) + 1;
    const res = Profile.addXp(base);
    showXpPop('+' + base + ' XP');
    if (res.leveled) {
      showKillBanner('УРОВЕНЬ ' + res.level);
      checkUnlocks(res.level);
      Snd.killConfirmed();
    }
  }

  function checkUnlocks(level) {
    const names = { smg: 'ПП-9 «ОСА»', shotgun: 'ТОЗ-97' };
    for (const id in names) {
      if (Profile.WEAPON_UNLOCK[id] === level) {
        setTimeout(function () { showKillBanner('ОТКРЫТО: ' + names[id]); }, 1200);
      }
    }
    Profile.SKINS.forEach(function (s) {
      if (s.level === level && s.id > 0) {
        setTimeout(function () { showKillBanner('СКИН: ' + s.name); }, 2400);
      }
    });
  }

  function showKillBanner(text) {
    const b = $('killBanner');
    b.textContent = text;
    b.classList.remove('hidden');
    clearTimeout(b._t);
    b._t = setTimeout(function () { b.classList.add('hidden'); }, 1100);
  }

  function flashDamage() {
    const f = $('damageFlash');
    f.style.opacity = '0.85';
    clearTimeout(f._t);
    f._t = setTimeout(function () { f.style.opacity = '0'; }, 90);
  }

  function showDeathScreen(byName, head) {
    $('deathTitle').textContent = head ? 'ХЕДШОТ' : 'ЛИКВИДИРОВАН';
    $('deathBy').textContent = 'ВАС УСТРАНИЛ: ' + byName.toUpperCase();
    $('deathScreen').classList.remove('hidden');
  }
  function hideDeathScreen() { $('deathScreen').classList.add('hidden'); }

  function addScore(id, name, k, d) {
    const s = G.scores.get(id) || { name: name, kills: 0, deaths: 0 };
    s.name = name || s.name;
    s.kills += k; s.deaths += d;
    G.scores.set(id, s);
    if (G.me && id === G.me.id) {
      el.scoreVal.textContent = s.kills;
      if (s.kills >= KILL_LIMIT) checkWin();
    }
  }

  function checkWin() {
    if (!G.matchActive) return;
    const me = G.scores.get(G.me.id);
    if (me && me.kills >= KILL_LIMIT) {
      setTimeout(function () { showSummary(true); }, 900);
    }
  }

  function renderLobbyPlayers(list) {
    const ul = $('playerList');
    ul.innerHTML = '';
    list.forEach(function (p) {
      const li = document.createElement('li');
      li.innerHTML = '<span class="pl-dot"></span><span>' + esc(p.name) + '</span>' +
        (p.host ? '<span class="pl-host">ХОСТ</span>' : '') +
        (p.me ? '<span class="pl-you">ВЫ</span>' : '');
      ul.appendChild(li);
    });
  }

  // ============================================================
  //  МАТЧ
  // ============================================================
  function startMatch(fromNet) {
    stopLobbyTicker();
    G.state = 'play';
    G.paused = false;
    G.matchActive = true;
    G.matchTime = MATCH_TIME;
    G.scores.clear();
    G.me.kills = 0;
    G.me.deaths = 0;
    G.players.forEach(function (p) { p.kills = 0; p.deaths = 0; });
    G.matchKills = 0;
    G.matchDeaths = 0;
    G.matchHeadshots = 0;
    G.matchXp = 0;
    G.me.primary = Profile.bestPrimary();
    G.me.weapon = G.me.primary;

    // карта: в онлайне детерминированно из кода комнаты, в тренировке — из выбора
    const mapId = pickMap();
    if (World.mapId !== mapId) {
      clearEffects();
      World.build(G.scene, mapId);
      applyTheme();
    }
    if (G.mode === 'practice') clearBots();
    hideScreens();
    $('hud').classList.remove('hidden');
    $('controls').classList.remove('hidden');
    el.scoreVal.textContent = '0';
    Snd.resume();
    Snd.ambient(true);

    if (G.mode === 'practice') {
      // 3 бота
      for (let i = 0; i < 3; i++) createBot(i);
      respawn(G.me);
    } else {
      if (!fromNet) Net.send({ t: 'match', m: pickMap() });
      // у сетевых игроков один и тот же список участников — стартуем по индексу,
      // чтобы никто не оказался в одной точке
      const roster = [];
      G.players.forEach(function (pl, id) {
        if (!pl.isBot) roster.push(id);
      });
      roster.sort();
      const myIdx = roster.indexOf(G.me.id);
      respawn(G.me, myIdx);
    }
    if (document.documentElement.requestFullscreen && isMobile()) {
      // не форсим fullscreen — многие браузеры блокируют
    }
    buildViewmodel();
    updateAmmoHud();
  }

  function endMatch() {
    G.matchActive = false;
    G.state = 'menu';
    G.quickMatch = false;
    G.searchDone = false;
    cancelAutoStart();
    stopLobbyTicker();
    clearTimeout(G._searchTimer);
    $('hud').classList.add('hidden');
    $('controls').classList.add('hidden');
    showScreen('menu');
    Snd.ambient(false);
    clearBots();
  }

  function clearBots() {
    G.players.forEach(function (p, id) {
      if (p.isBot) { removeModel(p); G.players.delete(id); }
    });
  }

  function hideScreens() {
    ['menu', 'lobby', 'pause', 'profile', 'summary', 'settings', 'tutorial'].forEach(function (id) {
      $(id).classList.add('hidden');
    });
  }
  function showScreen(id) {
    hideScreens();
    $(id).classList.remove('hidden');
  }

  // ============================================================
  //  ОСНОВНОЙ ЦИКЛ
  // ============================================================
  function update(dt) {
    G.time += dt;

    if (G.state === 'play' && !G.paused) {
      updateKeyboard();
      updateLocalPlayer(dt);
      updateWeapon(dt);
      updateBots(dt);

      // интерполяция удалённых
      G.players.forEach(function (p) {
        if (p.isMe || p.isBot) return;
        if (!p.model) return;
        const k = 1 - Math.exp(-13 * dt);
        p.pos.x += (p.target.x - p.pos.x) * k;
        p.pos.y += (p.target.y - p.pos.y) * k;
        p.pos.z += (p.target.z - p.pos.z) * k;
        let dy = p.target.yaw - p.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        p.yaw += dy * k;
        p.pitch += (p.target.pitch - p.pitch) * k;
        p.crouchAmt += ((p.target.crouch ? 1 : 0) - p.crouchAmt) * Math.min(1, 10 * dt);
        updateRemoteModel(p, dt);
      });

      // респавн
      if (G.me.dead) {
        G.me.respawnT -= dt;
        $('respawnIn').textContent = 'Возрождение через ' + Math.max(0, Math.ceil(G.me.respawnT));
        if (G.me.respawnT <= 0) respawn(G.me);
      }

      // таймер матча
      if (G.matchActive) {
        G.matchTime -= dt;
        if (G.matchTime <= 0) {
          const top = topScorer();
          showSummary(top.id === G.me.id && top.kills > 0);
        }
      }

      // сеть
      if (G.mode === 'online' && G.time - G.lastNetSend > 0.066) {
        G.lastNetSend = G.time;
        sendState();
      }

      // HUD
      if (G.time - G.lastHud > 0.08) {
        G.lastHud = G.time;
        updateHud(dt);
      }
      if (G.time - G.lastRadar > 0.12) {
        G.lastRadar = G.time;
        drawRadar();
      }
    }
  }

  function render() {
    const r = G.renderer;
    r.clear();
    r.render(G.scene, G.camera);
    r.clearDepth();
    if (G.weaponMesh && G.state === 'play' && !G.me.dead) {
      r.render(G.viewScene, G.viewCamera);
    }
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    if (!G.lastFrame) G.lastFrame = ts;
    let dt = (ts - G.lastFrame) / 1000;
    G.lastFrame = ts;
    if (dt > 0.06) dt = 0.06;

    if (G.state === 'play') update(dt);
    if (G.fpsAcc === undefined) { G.fpsAcc = 0; G.fpsN = 0; }
    G.fpsAcc += dt; G.fpsN++;
    if (G.fpsAcc > 0.5) {
      const fps = Math.round(G.fpsN / G.fpsAcc);
      if (el.fpsVal) el.fpsVal.textContent = fps;
      G.fpsAcc = 0; G.fpsN = 0;
    }
    if (G.state === 'play') updateEffects(dt);
    render();
  }

  // ============================================================
  //  ВВОД
  // ============================================================
  // ============================================================
  //  РАСКЛАДКА И РЕДАКТОР СЕНСОРНЫХ КНОПОК
  // ============================================================
  const CTL_KEY = 'shootncats.controls.v1';
  const CTL_IDS = ['fire', 'aim', 'reload', 'jump', 'crouch', 'switch'];
  const CTL_DEFAULT = {
    fire:   { x: 86, y: 79, s: 96 },
    aim:    { x: 66, y: 71, s: 62 },
    reload: { x: 68, y: 84, s: 54 },
    jump:   { x: 87, y: 64, s: 52 },
    crouch: { x: 68, y: 55, s: 50 },
    switch: { x: 46, y: 87, s: 64 }
  };
  let ctlLayout = null;
  let ctlSaved = null;
  let ctlEditing = false;
  let ctlSel = null;

  function ctlEl(id) {
    return $('btn' + id.charAt(0).toUpperCase() + id.slice(1));
  }

  function ctlDefaults() {
    const mn = Math.min(innerWidth, innerHeight);
    const k = Math.max(0.85, Math.min(1.5, mn / 430));
    const out = {};
    for (let i = 0; i < CTL_IDS.length; i++) {
      const id = CTL_IDS[i], d = CTL_DEFAULT[id];
      out[id] = { x: d.x, y: d.y, s: Math.round(d.s * k) };
    }
    return out;
  }

  function ctlRead() {
    try {
      const raw = localStorage.getItem(CTL_KEY);
      if (raw) {
        const o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          const out = {};
          for (let i = 0; i < CTL_IDS.length; i++) {
            const id = CTL_IDS[i];
            if (o[id] && isFinite(o[id].x) && isFinite(o[id].y) && isFinite(o[id].s)) {
              out[id] = { x: +o[id].x, y: +o[id].y, s: +o[id].s };
            }
          }
          if (Object.keys(out).length) return out;
        }
      }
    } catch (e) { }
    return null;
  }

  function ctlApply(layout) {
    if (!layout) return;
    for (let i = 0; i < CTL_IDS.length; i++) {
      const id = CTL_IDS[i], b = layout[id], el = ctlEl(id);
      if (!b || !el) continue;
      el.style.left = b.x + '%';
      el.style.top = b.y + '%';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.width = b.s + 'px';
      el.style.height = b.s + 'px';
      el.style.marginLeft = (-b.s / 2) + 'px';
      el.style.marginTop = (-b.s / 2) + 'px';
    }
  }

  function ctlSelect(id) {
    ctlSel = id;
    for (let i = 0; i < CTL_IDS.length; i++) {
      const el = ctlEl(CTL_IDS[i]);
      if (el) el.classList.toggle('sel', CTL_IDS[i] === id);
    }
  }

  function ctlOpen() {
    ctlSaved = ctlRead() || ctlDefaults();
    ctlLayout = JSON.parse(JSON.stringify(ctlSaved));
    ctlEditing = true;
    document.documentElement.classList.add('editing-controls');
    $('ctlEditor').classList.remove('hidden');
    const screens = document.querySelectorAll('.screen');
    for (let i = 0; i < screens.length; i++) screens[i].classList.add('hidden');
    $('controls').classList.remove('hidden');
    ctlApply(ctlLayout);
    ctlSelect('fire');
    Snd.ui();
  }

  function ctlClose(apply) {
    if (apply && ctlLayout) {
      ctlSaved = JSON.parse(JSON.stringify(ctlLayout));
      try { localStorage.setItem(CTL_KEY, JSON.stringify(ctlSaved)); } catch (e) { }
    }
    ctlEditing = false;
    document.documentElement.classList.remove('editing-controls');
    $('ctlEditor').classList.add('hidden');
    $('controls').classList.add('hidden');
    $('settings').classList.remove('hidden');
    ctlSelect(null);
    ctlApply(ctlSaved || ctlDefaults());
  }

  function ctlSize(delta) {
    if (!ctlEditing || !ctlSel || !ctlLayout) return;
    const b = ctlLayout[ctlSel];
    b.s = Math.max(10, Math.min(600, b.s + delta));
    ctlApply(ctlLayout);
  }

  function setupControlsEditor() {
    for (let i = 0; i < CTL_IDS.length; i++) {
      (function (id) {
        const el = ctlEl(id);
        if (!el) return;
        el.addEventListener('pointerdown', function (e) {
          if (!ctlEditing) return;
          e.preventDefault();
          e.stopPropagation();
          ctlSelect(id);
          const r = el.getBoundingClientRect();
          const offX = e.clientX - (r.left + r.width / 2);
          const offY = e.clientY - (r.top + r.height / 2);
          const move = function (ev) {
            const x = Math.max(3, Math.min(97, (ev.clientX - offX) / innerWidth * 100));
            const y = Math.max(4, Math.min(96, (ev.clientY - offY) / innerHeight * 100));
            ctlLayout[id].x = Math.round(x * 10) / 10;
            ctlLayout[id].y = Math.round(y * 10) / 10;
            ctlApply(ctlLayout);
          };
          const up = function () {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
          window.addEventListener('pointercancel', up);
        });
      })(CTL_IDS[i]);
    }
  }

  function setupInput() {
    const canvas = $('c');

    // ---------- клавиатура / мышь (десктоп) ----------
    const keys = {};
    window.addEventListener('keydown', function (e) {
      keys[e.code] = true;
      if (G.state !== 'play') return;
      if (e.code === 'KeyR') input.reload = true;
      if (e.code === 'KeyQ') input.switchW = true;
      if (e.code === 'Digit3' || e.code === 'KeyV') input.knife = true;
      if (e.code === 'Space') { input.jump = true; e.preventDefault(); }
      if (e.code === 'ControlLeft' || e.code === 'KeyC') input.crouch = true;
      if (e.code === 'Tab') e.preventDefault();
    });
    window.addEventListener('keyup', function (e) {
      keys[e.code] = false;
      if (e.code === 'ControlLeft' || e.code === 'KeyC') input.crouch = false;
    });

    window.addEventListener('blur', function () {
      for (const k in keys) delete keys[k];
      input.mz = 0; input.mx = 0; input.fire = false;
    });

    canvas.addEventListener('click', function () {
      if (G.state === 'play' && !isMobile() && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock();
      }
    });

    document.addEventListener('mousemove', function (e) {
      if (G.state !== 'play') return;
      if (document.pointerLockElement === canvas) {
        input.lookX += e.movementX;
        input.lookY += e.movementY;
      }
    });

    canvas.addEventListener('mousedown', function (e) {
      if (G.state !== 'play') return;
      if (e.button === 0) {
        input.fire = true;
        if (!document.pointerLockElement && !isMobile()) canvas.requestPointerLock();
      } else if (e.button === 2) {
        input.aimToggle = !input.aimToggle;
      }
    });
    window.addEventListener('mouseup', function (e) {
      if (e.button === 0) input.fire = false;
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // ---------- тач ----------
    const stickZone = $('stickZone');
    const stickBase = $('stickBase');
    const stickKnob = $('stickKnob');
    const lookZone = $('lookZone');
    let stickId = null, lookId = null, stickOrigin = { x: 0, y: 0 };

    stickZone.addEventListener('pointerdown', function (e) {
      if (G.state !== 'play') return;
      e.preventDefault();
      stickId = e.pointerId;
      const r = stickZone.getBoundingClientRect();
      stickOrigin.x = e.clientX - r.left;
      stickOrigin.y = e.clientY - r.top;
      stickBase.style.left = (stickOrigin.x - 59) + 'px';
      stickBase.style.bottom = (r.height - stickOrigin.y - 59) + 'px';
      stickBase.style.top = 'auto';
      stickBase.classList.add('active');
      stickZone.setPointerCapture(e.pointerId);
      input.touchMove = true;
    });

    stickZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== stickId) return;
      const r = stickZone.getBoundingClientRect();
      let dx = (e.clientX - r.left) - stickOrigin.x;
      let dy = (e.clientY - r.top) - stickOrigin.y;
      const len = Math.hypot(dx, dy);
      const max = 46;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      stickKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      input.mx = dx / max;
      input.mz = dy / max;
    });

    const endStick = function (e) {
      if (e.pointerId !== stickId) return;
      stickId = null;
      input.mx = 0; input.mz = 0;
      stickKnob.style.transform = '';
      stickBase.classList.remove('active');
      stickBase.style.left = ''; stickBase.style.bottom = ''; stickBase.style.top = '';
    };
    stickZone.addEventListener('pointerup', endStick);
    stickZone.addEventListener('pointercancel', endStick);

    // обзор + тап-выстрел
    let lookLast = { x: 0, y: 0 };
    let tapT = 0, tapMoved = 0, tapX = 0, tapY = 0;
    lookZone.addEventListener('pointerdown', function (e) {
      if (G.state !== 'play') return;
      e.preventDefault();
      lookId = e.pointerId;
      lookLast.x = e.clientX; lookLast.y = e.clientY;
      tapX = e.clientX; tapY = e.clientY;
      tapT = performance.now();
      tapMoved = 0;
      try { lookZone.setPointerCapture(e.pointerId); } catch (err) { }
    });
    lookZone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== lookId) return;
      const dx = e.clientX - lookLast.x;
      const dy = e.clientY - lookLast.y;
      lookLast.x = e.clientX; lookLast.y = e.clientY;
      input.lookX += dx;
      input.lookY += dy;
      tapMoved += Math.abs(dx) + Math.abs(dy);
    });
    const endLook = function (e) {
      if (e.pointerId !== lookId) return;
      lookId = null;
      const dt = performance.now() - tapT;
      if (dt < 200 && tapMoved < 16) tapFire();
    };
    lookZone.addEventListener('pointerup', endLook);
    lookZone.addEventListener('pointercancel', endLook);

    // кнопки
    function bindHold(id, on, off) {
      const b = $(id);
      b.addEventListener('pointerdown', function (e) {
        if (ctlEditing) return;
        e.preventDefault(); e.stopPropagation();
        b.classList.add('held');
        on();
      });
      const up = function (e) {
        b.classList.remove('held');
        if (off) off();
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    }

    bindHold('btnFire', function () { input.fire = true; }, function () { input.fire = false; });
    bindHold('btnAim', function () { input.aimToggle = !input.aimToggle; });
    bindHold('btnReload', function () { input.reload = true; });
    bindHold('btnJump', function () { input.jump = true; });
    bindHold('btnCrouch', function () { input.crouch = !input.crouch; });
    bindHold('btnSwitch', function () { input.switchW = true; });

    // обновление клавиш в update
    G.keys = keys;
  }

  function isTouchDevice() {
    if (navigator.maxTouchPoints > 0) return true;
    if ('ontouchstart' in window) return true;
    try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; }
  }

  // Сенсорный интерфейс включается по возможностям устройства, а не по ширине окна:
  // иначе на телефоне в альбомной ориентации (шире 900px) кнопки исчезали.
  function applyTouchUi() {
    const mode = G.controlsMode || 'auto';
    const on = mode === 'on' || (mode === 'auto' && isTouchDevice());
    G.controlsOn = on;
    document.documentElement.classList.toggle('touch', on);
    document.documentElement.classList.toggle('no-touch', !on);
    if (!on) $('controls').classList.add('hidden');
  }

  function isMobile() {
    return !!G.controlsOn;
  }

  function updateKeyboard() {
    const k = G.keys || {};
    let mx = 0, mz = 0;
    if (k['KeyW'] || k['ArrowUp']) mz -= 1;
    if (k['KeyS'] || k['ArrowDown']) mz += 1;
    if (k['KeyA'] || k['ArrowLeft']) mx -= 1;
    if (k['KeyD'] || k['ArrowRight']) mx += 1;
    if (!input.touchMove) {
      input.mx = mx;
      input.mz = mz;
    }
    input.shiftAim = !!(k['ShiftLeft'] || k['ShiftRight']);
  }

  // ============================================================
  //  МЕНЮ
  // ============================================================
  const STORE_KEY = 'dustyard.settings.v1';

  function loadSettings() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      if (s.name) $('nameInput').value = s.name;
      if (s.sens) { G.sens = s.sens; $('sensInput').value = s.sens; $('sensVal').textContent = (+s.sens).toFixed(2); }
      if (s.quality !== undefined) { G.quality = s.quality; $('qualInput').value = s.quality; }
      if (s.vol !== undefined) { G.vol = s.vol; $('volInput').value = s.vol; }
      if (s.fov) { G.fov = s.fov; $('fovInput').value = s.fov; }
      if (s.invert !== undefined) G.invertY = !!s.invert;
      if (s.ch) G.chColor = s.ch;
      if (s.controls) G.controlsMode = s.controls;
    } catch (e) { }
    syncSettingsUi();
  }
  function saveSettings() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        name: $('nameInput').value, sens: G.sens, quality: G.quality,
        vol: G.vol, fov: G.fov, invert: G.invertY, ch: G.chColor, controls: G.controlsMode || 'auto'
      }));
    } catch (e) { }
  }

  // транспорт один — Firebase Realtime Database; MQTT остаётся в коде как резерв
  function currentTransport() { return 'firebase'; }

  function selectTransport() {
    window.Net = window.NetFB || window.NetMQTT;
  }

  function syncSettingsUi() {
    if ($('volVal')) $('volVal').textContent = Math.round((G.vol === undefined ? 0.9 : G.vol) * 100) + '%';
    if ($('fovVal')) $('fovVal').textContent = (G.fov || 74) + '°';
    const inv = $('invertBtn');
    if (inv) inv.classList.toggle('on', !!G.invertY);
    const ch = G.chColor || '#eafff0';
    document.getElementById('crosshair').style.setProperty('--ch', ch);
    const chips = document.querySelectorAll('#chPick .chip');
    for (let i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('on', chips[i].getAttribute('data-ch') === ch);
    }

    // сенсорное управление
    const tm = G.controlsMode || 'auto';
    const tchips = document.querySelectorAll('#touchPick .chip');
    for (let i = 0; i < tchips.length; i++) {
      tchips[i].classList.toggle('on', tchips[i].getAttribute('data-tm') === tm);
    }
  }

  function applyFov() {
    const f = G.fov || 74;
    G.camera.fov = f;
    G.camera.updateProjectionMatrix();
  }

  const QUALITY = [
    { name: 'Низкая',  shadows: false, shadowSize: 512,  fogMul: 0.55, dust: false },
    { name: 'Средняя', shadows: true,  shadowSize: 1024, fogMul: 1.0,  dust: true },
    { name: 'Высокая', shadows: true,  shadowSize: 2048, fogMul: 1.25, dust: true }
  ];

  function applyQuality(q) {
    q = Math.max(0, Math.min(2, q | 0));
    G.quality = q;
    const cfg = QUALITY[q];
    const dpr = window.devicePixelRatio || 1;
    const pr = q === 0 ? 0.65
      : q === 1 ? Math.min(dpr, 1.25)
        : Math.min(Math.max(dpr, 1.5), 2);

    G.renderer.setPixelRatio(pr);
    G.renderer.setSize(window.innerWidth, window.innerHeight, false);

    G.renderer.shadowMap.enabled = cfg.shadows;
    G.sun.castShadow = cfg.shadows;
    G.sun.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
    if (G.sun.shadow.map) {
      G.sun.shadow.map.dispose();
      G.sun.shadow.map = null;
    }
    G.fogMul = cfg.fogMul;
    if (G.dust) G.dust.visible = cfg.dust;
    if (World.theme) applyTheme();

    G.scene.traverse(function (o) {
      if (o.isMesh && o.material) o.material.needsUpdate = true;
    });
    $('qualVal').textContent = cfg.name;
    if (G.viewScene) {
      G.viewScene.traverse(function (o) {
        if (o.isMesh && o.material) o.material.needsUpdate = true;
      });
    }
  }

  const MAP_NAMES = { yard: 'ПЫЛЬНЫЙ ДВОР', warehouse: 'СКЛАД', docks: 'НОЧНЫЕ ДОКИ' };

  function mapForRoom(room) {
    let h = 0;
    const s = String(room || '');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
    return World.list[h % World.list.length];
  }

  function pickMap() {
    if (G.mode === 'online') return G.roomMap || mapForRoom(Net.room);
    const m = Profile.data.map;
    if (m && m !== 'auto' && World.list.indexOf(m) >= 0) return m;
    return World.list[Math.floor(Math.random() * World.list.length)];
  }

  function renderMapPick() {
    const box = $('mapPick');
    if (!box) return;
    box.innerHTML = '';
    const cur = Profile.data.map || 'auto';
    const items = [{ id: 'auto', name: 'ЛЮБАЯ', sub: 'каждый матч' }];
    World.list.forEach(function (id) {
      items.push({ id: id, name: MAP_NAMES[id] || id, sub: 'арена' });
    });
    items.forEach(function (it) {
      const b = document.createElement('button');
      b.className = 'chip' + (cur === it.id ? ' on' : '');
      b.innerHTML = it.name + '<small>' + it.sub + '</small>';
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        Profile.setMap(it.id);
        renderMapPick();
      });
      box.appendChild(b);
    });
  }

  function updateLobbyMap() {
    const el = $('lobbyMap');
    if (!el) return;
    if (G.mode !== 'online') { el.textContent = '—'; return; }
    const room = Net.room || $('roomCode').textContent;
    const id = G.roomMap || mapForRoom(room);
    el.textContent = MAP_NAMES[id] || id;
  }

  function renderLobbyMapPick() {
    const box = $('lobbyMapPick');
    if (!box) return;
    box.innerHTML = '';
    World.list.forEach(function (id) {
      const b = document.createElement('button');
      b.className = 'chip' + (G.roomMap === id ? ' on' : '');
      b.textContent = MAP_NAMES[id] || id;
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        // выбрать может любой: хост подтвердит выбор и разошлёт остальным
        setRoomMap(id, true);
      });
      box.appendChild(b);
    });
  }

  function setRoomMap(id, broadcast) {
    if (World.list.indexOf(id) < 0) return;
    G.roomMap = id;
    Profile.setMap(id);
    updateLobbyMap();
    renderLobbyMapPick();
    if (broadcast && G.mode === 'online' && Net.connected) {
      const host = !!(Net.isHost && Net.isHost());
      Net.send({ t: 'map', m: id, h: host ? 1 : 0 });
    }
  }

  function randomRoom() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }

  function setupMenu() {
    const nameInput = $('nameInput');
    const roomInput = $('roomInput');

    $('btnPractice').addEventListener('click', function () {
      Snd.resume(); Snd.ui();
      G.mode = 'practice';
      G.me.name = (nameInput.value || 'КОТ').trim().slice(0, 12) || 'КОТ';
      saveSettings();
      startMatch(false);
    });

    $('btnQuick').addEventListener('click', function () {
      Snd.resume(); Snd.ui();
      G.me.name = (nameInput.value || 'КОТ').trim().slice(0, 12) || 'КОТ';
      saveSettings();
      quickMatch();
    });

    $('btnJoin').addEventListener('click', function () {
      const code = roomInput.value.trim().toUpperCase();
      if (code.length < 3) {
        roomInput.focus();
        return;
      }
      Snd.resume(); Snd.ui();
      G.mode = 'online';
      G.me.name = (nameInput.value || 'КОТ').trim().slice(0, 12) || 'КОТ';
      saveSettings();
      openLobby(code);
    });

    $('btnCopy').addEventListener('click', function () {
      const code = $('roomCode').textContent;
      const base = location.href.split('?')[0];
      const link = base + '?room=' + code;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(link).then(function () {
          $('btnCopy').textContent = 'СКОПИРОВАНО';
          setTimeout(function () { $('btnCopy').textContent = 'КОПИРОВАТЬ ССЫЛКУ'; }, 1600);
        }).catch(function () {
          $('btnCopy').textContent = 'КОД: ' + code;
        });
      } else {
        $('btnCopy').textContent = 'КОД: ' + code;
      }
    });

    $('btnStart').addEventListener('click', function () {
      Snd.ui();
      cancelAutoStart();
      startMatch(false);
    });

    $('btnLeave').addEventListener('click', function () {
      Snd.ui();
      cancelAutoStart();
      stopLobbyTicker();
      clearTimeout(G._searchTimer);
      G.quickMatch = false;
      G.searchDone = false;
      Net.stop();
      showScreen('menu');
      G.state = 'menu';
    });

    $('profileBar').addEventListener('click', function () {
      Snd.resume(); Snd.ui();
      renderProfileScreen();
      showScreen('profile');
    });

    $('btnProfileBack').addEventListener('click', function () {
      Snd.ui();
      showScreen('menu');
      renderProfileBar();
      renderWeaponPick();
    });

    $('btnAgain').addEventListener('click', function () {
      Snd.ui();
      startMatch(false);
    });

    $('btnToMenu').addEventListener('click', function () {
      Snd.ui();
      endMatch();
    });

    $('btnReconnect').addEventListener('click', function () {
      Snd.ui();
      const code = $('roomCode').textContent;
      Net.stop();
      openLobby(code);
    });

    $('btnResume').addEventListener('click', function () {
      Snd.ui();
      if (G.setPaused) G.setPaused(false); else G.paused = false;
    });

    $('btnQuit').addEventListener('click', function () {
      Snd.ui();
      G.paused = false;
      if (G.mode === 'online') Net.stop();
      endMatch();
    });

    $('sensInput').addEventListener('input', function (e) {
      G.sens = parseFloat(e.target.value);
      $('sensVal').textContent = G.sens.toFixed(2);
      saveSettings();
    });

    $('qualInput').addEventListener('input', function (e) {
      applyQuality(parseInt(e.target.value, 10));
      saveSettings();
    });

    $('volInput').addEventListener('input', function (e) {
      G.vol = parseFloat(e.target.value);
      Snd.setVolume(G.vol);
      syncSettingsUi();
      saveSettings();
    });

    $('fovInput').addEventListener('input', function (e) {
      G.fov = parseInt(e.target.value, 10);
      applyFov();
      syncSettingsUi();
      saveSettings();
    });

    $('invertBtn').addEventListener('click', function () {
      G.invertY = !G.invertY;
      syncSettingsUi();
      saveSettings();
      Snd.ui();
    });

    const chChips = document.querySelectorAll('#chPick .chip');
    for (let i = 0; i < chChips.length; i++) {
      chChips[i].addEventListener('click', function () {
        G.chColor = this.getAttribute('data-ch');
        syncSettingsUi();
        saveSettings();
        Snd.ui();
      });
    }

    const touchChips = document.querySelectorAll('#touchPick .chip');
    for (let i = 0; i < touchChips.length; i++) {
      touchChips[i].addEventListener('click', function () {
        G.controlsMode = this.getAttribute('data-tm');
        syncSettingsUi();
        saveSettings();
        applyTouchUi();
        Snd.ui();
      });
    }

    $('btnCtlEdit').addEventListener('click', function () { ctlOpen(); });
    $('ctlApply').addEventListener('click', function () { Snd.ui(); ctlClose(true); });
    $('ctlClose').addEventListener('click', function () { Snd.ui(); ctlClose(false); });
    $('ctlReset').addEventListener('click', function () {
      Snd.ui();
      ctlLayout = ctlDefaults();
      ctlApply(ctlLayout);
      ctlSelect('fire');
    });
    $('ctlSizeUp').addEventListener('click', function () { Snd.ui(); ctlSize(6); });
    $('ctlSizeDown').addEventListener('click', function () { Snd.ui(); ctlSize(-6); });

    $('btnSettings').addEventListener('click', function () {
      Snd.resume(); Snd.ui();
      syncSettingsUi();
      showScreen('settings');
    });

    $('btnSettingsBack').addEventListener('click', function () {
      Snd.ui();
      saveSettings();
      showScreen('menu');
      renderProfileBar();
    });

    $('btnTutorialOk').addEventListener('click', function () {
      Snd.ui();
      Profile.seenTutorial(true);
      $('tutorial').classList.add('hidden');
    });

    bindSlider($('sensInput'));
    bindSlider($('qualInput'));
    bindSlider($('volInput'));
    bindSlider($('fovInput'));

    // пауза: Esc, кнопка, двойной тап по радару
    function setPaused(v) {
      if (G.state !== 'play') return;
      G.paused = v;
      if (v) {
        $('pause').classList.remove('hidden');
        $('hud').classList.add('hidden');
        $('controls').classList.add('hidden');
        if (document.pointerLockElement) document.exitPointerLock();
        updatePauseStats();
      } else {
        $('pause').classList.add('hidden');
        $('hud').classList.remove('hidden');
        $('controls').classList.remove('hidden');
      }
    }
    G.setPaused = setPaused;

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Escape' && G.state === 'play') setPaused(!G.paused);
    });

    $('btnPause').addEventListener('click', function () {
      Snd.ui();
      setPaused(true);
    });

    $('radar').addEventListener('pointerdown', function () {
      if (G.state !== 'play') return;
      const now = performance.now();
      if (G._lastRadarTap && now - G._lastRadarTap < 320) setPaused(true);
      G._lastRadarTap = now;
    });
  }

  // Ползунки: своё перетаскивание — нативный drag на телефоне
  // блокируется из-за touch-action:none у body.
  function bindSlider(input) {
    let active = null;
    const apply = function (clientX) {
      const r = input.getBoundingClientRect();
      if (!r.width) return;
      let t = (clientX - r.left) / r.width;
      t = Math.max(0, Math.min(1, t));
      const min = parseFloat(input.min), max = parseFloat(input.max);
      const step = parseFloat(input.step) || 1;
      let v = min + t * (max - min);
      v = Math.round(v / step) * step;
      v = Math.max(min, Math.min(max, v));
      if (String(v) !== input.value) {
        input.value = String(v);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };
    input.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      active = e.pointerId;
      try { input.setPointerCapture(e.pointerId); } catch (err) { }
      apply(e.clientX);
    });
    input.addEventListener('pointermove', function (e) {
      if (e.pointerId !== active) return;
      e.preventDefault();
      apply(e.clientX);
    });
    const end = function (e) {
      if (e.pointerId !== active) return;
      active = null;
    };
    input.addEventListener('pointerup', end);
    input.addEventListener('pointercancel', end);
  }

  // ============================================================
  //  ПРОФИЛЬ, ОРУЖИЕ, ИТОГИ
  // ============================================================
  const WEAPON_LABELS = {
    ak: { name: 'АК-74', sub: 'автомат' },
    smg: { name: 'ПП-9 «ОСА»', sub: 'пистолет-пулемёт' },
    shotgun: { name: 'ТОЗ-97', sub: 'дробовик' }
  };

  function renderProfileBar() {
    const li = Profile.levelInfo();
    $('pbLevel').textContent = li.level;
    $('pbFill').style.width = Math.round(li.pct * 100) + '%';
    $('pbXp').textContent = li.inLevel + ' / ' + li.need;
  }

  function renderWeaponPick() {
    const box = $('weaponPick');
    if (!box) return;
    box.innerHTML = '';
    const cur = Profile.bestPrimary();
    Object.keys(WEAPON_LABELS).forEach(function (id) {
      const unlocked = Profile.isUnlocked(id);
      const b = document.createElement('button');
      b.className = 'chip' + (id === cur ? ' on' : '') + (unlocked ? '' : ' locked');
      b.innerHTML = WEAPON_LABELS[id].name +
        '<small>' + (unlocked ? WEAPON_LABELS[id].sub : 'уровень ' + Profile.unlockLevel(id)) + '</small>';
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        if (!Profile.isUnlocked(id)) {
          b.classList.remove('denied');
          void b.offsetWidth;
          b.classList.add('denied');
          return;
        }
        Profile.setPrimary(id);
        G.me.primary = id;
        renderWeaponPick();
      });
      box.appendChild(b);
    });
  }

  function renderSkinPick() {
    const box = $('skinPick');
    if (!box) return;
    box.innerHTML = '';
    Profile.SKINS.forEach(function (s) {
      const unlocked = Profile.isSkinUnlocked(s.id);
      const b = document.createElement('button');
      b.className = 'chip' + (Profile.data.skin === s.id ? ' on' : '') + (unlocked ? '' : ' locked');
      b.innerHTML = s.name + '<small>' + (unlocked ? 'открыт' : 'уровень ' + s.level) + '</small>';
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        if (!Profile.isSkinUnlocked(s.id)) {
          b.classList.remove('denied'); void b.offsetWidth; b.classList.add('denied');
          return;
        }
        Profile.setSkin(s.id);
        renderSkinPick();
        if (G.me && G.state === 'play') buildViewmodel();
      });
      box.appendChild(b);
    });
  }

  function renderCatPick() {
    const box = $('catPick');
    if (!box) return;
    box.innerHTML = '';
    Models.CATS.forEach(function (c, i) {
      const b = document.createElement('button');
      b.className = 'chip' + (Profile.data.cat === i ? ' on' : '');
      b.innerHTML = c.name + '<small>окрас</small>';
      b.style.color = '#' + ('000000' + c.accent.toString(16)).slice(-6);
      b.addEventListener('click', function () {
        Snd.resume(); Snd.ui();
        Profile.setCat(i);
        if (G.me) G.me.palette = i;
        renderCatPick();
        if (G.me && G.state === 'play') buildViewmodel();
      });
      box.appendChild(b);
    });
  }

  function renderProfileScreen() {
    const li = Profile.levelInfo();
    const d = Profile.data;
    $('profLevel').textContent = li.level;
    $('profFill').style.width = Math.round(li.pct * 100) + '%';
    $('profXp').textContent = li.inLevel + ' / ' + li.need + ' XP · всего ' + (d.xp || 0);
    $('profStats').innerHTML =
      '<div>УБИЙСТВА<b>' + (d.kills || 0) + '</b></div>' +
      '<div>СМЕРТИ<b>' + (d.deaths || 0) + '</b></div>' +
      '<div>K/D<b>' + Profile.kd().toFixed(2) + '</b></div>' +
      '<div>ХЕДШОТЫ<b>' + (d.headshots || 0) + '</b></div>' +
      '<div>МАТЧИ<b>' + (d.matches || 0) + '</b></div>' +
      '<div>ПОБЕДЫ<b>' + (d.wins || 0) + '</b></div>';
    renderSkinPick();
    renderCatPick();
  }

  function topScorer() {
    let id = null, kills = -1;
    G.scores.forEach(function (s, k) {
      if (s.kills > kills) { kills = s.kills; id = k; }
    });
    return { id: id, kills: Math.max(0, kills) };
  }

  function showSummary(won) {
    if (G.state === 'summary') return;
    const bonus = 200 + (won ? 150 : 0);
    const totalXp = (G.matchXp || 0) + bonus;
    Profile.addXp(bonus);
    Profile.addMatch(won, G.matchKills || 0);
    const li = Profile.levelInfo();

    $('sumTitle').textContent = won ? 'ПОБЕДА' : 'МАТЧ ЗАВЕРШЁН';
    $('sumStats').innerHTML =
      '<div>УБИЙСТВА<b>' + (G.matchKills || 0) + '</b></div>' +
      '<div>СМЕРТИ<b>' + (G.matchDeaths || 0) + '</b></div>' +
      '<div>ХЕДШОТЫ<b>' + (G.matchHeadshots || 0) + '</b></div>' +
      '<div>K/D<b>' + ((G.matchDeaths || 0) ? ((G.matchKills || 0) / G.matchDeaths).toFixed(2) : (G.matchKills || 0)) + '</b></div>';
    $('sumXp').textContent = '+' + totalXp + ' XP';
    $('sumFill').style.width = Math.round(li.pct * 100) + '%';
    $('sumLevel').textContent = 'УРОВЕНЬ ' + li.level + ' · ' + li.inLevel + ' / ' + li.need;

    stopLobbyTicker();
    cancelAutoStart();
    G.state = 'summary';
    G.matchActive = false;
    $('hud').classList.add('hidden');
    $('controls').classList.add('hidden');
    showScreen('summary');
    renderProfileBar();
    Snd.ambient(false);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function updatePauseStats() {
    let html = '';
    G.scores.forEach(function (s) {
      html += '<div>' + esc(s.name) + '<b>' + s.kills + ' / ' + s.deaths + '</b></div>';
    });
    $('pauseStats').innerHTML = html;
  }

  function setLobbyStatus(text, kind) {
    const s = $('lobbyStatus');
    if (!s) return;
    s.textContent = text;
    s.style.color = kind === 'bad' ? '#ff5a45' : kind === 'ok' ? '#54d18c' : kind === 'wait' ? '#ff9d2e' : '#8d9089';
  }

  // Лобби само обновляет статус: связь, подписка, число игроков.
  function startLobbyTicker() {
    stopLobbyTicker();
    G._lobbyTick = setInterval(function () {
      if (G.state !== 'lobby') { stopLobbyTicker(); return; }
      if (!Net.connected) { setLobbyStatus('Нет связи с брокером. Ждём переподключения…', 'bad'); return; }
      if (!Net.suback) { setLobbyStatus('Комната ' + Net.room + ' · брокер не подтверждает подписку…', 'bad'); return; }
      const n = Net.peers().length;
      renderLobbyMapPick();
      // хост раз в 3 с подтверждает карту комнаты — так её видят и опоздавшие
      if (Net.isHost && Net.isHost && Net.isHost()) {
        if (!G.roomMap) G.roomMap = mapForRoom(Net.room || 'ROOM');
        Net.send({ t: 'map', m: G.roomMap, h: 1 });
      }
      if (!G.searchDone) setLobbyStatus('Ищем свободную комнату…', 'wait');
      else if (n >= 2) setLobbyStatus('Комната ' + Net.room + ' · игроков: ' + n, 'ok');
      else setLobbyStatus('Комната ' + Net.room + ' · ждём игроков…', 'wait');
    }, 3000);
  }

  function stopLobbyTicker() {
    if (G._lobbyTick) { clearInterval(G._lobbyTick); G._lobbyTick = null; }
  }

  function lobbyHandlers() {
    Net.setHandlers({
      onMessage: handleNetMessage,
      onPeers: onPeers,
      onStatus: function (text, kind) {
        if (!G.searchDone) setLobbyStatus(text, kind);
      }
    });
  }

  function openLobby(code) {
    G.mode = 'online';
    G.state = 'lobby';
    G.quickMatch = false;
    G.searchDone = true;
    G.roomMap = null;
    cancelAutoStart();
    showScreen('lobby');
    $('lobbyTitle').textContent = 'ЛОББИ';
    $('roomCode').textContent = code;
    $('lobbyCountdown').classList.add('hidden');
    setLobbyStatus('Подключение к публичному брокеру…', 'wait');
    // хост задаёт карту по своему выбору, остальные принимают её
    if (Profile.data.map && Profile.data.map !== 'auto') G.roomMap = Profile.data.map;
    updateLobbyMap();
    renderLobbyMapPick();
    lobbyHandlers();
    Net.connect(code, G.me.name);
    startLobbyTicker();
  }

  // ---------- быстрый подбор матча ----------
  function quickMatch() {
    G.mode = 'online';
    G.state = 'lobby';
    G.quickMatch = true;
    G.searchDone = false;
    G.roomMap = (Profile.data.map && Profile.data.map !== 'auto') ? Profile.data.map : null;
    cancelAutoStart();
    showScreen('lobby');
    renderLobbyMapPick();
    $('lobbyTitle').textContent = 'ПОДБОР МАТЧА';
    $('roomCode').textContent = '···';
    $('playerList').innerHTML = '';
    $('lobbyCountdown').classList.add('hidden');
    setLobbyStatus('Ищем свободную комнату…', 'wait');
    lobbyHandlers();
    Net.connectRooms(QUICK_ROOMS, G.me.name);
    startLobbyTicker();
    G._searchStart = performance.now();
    clearTimeout(G._searchTimer);
    G._searchTimer = setTimeout(resolveSearch, 700);
  }

  function resolveSearch() {
    if (G.state !== 'lobby' || !G.quickMatch || G.searchDone) return;
    const dt = performance.now() - (G._searchStart || 0);

    // ждём подключение (с запасом на перебор брокеров), потом ~2 с на активность
    if (!Net.connected) {
      if (dt < 18000) {
        setLobbyStatus('Подключение к брокеру…', 'wait');
        G._searchTimer = setTimeout(resolveSearch, 500);
        return;
      }
      G.searchDone = true;
      Net.setRoom(QUICK_ROOMS[0]);
      $('roomCode').textContent = QUICK_ROOMS[0];
      $('lobbyTitle').textContent = 'ЛОББИ';
      setLobbyStatus('Брокер недоступен. Комната ' + QUICK_ROOMS[0] + ' — нажмите «СЕТЬ» или смените сеть.', 'bad');
      return;
    }
    if (dt < 2400) {
      setLobbyStatus('Ищем свободную комнату…', 'wait');
      G._searchTimer = setTimeout(resolveSearch, 300);
      return;
    }

    let best = QUICK_ROOMS[0], bestN = -1;
    QUICK_ROOMS.forEach(function (r) {
      const n = Net.activityFor(r);
      if (n > bestN) { bestN = n; best = r; }
    });
    G.searchDone = true;
    Net.setRoom(best);
    $('lobbyTitle').textContent = 'ЛОББИ';
    $('roomCode').textContent = best;
    updateLobbyMap();
    renderLobbyPlayers(Net.peers());
    if (!Net.suback) setLobbyStatus('Комната ' + best + ' · ждём подтверждения подписки…', 'wait');
    else if (bestN > 0) setLobbyStatus('Комната ' + best + ' · в ней уже играют', 'ok');
    else setLobbyStatus('Свободных матчей нет — вы создали комнату ' + best, 'wait');

    maybeAutoStart();
  }

  function maybeAutoStart() {
    if (!G.quickMatch || G.state !== 'lobby' || !G.searchDone) return;
    if (Net.peers().length < 2) return;
    if (G._autoT) return;
    let left = 5;
    const el = $('lobbyCountdown');
    el.classList.remove('hidden');
    const tick = function () {
      if (G.state !== 'lobby') { cancelAutoStart(); return; }
      if (left <= 0) {
        cancelAutoStart();
        startMatch(false);
        return;
      }
      el.textContent = 'СТАРТ ЧЕРЕЗ ' + left;
      left--;
    };
    tick();
    G._autoT = setInterval(tick, 1000);
  }

  function cancelAutoStart() {
    if (G._autoT) { clearInterval(G._autoT); G._autoT = null; }
    const el = $('lobbyCountdown');
    if (el) el.classList.add('hidden');
  }

  // ============================================================
  //  СТАРТ
  // ============================================================
  function boot() {
    el.hud = $('hud');
    el.crosshair = $('crosshair');
    el.killfeed = $('killfeed');
    el.chatLog = $('chatLog');
    el.ammoVal = $('ammoVal');
    el.ammoRes = $('ammoRes');
    el.weaponName = $('weaponName');
    el.hpText = $('hpText');
    el.healthCanvas = $('healthCanvas');
    el.radarCanvas = $('radarCanvas');
    el.timerVal = $('timerVal');
    el.scoreVal = $('scoreVal');
    el.netVal = $('netVal');
    el.fpsVal = $('fpsVal');

    try {
      initThree();
    } catch (e) {
      $('loadText').textContent = 'WebGL недоступен: ' + e.message;
      return;
    }

    $('loadText').textContent = 'СБОРКА КАРТЫ…';
    World.build(G.scene, Profile.data.map && Profile.data.map !== 'auto' ? Profile.data.map : 'yard');
    applyTheme();
    initEffects();

    // выбор онлайн-транспорта до создания игрока (id общий для вкладки)
    selectTransport(currentTransport());

    G.me = makePlayer(Net.id, 'КОТ', true);
    G.me.palette = Profile.data.cat | 0;
    G.me.pos.set(-24, 0, -23);
    G.me.yaw = 2.4;
    G.players.set(G.me.id, G.me);

    setupInput();
    setupMenu();
    loadSettings();
    applyTouchUi();
    ctlSaved = ctlRead();
    ctlLayout = ctlSaved || ctlDefaults();
    ctlApply(ctlLayout);
    setupControlsEditor();
    G.sens = parseFloat($('sensInput').value) || 1;
    const qv = parseInt($('qualInput').value, 10);
    applyQuality(isNaN(qv) ? 1 : qv);
    applyFov();
    Snd.setVolume(G.vol);
    syncSettingsUi();
    if (!Profile.data.seenTutorial) {
      $('tutorial').classList.remove('hidden');
    }

    const room = new URLSearchParams(location.search).get('room');
    if (room) {
      $('roomInput').value = room.toUpperCase();
    }

    $('loading').classList.add('hidden');
    G.state = 'menu';
    G.me.name = ($('nameInput').value || 'КОТ');
    renderProfileBar();
    renderWeaponPick();
    renderMapPick();

    requestAnimationFrame(loop);

    // прицел в меню — просто камера над картой
    G.camera.position.set(-18, 9, -18);
    G.camera.lookAt(2, 1.5, 6);
    G.menuCam = true;

    // лёгкая «прогулка» камеры по карте в меню
    let t = 0;
    setInterval(function () {
      if (G.state !== 'menu') return;
      t += 0.006;
      const r = 26;
      G.camera.position.set(Math.cos(t) * r, 10 + Math.sin(t * 0.7) * 2, Math.sin(t) * r);
      G.camera.lookAt(0, 2, 0);
    }, 40);

    // совместимость с «Перейти в бой» из ссылки
    if (room) {
      $('roomInput').value = room.toUpperCase();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  // ---- отладочные хуки (не влияют на игру) ----
  G._input = input;
  G._update = update;
  G._render = render;
  G._step = function (dt, n) {
    for (let i = 0; i < (n || 1); i++) update(dt || 0.016);
  };
  G._fireOnce = tapFire;
  G._applyTouchUi = applyTouchUi;
  G._spawnPoint = spawnPoint;
  G._setRoomMap = setRoomMap;
  G._pickMap = pickMap;
  G._netMessage = handleNetMessage;
  G._physics = physics;
  G._navFind = navFind;
  G._navFreeAt = navFreeAt;
  G._ctlOpen = ctlOpen;
  G._ctlLayout = function () { return ctlLayout; };
  G._raycastPlayers = raycastPlayers;
  G._raySphere = raySphere;
  G._buildViewmodel = buildViewmodel;
  G._damage = damageLocal;
  G._reload = startReload;
  G._switch = switchWeapon;
  G._renderFrame = function () {
    G.renderer.clear();
    G.renderer.render(G.scene, G.camera);
    G.renderer.clearDepth();
    if (G.weaponMesh && G.state === 'play' && !G.me.dead) {
      G.renderer.render(G.viewScene, G.viewCamera);
    }
  };

  // экспорт для отладки
  window.Game = G;
})();
