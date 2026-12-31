'use strict';
// 人像打光：十六種經典打光、猜光源挑戰、作品圖卡、AI 提示詞
const $ = i => document.getElementById(i), RAD = Math.PI / 180, W = '#ffffff';
const off = {on: false, az: 0, el: 0, int: 0, size: .2, col: W};
const P = (id, zh, en, see, feel, key, more = {}) => ({id, zh, en, see, feel, st: {key: {on: true, az: 0, el: 0, int: 1, size: .12, col: W, gobo: 'none', ...key}, fill: {...off, az: 40, el: 5, int: .4, size: .8, ...more.fill}, rim: {...off, az: 150, el: 30, int: 1, ...more.rim}, amb: more.amb ?? .1, bg: more.bg ?? .3, bgc: more.bgc || W, yaw: more.yaw || 0}});
const PRE = [
P('rembrandt', '林布蘭光', 'Rembrandt', '暗的那側臉頰，眼睛下方有一塊倒三角形的亮面。鼻影要和臉頰的陰影連在一起。', '沉穩、有故事，常見於古典肖像。', {az: -49, el: 42}, {amb: .06}),
P('butterfly', '蝴蝶光', 'Butterfly', '光在正前上方，鼻子正下方出現對稱的小影子，顴骨變明顯。', '優雅、光鮮，常用在美妝與時尚。', {el: 48, size: .2}, {amb: .22, bg: .5}),
P('loop', '環形光', 'Loop', '鼻影往斜下方落，但沒有碰到臉頰的陰影。和林布蘭光比比看。', '自然、親切，最常用的人像光。', {az: -34, el: 28, size: .2}, {amb: .25, bg: .5}),
P('split', '側光', 'Split', '光從正側面來，明暗以鼻梁為界，臉被切成兩半。', '衝突、神祕，有雙重性格的感覺。', {az: -90, el: 4}, {amb: .04, bg: .2}),
P('three', '三點打光', 'Three-point', '主光塑形，補光讓暗部看得見，輪廓光把頭髮和肩膀從背景分開。逐一關燈看看差別。', '清楚、專業，訪談與影視的基礎。', {az: -42, el: 30, size: .3}, {fill: {on: true, az: 45, el: 8, int: .35}, rim: {on: true, az: 150, el: 35, int: 1.3}, bg: .35}),
P('rim', '輪廓光', 'Rim light', '光在斜後方，只有邊緣發亮，五官藏在暗處。', '疏離、懸疑，適合登場或預告。', {az: -152, el: 24, int: 1.7}, {rim: {on: true, az: 155, el: 24, int: 1.1}, amb: .02, bg: .08}),
P('sil', '剪影', 'Silhouette', '人沒有受光，只剩背景亮。注意頭髮和肩膀的外形。', '匿名、留白，讓觀眾自己想像。', {on: false, az: 180, el: 0}, {amb: 0, bg: 1, bgc: '#ff8a5c', yaw: 18}),
P('under', '底光', 'Underlight', '影子往上跑，眉骨和鼻梁上方變暗。和我們習慣的陽光方向相反。', '不安、恐怖，像營火前講鬼故事。', {el: -52, size: .1}, {amb: .03, bg: .12}),
P('top', '頂光', 'Top light', '眼窩全黑，鼻子和下巴投下長影子。', '壓迫、孤立，像偵訊室或正午。', {el: 78, size: .1}, {amb: .05, bg: .15}),
P('high', '高調', 'High key', '幾乎沒有重陰影，背景也很亮，臉的邊緣快融進去。', '乾淨、輕盈，常見於保養品廣告。', {az: -15, el: 25, size: 1, int: .9}, {fill: {on: true, az: 35, el: 5, int: .5, size: 1}, amb: .6, bg: 1.1}),
P('low', '低調', 'Low key', '畫面大半是黑的，只留下一小塊亮面。', '內斂、戲劇感，眼睛會被亮處抓住。', {az: -78, el: 34, int: .9}, {amb: .01, bg: .03}),
P('window', '窗光', 'Window', '窗框的十字影子落在臉上，彎曲的線條透露出臉的起伏。', '安靜、日常，像午後的房間。', {az: -38, el: 24, size: .03, gobo: 'window', col: '#ffe2b8'}, {amb: .16}),
P('blinds', '百葉窗', 'Blinds', '平行的影子順著額頭、鼻子、臉頰彎曲，像等高線。', '黑色電影的味道，藏著祕密。', {az: -40, el: 16, size: .02, gobo: 'blinds'}, {amb: .05, bg: .15}),
P('leaves', '樹影斑駁', 'Dappled', '亮點大小不一，邊緣有的清楚有的模糊。調大「柔硬」看看影子怎麼散開。', '夏天、回憶、戶外感。', {az: -32, el: 42, size: .05, gobo: 'leaves', col: '#fff0c9'}, {amb: .22, bg: .45, bgc: '#b9d3a0'}),
P('gold', '黃金時刻', 'Golden hour', '低角度的暖光加上偏藍的暗部，冷暖對比讓皮膚有溫度。', '懷舊、浪漫，像快要結束的一天。', {az: -66, el: 9, size: .15, col: '#ff9a3d', int: 1.3}, {fill: {on: true, az: 50, el: 20, int: .28, col: '#6f9dff', size: 1}, amb: .06, bg: .5, bgc: '#ffb27a'}),
P('gel', '雙色片', 'Color gel', '兩盞不同顏色的燈從左右夾擊，中間交會處混出第三種顏色。', '夜店、音樂錄影帶、未來感。', {az: -72, el: 12, col: '#ff2d6f', int: 1.5, size: .25}, {fill: {on: true, az: 72, el: 12, int: 1.5, col: '#1f7bff', size: .25}, amb: .02, bg: .1, bgc: '#7a4dff'})];
const LAMP = {key: ['主光', '#ff6a45'], fill: ['補光', '#5cb3ff'], rim: ['輪廓光', '#c8f04a']};
const COL = [['日光白', W, 'daylight white'], ['燭光', '#ff7a2a', 'candlelight orange'], ['暖金', '#ff9a3d', 'warm golden'], ['鎢絲燈', '#ffe2b8', 'warm tungsten'], ['陰天藍', '#6f9dff', 'cool overcast blue'], ['藍', '#1f7bff', 'blue gel'], ['洋紅', '#ff2d6f', 'magenta-red gel'], ['紫', '#9a4dff', 'violet gel'], ['綠', '#38e07b', 'green gel']];
const GOB = [['none', '無'], ['window', '窗框'], ['blinds', '百葉窗'], ['leaves', '樹影']];
const copy = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

