/* 共用小工具 */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => { try { const x = new URL(String(u).trim()); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
const hex = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#cccccc';
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200); };
const copyText = async t => {
  try { await navigator.clipboard.writeText(t); }
  catch (e) {
    const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; ($('dialog[open]') || document.body).append(a);
    a.select(); const ok = document.execCommand('copy'); a.remove();
    if (!ok) { toast('瀏覽器不允許自動複製，請長按文字自己選取。'); return false; }
  }
  toast('已複製，到 AI 工具貼上就可以。'); return true;
};
const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); };
const fileSafe = s => String(s).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60);

/* 對話框：回傳 Promise。buttons = [[文字, 值, 樣式]]；onOk 可回傳錯誤文字來阻止關閉 */
const dialog = ({ title, body, buttons = [['關閉', null, '']], wide, onOpen, onOk }) => new Promise(res => {
  const d = document.createElement('dialog'); d.className = 'dlg' + (wide ? ' wide' : '');
  d.innerHTML = `<form method="dialog"><header><h2>${esc(title)}</h2><button type="button" class="x" aria-label="關閉視窗">✕</button></header><div class="dbody">${body}</div><p class="err" role="alert"></p><footer>${buttons.map((b, i) => `<button type="${b[2] === 'pri' ? 'submit' : 'button'}" class="btn ${b[2] || ''}" data-i="${i}">${esc(b[0])}</button>`).join('')}</footer></form>`;
  document.body.append(d);
  let done = false;
  const close = v => { if (done) return; done = true; d.close(); d.remove(); res(v); };
  const press = async i => { const v = buttons[i][1]; if (v != null && onOk) { const e = await onOk(d, v); if (e) { $('.err', d).textContent = e; return; } } close(typeof v === 'function' ? v(d) : v); };
  $('.x', d).onclick = () => close(null);
  d.addEventListener('cancel', e => { e.preventDefault(); close(null); });
  $('form', d).addEventListener('submit', e => { e.preventDefault(); const i = buttons.findIndex(b => b[2] === 'pri'); if (i >= 0) press(i); });
  $$('footer [data-i]', d).forEach(b => { if (b.type === 'button') b.onclick = () => press(+b.dataset.i); });
  d.showModal(); if (onOpen) onOpen(d, close);
});
const confirmBox = (title, text, yes, danger) => dialog({ title, body: `<p>${esc(text)}</p>`, buttons: [['取消', null, ''], [yes, true, danger ? 'danger' : 'pri']] });

/* 圖片縮小後再存，避免平板空間很快用完 */
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('這個檔案不是可以讀取的圖片。')); i.src = src; });
const shrink = async (file, max = 1800) => {
  if (!/^image\//.test(file.type)) throw new Error('請選擇圖片檔（JPG、PNG 或 WebP）。');
  const u = URL.createObjectURL(file);
  try {
    const i = await loadImg(u), k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .88));
    return { blob, w: c.width, h: c.height, ow: i.naturalWidth, oh: i.naturalHeight };
  } finally { URL.revokeObjectURL(u); }
};
const svgUrl = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
const qrSvg = t => { const q = qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); };
