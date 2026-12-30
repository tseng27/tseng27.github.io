/* 簡易畫板：筆畫以向量紀錄，才能復原與重做；底稿外框和筆畫分層，橡皮擦不會擦到外框。 */
function Board(root, { w, h, guide, draft, onDraft, onUse, name }) {
  root.innerHTML = `<div class="bdtools" role="toolbar" aria-label="畫板工具">
<button type="button" class="btn on" data-t="pen" aria-pressed="true">畫筆</button><button type="button" class="btn" data-t="erase" aria-pressed="false">橡皮擦</button>
<span class="sw">${['#2b2e2c', '#4f7390', '#6f7d4a', '#b5813a', '#a2604a', '#6e6486', '#e3c766', '#ffffff'].map((c, i) => `<button type="button" data-c="${c}" style="background:${c}" aria-label="顏色 ${['深灰', '石板藍', '苔綠', '赭黃', '陶紅', '灰紫', '淺黃', '白'][i]}"></button>`).join('')}<input type="color" value="#2b2e2c" aria-label="自選顏色"></span>
<label class="rng">粗細 <input type="range" min="2" max="60" value="6" data-w></label>
<button type="button" class="btn" data-a="undo">復原</button><button type="button" class="btn" data-a="redo">重做</button><button type="button" class="btn" data-a="clear">清除</button>
<label class="btn">加入圖片<input type="file" accept="image/*" hidden data-img></label></div>
<div class="bdstage" style="aspect-ratio:${w}/${h}"><canvas class="g" width="${w}" height="${h}" aria-hidden="true"></canvas><canvas class="k" width="${w}" height="${h}" tabindex="0" role="img" aria-label="${name}畫板，用手指、觸控筆或滑鼠畫圖"></canvas></div>
<div class="bdplace" hidden><b>調整圖片：在畫面上拖曳移動</b><label class="rng">大小 <input type="range" min="5" max="150" value="50" data-s></label><label class="rng">旋轉 <input type="range" min="-180" max="180" value="0" data-r></label><button type="button" class="btn pri" data-a="fix">固定在畫面上</button><button type="button" class="btn" data-a="drop">不要這張</button></div>
<div class="row"><button type="button" class="btn pri" data-a="use">把這張畫存成我的草圖</button><button type="button" class="btn" data-a="save">下載草圖</button></div>`;
  const gc = $('.g', root), kc = $('.k', root), k = kc.getContext('2d'), buf = document.createElement('canvas'); buf.width = w; buf.height = h; const b = buf.getContext('2d');
  let ops = [], redo = [], cur = null, tool = 'pen', color = '#2b2e2c', size = 6, base = null, place = null, pen = false, dirtyT, alive = true, touched = !!draft;
  const setGuide = async s => { const i = await loadImg(svgUrl(s)); const c = gc.getContext('2d'); c.clearRect(0, 0, w, h); c.drawImage(i, 0, 0, w, h); };
  const stroke = (c, o) => { c.save(); c.globalCompositeOperation = o.e ? 'destination-out' : 'source-over'; c.strokeStyle = c.fillStyle = o.c; c.lineCap = c.lineJoin = 'round'; const p = o.p; if (p.length < 2) { c.beginPath(); c.arc(p[0][0], p[0][1], o.w * p[0][2] / 2, 0, 7); c.fill(); } for (let i = 1; i < p.length; i++) { c.lineWidth = o.w * p[i][2]; c.beginPath(); const a = p[i - 1], z = p[i]; if (i > 1) { const y = p[i - 2]; c.moveTo((y[0] + a[0]) / 2, (y[1] + a[1]) / 2); c.quadraticCurveTo(a[0], a[1], (a[0] + z[0]) / 2, (a[1] + z[1]) / 2); } else { c.moveTo(a[0], a[1]); c.lineTo((a[0] + z[0]) / 2, (a[1] + z[1]) / 2); } c.stroke(); } c.restore(); };
  const image = (c, o) => { c.save(); c.translate(o.x, o.y); c.rotate(o.r * Math.PI / 180); const q = o.s / 100 * w / o.i.width; c.drawImage(o.i, -o.i.width * q / 2, -o.i.height * q / 2, o.i.width * q, o.i.height * q); c.restore(); };
  const apply = o => o.t === 'clear' ? b.clearRect(0, 0, w, h) : o.t === 'img' ? image(b, o) : stroke(b, o);
  const rebuild = () => { b.clearRect(0, 0, w, h); if (base) b.drawImage(base, 0, 0); ops.forEach(apply); show(); };
  const show = () => { k.clearRect(0, 0, w, h); k.drawImage(buf, 0, 0); if (cur) { if (cur.e) { k.globalCompositeOperation = 'source-over'; } stroke(k, cur); } if (place) { image(k, place); } $('[data-a=undo]', root).disabled = !ops.length; $('[data-a=redo]', root).disabled = !redo.length; };
  const composite = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(gc, 0, 0); x.drawImage(buf, 0, 0); return new Promise(r => c.toBlob(r, 'image/jpeg', .9)); };
  const flush = () => { clearTimeout(dirtyT); if (!dirtyT) return Promise.resolve(); dirtyT = 0; return new Promise(r => buf.toBlob(r, 'image/png')).then(bl => bl && onDraft(bl)); };
  const dirty = () => { touched = true; clearTimeout(dirtyT); dirtyT = setTimeout(flush, 900); };
  const push = o => { ops.push(o); redo = []; apply(o); /* 筆畫太多時併入底圖，避免平板變慢 */ if (ops.length > 150) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (base) x.drawImage(base, 0, 0); const old = ops.splice(0, 60), keep = b.getImageData(0, 0, w, h); b.clearRect(0, 0, w, h); if (base) b.drawImage(base, 0, 0); old.forEach(apply); x.clearRect(0, 0, w, h); x.drawImage(buf, 0, 0); base = c; b.putImageData(keep, 0, 0); } show(); dirty(); };
  const pos = e => { const r = kc.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height, e.pointerType === 'pen' && e.pressure ? .4 + e.pressure * 1.1 : 1]; };
  kc.addEventListener('pointerdown', e => {
    if (e.button) return; if (e.pointerType === 'pen') pen = true; else if (pen && e.pointerType === 'touch') return; /* 用過觸控筆後忽略手掌 */
    if (cur || (place && place.d)) return; e.preventDefault(); kc.setPointerCapture(e.pointerId); const p = pos(e);
    if (place) { place.d = [p[0] - place.x, p[1] - place.y, e.pointerId]; return; }
    cur = { t: 's', id: e.pointerId, e: tool === 'erase', c: color, w: size * w / 700, p: [p] }; show();
  });
  kc.addEventListener('pointermove', e => {
    if (place?.d && place.d[2] === e.pointerId) { const p = pos(e); place.x = p[0] - place.d[0]; place.y = p[1] - place.d[1]; return show(); }
    if (!cur || cur.id !== e.pointerId) return; const l = e.getCoalescedEvents?.() || []; (l.length ? l : [e]).forEach(v => cur.p.push(pos(v))); show();
  });
  const up = e => { if (place) { place.d = null; return; } if (!cur || cur.id !== e.pointerId) return; const o = cur; cur = null; push(o); };
  kc.addEventListener('pointerup', up); kc.addEventListener('pointercancel', up);
  const pick = () => { $$('[data-t]', root).forEach(x => { const on = x.dataset.t === tool; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); $$('[data-c]', root).forEach(x => x.classList.toggle('on', x.dataset.c === color)); };
  const endPlace = () => { place = null; $('.bdplace', root).hidden = true; show(); };
  root.addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.t) { tool = t.dataset.t; pick(); } if (t.dataset.c) { color = t.dataset.c; tool = 'pen'; pick(); }
    const a = t.dataset.a; if (!a) return;
    if (a === 'undo' && ops.length) { redo.push(ops.pop()); rebuild(); dirty(); }
    if (a === 'redo' && redo.length) { const o = redo.pop(); ops.push(o); apply(o); show(); dirty(); }
    if (a === 'clear') { push({ t: 'clear' }); toast('已清除，按「復原」可以找回來。'); }
    if (a === 'fix') { const o = { t: 'img', i: place.i, x: place.x, y: place.y, s: place.s, r: place.r }; endPlace(); push(o); }
    if (a === 'drop') endPlace();
    if (a === 'save') download(await composite(), name + '.jpg');
    if (a === 'use') { if (place) return toast('請先把圖片固定在畫面上。'); if (!touched) return toast('畫板還是空的，先畫幾筆再存。'); await flush(); onUse(await composite(), w, h); }
  });
  root.addEventListener('input', e => {
    const t = e.target; if (t.type === 'color') { color = t.value; tool = 'pen'; pick(); } if ('w' in t.dataset) size = +t.value;
    if (place && 's' in t.dataset) { place.s = +t.value; show(); } if (place && 'r' in t.dataset) { place.r = +t.value; show(); }
  });
  $('[data-img]', root).addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const s = await shrink(f, 1200); const u = URL.createObjectURL(s.blob); place = { i: await loadImg(u), x: w / 2, y: h / 2, s: 50, r: 0 }; $('.bdplace', root).hidden = false; $('[data-s]', root).value = 50; $('[data-r]', root).value = 0; show(); } catch (x) { toast(x.message); }
  });
  (async () => { setGuide(guide); if (draft) { const u = URL.createObjectURL(draft); try { base = await loadImg(u); if (alive) rebuild(); } finally { URL.revokeObjectURL(u); } } pick(); show(); })();
  return { setGuide, flush, destroy() { alive = false; } };
}
