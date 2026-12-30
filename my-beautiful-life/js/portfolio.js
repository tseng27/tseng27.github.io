/* 學習歷程：獨立的 A4 排版。先量高度再分頁，長文字自動延到下一頁，圖片不會被切開。 */
const PRIV = { name: '姓名、班級、座號', wheel: '幸福輪', life: '美好人生的個人回答', jar: '我的時間與優先順序', sketch: '草圖與圖片', prompt: '提示詞全文', fb: 'AI 回饋紀錄', self: '自我檢核結果' };
const PRIV_PERSONAL = ['name', 'wheel', 'life', 'jar', 'fb', 'self'];
const priv = k => (D.priv || {})[k] !== false;
const EMPTY = '尚未完成';

const buildBlocks = async () => {
  const B = [], H = (n, t, e) => B.push({ t: 'h', n, x: t, e }), S = t => B.push({ t: 's', x: t });
  const A = (k, l, must = true) => { const v = val(D, k); if (D[k + '__skip']) B.push({ t: 'qa', q: l || Q[k][0], a: '（選擇不公開）', dim: 1 }); else if (v) B.push({ t: 'qa', q: l || Q[k][0], a: v }); else if (must) B.push({ t: 'qa', q: l || Q[k][0], a: EMPTY, dim: 1 }); };
  const T = (l, v, must = true) => { if (v || must) B.push({ t: 'qa', q: l, a: v || EMPTY, dim: !v }); };
  const img = async (s, cap, must) => { if (!priv('sketch')) return null; const u = await imgUrl(s); return u ? { u, cap } : must ? { cap, none: 1 } : null; };
  const pics = async (l, h) => { const p = (await Promise.all(l.map(x => img(...x)))).filter(Boolean); if (p.length) B.push({ t: 'pics', p, h }); };

  H(1, '學習動機與課程理解', 'Motivation'); S('人生之罐');
  const jr = D.jar || []; T('放入順序實驗', jr.slice(-3).map(x => `${x.order.map(k => JAR[k].label).join(' → ')}：高爾夫球放進 ${x.golfIn} 顆${x.golfOut ? `，${x.golfOut} 顆放不下` : ''}`).join('\n'));
  T('四種物件的象徵', [['j_golf', '高爾夫球'], ['j_stone', '小石頭'], ['j_sand', '沙子'], ['j_beer', '啤酒']].filter(x => val(D, x[0])).map(x => `${x[1]}：${val(D, x[0])}`).join('\n')); A('j_why');
  if (priv('jar')) { A('j_first'); A('j_time'); }
  S('文字修辭與視覺轉化'); T('觀察的課本作品', D.o_work ? D.o_work + '（' + (WORKS.find(w => w[0] === D.o_work)?.[1] || '') + '）' : ''); A('o_change'); A('o_combine'); A('o_real');
  T('我轉化的概念', val(D, 'c_concept')); A('c_word'); A('c_visual');

  if (priv('wheel') || priv('life')) {
    H(2, '自我探索', 'Self-discovery');
    if (priv('wheel')) { S('我的幸福輪'); const g = DIMS.map(d => [d, (D.wheel || {})[d[0]]]).filter(x => x[1] && !x[1].s && (x[1].c || x[1].i)); if (g.length) B.push({ t: 'wheel', rows: g }); else T('幸福輪', ''); }
    if (priv('life')) { S('美好人生'); ['w_good', 'w_improve', 'w_three', 'w_act'].forEach(k => A(k)); }
  }
  H(3, '創作發想', 'Ideas'); S('視覺符號轉化表');
  const sy = (D.syms || []).filter(s => Object.entries(s).some(([k, v]) => k !== 'top' && String(v || '').trim())); if (sy.length) sy.forEach(s => B.push({ t: 'sym', s })); else T('視覺符號', '');
  A('s_why'); S('構圖外框'); T('我選擇的外框', D.frame ? FRAMES[D.frame]?.[0] : ''); A('f_why');
  H(4, '手繪創作歷程', 'Sketch'); await pics([['sketch', '我的手繪草圖', true]], 118); S('構圖分析');['f_main', 'f_place', 'f_reason'].forEach(k => A(k)); A('f_scale', null, false); A('f_mood'); A('f_style');
  H(5, 'AI 協作創作', 'With AI'); T('使用的 AI 工具', val(D, 'a_tool') || val(D, 'x_tools'));
  await pics([['sketch', '手繪草圖', true], [D.aiPick || 'ai1', 'AI 成果（我選的這張）', true]], 100);
  const rest = [1, 2, 3].map(i => 'ai' + i).filter(s => s !== D.aiPick && D['img_' + s]); if (D.aiPick && rest.length) await pics(rest.map(s => [s, '沒有選的成果']), 62);
  S('手繪與 AI 成果的比較');['a_keep', 'a_change', 'a_like', 'a_dislike', 'a_pick', 'a_next'].forEach(k => A(k));
  if (priv('prompt')) { S('使用的提示詞'); T('中文提示詞', val(D, 'pr_zh')); }
  H(6, '理想生活空間', 'A place for my life'); if (Array.isArray(D.pal)) B.push({ t: 'pal' });
  RCORE.forEach(k => A(k));['r_furn', 'r_mat', 'r_sun', 'r_lamp', 'r_plant', 'r_art'].forEach(k => A(k, null, false));
  await pics([['space', '空間草圖', true], ['room', 'AI 生成的空間', true]], 80); S('空間設計理念'); A('k_trend'); A('k_fit'); A('k_unity', null, false); A('k_feel', null, false); A('r_echo');
  if (tasksOf(8, 'ext').concat(tasksOf(8, 'req')).some(t => t.ok(D))) {
    H(7, '延伸創作', 'Extension');
    if (['v_el', 'v_move', 'v_link', 'v_ar'].some(k => val(D, k)) || D.img_video) { S('動態影像與 AR');['v_el', 'v_mean', 'v_move'].forEach(k => A(k, null, false)); if (D.img_video) T('影片檔', D.img_video.name || '已儲存在學習網站'); A('v_link', null, false); A('v_ar', null, false); A('v_note', null, false); }
    if (D.img_pano || val(D, 'p_link')) { S('360 度全景'); await pics([['pano', '360 度全景的攤平圖']], 80); A('p_link', null, false); A('p_note', null, false); }
  }
  H(8, '學習省思', 'Reflection');['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].forEach(k => A(k)); A('x_peer', null, false);
  H(9, 'AI 使用揭露', 'AI disclosure');['x_tools', 'x_stage', 'x_self', 'x_ai', 'x_edit'].forEach(k => A(k));
  if (priv('fb') && (D.fb || []).length) { S('AI 回饋紀錄'); D.fb.forEach(f => { T(`${f.t}（原始回答）`, f.o); T('AI 的建議', f.a, false); T('修改後的回答', f.r, false); T('是否採納與原因', f.w, false); }); }
  if (priv('self') && Object.keys(D.self || {}).length) { S('自我檢核（不是老師的評量成績）'); CFG.rubric.forEach((r, i) => { const j = (D.self || {})[i]; T(r.name, j != null ? `${5 - j}　${r.levels[j] || ''}` : ''); }); }
  /* 隱藏內容後重新編號 */
  let n = 0; B.forEach(b => { if (b.t === 'h') b.n = ++n; });
  return B;
};
const blockEl = b => {
  const e = document.createElement('div'); e.className = 'b b-' + b.t;
  if (b.t === 'h') e.innerHTML = `<h2><span>${b.n}</span>${esc(b.x)}</h2><em lang="en">${b.e}</em>`;
  if (b.t === 's') e.innerHTML = `<h3>${esc(b.x)}</h3>`;
  if (b.t === 'qa') { e.classList.toggle('dim', !!b.dim); e.innerHTML = `<b>${esc(b.q)}${b.more ? '（續）' : ''}</b><p></p>`; e.lastChild.textContent = b.a; }
  if (b.t === 'pics') { e.classList.add('n' + b.p.length); e.innerHTML = b.p.map(p => `<figure>${p.u ? `<img src="${p.u}" alt="${esc(p.cap)}" style="max-height:${b.h}mm">` : `<div class="none">${EMPTY}</div>`}<figcaption>${esc(p.cap)}</figcaption></figure>`).join(''); }
  if (b.t === 'wheel') e.innerHTML = `<div>${wheelSvg(D.wheel)}</div><table><thead><tr><th>面向</th><th>目前</th><th>理想</th><th>差距</th></tr></thead><tbody>${b.rows.map(([d, v]) => `<tr><td>${d[1]}</td><td>${v.c || '–'}</td><td>${v.i || '–'}</td><td>${v.c && v.i ? (v.i - v.c > 0 ? '+' : '') + (v.i - v.c) : '–'}</td></tr>`).join('')}</tbody></table>`;
  if (b.t === 'sym') e.innerHTML = `<h4>${b.s.top ? '★ ' : ''}${esc(b.s.v || '（未命名）')}</h4><dl>${SYF.slice(1).filter(f => String(b.s[f[0]] || '').trim()).map(f => `<div><dt>${f[1]}</dt><dd>${esc(b.s[f[0]])}</dd></div>`).join('')}</dl>`;
  if (b.t === 'pal') e.innerHTML = `<div>${roomSvg(D.pal)}</div><ul>${D.pal.map((c, i) => `<li><i style="background:${hex(c)}"></i>${PALN[i]}<small>${hex(c)}</small></li>`).join('')}</ul>`;
  return e;
};
const paginate = async box => {
  box.innerHTML = '';
  const blocks = await buildBlocks(), sheets = [];
  /* 封面 */
  const cover = document.createElement('div'); cover.className = 'sheet cover';
  const ci = priv('sketch') ? (await imgUrl(D.aiPick || '')) || (await imgUrl('sketch')) : '';
  cover.innerHTML = `<header><span>${esc(CFG.school)}</span><span>${esc(CFG.course)}　學習歷程檔案</span></header><h1>${esc(CFG.courseName).replace('，', '，<br>')}</h1><p class="sub">${esc(CFG.subtitle)}　<span lang="en">${esc(CFG.subtitleEn)}</span></p><figure>${ci ? `<img src="${ci}" alt="最終作品">` : `<div class="none">最終作品${priv('sketch') ? EMPTY : '未公開'}</div>`}</figure><blockquote>${esc(val(D, 'm_motto')) || EMPTY}</blockquote><footer>${priv('name') ? `<span>${esc(ST.name)}</span><span>${esc(ST.cls)} 班 ${esc(ST.seat)} 號</span>` : '<span>作者未公開</span>'}<span>${new Date().toLocaleDateString('zh-TW')}</span><span>指導　${esc(CFG.teacher)}老師</span></footer>`;
  box.append(cover);
  let body;
  const page = () => { const s = document.createElement('div'); s.className = 'sheet'; s.innerHTML = '<div class="body"></div><div class="foot"></div>'; box.append(s); sheets.push(s); body = s.firstChild; };
  const over = () => body.scrollHeight > body.clientHeight + 1;
  page();
  const imgs = async e => { for (const i of $$('img', e)) await i.decode().catch(() => { }); };
  const queue = [...blocks];
  while (queue.length) {
    const b = queue.shift();
    if (b.t === 'h' && body.childElementCount && body.lastChild.offsetTop + body.lastChild.offsetHeight > body.clientHeight * .62) page();
    let e = blockEl(b); body.append(e); await imgs(e);
    if (!over()) continue;
    if (b.t === 'sym' && body.childElementCount === 1) { e.remove(); queue.unshift(...SYF.filter(f => b.s[f[0]]).map(f => ({ t: 'qa', q: f[1], a: b.s[f[0]] }))); continue; }
    if (b.t === 'qa') { /* 以二分法找出這一頁放得下多少字 */
      const p = e.lastChild, s = b.a; let lo = 0, hi = s.length;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; p.textContent = s.slice(0, m); if (over()) hi = m - 1; else lo = m; }
      if (/[\uD800-\uDBFF]/.test(s[lo - 1] || '')) lo--;
      if (lo >= 40 && s.length - lo >= 1) { p.textContent = s.slice(0, lo); queue.unshift({ ...b, a: s.slice(lo).replace(/^\n/, ''), more: 1 }); page(); continue; }
    }
    e.remove(); if (!body.childElementCount) { body.append(e); continue; }
    /* 標題不要孤單留在頁尾 */
    const back = []; while (body.lastChild && /b-[hs]\b/.test(body.lastChild.className) && body.childElementCount > 1) { back.unshift(body.lastChild); body.lastChild.remove(); }
    page(); back.forEach(x => body.append(x)); queue.unshift(b);
  }
  sheets.forEach((s, i) => s.lastChild.innerHTML = `<span>${esc(CFG.subtitle)}</span><span>${priv('name') ? esc(ST.name) : ''}</span><span>${i + 2} / ${sheets.length + 1}</span>`);
  await imgs(cover);
};
let pfRun = 0;
const renderPreview = async () => {
  const v = $('#pfview'); if (!v || !ST) return; const run = ++pfRun, m = $('#measure'), my = document.createElement('div'); m.append(my);
  try { await document.fonts?.ready; await paginate(my); if (run !== pfRun || !$('#pfview')) return; v.replaceChildren(...my.childNodes); const n = tasksOf(0, 'req').filter(t => !t.ok(D)).length; $('#pfstat').textContent = `共 ${v.childElementCount} 頁。${n ? `還有 ${n} 項必做任務沒完成，會標示「${EMPTY}」。` : '必做任務都完成了。'}`; }
  finally { my.remove(); }
};
const printPortfolio = async pdf => {
  await renderPreview(); const t = document.title; if (!$('#pfview')) return;
  if (pdf && !await dialog({ title: '存成 PDF', body: '<ol><li>按下面的按鈕，會開啟列印畫面。</li><li>印表機（目的地）選「<b>另存為 PDF</b>」。</li><li>紙張選 A4，按「儲存」或 PDF 圖示。</li></ol><p class="note">建議使用 Chrome 或 Edge。Android 平板可以在列印畫面上方的選單選「儲存為 PDF」。</p>', buttons: [['取消', null, ''], ['開啟列印畫面', true, 'pri']] })) return;
  $('#printRoot').replaceChildren(...[...$('#pfview').childNodes].map(n => n.cloneNode(true)));
  await Promise.all($$('#printRoot img').map(i => i.decode().catch(() => { })));
  document.title = priv('name') ? fileSafe(`學習歷程_${ST.cls}_${ST.seat}_${ST.name}`) : '學習歷程_我的美好人生構圖';
  document.body.classList.add('printing'); print(); setTimeout(() => document.title = t, 1500);
};
addEventListener('afterprint', () => { document.body.classList.remove('printing'); });
