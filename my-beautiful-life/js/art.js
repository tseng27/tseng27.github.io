/* 向量插圖：外框、構圖示意、房間示意（皆為本網站自繪） */
const PROFILE = 'M66 496C70 440 96 402 116 368C130 350 138 330 130 306C98 290 80 250 68 205C54 120 120 62 210 62C270 62 312 92 314 140C314 160 312 172 316 186C318 200 313 208 317 218C324 230 338 244 339 252C339 260 328 262 324 266C322 272 328 278 326 286C324 292 318 292 319 298C322 306 316 326 300 332C282 338 262 330 250 336C240 350 234 376 236 392C256 414 282 452 290 496Z';
const FRAMES = {
  jar: ['透明罐子', 'a transparent glass jar', '看得見裡面，也看得見先後層次', '<path d="M112 40H288V74H112Z"/><path d="M122 74V92C84 102 74 122 74 152V436C74 462 90 476 116 476H284C310 476 326 462 326 436V152C326 122 316 102 278 92V74"/>'],
  vase: ['花瓶', 'a vase', '讓東西從裡面長出來', '<path d="M152 40H248C240 90 236 116 262 150C316 200 336 262 318 336C304 404 278 440 262 476H138C122 440 96 404 82 336C64 262 84 200 138 150C164 116 160 90 152 40Z"/>'],
  cup: ['杯子', 'a cup', '每天都會拿起來的日常', '<path d="M70 110H290V360C290 430 250 466 180 466C110 466 70 430 70 360Z"/><path d="M290 170H322C352 170 366 194 366 228C366 278 336 306 290 306"/>'],
  bag: ['行李箱', 'a suitcase', '你會帶著哪些東西走', '<path d="M56 130H344A16 16 0 0 1 360 146V424A16 16 0 0 1 344 440H56A16 16 0 0 1 40 424V146A16 16 0 0 1 56 130Z"/><path d="M144 130V88A14 14 0 0 1 158 74H242A14 14 0 0 1 256 88V130M96 440V462M304 440V462"/>'],
  front: ['人物正面剪影', 'a front-facing human bust silhouette', '直接面對觀看的人', '<path d="M200 44C258 44 288 88 284 150C294 150 298 164 292 184C288 200 282 206 276 206C268 238 254 262 236 276V312C262 336 330 338 354 380C368 406 372 450 374 496H26C28 450 32 406 46 380C70 338 138 336 164 312V276C146 262 132 238 124 206C118 206 112 200 108 184C102 164 106 150 116 150C112 88 142 44 200 44Z"/>'],
  profile: ['人物側面剪影', 'a side-profile human head silhouette', '像是正在看著某個方向', `<path d="${PROFILE}"/>`],
  body: ['人物全身剪影', 'a full-body standing human silhouette', '從頭到腳都是生活的位置', '<path d="M200 24C226 24 242 44 240 70C239 90 230 104 220 110V122C250 128 276 134 284 160L318 282C324 304 298 312 290 292L258 214L262 300L254 468C253 486 212 486 211 468L200 330L189 468C188 486 147 486 146 468L138 300L142 214L110 292C102 312 76 304 82 282L116 160C124 134 150 128 180 122V110C170 104 161 90 160 70C158 44 174 24 200 24Z"/>'],
  custom: ['自訂輪廓', 'a custom outline drawn by the student', '自己畫一個代表你的外形', '<path stroke-dasharray="8 8" d="M40 40H360V460H40Z"/>']
};
const frameSvg = (k, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="1000" height="1250">${bg ? '<rect width="400" height="500" fill="#fff"/>' : ''}<g fill="none" stroke="#8b8d87" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${(FRAMES[k] || FRAMES.custom)[3]}</g></svg>`;
/* 室內草圖底稿：一點透視 */
const roomGuide = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 400" width="1250" height="1000"><rect width="500" height="400" fill="#fff"/><g fill="none" stroke="#a9aba4" stroke-width="2"><path d="M140 90H360V260H140Z"/><path d="M0 0L140 90M500 0L360 90M0 400L140 260M500 400L360 260"/></g></svg>`;

const GY = '#d8d4c8', DK = "#3f5a70", E2 = '#b5813a', M2 = '#6f7d4a';
const PRIN = [
  ['主從關係', '先決定誰是主角，其他元素用來襯托它。', `<circle cx="60" cy="42" r="24" fill="${DK}"/><circle cx="22" cy="68" r="6" fill="${GY}"/><circle cx="98" cy="68" r="6" fill="${GY}"/><circle cx="98" cy="20" r="5" fill="${GY}"/>`],
  ['視覺焦點', '用對比、方向或光線，讓眼睛第一眼就看到。', `<path d="M4 6L54 38M116 6L66 38M4 84L54 50M116 84L66 50" stroke="${GY}" stroke-width="3"/><circle cx="60" cy="44" r="9" fill="${E2}"/>`],
  ['大小比例', '畫大不等於重要。小小的東西也能是主角。', `<rect x="10" y="20" width="58" height="60" fill="${GY}"/><rect x="88" y="66" width="12" height="14" fill="${E2}"/>`],
  ['前後層次', '前面遮住後面，畫面就有遠近。', `<path d="M0 60L40 24L80 60Z" fill="${GY}"/><path d="M36 74L78 34L120 74Z" fill="${M2}"/><rect y="70" width="120" height="20" fill="${DK}"/>`],
  ['位置安排', '放中央感覺穩定，放邊緣感覺在移動。', `<path d="M40 0V90M80 0V90M0 30H120M0 60H120" stroke="${GY}" stroke-width="1.4"/><circle cx="80" cy="30" r="10" fill="${E2}"/>`],
  ['色彩關係', '相近的顏色有整體感，對比的顏色會跳出來。', `<rect x="8" y="16" width="26" height="58" fill="#4f7390"/><rect x="36" y="16" width="26" height="58" fill="#5b7f87"/><rect x="64" y="16" width="26" height="58" fill="#6f95a5"/><rect x="92" y="16" width="20" height="58" fill="${E2}"/>`],
  ['平衡', '兩邊不必一樣，重量感要相當。', `<path d="M10 66H110M60 66L52 82H68Z" stroke="${DK}" stroke-width="2.4" fill="${DK}"/><circle cx="32" cy="44" r="20" fill="${M2}"/><circle cx="86" cy="58" r="7" fill="${E2}"/><circle cx="102" cy="58" r="7" fill="${E2}"/>`],
  ['節奏', '重複與變化，帶著眼睛往前走。', [10, 28, 46, 64, 82, 100].map((x, i) => `<rect x="${x}" y="${74 - [18, 32, 24, 44, 30, 58][i]}" width="11" height="${[18, 32, 24, 44, 30, 58][i]}" fill="${i === 5 ? E2 : DK}"/>`).join('')],
  ['留白', '空白可以是休息、自由，也可以是還沒決定的事。', `<circle cx="92" cy="68" r="8" fill="${DK}"/>`]
];
/* 配色預覽房間：牆、地板、家具、點綴 */
const roomSvg = p => { const [w, f, m, a] = (p || []).map(hex), k = 'stroke="#2b2e2c" stroke-width="1.4" stroke-linejoin="round"';
  return `<svg viewBox="0 0 400 260" role="img" aria-label="配色預覽房間"><rect width="400" height="260" fill="${w}"/><path d="M0 0L60 26V178L0 236Z" fill="${w}"/><path d="M0 0L60 26V178L0 236Z" fill="#000" opacity=".08"/><path d="M0 236L60 178H400V260H0Z" fill="${f}" ${k}/><path d="M60 0V178" stroke="#2b2e2c"/><g ${k}><path d="M96 46H176V122H96Z" fill="#eef3f2"/><path d="M136 46V122M96 84H176"/><path d="M84 38H100V136H84ZM172 38H188V136H172Z" fill="${a}"/><rect x="228" y="44" width="52" height="66" fill="#fbfaf6"/><path d="M236 100L252 76L262 88L272 68V100Z" fill="${a}"/><path d="M206 134H330A10 10 0 0 1 340 144V180H196V144A10 10 0 0 1 206 134Z" fill="${m}"/><path d="M186 160H206V206H186ZM330 160H350V206H330Z" fill="${m}"/><path d="M206 180H330V204H206Z" fill="${m}"/><rect x="216" y="156" width="28" height="24" rx="4" fill="${a}"/><ellipse cx="236" cy="232" rx="110" ry="14" fill="${a}"/><path d="M196 214H276L284 222H188ZM198 222V240M274 222V240" fill="${m}"/><path d="M366 206V96" fill="none"/><path d="M350 70H382L392 98H340Z" fill="#f3e3b8"/><path d="M96 196H124L120 222H100Z" fill="${m}"/><path d="M110 196C96 176 88 168 82 150C98 156 106 170 110 186C112 160 118 148 134 138C136 160 124 178 110 196Z" fill="#6f7d4a"/></g></svg>`; };
