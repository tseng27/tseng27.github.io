/* 3D 機身：重畫的教學用相機，四種轉盤配置。拖曳空白處轉動機身，拖曳轉盤改設定，點按鍵執行。
   單位是公分。+z 朝向使用者（機背），-z 是鏡頭，+x 是握把側。沒有使用任何廠牌的商標或原廠模型。 */
(function(){
'use strict';
const C=window.Cam, S=C.S, {clamp,near,APS,SHS,ISOS,fmtSh}=C, $=id=>document.getElementById(id), PI=Math.PI, sk=()=>window.Skins;
let T=null,R,scene,cam,root,env,on=false,brand='canon',ctl={},view={yaw:.5,pitch:.35,d:1,x:0,y:0,z:0},goal=null,need=true,hot=[],picked=null,scr,sg,stex,playImg=null,playT=0,qOpen=false,power=true,info=0,armed=null,armT=0,labels=false,raf=0,M;

// ---------- 設定的加減
const blocked=(w)=>App.msg(w==='ap'?`現在光圈由相機決定，先把模式轉到 ${sk().ml('Av')} 或 M`:w==='sh'?`現在快門由相機決定，先把模式轉到 ${sk().ml('Tv')} 或 M`:'M 模式固定 ISO 時沒有曝光補償，直接改光圈、快門或 ISO');
const go={
  ap(d){ if(S.mode!=='Av'&&S.mode!=='M') return blocked('ap'); S.ap=APS[clamp(near(APS,S.ap)+d,near(APS,C.wide()),APS.length-1)]; },
  sh(d){ if(S.mode!=='Tv'&&S.mode!=='M') return blocked('sh'); S.sh=SHS[clamp(near(SHS,S.sh)+d,0,SHS.length-1)]; },
  iso(d){ if(S.isoAuto){ if(d<0) return; S.isoAuto=false; S.iso=100; return; } const i=near(ISOS,S.iso)+d; if(i<0) S.isoAuto=true; else S.iso=ISOS[Math.min(i,ISOS.length-1)]; },
  ev(d){ if(S.mode==='M'&&!S.isoAuto) return blocked('ev'); S.comp=clamp(Math.round(S.comp*3)+d,-9,9)/3; },
  focal(d){ const f=C.lens().f; if(f[0]===f[1]) return App.msg('定焦鏡沒有變焦環，要改變大小就前後走動'); S.focal=clamp(Math.round(S.focal*1.06**d+(d>0?.4:-.4)),...f); },
  focus(d){ if(!S.mf){ S.mf=true; App.msg('已切到手動對焦，轉動對焦環'); } S.focus=clamp(S.focus*1.05**d,C.lens().m,60); }
};
function setMode(m){ const D=C.D; S.ap=D.ap; S.sh=D.sh; S.mode=m; }
const modeStep=l=>d=>{ const i=clamp(l.indexOf(S.mode)+d,0,3); if(l[i]!==S.mode) setMode(l[i]); };
// FUJIFILM：光圈環和快門轉盤各有 A
const fApA=()=>S.mode==='P'||S.mode==='Tv', fShA=()=>S.mode==='P'||S.mode==='Av', fMode=(a,s)=>setMode(a?(s?'P':'Tv'):(s?'Av':'M'));
const FS=[1/8000,1/4000,1/2000,1/1000,1/500,1/250,1/125,1/60,1/30,1/15,1/8,1/4,1/2,1], FI=[100,200,400,800,1600,3200,6400,12800];
const nearL=(a,v)=>{let b=0;a.forEach((x,i)=>{if(Math.abs(Math.log2(x/v))<Math.abs(Math.log2(a[b]/v)))b=i;});return b;};
const fAp=d=>{ if(fApA()){ if(d<0){ fMode(false,fShA()); S.ap=22; } return; } const i=near(APS,S.ap)+d; if(i>=APS.length) return fMode(true,fShA()); S.ap=APS[Math.max(i,near(APS,C.wide()))]; };
const fSh=d=>{ if(fShA()){ if(d>0){ fMode(fApA(),false); S.sh=1/8000; } return; } const i=nearL(FS,S.sh)+d; if(i<0) return fMode(fApA(),true); S.sh=SHS[near(SHS,FS[Math.min(i,FS.length-1)])]; };
const fIso=d=>{ if(S.isoAuto){ if(d>0){S.isoAuto=false;S.iso=100;} return; } const i=nearL(FI,S.iso)+d; if(i<0) S.isoAuto=true; else S.iso=FI[Math.min(i,FI.length-1)]; };
const arm=k=>()=>{ armed=armed===k?null:k; armT=performance.now(); if(armed) App.msg(k==='ev'?'曝光補償：現在轉後面的主指令轉盤':'ISO：現在轉後面的主指令轉盤'); };

// ---------- 按鍵動作
const act={
  shoot(){ if(!power) return App.msg('電源是關的'); playImg=null; qOpen=false; App.shoot(); },
  q(){ qOpen=!qOpen; playImg=null; }, menu(){ qOpen=true; playImg=null; App.msg('常用的八項設定都在螢幕上，點一下就能換'); },
  play(){ if(playImg){playImg=null;return;} const r=App.roll[0]; if(!r) return App.msg('還沒有照片，先按快門'); App.loadImg(r.url).then(i=>{playImg=i;playT=0;dirtyS();}); },
  af(){ S.mf=false; if(S.who!=='none'){S.afOn='face';App.msg('對焦在人物臉上');} else App.msg('點螢幕選擇要對焦的地方'); },
  info(){ info=(info+1)%2; }, del(){ App.msg('這裡不會刪除照片，照片都留在「照片」分頁'); },
  power(){ power=!power; playImg=null; qOpen=false; }, ev:arm('ev'), iso:arm('iso'),
  evf(){ toggle(false); App.msg('回到觀景窗'); }, rec(){ App.msg('錄影鍵，這裡只練習拍照'); }, c(){ App.msg('自訂鍵：可以在選單裡指定成你最常用的功能'); }, drive(){ App.msg('驅動模式：單張、連拍、自拍定時，這裡固定單張'); }, zoom(){ App.msg('播放照片時放大檢查對焦'); }, lock(){ App.msg('鎖定鍵：避免不小心轉到轉盤'); }
};

// ---------- 四種機身配置
const mainN=d=>{ if(armed){ armT=performance.now(); return go[armed](d); } if(S.mode==='Tv'||S.mode==='M') go.sh(d); else App.msg(S.mode==='Av'?'A 模式用前面的副指令轉盤調光圈':'P 模式由相機決定。先轉模式轉盤'); };
// ---------- Sony 四台實機（學校：α7 III 主力、α7 II、ZV-E10；老師自用：α6400）
const SM={a7iii:'Sony α7 III',a7ii:'Sony α7 II',zve10:'Sony ZV-E10',a6400:'Sony α6400'};
const SMS=[['a7iii','α7 III','學校主力'],['a7ii','α7 II','學校實機'],['zve10','ZV-E10','學校・Z10'],['a6400','α6400','老師自用']];
let model='a7iii'; try{ const m=App.store.get('b3sony','a7iii'); if(SM[m]) model=m; }catch(e){}
const isS=()=>brand==='sony', M640=()=>isS()&&model==='a6400', ZV=()=>isS()&&model==='zve10', smallS=()=>M640()||ZV();
const armS=k=>()=>{ armed=armed===k?null:k; armT=performance.now(); if(armed) App.msg(k==='iso'?'ISO：現在轉動控制轉輪調整，按中央鍵確定':'曝光補償：現在轉動控制轉輪調整，按中央鍵確定'); };
const armTop=k=>()=>{ armed=armed===k?null:k; armT=performance.now(); if(armed) App.msg('ISO：現在轉機頂控制轉盤調整'); };
const PS=()=>S.mode==='P'?'P 模式由相機決定光圈和快門。想自己調，先切到 A、S 或 M':'';
// 機背控制轉輪：轉動時依「已選定」的項目或模式調整
const wheelS=d=>{ if(armed==='iso'){ armT=performance.now(); return go.iso(d); } if(armed==='ev'){ armT=performance.now(); return go.ev(d); }
  if(smallS()){ if(S.mode==='M') return go.ap(d); if(S.mode==='Av') return go.ap(d); if(S.mode==='Tv') return go.sh(d); return go.ev(d); }
  if(S.mode==='Av') return go.ap(d); if(S.mode==='Tv'||S.mode==='M') return go.sh(d); return App.msg('P 模式：按控制轉輪右鍵 ISO 再轉動可調 ISO，或用曝光補償轉盤'); };
// α7 III 依官方說明書的出廠設定：M 模式前轉盤光圈、後轉盤快門；選定 ISO 後前轉盤 1/3 級、後轉盤 1 級；控制轉輪平時沒有指定功能
const isoArm=(d,n)=>{ armT=performance.now(); for(let i=0;i<n;i++) go.iso(d); };
const frontA7=d=>armed==='iso'?isoArm(d,1):frontA72(d);
const rearA7=d=>armed==='iso'?isoArm(d,3):rearA72(d);
const wheelA7=d=>armed==='iso'?isoArm(d,1):App.msg('出廠時單獨轉控制轉輪沒有作用。先按右鍵 ISO 再轉，或在選單裡指定功能');
const wbA7=()=>{ qOpen=true; playImg=null; App.msg('C1 出廠設定是白平衡，在螢幕上點白平衡來換'); };
const frontA72=d=>{ if(S.mode==='Av'||S.mode==='M') return go.ap(d); if(S.mode==='Tv') return go.sh(d); App.msg(PS()); };
const rearA72=d=>{ if(S.mode==='Av') return go.ap(d); if(S.mode==='Tv'||S.mode==='M') return go.sh(d); App.msg(PS()); };
const topDial=d=>{ if(armed==='iso'){ armT=performance.now(); return go.iso(d); } if(S.mode==='Av') return go.ap(d); if(S.mode==='Tv'||S.mode==='M') return go.sh(d); App.msg(PS()); };
const cycleMode=()=>{ const l=['P','Av','Tv','M']; setMode(l[(l.indexOf(S.mode)+1)%4]); App.msg('拍攝模式：'+sk().ml(S.mode)+'（再按一次換下一個）'); };
const A7MODES=['AUTO','P','A','S','M','1','2','影片','S&Q','SCN'];
const wheelLabels={iso:'ISO',disp:'DISP',drive:'過片',dn:''};
const SB={
a7iii:{n:'Sony α7 III',sony:1,modes:['P','Av','Tv','M'],wl:{dn:''},
  hump:[[-2.75,2.5,.1],[-2.35,4.35,.25],[-1.7,4.75,.2],[1.7,4.75,.2],[2.35,4.35,.25],[2.75,2.5,.1]],sh:[2.8,2.85],
  c:[
  ['mode','dialY',{x:2.55,z:.15,r:1.02,h:.8,lab:A7MODES,off:0},'模式轉盤','右肩。A 是光圈先決，S 是快門先決，1、2 是自訂記憶，SCN 是場景選擇。'],
  ['evd','dialY',{x:5.55,z:.95,r:.84,h:.55,y:2.8,lab:['+3','+2','+1','0','-1','-2','-3'],half:1},'曝光補償轉盤','機頂最右邊，直接轉到 ±3。往 + 轉照片變亮，往 − 轉變暗。M 模式要用自動 ISO 才有作用。',d=>go.ev(-d)],
  ['front','dialX',{x:5.0,y:2.0,z:-3.95,r:.6,w:.95},'前轉盤','握把前側，用食指轉。M 和 A 模式調光圈，S 模式調快門。',frontA7],
  ['rearl','dialY',{x:4.55,z:1.62,r:.8,h:.42,y:2.5,thumb:1},'後轉盤','機背右上，用拇指轉。M 和 S 模式調快門，A 模式調光圈。',rearA7],
  ['shoot','shutter',{x:5.05,y:2.95,z:-3.05,ring:1},'快門鈕','半按對焦，按到底拍照。外圈是電源撥桿。',act.shoot],
  ['power','ringsw',{x:5.05,y:2.88,z:-3.05},'電源撥桿','轉動快門外圈的 ON/OFF 撥桿開關機。',act.power],
  ['c1','topb',{x:3.95,y:2.95,z:-1.85,r:.26,t:'C1'},'C1 自訂鍵','出廠設定是白平衡，可以改成自己常用的功能。',wbA7],
  ['c2','topb',{x:4.75,y:2.93,z:-1.35,r:.26,t:'C2'},'C2 自訂鍵','出廠設定是對焦區域，可以改成自己常用的功能。',()=>App.msg('C2 出廠設定是對焦區域。這裡直接點螢幕選對焦點')],
  ['menu','rear',{x:-5.6,y:2.1,r:.3,t:'MENU',side:1},'MENU 選單','打開選單。',act.menu],
  ['c3','rear',{x:-4.35,y:2.1,r:.27,t:'C3'},'C3 自訂鍵','出廠設定是對焦模式，看照片時是保護照片。',()=>App.msg('C3 出廠設定是對焦模式。這裡轉鏡頭的對焦環就會切到手動')],
  ['rec','rear',{x:1.25,y:2.15,r:.22,dot:1},'MOVIE 錄影鍵','在電子觀景窗右側，紅色圓點。開始和停止錄影。',act.rec],
  ['af','rear',{x:3.15,y:1.75,r:.33,t:'AF-ON'},'AF-ON','用拇指對焦，快門鈕就只負責拍照。',act.af],
  ['ael','rear',{x:5.65,y:1.75,r:.3,t:'AEL'},'AEL 曝光鎖定','先對著臉測光，按住不放鎖住曝光，再重新構圖。',()=>App.msg('AEL：按住不放可以鎖住曝光，這裡只示範位置')],
  ['stick','stick',{x:4.35,y:1.05},'多重選擇器','中間的搖桿，推動來移動對焦點，按下回到臉部。',act.af],
  ['q','rear',{x:2.95,y:.2,r:.3,t:'Fn'},'Fn 功能鍵','打開常用設定。',act.q],
  ['wheel','dialZ',{x:4.35,y:-1.35,r:1.12,in:.5},'控制轉輪','先按右鍵選定 ISO 再轉動。上鍵 DISP、左鍵過片模式。下鍵和單獨轉動在出廠時沒有指定功能。',wheelA7],
  ['set','rear',{x:4.35,y:-1.35,r:.4,t:'●'},'中央鍵','確定選擇。拍照時的出廠設定是眼部對焦。',()=>{ if(armed){ armed=null; return; } act.af(); }],
  ['wR','wdir',{x:4.35,y:-1.35,dx:1,dy:0,t:'ISO'},'右鍵 ISO','按一下選定 ISO，再轉控制轉輪。前轉盤一次 1/3 級，後轉盤一次 1 級。',()=>{ armS('iso')(); if(armed) App.msg('ISO：轉控制轉輪或前轉盤一次 1/3 級，後轉盤一次 1 級'); }],
  ['wU','wdir',{x:4.35,y:-1.35,dx:0,dy:1,t:'DISP'},'上鍵 DISP','切換螢幕顯示的資訊。',act.info],
  ['wL','wdir',{x:4.35,y:-1.35,dx:-1,dy:0,t:'過片'},'左鍵 過片','選擇單張、連拍或自拍定時。',act.drive],
  ['wD','wdir',{x:4.35,y:-1.35,dx:0,dy:-1,t:''},'下鍵','出廠時沒有指定功能，可以在選單裡自己設定。',()=>App.msg('下鍵出廠時沒有指定功能，可以在選單裡設定')],
  ['play','rear',{x:3.0,y:-3.2,r:.3,t:'▶'},'播放鍵','看剛拍的照片。',act.play],
  ['del','rear',{x:5.65,y:-3.2,r:.3,t:'🗑'},'C4／刪除鍵','看照片時是刪除。拍照時是 C4 自訂鍵，出廠設定是觸控操作。',act.del]],
  how:{mode:['mode','轉右肩上的模式轉盤。'],
    ap:['front','轉到 A 或 M，用食指轉握把前側的前轉盤。'],
    sh:['rearl','轉到 S 或 M，用拇指轉機背右上的後轉盤。'],
    iso:[['wR','wheel'],'先按控制轉輪右鍵 ISO，再轉動控制轉輪或前轉盤。最小值再往下就是自動。'],
    ev:['evd','拇指轉機頂最右邊的曝光補償轉盤，直接轉到 ±。']}},
a7ii:{n:'Sony α7 II',sony:1,modes:['P','Av','Tv','M'],wl:{dn:'WB'},
  hump:[[-2.7,2.5,.1],[-2.3,4.2,.25],[-1.65,4.6,.2],[1.65,4.6,.2],[2.3,4.2,.25],[2.7,2.5,.1]],sh:[2.8,2.85],
  c:[
  ['mode','dialY',{x:2.55,z:.15,r:1.02,h:.8,lab:['AUTO','P','A','S','M','1','2','影片','全景'],off:0},'模式轉盤','右肩。A 是光圈先決，S 是快門先決，有全景模式。'],
  ['evd','dialY',{x:5.55,z:.95,r:.84,h:.55,y:2.8,lab:['+3','+2','+1','0','-1','-2','-3'],half:1},'曝光補償轉盤','機頂最右邊，直接轉到 ±3。',d=>go.ev(-d)],
  ['front','dialX',{x:5.0,y:2.0,z:-3.95,r:.6,w:.95},'前轉盤','握把前側，用食指轉。A 和 M 模式調光圈，S 模式調快門。',frontA72],
  ['rearl','dialY',{x:4.55,z:1.62,r:.8,h:.42,y:2.5,thumb:1},'後轉盤','機背右上，用拇指轉。S 和 M 模式調快門，A 模式調光圈。',rearA72],
  ['shoot','shutter',{x:5.05,y:2.95,z:-3.05,ring:1},'快門鈕','半按對焦，按到底拍照。外圈是電源撥桿。',act.shoot],
  ['power','ringsw',{x:5.05,y:2.88,z:-3.05},'電源撥桿','轉動快門外圈的 ON/OFF 撥桿開關機。',act.power],
  ['c1','topb',{x:3.95,y:2.95,z:-1.85,r:.26,t:'C1'},'C1 自訂鍵','可以指定成自己常用的功能。',act.c],
  ['c2','topb',{x:4.75,y:2.93,z:-1.35,r:.26,t:'C2'},'C2 自訂鍵','可以指定成自己常用的功能。',act.c],
  ['rec','sideb',{x:6.95,y:1.55,z:-1.3,r:.26},'MOVIE 錄影鍵','在右側握把斜肩的側面，不在觀景窗旁。開始和停止錄影。',act.rec],
  ['menu','rear',{x:-5.6,y:2.1,r:.3,t:'MENU',side:1},'MENU 選單','打開選單。',act.menu],
  ['c3','rear',{x:-4.35,y:2.1,r:.27,t:'C3'},'C3 自訂鍵','可以指定成自己常用的功能。',act.c],
  ['afsw','afsw',{x:4.6,y:1.7},'AF/MF・AEL 撥桿','α7 II 沒有搖桿，也沒有獨立 AF-ON。撥桿切換 AF/MF 或 AEL，按中間的鍵執行。',()=>{S.mf=!S.mf;App.msg(S.mf?'已切到手動對焦 MF':'已切回自動對焦 AF');}],
  ['q','rear',{x:2.95,y:.2,r:.3,t:'Fn'},'Fn 功能鍵','打開常用設定。',act.q],
  ['wheel','dialZ',{x:4.35,y:-1.35,r:1.12,in:.5},'控制轉輪','轉動調整。右鍵 ISO。',wheelS],
  ['set','rear',{x:4.35,y:-1.35,r:.4,t:'●'},'中央鍵','確定選擇。',()=>{armed=null;act.q();}],
  ['wR','wdir',{x:4.35,y:-1.35,dx:1,dy:0,t:'ISO'},'右鍵 ISO','按一下選定 ISO，再轉動控制轉輪調整。',armS('iso')],
  ['wU','wdir',{x:4.35,y:-1.35,dx:0,dy:1,t:'DISP'},'上鍵 DISP','切換螢幕顯示的資訊。',act.info],
  ['wL','wdir',{x:4.35,y:-1.35,dx:-1,dy:0,t:'過片'},'左鍵 過片','選擇單張、連拍或自拍定時。',act.drive],
  ['wD','wdir',{x:4.35,y:-1.35,dx:0,dy:-1,t:'WB'},'下鍵 WB','選擇白平衡。',()=>App.msg('下鍵：白平衡。這裡可在曝光分頁選白平衡')],
  ['play','rear',{x:3.0,y:-3.2,r:.3,t:'▶'},'播放鍵','看剛拍的照片。',act.play],
  ['del','rear',{x:5.65,y:-3.2,r:.3,t:'🗑'},'C4／刪除鍵','刪除照片，平常是 C4 自訂鍵。',act.del]],
  how:{mode:['mode','轉右肩上的模式轉盤。'],
    ap:['front',()=>S.mode==='M'?'M 模式：食指轉握把前側的前轉盤調光圈（後轉盤調快門）。':'轉到 A，用食指轉握把前側的前轉盤。'],
    sh:['rearl',()=>S.mode==='M'?'M 模式：拇指轉機背右上的後轉盤調快門。':'轉到 S，用拇指轉機背右上的後轉盤。'],
    iso:[['wR','wheel'],'先按控制轉輪右鍵 ISO，再轉動控制轉輪。'],
    ev:['evd','拇指轉機頂最右邊的曝光補償轉盤。']}},
zve10:{n:'Sony ZV-E10',sony:1,flat:1,noevf:1,mic:1,modes:['P','Av','Tv','M'],wl:{dn:'±'},
  hump:[[-2.2,2.3,.1],[2.2,2.3,.1]],sh:[2.35,2.4],
  c:[
  ['modeb','topb',{x:2.2,y:2.42,z:-.9,r:.34,t:'MODE'},'模式切換鍵','沒有模式轉盤。按一下在 靜態／動態／S&Q 之間切換；這裡按一下會依序換 P、A、S、M。',cycleMode],
  ['rec','topb',{x:3.55,y:2.45,z:-1.7,r:.4,red:1,big:1},'MOVIE 錄影鍵','機頂的大顆紅色錄影鍵。',act.rec],
  ['c1','topb',{x:3.5,y:2.45,z:-.35,r:.27,t:'C1'},'C1 背景散焦鍵','按一下切換背景散焦：大光圈讓背景模糊，再按回到清楚。',()=>{ if(S.mode!=='Av'&&S.mode!=='M'){ setMode('Av'); } const wide=C.wide(); if(S.ap>wide+0.01){ S.ap=wide; App.msg('背景散焦：開大光圈 F'+S.ap+'，背景變模糊'); } else { S.ap=APS[Math.min(near(APS,S.ap)+6,APS.length-1)]; App.msg('背景清楚：縮小光圈 F'+S.ap); } }],
  ['shoot','shutter',{x:5.0,y:2.5,z:-2.55,ring:1},'快門鈕','半按對焦，按到底拍照。外圈是 W/T 變焦撥桿。',act.shoot],
  ['wt','wt',{x:5.0,y:2.42,z:-2.55},'W/T 變焦撥桿','往 T 拉近、往 W 拉遠。這裡撥一下會往長焦變焦。',()=>go.focal(1)],
  ['power','lever',{x:6.15,z:.55,y:2.4},'電源撥桿','機頂右側的電源撥桿。',act.power],
  ['dialc','dialY',{x:5.55,z:1.15,r:.78,h:.46,y:2.38},'機頂控制轉盤','機頂右側唯一的轉盤。A 模式調光圈，S 和 M 模式調快門。',topDial],
  ['menu','rear',{x:-4.9,y:1.75,r:.3,t:'MENU',side:1},'MENU 選單','打開選單。',act.menu],
  ['q','rear',{x:2.9,y:1.55,r:.3,t:'Fn'},'Fn 功能鍵','打開常用設定，也可以切換拍攝模式。',act.q],
  ['wheel','dialZ',{x:4.3,y:-1.15,r:1.08,in:.5},'控制轉輪','轉動調整。右鍵 ISO，下鍵曝光補償。M 模式轉動可調光圈。',wheelS],
  ['set','rear',{x:4.3,y:-1.15,r:.38,t:'●'},'中央鍵','確定選擇。',()=>{armed=null;act.q();}],
  ['wR','wdir',{x:4.3,y:-1.15,dx:1,dy:0,t:'ISO'},'右鍵 ISO','按一下選定 ISO，再轉動控制轉輪調整。',armS('iso')],
  ['wU','wdir',{x:4.3,y:-1.15,dx:0,dy:1,t:'DISP'},'上鍵 DISP','切換螢幕顯示的資訊。',act.info],
  ['wL','wdir',{x:4.3,y:-1.15,dx:-1,dy:0,t:'過片'},'左鍵 過片','選擇單張、連拍或自拍定時。',act.drive],
  ['wD','wdir',{x:4.3,y:-1.15,dx:0,dy:-1,t:'± EV'},'下鍵 ± EV','按一下選定曝光補償，再轉動控制轉輪調整 ±。',armS('ev')],
  ['play','rear',{x:2.9,y:-2.95,r:.3,t:'▶'},'播放鍵','看剛拍的照片。',act.play],
  ['del','rear',{x:5.55,y:-2.95,r:.3,t:'🗑'},'C2／刪除鍵','刪除照片，平常是 C2 自訂鍵。',act.del]],
  how:{mode:['modeb','按機頂的模式切換鍵，或按 Fn，切到想要的 P、A、S、M。'],
    ap:[()=>S.mode==='M'?'wheel':'dialc',()=>S.mode==='M'?'M 模式：轉機背的控制轉輪調光圈（機頂控制轉盤調快門）。':'切到 A，轉機頂右側的控制轉盤。'],
    sh:['dialc','切到 S 或 M，轉機頂右側的控制轉盤。'],
    iso:[['wR','wheel'],'先按控制轉輪右鍵 ISO，再轉動控制轉輪。'],
    ev:[['wD','wheel'],'先按控制轉輪下鍵 ±，再轉動控制轉輪。']}},
a6400:{n:'Sony α6400',sony:1,flat:1,evfLeft:1,flash:1,modes:['P','Av','Tv','M'],wl:{dn:'±'},
  hump:[[-2.2,2.3,.1],[2.2,2.3,.1]],sh:[2.4,2.45],
  c:[
  ['mode','dialY',{x:2.7,z:.2,r:.98,h:.72,lab:['AUTO','P','A','S','M','MR','影片','S&Q','SCN'],off:0},'模式轉盤','右肩。A 是光圈先決，S 是快門先決。'],
  ['dialc','dialY',{x:5.5,z:1.05,r:.8,h:.46,y:2.42},'機頂控制轉盤','機頂右後方。A 模式調光圈，S 和 M 模式調快門。',topDial],
  ['shoot','shutter',{x:5.0,y:2.55,z:-2.6,ring:1},'快門鈕','半按對焦，按到底拍照。外圈是電源撥桿。',act.shoot],
  ['power','ringsw',{x:5.0,y:2.48,z:-2.6},'電源撥桿','轉動快門外圈的 ON/OFF 撥桿開關機。',act.power],
  ['c1','topb',{x:3.95,y:2.5,z:-1.55,r:.26,t:'C1'},'C1 自訂鍵','可以指定成自己常用的功能。',act.c],
  ['menu','rear',{x:-5.3,y:1.8,r:.3,t:'MENU',side:1},'MENU 選單','打開選單。',act.menu],
  ['flashb','rear',{x:1.3,y:1.85,r:.24,t:'⚡'},'閃光燈彈出鍵','彈出內建閃光燈。',()=>App.msg('閃光燈彈出鍵：彈出機頂的內建閃光燈')],
  ['afsw','afsw',{x:4.55,y:1.7},'AF/MF・AEL 撥桿','撥桿切換 AF/MF 或 AEL，按中間的鍵執行。',()=>{S.mf=!S.mf;App.msg(S.mf?'已切到手動對焦 MF':'已切回自動對焦 AF');}],
  ['rec','rear',{x:6.05,y:1.85,r:.24,dot:1},'MOVIE 錄影鍵','機背右上角的紅色圓點。',act.rec],
  ['q','rear',{x:2.9,y:.25,r:.3,t:'Fn'},'Fn 功能鍵','打開常用設定。',act.q],
  ['wheel','dialZ',{x:4.3,y:-1.2,r:1.08,in:.5},'控制轉輪','轉動調整。右鍵 ISO，下鍵曝光補償。M 模式轉動調光圈。',wheelS],
  ['set','rear',{x:4.3,y:-1.2,r:.38,t:'●'},'中央鍵','確定選擇。',()=>{armed=null;act.q();}],
  ['wR','wdir',{x:4.3,y:-1.2,dx:1,dy:0,t:'ISO'},'右鍵 ISO','按一下選定 ISO，再轉動控制轉輪調整。',armS('iso')],
  ['wU','wdir',{x:4.3,y:-1.2,dx:0,dy:1,t:'DISP'},'上鍵 DISP','切換螢幕顯示的資訊。',act.info],
  ['wL','wdir',{x:4.3,y:-1.2,dx:-1,dy:0,t:'過片'},'左鍵 過片','選擇單張、連拍或自拍定時。',act.drive],
  ['wD','wdir',{x:4.3,y:-1.2,dx:0,dy:-1,t:'± EV'},'下鍵 ± EV','按一下選定曝光補償，再轉動控制轉輪調整 ±。',armS('ev')],
  ['play','rear',{x:2.9,y:-3.0,r:.3,t:'▶'},'播放鍵','看剛拍的照片。',act.play],
  ['del','rear',{x:5.55,y:-3.0,r:.3,t:'🗑'},'C2／刪除鍵','刪除照片，平常是 C2 自訂鍵。',act.del]],
  how:{mode:['mode','轉右肩上的模式轉盤。'],
    ap:[()=>S.mode==='M'?'wheel':'dialc',()=>S.mode==='M'?'M 模式：轉機背的控制轉輪調光圈（機頂控制轉盤調快門）。':'轉到 A，轉機頂右側的控制轉盤。'],
    sh:['dialc','轉到 S 或 M，轉機頂右側的控制轉盤。'],
    iso:[['wR','wheel'],'先按控制轉輪右鍵 ISO，再轉動控制轉輪。'],
    ev:[['wD','wheel'],'先按控制轉輪下鍵 ±，再轉動控制轉輪。']}}
};

const B={
canon:{n:'Canon 配置',modes:['P','Tv','Av','M'],
  hump:[[-3.1,2.6,.3],[-2.2,4.3,.7],[-1.5,4.95,.6],[1.5,4.95,.6],[2.2,4.3,.7],[3.1,2.6,.3]],sh:[3.0,3.15],
  c:[
  ['mode','dialY',{x:2.75,r:1.02,h:.75,lab:['P','Tv','Av','M','B','C1','C2','C3','▶▮','A⁺'],off:0},'模式轉盤','轉動來選 P、Tv、Av、M。Tv 是快門先決，Av 是光圈先決。'],
  ['main','dialX',{x:4.7,y:3.12,z:-1.95,r:.72,w:.95},'主轉盤','在食指後方。Av 調光圈，Tv 和 M 調快門。',d=>S.mode==='Av'?go.ap(d):S.mode==='P'?App.msg('P 模式由相機決定光圈和快門'):go.sh(d)],
  ['qd1','dialY',{x:5.45,z:1.0,r:.98,h:.5,y:3.1},'快速控制轉盤 1','在右肩後方，用拇指轉。M 調光圈，其他模式調曝光補償。',d=>S.mode==='M'?go.ap(d):go.ev(d)],
  ['qd2','dialZ',{x:4.35,y:-1.35,r:1.32,in:.78},'快速控制轉盤 2','在機背，用拇指轉。直接改 ISO。',go.iso],
  ['set','rear',{x:4.35,y:-1.35,r:.62,t:'SET'},'SET 確定鍵','確定選擇。',act.q],
  ['shoot','shutter',{x:5.1,y:3.02,z:-3.05},'快門鈕','半按對焦，按到底拍照。',act.shoot],
  ['mfn','topb',{x:4.1,y:3.05,z:-2.7,r:.2},'M-Fn 多功能鍵','按一下再轉主轉盤，可以切換 ISO、驅動和白平衡。',act.q],
  ['rec','topb',{x:3.9,y:3.17,z:-1.1,r:.24,red:1},'錄影鍵','開始和停止錄影。',act.rec],
  ['power','lever',{x:-5.2,z:.2},'電源開關','ON 開機，OFF 關機。',act.power],
  ['menu','rear',{x:-5.75,y:2.3,r:.3,t:'MENU',side:1},'MENU 選單','打開選單。',act.menu],
  ['af','rear',{x:3.85,y:2.05,r:.33,t:'AF-ON'},'AF-ON','用拇指對焦，快門鈕就只負責拍照。',act.af],
  ['lock','rear',{x:4.95,y:2.05,r:.27,t:'✱'},'✱ 曝光鎖定','先對著臉測光並鎖住，再重新構圖。',act.lock],
  ['afp','rear',{x:5.9,y:2.05,r:.27,t:'▦'},'對焦點選擇','選擇對焦的位置和範圍。',act.af],
  ['stick','stick',{x:2.75,y:1.95},'多功能搖桿','推動來移動對焦點，按下回到臉部。',act.af],
  ['q','rear',{x:3.0,y:.45,r:.3,t:'Q'},'Q 快速控制','常用設定排在螢幕兩側，點一下就能換。',act.q],
  ['info','rear',{x:5.75,y:.45,r:.27,t:'INFO'},'INFO','切換螢幕顯示的資訊。',act.info],
  ['play','rear',{x:3.0,y:-3.35,r:.3,t:'▶',blue:1},'播放鍵','看剛拍的照片。',act.play],
  ['del','rear',{x:5.75,y:-3.35,r:.3,t:'🗑',blue:1},'刪除鍵','刪除照片。',act.del]],
  how:{mode:['mode','轉右肩上的模式轉盤。'],ap:[()=>S.mode==='M'?'qd1':'main',()=>S.mode==='M'?'M 模式：拇指轉右肩後方的快速控制轉盤 1。':'先轉到 Av，再用食指轉快門後面的主轉盤。'],sh:['main','轉到 Tv 或 M，用食指轉主轉盤。'],iso:['qd2','拇指轉機背的快速控制轉盤 2。最小值再往下就是自動。'],ev:['qd1','P、Tv、Av 模式下，拇指轉右肩後方的快速控制轉盤 1。']}},
nikon:{n:'Nikon 配置',modes:['P','Tv','Av','M'],
  hump:[[-3.0,2.6,.15],[-2.1,3.5,.2],[-1.45,5.0,.25],[1.45,5.0,.25],[2.1,3.5,.2],[3.0,2.6,.15]],sh:[2.95,3.05],oled:1,
  c:[
  ['mode','dialY',{x:-5.05,r:1.05,h:.8,lab:['P','S','A','M','U1','U2','U3','AUTO'],off:0},'模式轉盤','在左肩。按住中間的鎖再轉。S 是快門先決，A 是光圈先決。'],
  ['main','dialY',{x:5.55,z:1.45,r:.95,h:.5,y:2.62,thumb:1},'主指令轉盤','機背右上，用拇指轉。S 和 M 調快門。',mainN],
  ['sub','dialX',{x:4.95,y:1.75,z:-4.0,r:.62,w:.95},'副指令轉盤','快門鈕前下方，用食指轉。A 和 M 調光圈。',d=>go.ap(d)],
  ['shoot','shutter',{x:5.05,y:3.0,z:-3.15,ring:1},'快門鈕','半按對焦，按到底拍照。外圈是電源開關。',act.shoot],
  ['power','ringsw',{x:5.05,y:2.93,z:-3.15},'電源開關','轉動快門外圈開關機。',act.power],
  ['iso','topb',{x:5.35,y:3.08,z:-1.75,r:.26,t:'ISO'},'ISO 鍵','按住 ISO 鍵，同時轉主指令轉盤。這裡按一下就會記住。',act.iso],
  ['ev','topb',{x:6.0,y:3.02,z:-1.3,r:.26,t:'±'},'± 曝光補償鍵','按住 ± 鍵，同時轉主指令轉盤。這裡按一下就會記住。',act.ev],
  ['rec','topb',{x:4.55,y:3.1,z:-1.45,r:.22,red:1},'錄影鍵','開始和停止錄影。',act.rec],
  ['play','rear',{x:-5.95,y:2.2,r:.3,t:'▶'},'播放鍵','看剛拍的照片。',act.play],
  ['del','rear',{x:-5.0,y:2.2,r:.3,t:'🗑'},'刪除鍵','刪除照片。',act.del],
  ['info','rear',{x:2.75,y:2.15,r:.27,t:'DISP'},'DISP','切換螢幕顯示的資訊。',act.info],
  ['af','rear',{x:4.05,y:1.75,r:.33,t:'AF-ON'},'AF-ON','用拇指對焦，快門鈕就只負責拍照。',act.af],
  ['stick','stick',{x:3.1,y:.95},'副選擇器','推動來移動對焦點，按下回到臉部。',act.af],
  ['q','rear',{x:4.75,y:.55,r:.3,t:'i'},'i 鍵','打開兩排常用設定。',act.q],
  ['pad','pad',{x:3.95,y:-.85,r:.95},'多重選擇器','上下左右選擇，中間是 OK。',act.q],
  ['zin','rear',{x:3.15,y:-2.3,r:.28,t:'＋'},'放大鍵','播放時放大檢查對焦。',act.zoom],
  ['zout','rear',{x:4.6,y:-2.3,r:.28,t:'－'},'縮小鍵','播放時縮小，也是說明鍵。',act.zoom],
  ['menu','rear',{x:4.6,y:-3.2,r:.3,t:'MENU'},'MENU 選單','打開選單。',act.menu],
  ['drive','rear',{x:3.15,y:-3.2,r:.28,t:'❐'},'連拍與自拍','選擇單張、連拍或自拍定時。',act.drive]],
  how:{mode:['mode','轉左肩上的模式轉盤。'],ap:['sub','轉到 A 或 M，用食指轉快門前下方的副指令轉盤。'],sh:['main','轉到 S 或 M，用拇指轉機背的主指令轉盤。'],iso:[['iso','main'],'先按快門後方的 ISO 鍵，再用拇指轉主指令轉盤。'],ev:[['ev','main'],'先按 ± 鍵，再用拇指轉主指令轉盤。']}},
sony:SB.a7iii,
fuji:{n:'FUJIFILM 配置',modes:['P','Av','Tv','M'],silver:1,
  hump:[[-2.5,2.6,.1],[-1.75,3.7,.12],[-1.25,4.7,.15],[1.25,4.7,.15],[1.75,3.7,.12],[2.5,2.6,.1]],sh:[2.85,2.85],
  c:[
  ['apr','ring',{},'光圈環','在鏡頭上。直接轉到想要的光圈，轉到 A 就交給相機。',d=>fAp(d)],
  ['shd','dialY',{x:2.75,z:.1,r:1.05,h:.72,lab:['A','8000','4000','2000','1000','500','250','125','60','30','15','8','4','2','1','T','B'],small:1},'快門轉盤','右肩的大轉盤，數字是幾分之一秒。轉到 A 就交給相機。',d=>fSh(d)],
  ['isod','dialY',{x:-4.9,z:.1,r:1.05,h:.72,lab:['A','100','200','400','800','1600','3200','6400','12800','H','C','L'],small:1},'感光度轉盤','左肩的大轉盤，直接看到 ISO 數字。',d=>fIso(d)],
  ['evd','dialY',{x:5.65,z:.75,r:.82,h:.6,lab:['3','2','1','0','-1','-2','-3'],half:1},'曝光補償轉盤','右肩角落，用拇指轉，轉到正數會變亮。',d=>go.ev(-d)],
  ['front','dialX',{x:5.05,y:1.7,z:-3.45,r:.5,w:.85},'前指令轉盤','用食指轉，以 1/3 級微調 ISO。',go.iso],
  ['rearD','dialY',{x:4.75,z:1.55,r:.72,h:.4,y:2.25,thumb:1},'後指令轉盤','用拇指轉，以 1/3 級微調快門。',go.sh],
  ['shoot','shutter',{x:5.0,y:2.95,z:-1.9,ring:1,flat:1},'快門鈕','半按對焦，按到底拍照。外圈是電源開關。',act.shoot],
  ['power','ringsw',{x:5.0,y:2.88,z:-1.9},'電源開關','轉動快門外圈開關機。',act.power],
  ['fn','topb',{x:6.05,y:2.88,z:-.6,r:.2},'Fn1 自訂鍵','可以指定成自己常用的功能。',act.c],
  ['del','rear',{x:-5.9,y:2.0,r:.27,t:'🗑'},'刪除鍵','刪除照片。',act.del],
  ['play','rear',{x:-4.95,y:2.0,r:.27,t:'▶'},'播放鍵','看剛拍的照片。',act.play],
  ['af','rear',{x:3.4,y:1.6,r:.3,t:'AF-ON'},'AF-ON','用拇指對焦，快門鈕就只負責拍照。',act.af],
  ['q','rear',{x:6.0,y:1.35,r:.24,t:'Q'},'Q 快速選單','打開常用設定。',act.q],
  ['stick','stick',{x:3.1,y:.45},'對焦桿','推動來移動對焦點，按下回到臉部。',act.af],
  ['ael','rear',{x:5.4,y:.45,r:.27,t:'AEL'},'AEL 曝光鎖定','先對著臉測光並鎖住，再重新構圖。',act.lock],
  ['pad','pad',{x:4.1,y:-1.35,r:1.0,ok:'OK'},'選擇鍵與 MENU/OK','上下左右選擇，中間是選單和確定。',act.menu],
  ['info','rear',{x:4.1,y:-3.25,r:.28,t:'DISP'},'DISP/BACK','切換資訊，或回上一頁。',act.info]],
  how:{mode:[['apr','shd'],'沒有模式轉盤。光圈環離開 A 是光圈先決，快門轉盤離開 A 是快門先決，兩個都離開就是 M。'],ap:['apr','直接轉鏡頭上的光圈環。'],sh:['shd','直接轉右肩的快門轉盤，後指令轉盤可以微調。'],iso:['isod','直接轉左肩的感光度轉盤。'],ev:['evd','拇指轉右肩角落的曝光補償轉盤。']}}};

const bb=()=>brand==='sony'?SB[model]:B[brand];

// ---------- 幾何
function smooth(g,ang=.62){ g=g.index?g.toNonIndexed():g; g.computeVertexNormals(); const p=g.attributes.position.array,n=g.attributes.normal.array,m=new Map(),o=new Float32Array(n.length),co=Math.cos(ang); for(let i=0;i<p.length;i+=3){ const k=Math.round(p[i]*500)+'_'+Math.round(p[i+1]*500)+'_'+Math.round(p[i+2]*500); (m.get(k)||m.set(k,[]).get(k)).push(i); } for(const L of m.values()) for(const i of L){ let x=0,y=0,z=0; for(const j of L) if(n[i]*n[j]+n[i+1]*n[j+1]+n[i+2]*n[j+2]>co){x+=n[j];y+=n[j+1];z+=n[j+2];} const l=Math.hypot(x,y,z)||1; o[i]=x/l;o[i+1]=y/l;o[i+2]=z/l; } g.setAttribute('normal',new T.BufferAttribute(o,3)); return g; }
function shape(P){ const s=new T.Shape(),n=P.length; for(let i=0;i<n;i++){ const a=P[(i+n-1)%n],b=P[i],c=P[(i+1)%n],r=b[2]||.01,l1=Math.hypot(a[0]-b[0],a[1]-b[1]),l2=Math.hypot(c[0]-b[0],c[1]-b[1]),r1=Math.min(r,l1*.49),r2=Math.min(r,l2*.49); const x=b[0]+(a[0]-b[0])/l1*r1,y=b[1]+(a[1]-b[1])/l1*r1; i?s.lineTo(x,y):s.moveTo(x,y); s.quadraticCurveTo(b[0],b[1],b[0]+(c[0]-b[0])/l2*r2,b[1]+(c[1]-b[1])/l2*r2); } s.closePath(); return s; }
function ext(sh,d,b=.12,seg=4){ const g=new T.ExtrudeGeometry(sh,{depth:Math.max(.01,d-2*b),bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:seg,curveSegments:10}); g.translate(0,0,-d/2+b); return smooth(g); }
const rr=(w,h,r)=>shape([[-w/2,-h/2,r],[w/2,-h/2,r],[w/2,h/2,r],[-w/2,h/2,r]]);
function lathe(P,seg=72){ return smooth(new T.LatheGeometry(P.map(p=>new T.Vector2(p[0],p[1])),seg),.5); }
const disc=(r,h,b=.06,seg=48)=>lathe([[0,0],[r,0],[r,h-b],[r-b*.35,h-b*.3],[r-b,h],[0,h]],seg);
function gear(r,h,n,dp,b=.05){ const s=new T.Shape(); for(let i=0;i<n;i++){ const a=i/n*2*PI,q=2*PI/n; [[0,r-dp],[.22,r],[.68,r],[.9,r-dp]].forEach(([f,R],j)=>{const t=a+f*q,x=Math.cos(t)*R,y=Math.sin(t)*R;i||j?s.lineTo(x,y):s.moveTo(x,y);}); } s.closePath(); const g=new T.ExtrudeGeometry(s,{depth:h-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:2,curveSegments:1}); g.translate(0,0,b); g.rotateX(-PI/2); return smooth(g,.4); }
const mesh=(g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o;};
function canvasTex(w,h,f){ const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');f(g,w,h);const t=new T.CanvasTexture(c);t.anisotropy=8;t.encoding=T.sRGBEncoding;return t; }
function noiseNormal(n,kind){ // 皮革顆粒或細噴砂
  const H=new Float32Array(n*n); if(kind==='leather'){ const cs=16,P=[]; for(let j=0;j<cs;j++)for(let i=0;i<cs;i++)P.push([(i+.15+Math.random()*.7)/cs*n,(j+.15+Math.random()*.7)/cs*n]); for(let y=0;y<n;y++)for(let x=0;x<n;x++){ const ci=x/n*cs|0,cj=y/n*cs|0;let a=1e9,b=1e9;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const q=P[((cj+j+cs)%cs)*cs+(ci+i+cs)%cs];let dx=Math.abs(q[0]-x),dy=Math.abs(q[1]-y);dx=Math.min(dx,n-dx);dy=Math.min(dy,n-dy);const d=Math.hypot(dx,dy);if(d<a){b=a;a=d;}else if(d<b)b=d;} H[y*n+x]=Math.min(1,(b-a)/(n/cs)*2.2)**.6; } } else for(let i=0;i<n*n;i++) H[i]=Math.random();
  const t=canvasTex(n,n,(g)=>{const im=g.createImageData(n,n),k=kind==='leather'?2.4:.55;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const h=(a,b)=>H[((b+n)%n)*n+(a+n)%n],dx=(h(x-1,y)-h(x+1,y))*k,dy=(h(x,y+1)-h(x,y-1))*k*-1,l=Math.hypot(dx,dy,1),i=(y*n+x)*4;im.data[i]=(dx/l*.5+.5)*255;im.data[i+1]=(dy/l*.5+.5)*255;im.data[i+2]=(1/l*.5+.5)*255;im.data[i+3]=255;}g.putImageData(im,0,0);}); t.encoding=T.LinearEncoding; t.wrapS=t.wrapT=T.RepeatWrapping; return t; }

function setup(){ T=window.THREE; T.ColorManagement.legacyMode=false; const cv=$('b3V'); R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'low-power'}); R.outputEncoding=T.sRGBEncoding; R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1.12; R.shadowMap.enabled=true; R.shadowMap.type=T.PCFSoftShadowMap; R.shadowMap.autoUpdate=false; scene=new T.Scene(); cam=new T.PerspectiveCamera(26,1.5,1,200);
  // 攝影棚：三塊柔光箱產生的反射
  const es=new T.Scene(),box=(w,h,p,k,col='#ffffff')=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(col).multiplyScalar(k),side:T.DoubleSide}));m.position.set(...p);m.lookAt(0,0,0);es.add(m);}; es.background=new T.Color(.05,.052,.058); box(16,9,[-3,13,4],7); box(5,14,[-14,3,7],5,'#eaf2ff'); box(4,15,[14,4,3],4.5,'#fff1e0'); box(12,5,[2,8,-13],5); box(9,9,[-8,2,-13],1.8); box(26,26,[0,-11,0],.18); box(14,8,[-2,5,16],2.0);
  const pm=new T.PMREMGenerator(R); env=pm.fromScene(es,.025).texture; scene.environment=env;
  const key=new T.DirectionalLight('#fff7ee',1.5); key.position.set(-7,16,10); key.castShadow=true; key.shadow.mapSize.set(1024,1024); const sc=key.shadow.camera; sc.left=sc.bottom=-11; sc.right=sc.top=11; sc.far=50; key.shadow.bias=-.0008; key.shadow.normalBias=.04; key.shadow.radius=5; scene.add(key);
  const nz=noiseNormal(256,'grain'),lt=noiseNormal(512,'leather'); nz.repeat.set(1.1,1.1); lt.repeat.set(.42,.42);
  const std=(o)=>new T.MeshStandardMaterial(o); const V2=(a)=>new T.Vector2(a,a);
  M={ body:std({color:'#242528',roughness:.56,metalness:.25,normalMap:nz,normalScale:V2(.35)}), silver:std({color:'#b9bab8',roughness:.36,metalness:.88,normalMap:nz,normalScale:V2(.16)}), leather:std({color:'#161718',roughness:.78,metalness:0,normalMap:lt,normalScale:V2(.85)}), rubber:std({color:'#121314',roughness:.86,metalness:0}), dial:std({color:'#1d1e20',roughness:.42,metalness:.6}), dialS:std({color:'#a9aaa8',roughness:.3,metalness:.9}), btn:std({color:'#34363a',roughness:.46,metalness:.15}), metal:std({color:'#c9cacb',roughness:.24,metalness:1}), dark:std({color:'#070708',roughness:.5}), red:std({color:'#b3201a',roughness:.4}), gloss:std({color:'#050607',roughness:.08,metalness:0}),
    glass:new T.MeshPhysicalMaterial({color:'#0b0e1a',roughness:.03,metalness:.2,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.5}), coat:new T.MeshPhysicalMaterial({color:'#5b2a86',roughness:.05,metalness:.75,transparent:true,opacity:.16,envMapIntensity:2.6,side:T.FrontSide}), coat2:new T.MeshPhysicalMaterial({color:'#1f8f6a',roughness:.05,metalness:.8,transparent:true,opacity:.2,envMapIntensity:2.4}) };
  scr=document.createElement('canvas'); scr.width=960; scr.height=640; sg=scr.getContext('2d'); stex=new T.CanvasTexture(scr); stex.encoding=T.sRGBEncoding; stex.anisotropy=8;
  const sh=mesh(new T.PlaneGeometry(34,34),new T.MeshBasicMaterial({map:canvasTex(256,256,(g)=>{const q=g.createRadialGradient(128,128,6,128,128,112);q.addColorStop(0,'rgba(0,0,0,.62)');q.addColorStop(.45,'rgba(0,0,0,.3)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,256,256);}),transparent:true,depthWrite:false}),0,-4.75,-1.2); sh.rotation.x=-PI/2; sh.scale.set(1,.72,1); sh.castShadow=sh.receiveShadow=false; scene.add(sh);
  build(); wire(); }

function label(t,w,h,o={}){ // 印在機身上的字
  const tx=canvasTex(256,Math.round(256*h/w),(g,W,H)=>{ g.clearRect(0,0,W,H); g.fillStyle=o.col||'#e9e9e6'; let fs=H*.8; const F=()=>g.font=t==='Q'?`700 ${fs*.9}px "Noto Sans TC",Arial,sans-serif`:`600 ${fs}px "Barlow Semi Condensed","Noto Sans TC",sans-serif`; F(); const m=g.measureText(t).width; if(m>W*.94){fs*=W*.94/m;F();} g.textAlign='center'; g.textBaseline='middle'; g.fillText(t,W/2,H*.54); }); const m=mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tx,transparent:true,roughness:.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})); m.castShadow=false; return m; }
function icon(k,s,col){ const tx=canvasTex(128,128,(g)=>{ g.strokeStyle=g.fillStyle=col; g.lineWidth=8; g.lineJoin='round'; if(k==='▶'){ g.strokeRect(22,28,84,72); g.beginPath();g.moveTo(52,46);g.lineTo(84,64);g.lineTo(52,82);g.fill(); } else if(k==='🗑'){ g.strokeRect(40,46,48,58); g.beginPath();g.moveTo(28,42);g.lineTo(100,42);g.moveTo(54,28);g.lineTo(74,28);g.moveTo(56,58);g.lineTo(56,92);g.moveTo(72,58);g.lineTo(72,92);g.stroke(); } else if(k==='▦'){ g.strokeRect(24,34,80,60); g.fillRect(56,56,16,16); } else if(k==='❐'){ g.strokeRect(24,48,60,46); g.beginPath();g.moveTo(40,34);g.lineTo(104,34);g.lineTo(104,80);g.stroke(); } }); const m=mesh(new T.PlaneGeometry(s,s),new T.MeshStandardMaterial({map:tx,transparent:true,roughness:.6,depthWrite:false})); m.castShadow=false; return m; }
const own=m=>{const c=m.clone();c.emissive=new T.Color('#ff5b3a');c.emissiveIntensity=0;return c;};
function dialFace(L,r,o){ return canvasTex(512,512,(g)=>{ const n=o.half?14:L.length; g.fillStyle=o.silver?'#c3c4c1':'#1a1b1d'; g.fillRect(0,0,512,512); g.fillStyle=o.silver?'#17181a':'#efefec'; g.textAlign='center'; g.textBaseline='middle'; L.forEach((t,i)=>{ const a=i/n*2*PI; g.save(); g.translate(256,256); g.rotate(a); const fs=o.small?(t.length>4?40:t.length>3?46:54):t.length>3?46:t.length>1?66:78; if(t==='A'||t==='AUTO'||t==='A⁺') g.fillStyle=o.silver?'#c02a1c':'#7fd86a'; g.font=`600 ${fs}px "Barlow Semi Condensed",sans-serif`; g.translate(0,196); g.rotate(o.small?PI/2*0:0); g.fillText(t,0,0,o.small?92:120); g.restore(); }); }); }
function build(){ if(root){ scene.remove(root); root.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material&&o.material.map&&o.material.map!==stex) o.material.map.dispose(); }); } root=new T.Group(); scene.add(root); ctl={}; hot=[]; picked=null; const b=bb(),top=b.silver?M.silver:M.body,hx=-1.0; const add=o=>{root.add(o);return o;};
  // 機身主體
  const [yl,yr]=b.sh; add(mesh(ext(shape([[-6.75,-4.45,.75],[6.75,-4.45,.75],[6.75,yr,brand==='canon'?1.1:.55],[-6.75,yl,brand==='canon'?1.1:.55]]),3.7,.32,5),top));
  const lea=ext(shape([[-6.82,-3.95,.6],[6.82,-3.95,.6],[6.82,b.silver?1.75:1.95,.35],[-6.82,b.silver?1.75:1.95,.35]]),2.3,.14); add(mesh(lea,M.leather,0,0,-.78));
  add(mesh(ext(shape([[-6.7,-4.4,.7],[6.7,-4.4,.7],[6.7,2.45,.4],[-6.7,2.45,.4]]),1.0,.2),M.body,0,0,1.42));
  // 稜鏡罩與觀景窗（Sony 平頂機：α6400 的觀景窗在左上角，ZV-E10 沒有觀景窗）
  if(!b.flat) add(mesh(ext(shape(b.hump.map(p=>[p[0],p[1],p[2]])),brand==='fuji'?3.9:4.7,.2,4),top,hx,0,brand==='fuji'?0:-.1));
  if(b.evfLeft){ const eyeG=new T.Group(); eyeG.position.set(-5.15,1.55,1.9); const eyeM=own(M.rubber); eyeG.add(mesh(ext(rr(2.5,1.55,.4),.55,.18,4),eyeM,0,0,.05)); eyeG.add(mesh(ext(rr(1.7,.95,.25),.08,.03),M.glass,0,0,.36)); add(eyeG); reg('evf',eyeG,eyeM,'btn',{n:'電子觀景窗（左上角）',d:'α6400 的觀景窗在機背左上角，不是中央。點這裡會回到練習場的觀景窗。',f:act.evf,ax:[0,0,1]}); }
  else if(!b.noevf){ const eyeG=new T.Group(); eyeG.position.set(hx,3.55,2.35); const eyeM=own(M.rubber); eyeG.add(mesh(ext(rr(3.5,2.1,.55),1.1,.25,5),eyeM,0,0,.1)); eyeG.add(mesh(ext(rr(2.35,1.25,.3),.1,.04),M.glass,0,0,.63)); add(eyeG); reg('evf',eyeG,eyeM,'btn',{n:'電子觀景窗',d:'把眼睛靠上去看畫面。點這裡會回到練習場的觀景窗。',f:act.evf,ax:[0,0,1]}); }
  if(b.flash){ const fl=mesh(ext(rr(2.6,1.5,.3),.9,.15,4),top,-3.3,b.sh[0]+.35,-.2); add(fl); const ft=label('⚡',.5,.4); ft.rotation.x=-PI/2; ft.position.set(-3.3,b.sh[0]+.82,-.2); add(ft); }
  if(b.mic){ const mg=new T.Group(); mg.position.set(hx,b.sh[0]+.02,-1.25); mg.add(mesh(ext(rr(3.2,1.5,.5),.22,.06),M.rubber)); mg.children[0].rotation.x=-PI/2; for(let i=0;i<3;i++){ const c=mesh(new T.CylinderGeometry(.42,.42,.12,24),M.dark,-.95+i*.95,.2,0); mg.add(c); for(let k=0;k<7;k++){ const a=k/7*2*PI; mg.add(mesh(new T.CylinderGeometry(.05,.05,.13,8),M.btn,-.95+i*.95+.22*Math.cos(a),.21,.22*Math.sin(a))); } } add(mg); }
  // 熱靴
  const hs=new T.Group(); hs.position.set(hx,b.flat?b.sh[0]+.02:b.hump[2][1]+.02,b.mic?.55:.35); hs.add(mesh(ext(rr(2.0,1.85,.08),.12,.03),M.metal)); hs.children[0].rotation.x=-PI/2; [[-.92],[.92]].forEach(([x])=>{hs.add(mesh(new T.BoxGeometry(.12,.3,1.7),M.metal,x,.15,0));hs.add(mesh(new T.BoxGeometry(.32,.06,1.7),M.metal,x*.89,.3,0));}); hs.add(mesh(new T.BoxGeometry(1.35,.06,1.6),M.dark,0,.08,0)); [[0,0],[-.35,.45],[.35,.45],[0,.45]].forEach(([x,z])=>hs.add(mesh(disc(.09,.03,.01,16),M.metal,x,.1,z-.2))); add(hs);
  // 握把
  const gz=b.silver?-3.0:-4.25, gs=shape([[3.0,1.2,.1],[3.35,-gz-.35,.95],[4.4,-gz,1.0],[6.1,-gz-.15,1.1],[6.8,2.2,.9],[6.82,.6,.1]]); const gg=ext(gs,b.silver?6.0:6.75,.3,5); gg.rotateX(-PI/2); add(mesh(gg,M.leather,0,b.silver?-1.2:-.85,0));
  if(!b.silver){ const ct=ext(shape([[3.05,1.0,.1],[3.4,-gz-.42,.9],[4.4,-gz-.08,.95],[6.05,-gz-.22,1.05],[6.72,2.2,.85],[6.72,.6,.1]]),.75,.28,5); ct.rotateX(-PI/2); add(mesh(ct,M.body,0,yr-.62,0)); }
  add(mesh(ext(shape([[-.42,-2.1,.35],[.3,-2.1,.3],[.3,1.35,.3],[-.2,1.35,.25],[-.42,.4,.5]]),.62,.24,5),M.leather,6.4,brand==='canon'?-1.55:-.75,1.9));
  // 背帶環
  [[-6.95,1],[6.95,-1]].forEach(([x])=>{const l=mesh(new T.TorusGeometry(.32,.075,12,28),M.metal,x,2.05,0);l.rotation.y=PI/2*.15;add(l);});
  // 螢幕
  const px=-1.95,py=-1.05; add(mesh(ext(rr(8.0,5.55,.35),.42,.12),M.body,px,py,1.95)); add(mesh(ext(rr(7.75,5.3,.3),.12,.04),M.gloss,px,py,2.14)); const sm=new T.MeshBasicMaterial({map:stex,toneMapped:false}); const scrM=mesh(new T.PlaneGeometry(7.2,4.8),sm,px,py,2.206); scrM.castShadow=scrM.receiveShadow=false; add(scrM); scrM.userData.screen=true; ctl._scr=scrM;
  const gl=mesh(new T.PlaneGeometry(7.7,5.25),new T.MeshPhysicalMaterial({color:'#000',transparent:true,opacity:.07,roughness:.04,metalness:0,envMapIntensity:1.6,depthWrite:false}),px,py,2.215); gl.castShadow=false; add(gl);
  if(b.oled){ const o=mesh(ext(rr(1.75,1.35,.15),.08,.03),M.gloss,2.95,3.08,.35); o.rotation.x=-PI/2; add(o); ctl._oled=document.createElement('canvas'); ctl._oled.width=350; ctl._oled.height=270; ctl._ot=new T.CanvasTexture(ctl._oled); ctl._ot.encoding=T.sRGBEncoding; const f=mesh(new T.PlaneGeometry(1.6,1.23),new T.MeshBasicMaterial({map:ctl._ot,toneMapped:false}),2.95,3.13,.35); f.rotation.x=-PI/2; f.castShadow=false; add(f); }
  lens(b,hx); b.c.forEach(c=>control(c,b,top)); R.shadowMap.needsUpdate=true; need=true; }

