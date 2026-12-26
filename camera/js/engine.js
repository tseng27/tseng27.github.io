/* 相機成像引擎：把實拍場景、人物、移動物體分層算圖，再依光圈、快門、ISO、白平衡與閃燈成像。
   單位是公尺。相機在 (0, camH, 0)，+z 是正前方，+x 是右邊。 */
(function(){
'use strict';
const SPAN = 130*Math.PI/180, LAT0 = 50*Math.PI/180, LAT1 = -55*Math.PI/180;
const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; precision highp int; in vec2 v; out vec4 o;
`;
const CAMGL = `
uniform vec4 cam;   // yaw, pitch, tan(half fov y), aspect
uniform float camH, roll;
vec3 rayDir(vec2 uv){ vec2 q = (uv*2.-1.)*vec2(cam.w,1.)*cam.z; float cr=cos(roll), sr=sin(roll); q = vec2(cr*q.x-sr*q.y, sr*q.x+cr*q.y);
  vec3 d = vec3(q,1.); float cp=cos(cam.y), sp=sin(cam.y); d = vec3(d.x, cp*d.y+sp*d.z, cp*d.z-sp*d.y); float cy=cos(cam.x), sy=sin(cam.x); return vec3(cy*d.x+sy*d.z, d.y, cy*d.z-sy*d.x); }
`;
const SUBGL = `
uniform sampler2D sC, sN, sZ; uniform vec4 sBox;  // width, top, bottom, cx
uniform vec3 sPos;                                 // x, on, distance
vec2 subUV(vec2 w){ return vec2((w.x - sPos.x)/sBox.x + sBox.w, (sBox.y - w.y)/(sBox.y - sBox.z)); }
float inBox(vec2 u){ return step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.); }
float subA(vec2 w, float lod){ vec2 u = subUV(w); vec2 e = exp2(lod)*1.5/vec2(textureSize(sN,0)); vec2 k = smoothstep(vec2(0.),e,u)*smoothstep(vec2(0.),vec2(e.x,1e-4),1.-u); return textureLod(sN,u,lod).b*k.x*k.y*sPos.y; }
float subH(vec2 w){ return (textureLod(sZ, clamp(subUV(w),0.,1.), 0.).r - .5)/2.8; }
`;
const LIGHTGL = `
#define NL 4
uniform int nL; uniform vec4 lP[NL];   // position, radius
uniform vec4 lC[NL];                   // colour * exposure at 1 m
uniform vec4 lA[NL];                   // aim point, beam cosine (-1 = open)
float beam(int i, vec3 P){ if(lA[i].w < -.5) return 1.; vec3 ax = normalize(lA[i].xyz - lP[i].xyz); float c = dot(ax, normalize(P - lP[i].xyz)); return smoothstep(lA[i].w, mix(lA[i].w,1.,.55), c); }
`;
const FS_BG = HEAD+CAMGL+SUBGL+LIGHTGL+`
uniform sampler2D tBg, tDep; uniform float gndK; uniform int kind; uniform float eA, eF, far, studioAmb, sunVis; uniform vec3 wall, sunD, ambE; uniform float wallZ; uniform vec4 crop; uniform sampler2D tW, tL; uniform vec4 wat; uniform int WN;  // 快門秒數、時間、週期、開關
vec3 dec(vec3 c){ vec3 y = pow(c, vec3(2.2)); return y/max(1.-y, .004); }
vec3 unfilm(vec3 c){ vec3 y = min(pow(c,vec3(2.2)),vec3(.975)); vec3 a = 2.51-2.43*y, b = .03-.59*y; return (-b+sqrt(b*b+4.*a*.14*y))/(2.*a)/.8; }
vec3 flashOn(vec3 P, vec3 N, vec3 alb, bool shadow){ vec3 s = vec3(0.);
  for(int i=0;i<nL;i++){ vec3 L = lP[i].xyz - P; float d2 = dot(L,L); vec3 l = L/sqrt(d2); float nl = max(dot(N,l),0.); if(nl<=0.) continue; float vis = 1.;
    if(shadow && sPos.y>.5){ float dz = lP[i].z - P.z; float k = (sPos.z - P.z)/dz; if(k>0. && k<1.){ vec3 q = P + L*k; float pen = lP[i].w*2.*k/(1.-k) ; float lod = log2(max(pen/(sBox.y-sBox.z)*float(textureSize(sN,0).y),1.)); vis = 1. - .94*subA(q.xy, min(lod,7.)); } }
    s += alb*lC[i].rgb*nl/d2*beam(i,P)*vis; } return s*eF; }
void main(){
  vec3 d = rayDir(v); vec3 C = vec3(0.,camH,0.);
  if(kind==1){ // studio: a seamless sweep, wall + curved foot + floor
    float R = 1.1; float tw = wallZ/max(d.z,1e-3), tf = d.y<0. ? -camH/d.y : 1e9; vec3 P, N;
    float t = min(tw, tf); P = C + d*t; N = tw<tf ? vec3(0.,0.,-1.) : vec3(0.,1.,0.);
    { vec2 c = vec2(R, wallZ-R); vec2 oo = vec2(camH, 0.)-c, dd = vec2(d.y,d.z); float a=dot(dd,dd), b=dot(oo,dd), cc=dot(oo,oo)-R*R; float q=b*b-a*cc; if(q>0.){ float t2=(-b+sqrt(q))/a; vec3 Q=C+d*t2; if(Q.y<R && Q.z>wallZ-R && t2>0.){ P=Q; t=t2; N=normalize(vec3(0.,R-Q.y,wallZ-R-Q.z)); } } }
    vec3 alb = wall; vec3 c = alb*studioAmb*eA*(.75+.25*N.y) + flashOn(P,N,alb,true);
    o = vec4(c, 1./max(P.z,.1)); return; }
  if(kind==2){ vec2 u = crop.xy + vec2(v.x,1.-v.y)*crop.zw; vec3 c = unfilm(texture(tBg,u).rgb); float iv = 1./far; o = vec4(c*eA, iv); return; }
  float lon = atan(d.x,d.z), lat = asin(d.y/length(d));
  vec2 u = vec2(lon/${SPAN.toFixed(6)}+.5, (${LAT0.toFixed(6)}-lat)/${(LAT0-LAT1).toFixed(6)});
  vec2 ux = dFdx(u), uy = dFdy(u); vec3 c = dec(textureGrad(tBg, u, ux, uy).rgb);
  if(wat.w>.5){ vec3 w = textureLod(tW,u,0.).rgb; float m = smoothstep(.12,.6,w.b); if(m>.002){  // 水：沿著水流方向把曝光時間內經過的亮度平均起來
      vec2 fl = (w.rg-.502)*2.*vec2(${(1/SPAN).toFixed(5)}, ${(1/(LAT0-LAT1)).toFixed(5)}); if(wat.w>1.5) fl *= 1.7; float tb = min(wat.x,wat.w>1.5?.55:.30), jit = fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec3 acc = vec3(0.); float aw = 1e-5;
      for(int k=0;k<2;k++){ float ph = fract(wat.y/wat.z+float(k)*.5), pw = 1.-abs(ph*2.-1.); pw = pw*pw+.001; for(int i=0;i<WN;i++){ float s = (ph-.5)*wat.z + tb*((float(i)+jit)/float(WN)-.5); vec2 q = u - fl*s; float g = (smoothstep(.05,.5,textureLod(tW,q,0.).b)+.002)*pw*(1.-smoothstep(.06,.16,abs(textureLod(tW,q,0.).g-w.g))); acc += dec(textureGrad(tBg,q,ux,uy).rgb)*g; aw += g; } }
      vec3 soft = dec(texture(tL,u).rgb); c = mix(c, mix(acc/aw, soft, smoothstep(wat.w>1.5?-2.2:-3.6, wat.w>1.5?2.:-.4,log2(max(wat.x,1e-5)))), m); } }
  float iz = texture(tDep, clamp(u,0.,1.)).r; iz *= iz; iz = max(iz, 1./far);
  vec3 P = C + d/max(d.z,.05)/iz;
  if(sPos.y>.5 && d.y < 0.){ // the person's shadow and contact shade on the ground
    vec3 G = C + d*(-camH/d.y); float gz = G.z*max(gndK,1.); if(abs(P.z-gz) < .35*gz){
      vec2 e = vec2((G.x-sPos.x)/.30, (G.z-sPos.z)/.17); c *= 1. - .62*exp(-dot(e,e)) - .22*exp(-dot(e,e)*.16);
      if(sunVis>0. && sunD.z*(sPos.z-G.z)>0.){ float k=(sPos.z-G.z)/sunD.z; vec3 q=G+sunD*k; c *= 1. - sunVis*subA(q.xy, 1.+k*1.2); } } }
  vec3 f = nL>0 ? flashOn(P, d.y<-.12 && P.y<.25 ? vec3(0.,1.,0.) : normalize(vec3(0.,.15,-1.)), min(c/ambE, vec3(.7)), false) : vec3(0.);
  o = vec4(c*eA + f, iz);
}`;
const FS_SUB = HEAD+CAMGL+SUBGL+LIGHTGL+`
uniform vec3 sh[9]; uniform vec3 sunD, sunE; uniform float eA, eF, bounce; uniform int K, STEPS, kind; uniform vec2 curtain; uniform vec4 crop; uniform sampler2D tBg; uniform float mineFill; uniform vec3 mineCol;
vec3 unfilm(vec3 c){ vec3 y = min(pow(c,vec3(2.2)),vec3(.975)); vec3 a = 2.51-2.43*y, b = .03-.59*y; return (-b+sqrt(b*b+4.*a*.14*y))/(2.*a)/.8; }
vec3 SH(vec3 n){ return max(vec3(0.), sh[0]*.282095+sh[1]*.488603*n.y+sh[2]*.488603*n.z+sh[3]*.488603*n.x+sh[4]*1.092548*n.x*n.y+sh[5]*1.092548*n.y*n.z+sh[6]*.315392*(3.*n.z*n.z-1.)+sh[7]*1.092548*n.x*n.z+sh[8]*.546274*(n.x*n.x-n.y*n.y)); }
float march(vec3 P, vec3 l, float jit){ if(l.z > .15) return 1.; float hit = 0.; float L = .20;
  for(int i=0;i<STEPS;i++){ float s = L*pow((float(i)+.4+jit*.6)/float(STEPS), 1.5)+.004; vec3 q = P + l*s; float dh = subH(q.xy) - (-q.z); if(subA(q.xy,0.)<.6) continue; hit = max(hit, smoothstep(.005+s*.02, .013+s*.09, dh)*smoothstep(.17,.10,dh)); }
  return 1.-hit; }
vec3 dif(vec3 n, vec3 l, float skin){ float d = dot(n,l); vec3 w = mix(vec3(.10), vec3(.17,.10,.08), skin); return pow(clamp((d+w)/(1.+w),0.,1.), mix(vec3(1.),vec3(1.4),skin)); }
void main(){
  if(kind==2){ vec2 u = crop.xy + vec2(v.x,1.-v.y)*crop.zw; float a = smoothstep(.25,.75,texture(sN,u).b); vec3 c = unfilm(texture(tBg,u).rgb); vec3 y = c; vec2 g=(u-vec2(.5,.35)); 
    o = vec4((c*eA + y*mineFill*mineCol*(1.-.8*dot(g,g)))*a, a); return; }
  vec3 d = rayDir(v); vec3 C = vec3(0.,camH,0.); vec3 W = C + d*(sPos.z/max(d.z,.05)); vec2 u = subUV(W.xy);
  vec3 nt = texture(sN,u).rgb; float a = nt.b*inBox(u)*sPos.y; a = smoothstep(.04,.97,a); if(a<.002){ o=vec4(0.); return; }
  vec2 nxy = nt.rg*2.-1.;
  float l2 = min(dot(nxy,nxy),.985); vec3 n = vec3(nxy, -sqrt(1.-l2)); vec3 zz = texture(sZ,u).rgb; float skin = zz.b; { vec2 m2 = nxy*mix(1.,1.2,skin); float q2 = length(m2); if(q2>.97) m2 *= .97/q2; n = vec3(m2, -sqrt(1.-min(dot(m2,m2),.985))); } float inn = smoothstep(.02,.34,zz.g); float h = (zz.r-.5)/2.8;
  vec3 alb = pow(texture(sC,u).rgb, vec3(2.2))*.92; vec3 P = vec3(W.xy, -h);
  vec3 V = -normalize(d); float edge = pow(1.-zz.g,7.)*(.5+.5*(1.-abs(n.z))); float gl = mix(14.,30.,skin), ks = mix(.035,.11,skin);
  float ao = mix(.80,1.,smoothstep(-.02,.03, subH(W.xy) - .25*(subH(W.xy+vec2(.03,0.))+subH(W.xy-vec2(.03,0.))+subH(W.xy+vec2(0.,.03))+subH(W.xy-vec2(0.,.03)))+.015));
  vec3 c = alb*SH(normalize(mix(n,vec3(0.,0.,-1.),.3)))*ao*eA;
  if(sunE.r>0.){ float vis = march(P,sunD,.5); float back = smoothstep(0.,.5,sunD.z); float r = edge*back*clamp(.55+dot(n.xy,normalize(sunD.xy+1e-4)),0.,1.);
    c += (alb*dif(n,sunD,skin)*vis*(1.-back*.6) + (alb*.55+.04)*r*.55 + alb*back*(1.-a)*1.6)*sunE*eA; }
  vec3 f = vec3(0.); vec3 PW = vec3(W.xy, sPos.z - h);
  for(int i=0;i<nL;i++){ vec3 c0 = lP[i].xyz - PW; vec3 ax = normalize(c0); vec3 tx = normalize(cross(ax, vec3(.01,1.,.02))), ty = cross(tx,ax); vec3 acc = vec3(0.); float sp = 0.;
    for(int k=0;k<K;k++){ float fk=float(k); float rr = sqrt((fk+.5)/float(K))*lP[i].w, an = fk*2.39996+.7; vec3 L = c0 + tx*cos(an)*rr + ty*sin(an)*rr; float dd = dot(L,L); vec3 l = L/sqrt(dd);
      float vis = mix(1., march(P,l,fract(fk*.618)), inn); acc += dif(n,l,skin)*vis/dd*(1.-.95*smoothstep(0.,.4,l.z)); vec3 hv = normalize(l+V); sp += pow(max(dot(n,hv),0.),gl)*(gl+8.)/25.*vis/dd*step(0.,dot(n,l)); }
    float back = smoothstep(0.,.45,ax.z); sp *= mix(1.,edge,back); float r = edge*back*clamp(.35+dot(n.xy,normalize(ax.xy+1e-4)),0.,1.)/dot(c0,c0);
    f += (alb*acc/float(K) + ks*sp/float(K) + alb*bounce*(1.-.75*back)/dot(c0,c0) + (alb*.7+.05)*r*1.1 + alb*back*(1.-a)*1.4/dot(c0,c0))*lC[i].rgb*beam(i,PW); }
  float cu = 1.; if(curtain.x>0.) cu = smoothstep(curtain.x-.02,curtain.x+.02, curtain.y>0. ? v.y : 1.-v.y);
  o = vec4((c + f*eF*cu)*a, a);
}`;
const FS_DOF = HEAD+CAMGL+SUBGL+`
uniform sampler2D tS; uniform vec2 res; uniform float cocK, S, layD, maxC, blades; uniform int N, mode; // mode 0 background, 1 person, 2 moving layer
float cocI(float iz){ return min(maxC, cocK*abs(1.-S*iz)); }
void main(){
  vec4 c0 = textureLod(tS,v,0.); float c;
  if(mode==0) c = cocI(c0.a); else if(mode==1){ vec3 d = rayDir(v); vec2 W = (vec3(0.,camH,0.) + d*(sPos.z/max(d.z,.05))).xy; c = cocI(1./(sPos.z - subH(W))); } else c = cocI(1./layD);
  if(c < .7){ o = c0; return; }
  float lod = max(0., log2(c*1.9/sqrt(float(N)))); vec4 s = vec4(0.); float w = 0.;
  float iz0 = c0.a;
  for(int i=0;i<N;i++){ float fi=float(i); float r = sqrt((fi+.5)/float(N)), a = fi*2.3999632; vec2 q = vec2(cos(a),sin(a))*r;
    if(blades>0.){ float an = 6.2831853/7.; float m = cos(an*.5)/cos(mod(a,an)-an*.5); q *= mix(1.,m,blades); }
    vec4 t = textureLod(tS, v+q*c/res, lod); float ww = 1.;
    if(mode==0){ float cs = cocI(t.a); ww = t.a > iz0+.02 ? smoothstep(r*c-1.5, r*c+1.5, cs)+.02 : 1.; t.a = 1.; }
    s += t*ww; w += ww; }
  o = s/w; if(mode==0) o.a = iz0;
}`;
const FS_COMP = HEAD+`uniform sampler2D tB,tM,tS; uniform float mOver, mOn; void main(){ vec3 b = texture(tB,v).rgb; vec4 m = texture(tM,v)*mOn, s = texture(tS,v);
  if(mOver<.5) b = b*(1.-min(m.a,1.))+m.rgb; b = b*(1.-s.a)+s.rgb; if(mOver>.5) b = b*(1.-min(m.a,1.))+m.rgb; o = vec4(b,1.); }`;
const FS_SMEAR = HEAD+`uniform sampler2D tS,tM; uniform vec2 path[24]; uniform int n; uniform float mOn; uniform vec2 px; uniform float soft;
void main(){ vec3 s = vec3(0.); for(int i=0;i<n;i++) s += texture(tS, v+path[i]).rgb; s/=float(n);
  if(soft>0.){ vec3 q = vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.7854; q += texture(tS, v+path[0]+vec2(cos(a),sin(a))*px*soft).rgb; } s = mix(s, q/8., .65); }
  vec4 m = texture(tM,v)*mOn; s = s*(1.-min(m.a,1.))+m.rgb; o = vec4(s,1.); }`;
const FS_BRIGHT = HEAD+`uniform sampler2D tS; void main(){ vec3 c = textureLod(tS,v,1.).rgb; o = vec4(min(max(c-1.6,0.),vec3(24.)),1.); }`;
const FS_BLUR = HEAD+`uniform sampler2D tS; uniform vec2 dir; void main(){ vec3 c = texture(tS,v).rgb*.196; c+=(texture(tS,v+dir*1.41).rgb+texture(tS,v-dir*1.41).rgb)*.297; c+=(texture(tS,v+dir*3.29).rgb+texture(tS,v-dir*3.29).rgb)*.0945; c+=(texture(tS,v+dir*5.18).rgb+texture(tS,v-dir*5.18).rgb)*.0104; o=vec4(c,1.); }`;
const FS_OUT = HEAD+`uniform sampler2D tS,tB,tB2; uniform vec3 wb; uniform float noise,seed,vig,bloom,peak; uniform vec2 res;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031 + seed*.013); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float g(vec2 p){ return h(p)+h(p+17.3)+h(p+41.7)-1.5; }
vec3 film(vec3 x){ x*=.80; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 q = v-.5; vec3 c = texture(tS,v).rgb + texture(tB,v).rgb*bloom + texture(tB2,v).rgb*bloom*.8; c *= wb; c *= 1.-dot(q,q)*vig*2.;
  vec2 p = floor(v*res); float L = dot(c,vec3(.3,.59,.11)); float sn = noise*(.35+.65/sqrt(1.+L*9.));      // shot + read noise before the tone curve
  vec2 pc = floor(p/2.); vec3 nz = vec3(g(p)*.75) + vec3(g(pc+3.), g(pc+7.)*.55, g(pc+11.)*1.25)*.55; c = max(c + nz*sn*(sqrt(max(L,0.)*.55)+.035), 0.);
  c = pow(film(c), vec3(1./2.2)); c = mix(vec3(dot(c,vec3(.3,.59,.11))), c, 1.04);
  if(peak>0.){ vec3 e = abs(texture(tS,v+vec2(1.,0.)/res).rgb-texture(tS,v-vec2(1.,0.)/res).rgb)+abs(texture(tS,v+vec2(0.,1.)/res).rgb-texture(tS,v-vec2(0.,1.)/res).rgb); if(dot(e,vec3(1.))/(dot(texture(tS,v).rgb,vec3(1.))+.05)>.55) c = vec3(1.,.15,.1); }
  o = vec4(c,1.); }`;
const FS_METER = HEAD+`uniform sampler2D tB,tS; void main(){ vec4 s = texture(tS,v); vec3 c = texture(tB,v).rgb*(1.-s.a)+s.rgb; float L = dot(c,vec3(.3,.59,.11)); float ls = dot(s.rgb,vec3(.3,.59,.11))/max(s.a,.01); o = vec4(clamp((log2(max(L,1e-5))+14.)/24.,0.,1.), s.a, clamp((log2(max(ls,1e-5))+14.)/24.,0.,1.), 1.); }`;
// moving objects: instanced quads
const VS_MV = `#version 300 es
in vec2 p; uniform vec4 cam; uniform float camH; uniform vec4 q0; // x, y centre, half w, half h
uniform float D, x0, x1; uniform vec2 zz; uniform int n; out vec2 v; out vec3 W; out float f;
void main(){ float t = n>1 ? (float(gl_InstanceID)+.5)/float(n) : .5; vec3 P = vec3(q0.x + mix(x0,x1,t) + p.x*q0.z, q0.y + p.y*q0.w, D + mix(zz.x,zz.y,t)); W = P; v = p*.5+.5; f = t;
  vec3 d = P - vec3(0.,camH,0.); float cy=cos(cam.x), sy=sin(cam.x); d = vec3(cy*d.x-sy*d.z, d.y, sy*d.x+cy*d.z); float cp=cos(cam.y), sp=sin(cam.y); d = vec3(d.x, cp*d.y-sp*d.z, cp*d.z+sp*d.y);
  gl_Position = vec4(d.x/cam.w/cam.z, d.y/cam.z, 0., d.z); }`;
const FS_MV = `#version 300 es
precision highp float; in vec2 v; in vec3 W; in float f; out vec4 o; uniform sampler2D mC,mN,tBgA; uniform vec3 sh[9]; uniform vec3 sunD,sunE,fl; uniform float eA, k, flip, D, lamp, seg; uniform vec3 lampC; uniform vec2 res; uniform float occ;
vec3 SH(vec3 n){ return max(vec3(0.), sh[0]*.282095+sh[1]*.488603*n.y+sh[2]*.488603*n.z+sh[3]*.488603*n.x+sh[4]*1.092548*n.x*n.y+sh[5]*1.092548*n.y*n.z+sh[6]*.315392*(3.*n.z*n.z-1.)+sh[7]*1.092548*n.x*n.z+sh[8]*.546274*(n.x*n.x-n.y*n.y)); }
void main(){ if(occ>.5 && textureLod(tBgA, gl_FragCoord.xy/res, 0.).a > 1./D+.03) discard;
  if(lamp>.5){ vec2 q = v*2.-1.; q.x = max(abs(q.x)-seg,0.)/(1.-seg+1e-4); float r = dot(q,q); float g = exp(-r*7.)*smoothstep(1.,.6,r) + .0*r; o = vec4(lampC*g*k*eA, 0.); return; }
  vec2 u = vec2(flip>.5 ? 1.-v.x : v.x, 1.-v.y); vec3 t = texture(mN,u).rgb; float a = smoothstep(.3,.88,t.b); if(a<.01) discard; vec2 xy = t.rg*2.-1.; if(flip>.5) xy.x=-xy.x; vec3 n = vec3(xy,-sqrt(max(.02,1.-dot(xy,xy))));
  vec3 alb = pow(texture(mC,u).rgb,vec3(2.2)); vec3 c = alb*(SH(n)+sunE*max(dot(n,sunD),0.)*.8)*eA + alb*fl*max(-n.z,0.); o = vec4(c*a, a)*k; }`;

// 會發光的點在曝光時間內走過的路徑：車燈、煙火
const VS_SEG = `#version 300 es
in vec2 p; in vec4 a, b; in vec3 c; uniform vec4 cam; uniform float camH; uniform vec2 res; out vec2 q; out vec3 col, sz; flat out float oc;
vec3 proj(vec3 P){ vec3 d = P - vec3(0.,camH,0.); float cy=cos(cam.x), sy=sin(cam.x); d = vec3(cy*d.x-sy*d.z, d.y, sy*d.x+cy*d.z); float cp=cos(cam.y), sp=sin(cam.y); d = vec3(d.x, cp*d.y-sp*d.z, cp*d.z+sp*d.y); float z = max(d.z,.5); return vec3(vec2(d.x/cam.w,d.y)/cam.z/z*.5*res, z); }
void main(){ vec3 A = proj(a.xyz), B = proj(b.xyz); vec2 r = a.w/vec2(A.z,B.z)/cam.z*.5*res.y, s = max(r,vec2(.9)); vec2 D = B.xy-A.xy; float L = length(D); vec2 u = L>1e-3 ? D/L : vec2(1.,0.), n = vec2(-u.y,u.x); float e = max(s.x,s.y)*2.2; vec2 P = (p.x<0. ? A.xy : B.xy) + u*p.x*e + n*p.y*e;
  q = vec2(dot(P-A.xy,u), dot(P-A.xy,n)); sz = vec3(L, s); col = c*min(1., (r.x+r.y)/(s.x+s.y)); oc = b.w; gl_Position = vec4(P/res*2., 0., 1.); }`;
const FS_SEG = `#version 300 es
precision highp float; in vec2 q; in vec3 col, sz; flat in float oc; out vec4 o; uniform float eA; uniform sampler2D tBgA; uniform vec2 res;
void main(){ if(oc>0. && textureLod(tBgA, gl_FragCoord.xy/res, 0.).a > oc) discard; float x = clamp(q.x,0.,sz.x), w = mix(sz.y,sz.z, sz.x>0. ? x/sz.x : 0.); vec2 d = vec2(q.x-x, q.y); o = vec4(col*exp(-dot(d,d)/(w*w)*1.7)*eA, 0.); }`;

function kelvin(k){ const t=k/100; let r,g,b; if(t<=66){r=255;g=99.47*Math.log(t)-161.12;}else{r=329.7*Math.pow(t-60,-.1332);g=288.12*Math.pow(t-60,-.0755);} if(t>=66)b=255;else if(t<=19)b=0;else b=138.52*Math.log(t-10)-305.04; const c=v=>Math.pow(Math.max(2,Math.min(255,v))/255,2.2); return [c(r),c(g),c(b)]; }

class Engine{
  constructor(canvas){
    this.canvas = canvas; const gl = this.gl = canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'}); if(!gl) throw new Error('webgl2');
    if(!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('float');
    gl.getExtension('OES_texture_float_linear'); this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.vb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const P = (vs,fs,at)=>this.program(vs,fs,at);
    this.p = {bg:P(VS,FS_BG), sub:P(VS,FS_SUB), dof:P(VS,FS_DOF), comp:P(VS,FS_COMP), smear:P(VS,FS_SMEAR), bright:P(VS,FS_BRIGHT), blur:P(VS,FS_BLUR), out:P(VS,FS_OUT), meter:P(VS,FS_METER), mv:P(VS_MV,FS_MV), seg:P(VS_SEG,FS_SEG,['p','a','b','c'])}; this.sb = gl.createBuffer();
    this.black = this.solid([0,0,0,255]); this.mrt = this.rt(48,32,false,true); this.mbg = this.rt(48,32); this.msb = this.rt(48,32); this.mbuf = new Uint8Array(48*32*4); this.size(2,2);
  }
  program(vs,fs,at=['p']){ const gl=this.gl, pr=gl.createProgram(); [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]].forEach(([t,s])=>{ const o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pr,o); });
    at.forEach((n,i)=>gl.bindAttribLocation(pr,i,n)); gl.linkProgram(pr); if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    const u={}; const n=gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const a=gl.getActiveUniform(pr,i), nm=a.name.replace('[0]',''); u[nm]={l:gl.getUniformLocation(pr,a.name),t:a.type,s:a.size}; } return {pr,u}; }
  solid(c){ const gl=this.gl,t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(c)); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); return t; }
  tex(img, mip=true, old){ const gl=this.gl,t=old||gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    if(mip){ gl.generateMipmap(gl.TEXTURE_2D); if(this.aniso) gl.texParameterf(gl.TEXTURE_2D,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,4); } return t; }
  rt(w,h,mip,byte){ const gl=this.gl,t=gl.createTexture(),f=gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,byte?gl.RGBA8:gl.RGBA16F,w,h,0,gl.RGBA,byte?gl.UNSIGNED_BYTE:gl.HALF_FLOAT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); if(mip) gl.generateMipmap(gl.TEXTURE_2D); return {t,f,w,h,mip}; }
  size(w,h){ if(this.W===w&&this.H===h) return; const gl=this.gl; if(this.r) Object.values(this.r).forEach(r=>{gl.deleteTexture(r.t);gl.deleteFramebuffer(r.f);}); this.W=w; this.H=h; const q=n=>Math.max(1,Math.round(n));
    this.r = {bg:this.rt(w,h,true), sb:this.rt(w,h,true), mv:this.rt(w,h,true), dbg:this.rt(w,h), dsb:this.rt(w,h), dmv:this.rt(w,h), cp:this.rt(w,h,true), sm:this.rt(w,h,true), b1:this.rt(q(w/4),q(h/4)), b2:this.rt(q(w/4),q(h/4)), c1:this.rt(q(w/12),q(h/12)), c2:this.rt(q(w/12),q(h/12))}; }
  use(prog, U){ const gl=this.gl; gl.useProgram(prog.pr); let unit=0; for(const k in U){ const e=prog.u[k]; if(!e||U[k]===undefined) continue; const v=U[k];
      switch(e.t){ case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,v||this.black); gl.uniform1i(e.l,unit++); break; case gl.FLOAT: gl.uniform1f(e.l,v); break; case gl.INT: gl.uniform1i(e.l,v); break; case gl.FLOAT_VEC2: gl.uniform2fv(e.l,v); break; case gl.FLOAT_VEC3: gl.uniform3fv(e.l,v); break; case gl.FLOAT_VEC4: gl.uniform4fv(e.l,v); break; } } }
  draw(prog, U, target, n){ const gl=this.gl; this.use(prog,U); gl.bindFramebuffer(gl.FRAMEBUFFER,target?target.f:null); gl.viewport(0,0,target?target.w:this.canvas.width,target?target.h:this.canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0); if(n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n); else gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if(target&&target.mip&&!n){ gl.bindTexture(gl.TEXTURE_2D,target.t); gl.generateMipmap(gl.TEXTURE_2D); } }
  /* F: everything about this frame (see app.js buildFrame) */
  common(F){ const s=F.sub; return {cam:F.cam, camH:F.camH, gndK:F.gndK||1, roll:F.roll||0, sC:s&&s.c, sN:s?s.n:(F.mask||this.black), sZ:s&&s.z, sBox:s?[s.w,s.t,s.b,s.cx]:[1,1,0,.5], sPos:[F.subX||0, s?1:0, F.subD],
      nL:F.lights.length, lP:F.lP, lC:F.lC, lA:F.lA, kind:F.kind, tBg:F.bg, tDep:F.dep, eA:F.eA, eF:F.eF, sh:F.sh, sunD:F.sunD, sunE:F.sunE, crop:F.crop||[0,0,1,1], far:F.far||60, studioAmb:F.studioAmb||0, bounce:F.kind===1?.055:.02, wall:F.wall||[.5,.5,.5], wallZ:F.wallZ||5, sunVis:F.sunVis||0, ambE:F.ambE||[1,1,1], mineFill:F.mineFill||0, mineCol:F.mineCol||[1,1,1], tW:F.tW, tL:F.tL, wat:F.wat||[0,0,1,0], WN:7}; }
  segs(U,data,target){ const gl=this.gl,n=data.length/11; if(!n) return; this.use(this.p.seg,U); gl.bindFramebuffer(gl.FRAMEBUFFER,target.f); gl.viewport(0,0,target.w,target.h); gl.bindBuffer(gl.ARRAY_BUFFER,this.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0); gl.bindBuffer(gl.ARRAY_BUFFER,this.sb); gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW); [[1,4,0],[2,4,16],[3,3,32]].forEach(([l,k,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,k,gl.FLOAT,false,44,o);gl.vertexAttribDivisor(l,1);}); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n); [1,2,3].forEach(l=>{gl.vertexAttribDivisor(l,0);gl.disableVertexAttribArray(l);}); }
  meter(F){ const gl=this.gl, U=this.common(F); gl.disable(gl.BLEND); Object.assign(U,{eA:1,eF:0,nL:0,curtain:[0,0],K:1,STEPS:4}); this.draw(this.p.bg,U,this.mbg); this.draw(this.p.sub,U,this.msb); this.draw(this.p.meter,{tB:this.mbg.t,tS:this.msb.t},this.mrt); gl.readPixels(0,0,48,32,gl.RGBA,gl.UNSIGNED_BYTE,this.mbuf); return this.mbuf; }
  render(F, q){ const gl=this.gl,p=this.p,r=this.r,U=this.common(F),W=this.W,H=this.H; gl.disable(gl.BLEND); const hi=q==='hi';
    U.K = hi?14:F.K||4; U.STEPS = hi?22:F.steps||10; U.WN = hi?40:7; U.curtain=F.curtain||[0,0];
    this.draw(p.bg,U,r.bg); if(F.sub||F.kind===2) this.draw(p.sub,F.src?{...U,tBg:F.src}:U,r.sb); else this.clear(r.sb);
    const cocPx = F.cocK*W, maxC = Math.min(W*.075, hi?200:90), D = {res:[W,H], cocK:cocPx, S:F.focus, maxC, blades:F.blades||0, cam:F.cam, camH:F.camH, roll:F.roll||0, sN:U.sN, sZ:U.sZ, sBox:U.sBox, sPos:U.sPos};
    const N = hi?170:F.N||44;
    this.draw(p.dof,{...D,tS:r.bg.t,mode:0,N},r.dbg);
    const sc = F.kind===2 ? cocPx*Math.abs(1-F.focus/F.subD) : cocPx*Math.max(Math.abs(1-F.focus/(F.subD-.12)),Math.abs(1-F.focus/(F.subD+.12)));
    const sbOut = (F.sub||F.kind===2) && sc>.7 ? (this.draw(p.dof,{...D,tS:r.sb.t,mode:F.kind===2?2:1,layD:F.subD,N},r.dsb), r.dsb) : r.sb;
    let mvOut=r.mv, mOn=0; const mv=F.movers||[], sg=F.segs; if(mv.length||sg&&sg.length){ mOn=1; this.clear(r.mv); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
      for(const m of mv){ const cp={cam:F.cam,camH:F.camH,sh:F.sh,sunD:F.sunD,sunE:F.sunE,eA:F.eA,D:m.D,tBgA:r.bg.t,res:[W,H],occ:m.nf?0:1,fl:[0,0,0],q0:m.q,flip:m.flip?1:0,x0:m.x0,x1:m.x1,zz:m.zz||[0,0]};
        if(m.c){ const px=Math.abs(m.x1-m.x0)/m.D/F.cam[2]/F.cam[3]*W/2, n=m.n_||Math.max(1,Math.min(hi?160:40,Math.ceil(px/2.5))); this.draw(p.mv,{...cp,mC:m.c,mN:m.n,lamp:0,k:(m.w||1)/n,n},r.mv,n); if(m.fl) this.draw(p.mv,{...cp,x0:m.flX,x1:m.flX,mC:m.c,mN:m.n,lamp:0,k:1,n:1,eA:0,fl:m.fl},r.mv,1); }
        for(const l of m.lamps||[]){ const len=Math.abs(m.x1-m.x0)/2, hw=l.r+len; this.draw(p.mv,{...cp,occ:1,q0:[m.q[0]+l.x+(m.x0+m.x1)/2,l.y,hw,l.r],x0:0,x1:0,lamp:1,lampC:l.c,seg:len/hw,k:(m.w||1)*l.r/(len+l.r),n:1},r.mv,1); } }
      if(sg&&sg.length) this.segs({cam:F.cam,camH:F.camH,res:[W,H],eA:F.eA,tBgA:r.bg.t},sg,r.mv);
      gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D,r.mv.t); gl.generateMipmap(gl.TEXTURE_2D);
      const Dm=sg&&sg.length?F.segD:mv[0].D, cm=cocPx*Math.abs(1-F.focus/Dm); if(cm>.7){ this.draw(p.dof,{...D,tS:r.mv.t,mode:2,layD:Dm,N},r.dmv); mvOut=r.dmv; } }
    this.draw(p.comp,{tB:r.dbg.t,tM:mvOut.t,tS:sbOut.t,mOver:F.moverFront?1:0,mOn:F.pan?0:mOn},r.cp);
    let src=r.cp; const soft=F.soft||0; if((F.path&&F.path.length>1)||F.pan||soft>0){ const path=F.path&&F.path.length?F.path:[[0,0]], fl=new Float32Array(48); path.slice(0,24).forEach((a,i)=>{fl[i*2]=a[0];fl[i*2+1]=a[1];}); this.draw(p.smear,{tS:r.cp.t,tM:mvOut.t,path:fl,n:Math.min(24,path.length),mOn:F.pan?mOn:0,soft,px:[1/W,1/H]},r.sm); src=r.sm; }
    this.draw(p.bright,{tS:src.t},r.b1); for(let i=0;i<2;i++){ this.draw(p.blur,{tS:r.b1.t,dir:[(1+i)/r.b1.w,0]},r.b2); this.draw(p.blur,{tS:r.b2.t,dir:[0,(1+i)/r.b1.h]},r.b1); }
    this.draw(p.blur,{tS:r.b1.t,dir:[1/r.c1.w,0]},r.c1); for(let i=0;i<2;i++){ this.draw(p.blur,{tS:r.c1.t,dir:[0,(1+i)/r.c1.h]},r.c2); this.draw(p.blur,{tS:r.c2.t,dir:[(1+i)/r.c1.w,0]},r.c1); }
    this.draw(p.out,{tS:src.t,tB:r.b1.t,tB2:r.c1.t,wb:F.wb,noise:F.noise,seed:F.seed||0,vig:F.vig,bloom:F.bloom||.10,res:[W,H],peak:F.peak?1:0},null); }
  clear(t){ const gl=this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER,t.f); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); }
}
window.CamEngine = {Engine, kelvin, SPAN, LAT0, LAT1};
})();
