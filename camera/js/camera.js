/* 相機模型：狀態、測光與曝光計算、閃燈、把設定轉成一張畫面的參數、拍後講評。 */
(function(){
'use strict';
const {kelvin} = CamEngine, lg = Math.log2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const APS=[1.4,1.6,1.8,2,2.2,2.5,2.8,3.2,3.5,4,4.5,5,5.6,6.3,7.1,8,9,10,11,13,14,16,18,20,22];
const SHS=[30,25,20,15,13,10,8,6,5,4,3.2,2.5,2,1.6,1.3,1,.8,.6,.5,.4,.3,1/4,1/5,1/6,1/8,1/10,1/13,1/15,1/20,1/25,1/30,1/40,1/50,1/60,1/80,1/100,1/125,1/160,1/200,1/250,1/320,1/400,1/500,1/640,1/800,1/1000,1/1250,1/1600,1/2000,1/2500,1/3200,1/4000,1/5000,1/6400,1/8000];
const ISOS=[100,125,160,200,250,320,400,500,640,800,1000,1250,1600,2000,2500,3200,4000,5000,6400,8000,10000,12800,16000,20000,25600];
const SCENES={
  park:{zh:'逆光公園',sub:'傍晚太陽在人物背後',ev:12.3,K0:5300,awb:5300,maxD:9,mover:'bike',vis:.55},
  alley:{zh:'南歐巷弄',sub:'白天陰影裡的柔光',ev:12.6,K0:5400,awb:5600,maxD:7,vis:0},
  umbrella:{zh:'彩傘大街',sub:'日落前的寬闊街道',ev:11,K0:5300,awb:5400,maxD:9,mover:'bike',vis:.12},
  bay:{zh:'港灣藍調',sub:'日落後的車流與路燈',ev:4.6,K0:3600,awb:2850,maxD:9,mover:'car',vis:0},
  plaza:{zh:'雨後廣場',sub:'夜晚街燈與濕地反光',ev:4,K0:3000,awb:2750,maxD:9,mover:'bike',lampBike:true,vis:0},
  cafe:{zh:'咖啡廳',sub:'室內燈光',ev:7,K0:2850,awb:2900,maxD:3.4,vis:0},
  road:{zh:'夜晚車流',sub:'天橋上看車燈光軌',ev:4.5,K0:5000,awb:5000,maxD:5,mover:'road',auto:true,vis:0,view:[44,44,25],dk:.8,k:'車燈',try:[[1/500,'凍結車子'],[1/8,'短短的光'],[4,'拉出光軌'],[20,'滿滿的光軌']]},
  fall:{zh:'瀑布流水',sub:'水花或絲絹',ev:9,K0:5600,awb:5600,maxD:6,mover:'water',auto:true,vis:0,view:[39,26.5,18.4],k:'水流',act:{v:6,D:11},try:[[1/2000,'凍結水花'],[1/60,'水絲帶動感'],[1/4,'柔順絲絹'],[4,'一片白霧',3]]},
  sea:{zh:'海浪',sub:'黃昏的浪花或霧海',ev:10,K0:5000,awb:5000,maxD:7,mover:'water',auto:true,vis:.35,view:[39,24,21],k:'海浪',act:{v:3,D:18},try:[[1/2000,'凍結浪花'],[1/15,'浪有方向感'],[1/2,'浪拉成絲'],[15,'平靜霧海',6]]},
  fire:{zh:'港邊煙火',sub:'黑夜裡的光線軌跡',ev:2.5,K0:4500,awb:4500,maxD:6,mover:'fire',auto:true,vis:0,view:[39,30,14],dk:3.2,k:'煙火',act:{v:22,D:170,lamp:true},try:[[1/250,'一點一點的火花'],[1/8,'短短的線'],[2,'完整綻放'],[8,'好幾朵疊在一起']]},
  studio:{zh:'攝影棚',sub:'無縫背景紙與棚燈',ev:4.5,K0:5500,awb:5500,maxD:6,studio:true,vis:0}
};
const MODS={ speed:{zh:'裸閃燈（小光源）',r:.035,g:1,cone:-1}, reflector:{zh:'標準反射罩',r:.09,g:1.15,cone:-1}, umbrella:{zh:'柔光傘',r:.50,g:.58,cone:-1}, soft60:{zh:'柔光箱 60 公分',r:.30,g:.55,cone:-1}, octa:{zh:'八角罩 120 公分',r:.60,g:.50,cone:-1}, beauty:{zh:'雷達罩 42 公分',r:.21,g:.80,cone:-1}, grid:{zh:'柔光箱加蜂巢',r:.30,g:.45,cone:.90}, snoot:{zh:'束光筒',r:.04,g:.9,cone:.975} };
const GELS={ none:{zh:'不加色片',K:5500}, cto:{zh:'橘色 CTO（3200K）',K:3200}, half:{zh:'半橘 1/2 CTO（4000K）',K:4000}, ctb:{zh:'藍色 CTB（9000K）',K:9000}, red:{zh:'紅色',c:[1.7,.12,.10]}, teal:{zh:'藍綠色',c:[.08,.9,1.1]}, violet:{zh:'紫色',c:[.7,.16,1.5]} };
const L=(role,az,el,d,p,mod,o)=>Object.assign({role,on:true,az,el,d,p,mod,gel:'none',bg:role==='背景燈'},o||{});
// p = 從全光往下減的級數
const RIGS={
  oncam:{zh:'機頂直打',tip:'閃燈裝在相機上正面打。臉很平、鼻影在正後方，背景容易出現硬影子，是最常見也最不立體的打法。',l:[L('主燈',0,8,0,3,'speed',{oncam:true})]},
  r45:{zh:'45 度側光',tip:'主燈在相機旁 45 度、比眼睛高 40 度左右。臉有明暗，看起來立體又自然，是人像布光的起點。',l:[L('主燈',-45,38,1.5,3,'soft60')]},
  butterfly:{zh:'蝴蝶光',tip:'主燈在人物正前方偏高，鼻子下方出現小小的蝶形影子，顴骨明顯。下方加一盞弱補燈就變成蛤蜊光。',l:[L('主燈',0,50,1.4,3,'beauty')]},
  clam:{zh:'蛤蜊光',tip:'上下兩盞夾住臉，上亮下暗約差 1.5 級，眼睛會有兩個眼神光，皮膚看起來很平滑，常用在美妝。',l:[L('主燈',0,45,1.3,3,'octa'),L('補燈',0,-32,1.2,4.7,'soft60')]},
  rembrandt:{zh:'林布蘭光',tip:'主燈再往旁邊、再高一點，讓陰影側的臉頰留下一塊倒三角形的亮光。',l:[L('主燈',-58,42,1.5,3,'soft60')]},
  split:{zh:'分割光',tip:'主燈在正側面，臉一半亮一半暗，氣氛強烈、有戲劇性。',l:[L('主燈',-92,12,1.5,3,'soft60')]},
  loop:{zh:'環形光',tip:'主燈約 30 度、略高，鼻影是短短一圈往嘴角方向，適合大多數臉型。',l:[L('主燈',-32,32,1.5,3,'octa')]},
  three:{zh:'三燈人像',tip:'主燈塑形、補燈把陰影提亮約 2 級、輪廓燈從後側勾出頭髮和肩膀，再用背景燈拉開人和背景。',l:[L('主燈',-42,36,1.5,3,'octa'),L('補燈',48,8,2,5.2,'umbrella'),L('輪廓燈',150,34,1.6,3.6,'grid'),L('背景燈',22,14,1.4,4.2,'reflector')]},
  rim2:{zh:'雙輪廓剪影',tip:'只開後方左右兩盞，正面留暗，身體邊緣發亮，適合運動或舞蹈。',l:[L('輪廓燈左',-145,24,1.7,3,'grid'),L('輪廓燈右',145,24,1.7,3,'grid')]},
  gel:{zh:'雙色色片',tip:'左右兩盞加不同顏色的色片，把閃燈的顏色當成畫筆。',l:[L('主燈',-60,22,1.5,2.4,'soft60',{gel:'teal'}),L('補燈',62,22,1.5,1.7,'soft60',{gel:'red'})]},
  fill:{zh:'戶外補光',tip:'逆光時臉會暗。先讓背景曝光好看，再用閃燈把臉補亮，功率比主曝光少約 1 級最自然。',l:[L('主燈',-30,26,1.7,3,'umbrella')],out:true},
  daydark:{zh:'壓暗環境光',tip:'快門只影響環境光、不影響閃燈。把環境壓低 2 級，人物用閃燈打亮，白天也能拍出電影感。',l:[L('主燈',-48,36,1.5,1,'octa'),L('輪廓燈',148,28,1.8,2.5,'grid')],out:true},
  night:{zh:'夜景人像慢速同步',tip:'閃燈打亮人物，慢快門讓背景燈光有時間進來。加上 CTO 色片，人和暖色街燈就會一致。',l:[L('主燈',-38,30,1.7,5,'soft60',{gel:'cto'})],out:true}
};
// 鏡頭：焦段、最大光圈（變焦兩端）、最近對焦距離、是否有防手震
const LENSES={
  any:{zh:'不限鏡頭',f:[16,200],a:[1.4,1.4],m:.3,is:true,t:'練習用：什麼焦距和光圈都可以選。想體會真實限制，就選下面任何一支。'},
  wide:{zh:'廣角變焦 16-35mm F2.8',f:[16,35],a:[2.8,2.8],m:.28,is:false,t:'視野寬，適合風景、建築和狹窄室內。拍人不要太靠近，臉會被拉大變形。'},
  std:{zh:'標準變焦 24-70mm F2.8',f:[24,70],a:[2.8,2.8],m:.38,is:false,t:'婚禮和活動攝影師最常用的一支，從環境到半身都能拍，整段都是 F2.8。'},
  kit:{zh:'套機鏡頭 18-55mm F3.5-5.6',f:[18,55],a:[3.5,5.6],m:.25,is:true,t:'買相機附的入門鏡。拉到望遠端時最大光圈會縮到 F5.6，背景比較難糊、夜晚比較吃力。'},
  p35:{zh:'35mm F1.8 定焦',f:[35,35],a:[1.8,1.8],m:.25,is:false,t:'帶一點環境的街拍和家庭照。不能變焦，要靠走近走遠取景。'},
  p50:{zh:'50mm F1.8 定焦',f:[50,50],a:[1.8,1.8],m:.45,is:false,t:'便宜、輕、光圈大，最適合當第二支鏡頭，視角自然。'},
  p85:{zh:'85mm F1.4 人像定焦',f:[85,85],a:[1.4,1.4],m:.85,is:false,t:'人像專用。臉的比例好看、背景化得很開，但 85 公分以內對不到焦。'},
  tele:{zh:'望遠變焦 70-200mm F2.8',f:[70,200],a:[2.8,2.8],m:1.0,is:true,t:'把遠的拉近、把背景壓近。適合運動、舞台、寵物奔跑。1 公尺內對不到焦。'},
  macro:{zh:'微距 100mm F2.8',f:[100,100],a:[2.8,2.8],m:.3,is:true,t:'可以靠得非常近，拍戒指、花、寵物的眼睛。靠近時清楚範圍只有幾公釐到幾公分。'}
};
const lens=()=>LENSES[S.lens]||LENSES.any;
const wide=()=>{ const l=lens(),q=l.f[1]>l.f[0]?clamp((S.focal-l.f[0])/(l.f[1]-l.f[0]),0,1):0; return APS[near(APS,l.a[0]+(l.a[1]-l.a[0])*q)]; };
const near=(A,v)=>{let b=0,d=1e9;A.forEach((a,i)=>{const q=Math.abs(lg(a)-lg(v));if(q<d){d=q;b=i}});return b;};
const fmtSh=t=>t>=1?(Math.round(t*10)/10)+'"':t>=.3?'0.'+Math.round(t*10)+'"':'1/'+Math.round(1/t);
const S={scene:'park',who:'mei',mode:'Av',ap:2.8,sh:1/250,iso:100,isoAuto:true,comp:0,focal:85,dist:2.8,aimY:1.25,yaw:.02,tripod:false,is:true,light:0,meter:'eval',mf:false,focus:2.8,lens:'any',nd:0,afOn:'face',move:false,pan:false,portrait:false,wb:'auto',wbK:5200,grid:true,preview:true,
  flash:{on:false,ttl:true,fec:0,hss:false,rear:false,GN:52,rig:'fill',lights:[]}, studio:{wall:'#8c8f92',wallZ:2.6}};
let D={ap:2.8,sh:1/250,iso:100,diff:0,clamped:false,evm:12};
const scene=()=>SCENES[S.scene], data=()=>SCENE_DATA[S.scene];
const PET={dog:.62,cat:.42};
const camH=()=>PET[S.who]?PET[S.who]*(S.scene==='studio'?.85:1):S.scene==='studio'?1.5:data().h; // 拍寵物時蹲低，鏡頭和牠同高
const aspect=()=>S.portrait?2/3:1.5, tanH=()=>(S.portrait?18:12)/S.focal, sensorW=()=>S.portrait?.024:.036;
const EV=()=>scene().ev+S.light-S.nd;
const headY=()=>PEOPLE_DATA[S.who+'_f']&&S.who!=='jun'?PEOPLE_DATA[S.who+'_f'].face:S.who==='mine'?1.53:S.who==='jun'?1.635:1.535;
function setRig(id){ const r=RIGS[id]; S.flash.rig=id; S.flash.lights=r.l.map(x=>({...x})); }
setRig('fill');
function handMin(){ return 1/Math.max(30,S.focal)*(S.is?6:1); }
const flashOn=()=>S.flash.on&&S.flash.lights.some(l=>l.on);
const syncMin=1/250;
// ---- light meter: weights on a 48x32 log image
let mL=0;
function readMeter(buf,af){ let sw=0,s=0,lin=S.meter!=='eval'; for(let y=0;y<32;y++)for(let x=0;x<48;x++){ const i=(y*48+x)*4, l=buf[i]/255*24-14, u=(x+.5)/48,v=1-(y+.5)/32, dx=(u-.5)*1.5*(S.portrait?.5:1), dy=v-.5; let w;
    if(S.meter==='spot'){ const ax=(u-af[0])*1.5, ay=v-af[1]; w=ax*ax+ay*ay<.0036?1:0; } else if(S.meter==='center') w=Math.exp(-(dx*dx+dy*dy)*9)+.03; else w=(.35+Math.exp(-(dx*dx+dy*dy)*7))*(1+buf[i+1]/255*1.1)*(l>1.2?.35:1);
    sw+=w; s+=w*(lin?Math.pow(2,l):l); } if(!sw) return mL; const L=lin?lg(Math.max(1e-4,s/sw)):s/sw; mL=L-lg(.18)+(S.meter==='eval'&&S.scene==='studio'?0:scene().dk!==undefined?scene().dk:scene().ev<6?.9:0); return mL; }
function solve(){
  const E=EV()+mL; let {ap,sh}=S, iso=S.isoAuto?100:S.iso, clamped=false; const fl=flashOn(), comp=S.mode==='M'&&!S.isoAuto?0:S.comp;
  const W=wide(); ap=Math.max(ap,W); const need=i=>E+lg(i/100)-comp, tv=t=>lg(1/t), av=n=>lg(n*n), up=i=>ISOS[Math.min(ISOS.length-1,near(ISOS,i)+1)], slow=S.tripod?1/8:Math.min(1/60,handMin()), cap=fl?400:12800;
  if(S.mode==='P'){ const pick=i=>{const e=need(i),a=clamp(e*.5-.6,av(Math.max(1.8,W)),av(16));return [a,e-a];}; let r=pick(iso); if(S.isoAuto) while(r[1]<tv(slow)&&iso<cap){iso=up(iso);r=pick(iso);} ap=APS[near(APS,Math.sqrt(2**r[0]))]; sh=2**-(need(iso)-av(ap)); }
  else if(S.mode==='Av'){ let t=need(iso)-av(ap); if(S.isoAuto) while(t<tv(slow)&&iso<cap){iso=up(iso);t=need(iso)-av(ap);} sh=2**-t; }
  else if(S.mode==='Tv'){ let a=need(iso)-tv(sh); if(S.isoAuto) while(a<av(Math.max(2,W))&&iso<(fl?400:25600)){iso=up(iso);a=need(iso)-tv(sh);} ap=Math.sqrt(2**a); }
  else if(S.isoAuto) iso=fl?400:100*2**(av(ap)+tv(sh)-E+comp);
  if(S.mode==='P'||S.mode==='Av'){ if(sh>30){sh=30;clamped=true;} const mn=fl&&!S.flash.hss?syncMin:1/8000; if(sh<mn*.98){sh=mn;clamped=true;} sh=SHS[near(SHS,sh)]; }
  if(S.mode==='Tv'){ if(ap<W*.96||ap>22.5)clamped=true; ap=APS[near(APS,clamp(ap,W,22))]; }
  if(iso<96||iso>26000)clamped=true; iso=ISOS[near(ISOS,clamp(iso,100,25600))];
  const set=av(ap)+tv(sh)-lg(iso/100); D={ap,sh,iso,clamped,diff:E-set,evm:E,set}; return D; }
// ---- flash
const head=()=>[0,headY()-.06,S.dist];
function lightPos(l){ if(l.oncam) return [0,camH()+.16,.02]; const h=head(),a=l.az*Math.PI/180,e=l.el*Math.PI/180; if(l.bg) return [h[0]+Math.sin(a)*1.2, .55+l.el/40, S.dist+Math.max(.5,S.studio.wallZ-l.d)]; return [h[0]+l.d*Math.cos(e)*Math.sin(a), Math.max(.12,h[1]+l.d*Math.sin(e)), h[2]-l.d*Math.cos(e)*Math.cos(a)]; }
const dist3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const mainLight=()=>S.flash.lights.find(l=>l.on&&!l.bg&&Math.abs(l.az)<=100)||S.flash.lights.find(l=>l.on);
function flashLoss(){ if(!S.flash.hss||D.sh>=syncMin*.99) return 1; return .42*D.sh/syncMin; }
function powers(){ const f=S.flash,k=mainLight(); const out=new Map(); let base=0,over=0; if(k&&f.ttl){ const g=f.GN*MODS[k.mod].g, d=dist3(lightPos(k),head()); let pw=1.4*(D.ap*d/g)**2/(D.iso/100*2**-S.nd)*2**f.fec/flashLoss()/clamp(Math.cos(k.az*Math.PI/180*.8),.4,1); if(pw>1){over=lg(pw);pw=1;} if(pw<1/1024){over=lg(pw*1024);pw=1/1024;} base=-lg(pw)-k.p; }
  f.lights.forEach(l=>out.set(l,clamp(l.p+(f.ttl?base:0),0,10))); out.over=over; return out; }
function lightF(l,P){ const g=S.flash.GN*MODS[l.mod].g, d=dist3(lightPos(l),head()); return g*Math.sqrt(D.iso/100*2**-S.nd*2**-(P||powers()).get(l)*flashLoss())/d; }
const nk=k=>{const c=kelvin(k);return [c[0]/c[1],1,c[2]/c[1]];};
function lightCol(l){ const g=GELS[l.gel], k0=nk(scene().K0); if(g.c) return g.c; const c=nk(g.K); return [c[0]/k0[0],1,c[2]/k0[2]]; }
const wbK=()=>S.wb==='auto'?scene().awb:S.wb==='k'?S.wbK:+S.wb;
function dof(){ const f=S.focal/1000,N=D.ap,c=.00003,s=S.focus,H=f*f/(N*c)+f,n=s*(H-f)/(H+s-2*f),r=s>=H?Infinity:s*(H-f)/(H-s); return {near:n,far:r,H}; }
const hex=h=>[1,3,5].map(i=>Math.pow(parseInt(h.slice(i,i+2),16)/255,2.2));
// ---- moving things
const MV={bike:{v:5.2,X:6.5,gap:1.3},car:{v:11,X:24,gap:.8}};
function moverList(t,T,A){ const sc=scene(); if(!S.move||!sc.mover) return []; if(sc.mover==='road') return roadCars(t,T,A); if(!A.pp[sc.mover]) return []; const k=sc.mover,m=MV[k],p=PEOPLE_DATA[k],out=[]; const lanes=k==='car'?[[13.5,1,0],[17,-1,2.2]]:[[S.pan||S.who==='none'?5.5:Math.max(S.dist+2.2,4.6),1,0]];
  lanes.forEach(([D0,dir,ph])=>{ const X=S.pan?m.X:Math.min(m.X,D0*(tanH()*aspect()+Math.abs(Math.tan(S.yaw)))+p.w/2+.2), per=(2*X)/m.v+m.gap, at=u=>-X+m.v*u; let u1=((t+ph)%per+per)%per, u0=u1-T, end=(2*X)/m.v, w=1, a, b; if(T>=per){a=-X;b=X;w=Math.min(1,end/T)*(T/per);} else { let v0=Math.max(0,u0),v1=Math.min(end,u1); if(u0<-m.gap&&per+u0<end){ const w2=end-(per+u0); if(w2>Math.max(0,v1-v0)){v0=per+u0;v1=end;} } if(v1<=v0&&T>0){return;} if(u1>end&&T<1e-3) return; a=at(v0);b=at(v1);w=T>0?Math.min(1,(v1-v0)/T):1; }
    if(dir<0){a=-a;b=-b;} const h=(p.t-p.b)/2, o={D:D0,c:A.pp[k].c,n:A.pp[k].n,flip:dir<0,q:[0,p.b+h,p.w/2,h],x0:a,x1:b,w,v:m.v,lamps:[]};
    if(k==='car'){ o.lamps=[{x:dir*1.86,y:.62,r:.15,c:[190,172,135]},{x:-dir*1.95,y:.92,r:.10,c:[230,9,4]}]; } else if(sc.lampBike) o.lamps=[{x:.62,y:.98,r:.09,c:[110,110,104]},{x:-.5,y:.78,r:.07,c:[130,5,3]}];
    out.push(o); }); return out; }
// ---- 夜晚車流：八個車道，位置由時間決定，曝光時間內走過的路就是光軌
const hsh=n=>{const s=Math.sin(n*127.1+11.7)*43758.5453;return s-Math.floor(s);};
const LANE=[[-.43,1],[-.74,1],[-1.07,1],[-1.38,1],[.455,-1],[.77,-1],[1.09,-1],[1.38,-1]], RH=11, RL=420, roadY=z=>1.6-RH-.021*z;
const laneV=i=>24+hsh(i+3)*6, carP=(i,j)=>(j+hsh(i*9+j)*.62)*RL/6;
function roadCars(t,T,A){ if(T>.3||!A.pp.carf||!A.pp.carb) return []; const o=[]; LANE.forEach(([x,d],i)=>{ for(let j=0;j<6;j++){ const v=laneV(i)*d, z=(((carP(i,j)+v*t)%RL)+RL)%RL; if(z<15||z>150) continue; const k=d>0?'carb':'carf'; o.push({D:z,c:A.pp[k].c,n:A.pp[k].n,q:[x*RH,roadY(z)+.72,.93,.72],x0:0,x1:0,zz:[-v*T,0],n_:Math.max(1,Math.min(24,Math.ceil(T*v*v/z*3))),w:1,v:Math.abs(v),lamps:[],nf:true}); } }); return o; }
const seg=(o,ax,ay,az,r,bx,by,bz,oc,c,k)=>o.push(ax,ay,az,r,bx,by,bz,oc,c[0]*k,c[1]*k,c[2]*k);
function roadSegs(t,T,o){ T=Math.max(T,1/8000); LANE.forEach(([x,d],i)=>{ const v=laneV(i), c=d>0?[150,7,4]:[330,290,215], dy=d>0?.86:.62; for(let j=0;j<6;j++){ let p1=carP(i,j)+v*t*(d>0?1:1), p0=p1-v*T; for(let m=Math.floor(p0/RL);m<=Math.floor(p1/RL);m++){ let a=Math.max(p0,m*RL)-m*RL, b=Math.min(p1,(m+1)*RL)-m*RL; if(d<0){ [a,b]=[RL-b,RL-a]; } a=Math.max(a,15); b=Math.min(b,360); if(b<=a) continue; const n=Math.max(1,Math.ceil(Math.log(b/a)/.4)); for(let s=0;s<n;s++){ const z0=a*(b/a)**(s/n), z1=a*(b/a)**((s+1)/n), l=z1-z0, zm=(z0+z1)/2, k=l/v/T*.12/(l*RH/zm+.12); for(const e of [-.66,.66]) seg(o,x*RH+e,roadY(z0)+dy,z0,.13,x*RH+e,roadY(z1)+dy,z1,0,c,k); } } } }); }
// ---- 煙火：每一顆火花受空氣阻力和重力，曝光時間內的路徑累積成線
const FC=[[1,.58,.20],[1,.16,.10],[.22,1,.38],[.30,.48,1],[.85,.28,1],[1,.82,.55]];
function fireSegs(t,T,o,lite){ T=Math.max(T,1/8000); const P=1.35, LF=2.7, D=170, K=1.5, W0=t-T; for(let n=Math.floor((W0-LF)/P)-1;n<=Math.ceil((t+1.3)/P);n++){ const tb=n*P+hsh(n)*.7, X=(hsh(n+50)-.5)*125, Y=46+hsh(n+90)*30, c=FC[Math.floor(hsh(n+7)*6)], c2=FC[Math.floor(hsh(n+17)*6)], V=30+hsh(n+31)*14, N=lite?46:84;
    { const a=Math.max(W0,tb-1.2),b=Math.min(t,tb); if(b>a){ const y=u=>Y*(1-((tb-u)/1.2)**2*.96), l=Math.abs(y(b)-y(a)); seg(o,X,y(a),D,.22,X,y(b),D,0,[1,.6,.25],180*(b-a)/T*.22/(l+.22)); } }
    if(tb>t||tb+LF<W0) continue; const pos=(q,u)=>{const e=(1-Math.exp(-K*u))/K; return [X+q[0]*e,Y+q[1]*e-2.4*u*u,D+q[2]*e];}; const fade=u=>u<.08?1.6:Math.exp(-u*.75)*Math.max(0,1-u/LF)**.6;
    for(let i=0;i<N;i++){ const y=1-2*(i+.5)/N, r=Math.sqrt(1-y*y), a=i*2.39996+n, vv=V*(.86+.2*hsh(n*31+i)), q=[Math.cos(a)*r*vv,y*vv,Math.sin(a)*r*vv]; const ST=lite?6:10; for(let s=0;s<ST;s++){ const u0=Math.max(LF*(s/ST)**1.4,W0-tb),u1=Math.min(LF*((s+1)/ST)**1.4,t-tb); if(u1<=u0) continue; const A=pos(q,u0),B=pos(q,u1),l=Math.hypot(A[0]-B[0],A[1]-B[1]); seg(o,A[0],A[1],A[2],.30,B[0],B[1],B[2],0,(u0>LF*.42?c2:c),900*fade((u0+u1)/2)*(u1-u0)/T*.30/(l+.30)); } }
    { const a=Math.max(0,W0-tb),b=Math.min(LF,t-tb); let e=0; for(let i=0;i<5;i++) e+=fade(a+(b-a)*(i+.5)/5)/5; const k=e*(b-a)/T*.55; for(let i=0;i<4;i++) seg(o,X+(hsh(n+i)-.5)*22,-3,D,2.2+i,X+(hsh(n+i)-.5)*22,-19,D,.07,c,k/(1+i*.4)); } } }
function segList(t,T,W){ const sc=scene(); if(!S.move||!sc.auto||sc.mover==='water') return null; const o=[]; if(sc.mover==='road') roadSegs(t,T,o); else fireSegs(t,T,o,W); return new Float32Array(o); }
// 平面照片轉成的場景有邊界，限制取景不要超出
function keepView(){ const v=scene().view; if(!v) return; const rad=Math.PI/180, H=(v[1]+v[2])/2*rad*.98, l=lens(); if(Math.atan(tanH())>H) S.focal=Math.min(l.f[1],Math.max(S.focal,Math.ceil((S.portrait?18:12)/Math.tan(H)))); const a=Math.atan(tanH()), b=Math.atan(tanH()*aspect()), L=Math.max(0,v[0]*rad-b); S.yaw=clamp(S.yaw,-L,L); const p=clamp(Math.atan((S.aimY-camH())/S.dist),-v[2]*rad+a,Math.max(-v[2]*rad+a,v[1]*rad-a)); S.aimY=camH()+Math.tan(p)*S.dist; }
let seedPath=1; const rnd=()=>{seedPath=(seedPath*16807)%2147483647;return seedPath/2147483647;};
function shakeAmp(t){ if(S.tripod) return 0; return .030*Math.min(t,.25+Math.sqrt(t)*.2)/(S.is?6:1); }
function shakePath(t,fixed){ const a=shakeAmp(t)/(2*tanH()*aspect()); if(a*1300<.6) return null; if(!fixed) seedPath=(Math.random()*1e9|0)+1; else seedPath=fixed; const p=[]; let x=0,y=0,an=rnd()*6.28; const n=22; for(let i=0;i<n;i++){ an+=(rnd()-.5)*1.3; x+=Math.cos(an)*a/n; y+=Math.sin(an)*a/n*aspect(); p.push([x,y]); } const mx=p[n>>1]; return p.map(q=>[q[0]-mx[0],q[1]-mx[1]]); }
// ---- the parameters of one picture
function frame(A,o={}){
  const st=S.scene==='studio',sc=scene(),d=st?null:data(),T=D.sh,t=o.t||0,th=tanH(),as=aspect(),cH=camH(); let yaw=S.yaw,pitch=Math.atan((S.aimY-cH)/S.dist);
  const mv=moverList(t,o.preview&&!S.preview?0:T,A); let path=null,front=false; let pan=S.pan&&S.move&&mv.length===1&&sc.mover==='bike';
  if(pan){ const m=mv[0],mid=(m.x0+m.x1)/2,sw=m.v*T/m.D/(2*th*as); yaw=Math.atan(mid/m.D); pitch=Math.atan((.95-cH)/m.D); path=[]; const jy=Math.min(.012,.02*T); for(let i=0;i<24;i++){const q=i/23-.5; path.push([-q*sw,Math.sin(q*5)*jy]);} const e=m.v*T*.035; m.x0=mid-e;m.x1=mid+e; } else if(!(o.preview&&!S.preview)) path=shakePath(T,o.preview?7:0);
  const half=th*S.dist, bot=S.aimY-half*1.02; const full=bot<(S.who==='jun'?.70:.66)||o.full; const pp=S.who==='none'||(pan)?null:A.pp[S.who+(full?'_f':'_h')]||A.pp[S.who+'_f'];
  const eA=2**(EV()-D.set), P=powers(), on=flashOn(), ls=on?S.flash.lights.filter(l=>l.on&&(!l.bg||st)).slice(0,4):[]; const lP=new Float32Array(16),lC=new Float32Array(16),lA=new Float32Array(16),h=head();
  ls.forEach((l,i)=>{ const p=lightPos(l),m=MODS[l.mod],k=(S.flash.GN*m.g)**2*D.iso/100*2**-S.nd*2**-P.get(l)/D.ap**2,c=lightCol(l); lP.set([...p,m.r],i*4); lC.set([c[0]*k,c[1]*k,c[2]*k,0],i*4); const aim=l.bg?[0,1.35,S.dist+S.studio.wallZ]:h; lA.set([...aim,l.bg?.55:m.cone],i*4); });
  const loss=flashLoss(), cut=on&&!S.flash.hss&&T<syncMin*.97; const k0=nk(sc.K0),k1=nk(wbK());
  if(on&&!st) mv.forEach(m=>{ const l=mainLight(); if(!l||m.nf) return; const p=lightPos(l),dd=(m.D-p[2])**2+1.5; const k=(S.flash.GN*MODS[l.mod].g)**2*D.iso/100*2**-P.get(l)/D.ap**2/dd*loss; if(k>.02){m.fl=lightCol(l).map(c=>c*k);m.flX=S.flash.rear?m.x1:m.x0;} });
  const Tm=o.preview&&!S.preview?1/8000:T, sgs=segList(t,Tm,o.preview); const act=S.move&&sc.auto?(sc.act||{v:26,D:45,lamp:true}):null;
  const f=S.focal/1000, foc=S.mf?S.focus:S.focus;
  return {segs:sgs,segD:sc.mover==='fire'?170:55,act:act&&{...act,k:sc.k,lamps:act.lamp?[1]:[]},wat:S.move&&sc.mover==='water'&&A.wat?[Tm,t,sc===SCENES.fall?.42:.7,sc===SCENES.fall?1:2]:null,tW:A.wat,tL:A.silk,kind:st?1:0,bg:A.bg,dep:A.dep,cam:[yaw,pitch,th,as],camH:cH,gndK:st?1:data().h/cH,sub:pp,subX:0,subD:S.dist,lights:ls,lP,lC,lA,eA,eF:on?loss:0,sh:A.sh,sunD:st?[0,1,0]:d.sun,sunE:st?[0,0,0]:d.sunE.map(v=>v*(sc.vis||0)),sunVis:sc.vis*.75,ambE:st?[1,1,1]:d.sh[0].map(v=>v*.45+.1),far:60,studioAmb:.6,wall:hex(S.studio.wall),wallZ:S.dist+S.studio.wallZ,
    curtain:cut?[1-T*250,1]:[0,0],focus:foc,cocK:f*f/(D.ap*Math.max(.02,foc-f))/sensorW()/2,blades:clamp((D.ap-1.6)/2.5,0,1)*.8,movers:mv,moverFront:mv.length&&mv[0].D<S.dist,pan,path,soft:D.ap>11?(D.ap-11)*.13*(o.W||1200)/1280:0,
    wb:[k0[0]/k1[0],1,k0[2]/k1[2]],noise:.010*Math.pow(D.iso/100,.52),seed:o.seed||0,vig:.10+Math.max(0,3-D.ap)*.22,bloom:.10,peak:S.mf&&o.preview&&S.peak}; }
// ---- after-shot review
function subjectBlurPx(w){ const f=S.focal/1000; return f*f/(D.ap*Math.max(.02,S.focus-f))/sensorW()*Math.abs(1-S.focus/(S.dist-(PET[S.who]?.03:.06)))*w; }
function analyse(hist,sceneHas){ const r=[],W=1800,T=D.sh,w=2*tanH()*aspect(); const shake=S.pan?0:shakeAmp(T)/w*W, fb=S.who!=='none'?subjectBlurPx(W):0, bg=(S.focal/1000)**2/(D.ap*S.focus)/sensorW()*Math.abs(1-S.focus/(S.scene==='studio'?S.dist+S.studio.wallZ:15))*W; const add=(k,ok,t,fix)=>r.push({k,ok,t,fix}); const on=flashOn(),P=powers(),kl=on&&mainLight();
  const fs=kl?2*lg(lightF(kl,P)/D.ap):-9, amb=D.diff, sumFace=hist.face;
  if(S.who!=='none'){ if(sumFace>1.6) add('曝光',0,`臉部比標準亮 ${sumFace.toFixed(1)} 級，膚色快要變成白色。`,on&&fs>.7?{t:'閃燈功率減 1 級',f:()=>{S.flash.ttl?S.flash.fec-=1:S.flash.lights.forEach(l=>l.p=Math.min(8,l.p+1));}}:{t:'曝光減 1 級',f:()=>bump(-1)}); else if(sumFace<-1.7) add('曝光',0,`臉部比標準暗 ${Math.abs(sumFace).toFixed(1)} 級，${S.scene==='park'?'因為太陽在人物背後，相機被亮背景騙了':'五官看不清楚'}。`,S.scene==='studio'||S.scene==='park'&&!on?{t:'開閃燈補光',f:()=>{S.flash.on=true;if(S.scene!=='studio')setRig('fill');}}:{t:'曝光加 1 級',f:()=>bump(1)}); else add('曝光',Math.abs(sumFace)<1?2:1,`臉部亮度${Math.abs(sumFace)<.35?'剛好':sumFace>0?'略亮':'略暗'}（${sumFace>=0?'+':''}${sumFace.toFixed(1)} 級）。`); }
  else add('曝光',Math.abs(hist.mean)<1?2:Math.abs(hist.mean)<1.8?1:0,`整體亮度${Math.abs(hist.mean)<.5?'剛好':hist.mean>0?'偏亮':'偏暗'}（${hist.mean>=0?'+':''}${hist.mean.toFixed(1)} 級）。`,Math.abs(hist.mean)>=1.8?{t:'修正亮度',f:()=>bump(hist.mean>0?-1:1)}:null);
  if(hist.hi>.12) add('亮部',1,`有 ${Math.round(hist.hi*100)}% 的畫面過曝成純白，沒有細節。`,{t:'曝光減 2/3 級',f:()=>bump(-2/3)});
  if(shake>2.2) add('手震',0,`快門 ${fmtSh(T)} 手持太慢，畫面晃動約 ${shake.toFixed(0)} 像素。`,{t:'使用三腳架',f:()=>{S.tripod=true;}}); else add('手震',2,S.tripod?'用了三腳架，畫面穩定。':`快門 ${fmtSh(T)} 手持夠快，沒有手震。`);
  if(S.who!=='none'&&!S.pan){ if(fb>5) add('對焦',0,`焦點在 ${S.focus.toFixed(1)} 公尺，人物在 ${S.dist.toFixed(1)} 公尺，人物是模糊的。`,{t:'對焦到臉',f:()=>{S.mf=false;S.afOn='face';S.focus=S.dist-.06;}}); else { const q=dof(); add('對焦',2,`焦點在臉上，清楚範圍 ${fmtD(q.near)} 到 ${fmtD(q.far)}${q.far-q.near<.12?'，只有十幾公分內，人稍微前後動就會糊':''}。`); } }
  if(S.who!=='none'||S.pan) add('背景',2,bg>42?'背景化開很多，主角非常突出。':bg>14?'背景有柔化，仍看得出環境。':'背景清楚，適合交代地點；想突出人物可以開大光圈、拉長焦距或靠近一點。');
  if(sceneHas&&scene().mover==='water'){ const fa=S.scene==='fall'; add('動態',2,T<=1/800?`${fa?'水花':'浪花'}被凍結，看得到一顆一顆的水珠。`:T<=1/60?'水還算清楚，邊緣開始有一點流動感。':T<=1/6?'水拉出一條一條的紋理，看得出流動方向。':T<1.5?`水變成柔順的絲絹${fa?'':'，浪的痕跡變成線條'}。`:fa?'水變成一片白霧，細節都不見了。想保留線條可以縮短到 1/4 秒左右。':'海面變成平靜的霧。'); }
  else if(sceneHas&&scene().mover==='fire') add('動態',2,T<=1/60?'煙火只剩一顆一顆的光點。':T<.8?'火花拉出短短的線，還沒完整展開。':T<=4?'從中心到末端完整綻放，是煙火最常用的快門。':'好幾朵疊在一起，熱鬧但容易過曝，可以縮小光圈。');
  else if(sceneHas){ const px=(S.pan?.07:1)*sceneHas.v*T/sceneHas.D/w*W; if(S.pan) add('動態',T<=1/15&&T>=1/80?2:1,T>1/15?'追焦快門太慢，主體也跟著糊了。':T<1/80?'追焦快門太快，背景幾乎沒有流動感，試試 1/30 到 1/60。':'追焦成功：主體清楚，背景拉成流線。'); else add('動態',2,px<4?`移動的${sceneHas.k}被凍結住了。`:px<60?`移動的${sceneHas.k}有約 ${px.toFixed(0)} 像素的拖影。`:T>=1&&sceneHas.lamp?'車燈拉成了光軌。':`移動的${sceneHas.k}拉成長長的模糊。`); }
  add('雜訊',D.iso<=800?2:D.iso<=3200?1:0,D.iso<=800?`ISO ${D.iso}，畫質乾淨。`:D.iso<=3200?`ISO ${D.iso}，暗部看得到一些雜訊。`:`ISO ${D.iso} 很高，雜訊明顯、顏色變髒。`,D.iso>3200?{t:'改用三腳架和 ISO 400',f:()=>{S.tripod=true;S.isoAuto=false;S.iso=400;if(S.mode==='Tv')S.mode='Av';}}:null);
  if(on){ if(T<syncMin*.97&&!S.flash.hss) add('閃燈同步',0,`快門 ${fmtSh(T)} 比同步速度 1/250 快，簾幕擋住一部分閃光，畫面下方出現黑帶。`,{t:'開啟高速同步',f:()=>{S.flash.hss=true;}});
    if(P.over>.3) add('閃燈功率',0,`閃燈已經全光還差 ${P.over.toFixed(1)} 級。把燈靠近、開大光圈，或關掉高速同步。`,{t:'主燈靠近到 1 公尺',f:()=>{const k=mainLight();if(k){k.oncam=false;k.d=1;}}}); if(!kl.oncam&&Math.abs(kl.az)>=20&&Math.abs(kl.az)<=65) add('光質',2,`主燈在 ${Math.abs(Math.round(kl.az))} 度側面，臉有立體感；${MODS[kl.mod].r>.25?'大面積光源讓陰影邊緣柔和。':'小光源讓陰影邊緣銳利。'}`); }
  const c=wbK()-scene().awb; if(S.wb!=='auto'&&Math.abs(c)>900) add('色溫',1,c>0?'畫面偏暖黃。如果不是故意的，把白平衡往低色溫調。':'畫面偏藍。如果不是故意的，把白平衡往高色溫調。',{t:'改回自動白平衡',f:()=>{S.wb='auto';}});
  const w8={0:22,1:7,2:0}; const score=Math.max(20,100-r.reduce((a,b)=>a+w8[b.ok],0)); return {items:r.sort((a,b)=>a.ok-b.ok),score,m:{shake,fb,bg,face:sumFace}}; }
const fmtD=m=>m===Infinity||m>200?'無限遠':m<1?Math.round(m*100)+' 公分':m.toFixed(m<10?2:0)+' 公尺';
function bump(e){ if(S.mode==='M'&&!S.isoAuto){ const i=near(SHS,S.sh/2**-e); S.sh=SHS[i]; } else S.comp=clamp(Math.round((S.comp+e)*3)/3,-3,3); }
window.Cam={LENSES,lens,wide,keepView,PET,S,get D(){return D},APS,SHS,ISOS,SCENES,MODS,GELS,RIGS,MV,near,fmtSh,fmtD,scene,data,camH,aspect,tanH,EV,headY,setRig,handMin,readMeter,solve,head,lightPos,mainLight,powers,lightF,flashOn,flashLoss,wbK,dof,frame,moverList,analyse,shakeAmp,dist3,clamp,lg,L,resetMeter:()=>{mL=0}};
})();