function lens(b,hx){ const g=new T.Group(); g.position.set(hx,-.55,-1.85); g.rotation.x=-PI/2; root.add(g); /* 之後 y 軸就是往前的光軸 */ const L=(P,m)=>{const o=mesh(lathe(P,96),m);g.add(o);return o;};
  L([[2.6,0],[3.55,0],[3.55,.18],[3.42,.3],[2.6,.3]],M.metal); const bm=b.silver?M.dialS:M.body; L([[2.9,.25],[3.3,.25],[3.3,.75],[3.2,.85],[2.9,.85]],M.body);
  let y=.85; const ring=(id,h,r,n,o)=>{ const G=new T.Group(); G.position.y=y; const m=own(o.m||M.rubber); if(o.rib!==false) G.add(mesh(gear(r,h,n,.11,.04),m)); else G.add(mesh(lathe([[r-.3,0],[r,0],[r,h-.05],[r-.05,h],[r-.3,h]],96),m)); g.add(G); y+=h; reg(id,G,m,'dial',{...o,ax:[0,1,0],r,h}); return G; };
  const band=(G,h,r,marks,y0)=>{ const tx=canvasTex(2048,128,(q,W,H)=>{ q.clearRect(0,0,W,H); q.font='600 74px "Barlow Semi Condensed",sans-serif'; q.textAlign='center'; q.textBaseline='middle'; marks.forEach(([t,a])=>{ q.fillStyle=t==='A'?'#ff6a4a':'#f0f0ec'; const u=((a/(2*PI))%1+1)%1; for(const k of [-1,0,1]){ q.save(); q.translate((u+k)*W,H/2); q.scale(1,1); q.fillText(t,0,4); q.restore(); } }); }); const m=mesh(new T.CylinderGeometry(r,r,h,96,1,true),new T.MeshStandardMaterial({map:tx,transparent:true,roughness:.6,depthWrite:false}),0,y0,0); m.castShadow=false; G.add(m); return m; };
  if(b.silver){ const G=ring('apr',.95,3.42,60,{m:M.dial,...info3('apr'),dir:-1,det:.13,idx:()=>fApA()?APS.length+1.2:near(APS,S.ap)}); band(G,.5,3.45,[...[1.4,2,2.8,4,5.6,8,11,16,22].map(v=>[''+v,near(APS,v)*.13]),['A',(APS.length+1.2)*.13]],.47); ctl.apr.base=0; L([[2.9,y-.02],[3.3,y-.02],[3.3,y+.12],[2.9,y+.12]],M.body); y+=.1; }
  const l=C.lens(),zoom=l.f[0]!==l.f[1]; const fa=f=>Math.log(f/l.f[0])/Math.log(l.f[1]/l.f[0])*1.9;
  if(zoom){ ctl._z=S.lens; const G=ring('zoom',2.0,3.62,72,{n:'變焦環',d:'改變焦距。往長焦轉，主角變大、背景也被拉近。',f:go.focal,dir:-1,det:.05,ang:()=>fa(S.focal)}); L([[3.2,y],[3.56,y],[3.56,y+.62],[3.2,y+.62]],M.body); band(g,.5,3.575,[],y+.3); const nb=new T.Group(); nb.position.y=y; g.add(nb); const mk=[16,18,24,35,50,70,85,100,135,200].filter(v=>v>=l.f[0]&&v<=l.f[1]).filter((v,i,a)=>!i||fa(v)-fa(a[i-1])>.17); band(nb,.5,3.58,mk.map(v=>[''+v,fa(v)]),.31); ctl.zoom.twin=nb; y+=.62; }
  else { L([[3.2,y],[3.5,y],[3.5,y+1.5],[3.2,y+1.5]],M.body); y+=1.5; }
  ring('focus',1.25,3.62,96,{n:'對焦環',d:'手動對焦用。轉動後會自動切到 MF。',f:go.focus,dir:-1,det:.06}); L([[2.6,y],[3.55,y],[3.7,y+.35],[3.72,y+1.15],[3.6,y+1.25],[3.35,y+1.25],[3.3,y+.9],[2.75,y+.55],[2.6,y+.5]],M.body); const w=C.wide(); const txt=label(`${l.f[0]===l.f[1]?l.f[0]:l.f[0]+'-'+l.f[1]}mm  1:${w}`,2.6,.34); txt.position.set(0,y+.72,3.12); txt.rotation.x=.42*0; g.add(txt);
  // 鏡片：一層一層的反光
  const cap=(r,y0,bulge,m)=>{ const R0=(r*r+bulge*bulge)/(2*bulge),a=Math.asin(r/R0); const q=mesh(new T.SphereGeometry(R0,64,24,0,2*PI,0,a),m,0,y0+bulge-R0,0); q.castShadow=false; g.add(q); return q; }; g.add(mesh(disc(2.65,.05,.01),M.dark,0,y-1.6,0)); L([[2.62,y-1.6],[2.62,y+.5]],M.dark).material=(()=>{const m=M.dark.clone();m.side=T.DoubleSide;return m;})(); cap(1.1,y-1.4,.25,M.glass); L([[1.1,y-1.45],[1.45,y-1.4],[1.5,y-1.1],[1.9,y-.9],[1.95,y-.6],[2.6,y-.4]],M.dark); cap(1.9,y-.75,.32,M.coat2); cap(2.6,y-.02,.5,M.coat); 
  { const tw=`${l.f[0]===l.f[1]?l.f[0]:l.f[0]+'-'+l.f[1]}mm  1:${w}     Ø 72`; const tx=canvasTex(1024,1024,(q)=>{ q.translate(512,512); q.fillStyle='#d9d9d5'; q.font='600 58px "Barlow Semi Condensed",sans-serif'; q.textAlign='center'; let a=-.95; for(const ch of tw){ const wd=q.measureText(ch).width/440; a+=wd/2; q.save(); q.rotate(a); q.fillText(ch,0,-436); q.restore(); a+=wd/2+.012; } }); const rg=mesh(new T.RingGeometry(2.2,2.72,72,1),new T.MeshStandardMaterial({map:tx,transparent:true,roughness:.6,depthWrite:false}),0,y+.515,0); const uv=rg.geometry.attributes.uv,ps=rg.geometry.attributes.position; for(let i=0;i<uv.count;i++) uv.setXY(i,ps.getX(i)/5.44+.5,ps.getY(i)/5.44+.5); rg.rotation.x=-PI/2; rg.rotation.z=PI; rg.castShadow=false; g.add(rg); }
  const mk1=(yy,rr1)=>{ const k=mesh(new T.BoxGeometry(.07,.26,.03),new T.MeshBasicMaterial({color:'#fff'}),0,yy,rr1); k.castShadow=false; g.add(k); }; if(b.silver) mk1(1.86,3.31); if(zoom) mk1(ctl.zoom.twin.position.y+.72,3.64);
  // 快拆鈕與對位點
  const dot=mesh(new T.SphereGeometry(.13,16,12),M.red,0,.3,3.5); g.add(dot); root.add(Object.assign(mesh((()=>{const q=disc(.42,.25,.08);q.rotateX(-PI/2);return q;})(),M.btn,hx+3.9*(b.silver?-1:.93),-1.6,-1.95),{})); }
