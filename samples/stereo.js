// 2.5D 立體相片：照片＋景深圖（暗＝近、亮＝遠），用 parallax occlusion 讓視角移動時有真實景深。
// makeStereo(THREE, {img, depth, width, height, relief}) → Mesh（PlaneGeometry，置中於原點，面向 +z）
function makeStereo(THREE, o) {
  const L = new THREE.TextureLoader();
  const map = L.load(o.img), dep = L.load(o.depth);
  [map, dep].forEach(t => { t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; });
  const W = o.width, H = o.height;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, dep: { value: dep }, camL: { value: new THREE.Vector3(0, 0, 10) }, size: { value: new THREE.Vector2(W, H) }, relief: { value: o.relief || W * .16 } },
    vertexShader: `varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D map,dep;uniform vec3 camL;uniform vec2 size;uniform float relief;varying vec2 vUv;varying vec3 vP;
void main(){vec3 V=normalize(camL-vP);vec2 P=V.xy/max(V.z,.35)*relief/size;
const int N=40;float ld=1./float(N);float cd=0.;vec2 duv=P*ld;vec2 uv=vUv;float D=texture2D(dep,uv).r;
for(int i=0;i<N;i++){if(cd>=D)break;uv-=duv;D=texture2D(dep,clamp(uv,0.,1.)).r;cd+=ld;}
vec2 pv=uv+duv;float a=D-cd;float b=texture2D(dep,clamp(pv,0.,1.)).r-cd+ld;float w=a/(a-b+1e-5);uv=clamp(mix(uv,pv,clamp(w,0.,1.)),0.,1.);
gl_FragColor=vec4(texture2D(map,uv).rgb,1.);}`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
  const inv = new THREE.Matrix4(), tmp = new THREE.Vector3();
  // 每格呼叫：把相機位置換到相片的本地座標
  m.userData.update = cam => { m.updateMatrixWorld(); inv.copy(m.matrixWorld).invert(); mat.uniforms.camL.value.copy(tmp.copy(cam.position).applyMatrix4(inv)); };
  // 不用真相機時（獨立頁）：直接給本地座標的觀看位置
  m.userData.setEye = (x, y, z) => mat.uniforms.camL.value.set(x, y, z);
  return m;
}