let S, st = copy(PRE[0].st), pid = 'rembrandt', edited = false, tab = 'key', mode = 'P', goal = null, shown = false, keep = null, hist = [], dots = true, dirty = true, inkey = 0;
const push = () => { hist.push(copy({st, pid, edited})); if (hist.length > 60) hist.shift(); };
const vec = l => [Math.sin(l.az * RAD) * Math.cos(l.el * RAD), Math.sin(l.el * RAD), Math.cos(l.az * RAD) * Math.cos(l.el * RAD)];
const angle = (a, b) => { const p = vec(a), q = vec(b); return Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1)) / RAD; };

// 舞台座標：中心是正前方，圓圈上是正側面，圓圈外是背後
const box = () => { const r = $('stage').getBoundingClientRect(); return {w: r.width, h: r.height, R: Math.min(r.width, r.height) * .36, cx: r.width / 2, cy: r.height / 2}; };
const toXY = l => { const b = box(), v = vec(l), t = Math.acos(clamp(v[2], -1, 1)) / RAD / 90, n = Math.hypot(v[0], v[1]) || 1; const far = v[2] < -.999; return [b.cx + (far ? 0 : v[0] / n) * t * b.R, b.cy - (far ? 1 : v[1] / n) * t * b.R]; };
const fromXY = (x, y) => { const b = box(), dx = x - b.cx, dy = b.cy - y, r = Math.hypot(dx, dy) || 1e-6, t = Math.min(r / b.R * 90, 172) * RAD, v = [Math.sin(t) * dx / r, Math.sin(t) * dy / r, Math.cos(t)];
  return {az: Math.round(Math.atan2(v[0], v[2]) / RAD), el: Math.round(Math.asin(clamp(v[1], -1, 1)) / RAD)}; };

const side = a => a < -8 ? '畫面左側' : a > 8 ? '畫面右側' : '';
const where = l => { const a = Math.abs(l.az), h = l.el > 60 ? '正上方' : l.el > 18 ? '上方' : l.el < -18 ? '下方' : ''; if (l.el > 60 || l.el < -60) return l.el > 0 ? '頭頂正上方' : '正下方';
  return (a < 9 ? '正前' : side(l.az) + (a < 65 ? '前' : a < 115 ? '正側' : '後')) + (h || '方'); };
