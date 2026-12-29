// Ngân hàng câu hỏi Đố vui IELTS = ielts-words.js (mỗi từ -> 5 dạng câu) + ielts.json (ngữ pháp, collocation, cụm từ… viết tay)
// Thêm câu ở ielts.json: { q, a:[đáp án ĐÚNG đặt đầu, 3 sai], cat, l:1|2|3, x: giải thích } hoặc cụm từ { phrase, vi, l, ex }
// Trường riêng của bản IELTS: say = các đoạn đọc to [['vi'|'en', chữ]], card = thẻ học hiện khi công bố đáp án, listen = câu luyện nghe
import { TOPICS } from '/data/ielts-words.js';

const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const POS = { n: 'danh từ', v: 'động từ', adj: 'tính từ', adv: 'trạng từ' };
const GAP = '____';
// đục lỗ; "a/an" trước chỗ trống đổi thành a(n) để khỏi lộ đáp án
const mkGap = (s, w) => s.replace(new RegExp(`\\b${w}\\b`), GAP).replace(/\b(a)n? ____/i, '$1(n) ____');
const readGap = (s) => s.replace('(n)', '').replace(GAP, ', blank,').replace(/\s+,/g, ',').replace(/^,\s*/, '').replace(/\s*\(.*\)$/, ''); // chỗ trống đọc là "blank"

export const WORDS = Object.entries(TOPICS).flatMap(([topic, s]) => s.trim().split('\n').map((line) => {
  const [w, pos, l, vi, syn, ex, tags] = line.split('|');
  return { w, pos, l: Number(l), vi, syn, ex, topic, tags: tags ? tags.split(',') : [] };
}));

// đáp án sai: khác nhóm nghĩa, ưu tiên cùng loại từ
const clash = (a, b) => a.w === b.w || a.vi === b.vi || a.syn === b.syn || a.syn === b.w || b.syn === a.w || a.tags.some((t) => b.tags.includes(t));
function wrongs(o, field) {
  const ok = WORDS.filter((w) => !clash(o, w));
  const same = shuffle(ok.filter((w) => w.pos === o.pos)); const rest = shuffle(ok.filter((w) => w.pos !== o.pos));
  return [...new Set([...same, ...rest].map((w) => w[field]))].slice(0, 3);
}
// câu nghe: đáp án sai là những từ nhìn/nghe na ná (cùng đầu, cùng đuôi, dài gần bằng)
function soundAlike(o) {
  const near = (a, b) => { let p = 0, s = 0; while (a[p] && a[p] === b[p]) p++; while (a.at(-1 - s) && a.at(-1 - s) === b.at(-1 - s)) s++; return p * 2 + s * 1.5 - Math.abs(a.length - b.length) * 0.5; };
  return shuffle(WORDS.filter((w) => w.w !== o.w)).sort((a, b) => near(b.w, o.w) - near(a.w, o.w)).slice(0, 3).map((w) => w.w);
}

// cụm từ na ná nghĩa: không làm đáp án sai của nhau
const NEAR = [['get rid of', 'phase out', 'cut down on', 'give up'], ['put off', 'call off', 'turn down', 'give up', 'call it a day'], ['look after', 'bring up', 'keep an eye on'], ['hit the books', 'burn the midnight oil', 'learn the ropes'], ['get along with', 'on the same page', 'deal with', 'keep up with', 'rely on'], ['find out', 'look up', 'point out'], ['once in a blue moon', 'from time to time', 'in the long run'], ['set up', 'carry out', 'take up', 'take part in'], ['give up', 'drop out', 'get cold feet', 'miss the boat', 'call it a day'], ['wear out', 'break down', 'run out of']];

