// ============================================================
//  ПОСТОБРАБОТКА БЕЗ ВНЕШНИХ МОДУЛЕЙ
//  Работает на голом three.js: сцена рисуется в буфер, затем
//  полноэкранный проход добавляет bloom, виньетку и зерно.
//  На WebGL2 буфер сцены с MSAA, поэтому края остаются ровными.
//  Цветокоррекция настраивается под каждую карту через setStyle().
// ============================================================
window.PostFX = (function () {
  let renderer = null, scene = null, camera = null;
  let rtScene = null, rtA = null, rtB = null;
  let quadScene = null, quadCam = null, quad = null;
  let matGrade = null, matGradeFast = null, matBright = null, matBlur = null, matComp = null, matCompFast = null;
  let enabled = false, mode = 'off'; // off | grade | bloom
  let msaa = 0, bloomPasses = 2;
  let w = 1, h = 1, dpr = 1;

  // Цветовые схемы карт: тёплый закатный двор, холодный цех, неоновый порт
  const STYLES = {
    default: { shadow: [0.97, 0.99, 1.035], high: [1.04, 1.005, 0.95], sat: 1.09, contrast: 1.05, bloom: 0.5, streak: 0.18, vig: 1.0, grain: 0.024, threshold: 0.82 },
    yard: { shadow: [0.95, 0.99, 1.07], high: [1.075, 1.01, 0.92], sat: 1.12, contrast: 1.06, bloom: 0.52, streak: 0.16, vig: 1.0, grain: 0.022, threshold: 0.8 },
    warehouse: { shadow: [0.92, 1.0, 1.1], high: [1.0, 1.03, 1.07], sat: 1.05, contrast: 1.08, bloom: 0.58, streak: 0.3, vig: 1.02, grain: 0.026, threshold: 0.78 },
    docks: { shadow: [0.88, 0.98, 1.15], high: [1.09, 1.0, 1.0], sat: 1.17, contrast: 1.09, bloom: 0.74, streak: 0.55, vig: 1.06, grain: 0.03, threshold: 0.74 }
  };
  let style = STYLES.default;
  let styleName = 'default';

  const VERT = [
    'varying vec2 vUv;',
    'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
  ].join('\n');

  // общий кусок: перевод в sRGB и грейд (контраст, насыщенность, тонировка)
  const COMMON = [
    'uniform vec3 uShadowTint;',
    'uniform vec3 uHighTint;',
    'uniform float uSat;',
    'uniform float uContrast;',
    'vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }',
    'vec3 gradeColor(vec3 c){',
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    // сплит-тонировка: тени и света красятся независимо под настроение карты
    '  vec3 gain = mix(uShadowTint, uHighTint, smoothstep(0.12, 0.85, l));',
    '  c *= gain;',
    '  l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  c = mix(vec3(l), c, uSat);',
    // мягкая S-кривая вместо жёсткого контраста
    '  vec3 s = clamp(c, 0.0, 1.0);',
    '  s = s * s * (3.0 - 2.0 * s);',
    '  c = mix(c, s, 0.28);',
    '  c = (c - 0.5) * uContrast + 0.5;',
    '  return c;',
    '}'
  ].join('\n');

  const FRAG_GRADE = [
    'uniform sampler2D tDiffuse;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform float uVig;',
    'uniform float uGrain;',
    'varying vec2 vUv;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    COMMON,
    'void main(){',
    '  vec2 uv = vUv;',
    '  vec2 px = 1.0 / uRes;',
    '  vec2 d = uv - 0.5;',
    '  float r2 = dot(d, d);',
    // лёгкая хроматическая аберрация к краям
    '  float ca = 0.0018 * r2;',
    '  vec3 c;',
    '  c.r = texture2D(tDiffuse, uv + d * ca).r;',
    '  c.g = texture2D(tDiffuse, uv).g;',
    '  c.b = texture2D(tDiffuse, uv - d * ca).b;',
    // лёгкая резкость (unsharp): возвращает чёткость сжатому кадру
    '  vec3 n = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb',
    '         + texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;',
    '  c += (c - n * 0.25) * 0.22;',
    '  c = toSRGB(max(c, vec3(0.0)));',
    '  c = gradeColor(c);',
    // виньетка
    '  float vig = smoothstep(0.95, 0.25, r2 * uVig);',
    '  c *= mix(0.74, 1.0, vig);',
    // зерно: в светах слабее, в тенях заметнее; оно же служит дизерингом
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  float g = hash(uv * uRes + uTime) - 0.5;',
    '  c += g * max(uGrain, 1.0 / 255.0) * (1.0 - 0.55 * l);',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  // Android: тот же грейд, виньетка, зерно и резкость, но без трёх отсчётов
  // хроматической аберрации — на телефоне она почти не видна, зато это
  // 5 выборок текстуры на пиксель вместо 7 в полноэкранном проходе
  const FRAG_GRADE_FAST = [
    'uniform sampler2D tDiffuse;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform float uVig;',
    'uniform float uGrain;',
    'varying vec2 vUv;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    COMMON,
    'void main(){',
    '  vec2 uv = vUv;',
    '  vec2 px = 1.0 / uRes;',
    '  vec2 d = uv - 0.5;',
    '  float r2 = dot(d, d);',
    '  vec3 c = texture2D(tDiffuse, uv).rgb;',
    '  vec3 n = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb',
    '         + texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;',
    '  c += (c - n * 0.25) * 0.22;',
    '  c = toSRGB(max(c, vec3(0.0)));',
    '  c = gradeColor(c);',
    '  float vig = smoothstep(0.95, 0.25, r2 * uVig);',
    '  c *= mix(0.74, 1.0, vig);',
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  float g = hash(uv * uRes + uTime) - 0.5;',
    '  c += g * max(uGrain, 1.0 / 255.0) * (1.0 - 0.55 * l);',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  const FRAG_BRIGHT = [
    'uniform sampler2D tDiffuse;',
    'uniform float uThreshold;',
    'varying vec2 vUv;',
    'void main(){',
    '  vec3 c = texture2D(tDiffuse, vUv).rgb;',
    '  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));',
    '  float k = smoothstep(uThreshold, uThreshold + 0.32, l);',
    // насыщенные источники (вспышки, лампы) светятся сильнее серых стен
    '  float mx = max(c.r, max(c.g, c.b));',
    '  float sat = mx > 0.0001 ? (mx - min(c.r, min(c.g, c.b))) / mx : 0.0;',
    '  k *= 0.75 + 0.45 * sat;',
    '  gl_FragColor = vec4(c * k, 1.0);',
    '}'
  ].join('\n');

  const FRAG_BLUR = [
    'uniform sampler2D tDiffuse;',
    'uniform vec2 uDir;',
    'uniform vec2 uRes;',
    'uniform float uSpread;',
    'varying vec2 vUv;',
    'void main(){',
    '  vec2 px = uDir * uSpread / uRes;',
    '  vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;',
    '  sum += texture2D(tDiffuse, vUv + px * 1.3846).rgb * 0.316216;',
    '  sum += texture2D(tDiffuse, vUv - px * 1.3846).rgb * 0.316216;',
    '  sum += texture2D(tDiffuse, vUv + px * 3.2308).rgb * 0.070270;',
    '  sum += texture2D(tDiffuse, vUv - px * 3.2308).rgb * 0.070270;',
    '  gl_FragColor = vec4(sum, 1.0);',
    '}'
  ].join('\n');

  const FRAG_COMP = [
    'uniform sampler2D tDiffuse;',
    'uniform sampler2D tBloom;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform float uBloom;',
    'uniform float uStreak;',
    'uniform float uVig;',
    'uniform float uGrain;',
    'varying vec2 vUv;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    COMMON,
    'void main(){',
    '  vec2 uv = vUv;',
    '  vec2 px = 1.0 / uRes;',
    '  vec2 d = uv - 0.5;',
    '  float r2 = dot(d, d);',
    '  float ca = 0.0016 * r2;',
    '  vec3 c;',
    '  c.r = texture2D(tDiffuse, uv + d * ca).r;',
    '  c.g = texture2D(tDiffuse, uv).g;',
    '  c.b = texture2D(tDiffuse, uv - d * ca).b;',
    '  vec3 n = texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb',
    '         + texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb;',
    '  c += (c - n * 0.25) * 0.18;',
    '  vec3 bl = texture2D(tBloom, uv).rgb;',
    // горизонтальная анаморфная «растяжка» блика — киношный неоновый ореол
    '  vec3 st = vec3(0.0);',
    '  for (int i = 1; i <= 5; i++) {',
    '    float o = float(i) * 0.012;',
    '    float w = 1.0 - float(i) * 0.16;',
    '    st += texture2D(tBloom, uv + vec2(o, 0.0)).rgb * w;',
    '    st += texture2D(tBloom, uv - vec2(o, 0.0)).rgb * w;',
    '  }',
    '  st /= 4.8;',
    '  vec3 bloom = bl * uBloom + vec3(0.85, 0.92, 1.0) * st * uStreak;',
    '  c = max(c, vec3(0.0)) + bloom;',
    // мягкое плечо, чтобы яркие блики не выжигались в белый
    '  c = c * 1.28 / (1.0 + 0.28 * c);',
    '  c = toSRGB(c);',
    '  c = gradeColor(c);',
    '  float vig = smoothstep(0.95, 0.25, r2 * uVig);',
    '  c *= mix(0.76, 1.0, vig);',
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  float g = hash(uv * uRes + uTime) - 0.5;',
    '  c += g * max(uGrain, 1.0 / 255.0) * (1.0 - 0.55 * l);',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  // Android: bloom, тонировка и виньетка те же, но без хроматической
  // аберрации, резкости и длинной анаморфной растяжки: 8 выборок вместо 18
  // в полноэкранном проходе — на планшете это главная статья заливки Ultra
  const FRAG_COMP_FAST = [
    'uniform sampler2D tDiffuse;',
    'uniform sampler2D tBloom;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform float uBloom;',
    'uniform float uStreak;',
    'uniform float uVig;',
    'uniform float uGrain;',
    'varying vec2 vUv;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    COMMON,
    'void main(){',
    '  vec2 uv = vUv;',
    '  vec2 d = uv - 0.5;',
    '  float r2 = dot(d, d);',
    '  vec3 c = texture2D(tDiffuse, uv).rgb;',
    '  vec3 bl = texture2D(tBloom, uv).rgb;',
    // три пары отсчётов вместо пяти: ореол чуть короче, но направление и мягкость те же
    '  vec3 st = vec3(0.0);',
    '  for (int i = 1; i <= 3; i++) {',
    '    float o = float(i) * 0.018;',
    '    float w = 0.9 - float(i - 1) * 0.33;',
    '    st += texture2D(tBloom, uv + vec2(o, 0.0)).rgb * w;',
    '    st += texture2D(tBloom, uv - vec2(o, 0.0)).rgb * w;',
    '  }',
    '  st /= 3.16;',
    '  vec3 bloom = bl * uBloom + vec3(0.85, 0.92, 1.0) * st * uStreak;',
    '  c = max(c, vec3(0.0)) + bloom;',
    '  c = c * 1.28 / (1.0 + 0.28 * c);',
    '  c = toSRGB(c);',
    '  c = gradeColor(c);',
    '  float vig = smoothstep(0.95, 0.25, r2 * uVig);',
    '  c *= mix(0.76, 1.0, vig);',
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  float g = hash(uv * uRes + uTime) - 0.5;',
    '  c += g * max(uGrain, 1.0 / 255.0) * (1.0 - 0.55 * l);',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function makeTarget(pw, ph, depth, samples) {
    const t = new THREE.WebGLRenderTarget(Math.max(1, pw | 0), Math.max(1, ph | 0), {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: !!depth,
      stencilBuffer: false,
      samples: samples | 0
    });
    // буфер хранит уже тонированные sRGB-пиксели — как в канвасе
    if (THREE.SRGBColorSpace) t.texture.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeQuad(frag) {
    return new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: frag,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          tDiffuse: { value: null },
          tBloom: { value: null },
          uRes: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
          uVig: { value: 1.0 },
          uGrain: { value: 0.028 },
          uBloom: { value: 1.0 },
          uStreak: { value: 0.18 },
          uThreshold: { value: 0.82 },
          uSpread: { value: 1.0 },
          uDir: { value: new THREE.Vector2(1, 0) },
          uShadowTint: { value: new THREE.Vector3(0.97, 0.99, 1.035) },
          uHighTint: { value: new THREE.Vector3(1.04, 1.005, 0.95) },
          uSat: { value: 1.09 },
          uContrast: { value: 1.05 }
        }
      })
    );
  }

  function init(r, sc, cam) {
    renderer = r; scene = sc; camera = cam;
    quadScene = new THREE.Scene();
    quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    matGrade = makeQuad(FRAG_GRADE).material;
    matGradeFast = makeQuad(FRAG_GRADE_FAST).material;
    matBright = makeQuad(FRAG_BRIGHT).material;
    matBlur = makeQuad(FRAG_BLUR).material;
    matComp = makeQuad(FRAG_COMP).material;
    matCompFast = makeQuad(FRAG_COMP_FAST).material;

    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matGrade);
    quad.frustumCulled = false;
    quadScene.add(quad);

    setSize(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
  }

  function disposeTargets() {
    if (rtScene) { rtScene.dispose(); rtScene = null; }
    if (rtA) { rtA.dispose(); rtA = null; }
    if (rtB) { rtB.dispose(); rtB = null; }
  }

  function setSize(cssW, cssH, ratio) {
    if (!renderer) return;
    dpr = ratio || 1;
    w = Math.max(1, Math.round(cssW * dpr));
    h = Math.max(1, Math.round(cssH * dpr));
    disposeTargets();
    const gl2 = !!(renderer.capabilities && renderer.capabilities.isWebGL2);
    rtScene = makeTarget(w, h, true, gl2 ? msaa : 0);
    // на Android буферы bloom в 1/3 разрешения вместо 1/2: размытие и так
    // мягкое, а на планшете это ещё экономит проходы bright/blur
    const div = window.__IS_ANDROID__ ? 3 : 2;
    const hw = Math.max(1, Math.round(w / div));
    const hh = Math.max(1, Math.round(h / div));
    rtA = makeTarget(hw, hh, false, 0);
    rtB = makeTarget(hw, hh, false, 0);
    [matGrade, matGradeFast, matBright, matBlur, matComp, matCompFast].forEach(function (m) {
      if (m && m.uniforms.uRes) m.uniforms.uRes.value.set(w, h);
    });
    if (matBlur) matBlur.uniforms.uRes.value.set(hw, hh);
  }

  function setEnabled(on, kind, samples) {
    enabled = !!on;
    mode = kind || (on ? 'bloom' : 'off');
    msaa = samples === undefined ? (mode === 'bloom' ? 4 : mode === 'grade' ? 2 : 0) : (samples | 0);
    // второй проход размытия только при полноценном MSAA 4x (десктоп);
    // на слабых устройствах хватает одного — картинка почти та же, а кадров больше
    bloomPasses = msaa >= 4 ? 2 : 1;
  }

  // выбор цветового стиля под карту ("yard" | "warehouse" | "docks" | "default")
  function setStyle(name) {
    styleName = STYLES[name] ? name : 'default';
    style = STYLES[styleName];
    [matGrade, matGradeFast, matComp, matCompFast].forEach(function (m) {
      if (!m) return;
      m.uniforms.uShadowTint.value.fromArray(style.shadow);
      m.uniforms.uHighTint.value.fromArray(style.high);
      m.uniforms.uSat.value = style.sat;
      m.uniforms.uContrast.value = style.contrast;
    });
  }

  function pass(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target || null);
    renderer.clear();
    renderer.render(quadScene, quadCam);
  }

  function render(time) {
    const r = renderer;
    if (!enabled || !rtScene) return false;
    const t = time || 0;
    r.setRenderTarget(rtScene);
    r.clear();
    r.render(scene, camera);

    if (mode === 'bloom') {
      matBright.uniforms.tDiffuse.value = rtScene.texture;
      matBright.uniforms.uThreshold.value = style.threshold;
      pass(matBright, rtA);

      // размытие: на слабых устройствах один проход, на десктопе два
      // (широкий ореол + мягкая сердцевина)
      for (let i = 0; i < bloomPasses; i++) {
        matBlur.uniforms.tDiffuse.value = rtA.texture;
        matBlur.uniforms.uDir.value.set(1, 0);
        matBlur.uniforms.uSpread.value = i === 0 ? (bloomPasses === 1 ? 1.4 : 1.0) : 1.9;
        pass(matBlur, rtB);

        matBlur.uniforms.tDiffuse.value = rtB.texture;
        matBlur.uniforms.uDir.value.set(0, 1);
        matBlur.uniforms.uSpread.value = i === 0 ? (bloomPasses === 1 ? 1.4 : 1.0) : 1.9;
        pass(matBlur, rtA);
      }

      const cm = (window.__IS_ANDROID__ && matCompFast) ? matCompFast : matComp;
      cm.uniforms.tDiffuse.value = rtScene.texture;
      cm.uniforms.tBloom.value = rtA.texture;
      cm.uniforms.uBloom.value = style.bloom;
      cm.uniforms.uStreak.value = style.streak;
      cm.uniforms.uTime.value = t;
      cm.uniforms.uVig.value = style.vig;
      cm.uniforms.uGrain.value = style.grain;
      pass(cm, null);
    } else {
      const gm = (window.__IS_ANDROID__ && matGradeFast) ? matGradeFast : matGrade;
      gm.uniforms.tDiffuse.value = rtScene.texture;
      gm.uniforms.uTime.value = t;
      gm.uniforms.uVig.value = style.vig;
      gm.uniforms.uGrain.value = style.grain + 0.004;
      pass(gm, null);
    }
    r.setRenderTarget(null);
    return true;
  }

  return {
    init: init,
    setSize: setSize,
    setEnabled: setEnabled,
    setStyle: setStyle,
    render: render,
    get enabled() { return enabled; },
    get mode() { return mode; },
    get samples() { return msaa; },
    get style() { return styleName; }
  };
})();