const info3=id=>{ const c=bb().c.find(x=>x[0]===id); return {n:c[3],d:c[4],f:c[5]}; };
function reg(id,g,m,kind,o){ g.userData.id=id; ctl[id]={id,g,m,kind,a:0,acc:0,press:0,det:.2,dir:1,...o}; return ctl[id]; }

function control([id,type,p,n,d,f],b,top){ if(type==='ring') return; const G=new T.Group(),sil=b.silver; root.add(G); let m; const hitbox=(w,h,dp)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,dp),new T.MeshBasicMaterial({visible:false}));G.add(o);return o;}; const base={n,d,f};
  if(type==='dialY'){ m=own(sil?M.dialS:M.dial); const y=p.y!==undefined?p.y-(p.thumb?0:.02):(p.x<0?b.sh[0]:b.sh[1])-.02; G.position.set(p.x,y,p.z===undefined?.05:p.z); const sp=new T.Group(); G.add(sp); if(!p.thumb) G.add(mesh(disc(p.r+.1,.1,.04),top,0,0,0)); sp.add(mesh(gear(p.r,p.h,Math.round(p.r*44),.055,.05),m,0,.08,0)); const L=p.lab; if(L){ const f3=mesh(new T.CircleGeometry(p.r-.08,56),new T.MeshStandardMaterial({map:dialFace(L,p.r,{small:p.small,half:p.half,silver:sil}),color:sil?'#8f8f8d':'#ffffff',roughness:.6,metalness:0}),0,.085+p.h,0); f3.rotation.x=-PI/2; f3.castShadow=false; sp.add(f3); const ix=mesh(new T.BoxGeometry(.07,.03,.3),new T.MeshBasicMaterial({color:'#ffffff'}),0,.11,p.r+.22); ix.castShadow=false; G.add(ix); } else sp.add(mesh(disc(p.r-.14,.03,.01),sil?M.dialS:M.btn,0,.07+p.h,0));
    const st=2*PI/(p.half?14:(L||[]).length||20); const o={...base,ax:[0,1,0],det:st,r:p.r}; if(id==='mode'){ const md=b.modes; o.f=modeStep(md); o.idx=()=>md.indexOf(S.mode); } if(id==='shd') o.idx=()=>fShA()?0:1+nearL(FS,S.sh); if(id==='isod') o.idx=()=>S.isoAuto?0:1+nearL(FI,S.iso); if(id==='evd'&&p.lab){ o.det=2*PI/42; o.idx=()=>9-Math.round(S.comp*3); } reg(id,G,m,'dial',o); ctl[id].spin=sp; }
  else if(type==='dialX'){ m=own(sil?M.dialS:M.dial); G.position.set(p.x,p.y,p.z); G.rotation.set(0,p.z<-3?.12:0,p.z<-3?.05:0); const sp=new T.Group(); const g=gear(p.r,p.w,Math.round(p.r*40),.07,.05); g.translate(0,-p.w/2,0); g.rotateZ(-PI/2); sp.add(mesh(g,m)); G.add(sp); reg(id,G,m,'dial',{...base,ax:[1,0,0],r:p.r,det:2*PI/20}); ctl[id].spin=sp; }
  else if(type==='dialZ'){ m=own(M.dial); G.position.set(p.x,p.y,1.86); const sp=new T.Group(); const s=new T.Group(); const g=gear(p.r,.3,64,.05,.04); g.rotateX(PI/2); s.add(mesh(g,m)); const q=disc(p.r-.12,.33,.05); q.rotateX(PI/2); s.add(mesh(q,M.btn)); for(let i=0;i<4;i++){const a=i*PI/2;const dt=mesh(new T.CircleGeometry(.05,12),new T.MeshBasicMaterial({color:'#8d9198'}),Math.cos(a)*(p.r-.28),Math.sin(a)*(p.r-.28),.336);s.add(dt);} sp.add(s); G.add(sp); reg(id,G,m,'dial',{...base,ax:[0,0,1],dir:-1,r:p.r,det:2*PI/20}); ctl[id].spin=sp; }
  else if(type==='rear'){ m=own(M.btn); const set=id==='set'; G.position.set(p.x,p.y,set?2.17:1.9); const q=disc(p.r,.16,.05); q.rotateX(PI/2); G.add(mesh(q,m)); const col=p.blue?'#86b8ff':'#e9e9e6'; let t; if(p.dot){ t=mesh(disc(p.r*.5,.03,.008),M.red); t.rotation.x=PI/2; t.position.z=.17; } else if('▶🗑▦❐'.includes(p.t)){t=icon(p.t,p.r*1.35,col);t.position.z=.17;} else if(p.t.length>2&&!set){ t=label(p.t,Math.max(.6,p.r*2.3),.24,{col}); t.position.set(0,p.r+.17,.045); } else { t=label(p.t,p.r*1.3,p.r*.95,{col}); t.position.z=.168; } G.add(t); const hs=set&&isS()?p.r*2:p.r*2+.2; const h=hitbox(hs,hs,.3); h.position.z=.1; reg(id,G,m,'btn',{...base,ax:[0,0,1]}); }
  else if(type==='topb'){ m=own(p.red?M.btn:M.btn); G.position.set(p.x,p.y,p.z); if(p.z<-1.2&&!sil) G.rotation.x=-.12; G.add(mesh(disc(p.r,.17,.05),p.big?M.red:m)); if(p.red&&!p.big){const r=mesh(disc(p.r*.55,.02,.005),M.red,0,.17,0);G.add(r);} if(p.big){const r=mesh(new T.TorusGeometry(p.r*.62,.035,8,32),M.btn,0,.18,0);r.rotation.x=PI/2;G.add(r);} if(p.t){const t=label(p.t,p.r*1.5,p.r*1.0);t.rotation.x=-PI/2;t.position.y=.176;G.add(t);} const h=hitbox(p.r*2+.2,.3,p.r*2+.2); h.position.y=.1; reg(id,G,m,'btn',{...base,ax:[0,1,0]}); }
  else if(type==='shutter'){ m=own(sil?M.metal:M.metal); G.position.set(p.x,p.y,p.z); if(!p.flat) G.rotation.x=-.32; G.add(mesh(disc(.66,.14,.05),sil?M.dialS:M.body)); const c=mesh(lathe([[0,.3],[.2,.31],[.4,.35],[.47,.33],[.5,.26],[.5,.1],[0,.1]],48),m); G.add(c); reg(id,G,m,'btn',{...base,ax:[0,1,0]}); ctl[id].cap=c; }
  else if(type==='ringsw'){ m=own(sil?M.dialS:M.dial); G.position.set(p.x,p.y,p.z); if(!sil) G.rotation.x=-.32; const sp=new T.Group(); sp.add(mesh(gear(.86,.17,40,.04,.03),m)); sp.add(mesh(ext(rr(.4,.3,.08),.17,.03),m,-.92,.09,0)); sp.children[1].rotation.x=-PI/2; G.add(sp); reg(id,G,m,'btn',{...base,ax:[0,1,0],sw:sp}); }
  else if(type==='lever'){ m=own(M.dial); G.position.set(p.x,p.y!==undefined?p.y:b.sh[0]-.02,p.z); G.add(mesh(disc(.8,.1,.03),M.body)); const sp=new T.Group(); sp.add(mesh(disc(.62,.3,.06),m)); sp.add(mesh(ext(rr(.32,.95,.1),.22,.04),m,0,.36,.25)); sp.children[1].rotation.x=-PI/2; G.add(sp); const t1=label('ON',.5,.26),t2=label('OFF',.5,.26); t1.rotation.x=t2.rotation.x=-PI/2; t1.position.set(.5,.12,.98); t2.position.set(-.5,.12,.98); G.add(t1,t2); reg(id,G,m,'btn',{...base,ax:[0,1,0],sw:sp}); }
  else if(type==='stick'){ m=own(M.rubber); G.position.set(p.x,p.y,1.9); const q=disc(.5,.06,.02); q.rotateX(PI/2); G.add(mesh(q,M.dial)); const s=disc(.34,.42,.1); s.rotateX(PI/2); G.add(mesh(s,m)); for(let i=0;i<9;i++){const k=mesh(new T.SphereGeometry(.045,8,6),M.btn,(i%3-1)*.15,((i/3|0)-1)*.15,.42);G.add(k);} const h=hitbox(.9,.9,.4); h.position.z=.1; reg(id,G,m,'btn',{...base,ax:[0,0,1]}); }
  else if(type==='pad'){ m=own(M.btn); G.position.set(p.x,p.y,1.88); const q=lathe([[0,.1],[p.r*.42,.1],[p.r*.55,.14],[p.r*.9,.2],[p.r,.12],[p.r,0],[0,0]]); q.rotateX(PI/2); G.add(mesh(q,m)); const k=disc(p.r*.4,.2,.05); k.rotateX(PI/2); G.add(mesh(k,M.dial)); const t=label('OK',p.r*.52,p.r*.34); t.position.z=.206; G.add(t); for(let i=0;i<4;i++){const a=i*PI/2+PI/2;const tr=mesh(new T.CircleGeometry(.075,3),new T.MeshBasicMaterial({color:'#b9bab8'}),Math.cos(a)*p.r*.76,Math.sin(a)*p.r*.76,.205);tr.rotation.z=a;tr.castShadow=false;G.add(tr);} reg(id,G,m,'btn',{...base,ax:[0,0,1]}); }
  else if(type==='wdir'){ m=own(M.btn); const wr=(ctl.wheel&&ctl.wheel.r)||1.1; G.position.set(p.x+p.dx*wr*.74,p.y+p.dy*wr*.74,2.2); const q=disc(.2,.05,.02); q.rotateX(PI/2); G.add(mesh(q,m)); const h=hitbox(.5,.5,.3); h.position.z=.05; const t=label(p.t,.78,.3); t.position.set(p.dx*(wr*.74+.42),p.dy*(wr*.74+.36),.02); if(p.dx||p.dy) G.add(t); reg(id,G,m,'btn',{...base,ax:[0,0,1],r:.24,tag:.95}); }
  else if(type==='sideb'){ m=own(M.btn); G.position.set(p.x,p.y,p.z); const q=disc(p.r,.16,.05); q.rotateZ(-PI/2); G.add(mesh(q,m)); const r=mesh(disc(p.r*.5,.03,.008),M.red); r.rotation.z=-PI/2; r.position.x=.17; G.add(r); const h=hitbox(.3,p.r*2+.3,p.r*2+.3); h.position.x=.08; reg(id,G,m,'btn',{...base,ax:[1,0,0],r:p.r}); }
  else if(type==='afsw'){ m=own(M.btn); G.position.set(p.x,p.y,1.9); const sw=mesh(ext(rr(2.3,.62,.28),.16,.05),M.dial); G.add(sw); const lv=mesh(ext(rr(.7,.42,.16),.2,.05),M.btn,-.62,0,.12); G.add(lv); const k=disc(.27,.2,.05); k.rotateX(PI/2); G.add(mesh(k,m, .42,0,.1)); const t1=label('AF/MF',.8,.22),t2=label('AEL',.6,.22); t1.position.set(-.62,.5,.04); t2.position.set(.5,.5,.04); G.add(t1,t2); const h=hitbox(2.5,.9,.4); h.position.z=.1; reg(id,G,m,'btn',{...base,ax:[0,0,1],r:.9}); }
  else if(type==='wt'){ m=own(M.dial); G.position.set(p.x,p.y,p.z); G.rotation.x=-.32; const sp=new T.Group(); sp.add(mesh(new T.TorusGeometry(.92,.1,10,36),m)); sp.children[0].rotation.x=PI/2; const a=mesh(ext(rr(.34,.5,.1),.16,.04),m,.95,.08,.2); a.rotation.x=-PI/2; sp.add(a); G.add(sp); const t=label('W  T',.8,.24); t.rotation.x=-PI/2; t.position.set(0,.12,1.2); G.add(t); reg(id,G,m,'btn',{...base,ax:[0,1,0]}); } }