export function buildIelts(hand = []) {
  const out = [];
  for (const o of WORDS) {
    const card = { w: o.w, pos: POS[o.pos], vi: o.vi, ex: o.ex };
    const base = { l: o.l, card, x: `${o.w} ≈ ${o.syn}`, topic: o.topic };
    out.push({ ...base, k: 'i:' + o.w, cat: 'Từ vựng', q: `"${o.w}" nghĩa là gì?`, a: [o.vi, ...wrongs(o, 'vi')], say: [['en', o.w], ['vi', 'nghĩa là gì?']] });
    out.push({ ...base, k: 'j:' + o.w, cat: 'Chọn từ', q: `Từ nào nghĩa là "${o.vi}"?`, a: [o.w, ...wrongs(o, 'w')], say: [['vi', `Từ tiếng Anh nào nghĩa là ${o.vi}?`]] });
    out.push({ ...base, k: 'o:' + o.w, cat: 'Đồng nghĩa', l: Math.min(3, o.l + 1), q: `Gần nghĩa với "${o.w}"?`, a: [o.syn, ...wrongs(o, 'syn')], say: [['vi', 'Từ nào gần nghĩa với'], ['en', o.w]] });
    const gap = mkGap(o.ex, o.w);
    out.push({ ...base, k: 'g:' + o.w, cat: 'Điền từ', q: gap, hint: o.vi, a: [o.w, ...wrongs(o, 'w')], say: [['en', readGap(gap)]] });
    out.push({ ...base, k: 'l:' + o.w, cat: 'Luyện nghe', listen: true, q: 'Bạn nghe được từ nào?', a: [o.w, ...soundAlike(o)], say: [['en', o.w, 'slow']] });
  }
  const phrases = hand.filter((h) => h.phrase);
  for (const h of phrases) {
    const card = { w: h.phrase, pos: 'cụm từ', vi: h.vi, ex: h.ex };
    const w = (f) => shuffle(phrases.filter((p) => p !== h && !NEAR.some((g) => g.includes(p.phrase) && g.includes(h.phrase)))).map((p) => p[f]).slice(0, 3);
    out.push({ k: 'p:' + h.phrase, cat: 'Cụm từ', l: h.l, q: `"${h.phrase}" nghĩa là gì?`, a: [h.vi, ...w('vi')], card, x: 'Phrasal verb và idiom giúp nói tự nhiên hơn', say: [['en', h.phrase], ['vi', 'nghĩa là gì?']] });
    out.push({ k: 'q:' + h.phrase, cat: 'Cụm từ', l: h.l, q: mkGap(h.ex, h.phrase), hint: h.vi, a: [h.phrase, ...w('phrase')], card, x: `${h.phrase} = ${h.vi}`, say: [['en', readGap(mkGap(h.ex, h.phrase))]] });
  }
  hand.forEach((h) => {
    if (!h.q) return;
    const vn = h.cat === 'Về kỳ thi'; const full = h.q.includes(GAP) ? h.q.replace(GAP, h.a[0]).replace(/\s*\(.*\)$/, '') : '';
    out.push({ ...h, k: 'h:' + h.q + h.a[0], ...(full ? { card: { ex: full } } : {}), say: vn ? [['vi', h.q]] : h.cat === 'Collocation' ? [['vi', 'Chọn từ đi với cụm này']] : [['en', readGap(h.q)]] });
  });
  return out;
}

