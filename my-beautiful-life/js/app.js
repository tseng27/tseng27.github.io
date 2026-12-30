/* 主程式：狀態、儲存、路由、九個模組的畫面 */
const CFG_KEY = 'my-beautiful-life.config', SES = 'my-beautiful-life.current';
const mergeCfg = (a, b) => { const o = structuredClone(a); for (const k in b) { if (['__proto__', 'constructor', 'prototype'].includes(k)) continue; o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] ? mergeCfg(o[k], b[k]) : b[k]; } return o; };
let CFG = window.COURSE_CONFIG;
try { const l = localStorage.getItem(CFG_KEY); if (l) CFG = mergeCfg(window.COURSE_CONFIG, JSON.parse(l)); } catch (e) { /* 設定損壞時使用預設值 */ }

let ST = null, D = {}, dirty = {}, saveT, live = [], saving = Promise.resolve();
const kind = t => ['req', 'ext', 'off'].includes(CFG.tasks[t.id]) ? CFG.tasks[t.id] : t.k;
const tasksOf = (m, k) => TASKS.filter(t => (!m || t.m === m) && kind(t) === k);
const doneN = l => l.filter(t => t.ok(D)).length;
const modDone = m => { const l = tasksOf(m, 'req'); return l.length ? l.every(t => t.ok(D)) : tasksOf(m, 'ext').some(t => t.ok(D)); };

/* ---------- 儲存 ---------- */
const stamp = () => { const e = $('#saved'); if (!e || !ST) return; const t = new Date(ST.updated); e.textContent = `已儲存 ${t.getHours()}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`; e.classList.remove('bad'); };
const flush = () => {
  clearTimeout(saveT); if (!ST || !Object.keys(dirty).length) return saving;
  const c = dirty, id = ST.id; dirty = {};
  saving = saving.then(() => Store.patch(id, c)).then(() => { if (ST?.id === id) { ST.updated = Date.now(); stamp(); } }).catch(() => { if (ST?.id === id) dirty = { ...c, ...dirty }; const e = $('#saved'); if (e) { e.textContent = '儲存失敗，請先匯出備份'; e.classList.add('bad'); } toast('儲存失敗。裝置空間可能不足，請先匯出備份。'); });
  return saving;
};
const set = (k, v, now) => { D[k] = v; dirty[k] = v; const e = $('#saved'); if (e) e.textContent = '儲存中…'; clearTimeout(saveT); if (now) flush(); else saveT = setTimeout(flush, 500); refresh(); };
addEventListener('pagehide', () => { live.forEach(x => x.flush?.()); flush(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { live.forEach(x => x.flush?.()); flush(); } });

/* 圖片：檔案存在 files，紀錄裡只放識別碼。先存新檔、再改紀錄、最後刪舊檔 */
const urls = new Map();
const imgUrl = async slot => { const m = D['img_' + slot]; if (!m) return ''; if (urls.has(m.id)) return urls.get(m.id); const f = await Store.file(m.id); if (!f) return ''; const u = URL.createObjectURL(f.blob); urls.set(m.id, u); return u; };
const dropUrls = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls.clear(); };
const putImg = async (slot, blob, meta = {}) => {
  if (!ST) return false;
  const sid = ST.id, old = D['img_' + slot], id = Store.uid();
  try { await Store.putFile({ id, sid, slot, blob, name: meta.name || '', w: meta.w || 0, h: meta.h || 0 }); }
  catch (e) { toast('圖片存不進去。裝置空間可能不足，請先匯出備份或刪除不用的圖片。'); return false; }
  if (ST?.id !== sid) { await Store.delFile(id); return false; }
  set('img_' + slot, { id, w: meta.w || 0, h: meta.h || 0, name: meta.name || '' }, true); await saving;
  if (old) Store.delFile(old.id); return true;
};
const delImg = async slot => { const o = D['img_' + slot]; set('img_' + slot, null, true); await saving; if (o) Store.delFile(o.id); };

/* ---------- 共用元件 ---------- */
const q = k => { const [t, ph, rows, skip] = Q[k], v = esc(D[k] || ''), off = D[k + '__skip'];
  return `<div class="q${off ? ' skipped' : ''}"><label for="${k}">${t}</label>${rows === 1 ? `<input id="${k}" data-f="${k}" value="${v}" placeholder="${esc(ph)}" autocomplete="off">` : `<textarea id="${k}" data-f="${k}" style="--rows:${rows}" rows="${rows}" placeholder="${esc(ph)}">${v}</textarea>`}${skip ? `<label class="ck small"><input type="checkbox" data-skip="${k}" ${off ? 'checked' : ''}> 這題不想回答（仍算完成）</label>` : ''}</div>`; };
const qs = (...l) => l.map(q).join('');
const help = k => `<div class="help" role="group" aria-label="AI 學習協助"><span>卡住了？</span>${HMODES.map((m, i) => `<button type="button" data-help="${k}" data-mode="${i}">${m[0]}</button>`).join('')}</div>`;
const task = (ids, title, body, h) => { const l = [].concat(ids).map(i => TASKS.find(t => t.id === i)).filter(t => kind(t) !== 'off'); if (!l.length) return '';
  return `<section class="task" id="${l[0].id}"><header><div class="tags">${l.map(t => `<span class="tag ${kind(t)}" data-tag="${t.id}"></span>`).join('')}</div><h3>${title}</h3></header>${body}${h ? help(h) : ''}</section>`; };
const know = (title, body, h) => `<section class="know"><h3>${title}</h3>${body}${h ? help(h) : ''}</section>`;
const slot = (s, label, note = '') => `<div class="slot" data-slot="${s}"><div class="slotimg" data-img="${s}"><span>還沒有圖片</span></div><div class="row"><label class="btn">${label}<input type="file" accept="image/*" data-up="${s}"></label><button type="button" class="btn" data-delimg="${s}" hidden>刪除</button></div>${note ? `<p class="note">${note}</p>` : ''}</div>`;
const promptBox = (k, title, note) => `<div class="pbox"><div class="pbh"><label for="${k}"><b>${title}</b></label><div class="row"><button type="button" class="btn" data-regen="${k}">重新產生</button><button type="button" class="btn pri" data-copy="${k}">一鍵複製</button></div></div><textarea id="${k}" data-f="${k}" rows="14" placeholder="按「重新產生」，把你前面寫的內容整合成提示詞。">${esc(D[k] || '')}</textarea>${note ? `<p class="note">${note}</p>` : ''}</div>`;
const tools = () => CFG.aiTools.filter(t => safeUrl(t.url)).map(t => `<a class="btn" href="${esc(safeUrl(t.url))}" target="_blank" rel="noopener">開啟 ${esc(t.name)}</a>`).join('');
const PGEN = { pr_zh: imagePromptZh, pr_en: imagePromptEn, pr_room: roomPrompt, pr_video: videoPrompt, pr_pano: panoPrompt, pr_sym: symPrompt };

const video = () => { const u = safeUrl(CFG.videoUrl), yt = u.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/), qi = safeUrl(CFG.qrImage);
  if (!u) return `<div class="novid"><b>影片還沒有設定</b><p>老師提供正式網址後，影片和 QR Code 會出現在這裡。你可以先讀下面的故事大意，再操作罐子。</p><p class="note">老師：請到 <a href="#/teacher">教師設定</a> 填入影片網址。</p></div>`;
  return `<div class="vid"><div>${yt ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="${esc(CFG.videoTitle)}" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>` : `<p><b>${esc(CFG.videoTitle)}</b></p>`}<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">在新分頁觀看影片</a></div><figure class="qr">${qi ? `<img src="${esc(qi)}" alt="影片 QR Code">` : qrSvg(u)}<figcaption>用手機掃描觀看</figcaption></figure></div>`; };