// ---------- 機背螢幕
const COL={canon:'#ff8a1f',nikon:'#ffd400',sony:'#ff8c2b',fuji:'#7fd6e8'};
function meterDraw(x,y,w,d,col){ sg.fillStyle='#fff'; for(let i=-9;i<=9;i++){const X=x+(i+9)/18*w;sg.fillRect(X-1.5,y,3,i%3?9:16);} sg.fillStyle=col; const X=x+(clamp(d*3,-9,9)+9)/18*w; sg.beginPath(); sg.moveTo(X-9,y-15); sg.lineTo(X+9,y-15); sg.lineTo(X,y-3); sg.fill(); }
function dirtyS(){ App.touch(); if(playImg||!power) paint($('view')); }
const cells=()=>brand==='canon'?[...Array(8)].map((_,i)=>[i<4?14:760,14+(i%4)*138,186,130]):[...Array(8)].map((_,i)=>[14+(i%4)*234,brand==='fuji'?150+(i>>2)*150:300+(i>>2)*128,226,brand==='fuji'?142:120]);
function paint(V){ if(!on||!sg) return; const W=960,H=640,D=C.D,col=COL[brand]; sg.fillStyle='#000'; sg.fillRect(0,0,W,H); if(!power){ stex.needsUpdate=true; need=true; return; }
  const im=playImg||V, iw=im.width||1, ih=im.height||1, k=Math.min(W/iw,H/ih); try{ sg.drawImage(im,(W-iw*k)/2,(H-ih*k)/2,iw*k,ih*k); }catch(e){}
  const F=(s,w=600)=>sg.font=`${w} ${s}px "Barlow Semi Condensed","Noto Sans TC",sans-serif`; sg.textBaseline='middle';
  if(!(info&&!qOpen)){ sg.fillStyle='#000a'; sg.fillRect(0,H-74,W,74); sg.fillStyle='#fff'; F(46); const m=sk().ml(S.mode),y=H-36; const ua=S.mode==='Av'||S.mode==='M',us=S.mode==='Tv'||S.mode==='M'; sg.textAlign='center'; if(brand==='nikon'){sg.fillStyle=col;sg.fillRect(20,y-26,66,52);sg.fillStyle='#111';} else {sg.strokeStyle='#fff';sg.lineWidth=3;sg.strokeRect(20,y-26,74,52);} sg.fillText(m,brand==='nikon'?53:57,y+2); sg.textAlign='left'; const r=App.roll[0],sh=playImg&&r?r.sh:D.sh,ap=playImg&&r?r.ap:D.ap,is=playImg&&r?r.iso:D.iso; sg.fillStyle=us?col:'#fff'; sg.fillText(fmtSh(sh),126,y+2); sg.fillStyle=ua?col:'#fff'; sg.fillText('F'+ap,292,y+2); const man=S.mode==='M'&&!S.isoAuto; if(brand==='sony'){ sg.fillStyle=man?'#fff':col; const v=man||D.clamped?D.diff:S.comp; sg.fillText((man?'M.M. ':'± ')+(v>0?'+':'')+v.toFixed(1),440,y+2); } else meterDraw(430,y-2,210,man||D.clamped?D.diff:S.comp,col); sg.textAlign='right'; F(28); sg.fillStyle=S.isoAuto?'#fff':col; sg.fillText(S.isoAuto?'ISO A':'ISO',756,y+4); F(46); sg.fillText(is,860,y+2); F(26); sg.fillStyle='#fff'; sg.fillText(sk().wb(),946,y+4); }
  if(isS()&&!playImg){ sg.fillStyle='#000b'; sg.fillRect(0,0,W,58); sg.textAlign=M640()?'center':'left'; sg.fillStyle='#fff'; F(34); sg.fillText(SM[model],M640()?W/2:18,30); sg.textAlign='right'; F(30); if(armed){ sg.fillStyle='#ffb347'; sg.fillText(armed==='iso'?'已選定：ISO ▸ 轉控制轉輪':'已選定：曝光補償 ± ▸ 轉控制轉輪',W-18,30); } else { sg.fillStyle='#c9ccc9'; sg.fillText(SB[model].flat?'平頂 APS-C':'全片幅',W-18,30); } }
  if(qOpen){ const IT=sk().IT; cells().forEach((c,i)=>{ sg.fillStyle='#121315dd'; sg.fillRect(...c); sg.strokeStyle='#8a8f95'; sg.lineWidth=2; sg.strokeRect(...c); sg.textAlign='left'; sg.fillStyle='#b9bcb9'; F(27,500); sg.fillText(IT[i][0],c[0]+14,c[1]+34); sg.fillStyle='#fff'; F(38); sg.fillText(IT[i][1](),c[0]+14,c[1]+84,c[2]-24); }); }
  if(ctl._oled){ const g=ctl._oled.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,350,270); g.fillStyle='#e8efe9'; g.font='600 92px "Barlow Semi Condensed",sans-serif'; g.textBaseline='middle'; g.textAlign='left'; g.fillText(fmtSh(D.sh),18,66,170); g.textAlign='right'; g.fillText('F'+D.ap,334,66,150); g.font='600 60px "Barlow Semi Condensed",sans-serif'; g.textAlign='left'; g.fillText((S.isoAuto?'ISO-A ':'ISO ')+D.iso,18,170,316); g.font='600 42px "Barlow Semi Condensed",sans-serif'; g.fillText(armed==='ev'?'± '+S.comp.toFixed(1):armed==='iso'?'ISO ▸':'S   ± '+S.comp.toFixed(1),18,236,316); ctl._ot.needsUpdate=true; }
  stex.needsUpdate=true; need=true; }