// ---- Luyện nghe số, giá tiền, giờ, năm, số điện thoại: kiểu câu hay gặp ở Listening Part 1, gần như vô hạn ----
const TEN = ['thirteen thirty', 'fourteen forty', 'fifteen fifty', 'sixteen sixty', 'seventeen seventy', 'eighteen eighty', 'nineteen ninety'];
const NAMES = 'Harris,Parker,Watson,Collins,Bennett,Murray,Foster,Palmer,Jenkins,Hudson,Carter,Turner,Lawson,Bailey,Morgan,Dawson,Gibson,Barker,Porter,Miller,Walker,Cooper,Hughes,Newman'.split(',');
export function listenNumber() {
  const kind = rnd(6); let q, right, bad, say, x; const d = () => rnd(10);
  if (kind === 0) { const i = rnd(TEN.length); const teen = rnd(2) === 0; const n = i + 3; const more = 1 + rnd(9); const v = teen ? 10 + n : n * 10; const o = teen ? n * 10 : 10 + n; right = `£${v}.${more}0`; bad = [`£${o}.${more}0`, `£${v}.${more === 1 ? 5 : 1}0`, `£${o}.${more === 1 ? 5 : 1}0`]; say = `${v} pounds ${more}0`; q = 'Món đồ giá bao nhiêu?'; x = `Phân biệt đuôi -teen và -ty: ${TEN[i].replace(' ', ' / ')}`; }
  else if (kind === 1) { const mk = () => '0' + (7 + rnd(2)) + Array.from({ length: 4 }, d).join(''); right = mk(); const sw = (s, i) => s.slice(0, i) + s[i + 1] + s[i] + s.slice(i + 2); const ch = (s, i) => s.slice(0, i) + ((Number(s[i]) + 1 + rnd(8)) % 10) + s.slice(i + 1); const set = new Set(); while (set.size < 3) { const c = rnd(2) ? sw(right, 2 + rnd(3)) : ch(right, 2 + rnd(4)); if (c !== right) set.add(c); } bad = [...set]; say = [...right].map((c) => (c === '0' ? 'oh' : c)).join(', '); q = 'Bạn nghe được dãy số nào?'; x = 'Số 0 trong số điện thoại thường đọc là "oh"'; }
  else if (kind === 2) { const h = 1 + rnd(12); const pv = h === 1 ? 12 : h - 1; const past = rnd(2) === 0; right = past ? `${h}:15` : `${pv}:45`; bad = past ? [`${h}:45`, `${pv}:45`, `${h}:50`] : [`${h}:15`, `${h}:45`, `${pv}:15`]; say = `quarter ${past ? 'past' : 'to'} ${h}`; q = 'Mấy giờ?'; x = 'quarter past = hơn 15 phút · quarter to = kém 15 phút'; }
  else if (kind === 3) { const h = 1 + rnd(11); right = `${h}:30`; bad = [`${h + 1}:30`, `${h}:15`, `${h === 1 ? 12 : h - 1}:30`]; say = `half past ${h}`; q = 'Mấy giờ?'; x = `half past ${h} = ${h} giờ rưỡi`; }
  else if (kind === 4) { const c = 17 + rnd(3); const u = 3 + rnd(7); const v = rnd(2) ? c * 100 + 10 + u : c * 100 + u * 10; const o = v % 100 < 20 ? c * 100 + u * 10 : c * 100 + 10 + u; right = String(v); const c2 = c === 19 ? 18 : c + 1; bad = [String(o), String(c2 * 100 + (v % 100)), String(c2 * 100 + (o % 100))]; say = `${c}, ${v % 100}`; q = 'Bạn nghe được năm nào?'; x = 'Năm được đọc theo từng cặp hai chữ số'; }
  else { right = NAMES[rnd(NAMES.length)]; const set = new Set(); const alt = { a: 'e', e: 'i', i: 'e', o: 'u', u: 'o', n: 'm', m: 'n', s: 'z', b: 'p', p: 'b', t: 'd', d: 't', r: 'l', l: 'r' }; let guard = 0; while (set.size < 3 && guard++ < 200) { const i = 1 + rnd(right.length - 1); const c = alt[right[i]]; if (c) set.add(right.slice(0, i) + c + right.slice(i + 1)); } bad = [...set]; say = [...right.toUpperCase()].join(', '); q = 'Nghe đánh vần, tên này là gì?'; x = 'Dễ nhầm khi đánh vần: A / E / I, M / N, B / P'; }
  return { k: 'a:' + say, cat: 'Luyện nghe', listen: true, l: 2, q, a: [right, ...bad], x, card: { w: right, vi: '', ex: '' }, say: [['en', say, 'slow']] };
}