const whereE = l => { const a = Math.abs(l.az); if (l.el > 60) return 'directly overhead'; if (l.el < -60) return 'directly below';
  return (a < 9 ? 'front' : (l.az < 0 ? 'left' : 'right') + (a < 65 ? ' front' : a < 115 ? ' side' : ' rear')) + (l.el > 18 ? ', high angle' : l.el < -18 ? ', from below' : ', eye level'); };
const soft = v => v < .15 ? ['硬光', 'hard'] : v < .5 ? ['中等柔光', 'medium-soft'] : ['大面積柔光', 'large soft'];
const cn = c => COL.find(x => x[1] === c) || COL[0], cur = () => PRE.find(p => p.id === pid);

const SL = [['az', '左右方向', -180, 180, 1, l => where(l).replace('畫面', '')], ['el', '高低角度', -85, 85, 1, l => l.el + '°'], ['int', '亮度', 0, 2, .05, l => Math.round(l.int * 100) + '%'], ['size', '硬 → 柔', 0, 1, .01, l => soft(l.size)[0]]];
const EN = [['amb', '環境光', 0, 1, .01, s => Math.round(s.amb * 100) + '%'], ['bg', '背景亮度', 0, 1.2, .01, s => Math.round(s.bg / 1.2 * 100) + '%'], ['yaw', '身體轉向', -25, 25, 1, s => s.yaw + '°']];
const row = ([k, n, a, b, s], p) => `<div class="row"><label for="${p + k}">${n}</label><input type="range" id="${p + k}" min="${a}" max="${b}" step="${s}"><output id="o${p + k}" for="${p + k}"></output></div>`;
$('ctl').innerHTML = SL.map(s => row(s, 'l-')).join(''); $('env').innerHTML = EN.map(s => row(s, 'e-')).join('');
$('tabs').innerHTML = Object.entries(LAMP).map(([k, v]) => `<button id="t-${k}" data-k="${k}" style="--c:${v[1]}">${v[0]}</button>`).join('');
$('cols').innerHTML = COL.map((c, i) => `<button id="c-${i}" data-i="${i}" style="background:${c[1]}" aria-label="${c[0]}" title="${c[0]}"></button>`).join('');
$('gob').innerHTML = GOB.map(g => `<button id="g-${g[0]}" data-g="${g[0]}">${g[1]}</button>`).join('');
$('pre').innerHTML = PRE.map(p => `<button id="p-${p.id}" data-p="${p.id}"><i></i>${p.zh}</button>`).join('');

