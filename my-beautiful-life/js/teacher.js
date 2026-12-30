/* 教師設定：只改這台裝置的瀏覽器。要讓全班看到，需下載設定檔放回 GitHub。 */
const cfgGet = p => p.split('.').reduce((o, k) => o?.[k], CFG), cfgSet = (o, p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((a, b) => a[b] ?? (a[b] = {}), o)[l] = v; };
function teacherView() {
  const f = (p, l, ph = '', big) => `<label class="tf">${l}${big ? `<textarea data-c="${p}" rows="2" placeholder="${ph}">${esc(cfgGet(p))}</textarea>` : `<input data-c="${p}" value="${esc(cfgGet(p))}" placeholder="${ph}">`}</label>`;
  $('#main').innerHTML = `<article class="mod teacher"><header class="mh"><h1 tabindex="-1">教師設定</h1><p class="sub">修改課程資料、任務和連結</p></header>
<div class="stop"><b>這一頁沒有登入保護</b><p>網站是純前端，任何人都能打開這一頁。在這裡修改，<b>只會影響這台裝置的這個瀏覽器</b>，看不到學生的資料，也不能遠端管理。</p><p>要讓全班都看到新設定：按「下載設定檔」，把檔案上傳到 GitHub 儲存庫的 <code>data/course-config.js</code>，取代原本的檔案。</p></div>
<section class="know"><h3>課程資料</h3><div class="grid2">${f('courseName', '課程名稱')}${f('subtitle', '副標題')}${f('subtitleEn', '英文副標題')}${f('school', '學校名稱')}${f('teacher', '教師姓名')}${f('course', '年級與科目')}${f('hours', '課程時間', '例如：4 節課')}</div></section>
<section class="know"><h3>影片與連結</h3><div class="grid2">${f('videoUrl', '人生之罐影片網址', 'https://')}${f('videoTitle', '影片名稱')}${f('qrImage', 'QR Code 圖片網址（留空會自動產生）', 'https://')}${f('padletUrl', 'Padlet 網址', 'https://')}${f('classroomUrl', 'Google Classroom 網址', 'https://')}${f('arToolName', 'AR 工具名稱')}${f('arToolUrl', 'AR 工具網址', 'https://')}</div>${f('classroomNote', 'Google Classroom 繳交說明', '', 1)}<label class="tf">AI 工具連結（一行一個：名稱｜網址）<textarea data-ai rows="4">${esc(CFG.aiTools.map(t => `${t.name}｜${t.url}`).join('\n'))}</textarea></label></section>
<section class="know"><h3>各模組的課本對應</h3><p class="note">頁碼請填課本印刷頁碼。PDF 檔案頁碼的換算：第六課＝印刷頁碼減 145，第七課＝印刷頁碼減 185。</p>${MODS.map(m => `<details><summary>模組 ${m.n}：${m.t}</summary><div class="grid2">${f(`modules.${m.n}.unit`, '對應單元')}${f(`modules.${m.n}.pages`, '印刷頁碼')}</div>${f(`modules.${m.n}.concepts`, '課本概念', '', 1)}${f(`modules.${m.n}.extra`, '延伸與跨領域', '', 1)}${f(`modules.${m.n}.note`, '老師補充教材（會顯示在這一關最上方）', '', 1)}</details>`).join('')}</section>
<section class="know"><h3>必做與延伸任務</h3><div class="tl">${TASKS.map(t => `<label>模組 ${t.m}　${t.t}<select data-t="${t.id}">${[['req', '必做'], ['ext', '延伸'], ['off', '不顯示']].map(o => `<option value="${o[0]}" ${kind(t) === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>`).join('')}</div></section>
<section class="know"><h3>評量規準</h3><p id="rsum" class="note"></p>${CFG.rubric.map((r, i) => `<details><summary>${esc(r.name)}（${+r.weight}%）</summary><div class="grid2">${f(`rubric.${i}.name`, '面向')}${f(`rubric.${i}.weight`, '配分 %')}</div>${r.levels.map((_, j) => f(`rubric.${i}.levels.${j}`, `第 ${5 - j} 等`, '', 1)).join('')}</details>`).join('')}</section>
<div class="tbar"><button type="button" class="btn pri" id="tcSave">儲存在這台裝置</button><button type="button" class="btn" id="tcDl">下載設定檔</button><button type="button" class="btn" id="tcReset">恢復網站預設</button></div></article>`;
  const read = () => {
    const c = structuredClone(CFG);
    $$('#main [data-c]').forEach(e => cfgSet(c, e.dataset.c, /weight$/.test(e.dataset.c) ? Math.max(0, +e.value || 0) : e.value.trim()));
    c.aiTools = $('[data-ai]').value.split('\n').map(l => l.split(/[｜|]/)).filter(x => x[1] && safeUrl(x[1])).map(x => ({ name: x[0].trim(), url: safeUrl(x[1]) }));
    c.tasks = {}; $$('#main [data-t]').forEach(e => { if (e.value !== TASKS.find(t => t.id === e.dataset.t).k) c.tasks[e.dataset.t] = e.value; });
    return c;
  };
  const check = c => { const bad = [['videoUrl', '影片'], ['qrImage', 'QR Code'], ['padletUrl', 'Padlet'], ['classroomUrl', 'Classroom'], ['arToolUrl', 'AR 工具']].filter(x => c[x[0]] && !safeUrl(c[x[0]])); if (bad.length) { toast(`${bad.map(x => x[1]).join('、')}的網址格式不對，請用 https:// 開頭。`); return false; } return true; };
  const sum = () => { const s = read().rubric.reduce((a, r) => a + r.weight, 0); $('#rsum').textContent = `配分合計 ${s}%${s === 100 ? '' : '，建議調整為 100%'}`; }; sum(); $('#main article').addEventListener('input', sum);
  $('#tcSave').onclick = () => { const c = read(); if (!check(c)) return; localStorage.setItem(CFG_KEY, JSON.stringify(c)); CFG = c; bar(); toast('已儲存在這台裝置。'); };
  $('#tcDl').onclick = () => { const c = read(); if (check(c)) download(new Blob(['/* 課程設定檔：放到 data/course-config.js。這個檔案會公開，請不要寫入學生資料、密碼或 API 金鑰。 */\nwindow.COURSE_CONFIG = ' + JSON.stringify(c, null, 2) + ';\n'], { type: 'text/javascript' }), 'course-config.js'); };
  $('#tcReset').onclick = async () => { if (!await confirmBox('恢復網站預設？', '會清除這台裝置上的教師設定，不影響學生資料。', '恢復預設', true)) return; localStorage.removeItem(CFG_KEY); CFG = window.COURSE_CONFIG; go(); toast('已恢復預設。'); };
}
