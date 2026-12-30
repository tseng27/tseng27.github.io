/* 人生之罐：概念示意，不是物理模擬。
   規則：每個物件找目前最低、放得下的位置；小的能鑽進大的縫隙，大的擠不進已被填滿的地方。 */
const JAR = {
  golf: { n: 8, r: 35, label: '高爾夫球', mean: '真正重要的事', unit: '顆' },
  stone: { n: 20, r: 10.5, label: '小石頭', mean: '其他重要的事', unit: '顆' },
  sand: { n: 620, r: 3.1, label: '沙子', mean: '日常瑣事', unit: '份' },
  beer: { n: 1, r: 0, label: '啤酒', mean: '留給朋友的時間', unit: '杯' }
};
function JarSim(root, onRun) {
  const W = 236, H = 232, OX = 32, OY = 58, cv = document.createElement('canvas'), x = cv.getContext('2d');
  cv.width = 600; cv.height = 640; cv.className = 'jarcv'; cv.setAttribute('role', 'img');
  let items = [], order = [], out = {}, beer = 0, busy = false, alive = true;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.innerHTML = `<div class="jarwrap"></div><div class="jarside"><p class="jarhint" aria-live="polite"></p><div class="jarbtns">${Object.keys(JAR).map(k => `<button type="button" class="btn jarb" data-k="${k}"><i class="dot ${k}"></i><b>${JAR[k].label}</b><small>${JAR[k].mean}</small></button>`).join('')}</div><div class="row"><button type="button" class="btn" data-a="reset">倒空重來</button><button type="button" class="btn" data-a="auto1">示範：先放沙子</button><button type="button" class="btn" data-a="auto2">示範：先放高爾夫球</button></div><p class="note">這是幫助思考的概念示意，不是真實的物理模擬。</p></div>`;
  $('.jarwrap', root).append(cv);
  const hint = $('.jarhint', root), rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const draw = () => {
    if (!alive) return;
    x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, 300, 320); x.save(); x.translate(OX, OY);
    if (beer) { x.fillStyle = 'rgba(203,150,60,.34)'; x.fillRect(0, H - (H + 14) * beer, W, (H + 14) * beer); }
    for (const p of items) {
      if (p.y == null) continue;
      x.beginPath(); x.arc(p.x, p.y, p.k === 'sand' ? p.r + .5 : p.r - .6, 0, 7);
      x.fillStyle = p.k === 'golf' ? '#fbfaf6' : p.k === 'stone' ? ['#7e8b93', '#94a0a4', '#6b7a80'][p.i % 3] : ['#c9a368', '#bd9355', '#d4b27c'][p.i % 3]; x.fill();
      if (p.k !== 'sand') { x.strokeStyle = '#2b2e2c'; x.lineWidth = p.k === 'golf' ? 1.3 : .8; x.stroke(); }
      if (p.k === 'golf') { x.fillStyle = '#d8d4c8'; for (let a = 0; a < 12; a++) { x.beginPath(); x.arc(p.x + Math.cos(a * 2.4) * (4 + a * 2), p.y + Math.sin(a * 2.4) * (4 + a * 2), 1.7, 0, 7); x.fill(); } }
    }
    x.restore();
    x.strokeStyle = '#2b2e2c'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(OX + 14, 30); x.lineTo(OX + 14, 40); x.quadraticCurveTo(OX - 3, 46, OX - 3, 62); x.lineTo(OX - 3, OY + H - 10); x.quadraticCurveTo(OX - 3, OY + H + 4, OX + 12, OY + H + 4); x.lineTo(OX + W - 12, OY + H + 4); x.quadraticCurveTo(OX + W + 3, OY + H + 4, OX + W + 3, OY + H - 10); x.lineTo(OX + W + 3, 62); x.quadraticCurveTo(OX + W + 3, 46, OX + W - 14, 40); x.lineTo(OX + W - 14, 30); x.stroke();
    x.beginPath(); x.ellipse(150, 30, W / 2 - 14, 7, 0, 0, 7); x.stroke();
  };
  const spot = (r, step) => {
    for (let y = H - r; y >= r - 2; y -= step) {
      const n = Math.floor((W - 2 * r) / step), s = r > 20 ? 0 : Math.floor(rnd() * n);
      for (let j = 0; j <= n; j++) {
        const px = r + ((j + s) % (n + 1)) * step; let ok = true;
        for (const p of items) { const dx = p.fx - px, dy = p.fy - y, m = p.r + r - .4; if (dx * dx + dy * dy < m * m) { ok = false; break; } }
        /* 上方被沙子蓋住的空間，大的物件到不了 */
        if (ok && r > 20) for (const p of items) if (p.k !== 'golf' && Math.abs(p.fx - px) < r * .8 && p.fy < y - r) { ok = false; break; }
        if (ok) return [px, y];
      }
    }
    return null;
  };
  const summary = () => order.map(k => JAR[k].label).join(' → ');
  const add = async k => {
    if (busy || order.includes(k)) return; busy = true; order.push(k); sync();
    if (k === 'beer') { for (let t = 0; t <= 1; t += still ? 1 : .05) { beer = t; draw(); await tick(); } beer = 1; draw(); }
    else {
      const o = JAR[k], fresh = []; let miss = 0;
      for (let i = 0; i < o.n; i++) { const p = spot(o.r, k === 'sand' ? 3.1 : k === 'stone' ? 3 : 2); if (!p) { miss = o.n - i; break; } const it = { k, i, r: o.r, fx: p[0], fy: p[1], x: p[0], y: null }; items.push(it); fresh.push(it); }
      out[k] = miss;
      if (still) fresh.forEach(p => p.y = p.fy);
      else {
        const gap = k === 'sand' ? .06 : k === 'stone' ? 1.6 : 6, T = fresh.length * gap + 16;
        for (let t = 0; t <= T && alive; t++) { fresh.forEach((p, i) => { const q = (t - i * gap) / 14; if (q >= 0) p.y = q >= 1 ? p.fy : -OY + (p.fy + OY) * q * q; }); draw(); await tick(); }
        fresh.forEach(p => p.y = p.fy);
      }
      draw();
    }
    busy = false;
    if (order.length === 4 && alive) onRun({ order: [...order], golfIn: JAR.golf.n - out.golf, golfOut: out.golf, stoneOut: out.stone, sandOut: Math.round(out.sand / JAR.sand.n * 100) });
    sync();
  };
  const tick = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
  const sync = () => {
    if (!alive) return;
    $$('.jarb', root).forEach(b => b.disabled = busy || order.includes(b.dataset.k)); $$('[data-a]', root).forEach(b => b.disabled = busy);
    const g = order.includes('golf') ? `高爾夫球放進 ${JAR.golf.n - (out.golf ?? 0)} 顆${out.golf ? `，有 ${out.golf} 顆放不進去` : '，全部都放得下'}。` : '';
    hint.textContent = !order.length ? '罐子是空的。你想先放什麼？' : (busy ? '放入中…' : `${summary()}。${g}${order.length === 4 ? ' 倒空後換一個順序，比較看看。' : ''}`);
    cv.setAttribute('aria-label', '人生之罐示意：' + hint.textContent); draw();
  };
  const reset = () => { items = []; order = []; out = {}; beer = 0; sync(); };
  const auto = async l => { reset(); for (const k of l) { await add(k); await new Promise(r => setTimeout(r, still ? 0 : 250)); if (!alive) return; } };
  root.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || busy) return; if (b.dataset.k) add(b.dataset.k); else if (b.dataset.a === 'reset') reset(); else if (b.dataset.a) auto(b.dataset.a === 'auto1' ? ['sand', 'stone', 'golf', 'beer'] : ['golf', 'stone', 'sand', 'beer']); });
  sync();
  return { destroy() { alive = false; } };
}