function prompt() {
  const z = [], e = [], p = cur();
  if (st.key.on) { z.push(`主光從${where(st.key)}照來，${soft(st.key.size)[0]}，${cn(st.key.col)[0]}`); e.push(`${soft(st.key.size)[1]} ${cn(st.key.col)[2]} key light from ${whereE(st.key)}`); }
  if (st.key.on && st.key.gobo !== 'none') { z.push({window: '窗框影子落在臉上', blinds: '百葉窗條紋影子落在臉上', leaves: '樹葉光斑落在臉上'}[st.key.gobo]); e.push({window: 'window-frame shadow across the face', blinds: 'venetian blind shadows across the face', leaves: 'dappled leaf shadows on the face'}[st.key.gobo]); }
  if (st.fill.on) { z.push(`${cn(st.fill.col)[0]}補光從${where(st.fill)}`); e.push(`${cn(st.fill.col)[2]} fill light from ${whereE(st.fill)}`); }
  if (st.rim.on) { z.push(`${where(st.rim)}有輪廓光`); e.push('rim light separating the subject from the background'); }
  const b = st.bg < .22 ? ['深暗背景', 'dark background'] : st.bg < .7 ? ['中灰背景', 'mid-tone background'] : ['明亮背景', 'bright background'];
  return `人物肖像，${edited ? '' : p.zh + '，'}${z.concat(b[0]).join('，')}。\nPortrait photo, ${edited ? '' : p.en + ' lighting, '}${e.concat(b[1]).join(', ')}.`;
}
function ui() {
  dirty = true; const l = st[tab], p = cur(), c = LAMP[tab][1], quiz = mode === 'C';
  $('mP').setAttribute('aria-pressed', !quiz); $('mC').setAttribute('aria-pressed', quiz);
  for (const i of ['pre', 'look', 'mk', 'pp']) $(i).hidden = quiz; $('quiz').hidden = $('target').hidden = !quiz; $('go').hidden = quiz || parent === window;
  $('quiz').style.display = quiz ? 'grid' : 'none'; $('tabs').hidden = $('on').hidden = $('env').parentNode.hidden = $('cols').parentNode.hidden = quiz;
  $('nm').textContent = quiz ? '你的光' : p.zh; $('en').textContent = quiz ? '拖動橘色光點' : p.en + (edited ? '，已調整' : '');
  $('see').textContent = p.see; $('feel').textContent = p.feel;
  for (const k in LAMP) $('t-' + k).setAttribute('aria-pressed', k === tab);
  $('on').textContent = LAMP[tab][0] + (l.on ? '：開' : '：關'); $('on').setAttribute('aria-pressed', l.on);
  $('ctl').style.setProperty('--c', c);
  for (const s of SL) { $('l-' + s[0]).value = l[s[0]]; $('ol-' + s[0]).textContent = s[5](l); $('l-' + s[0]).closest('.row').hidden = quiz && (s[0] === 'int' || s[0] === 'size'); }
  for (const s of EN) { $('e-' + s[0]).value = st[s[0]]; $('oe-' + s[0]).textContent = s[5](st); }
  COL.forEach((x, i) => $('c-' + i).setAttribute('aria-pressed', x[1] === l.col));
  $('gw').hidden = tab !== 'key' || quiz; GOB.forEach(g => $('g-' + g[0]).setAttribute('aria-pressed', st.key.gobo === g[0]));
  PRE.forEach(x => $('p-' + x.id).setAttribute('aria-pressed', x.id === pid));
  $('undo').disabled = !hist.length; $('undo').style.opacity = hist.length ? 1 : .45; $('dots').setAttribute('aria-pressed', dots);
  $('pt').textContent = prompt(); marks();
}
function marks() {
  const b = box(), T = (x, y, t) => `<text x="${x}" y="${y}" fill="#fff" fill-opacity=".85" font-size="13" text-anchor="middle" style="paint-order:stroke;stroke:#0009;stroke-width:3px">${t}</text>`;
  let s = `<circle cx="${b.cx}" cy="${b.cy}" r="${b.R}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-dasharray="3 7"/>`;
  const dot = (l, c, big, t) => { let [x, y] = toXY(l); x = clamp(x, 20, b.w - 20); y = clamp(y, 20, b.h - 20); return `<circle cx="${x}" cy="${y}" r="${big ? 17 : 11}" fill="${c}" stroke="#fff" stroke-width="${big ? 4 : 2}"/>` + (t ? T(x, y + 34, t) : ''); };
  for (const k in LAMP) if (st[k].on && k !== tab) s += dot(st[k], LAMP[k][1], false, LAMP[k][0]);
  if (st[tab].on) s += dot(st[tab], LAMP[tab][1], true, LAMP[tab][0]);
  if (mode === 'C' && shown) s += dot(goal.key, '#fff', false, '正解');
  $('ring').innerHTML = dots ? s : '';
  // 俯視圖
  const q = (l, c, n) => { const h = Math.cos(l.el * RAD), x = 150 + Math.sin(l.az * RAD) * h * 98, y = 112 + Math.cos(l.az * RAD) * h * 86, w = 5 + l.size * 15, a = Math.atan2(112 - y, 150 - x);
    const px = -Math.sin(a) * w, py = Math.cos(a) * w; return `<path d="M${x + px} ${y + py}L${x - px} ${y - py}L150 112Z" fill="${c}" fill-opacity=".28"/><circle cx="${x}" cy="${y}" r="8" fill="${c}"/><text x="${x}" y="${y < 40 ? y + 23 : y - 13}" fill="#f5f4f2" font-size="13" text-anchor="middle">${n}</text>`; };
  $('top').innerHTML = `<g transform="rotate(${-st.yaw} 150 112)"><circle cx="150" cy="107" r="24" fill="#4a3328"/><ellipse cx="150" cy="106" rx="42" ry="14" fill="#77757a"/><circle cx="150" cy="110" r="19" fill="#e2c3ae"/><path d="M145 127L150 137L155 127Z" fill="#e2c3ae"/></g>` +
    Object.keys(LAMP).filter(k => st[k].on).map(k => q(st[k], LAMP[k][1], LAMP[k][0])).join('') + '<rect x="137" y="222" width="26" height="16" rx="3" fill="#f5f4f2"/><path d="M145 222L142 215H158L155 222Z" fill="#f5f4f2"/><text x="172" y="236" fill="#f5f4f2" font-size="13">相機</text>';
}
const change = (f, rec = true) => { if (rec) push(); f(); if (mode === 'P') edited = true; shown = false; ui(); };