/* ---------- 各模組內容 ---------- */
const BODY = {
  1: () => `${know('教授帶來一個空罐子', `${video()}<div class="cols2"><p>教授把高爾夫球放進罐子，問學生：滿了嗎？接著他倒進小石頭，再倒進沙子。每一次，罐子都還裝得下。</p><p>最後他倒進啤酒。這是影片裡的象徵：生活再忙，也能留一點時間給朋友。它不是鼓勵飲酒，換成一杯茶也一樣。</p></div><p class="big">如果先放沙子，還裝得下高爾夫球嗎？</p>`, 'k1')}
${task('t1a', '動手試試看：人生之罐', `<p>點選物件放進罐子。請試<b>兩種順序</b>：一次先放沙子，一次先放高爾夫球。</p><div class="jar" id="jar"></div><div id="jarlog"></div>`)}
${task('t1b', '影片中的四種物件，分別代表什麼？', `<div class="grid2">${qs('j_golf', 'j_stone', 'j_sand', 'j_beer')}</div>`, 'h1b')}
${task('t1c', '回到你自己的人生', qs('j_why', 'j_first', 'j_time'), 'h1c')}
${know('人生和構圖，都在做選擇', `<div class="pairs"><p><b>選擇</b>放什麼進罐子，就像決定畫面裡有什麼。</p><p><b>取捨</b>不放什麼，也是一種決定。</p><p><b>順序</b>先放重要的，再用小東西填滿縫隙。</p><p><b>主從</b>主角清楚，其他元素才有自己的位置。</p></div>`)}`,

  2: () => `${know('罐子為什麼可以代表人生？', `<p class="lead">罐子原本只是罐子，高爾夫球原本只是球。是人透過聯想、比喻和象徵，給了它們新的意思。國文課和美術課都在練習這件事。</p>
<h4>文字裡的六種修辭</h4><div class="cards six">${RHET.map(r => `<article><h5>${r[0]}</h5><p>${r[1]}</p><p class="ex">文字　${r[2]}</p><p class="ex">畫面　${r[3]}</p></article>`).join('')}</div>
<p class="note">文學修辭和視覺表達的思考方式很像，但不能一對一對應。上面的「畫面」只是其中一種可能。</p>
<h4>畫面裡的五種手法</h4><dl class="defs">${PAIRS.map(p => `<div><dt>${p[1]}</dt><dd>${p[2]}</dd></div>`).join('')}</dl>`, 'k2')}
${know('同一個概念，兩種說法', `<div class="tri">${TRI.map(t => `<figure><img src="assets/img/${t[0]}.jpg" alt="${t[3]}" loading="lazy" width="1248" height="832"><figcaption><b>${t[1]}</b><span>文字　${t[2]}</span><span>畫面　${t[3]}</span></figcaption></figure>`).join('')}</div><p class="note">三張圖由 AI 生成，供課堂示意，不是課本作品。</p>`)}
${task('t2a', '配對：這個畫面用了哪一種手法？', `<div class="match">${PAIRS.map((p, i) => `<div class="mrow"><p>${i + 1}. ${p[0]}</p><div class="opts" role="group" aria-label="第 ${i + 1} 題">${ART5.map(a => `<button type="button" class="opt" data-pair="${i}" data-v="${a}">${a}</button>`).join('')}</div><p class="fb" data-fb="${i}" aria-live="polite"></p></div>`).join('')}</div>`)}
${task('t2b', '翻開課本，觀察一件作品', `<p>請翻開課本看原作。這裡只列出作品資料，因為著作權的關係不放圖片。</p><div class="works" role="radiogroup" aria-label="選擇作品">${WORKS.map(w => `<label class="work"><input type="radio" name="o_work" data-r="o_work" value="${esc(w[0])}" ${D.o_work === w[0] ? 'checked' : ''}><span><b>${w[0]}</b><small>${w[1]}　${w[2]}</small><em>${w[3]}</em></span></label>`).join('')}</div>${qs('o_change', 'o_combine', 'o_real')}`, 'h2b')}
${task('t2c', '換你來轉化一個概念', `<div class="q"><label for="c_concept">我選的抽象概念</label><input id="c_concept" data-f="c_concept" value="${esc(D.c_concept || '')}" placeholder="自己寫，或從下面選一個"><div class="opts">${['時間', '自由', '希望', '孤單', '勇氣', '思念', '成長', '壓力'].map(c => `<button type="button" class="opt" data-fill="c_concept" data-v="${c}">${c}</button>`).join('')}</div></div>${qs('c_word', 'c_visual')}`, 'h2c')}`,

  3: () => `${know('四個幫你思考的工具', `<div class="cols2"><div><h4>Well-being</h4><p>整體的幸福感與良好的生活狀態。包含情緒、生活滿意度、心理狀態、人際關係和意義感。</p></div><div><h4>Wellness</h4><p>一個持續的過程。透過每天的選擇和行動，照顧身心健康和生活的不同面向。</p></div></div>
<h4>PERMA：馬丁．塞利格曼（Martin Seligman）的幸福理論</h4><div class="perma">${PERMA.map(p => `<article><span class="let">${p[0]}</span><h5>${p[2]}<small>${p[1]}</small></h5><p>${p[3]}</p></article>`).join('')}</div>
<h4>幸福輪（Wellness Wheel）</h4><p>把生活分成八個面向，看看自己把時間和心力放在哪裡。幸福輪有不同版本，本課程用的是常見的八面向版本。</p>
<p class="note">PERMA 和幸福輪是不同的架構，分類不會剛好對上。幸福輪是自我探索的工具，不是心理診斷，也不是標準化測驗。資料來源：<a href="https://ppc.sas.upenn.edu/learn-more/perma-theory-well-being-and-perma-workshops" target="_blank" rel="noopener">賓州大學正向心理學中心</a>、<a href="https://alcoholstudies.rutgers.edu/mapping-mental-health-dr-swarbrick-the-eight-wellness-dimensions/" target="_blank" rel="noopener">羅格斯大學：Swarbrick 八面向</a>。</p>`, 'k3')}
${task('t3a', '轉動我的幸福輪', `<p>用 1 到 10 分，寫下你<b>自己的感受</b>。分數沒有好壞，也不需要每一項都滿分。不想回答的面向可以勾選「不作答」。</p><div class="wheel"><div class="wsvg"><div id="wheel"></div><p class="lg"><span><i class="solid"></i>色塊：目前</span><span><i class="dash"></i>虛線：理想</span></p></div><div class="wset">${DIMS.map(([k, t, en, ex]) => { const v = (D.wheel || {})[k] || {}; return `<fieldset data-dim="${k}" class="${v.s ? 'skipped' : ''}"><legend>${t}<small>${ex}</small></legend><label>目前 <input type="range" min="0" max="10" value="${v.c || 0}" data-w="c" aria-label="${t} 目前"><output>${v.c || '–'}</output></label><label>理想 <input type="range" min="0" max="10" value="${v.i || 0}" data-w="i" aria-label="${t} 理想"><output>${v.i || '–'}</output></label><label class="ck small"><input type="checkbox" data-w="s" ${v.s ? 'checked' : ''}> 不作答</label></fieldset>`; }).join('')}</div></div><p id="wgap" class="gap" aria-live="polite"></p>`)}
${task('t3b', '我的美好人生', `${qs('w_good', 'w_improve', 'w_three', 'w_act')}<p class="big">每個人的幸福輪都長得不一樣。這很正常。</p><p class="note">如果填寫的時候覺得難過，可以先停下來，找信任的人、導師或輔導室聊聊。</p>`, 'h3b')}`,

  4: () => `${know('價值怎麼變成圖像？', `<p class="lead">先想一個真實的生活畫面，再從裡面找出物件、顏色和質感。符號因為你的經驗，才有意義。</p><div class="cards ideas">${IDEAS.map(i => `<article><h5>${i[0]}</h5><p>${i[1]}</p></article>`).join('')}</div><p class="note">這些只是參考，不是標準答案。同一個「家人」，有人想到餐桌，也有人想到機車後座。</p>`, 'k4')}
${task(['t4a', 't4b'], '我的視覺符號表', `<p>至少完成五組。每組要有<b>價值、意義、代表物件、視覺表達方式</b>，其他欄位有想法再寫。最後點「選為重要」，選出三組。</p><div id="syms"></div><div class="row"><button type="button" class="btn" data-a="addsym">再加一組</button></div>${q('s_why')}`, 'h4')}
<section class="know"><h3>請 AI 陪你發想更多象徵</h3><p>把提示詞貼到 AI 工具。AI 只能提供想法，最後選哪一個、為什麼，要由你決定，再回來填進上面的表。</p>${promptBox('pr_sym', '符號發想提示詞')}<div class="row">${tools()}</div></section>`,

  5: () => `${know('九個構圖的方法', `<div class="prin">${PRIN.map(p => `<figure><svg viewBox="0 0 120 90" aria-hidden="true"><rect width="120" height="90" fill="#fbfaf6"/>${p[2]}</svg><figcaption><b>${p[0]}</b>${p[1]}</figcaption></figure>`).join('')}</div><div class="cols2"><p>最重要的事物可以放在最重要的位置，但不一定要畫得最大。</p><p>較不重要的事物可以縮小、變淡，或留在畫面外面。空白也有意思：它可以是休息、自由和生活的彈性。</p></div>`, 'k5')}
${task('t5a', '選一個外框', `<div class="frames" role="radiogroup" aria-label="外框">${Object.entries(FRAMES).map(([k, f]) => `<label class="frame"><input type="radio" name="frame" data-r="frame" value="${k}" ${D.frame === k ? 'checked' : ''}>${frameSvg(k)}<b>${f[0]}</b><small>${f[2]}</small></label>`).join('')}</div><div class="row"><button type="button" class="btn" data-a="tpl">下載空白範本</button><button type="button" class="btn" data-a="tplprint">列印空白範本</button></div>${q('f_why')}`)}
${task('t5b', '畫出你的草圖', `<p>可以畫在紙上再拍照上傳，也可以用下面的畫板。<b>不需要畫得精緻</b>，重點是想法、符號、位置和構圖關係。</p><div class="mine" id="symline"></div>
<details class="bd" open><summary>用畫板畫</summary><p class="note">用自己的照片或剪影當底圖時，按「加入圖片」。照片只存在這台裝置。不想用真實人像，也完全可以。</p><div id="board"></div></details>
<h4>我的草圖</h4>${slot('sketch', '上傳紙上草圖的照片', '從畫板存入或上傳新照片，都會換掉目前這一張。')}`)}
${task('t5c', '說明我的構圖', qs('f_main', 'f_place', 'f_reason', 'f_scale', 'f_mood', 'f_style'), 'h5')}`,

  6: () => `${know('AI 是助手，你是創作者', `<div class="cols2"><div><h4>AI 可以幫忙</h4><p>畫出細節、光影、材質，試試不同的表現方式。</p></div><div><h4>由你決定</h4><p>放什麼、放哪裡、誰是主角、為什麼。這些你在草圖裡已經決定了。</p></div></div><p>課本第 194 頁提醒：有了方便的工具，更要「先深切思考作品的創作理念，選擇最適當的創作工具」。</p><p class="note">著作權小提醒（課本第 212–215 頁）：不要把別人的作品、動漫角色或同學的照片交給 AI 改圖。把自己的照片上傳到外部工具之前，先想想你願不願意讓它留在那裡。</p>`, 'k6')}
${task('t6a', '帶著草圖和提示詞去找 AI', `<div id="pready"></div>${promptBox('pr_zh', '中文提示詞', '可以自己修改。按「重新產生」會依照你最新的回答重寫一次。')}${promptBox('pr_en', '英文提示詞', '你的回答會保留中文原文，並請 AI 忠實理解，不會自動翻譯你的想法。')}<ol class="steps"><li>複製提示詞，打開 AI 工具。</li><li>貼上提示詞，<b>並附上你的草圖</b>。</li><li>存下喜歡的圖，回到這裡上傳。</li></ol><div class="row"><button type="button" class="btn" data-a="dlsketch">下載我的草圖</button>${tools()}</div>${q('a_tool')}`)}
${task('t6b', '上傳 AI 成果，選出一張', `<p>最多三張。按「選這張」決定最符合你理念的作品。</p><div class="ai3">${[1, 2, 3].map(i => `<div>${slot('ai' + i, '上傳第 ' + i + ' 張')}<button type="button" class="btn pick" data-pick="ai${i}">選這張</button></div>`).join('')}</div>`)}
<section class="know"><h3>並排比較</h3><div class="opts" id="cmpt"></div><div class="cmp" id="cmp"></div></section>
${task('t6c', '你的判斷', qs('a_keep', 'a_change', 'a_like', 'a_dislike', 'a_pick', 'a_next'), 'h6')}`,

  7: () => `${know('室內設計師在做什麼？', `<p class="lead">不只是把空間布置漂亮。設計師要把使用者的需求、生活習慣、情感、功能與美感整合在一起。人生設計也是這樣。</p>
<div class="cards ideas">${ROOMS.map(r => `<article><h5>${r[0]}</h5><p>${r[1]}</p></article>`).join('')}</div>
<h4>翻翻課本第六課</h4><ul class="book"><li><b>第 151 頁，圖 6-6</b>漢彌頓拼貼了一間客廳。看房間裡放了什麼，就知道那個時代在流行什麼。</li><li><b>第 165 頁，圖 6-38</b>同一個空間，冷色系感覺清涼，暖色系感覺溫暖。</li><li><b>第 169 頁</b>「質感」是生活品質提高之後，人們對美的另一層追求。</li><li><b>第 172 頁</b>「流行應該由自己開始、由自己開創！」</li></ul>`, 'k7')}
${task('t7a', '室內設計需求表', `<div class="grid2">${qs('r_name', 'r_user', 'r_act', 'r_value', 'r_func', 'r_style')}</div><h4>細節（有想法再寫）</h4><div class="grid2">${qs('r_furn', 'r_mat', 'r_sun', 'r_lamp', 'r_plant', 'r_art')}</div>`, 'h7')}
${task('t7b', '選擇配色', `<div class="pal"><div id="room"></div><div><div class="palp">${PALS.map((p, i) => `<button type="button" class="palb" data-pal="${i}"><span>${p[1].map(c => `<i style="background:${c}"></i>`).join('')}</span>${p[0]}</button>`).join('')}</div><div class="palc" id="palc"></div></div></div>`)}
${task('t7c', '畫空間草圖', `<p>底稿是一點透視：中間的長方形是最裡面的牆。家具越靠近你，畫得越大。</p><details class="bd" ${D.img_space ? '' : 'open'}><summary>用畫板畫</summary><div id="board2"></div></details><h4>我的空間草圖</h4>${slot('space', '上傳紙上草圖的照片')}`)}
${task('t7d', '流行，還是我的生活？', qs('k_trend', 'k_fit', 'k_unity', 'k_feel') + '<p class="note">前兩題必答，後兩題可以自由選擇。</p>', 'h7b')}
${task('t7e', '請 AI 畫出理想空間', `${promptBox('pr_room', '室內設計提示詞')}<div class="row">${tools()}</div>${slot('room', '上傳 AI 空間圖')}${q('r_echo')}`)}`,

  8: () => `${know('從一張圖，到一個世界', `<div class="cols2"><div><h4>AR 擴增實境</h4><p>透過手機鏡頭，在真實的場景上加上影像、聲音或動畫。課本第 200 頁有介紹，第 202 頁用手翻書加影片來說明它的概念。</p></div><div><h4>VR 與 360 度全景</h4><p>讓人置身在一個空間裡，轉頭就能看到不同方向。課本第 199 頁說明它如何產生沉浸感。</p></div></div>`, 'h8')}
${task('t8a', 'A. 讓一個元素動起來', `<div class="opts">${MOVES.map(m => `<button type="button" class="opt" data-move="${esc(m)}">${m}</button>`).join('')}</div>${qs('v_el', 'v_mean', 'v_move')}${promptBox('pr_video', '圖生影片提示詞')}<h4>影片成果</h4><div class="slot" data-slot="video"><div id="vidbox"><span class="note">還沒有影片</span></div><div class="row"><label class="btn">上傳影片（40 MB 以內）<input type="file" accept="video/*" data-upvid></label><button type="button" class="btn" data-delimg="video" hidden>刪除</button></div></div>${q('v_link')}<p class="note"><b>這裡播放的是一般影片，還不是 AR。</b>要成為 AR，需要用外部工具，讓鏡頭辨識你的作品再疊上影片。</p>${safeUrl(CFG.arToolUrl) ? `<a class="btn" href="${esc(safeUrl(CFG.arToolUrl))}" target="_blank" rel="noopener">開啟老師指定的 AR 工具：${esc(CFG.arToolName || '連結')}</a>` : '<p class="note">老師還沒有指定 AR 工具。課本第 203 頁介紹的 AR SHARE、MAKAR 可以當參考。</p>'}${qs('v_ar', 'v_note')}`)}
${task('t8b', 'B. 走進我的理想空間', `${promptBox('pr_pano', '360 度全景提示詞')}<p>請上傳<b>寬是高的兩倍（2:1）</b>的等距柱狀投影圖。一般的平面照片就算裁成 2:1，也不是真正的 360 度全景，轉動時會變形。</p><div class="row"><label class="btn">上傳 2:1 全景圖<input type="file" accept="image/*" data-uppano></label><button type="button" class="btn" data-delimg="pano" hidden>刪除</button></div><div id="pano"></div>${qs('p_link', 'p_note')}`)}`,

  9: () => `${know('把這趟旅程，整理成一份作品', `<p class="lead">別人看你的學習歷程，想知道的是你怎麼想、怎麼選、怎麼改。用課本的四個步驟回看自己：描述、分析、解釋、判斷（第 155 頁）。</p>`)}
${task('t9a', '給自己的一句話', q('m_motto'))}
${task('t9b', '學習省思', qs('m1', 'm2', 'm3', 'm4', 'm5', 'm6'), 'h9')}
${task('t9c', 'AI 使用揭露', `<p>誠實說明 AI 做了什麼、你做了什麼，是現在創作者的基本素養。</p>${qs('x_tools', 'x_stage', 'x_self', 'x_ai', 'x_edit')}`, 'h9b')}
${task('t9d', '自我檢核', `<p>選出最符合自己現在狀況的描述。這是給你自己看的，<b>不等於老師的評量成績</b>。評量不看 AI 圖有多華麗，也不看幸福輪的分數高低。</p><div class="rub">${CFG.rubric.map((r, i) => `<fieldset><legend>${esc(r.name)}<small>配分 ${+r.weight}%</small></legend>${r.levels.map((l, j) => `<label><input type="radio" name="self${i}" data-self="${i}" value="${j}" ${(D.self || {})[i] === j ? 'checked' : ''}><b>${5 - j}</b><span>${esc(l)}</span></label>`).join('')}</fieldset>`).join('')}</div>`)}
${task('t9e', '請同學看看', q('x_peer'))}
<section class="task out"><header><h3>學習歷程檔案</h3></header><p>還沒完成也可以先存檔，沒寫的必做內容會標示「尚未完成」。</p>
<fieldset class="priv"><legend>要放進檔案的內容</legend>${Object.entries(PRIV).map(([k, t]) => `<label class="ck"><input type="checkbox" data-priv="${k}" ${priv(k) ? 'checked' : ''}> ${t}</label>`).join('')}<button type="button" class="btn" data-a="public">改成公開分享版（隱藏個人內容）</button></fieldset>
<div class="row"><button type="button" class="btn pri" data-a="pdf">下載 PDF</button><button type="button" class="btn" data-a="print">列印</button><button type="button" class="btn" data-a="preview">更新預覽</button><button type="button" class="btn" data-a="export">匯出學習資料</button><button type="button" class="btn" data-a="import">匯入學習資料</button></div>
<p id="pfstat" class="note" aria-live="polite"></p><div id="pfview" class="pfview"></div>
<h4>繳交作業</h4><p>${esc(CFG.classroomNote)}</p><div class="row">${safeUrl(CFG.classroomUrl) ? `<a class="btn" href="${esc(safeUrl(CFG.classroomUrl))}" target="_blank" rel="noopener">開啟 Google Classroom</a>` : ''}${safeUrl(CFG.padletUrl) ? `<a class="btn" href="${esc(safeUrl(CFG.padletUrl))}" target="_blank" rel="noopener">開啟 Padlet</a>` : ''}</div></section>`
};