// ---------- 視角與畫面
const RINGS=['apr','zoom','focus'];
const VIEWS={back:[.0,.12,1],top:[.12,1.18,.98],dial:[.42,.72,.92],front:[PI-.55,.22,1.02],lens:[-.72,.72,1.05],front2:[PI+.6,.35,.95]};
function look(v,z){ const g=VIEWS[v]; let y=g[0]; while(y-view.yaw>PI) y-=2*PI; while(y-view.yaw<-PI) y+=2*PI; goal={yaw:y,pitch:g[1],d:g[2],x:0,y:0,z:0}; if(z){ const p=new T.Vector3(); root.updateMatrixWorld(); ctl[z].g.getWorldPosition(p); if(RINGS.includes(z)) {p.y+=2.6;p.z-=ctl[z].h/2;} goal.d=g[2]*.66; goal.x=(p.x+.1)*.72; goal.y=(p.y-.15)*.62; goal.z=(p.z+1.1)*.62; } document.querySelectorAll('[data-bv]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.bv===v)); need=true; }
function place(){ const a=cam.aspect,fit=Math.max(17.2/a,12.6)/2/Math.tan(cam.fov*PI/360)+3.2; const r=fit*view.d,cp=Math.cos(view.pitch); const t=new T.Vector3(-.1+view.x,.15+view.y,-1.1-.6*Math.abs(Math.sin(view.yaw))+view.z); cam.position.set(t.x+Math.sin(view.yaw)*cp*r,t.y+Math.sin(view.pitch)*r,t.z+Math.cos(view.yaw)*cp*r); cam.lookAt(t); cam.updateMatrixWorld(); }
function size(){ const b=$('b3').getBoundingClientRect(); if(b.width<10) return; const pr=Math.min(App.small?2:2,window.devicePixelRatio||1); if(size.w!==b.width||size.h!==b.height){ size.w=b.width; size.h=b.height; R.setPixelRatio(pr); R.setSize(b.width,b.height,false); cam.aspect=b.width/b.height; cam.updateProjectionMatrix(); need=true; } }
let lt=0; function loop(t){ if(!on) return; raf=requestAnimationFrame(loop); if($('shootPage').hidden||document.hidden) return; const dt=Math.min(.2,(t-lt)/1000||0); lt=t; size(); const e=1-Math.exp(-dt*9),e2=1-Math.exp(-dt*22);
  if(goal){ let q=0; for(const k of ['yaw','pitch','d','x','y','z']){ const v=goal[k]-view[k]; view[k]+=v*e; q+=Math.abs(v); } if(q<.002) goal=null; need=true; }
  if(armed&&t-armT>6000) armed=null;
  for(const id in ctl){ const c=ctl[id]; if(!c.g) continue; const tg=c.ang?c.ang()*1:c.idx?c.idx()*c.det:c.tg||0; const want=(c.dir<0?-1:1)*tg, dv=want-c.a; if(Math.abs(dv)>1e-3){ c.a+=dv*e2; const o=c.spin||c.g; const ax=c.ax[0]?'x':c.ax[1]?'y':'z'; o.rotation[ax]=c.a+(c.off||0); if(c.twin) c.twin.rotation.y=c.a; need=true; } if(c.sw){ const w=power?(brand==='canon'?.45:-.5):(brand==='canon'?-.45:.1),v=w-c.sw.rotation.y; if(Math.abs(v)>1e-3){c.sw.rotation.y+=v*e2;need=true;} } if(c.press>0){ c.press=Math.max(0,c.press-dt*5); const s=-Math.sin(c.press*PI)*.09; const o=c.cap||c.g; if(!c.p0) c.p0=o.position.clone(); o.position.copy(c.p0); if(c.cap) o.position.y+=s; else {o.position.x+=c.ax[0]*s;o.position.y+=c.ax[1]*s;o.position.z+=c.ax[2]*s;} need=true; } const hl=hot.includes(id)?.32+.3*Math.sin(t/230):picked===id?.16:armed&&(id===armed||id==='main'||(isS()&&(id==='wheel'||id===(armed==='iso'?'wR':'wD')||(id==='dialc'&&armed==='iso'))))?.3:0; if(c.m.emissiveIntensity!==hl){ c.m.emissiveIntensity=hl; need=true; } }
  if(!need) return; need=false; place(); R.render(scene,cam); tags(); }
const W3=()=>new T.Vector3(); function toS(p){ const v=p.clone().project(cam); return [(v.x*.5+.5)*size.w,(.5-v.y*.5)*size.h,v.z]; }
const MAJOR=['mode','main','qd1','qd2','sub','evd','front','rearl','wheel','apr','shd','isod','rearD','shoot','iso','ev','q','zoom','focus','power'];
function tags(){ const ids=labels?MAJOR.filter(i=>ctl[i]):hot.length?hot:picked&&ctl[picked]?[picked]:[]; const box=$('b3L'); const key=ids.join(); if(box.dataset.k!==key+brand){ box.dataset.k=key+brand; box.innerHTML=ids.map(i=>`<span data-i="${i}">${ctl[i].n}</span>`).join(''); } const put=[]; box.querySelectorAll('span').forEach(s=>{ const c=ctl[s.dataset.i]; const p=W3(); c.g.getWorldPosition(p); if(RINGS.includes(c.id)){ p.y+=3.4; p.z-=c.h/2; } const n=new T.Vector3(...(c.id==='main'&&c.ax[0]||c.ax[0]?[0,.5,-.8]:c.ax)); if(RINGS.includes(c.id)) n.set(0,1,0); const vis=n.dot(cam.position.clone().sub(p).normalize())>.05; s.hidden=!vis; if(!vis) return; const q=toS(p),u=toS(p.clone().add(new T.Vector3(0,1,0).applyQuaternion(cam.quaternion))),px=Math.abs(u[1]-q[1]); let x=clamp(q[0],46,size.w-46),y=c.id==='wD'?q[1]+34+(c.tag||.35)*px*1.1:q[1]-18-(RINGS.includes(c.id)?.2:c.tag||c.r||.35)*px*1.05; for(let k=0;k<8;k++){ const o=put.find(r=>Math.abs(r[0]-x)<(r[2]+s.offsetWidth)/2+4&&Math.abs(r[1]-y)<26); if(!o) break; y=o[1]-27; } y=Math.max(14,y); put.push([x,y,s.offsetWidth]); s.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`; }); }

// ---------- 操作
function sync(){ App.refresh(); }
function step(id,d){ const c=ctl[id]; if(!c||!c.f) return; if(!power){ App.msg('電源是關的，先打開電源'); return; } if(id!=='main'&&id!=='wheel'&&!(armed==='iso'&&(id==='dialc'||(isS()&&model==='a7iii'&&(id==='front'||id==='rearl'))))) armed=null; c.f(d,true); if(!c.idx&&!c.ang) c.tg=(c.tg||0)+d*c.det; if(navigator.vibrate) try{navigator.vibrate(6);}catch(e){} hot=[]; sync(); }
function press(id){ const c=ctl[id]; if(!c) return; c.press=1; if(!power&&id!=='power') App.msg('電源是關的，先打開電源'); else c.f(); if(hot.includes(id)) hot=hot.filter(x=>x!==id); sync(); dirtyS(); }
function pick(id){ picked=id; card(); need=true; }
function wire(){ const box=$('b3'),ray=new T.Raycaster(); let dr=null; const pts=new Map(); let pinch=0; const at=e=>{const b=box.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];};
  const hit=p=>{ place(); ray.setFromCamera({x:p[0]/size.w*2-1,y:1-p[1]/size.h*2},cam); const h=ray.intersectObject(root,true); for(const x of h){ if(x.object.userData.screen) return {scr:x.uv}; let o=x.object; if(o.material.opacity<.2) continue; while(o&&o!==root){ if(o.userData.id) return {id:o.userData.id}; o=o.parent; } if(near2(x.point)) return {id:near2(x.point)}; return {}; } return {}; };
  const near2=q=>{ let b=null,bd=App.small||matchMedia('(pointer:coarse)').matches?.55:.18; for(const id in ctl){ const c=ctl[id]; if(!c.g||['apr','zoom','focus','evf'].includes(id)) continue; const p=W3(); c.g.getWorldPosition(p); const d=p.distanceTo(q)-(c.r||.3); if(d<bd){bd=d;b=id;} } return b; };
  box.addEventListener('pointerdown',e=>{ e.stopPropagation(); e.preventDefault(); box.setPointerCapture(e.pointerId); const p=at(e); pts.set(e.pointerId,p); if(pts.size===2){ const [a,b]=[...pts.values()]; pinch=Math.hypot(a[0]-b[0],a[1]-b[1])/1; dr=null; return; } const h=hit(p); goal=null; dr={p,p0:p,h,mv:false,acc:0}; if(h.id&&ctl[h.id].kind==='dial'){ const c=ctl[h.id],o=W3(); c.g.getWorldPosition(o); const ax=new T.Vector3(...c.ax).applyQuaternion(c.g.getWorldQuaternion(new T.Quaternion())).normalize(); if(RINGS.includes(c.id)) ax.set(0,0,-1); const v=cam.position.clone().sub(o).normalize(),dot=ax.dot(v); dr.c=toS(o); if(Math.abs(dot)>.6) dr.ang=Math.sign(dot); else { const t=ax.clone().cross(v).normalize(),q=toS(o.clone().add(t.multiplyScalar(1))); dr.t=[q[0]-dr.c[0],q[1]-dr.c[1]]; const l=Math.hypot(...dr.t)||1; dr.t=[dr.t[0]/l,dr.t[1]/l]; dr.px=l*(c.r||1); } } });
  box.addEventListener('pointermove',e=>{ const p=at(e); if(!pts.has(e.pointerId)){ if(e.pointerType==='mouse'&&!e.buttons){ const n=performance.now(); if(n-(wire.h||0)<70) return; wire.h=n; const h=hit(p); box.style.cursor=h.id?(ctl[h.id].kind==='dial'?'grab':'pointer'):h.scr?'crosshair':'move'; box.title=h.id?ctl[h.id].n:''; } return; } pts.set(e.pointerId,p); if(pts.size===2){ const [a,b]=[...pts.values()],n=Math.hypot(a[0]-b[0],a[1]-b[1]); if(pinch) view.d=clamp(view.d*pinch/n,.45,1.5); pinch=n; need=true; return; } if(!dr) return; const dx=p[0]-dr.p[0],dy=p[1]-dr.p[1]; if(!dr.mv&&Math.hypot(p[0]-dr.p0[0],p[1]-dr.p0[1])<6) return; dr.mv=true; const c=dr.h.id&&ctl[dr.h.id]; if(c&&c.kind==='dial'){ let da; if(dr.ang){ const a=(q)=>Math.atan2(-(q[1]-dr.c[1]),q[0]-dr.c[0]); da=a(p)-a(dr.p); if(da>PI)da-=2*PI; if(da<-PI)da+=2*PI; da*=dr.ang; } else da=(dx*dr.t[0]+dy*dr.t[1])/Math.max(18,dr.px); dr.acc+=da*c.dir; const s=Math.max(c.det,c.id==='focus'||c.id==='zoom'?.05:.2); if(picked!==c.id) pick(c.id); while(Math.abs(dr.acc)>=s){ const d=Math.sign(dr.acc); dr.acc-=d*s; step(c.id,d); } } else { view.yaw-=dx*.0075; view.pitch=clamp(view.pitch+dy*.0065,-.35,1.42); document.querySelectorAll('[data-bv]').forEach(b=>b.setAttribute('aria-pressed','false')); need=true; } dr.p=p; });
  const up=e=>{ pts.delete(e.pointerId); if(pts.size<2) pinch=0; if(dr&&!dr.mv&&e.type==='pointerup'){ const h=dr.h; if(h.id){ pick(h.id); if(ctl[h.id].kind==='btn') press(h.id); } else if(h.scr&&power){ if(qOpen){ const x=h.scr.x*960,y=(1-h.scr.y)*640,i=cells().findIndex(c=>x>c[0]&&x<c[0]+c[2]&&y>c[1]&&y<c[1]+c[3]); if(i>=0) sk().IT[i][2](); else qOpen=false; sync(); } else if(playImg) playImg=null; else { const V=$('view'),k=Math.min(960/V.width,640/V.height),u=(h.scr.x*960-(960-V.width*k)/2)/(V.width*k),v=((1-h.scr.y)*640-(640-V.height*k)/2)/(V.height*k); if(u>0&&u<1&&v>0&&v<1) App.tapFocus(u,v); } dirtyS(); } } dr=null; };
  box.addEventListener('pointerup',up); box.addEventListener('pointercancel',up);
  box.addEventListener('wheel',e=>{ e.preventDefault(); e.stopPropagation(); const h=hit(at(e)); if(h.id&&ctl[h.id].kind==='dial'){ const t=performance.now(); if(t-(wire.t||0)<55) return; wire.t=t; pick(h.id); step(h.id,e.deltaY<0?1:-1); } else { view.d=clamp(view.d*(1+Math.sign(e.deltaY)*.06),.45,1.5); need=true; } },{passive:false}); }

// ---------- 右側面板
const HOW=[['mode','模式'],['ap','光圈'],['sh','快門'],['iso','ISO'],['ev','曝光補償'],['shoot','拍照']];
const VW={mode:'top',main:'dial',qd1:'dial',qd2:'back',sub:'front',evd:'top',front:'front',rearl:'dial',wheel:'back',apr:'lens',shd:'top',isod:'top',iso:'top',ev:'top',shoot:'top',rearD:'dial',dialc:'top',modeb:'top',wR:'back',wD:'back',wU:'back',wL:'back'};
const val=()=>{ const D=C.D; return {mode:sk().ml(S.mode),ap:'F'+D.ap,sh:fmtSh(D.sh),iso:(S.isoAuto?'自動 ':'')+D.iso,ev:(S.comp>0?'+':'')+S.comp.toFixed(1)}; };
let ask=null,tk=null; const v_=x=>typeof x==='function'?x():x;
const TK=[['ap','把模式切到光圈先決',()=>S.mode==='Av','mode'],['ap','光圈開到 F2.8',()=>S.mode==='Av'&&S.ap===2.8,'ap'],['ev','讓照片亮 1 級，曝光補償 +1',()=>Math.abs(S.comp-1)<.02,'ev'],['iso','ISO 固定在 800',()=>!S.isoAuto&&S.iso===800,'iso'],['sh','改成快門先決，快門 1/500',()=>S.mode==='Tv'&&Math.abs(S.sh*500-1)<.02,'sh'],['shoot','按下快門',()=>false,'shoot']];
function hint(k){ ask=k; const h=bb().how[k]||['shoot','食指半按對焦，再按到底。']; hot=[].concat(v_(h[0])); picked=null; labels=false; const hh=hot.length>1&&brand==='fuji'?hot[1]:hot[0]; look(k==='shoot'?'top':VW[hh]||'dial',hh); document.querySelectorAll('[data-bv]').forEach(b=>b.setAttribute('aria-pressed','false')); panel(); need=true; }
function check(){ if(!tk) return; if(tk.i<TK.length&&TK[tk.i][2]()) next(); }
function next(){ tk.i++; if(tk.i>=TK.length){ const d=App.store.get('b3',{}); const dk0=dk(); if(!(dk0 in d)||tk.h<d[dk0]) d[dk0]=tk.h; App.store.set('b3',d); App.msg(tk.h?`六個動作都完成，看了 ${tk.h} 次提示`:'六個動作都完成，完全沒看提示'); tk.end=true; } else App.msg('做到了，下一個動作'); hot=[]; ask=null; panel(); }
function card(){ const e=$('b3C'); if(!e) return; const c=picked&&ctl[picked],q=val(); document.querySelectorAll('#b3H [data-h]').forEach(b=>{ const s=b.querySelector('span'); if(s) s.textContent=q[b.dataset.h]||''; }); if(!c){ e.hidden=true; return; } e.hidden=false; e.innerHTML=`<b>${c.n}</b><p>${c.d}</p>${c.kind==='dial'?'<div class="pm"><button type="button" data-d="-1" aria-label="往回轉一格">－</button><span>轉一格</span><button type="button" data-d="1" aria-label="往前轉一格">＋</button></div>':'<button type="button" class="ghost" data-p="1">按一下</button>'}`; e.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const d=+b.dataset.d;step(c.id,d);const n=$('b3C').querySelector(`[data-d="${d}"]`);if(n)n.focus();}); const p=e.querySelector('[data-p]'); if(p) p.onclick=()=>press(c.id); }
const dk=()=>brand==='sony'?'sony-'+model:brand;
function panel(){ const e=$('pBody'),b=bb(),done=App.store.get('b3',{}); const h=ask&&(b.how[ask]||['shoot','食指半按對焦，再按到底。']);
  const how=h?`<p class="b3how" role="status">${v_(h[1])}</p>`:'', run=tk&&!tk.end;
  const task=run?`<div class="b3t"><small>第 ${tk.i+1} 個動作，共 ${TK.length} 個</small><b>${TK[tk.i][1]}</b><button type="button" class="ghost" id="b3Hint">提示在哪裡</button><button type="button" class="ghost" id="b3End">結束練習</button></div>${how}`:`<h2>機身練習</h2><p class="note">六個常用動作，直接在機身上做。${dk() in done?`這台做過了，最少看 ${done[dk()]} 次提示。`:''}</p><button type="button" class="btn" id="b3Go">${dk() in done?'再練一次':'開始練習'}</button>`;
  e.innerHTML=`<div class="seg" id="b3B" role="group" aria-label="機身配置">${Object.keys(B).map(k=>`<button type="button" data-b="${k}" aria-pressed="${k===brand}">${sk().SK[k].n}</button>`).join('')}</div>${brand==='sony'?`<div class="b3M" id="b3M" role="group" aria-label="Sony 實機型號"><small>Sony 實機</small>${SMS.map(([k,t,s])=>`<button type="button" data-m="${k}" aria-pressed="${k===model}"><b>${t}</b><span>${s}</span></button>`).join('')}</div>`:''}${run?task:''}
  <h2>想調什麼？</h2><div id="b3H">${HOW.map(([k,t])=>`<button type="button" data-h="${k}" aria-pressed="${ask===k}"><b>${t}</b><span></span></button>`).join('')}</div>${run?'':how}
  <div id="b3C" hidden></div>${run?'':task}
  <label class="sw"><input type="checkbox" id="b3N" ${labels?'checked':''}><i></i>標示轉盤名稱</label><p class="note">拖曳空白處轉動機身，拖曳轉盤改設定，按鍵用點的。機身是重畫的教學示意，${brand==='sony'?`目前是 ${SM[model]}，按鍵位置依這台實機排列。`:'按鍵位置依各廠牌常見機型整理，不同型號會有差異。'}</p>`;
  e.querySelectorAll('[data-b]').forEach(x=>x.onclick=()=>{ setBrand(x.dataset.b); }); e.querySelectorAll('[data-m]').forEach(x=>x.onclick=()=>{ setModel(x.dataset.m); const n=$('b3M')&&$('b3M').querySelector(`[data-m="${x.dataset.m}"]`); if(n) n.focus({preventScroll:true}); }); e.querySelectorAll('[data-h]').forEach(x=>x.onclick=()=>{ hint(x.dataset.h); const n=e.querySelector(`[data-h="${x.dataset.h}"]`); if(n) n.focus({preventScroll:true}); });
  if($('b3Go')) $('b3Go').onclick=()=>{ Object.assign(S,{mode:'P',isoAuto:true,comp:0}); if(C.scene().auto){} power=true; tk={i:0,h:0}; ask=null; hot=[]; sync(); panel(); $('panels').scrollTop=0; }; if($('b3Hint')) $('b3Hint').onclick=()=>{ tk.h++; const i=tk.i; hint(i===4&&S.mode!=='Tv'&&brand!=='fuji'?'mode':i===1&&S.mode!=='Av'?'mode':TK[i][3]); }; if($('b3End')) $('b3End').onclick=()=>{ tk=null; hot=[]; panel(); };
  $('b3N').onchange=x=>{ labels=x.target.checked; need=true; }; card(); }
function setModel(k){ if(!SM[k]) return; model=k; App.store.set('b3sony',k); tk=null; ask=null; armed=null; qOpen=false; if(brand!=='sony'){ brand='sony'; sk().set('sony'); App.store.set('skin','sony'); } if(on){ build(); panel(); App.refresh(); need=true; } }
function setBrand(k){ brand=k; tk=null; ask=null; armed=null; qOpen=false; sk().set(k); App.store.set('skin',k); if(on){ build(); panel(); App.refresh(); need=true; } }
let ld=null; const lib=()=>window.THREE?Promise.resolve():ld||(ld=new Promise((r,j)=>{const s=document.createElement('script');s.src='lib/three.min.js';s.onload=r;s.onerror=()=>{ld=null;j(new Error('three'));};document.head.append(s);}));
async function toggle(v){ v=v===undefined?!on:v; if(v===on) return; if(v){ $('b3B0').disabled=true; $('b3B0').textContent='載入中'; try{ await lib(); if(document.fonts) await document.fonts.load('600 40px "Barlow Semi Condensed"').catch(()=>{}); if(!B[sk().k]) sk().set('canon'); brand=sk().k; document.body.classList.add('b3on'); on=true; if(!T) setup(); else build(); }catch(e){ console.warn(e); on=false; document.body.classList.remove('b3on'); App.msg('這台裝置開不了 3D 機身'); btn(); return; } btn(); view={yaw:.75,pitch:.5,d:1.15,x:0,y:0,z:0}; look('back'); App.tab('Body'); panel(); App.refresh(); dirtyS(); lt=performance.now(); raf=requestAnimationFrame(loop); }
  else { on=false; cancelAnimationFrame(raf); document.body.classList.remove('b3on'); btn(); App.tab('Exp'); App.refresh(); } }
function btn(){ const b=$('b3B0'); b.disabled=false; b.textContent=on?'觀景窗':'3D 機身'; b.setAttribute('aria-pressed',on); }
function shot(r,got){ App.loadImg(r.url).then(i=>{playImg=i;dirtyS();}); if(tk&&!tk.end&&tk.i===TK.length-1) next(); else App.msg(`拍好了，${r.rev.score} 分。${got&&got.length?'這張也放進專輯了。':''}「照片」分頁看講評`,3600); return true; }
$('b3B0').onclick=()=>toggle(); document.querySelectorAll('[data-bv]').forEach(b=>b.onclick=()=>look(b.dataset.bv));
window.Body3D={at(id){ place(); const p=new T.Vector3(); ctl[id].g.getWorldPosition(p); if(RINGS.includes(id)){ p.y+=3.4; p.z-=ctl[id].h/2; } else if(ctl[id].ax[2]) p.x+=ctl[id].r*.82; const q=toS(p),b=$('b3').getBoundingClientRect(); return [q[0]+b.left,q[1]+b.top]; },get goal(){return goal;},get on(){return on;},toggle,paint,shot,look,hint,step,press,setBrand,get ctl(){return ctl;},get brand(){return brand;},setModel,get model(){return model;},lensChanged(){ if(on&&T&&ctl._l!==S.lens){ const k=picked; build(); ctl._l=S.lens; picked=k; } },sync:()=>{if(on){card();check();}}};
})();