for (const s of SL) { const e = $('l-' + s[0]); e.onpointerdown = e.onkeydown = push; e.oninput = () => change(() => { st[tab][s[0]] = +e.value; st[tab].on = true; }, false); }
for (const s of EN) { const e = $('e-' + s[0]); e.onpointerdown = e.onkeydown = push; e.oninput = () => change(() => st[s[0]] = +e.value, false); }
$('tabs').onclick = e => { const k = e.target.dataset.k; if (k) { tab = k; ui(); } };
$('on').onclick = () => change(() => { st[tab].on = !st[tab].on; if (st[tab].on && !st[tab].int) st[tab].int = .6; });
$('cols').onclick = e => { const i = e.target.dataset.i; if (i) change(() => st[tab].col = COL[i][1]); };
$('gob').onclick = e => { const g = e.target.dataset.g; if (g) change(() => { st.key.gobo = g; if (g !== 'none') st.key.size = Math.min(st.key.size, .08); }); };
$('pre').onclick = e => { const b = e.target.closest('button'); if (!b) return; push(); pid = b.dataset.p; st = copy(cur().st); edited = false; tab = 'key'; ui(); };
$('undo').onclick = () => { const h = hist.pop(); if (h) { ({st, pid, edited} = h); shown = false; ui(); } };
$('dots').onclick = () => { dots = !dots; ui(); };
$('who').oninput = $('mood').oninput = ui;

const cv = $('cv'); let drag = false;
const move = e => { const r = cv.getBoundingClientRect(); change(() => { Object.assign(st[tab], fromXY(e.clientX - r.left, e.clientY - r.top)); if (!st[tab].on) { st[tab].on = true; st[tab].int = st[tab].int || .8; } }, false); };
cv.onpointerdown = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (mode === 'P') { let best = 30, hit = null; for (const k in LAMP) if (st[k].on) { const [a, b] = toXY(st[k]), d = Math.hypot(a - x, b - y); if (d < best) { best = d; hit = k; } } if (hit) tab = hit; }
  push(); drag = true; try { cv.setPointerCapture(e.pointerId); } catch {} move(e); };
cv.onpointermove = e => drag && move(e); cv.onpointerup = cv.onpointercancel = () => drag = false;
cv.onkeydown = e => { const d = {ArrowLeft: ['az', -3], ArrowRight: ['az', 3], ArrowUp: ['el', 3], ArrowDown: ['el', -3]}[e.key]; if (!d) return; e.preventDefault(); change(() => { const l = st[tab]; l.on = true; l[d[0]] = d[0] === 'az' ? (l.az + d[1] + 540) % 360 - 180 : clamp(l.el + d[1], -85, 85); }); };

// 挑戰
function ask() {
  let k; do k = {az: Math.round(Math.random() * 230 - 115), el: Math.round(Math.random() * 105 - 35)}; while (goal && angle(k, goal.key) < 35);
  goal = copy(PRE[0].st); Object.assign(goal.key, k, {size: .1}); goal.amb = .08; goal.bg = .3;
  st = copy(goal); st.key.az = 0; st.key.el = 0; hist = []; shown = false; tab = 'key'; $('res').textContent = '';
  $('tImg').src = S.shot(goal, 320, 384, 20).toDataURL('image/jpeg', .9); ui();
}
$('mC').onclick = () => { if (mode === 'C' || !S) return; keep = copy(st); mode = 'C'; ask(); };
$('mP').onclick = () => { if (mode === 'P') return; mode = 'P'; st = keep; hist = []; shown = false; ui(); };
$('nxt').onclick = ask;
$('chk').onclick = () => { const a = Math.round(angle(st.key, goal.key)), h = [], dz = goal.key.az - st.key.az, de = goal.key.el - st.key.el; shown = a <= 12;
  if (Math.abs(de) > 7) h.push(de > 0 ? '高一點' : '低一點'); if (Math.abs(dz) > 7) h.push(dz > 0 ? '往右一點' : '往左一點');
  $('res').textContent = a <= 12 ? `答對了！只差 ${a}°，白點是正確位置。` : a <= 30 ? `很接近，差 ${a}°。再${h.join('、')}。` : `還差 ${a}°。先看鼻影倒向哪邊，光就在反方向。`; ui(); };