/* ---------- AI 回饋紀錄 ---------- */
const MQ = { 1: ['j_why', 'j_first', 'j_time'], 2: ['o_change', 'o_combine', 'o_real', 'c_word', 'c_visual'], 3: ['w_good', 'w_improve', 'w_three', 'w_act'], 4: ['s_why'], 5: ['f_why', 'f_main', 'f_place', 'f_reason', 'f_scale', 'f_mood', 'f_style'], 6: ['a_keep', 'a_change', 'a_like', 'a_dislike', 'a_pick', 'a_next'], 7: ['k_trend', 'k_fit', 'k_unity', 'k_feel', 'r_echo'], 8: ['v_move', 'v_note', 'p_note'], 9: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'] };
const fbHtml = m => { const l = (D.fb || []).filter(f => f.m === m);
  return `<details class="fbk" ${l.length ? 'open' : ''}><summary>AI 回饋紀錄（${l.length}）</summary><p>請 AI 幫忙之後，把過程記下來。這裡會<b>另外保存</b>，不會改動你上面的回答。</p>${l.map(f => `<div class="fbi" data-fbid="${esc(f.id)}"><h4>${esc(f.t)}</h4><div class="q"><label>我的原始回答</label><div class="ro">${esc(f.o) || '（當時還沒有寫）'}</div></div>${[['a', 'AI 提供的建議'], ['r', '我修改後的回答'], ['w', '我採納了嗎？為什麼？']].map(([k, t]) => `<div class="q"><label for="${f.id}${k}">${t}</label><textarea id="${f.id}${k}" rows="2" data-fbk="${k}">${esc(f[k])}</textarea></div>`).join('')}<button type="button" class="btn" data-a="delfb">刪除這筆</button></div>`).join('')}<div class="row"><label class="sel">選一題，帶入我現在的回答 <select id="fbq">${MQ[m].map(k => `<option value="${k}">${Q[k][0]}</option>`).join('')}</select></label><button type="button" class="btn" data-a="addfb">新增紀錄</button></div></details>`; };

/* ---------- 畫面 ---------- */
let route = 0;
const plaque = m => { const c = CFG.modules[m.n]; return `<dl class="plaque"><div><dt>課本單元</dt><dd>${esc(c.unit) || '待教師確認'}</dd></div><div><dt>課本印刷頁碼</dt><dd>${c.pages ? `第 ${esc(c.pages)} 頁` : '待教師確認'}</dd></div><div><dt>課本概念</dt><dd>${esc(c.concepts) || '待教師確認'}</dd></div><div><dt>延伸與跨領域</dt><dd>${esc(c.extra)}</dd></div><div><dt>素養與課綱</dt><dd>${m.core}<details><summary>${m.codes.join('、')}</summary>${m.codes.map(k => `<p><b>${k}</b>　${CURR[k]}</p>`).join('')}<p class="note">標示 * 的內容，課綱建議在每科超過 2 學分時增加。</p></details></dd></div></dl>`; };
const four = m => `<ol class="four"><li><b>我要學什麼？</b>${m.learn}</li><li><b>我要做什麼？</b>${m.act}</li><li><b>我要完成什麼？</b>${m.make}</li><li><b>如果我不會？</b>按「卡住了？」旁邊的按鈕，會產生一段提示詞，讓 AI 一步一步教你。也可以問同學或老師。</li></ol>`;
const viewMod = n => { const m = MODS[n - 1], c = CFG.modules[n];
  return `<article class="mod"><header class="mh"><p class="no">模組 ${n}${m.ext ? '（延伸）' : ''}</p><h1 tabindex="-1">${m.t}</h1><p class="sub">${m.s}</p></header>${plaque(m)}${four(m)}${c.note ? `<div class="tnote"><b>老師補充</b><p>${esc(c.note).replace(/\n/g, '<br>')}</p></div>` : ''}${BODY[n]()}${fbHtml(n)}
<section class="chk"><h3>本關檢核</h3><ul id="chk"></ul></section>
<nav class="pn" aria-label="上一關與下一關">${n > 1 ? `<a class="btn" href="#/m/${n - 1}">上一關：${MODS[n - 2].t}</a>` : '<a class="btn" href="#/">回首頁</a>'}${n < 9 ? `<a class="btn pri" href="#/m/${n + 1}">下一關：${MODS[n].t}</a>` : '<a class="btn" href="#/">回首頁</a>'}</nav></article>`; };
const viewHome = () => `<section class="hero"><div class="ht"><p class="kick">${esc(CFG.school)}　${esc(CFG.course)}　${esc(CFG.teacher)}老師</p><h1 tabindex="-1">${esc(CFG.courseName).replace('，', '，<br>')}</h1><p class="sub">${esc(CFG.subtitle)}<span lang="en">${esc(CFG.subtitleEn)}</span></p><p>你的人生，就像一件正在創作的藝術品。</p><p class="ask">你選擇什麼放進生命？<br>什麼應該放在最重要的位置？<br>什麼值得留下？<br>你希望自己的人生呈現什麼樣的風格？</p><p>今天，你將透過藝術與設計，創作屬於自己的美好人生。</p><div class="row"><button type="button" class="btn pri lgb" data-a="start">${ST ? `繼續創作（${esc(ST.name)}）` : '開始創作'}</button>${ST ? '' : '<button type="button" class="btn lgb" data-a="import">匯入備份</button>'}</div></div><figure><img src="assets/img/hero.jpg" width="896" height="1120" alt="人物側面剪影裡有山丘、小路、打開的書、亮燈的房子、牽手的家人和並肩坐著的朋友，樹和飛鳥從頭頂伸向月亮。"><figcaption>主視覺由 AI 生成，為本課程示意</figcaption></figure></section>
<section class="path"><h2>九個模組，一件作品</h2><p>照順序走，或隨時回頭修改都可以。每個人的速度不一樣，沒有關係。${CFG.hours ? `課程時間：${esc(CFG.hours)}。` : ''}</p><ol class="mods">${MODS.map(m => { const r = tasksOf(m.n, 'req'), e = tasksOf(m.n, 'ext'); return `<li><a href="#/m/${m.n}"><span class="n">${m.n}</span><span class="mt"><b>${m.t}</b><small>${m.make}</small></span><span class="st ${ST && modDone(m.n) ? 'ok' : ''}">${!ST ? (r.length ? `必做 ${r.length}` : '延伸') : modDone(m.n) ? '✓ 完成' : r.length ? `${doneN(r)} / ${r.length}` : `延伸 ${doneN(e)} / ${e.length}`}</span></a></li>`; }).join('')}</ol></section>
<section class="know"><h2>老師怎麼看你的作品</h2><p>評量看的是你的理解、想法、轉化、構圖、判斷和省思，不看 AI 圖有多華麗，也不看幸福輪的分數。完成率只是提醒你的進度，不是成績。</p><details class="rubd"><summary>打開五等第評量規準</summary><div class="tw"><table><thead><tr><th>面向</th>${[5, 4, 3, 2, 1].map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${CFG.rubric.map(r => `<tr><th>${esc(r.name)}<br><small>${+r.weight}%</small></th>${r.levels.map(l => `<td>${esc(l)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></section>
<section class="know"><h2>你的資料在哪裡？</h2><div class="cols2"><p>你寫的字和上傳的圖，只存在<b>這台裝置的這個瀏覽器</b>。老師看不到，也不會傳到網路上。</p><p>清除瀏覽器資料、使用無痕模式或換一台裝置，紀錄就會不見。每次下課前，請按上方的「資料」匯出備份。</p></div></section>`;

/* 局部更新 */
const bar = () => { const b = $('#stu'); if (!ST) { b.innerHTML = '<button type="button" class="btn" data-a="start">選擇學生</button>'; $('#prog').hidden = true; return; }
  const r = tasksOf(0, 'req'), n = doneN(r), p = r.length ? Math.round(n / r.length * 100) : 0, e = tasksOf(0, 'ext');
  b.innerHTML = `<span class="who"><b>${esc(ST.name)}</b><small>${esc(ST.cls)} 班　${esc(ST.seat)} 號</small></span><button type="button" class="btn" data-a="data">資料</button><button type="button" class="btn" data-a="leave">換人</button>`;
  $('#prog').hidden = false; $('#prog').innerHTML = `<div class="track" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="必做任務進度"><i style="width:${p}%"></i></div><span>${route ? `模組 ${route} / 9` : '首頁'}</span><span>必做 ${n} / ${r.length}</span><b>${p}%</b><span class="ex">延伸 ${doneN(e)} / ${e.length}</span><span id="saved"></span>`; stamp(); };
const nav = () => { $('#nav').innerHTML = `<a href="#/" ${route === 0 ? 'aria-current="page"' : ''}>首頁</a>` + MODS.map(m => `<a href="#/m/${m.n}" ${route === m.n ? 'aria-current="page"' : ''} title="${m.t}"><span>${ST && modDone(m.n) ? '✓' : m.n}</span>${m.t}</a>`).join(''); const c = $('#nav [aria-current]'); if (c) $('#nav').scrollLeft = c.offsetLeft - 80; };
let barKey = '';
const refresh = () => {
  if (!ST) return;
  const k = route + TASKS.map(t => +!!t.ok(D)).join('');
  if (k !== barKey) { barKey = k; bar(); nav(); if (Object.keys(dirty).length) $('#saved').textContent = '儲存中…'; }
  $$('[data-tag]').forEach(e => { const t = TASKS.find(x => x.id === e.dataset.tag), ok = t.ok(D); e.textContent = `${kind(t) === 'req' ? '必做' : '延伸'}：${t.t}${ok ? '　✓ 完成' : ''}`; e.classList.toggle('ok', ok); });
  const c = $('#chk'); if (c) c.innerHTML = TASKS.filter(t => t.m === route && kind(t) !== 'off').map(t => { const ok = t.ok(D); return `<li class="${ok ? 'ok' : ''}"><span aria-hidden="true">${ok ? '✓' : '○'}</span><a href="#${t.id}" data-jump="${t.id}">${t.t}</a><small>${kind(t) === 'req' ? '必做' : '延伸'}・${ok ? '已完成' : '還沒完成'}</small></li>`; }).join('');
};
const showImgs = async () => { for (const e of $$('[data-img]')) { const s = e.dataset.img; if (s === '' || e.tagName === 'INPUT') continue; const u = await imgUrl(s); e.innerHTML = u ? `<img src="${u}" alt="${esc(SLOTN[s] || '')}" data-zoom>` : '<span>還沒有圖片</span>'; } $$('[data-delimg]').forEach(b => b.hidden = !D['img_' + b.dataset.delimg]); after.img?.(); };
const SLOTN = { sketch: '我的手繪草圖', space: '我的空間草圖', room: 'AI 理想空間', ai1: 'AI 成果一', ai2: 'AI 成果二', ai3: 'AI 成果三', pano: '360 度全景' };
let after = {};

const mount = {
  1: () => { const log = () => { const r = (D.jar || []).slice(-4); $('#jarlog').innerHTML = r.length ? `<h4>實驗紀錄</h4><ul class="log">${r.map(x => `<li><b>${x.order.map(k => JAR[k].label).join(' → ')}</b><span>高爾夫球放進 ${x.golfIn} 顆${x.golfOut ? `，剩 ${x.golfOut} 顆放不下` : '，全部放得下'}</span></li>`).join('')}</ul>` : ''; }; log();
    live.push(JarSim($('#jar'), r => { set('jar', [...(D.jar || []), r].slice(-12)); log(); })); },
  2: () => { const p = () => PAIRS.forEach((x, i) => { const v = (D.pair || {})[i]; $$(`[data-pair="${i}"]`).forEach(b => { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $(`[data-fb="${i}"]`).textContent = !v ? '' : v === x[1] ? `✓ 對了。${x[2]}` : '再想想。看看上面五種手法的說明，換一個試試。'; }); p(); after.pair = p; },
  3: () => { const w = () => { $('#wheel').innerHTML = wheelSvg(D.wheel); const g = DIMS.map(d => [d[1], (D.wheel || {})[d[0]]]).filter(x => x[1] && !x[1].s && x[1].c && x[1].i && x[1].i > x[1].c).sort((a, b) => (b[1].i - b[1].c) - (a[1].i - a[1].c)); $('#wgap').textContent = g.length ? `目前和理想差距最大的是「${g[0][0]}」。你想從這裡開始，還是先顧好另一個面向？` : ''; }; w(); after.wheel = w; },
  4: () => { const s = () => { const l = D.syms || (D.syms = Array.from({ length: 5 }, () => ({}))); $('#syms').innerHTML = l.map((x, i) => `<fieldset class="sym ${x.top ? 'top' : ''}" data-sym="${i}"><legend>第 ${i + 1} 組</legend><div class="symh"><button type="button" class="btn star" data-a="top" aria-pressed="${!!x.top}">${x.top ? '★ 最重要的三組之一' : '☆ 選為重要'}</button>${l.length > 5 ? '<button type="button" class="btn" data-a="delsym">刪除</button>' : ''}</div><div class="symg">${SYF.map(f => `<label>${f[1]}<textarea rows="1" data-sy="${f[0]}" placeholder="${f[2]}">${esc(x[f[0]])}</textarea></label>`).join('')}</div></fieldset>`).join(''); grow(); }; s(); after.sym = s; },
  5: async () => { symline(); const d = D.img_draft && await Store.file(D.img_draft.id); if (route !== 5) return; const b = Board($('#board'), { w: 1000, h: 1250, guide: frameSvg(D.frame, true), name: '人生構圖草圖', draft: d?.blob, onDraft: bl => putImg('draft', bl), onUse: async (bl, w, h) => { if (await putImg('sketch', bl, { w, h })) { toast('已存成你的手繪草圖。'); showImgs(); } } }); live.push(b); after.frame = () => b.setGuide(frameSvg(D.frame, true)); },
  6: () => { const miss = imgMissing(D); if (!D.pr_zh && D.img_sketch) { set('pr_zh', imagePromptZh(D)); set('pr_en', imagePromptEn(D)); } ['pr_zh', 'pr_en'].forEach(k => $('#' + k).value = D[k] || ''); $('#pready').innerHTML = !D.img_sketch ? `<div class="stop"><b>先完成手繪草圖</b><p>草圖是你自己的構圖，不能用 AI 圖代替。存好草圖後，這裡才能複製提示詞和上傳成果。</p><a class="btn pri" href="#/m/5">去畫草圖</a></div>` : miss.length ? `<p class="note">還可以補充：${miss.map(x => `<a href="#/m/${x[1]}">${x[2]}</a>`).join('、')}。補完回來按「重新產生」。</p>` : '<p class="note">前面的內容都帶進來了。</p>';
    if (!D.img_sketch) $$('[data-copy],[data-regen],[data-up],[data-a=dlsketch]').forEach(b => { b.disabled = true; b.closest('label')?.classList.add('off'); });
    let show = D.aiPick && D['img_' + D.aiPick] ? D.aiPick : [1, 2, 3].map(i => 'ai' + i).find(s => D['img_' + s]) || 'ai1';
    const cmp = async () => { $$('[data-pick]').forEach(b => { const on = D.aiPick === b.dataset.pick; b.classList.toggle('on', on); b.disabled = !D['img_' + b.dataset.pick]; b.textContent = on ? '✓ 我選這張' : '選這張'; b.setAttribute('aria-pressed', on); }); if (!D['img_' + show]) show = [1, 2, 3].map(i => 'ai' + i).find(s => D['img_' + s]) || 'ai1'; $('#cmpt').innerHTML = [1, 2, 3].filter(i => D['img_ai' + i]).map(i => `<button type="button" class="opt ${show === 'ai' + i ? 'on' : ''}" data-cmp="ai${i}">第 ${i} 張</button>`).join(''); const [a, b] = [await imgUrl('sketch'), await imgUrl(show)]; if (route === 6) $('#cmp').innerHTML = `<figure>${a ? `<img src="${a}" alt="我的手繪草圖" data-zoom>` : '<div class="ph">還沒有草圖</div>'}<figcaption>我的手繪草圖</figcaption></figure><figure>${b ? `<img src="${b}" alt="${SLOTN[show]}" data-zoom>` : '<div class="ph">還沒有 AI 成果</div>'}<figcaption>${SLOTN[show]}${D.aiPick === show ? '（我的選擇）' : ''}</figcaption></figure>`; };
    after.img = cmp; after.cmp = s => { show = s; cmp(); }; },
  7: async () => { const p = () => { const c = Array.isArray(D.pal) ? D.pal : PALS[0][1]; $('#room').innerHTML = roomSvg(c); $('#palc').innerHTML = c.map((x, i) => `<label>${PALN[i]}<input type="color" value="${hex(x)}" data-palc="${i}"><span>${hex(x)}</span></label>`).join('') + (Array.isArray(D.pal) ? '' : '<p class="note">選一組配色，或自己調整顏色。</p>'); }; p(); after.pal = p; after.room = () => { $('#room').innerHTML = roomSvg(D.pal); };
    const d = D.img_draft2 && await Store.file(D.img_draft2.id); if (route !== 7) return; live.push(Board($('#board2'), { w: 1250, h: 1000, guide: roomGuide(), name: '空間草圖', draft: d?.blob, onDraft: bl => putImg('draft2', bl), onUse: async (bl, w, h) => { if (await putImg('space', bl, { w, h })) { toast('已存成你的空間草圖。'); showImgs(); } } })); },
  8: () => { let v = null, key = null; after.img = async () => {
      const u = await imgUrl('video'); if (route !== 8) return; $('#vidbox').innerHTML = u ? `<video src="${u}" controls playsinline></video>` : '<span class="note">還沒有影片</span>';
      const p = D.img_pano?.id || ''; if (p === key) return; key = p; if (v) { v.destroy(); v = null; } const box = $('#pano'); box.innerHTML = ''; box.className = ''; if (!p) return;
      const pu = await imgUrl('pano'); await needPano(); if (route !== 8) return; box.className = 'pano'; v = pannellum.viewer(box, { type: 'equirectangular', panorama: pu, autoLoad: true, hfov: 100, orientationOnByDefault: false, strings: { loadingLabel: '載入中…', loadButtonLabel: '點一下載入全景', bylineLabel: '', noPanoramaError: '沒有全景圖', fileAccessError: '讀不到全景圖', malformedURLError: '網址格式不對', iOS8WebGLError: '這個瀏覽器不支援', genericWebGLError: '這台裝置不支援全景檢視', textureSizeError: '圖片太大，這台裝置無法顯示', unknownError: '發生未知的錯誤' } }); }; live.push({ destroy() { v?.destroy(); } }); },
  9: () => { let t; after.pf = () => { clearTimeout(t); t = setTimeout(renderPreview, 900); }; renderPreview(); }
};
const symline = () => { const e = $('#symline'); if (!e) return; const t = topSyms(D); e.innerHTML = t.length ? `<b>你的符號</b>${t.map(s => `<span>${esc(s.v)}：${esc(s.obj)}</span>`).join('')}` : '<b>還沒有符號</b><a href="#/m/4">先去模組 4 找符號</a>'; };
let panoP; const needPano = () => panoP || (panoP = new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/vendor/pannellum/pannellum.css'; const s = document.createElement('script'); s.src = 'assets/vendor/pannellum/pannellum.js'; s.onload = ok; s.onerror = no; document.head.append(l, s); }));
const grow = () => $$('textarea').forEach(t => { if (CSS.supports('field-sizing', 'content')) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; });

const go = async () => {
  $$('dialog[open]').forEach(d => d.dispatchEvent(new Event('cancel', { cancelable: true })));
  const old = live; live = []; after = {}; await Promise.all(old.map(x => x.flush?.())); old.forEach(x => x.destroy?.()); await flush();
  const h = location.hash, m = h.match(/^#\/m\/([1-9])$/);
  if (m && !ST) { route = 0; renderHome(); const ok = await chooser(); if (ok) go(); else location.hash = '#/'; return; }
  route = m ? +m[1] : h === '#/teacher' ? -1 : 0; barKey = '';
  if (route > 0) { $('#main').innerHTML = viewMod(route); bar(); nav(); mount[route]?.(); refresh(); showImgs(); grow(); }
  else if (route === -1) { bar(); nav(); teacherView(); } else renderHome();
  scrollTo(0, 0); $('#main h1')?.focus({ preventScroll: true });
  document.title = (route > 0 ? MODS[route - 1].t + '｜' : route === -1 ? '教師設定｜' : '') + CFG.courseName;
};
const renderHome = () => { $('#main').innerHTML = viewHome(); bar(); nav(); };
addEventListener('hashchange', () => { if (/^#(\/|$)/.test(location.hash) || !location.hash) go(); });

/* ---------- 學生 ---------- */
const enter = async s => { dropUrls(); ST = s; D = s.data; dirty = {}; sessionStorage.setItem(SES, s.id); barKey = ''; };
const leave = async () => { await Promise.all(live.map(x => x.flush?.())); live.forEach(x => x.destroy?.()); live = []; await flush(); ST = null; D = {}; dirty = {}; dropUrls(); sessionStorage.removeItem(SES); };
const chooser = async () => {
  const l = (await Store.students()).sort((a, b) => b.updated - a.updated);
  const r = await dialog({ title: '誰要開始創作？', wide: true, body: `${Store.isMemory() ? '<p class="stop"><b>這個瀏覽器不能儲存資料</b>可能是無痕模式。關掉頁面後紀錄會消失，請改用一般視窗，或離開前匯出備份。</p>' : ''}${l.length ? `<h3>繼續既有的紀錄</h3><ul class="stl">${l.map(s => `<li><button type="button" data-open="${esc(s.id)}"><b>${esc(s.name)}</b><span>${esc(s.cls)} 班 ${esc(s.seat)} 號${s.pin ? '　有 PIN 碼' : ''}</span><small>最近儲存 ${new Date(s.updated).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></button><button type="button" class="btn" data-del="${esc(s.id)}" aria-label="刪除 ${esc(s.name)} 的紀錄">刪除</button></li>`).join('')}</ul>` : ''}<h3>新增學生</h3><div class="grid3"><label>姓名或暱稱<input name="name" maxlength="20" autocomplete="off"></label><label>班級<input name="cls" maxlength="10" inputmode="numeric" placeholder="例：102" autocomplete="off"></label><label>座號<input name="seat" maxlength="4" inputmode="numeric" autocomplete="off"></label></div><p class="note">資料只存在這台裝置的這個瀏覽器。同一台平板的其他使用者看得到這份名單，可以用暱稱，也可以進入後設定 PIN 碼。</p>`,
    buttons: [['匯入備份', 'import', ''], ['新增並開始', 'new', 'pri']],
    onOk: (d, v) => { if (v !== 'new') return; const f = n => $(`[name=${n}]`, d).value.trim(); return ['name', 'cls', 'seat'].some(n => !f(n)) ? '請填寫姓名（或暱稱）、班級和座號。' : l.some(s => s.name === f('name') && s.cls === f('cls') && s.seat === f('seat')) ? '這位學生已經有紀錄了，請從上面的名單繼續。' : (d.v = { name: f('name'), cls: f('cls'), seat: f('seat') }, chooser.v = d.v, ''); },
    onOpen: (d, close) => d.addEventListener('click', e => { const o = e.target.closest('[data-open]'), x = e.target.closest('[data-del]'); if (o) close({ open: o.dataset.open }); if (x) close({ del: x.dataset.del }); }) });
  if (!r) return false;
  if (r === 'import') return (await importFile()) || chooser();
  if (r === 'new') { const s = { id: Store.uid(), ...chooser.v, created: Date.now(), updated: Date.now(), data: {} }; await Store.putStudent(s); navigator.storage?.persist?.(); await enter(s); return true; }
  const s = l.find(x => x.id === (r.open || r.del));
  if (r.del) { await removeStudent(s); return chooser(); }
  if (s.pin && !await askPin(s)) return chooser();
  await enter(s); return true;
};
const askPin = s => dialog({ title: `${s.name} 的 PIN 碼`, body: '<label>PIN 碼<input name="pin" type="password" inputmode="numeric" autocomplete="off" autofocus></label>', buttons: [['取消', null, ''], ['進入', true, 'pri']], onOk: async d => await Store.pinOk(s, $('[name=pin]', d).value) ? '' : 'PIN 碼不正確。' });
const removeStudent = async s => {
  const ok = await dialog({ title: '刪除這份學習紀錄？', body: `<p>會刪除 <b>${esc(s.name)}（${esc(s.cls)} 班 ${esc(s.seat)} 號）</b>的所有回答、草圖和圖片。刪除後無法復原，請確認這是你自己的紀錄，而且已經匯出備份。</p><label>請輸入「${esc(s.name)}」確認<input name="nm" autocomplete="off"></label>`, buttons: [['取消', null, ''], ['永久刪除', true, 'danger']], onOk: d => $('[name=nm]', d).value.trim() === s.name ? '' : '名字不符合，沒有刪除。' });
  if (!ok) return false; await Store.delStudent(s.id); toast('已刪除。'); return true;
};
const exportFile = async () => {
  await Promise.all(live.map(x => x.flush?.())); await flush(); let pw = '';
  const r = await dialog({ title: '匯出學習資料', body: '<p>會下載一個備份檔，裡面有你所有的回答、草圖和圖片。換裝置時可以用它還原。</p><label>備份密碼（可以不填）<input name="pw" type="password" autocomplete="new-password"></label><p class="note">填了密碼，檔案會加密。忘記密碼就打不開，沒有人能幫你找回來。沒有填密碼的檔案，拿到的人都能看到內容。</p>', buttons: [['取消', null, ''], ['下載備份', true, 'pri']], onOk: d => { pw = $('[name=pw]', d).value; return ''; } });
  if (!r) return; await new Promise(r => setTimeout(r, 50));
  try { download(await Store.exportStudent(ST.id, pw), `${fileSafe(`美好人生_${ST.cls}_${ST.seat}_${ST.name}_${new Date().toLocaleDateString('sv')}`)}.json`); set('lastExport', Date.now()); toast('已下載備份檔。'); } catch (e) { toast('匯出失敗：' + e.message); }
};
const importFile = () => new Promise(res => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.oncancel = () => res(false);
  i.onchange = async () => { try {
    let b = await Store.parseBackup(await i.files[0].text(), () => { let v; return dialog({ title: '這個備份檔有密碼', body: '<label>備份密碼<input name="pw" type="password" autocomplete="off"></label>', buttons: [['取消', null, ''], ['還原', true, 'pri']], onOk: d => { v = $('[name=pw]', d).value; return ''; } }).then(r => r ? v : null); });
    if (!b) return res(false);
    const old = await Store.student(b.student.id);
    if (old) { const r = await dialog({ title: '這台裝置已經有這份紀錄', body: `<p><b>${esc(old.name)}</b>：裝置上最近儲存於 ${new Date(old.updated).toLocaleString('zh-TW')}，備份檔是 ${new Date(b.student.updated).toLocaleString('zh-TW')}。</p>`, buttons: [['取消', null, ''], ['另存一份', 'copy', ''], ['用備份取代', 'over', 'danger']] }); if (!r) return res(false); if (r === 'copy') { b = Store.reId(b); b.student.name += '（還原）'; } else { if (old.pin) { if (!await askPin(old)) return res(false); b.student.pin = old.pin; } } }
    if (ST) await leave(); await Store.restore(b.student, b.files); await enter(b.student); toast('已還原學習資料。'); res(true);
  } catch (e) { toast(e.message || '還原失敗。'); res(false); } };
  i.click();
});
const dataPanel = async () => {
  const est = await navigator.storage?.estimate?.().catch(() => null), ex = D.lastExport;
  const r = await dialog({ title: '我的學習資料', body: `<p><b>${esc(ST.name)}</b>　${esc(ST.cls)} 班 ${esc(ST.seat)} 號</p><ul class="plain"><li>最近儲存：${new Date(ST.updated).toLocaleString('zh-TW')}</li><li>最近備份：${ex ? new Date(ex).toLocaleString('zh-TW') : '還沒有備份過'}</li>${est?.usage ? `<li>這個網站在本機使用約 ${(est.usage / 1048576).toFixed(1)} MB</li>` : ''}</ul><p>共用平板上的資料，不等於安全的個人雲端帳戶。下課前請匯出備份，存到自己的雲端硬碟。</p><div class="pact"><button type="button" class="btn pri" data-p="export">匯出備份</button><button type="button" class="btn" data-p="import">匯入備份</button><button type="button" class="btn" data-p="edit">修改姓名班級</button><button type="button" class="btn" data-p="pin">${ST.pin ? '更改或移除 PIN 碼' : '設定 PIN 碼'}</button><button type="button" class="btn danger" data-p="del">刪除我的資料</button></div>`, buttons: [['關閉', null, '']], onOpen: (d, close) => d.addEventListener('click', e => { const p = e.target.closest('[data-p]'); if (p) close(p.dataset.p); }) });
  if (r === 'export') return exportFile();
  if (r === 'import') { if (await importFile()) go(); return; }
  if (r === 'del') { if (await removeStudent(ST)) { dirty = {}; live.forEach(x => x.destroy && (x.flush = null)); live = []; ST = null; D = {}; dropUrls(); sessionStorage.removeItem(SES); location.hash = '#/'; go(); } return; }
  if (r === 'edit') { let v; if (await dialog({ title: '修改基本資料', body: `<div class="grid3">${[['name', '姓名或暱稱'], ['cls', '班級'], ['seat', '座號']].map(f => `<label>${f[1]}<input name="${f[0]}" value="${esc(ST[f[0]])}" autocomplete="off"></label>`).join('')}</div>`, buttons: [['取消', null, ''], ['儲存', true, 'pri']], onOk: d => { v = Object.fromEntries(['name', 'cls', 'seat'].map(n => [n, $(`[name=${n}]`, d).value.trim()])); return Object.values(v).every(Boolean) ? '' : '三個欄位都要填。'; } })) { Object.assign(ST, v); await Store.patch(ST.id, {}, v); bar(); after.pf?.(); } }
  if (r === 'pin') { let p; const x = await dialog({ title: 'PIN 碼', body: `<p>PIN 碼可以避免同學不小心點進你的紀錄。它<b>只是門鎖，不會加密資料</b>，懂電腦的人仍可能從瀏覽器讀到內容。需要保護時，請用有密碼的備份檔，再刪除這台裝置上的紀錄。</p><label>新的 PIN 碼（4 到 8 位數字）<input name="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label><p class="note">忘記 PIN 碼時，只能用之前匯出的備份檔還原。請先備份。</p>`, buttons: [['取消', null, ''], ...(ST.pin ? [['移除 PIN 碼', 'off', '']] : []), ['設定', 'on', 'pri']], onOk: (d, v) => { p = $('[name=pin]', d).value; return v === 'off' || /^\d{4,8}$/.test(p) ? '' : '請輸入 4 到 8 位數字。'; } }); if (x) { const pin = x === 'on' ? await Store.pinHash(p) : null; ST.pin = pin; await Store.patch(ST.id, {}, { pin }); toast(pin ? '已設定 PIN 碼。' : '已移除 PIN 碼。'); } }
};

/* ---------- AI 協助視窗 ---------- */
const openHelp = (key, mode) => dialog({ title: HMODES[mode][0], wide: true, body: `<div class="opts">${HMODES.map((m, i) => `<button type="button" class="opt" data-hm="${i}">${m[0]}</button>`).join('')}</div><label class="ck"><input type="checkbox" name="wa" checked> 帶入我已經寫的回答</label><label for="hp">提示詞（可以修改）</label><textarea id="hp" rows="13"></textarea><p class="note">貼到外部 AI 工具之前，先刪掉你不想分享的個人內容。AI 會說錯，重要的判斷要自己做。</p><div class="row"><button type="button" class="btn pri" data-hc>一鍵複製</button>${tools()}</div>`, onOpen: d => { let m = mode; const u = () => { $('#hp', d).value = helpPrompt(D, key, m, $('[name=wa]', d).checked); $$('[data-hm]', d).forEach(b => { const on = +b.dataset.hm === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }; u(); d.addEventListener('click', e => { const b = e.target.closest('[data-hm]'); if (b) { m = +b.dataset.hm; u(); } if (e.target.closest('[data-hc]')) copyText($('#hp', d).value); }); $('[name=wa]', d).onchange = u; } });

/* ---------- 事件 ---------- */
const ACT = {
  start: async () => { if (!ST && !await chooser()) return; const n = MODS.find(m => !m.ext && !modDone(m.n)); location.hash = `#/m/${n ? n.n : 9}`; if (route === 0) go(); },
  data: dataPanel, export: exportFile, import: async () => { if (await importFile()) { location.hash = '#/'; go(); } },
  leave: async () => { await leave(); location.hash = '#/'; await go(); if (await chooser()) go(); },
  addsym: () => { set('syms', [...D.syms, {}]); after.sym(); }, delsym: async e => { const i = +e.closest('[data-sym]').dataset.sym; if (Object.values(D.syms[i]).some(Boolean) && !await confirmBox('刪除這一組？', '這組符號寫的內容會一起刪除。', '刪除', true)) return; set('syms', D.syms.filter((_, j) => j !== i)); after.sym(); },
  top: e => { const i = +e.closest('[data-sym]').dataset.sym, l = D.syms; if (!l[i].top && l.filter(s => s.top).length >= 3) return toast('已經選了三組。先取消一組，再選這一組。'); set('syms', l.map((s, j) => j === i ? { ...s, top: !s.top } : s)); after.sym(); $(`[data-sym="${i}"] .star`).focus(); },
  tpl: async () => { const i = await loadImg(svgUrl(frameSvg(D.frame, true))), c = document.createElement('canvas'); c.width = 1000; c.height = 1250; c.getContext('2d').drawImage(i, 0, 0, 1000, 1250); c.toBlob(b => download(b, `空白範本_${FRAMES[D.frame || 'custom'][0]}.png`)); },
  tplprint: () => { $('#printRoot').innerHTML = `<div class="sheet tplsheet">${frameSvg(D.frame)}</div>`; document.body.classList.add('printing'); print(); },
  dlsketch: async () => { const f = await Store.file(D.img_sketch.id); download(f.blob, '我的手繪草圖.jpg'); },
  addfb: () => { const k = $('#fbq').value; set('fb', [...(D.fb || []), { id: 'fb' + Date.now(), m: route, k, t: Q[k][0], o: val(D, k), a: '', r: '', w: '' }]); refb(); }, delfb: async e => { const id = e.closest('[data-fbid]').dataset.fbid; if (await confirmBox('刪除這筆紀錄？', '刪除後無法復原。', '刪除', true)) { set('fb', D.fb.filter(f => f.id !== id)); refb(); } },
  pdf: () => printPortfolio(true), print: () => printPortfolio(false), preview: () => renderPreview(),
  public: () => { set('priv', Object.fromEntries(Object.keys(PRIV).map(k => [k, !PRIV_PERSONAL.includes(k)]))); $$('[data-priv]').forEach(c => c.checked = priv(c.dataset.priv)); renderPreview(); toast('已隱藏個人內容。分享前請再看一次預覽。'); }
};
const refb = () => { const e = $('.fbk'), t = document.createElement('div'); t.innerHTML = fbHtml(route); t.firstChild.open = true; e.replaceWith(t.firstChild); grow(); };
document.addEventListener('click', async e => {
  const t = e.target.closest('button,a,[data-zoom]'); if (!t || t.closest('dialog') || t.closest('#jar,.bd [role=toolbar]')) return; const d = t.dataset;
  if (d.a && ACT[d.a] && !t.closest('#board,#board2')) return ACT[d.a](t);
  if (d.jump) { e.preventDefault(); $('#' + d.jump)?.scrollIntoView({ behavior: 'smooth' }); }
  if (d.help) openHelp(d.help, +d.mode);
  if (d.pair) { set('pair', { ...(D.pair || {}), [d.pair]: d.v }); after.pair(); }
  if (d.fill) { $('#' + d.fill).value = d.v; set(d.fill, d.v); }
  if (d.move) { const [a, b] = d.move.split('，'); for (const [k, v] of [['v_move', a], ['v_mean', b.replace('象徵', '')], ['v_el', a.slice(0, 2)]]) if (!val(D, k)) { set(k, v); $('#' + k).value = v; } toast('已填入空白的欄位，可以再修改。'); }
  if (d.copy) { if (!D[d.copy]) return toast('先按「重新產生」。'); copyText(D[d.copy]); }
  if (d.regen) { const n = PGEN[d.regen](D); if (D[d.regen] && D[d.regen] !== n && !await confirmBox('重新產生提示詞？', '你對提示詞做的修改會被新的內容取代。前面各關的回答不受影響。', '重新產生')) return; set(d.regen, n); $('#' + d.regen).value = n; grow(); toast('已依照最新的回答產生。'); }
  if (d.delimg && await confirmBox('刪除這個檔案？', '會從這台裝置移除，無法復原。', '刪除', true)) { await delImg(d.delimg); showImgs(); after.pf?.(); }
  if (d.pick) { set('aiPick', d.pick); after.img(); } if (d.cmp) after.cmp(d.cmp);
  if (d.pal) { set('pal', [...PALS[+d.pal][1]]); after.pal(); }
  if ('zoom' in d) dialog({ title: t.alt || '圖片', wide: true, body: `<img class="zoomed" src="${t.src}" alt="${esc(t.alt)}">` });
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset; if (!ST || t.closest('dialog,#board,#board2')) return;
  if (t.tagName === 'TEXTAREA') { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
  if (d.f) { set(d.f, t.value); after.pf?.(); }
  if (d.sy) { const i = +t.closest('[data-sym]').dataset.sym; set('syms', D.syms.map((s, j) => j === i ? { ...s, [d.sy]: t.value } : s)); }
  if (d.fbk) { const id = t.closest('[data-fbid]').dataset.fbid; set('fb', D.fb.map(f => f.id === id ? { ...f, [d.fbk]: t.value } : f)); after.pf?.(); }
  if (d.w) { const f = t.closest('[data-dim]'), k = f.dataset.dim, o = { ...((D.wheel || {})[k] || {}) }; if (d.w === 's') { o.s = t.checked; f.classList.toggle('skipped', t.checked); } else { o[d.w] = +t.value || null; t.nextElementSibling.textContent = o[d.w] || '–'; } set('wheel', { ...(D.wheel || {}), [k]: o }); after.wheel(); }
  if (d.palc) { const p = [...(Array.isArray(D.pal) ? D.pal : PALS[0][1])]; p[+d.palc] = t.value; set('pal', p); t.nextElementSibling.textContent = t.value; after.room(); }
});
document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset; if (!ST || t.closest('dialog,#board,#board2')) return;
  if (d.r) { set(d.r, t.value); after.frame?.(); }
  if (d.skip) { set(d.skip + '__skip', t.checked); t.closest('.q').classList.toggle('skipped', t.checked); }
  if (d.self) { set('self', { ...(D.self || {}), [d.self]: +t.value }); after.pf?.(); }
  if (d.priv) { set('priv', { ...(D.priv || {}), [d.priv]: t.checked }); after.pf?.(); }
  if (t.type !== 'file' || !t.files[0]) return; const f = t.files[0]; t.value = '';
  try {
    if (d.up) { const s = await shrink(f); if (await putImg(d.up, s.blob, { w: s.w, h: s.h, name: f.name })) { if (/^ai/.test(d.up) && !D.aiPick) toast('已儲存。記得選出最符合理念的一張。'); else toast('已儲存圖片。'); showImgs(); } }
    if ('uppano' in d) { const s = await shrink(f, 4096); if (Math.abs(s.ow / s.oh - 2) > .02) return toast(`這張圖的比例是 ${(s.ow / s.oh).toFixed(2)}:1，不是 2:1，不能當成 360 度全景。`); if (await putImg('pano', s.blob, { w: s.w, h: s.h, name: f.name })) { toast('已儲存。轉一圈，檢查左右接縫是否連續。'); showImgs(); } }
    if ('upvid' in d) { if (!/^video\//.test(f.type)) return toast('請選擇影片檔。'); if (f.size > 41943040) return toast('影片超過 40 MB。請先壓縮，或改貼影片連結。'); if (await putImg('video', f, { name: f.name })) { toast('已儲存影片。'); showImgs(); } }
  } catch (x) { toast(x.message); }
});

(async () => {
  await Store.open();
  const id = sessionStorage.getItem(SES), s = id && await Store.student(id); if (s) await enter(s);
  await go(); document.documentElement.dataset.ready = '1';
})();
