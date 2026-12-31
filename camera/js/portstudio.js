// 攝影棚：三盞燈、遮片、柔光（多次取樣平均）
const Studio = canvas => {
  const T = THREE, RAD = Math.PI / 180, DIST = 7, AIM = new T.Vector3(0, .06, .1);
  const R = new T.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'});
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.autoClear = true;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 30);
  cam.position.set(0, -.1, 7.6); cam.lookAt(0, -.1, 0); cam.updateMatrixWorld();
  // 模特兒：深度格點還原成立體曲面，正面一片、背面一片。照片座標 1024，每 300 像素是 1 單位（約 15 公分）
  const un = (k, A) => new A(Uint8Array.from(atob(HEAD[k]), c => c.charCodeAt(0)).buffer), N = HEAD.g, PX = 300, TOP = 1.56;
  const zf = un('z', Int16Array), zb = un('b', Int16Array), mk0 = un('m', Uint8Array);
  const sheet = (zz, step, flip) => {
    const n = N / step, id = new Int32Array((n + 1) ** 2).fill(-1), pos = [], uv = [], ix = [], at = (x, y) => (y * (N + 1) + x) * step;
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { if (!(mk0[at(x, y)] & 1)) continue;
      const u = x / n, v = y / n, z = zz[at(x, y)] / 16 / PX, k = (cam.position.z - z) / cam.position.z; id[y * (n + 1) + x] = pos.length / 3;
      pos.push((u - .5) * 1024 / PX * k, cam.position.y + (TOP - v * 1024 / PX - cam.position.y) * k, z); uv.push(u, 1 - v); }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = id[y * (n + 1) + x], b = id[y * (n + 1) + x + 1], c = id[(y + 1) * (n + 1) + x], d = id[(y + 1) * (n + 1) + x + 1]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; flip ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const waits = {}, tex = (k, srgb) => new Promise((ok, no) => { const t = new T.TextureLoader().load(HEAD[k], () => ok(), undefined, no); if (srgb) t.encoding = T.sRGBEncoding; t.anisotropy = 4; waits[k] = t; });
  const ready = Promise.all([tex('color', true), tex('normal'), tex('spec'), tex('alpha')]), seed = {value: 0};
  // 髮絲邊緣：每次取樣用不同的隨機門檻，平均後就是半透明
  const hairy = (o, back) => { const m = new T.MeshStandardMaterial({map: waits.color, roughnessMap: waits.spec, roughness: 1, metalness: 0, ...o});
    m.onBeforeCompile = s => { s.uniforms.uA = {value: waits.alpha}; s.uniforms.uSeed = seed;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uA;uniform float uSeed;float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z+uSeed);}')
        .replace('#include <map_fragment>', 'if(texture2D(uA,vUv).r<.03+.94*hs(gl_FragCoord.xy))discard;\n#include <map_fragment>\nvec3 pk=texture2D(roughnessMap,vUv).rgb;')
        .replace('#include <roughnessmap_fragment>', back ? 'float roughnessFactor=.7;' : 'float roughnessFactor=clamp(pk.r,.12,1.);')
        .replace('#include <aomap_fragment>', back ? '' : 'reflectedLight.indirectDiffuse*=pk.g;reflectedLight.directDiffuse*=mix(.7,1.,pk.g);reflectedLight.directSpecular*=pk.g*mix(vec3(.75),vec3(.62,.5,.42),pk.b);'); };
    m.customProgramCacheKey = () => 'h' + !!back; return m; };
  const bust = new T.Group(), dep = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, alphaMap: waits.alpha, alphaTest: .5, side: T.DoubleSide});
  const front = new T.Mesh(sheet(zf, 1), hairy({normalMap: waits.normal, normalMapType: T.ObjectSpaceNormalMap})), rear = new T.Mesh(sheet(zb, 2, true), hairy({}, true));
  for (const m of [front, rear]) { m.castShadow = m.receiveShadow = true; m.customDepthMaterial = dep; bust.add(m); } scene.add(bust);
  const amb = new T.HemisphereLight(0xffffff, 0x8a8580, 0); scene.add(amb);
  const L = {};
  for (const k of ['key', 'fill', 'rim']) { const l = new T.SpotLight(0xffffff, 0, 0, .36, .25, 0); l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 2.5; l.shadow.camera.far = 11; l.shadow.bias = -.0012; l.shadow.normalBias = .035; l.target.position.copy(AIM); scene.add(l, l.target); L[k] = l; }
  // 遮片：真的放在主光前方的紙卡，看不見但會投影
  const card = new T.MeshBasicMaterial({colorWrite: false, depthWrite: false, side: T.DoubleSide}), gobo = {};
  const mk = (name, list) => { const G = new T.Group(); for (const [geom, x, y, r] of list) { const m = new T.Mesh(geom, card); m.position.set(x, y, 0); m.rotation.z = r || 0; m.castShadow = true; G.add(m); } G.visible = false; scene.add(G); gobo[name] = G; };
  mk('blinds', [...Array(13)].map((_, i) => [new T.PlaneGeometry(5, .135), 0, (i - 6) * .27, .06]));
  const bar = (w, h) => new T.PlaneGeometry(w, h);
  mk('window', [[bar(.13, 4), .1, 0], [bar(4, .13), 0, .28], [bar(3, 5), -2.35, 0], [bar(3, 5), 2.5, 0], [bar(5, 2), 0, 2.15], [bar(5, 2), 0, -2.1]]);
  let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  mk('leaves', [...Array(150)].map(() => { const c = new T.CircleGeometry(.09 + rnd() * .13, 7); c.scale(1, .5, 1); return [c, (rnd() - .5) * 3.6, (rnd() - .5) * 3.8, rnd() * 6.3]; }));

  const quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(); quad.frustumCulled = false; qs.add(quad);
  const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const sh = (u, f) => new T.ShaderMaterial({uniforms: u, vertexShader: vs, fragmentShader: 'varying vec2 v;' + f, depthTest: false, depthWrite: false});
  const mix = sh({a: {value: null}, b: {value: null}, t: {value: 1}}, 'uniform sampler2D a,b;uniform float t;void main(){gl_FragColor=vec4(mix(texture2D(a,v).rgb,texture2D(b,v).rgb,t),1.);}');
  const out = sh({a: {value: null}}, 'uniform sampler2D a;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}void main(){vec3 c=texture2D(a,v).rgb;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)/170.,1.);}');
  const bgm = sh({c: {value: new T.Color()}, asp: {value: 1}}, 'uniform vec3 c;uniform float asp;void main(){vec2 p=(v-vec2(.5,.52))*vec2(asp,1.);gl_FragColor=vec4(c*mix(1.15,.42,smoothstep(0.,.85,length(p))),1.);}');
  const bgq = new T.Mesh(new T.PlaneGeometry(2, 2), bgm); bgq.frustumCulled = false; bgq.renderOrder = -1; bgq.castShadow = false; scene.add(bgq);
  const pass = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(qs, quadCam); };
  const rt = (w, h, type = T.HalfFloatType, d = false) => new T.WebGLRenderTarget(w, h, {type, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: d, stencilBuffer: false});
  const Buf = (w, h) => ({w, h, n: 0, s: rt(w, h, T.HalfFloatType, true), a: rt(w, h), b: rt(w, h), free() { this.s.dispose(); this.a.dispose(); this.b.dispose(); }});
  const hal = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };
  const dir = l => { const a = l.az * RAD, e = l.el * RAD; return new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };
  const up = new T.Vector3(0, 1, 0), alt = new T.Vector3(0, 0, 1);

  function sample(st, b) {
    const i = b.n + 1; let q = 0; seed.value = i * .618034 % 1;
    for (const k in L) { const l = L[k], s = st[k], D = dir(s); l.visible = !!s.on && s.int > 0; if (!l.visible) continue;
      const u = new T.Vector3().crossVectors(Math.abs(D.y) > .97 ? alt : up, D).normalize(), w = new T.Vector3().crossVectors(D, u);
      const r = Math.sqrt(hal(i, 2)) * (.02 + s.size * 2.6), t = (hal(i, 3) + q++ * .33) * 6.2832;
      l.position.copy(AIM).addScaledVector(D, DIST).addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r);
      l.color.set(s.col).convertSRGBToLinear(); l.intensity = s.int * 2; }
    const D = dir(st.key);
    for (const k in gobo) { const G = gobo[k]; G.visible = st.key.on && st.key.gobo === k; if (G.visible) { G.position.copy(AIM).addScaledVector(D, 2.4); G.lookAt(D.clone().multiplyScalar(20).add(AIM)); } }
    amb.intensity = st.amb * 1.5; bust.rotation.y = st.yaw * RAD;
    bgm.uniforms.c.value.set(st.bgc || '#ffffff').convertSRGBToLinear().multiplyScalar(st.bg * st.bg * 1.5 + .004); bgm.uniforms.asp.value = b.w / b.h;
    cam.aspect = b.w / b.h;  cam.setViewOffset(b.w, b.h, hal(i, 5) - .5, hal(i, 7) - .5, b.w, b.h); cam.updateProjectionMatrix();
    R.setRenderTarget(b.s); R.render(scene, cam);
    mix.uniforms.a.value = b.a.texture; mix.uniforms.b.value = b.s.texture; mix.uniforms.t.value = 1 / i; pass(mix, b.b); [b.a, b.b] = [b.b, b.a]; b.n = i;
  }
  let main;
  return {
    ready,
    size(w, h) { R.setPixelRatio(1); R.setSize(w, h, false); main && main.free(); main = Buf(w, h); },
    reset() { main.n = 0; }, get count() { return main.n; },
    draw(st, n) { for (let i = 0; i < n; i++) sample(st, main); out.uniforms.a.value = main.a.texture; pass(out, null); },
    shot(st, w, h, n) {
      const b = Buf(w, h), o = rt(w, h, T.UnsignedByteType); for (let i = 0; i < n; i++) sample(st, b); out.uniforms.a.value = b.a.texture; pass(out, o);
      const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(o, 0, 0, w, h, px); R.setRenderTarget(null); b.free(); o.dispose();
      const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
      for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
      x.putImageData(im, 0, 0); return c;
    }
  };
};