// 圖卡
let blob = null;
$('save').onclick = async () => {
  const w = 1080, h = 1080, pic = S.shot(st, w, h, 48), c = document.createElement('canvas'); c.width = w; c.height = 1350; const x = c.getContext('2d'), F = '"Noto Sans TC","PingFang TC",sans-serif', p = cur();
  x.fillStyle = '#1b1b1c'; x.fillRect(0, 0, w, 1350); x.drawImage(pic, 0, 0); x.fillStyle = '#f5f4f2'; x.font = `900 62px ${F}`; x.fillText(p.zh + (edited ? '（改作）' : ''), 48, 1166);
  const who = $('who').value.trim(), mood = $('mood').value.trim(); let y = 1228; x.font = `500 34px ${F}`; if (mood) { let s = mood; while (x.measureText(s).width > 984) s = s.slice(0, -1); x.fillText(s === mood ? s : s.slice(0, -1) + '…', 48, y); y += 54; }
  x.fillStyle = '#bcbab6'; x.font = `400 28px ${F}`; x.fillText([who, st.key.on ? '主光：' + where(st.key) + '，' + soft(st.key.size)[0] : '主光關閉'].filter(Boolean).join('　'), 48, y);
  x.font = `400 20px ${F}`; x.fillText('模特兒為 AI 生成的虛構成年人　單眼相機練習場', 48, 1326);
  $('card').src = c.toDataURL('image/png'); blob = await new Promise(r => c.toBlob(r, 'image/png')); $('dlg').showModal(); S.size(cv.width, cv.height); dirty = true;
};
$('cls').onclick = () => $('dlg').close();
$('dl').onclick = () => { const u = URL.createObjectURL(blob), e = document.createElement('a'); e.href = u; e.download = `打光_${cur().zh}.png`; e.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
$('dl').hidden = !/[?&]dl=1/.test(location.search); // Claude 的分享頁不允許直接下載，只留長按儲存
// 把燈位交給拍攝分頁的攝影棚
$('take').onclick = () => parent.postMessage({port: 'take', name: cur().zh + (edited ? '（改作）' : ''), st: copy(st)}, '*');
$('copy').onclick = async () => { const b = $('copy'); try { await navigator.clipboard.writeText($('pt').textContent); b.textContent = '已複製'; } catch { b.textContent = '請長按上方文字複製'; } setTimeout(() => b.textContent = '複製提示詞', 2000); };

async function start() {
  try { if (!window.THREE) throw 0; const s = Studio(cv); await s.ready; S = s; } catch (e) { $('wait').textContent = '這台裝置無法顯示 3D 畫面。請更新瀏覽器，或換一台平板再試。'; console.error(e); return; }
  const fit = () => { const r = $('stage').getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; const k = Math.min(devicePixelRatio || 1, 1.5, 1100 / Math.max(r.width, r.height)); S.size(Math.max(2, r.width * k | 0), Math.max(2, r.height * k | 0)); dirty = true; marks(); };
  fit(); const ro = new ResizeObserver(fit); ro.observe($('stage')); ui();
  let per = 2, last = 0, th = 0;
  const loop = t => { requestAnimationFrame(loop); if ($('dlg').open) return; const dt = t - last; last = t; if (dirty) S.reset();
    if (S.count < 64) { if (S.count) per = clamp(per + (dt > 45 ? -1 : dt < 22 ? 1 : 0), 1, 6); S.draw(st, dirty ? Math.max(per, 2) : per); if (!dirty && S.count > 4) $('wait').hidden = true; dirty = false; }
    else if (th < PRE.length) { const p = PRE[th++]; $('p-' + p.id).firstChild.style.backgroundImage = `url(${S.shot(p.st, 176, 220, 10).toDataURL('image/jpeg', .85)})`; } };
  requestAnimationFrame(loop);
}
ui();
start();
