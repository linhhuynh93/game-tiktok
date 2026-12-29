// Đọc giáo trình (data/school.js) và tạo bài luyện tập cho game Lớp học tiếng Anh
import { LEVELS, TEXT } from '/data/school.js';

const rnd = (n) => Math.floor(Math.random() * n);
export const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
// so chữ gõ tay: bỏ hoa thường, dấu câu, nháy cong
export const norm = (s) => String(s || '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim();

export function parseLessons() {
  const out = [];
  LEVELS.forEach((L, lv) => {
    let cur = null;
    for (const line of TEXT[L.id].trim().split('\n')) {
      const k = line[0]; const f = line.slice(2).split('|');
      if (k === '#') { cur = { id: out.length, lv, no: out.filter((o) => o.lv === lv).length + 1, icon: f[0], vi: f[1], en: f[2], scene: f[3], p: [], d: [], q: [], h: null, w: null }; out.push(cur); }
      else if (k === 'g') cur.g = { en: f[0], vi: f[1] };
      else if (k === 'p') cur.p.push({ en: f[0].replace(/\*/g, ''), key: f[0].match(/\*(.+?)\*/)[1], at: f[0].indexOf('*'), vi: f[1], lv });
      else if (k === 'A' || k === 'B') cur.d.push({ who: k, en: f[0], vi: f[1] });
      else if (k === 'h') cur.h = { q: f[0], a: [f[1], f[2]], x: f[3] };
      else if (k === 'w') cur.w = { en: f[0], vi: f[1] };
      else if (k === 't') cur.t = line.slice(2);
      else if (k === 'q') cur.q.push({ q: f[0], a: f.slice(1, 4), x: f[4] });
    }
  });
  return out;
}

// ---- các dạng bài. k: khoá chống lặp, type: abc (chọn A/B/C) | gap (gõ từ thiếu) | order (xếp câu) ----
const abc = (o, right, wrong) => { const a = shuffle([right, ...wrong.slice(0, 2)]); return { ...o, type: 'abc', a, c: a.indexOf(right) }; };
const near = (p, all) => shuffle(all.filter((o) => o !== p && norm(o.en) !== norm(p.en) && o.vi !== p.vi));
const MAKE = {
  mean: (p, all) => abc({ cat: '📖 Nghĩa là gì?', q: `"${p.en}"`, p, say: [{ text: p.en, lang: 'en' }, { text: 'nghĩa là gì?' }], time: 13 }, p.vi, near(p, all).map((o) => o.vi)),
  tran: (p, all) => abc({ cat: '🔄 Nói tiếng Anh thế nào?', q: p.vi, p, say: [{ text: `${p.vi.replace(/[.!?]+$/, '')}, nói tiếng Anh thế nào?` }], time: 14 }, p.en, near(p, all).map((o) => o.en)),
  // câu nghe: đáp án sai dài gần bằng để không đoán được bằng mắt
  hear: (p, all) => abc({ cat: '🎧 Bạn nghe được câu nào?', q: '', listen: true, p, say: [{ text: p.en, lang: 'en' }], time: 14 }, p.en, near(p, all).sort((a, b) => Math.abs(a.en.length - p.en.length) - Math.abs(b.en.length - p.en.length)).slice(0, 4).map((o) => o.en)),
  gap: (p) => ({ type: 'gap', cat: '✍️ Gõ từ còn thiếu', q: p.en, p, say: [{ text: 'Từ nào còn thiếu?' }], time: 19 }),
  order: (p) => {
    const words = p.en.split(' '); const n = words.length;
    let ix; do ix = shuffle(words.map((_, i) => i)); while (ix.every((v, i) => words[v] === words[i]));
    return { type: 'order', cat: '🧱 Xếp thành câu đúng', q: p.vi, p, words, ix, tiles: ix.map((i) => words[i].replace(/[.!?,]+$/, '')), say: [{ text: 'Xếp các từ thành câu đúng nha!' }], time: 17 + n };
  },
};
export const canOrder = (p) => { const n = p.en.split(' ').length; return n >= 3 && n <= 8; };
export function make(type, p, all) { return { ...MAKE[type](p, all), k: `${type}:${p.en}` }; }

const isEn = (s) => /^[\x20-\x7e’…]+$/.test(s);
// câu soạn tay: phần trong "ngoặc kép" toàn chữ không dấu thì giọng Anh đọc
export function hand(h) {
  let say;
  if (h.q.includes('____')) { const s = h.q.replace(/\s*\(.*\)/, '').replace(/"/g, ''); say = isEn(s) ? [{ text: 'Chọn từ đúng.' }, { text: s.replace('____', ', blank,').replace(/^, /, '').replace(/ ,/g, ','), lang: 'en' }] : [{ text: 'Chọn từ đúng nha!' }]; }
  else say = h.q.split(/(".*?")/).filter((s) => s.trim()).map((s) => (/^"/.test(s) && isEn(s) ? { text: s.slice(1, -1), lang: 'en' } : { text: s.replace(/"/g, '') }));
  const full = h.q.includes('____') ? h.q.replace(/\s*\(.*\)/, '').replace(/"/g, '').replace('____', h.a[0]) : isEn(h.a[0]) ? h.a[0] : (h.q.match(/"([\x20-\x7e]+?)"/) || [])[1] || '';
  return { ...abc({ cat: '🧩 Chọn đáp án đúng', q: h.q, x: h.x, say, full: full.replace(/^([a-z])/, (c) => c.toUpperCase()), time: 14 }, h.a[0], h.a.slice(1)), k: 'hand:' + h.q };
}

// mẹo có phần {tiếng Anh}: tách ra để đọc đúng giọng
export const tipParts = (t) => t.split(/(\{.*?\})/).filter((s) => /[\p{L}\p{N}]/u.test(s)).map((s) => (s[0] === '{' ? { text: s.slice(1, -1), lang: 'en' } : { text: s.replace(/^[\s,.:]+/, '') }));

// 6 câu luyện của một bài: đi từ nhận biết -> nghe -> tự gõ -> tự xếp câu
export function practice(lesson, all, used, canHear = true) {
  const pool = all.filter((p) => p.lv === lesson.lv);
  const ps = shuffle(lesson.p); const take = (type, ok = () => true) => {
    const fresh = ps.findIndex((p) => ok(p) && !used.has(`${type}:${p.en}`));
    return make(type, ps.splice(fresh < 0 ? Math.max(0, ps.findIndex(ok)) : fresh, 1)[0], pool);
  };
  // câu 1 hỏi mẫu câu 1-2, câu 2 hỏi mẫu câu 3-4: vừa học xong là chơi ngay
  const among = (...ix) => (p) => ix.includes(lesson.p.indexOf(p));
  const order = take('order', canOrder); const first = take(rnd(2) ? 'mean' : 'tran', among(0, 1)); const second = take(canHear ? 'hear' : 'tran', among(2, 3));
  const qs = [first, second, hand(lesson.q[0]), take('gap'), hand(lesson.q[1]), order];
  qs.forEach((q) => used.add(q.k));
  return qs;
}
// câu đố mở bài: hỏi ở đầu, bật mí ở cuối bài
export const riddle = (l) => ({ ...hand(l.h), cat: '🎁 Câu đố mở bài', riddle: true, time: 12 });
// đoán câu đáp cuối của hội thoại: một câu đúng, một câu ngớ ngẩn
export function reply(l) {
  const [prev, d] = l.d.slice(-2);
  const o = abc({ cat: '💬 Đoán câu đáp tiếp theo', q: prev.en, vi: d.vi, ctx: l.d[l.d.length - 3].en, x: `"${l.w.en}" = ${l.w.vi}`, full: d.en, alt: d.who === 'B', time: 15 }, d.en, [l.w.en]);
  o.say = [{ text: 'Đáp lại sao đây? A.' }, { text: o.a[0], lang: 'en', alt: o.alt }, { text: 'Hay là B.' }, { text: o.a[1], lang: 'en', alt: o.alt }];
  return { ...o, k: 'reply:' + d.en };
}
// Đấu trường ôn tập: 8 câu nhanh từ các bài vừa học, ưu tiên câu chưa hỏi
export function arena(lessons, all, used, canHear = true) {
  const out = []; const types = shuffle(['mean', 'tran', 'hear', 'gap', 'order', 'tran', 'hear', 'gap']).map((x) => (x === 'hear' && !canHear ? 'mean' : x));
  let ps = shuffle(lessons.flatMap((l) => l.p));
  for (const type of types) {
    const ok = (p) => type !== 'order' || canOrder(p);
    const p = ps.find((o) => ok(o) && !used.has(`${type}:${o.en}`)) || ps.find(ok);
    if (!p) continue;
    ps = ps.filter((o) => o !== p); const q = make(type, p, all.filter((o) => o.lv === p.lv)); used.add(q.k); out.push(q);
  }
  out.forEach((q, i) => { q.time = Math.round(q.time * 0.8); q.mul = i === out.length - 1 ? 3 : 1; });
  return out;
}
