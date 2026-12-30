/* 提示詞：把學生已經寫下的內容帶進來；沒寫的欄位不補、不猜 */
const labelOf = k => k === 'o_work' ? '我觀察的作品' : k === 'c_concept' ? '我選的概念' : Q[k]?.[0] || k;
const answersText = (d, keys) => keys.map(k => {
  if (k === 'syms') return (d.syms || []).filter(s => s.v || s.obj).map((s, i) => `第 ${i + 1} 組${s.top ? '（我選為最重要）' : ''}：` + SYF.filter(f => String(s[f[0]] || '').trim()).map(f => `${f[1]}：${s[f[0]].trim()}`).join('；')).join('\n');
  if (k === 'frame') return d.frame ? `我選的外框：${FRAMES[d.frame]?.[0]}` : '';
  return val(d, k) ? `${labelOf(k)}\n→ ${val(d, k)}` : '';
}).filter(Boolean).join('\n');
const HMODES = [['我看不懂，請 AI 教我', '我看不懂這個概念，請先從最簡單的地方開始教我。'], ['給我一個例子', '請先給我一個和高中生活有關的例子，例子不要和我的作業答案一樣。'], ['一步一步引導我', '請把這個任務拆成幾個小步驟，一次只帶我做一步。'], ['協助我整理自己的想法', '我已經有一些想法，但是很亂。請用提問幫我整理，不要加入我沒說過的內容。'], ['協助我改進回答', '請先說出我的回答哪裡寫得清楚，再指出一個可以更具體的地方，讓我自己修改。']];
const helpPrompt = (d, key, mode, withAns) => {
  const [m, concept, task, keys] = HELP[key], a = withAns ? answersText(d, keys) : '';
  return `你是一位具有耐心的高中美術自主學習引導老師。

我是高中一年級學生，目前正在學習「模組 ${m}：${MODS[m - 1].t}」的以下內容：

${concept}

我正在進行的任務是：

${task}

我目前的想法是：

${a || '（我還沒有寫下想法）'}

我現在最需要的協助：${HMODES[mode][1]}

請使用繁體中文及台灣高中生容易理解的語言。

先用簡單的方式解釋概念，再提供與高中生活有關的具體例子。

請一次只問我一個問題，透過循序漸進的提問，協助我形成自己的想法。

不要直接替我完成學習單，不要直接替我決定答案。

如果我的回答不完整，請指出可以思考的方向。

如果我還是不理解，請換一種方式解釋。

最後協助我整理自己的回答，但保留我的原始觀點。`;
};
const symPrompt = d => `你是我的視覺象徵發想夥伴。我是高中一年級學生，正在把人生價值變成看得見的符號。

我目前的想法：
${answersText(d, ['syms']) || '（我還沒有寫下想法，請先問我最重視的一件事）'}

請使用繁體中文，照下面的方式進行：
1. 一次只談一個價值。先問我一個和這個價值有關的真實生活經驗，等我回答。
2. 根據我的經驗，提出三個差別很大的視覺象徵，每個用一句話說明物件、色彩、形狀和材質。至少一個不要是常見的符號。
3. 問我哪一個最像我、為什麼。最後的選擇和理由由我決定。

不要替我選，不要替我寫理由。不要問我的姓名、學校、住址等個人資料。`;
const topSyms = d => { const l = (d.syms || []).filter(s => s.v && s.obj); const t = l.filter(s => s.top); return t.length ? t : l; };
const line = (l, v) => v ? `${l}：${v}\n` : '';
const imgMissing = d => [[!d.img_sketch, 5, '手繪草圖'], [!d.frame, 5, '外框'], [!topSyms(d).length, 4, '視覺符號'], [!val(d, 'f_main'), 5, '主要視覺元素'], [!val(d, 'f_place'), 5, '元素位置'], [!val(d, 'f_reason'), 5, '安排的理由'], [!val(d, 'f_mood'), 5, '情緒'], [!val(d, 'f_style'), 5, '色彩與風格']].filter(x => x[0]);
const imagePromptZh = d => {
  const s = topSyms(d), u = k => s.map(x => String(x[k] || '').trim() ? `${x.v.trim()}－${x[k].trim()}` : '').filter(Boolean).join('；');
  return `請以我附上的手繪草圖為主要構圖參考，把它完成為一件完整的視覺作品。如果你沒有看到草圖，請先提醒我附上，不要先畫。

作品主題：我的美好人生構圖
${line('人生價值', s.map(x => x.v.trim()).join('、'))}${line('個人視覺符號', s.map(x => `${x.v.trim()}＝${x.obj.trim()}${x.way ? `（${x.way.trim()}）` : ''}`).join('；'))}${line('構圖外框', d.frame && FRAMES[d.frame]?.[0])}${line('主要元素', val(d, 'f_main'))}${line('元素位置', val(d, 'f_place'))}${line('大小比例與留白', val(d, 'f_scale'))}${line('符號的色彩', u('col'))}${line('符號的形狀', u('shape'))}${line('材質', u('mat'))}${line('情緒', val(d, 'f_mood'))}${line('色彩與藝術風格', val(d, 'f_style'))}${line('創作理念', val(d, 'f_reason'))}
必須遵守：
1. 保留草圖原本的元素位置、主從關係、比例與核心意義。草圖上留白的地方請保持留白。
2. 不可以增加和我的理念無關的物件。
3. 你負責視覺化、細節、光影與藝術表現，不要重新決定我的人生構圖。
4. 不要出現文字、商標、現成的卡通角色，也不要模仿特定在世藝術家的作品。
5. 直式畫面，比例 4:5。`;
};
const imagePromptEn = d => {
  const s = topSyms(d), l = (a, b) => b ? `${a}: ${b}\n` : '';
  return `Use my attached hand-drawn sketch as the primary composition reference and develop it into a finished artwork. If you cannot see the sketch, ask me to attach it before generating anything.
The words in 「」 are my own notes in Traditional Chinese. Interpret them faithfully.

Title: My Beautiful Life
${l('Life values', s.map(x => `「${x.v.trim()}」`).join(', '))}${l('Personal visual symbols', s.map(x => `「${x.v.trim()}」 shown as 「${x.obj.trim()}」${x.way ? `, 「${x.way.trim()}」` : ''}${x.col ? `, color 「${x.col.trim()}」` : ''}${x.mat ? `, material 「${x.mat.trim()}」` : ''}`).join('; '))}${l('Container / frame', d.frame && FRAMES[d.frame]?.[1])}${[['Main elements', 'f_main'], ['Placement', 'f_place'], ['Scale and empty space', 'f_scale'], ['Mood', 'f_mood'], ['Color and art style', 'f_style'], ['Concept', 'f_reason']].map(([a, k]) => l(a, val(d, k) && `「${val(d, k)}」`)).join('')}
Rules:
1. Preserve the original placement, visual hierarchy, proportions and core meaning of the sketch. Keep empty areas empty.
2. Do not add objects unrelated to my concept.
3. You handle rendering, detail, light and artistic finish. Do not redesign my composition.
4. No text, logos or existing cartoon characters. Do not imitate a specific living artist.
5. Portrait format, 4:5 aspect ratio.`;
};
const PALN = ['牆面', '地板', '家具', '點綴'];
const palText = d => Array.isArray(d.pal) ? d.pal.map((c, i) => `${PALN[i]} ${c}`).join('、') : '';
const roomPrompt = d => `請以我附上的空間草圖為主要參考，畫一張室內設計圖。如果你沒有看到草圖，請先提醒我附上，不要先畫。

${line('空間名稱', val(d, 'r_name'))}${line('主要使用者', val(d, 'r_user'))}${line('希望進行的活動', val(d, 'r_act'))}${line('重要人生價值', val(d, 'r_value') || topSyms(d).map(s => s.v).join('、'))}${line('我的視覺符號', topSyms(d).map(s => `${s.v.trim()}＝${s.obj.trim()}`).join('；'))}${line('空間功能', val(d, 'r_func'))}${line('家具', val(d, 'r_furn'))}${line('色彩', palText(d))}${line('材質', val(d, 'r_mat'))}${line('自然光', val(d, 'r_sun'))}${line('人工照明', val(d, 'r_lamp'))}${line('植物', val(d, 'r_plant'))}${line('藝術作品', val(d, 'r_art'))}${line('整體風格', val(d, 'r_style'))}
必須遵守：
1. 保留草圖上門窗、家具的位置和大小關係。
2. 用空間、光線和物件表達我的人生價值，不要只是變得豪華。
3. 不要增加和我的需求無關的物件。
4. 比例合理，留出走動的空間。畫面裡不要有人、文字、商標或現成的卡通角色。
5. 橫式畫面，站在門口往裡看的視角。`;
const videoPrompt = d => `請以我附上的作品為第一個畫面，製作一段 5 到 8 秒的短影片。

${line('會動的元素', val(d, 'v_el'))}${line('它的象徵', val(d, 'v_mean'))}${line('動作', val(d, 'v_move'))}${line('情緒', val(d, 'f_mood'))}
必須遵守：
1. 只有上面寫的元素會動，其他部分保持原本的位置與構圖。
2. 動作緩慢、連續，鏡頭固定不動。
3. 第一格畫面要和我附上的圖一樣，方便之後對齊 AR 作品。
4. 不要增加新的物件、文字或商標。

English: Image-to-video, 5–8 seconds, static camera, first frame identical to the attached artwork. Only the element described above moves, slowly and continuously. Keep everything else unchanged. No new objects, no text, no logos.`;
const panoPrompt = d => `請把我的理想空間做成 360 度全景圖。

${line('空間名稱', val(d, 'r_name'))}${line('重要人生價值', val(d, 'r_value'))}${line('家具', val(d, 'r_furn'))}${line('色彩', palText(d))}${line('材質', val(d, 'r_mat'))}${line('光線', [val(d, 'r_sun'), val(d, 'r_lamp')].filter(Boolean).join('、'))}${line('整體風格', val(d, 'r_style'))}
格式要求：
Equirectangular panorama
360-degree spherical environment
2:1 aspect ratio
Seamless horizontal continuity (the left and right edges must connect)
Consistent interior architecture
Camera at the center of the room, eye level 1.6 m, level horizon
No people, no text, no logos`;
