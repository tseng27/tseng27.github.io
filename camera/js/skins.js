/* 相機介面：依各廠牌的操作習慣排列參數。版面為重新繪製的教學示意，不是原廠軟體。 */
(function(){
'use strict';
const C=window.Cam, S=C.S, {clamp}=C;
// 模式的順序和名稱、設定選單的叫法
const SK={
  std:{n:'標準',m:['P','Av','Tv','M'],q:'設定'},
  canon:{n:'Canon',m:['P','Tv','Av','M'],q:'Q',t:'Canon 把光圈先決寫成 Av、快門先決寫成 Tv。按 Q 開快速控制，設定排在畫面兩側。'},
  nikon:{n:'Nikon',m:['P','Tv','Av','M'],l:{Av:'A',Tv:'S'},q:'i',t:'Nikon 用 S 代表快門先決、A 代表光圈先決。按 i 會在畫面下方打開兩排設定。'},
  sony:{n:'Sony',m:['P','Av','Tv','M'],l:{Av:'A',Tv:'S'},q:'Fn',t:'Sony 的參數排在畫面最下面，可以調的數字是橘色。按 Fn 打開十二格功能，這裡放最常用的八格。'},
  fuji:{n:'FUJIFILM',m:['P','Av','Tv','M'],l:{Av:'A',Tv:'S'},q:'Q',t:'FUJIFILM 很多機身沒有模式轉盤：光圈環轉到 A、快門轉盤轉到 A，兩個都是 A 就等於 P。曝光指示在畫面左邊直立。'}
};
let k='std';
const cur=()=>SK[k], ml=m=>(cur().l&&cur().l[m])||m;
const WBN={auto:'AWB','5500':'晴天','6500':'陰天','7500':'陰影','3200':'鎢絲燈','4200':'日光燈'}, wb=()=>S.wb==='k'?S.wbK+'K':WBN[S.wb], MET={eval:'整個畫面',center:'中央重點',spot:'點測光'};
function scale(d,bl,vert){ let h=`<span class="meter${vert?' vert':''}" aria-label="曝光指示 ${d.toFixed(1)} 級">`; for(let i=-9;i<=9;i++){ const v=vert?-i:i,M=v%3===0,on=Math.round(clamp(d*3,-9,9))===v; h+=`<span class="${M?'j':''}">${on?`<em class="${bl?'blink':''}">${vert?'◀':'▼'}</em>`:''}<b></b><small>${M?(v===0?'0':(vert||k==='canon')&&Math.abs(v)===9?(v>0?'+3':'-3'):Math.abs(v/3)):''}</small></span>`; } return h+'</span>'; }
/* o:{sh,ap,iso,isoAuto,d,bl,shake,fl} */
function lcd(o){ const ua=S.mode==='Av'||S.mode==='M',us=S.mode==='Tv'||S.mode==='M', m=`<span class="md">${ml(S.mode)}</span>`, sh=`<span class="${o.shake?'warn ':''}${us?'ed':''}">${o.sh}</span>`, ap=`<span class="${ua?'ed':''}">F${o.ap}</span>`, sc=scale(o.d,o.bl), w=`<span class="wb">${wb()}</span>`, fl=o.fl?'<span class="fl">⚡\uFE0E</span>':'', iso=(p)=>`<span class="${o.isoAuto?'':'ed'}"><small>${p}</small> ${o.iso}</span>`, ev=`<span class="${S.mode==='M'&&!S.isoAuto?'':'ed'}">${S.mode==='M'&&!S.isoAuto?'M.M.':'±'} ${o.d>0?'+':''}${o.d.toFixed(1)}</span>`;
  if(k==='canon') return m+sh+ap+sc+iso(o.isoAuto?'ISO A':'ISO')+w+fl;
  if(k==='nikon') return m+sh+ap+sc+w+iso(o.isoAuto?'ISO-A':'ISO')+fl;
  if(k==='sony') return m+sh+ap+ev+iso(o.isoAuto?'ISO AUTO':'ISO')+w+fl;
  if(k==='fuji') return m+sh+ap+iso(o.isoAuto?'ISO A':'ISO')+w+fl;
  return m+sh+ap+sc+iso('ISO')+w+fl; }
function osd(o){ const e=document.getElementById('osd'); e.innerHTML=k==='fuji'?scale(o.d,o.bl,true):''; }
// 快速設定：八格，點一下換下一個
const nextOf=(a,v)=>a[(a.findIndex(x=>String(x)===String(v))+1)%a.length];
const IT=[
  ['白平衡',wb,()=>{S.wb=nextOf(['auto','5500','6500','7500','3200','4200'],S.wb);}],
  ['測光',()=>MET[S.meter],()=>{S.meter=nextOf(['eval','center','spot'],S.meter);C.resetMeter();}],
  ['對焦',()=>S.mf?'手動 MF':'自動 AF',()=>{S.mf=!S.mf;if(!S.mf)S.afOn=S.who==='none'?'spot':'face';}],
  ['ISO 自動',()=>S.isoAuto?'開':'關',()=>{S.iso=C.D.iso;S.isoAuto=!S.isoAuto;}],
  ['閃燈',()=>S.flash.on?'開':'關',()=>{S.flash.on=!S.flash.on;}],
  ['三腳架',()=>S.tripod?'開':'關',()=>{S.tripod=!S.tripod;}],
  ['減光鏡',()=>S.nd?'ND'+({3:8,6:64,10:1000})[S.nd]:'無',()=>{S.nd=nextOf([0,3,6,10],S.nd);}],
  ['構圖線',()=>S.grid?'開':'關',()=>{S.grid=!S.grid;}]
];
function quick(open){ const e=document.getElementById('quick'); if(open!==undefined) e.hidden=!open; if(e.hidden) return; e.innerHTML=IT.map((x,i)=>`<button type="button" data-i="${i}"><small>${x[0]}</small><b>${x[1]()}</b></button>`).join(''); e.querySelectorAll('button').forEach(b=>b.onclick=ev=>{ev.stopPropagation();IT[+b.dataset.i][2]();App.refresh();const n=document.querySelector(`#quick [data-i="${b.dataset.i}"]`);if(n)n.focus();}); }
function set(n){ if(!SK[n]) n='std'; k=n; document.body.dataset.skin=k; const box=document.getElementById('modes'); box.innerHTML=cur().m.map(m=>`<button type="button" data-m="${m}">${ml(m)}</button>`).join(''); document.getElementById('qb').textContent=cur().q; document.getElementById('skinT').textContent=cur().t?cur().t+'版面為教學示意，不是原廠軟體。':''; document.getElementById('skinT').hidden=!cur().t; document.getElementById('skin').value=k; }
window.Skins={SK,IT,set,ml,lcd,osd,quick,wb,get k(){return k;}};
})();
