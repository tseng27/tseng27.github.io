/* 八面向幸福輪：實心扇形＝目前，粗虛線＝理想 */
const DIMS = [
  ['physical', '身體健康', 'Physical', '睡眠、飲食、運動', '#6f7d4a'], ['emotional', '情緒健康', 'Emotional', '認識與照顧自己的情緒', '#b5813a'],
  ['social', '人際社交', 'Social', '家人、朋友、同學', '#a2604a'], ['intellectual', '知識與學習', 'Intellectual', '好奇、思考、學新東西', '#4f7390'],
  ['spiritual', '精神與價值', 'Spiritual', '信念、意義、內心平靜', '#6e6486'], ['occupational', '生涯與職業', 'Occupational', '興趣、志向、未來想做的事', '#3f6b63'],
  ['financial', '財務與資源', 'Financial', '零用錢、時間與資源的運用', '#8a7a3c'], ['environmental', '環境與生活空間', 'Environmental', '房間、教室、住的地方', '#5b7f87']];
const wheelSvg = (w, o = {}) => {
  const R = 150, C = 215, pt = (r, a) => `${(C + r * Math.cos(a)).toFixed(1)} ${(C + r * Math.sin(a)).toFixed(1)}`, S = Math.PI / 4, A = i => -Math.PI / 2 + i * S;
  let g = '';
  for (let k = 2; k <= 10; k += 2) g += `<circle cx="${C}" cy="${C}" r="${R * k / 10}" fill="none" stroke="#cfcabd" stroke-width="${k === 10 ? 1.4 : .7}"/><text x="${C + 3}" y="${C - R * k / 10 + 10}" font-size="9" fill="#6b6d68">${k}</text>`;
  DIMS.forEach((d, i) => {
    const v = w?.[d[0]] || {}, a = A(i), b = A(i + 1), m = (a + b) / 2, sec = r => `M${C} ${C}L${pt(r, a)}A${r} ${r} 0 0 1 ${pt(r, b)}Z`;
    if (!v.s && v.c) g += `<path d="${sec(R * v.c / 10)}" fill="${d[4]}" fill-opacity=".82" stroke="#f5f2ea" stroke-width="1.5"/>`;
    if (!v.s && v.i) { const r = R * v.i / 10; g += `<path d="M${pt(r, a + .02)}A${r} ${r} 0 0 1 ${pt(r, b - .02)}" fill="none" stroke="#2b2e2c" stroke-width="3" stroke-dasharray="6 4"/>`; }
    if (v.s) g += `<text x="${pt(R * .6, m).split(' ')[0]}" y="${pt(R * .6, m).split(' ')[1]}" text-anchor="middle" font-size="11" fill="#6b6d68">不作答</text>`;
    g += `<path d="M${C} ${C}L${pt(R, a)}" stroke="#cfcabd" stroke-width=".8"/>`;
    const [lx, ly] = pt(R + 32, m).split(' ').map(Number), t = d[1].length > 5 ? ['環境與', '生活空間'] : [d[1]];
    t.forEach((s, j) => g += `<text x="${lx}" y="${ly + j * 15 - (t.length - 1) * 5}" text-anchor="middle" font-size="13" font-weight="700" fill="#2b2e2c">${s}</text>`);
    if (!v.s && (v.c || v.i)) g += `<text x="${lx}" y="${ly + 15 + (t.length - 1) * 10}" text-anchor="middle" font-size="11" fill="#4c4f4b">${v.c || '–'} → ${v.i || '–'}</text>`;
  });
  return `<svg viewBox="0 0 430 430" role="img" aria-label="八面向幸福輪，${DIMS.map(d => { const v = w?.[d[0]] || {}; return d[1] + (v.s ? '不作答' : `目前${v.c || '未填'}、理想${v.i || '未填'}`); }).join('；')}">${g}</svg>`;
};
