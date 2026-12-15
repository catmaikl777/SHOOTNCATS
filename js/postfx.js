// ============================================================
//  ПОСТОБРАБОТКА БЕЗ ВНЕШНИХ МОДУЛЕЙ
//  Работает на голом three.js: сцена рисуется в буфер, затем
//  полноэкранный проход добавляет bloom, виньетку и зерно.
//  На WebGL2 буфер сцены с MSAA, поэтому края остаются ровными.
// ============================================================
window.PostFX = (function () {
  let renderer = null, scene = null, camera = null;
  let rtScene = null, rtA = null, rtB = null;
  let quadScene = null, quadCam = null, quad = null;
  let matGrade = null, matBright = null, matBlur = null, matComp = null;
  let enabled = false, mode = 'off'; // off | grade | bloom
  let msaa = 0, bloomPasses = 2;
  let w = 1, h = 1, dpr = 1;

  const VERT = [
    'varying vec2 vUv;',
    'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
  ].join('\n');

  // общий кусок: перевод в sRGB и грейд (контраст, насыщенность, тонировка)
  const COMMON = [
    'vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }',
    'vec3 gradeColor(vec3 c){',
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    // сплит-тонировка: тени чуть холоднее, света — теплее
    '  vec3 gain = mix(vec3(0.97, 0.99, 1.035), vec3(1.04, 1.005, 0.95), smoothstep(0.12, 0.85, l));',
    '  c *= gain;',
    '  l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  c = mix(vec3(l), c, 1.09);',
    // мягкая S-кривая вместо жёсткого контраста
    '  vec3 s = c * c * (3.0 - 2.0 * clamp(c, 0.0, 1.0));',
    '  c = mix(c, s, 0.28);',
    '  c = (c - 0.5) * 1.05 + 0.5;',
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
    // зерно: в светах слабее, в тенях заметнее
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  float g = hash(uv * uRes + uTime) - 0.5;',
    '  c += g * uGrain * (1.0 - 0.55 * l);',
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
    '  c = max(c, vec3(0.0)) + bl * uBloom;',
    // мягкое плечо, чтобы яркие блики не выжигались в белый
    '  c = c * 1.28 / (1.0 + 0.28 * c);',
    '  c = toSRGB(c);',
    '  c = gradeColor(c);',
    '  float vig = smoothstep(0.95, 0.25, r2 * uVig);',
    '  c *= mix(0.76, 1.0, vig);',
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  float g = hash(uv * uRes + uTime) - 0.5;',
    '  c += g * uGrain * (1.0 - 0.55 * l);',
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
          uThreshold: { value: 0.82 },
          uSpread: { value: 1.0 },
          uDir: { value: new THREE.Vector2(1, 0) }
        }
      })
    );
  }

  function init(r, sc, cam) {
    renderer = r; scene = sc; camera = cam;
    quadScene = new THREE.Scene();
    quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    matGrade = makeQuad(FRAG_GRADE).material;
    matBright = makeQuad(FRAG_BRIGHT).material;
    matBlur = makeQuad(FRAG_BLUR).material;
    matComp = makeQuad(FRAG_COMP).material;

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
    const hw = Math.max(1, Math.round(w / 2));
    const hh = Math.max(1, Math.round(h / 2));
    rtA = makeTarget(hw, hh, false, 0);
    rtB = makeTarget(hw, hh, false, 0);
    [matGrade, matBright, matBlur, matComp].forEach(function (m) {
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
      matBright.uniforms.uThreshold.value = 0.82;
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

      matComp.uniforms.tDiffuse.value = rtScene.texture;
      matComp.uniforms.tBloom.value = rtA.texture;
      matComp.uniforms.uBloom.value = 0.5;
      matComp.uniforms.uTime.value = t;
      matComp.uniforms.uVig.value = 1.0;
      matComp.uniforms.uGrain.value = 0.024;
      pass(matComp, null);
    } else {
      matGrade.uniforms.tDiffuse.value = rtScene.texture;
      matGrade.uniforms.uTime.value = t;
      matGrade.uniforms.uVig.value = 1.0;
      matGrade.uniforms.uGrain.value = 0.028;
      pass(matGrade, null);
    }
    r.setRenderTarget(null);
    return true;
  }

  return {
    init: init,
    setSize: setSize,
    setEnabled: setEnabled,
    render: render,
    get enabled() { return enabled; },
    get mode() { return mode; },
    get samples() { return msaa; }
  };
})();
