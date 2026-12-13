// ============================================================
//  ПОСТОБРАБОТКА БЕЗ ВНЕШНИХ МОДУЛЕЙ
//  Работает на голом three.js: сцена рисуется в буфер, затем
//  полноэкранный проход добавляет bloom, виньетку и зерно.
// ============================================================
window.PostFX = (function () {
  let renderer = null, scene = null, camera = null;
  let rtScene = null, rtA = null, rtB = null;
  let quadScene = null, quadCam = null, quad = null;
  let matGrade = null, matBright = null, matBlur = null, matComp = null;
  let enabled = false, mode = 'off'; // off | grade | bloom
  let w = 1, h = 1, dpr = 1;

  const VERT = [
    'varying vec2 vUv;',
    'void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
  ].join('\n');

  const FRAG_GRADE = [
    'uniform sampler2D tDiffuse;',
    'uniform vec2 uRes;',
    'uniform float uTime;',
    'uniform float uVig;',
    'uniform float uGrain;',
    'varying vec2 vUv;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }',
    'void main(){',
    '  vec2 uv = vUv;',
    '  vec2 d = uv - 0.5;',
    '  float r2 = dot(d, d);',
    // лёгкая хроматическая аберрация к краям
    '  float ca = 0.0016 * r2;',
    '  vec3 c;',
    '  c.r = texture2D(tDiffuse, uv + d * ca).r;',
    '  c.g = texture2D(tDiffuse, uv).g;',
    '  c.b = texture2D(tDiffuse, uv - d * ca).b;',
    '  c = toSRGB(c);',
    // контраст и насыщенность
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  c = mix(vec3(l), c, 1.06);',
    '  c = (c - 0.5) * 1.05 + 0.5;',
    // виньетка
    '  float vig = smoothstep(0.95, 0.25, r2 * uVig);',
    '  c *= mix(0.72, 1.0, vig);',
    // зерно
    '  float n = hash(uv * uRes + uTime) - 0.5;',
    '  c += n * uGrain;',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  const FRAG_BRIGHT = [
    'uniform sampler2D tDiffuse;',
    'uniform float uThreshold;',
    'varying vec2 vUv;',
    'void main(){',
    '  vec3 c = texture2D(tDiffuse, vUv).rgb;',
    '  float l = max(c.r, max(c.g, c.b));',
    '  float k = smoothstep(uThreshold, uThreshold + 0.22, l);',
    '  gl_FragColor = vec4(c * k, 1.0);',
    '}'
  ].join('\n');

  const FRAG_BLUR = [
    'uniform sampler2D tDiffuse;',
    'uniform vec2 uDir;',
    'uniform vec2 uRes;',
    'varying vec2 vUv;',
    'void main(){',
    '  vec2 px = uDir / uRes;',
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
    'vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }',
    'void main(){',
    '  vec2 uv = vUv;',
    '  vec2 d = uv - 0.5;',
    '  float r2 = dot(d, d);',
    '  float ca = 0.0014 * r2;',
    '  vec3 c;',
    '  c.r = texture2D(tDiffuse, uv + d * ca).r;',
    '  c.g = texture2D(tDiffuse, uv).g;',
    '  c.b = texture2D(tDiffuse, uv - d * ca).b;',
    '  vec3 bl = texture2D(tBloom, uv).rgb;',
    '  c += bl * uBloom;',
    '  c = toSRGB(c);',
    '  float l = dot(c, vec3(0.299, 0.587, 0.114));',
    '  c = mix(vec3(l), c, 1.05);',
    '  c = (c - 0.5) * 1.04 + 0.5;',
    '  float vig = smoothstep(0.95, 0.25, r2 * uVig);',
    '  c *= mix(0.74, 1.0, vig);',
    '  float n = hash(uv * uRes + uTime) - 0.5;',
    '  c += n * uGrain;',
    '  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function makeTarget(pw, ph, depth) {
    const t = new THREE.WebGLRenderTarget(Math.max(1, pw | 0), Math.max(1, ph | 0), {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: !!depth,
      stencilBuffer: false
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
          uGrain: { value: 0.035 },
          uBloom: { value: 1.0 },
          uThreshold: { value: 0.72 },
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

  function setSize(cssW, cssH, ratio) {
    if (!renderer) return;
    dpr = ratio || 1;
    w = Math.max(1, Math.round(cssW * dpr));
    h = Math.max(1, Math.round(cssH * dpr));
    if (rtScene) rtScene.dispose();
    if (rtA) rtA.dispose();
    if (rtB) rtB.dispose();
    rtScene = makeTarget(w, h, true);
    const hw = Math.max(1, Math.round(w / 2));
    const hh = Math.max(1, Math.round(h / 2));
    rtA = makeTarget(hw, hh, false);
    rtB = makeTarget(hw, hh, false);
    [matGrade, matBright, matBlur, matComp].forEach(function (m) {
      if (m && m.uniforms.uRes) m.uniforms.uRes.value.set(w, h);
    });
  }

  function setEnabled(on, kind) {
    enabled = !!on;
    mode = kind || (on ? 'bloom' : 'off');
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
      pass(matBright, rtA);

      matBlur.uniforms.tDiffuse.value = rtA.texture;
      matBlur.uniforms.uDir.value.set(1, 0);
      pass(matBlur, rtB);

      matBlur.uniforms.tDiffuse.value = rtB.texture;
      matBlur.uniforms.uDir.value.set(0, 1);
      pass(matBlur, rtA);

      matComp.uniforms.tDiffuse.value = rtScene.texture;
      matComp.uniforms.tBloom.value = rtA.texture;
      matComp.uniforms.uBloom.value = 0.55;
      matComp.uniforms.uTime.value = t;
      matComp.uniforms.uVig.value = 1.0;
      matComp.uniforms.uGrain.value = 0.03;
      pass(matComp, null);
    } else {
      matGrade.uniforms.tDiffuse.value = rtScene.texture;
      matGrade.uniforms.uTime.value = t;
      matGrade.uniforms.uVig.value = 1.0;
      matGrade.uniforms.uGrain.value = 0.03;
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
    get mode() { return mode; }
  };
})();
