// 20. LỚP HỌC TIẾNG ANH: lớp học trực tiếp đi từ vỡ lòng tới nâng cao. Mỗi bài khoảng 5 phút, học một chút là chơi ngay:
//   câu đố mở bài -> 2 mẫu câu -> chơi -> 2 mẫu câu -> chơi -> mẫu câu cuối -> chơi -> hội thoại, đoán câu đáp -> mẹo -> 3 câu luyện
//   -> bật mí câu đố -> bảng ghi nhớ + bình chọn bài kế.
// Cứ 3 bài có một "Đấu trường ôn tập". Người comment có ghế trong lớp, có điểm, thứ hạng và chuỗi ngày điểm danh (lưu lâu dài).
// Giáo trình: data/school.js · tạo bài tập: data/school-bank.js · tranh nền: core/scenes.js
import { W, H, pick, clamp, fmt, A, D, FONT, backOut, stripVN } from '/core/engine.js';
import { LEVELS } from '/data/school.js';
import { parseLessons, practice, arena, riddle, reply, tipParts, norm } from '/data/school-bank.js';
import { drawScene } from '/core/scenes.js';

const TAG = 'school';
const B = { x: 34, y: 316, w: W - 68, h: 700 }; // bảng thông minh
const MX = W / 2;
const COL = ['#ff5e7e', '#3fa9ff', '#ffb020'];
const ABC = ['A', 'B', 'C'];
const REVEAL = 5.5;
const SEATS = 10;
const RANKS = [[0, '🌱', 'Tân binh'], [30, '⭐', 'Chăm chỉ'], [100, '🔥', 'Tiến bộ'], [250, '💎', 'Vững vàng'], [600, '🏆', 'Xuất sắc'], [1500, '👑', 'Cao thủ']];
const rankOf = (xp) => { let i = 0; while (i < RANKS.length - 1 && xp >= RANKS[i + 1][0]) i++; return i; };
const dayNo = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);
const PRAISE = ['Giỏi quá!', 'Chính xác!', 'Xuất sắc!', 'Quá đỉnh!', 'Tuyệt vời!'];

export default () => {
  const LS = parseLessons(); const ALL = LS.flatMap((l) => l.p);
  let pos = { next: 0, done: {}, count: 0 }; // tiến độ của kênh, giữ qua các buổi live
  let people = {};                 // id -> { n, xp, d: ngày học gần nhất, s: chuỗi ngày, c: tổng số ngày }
  let L = null; let steps = []; let si = -1; let st = null; // bài, các bước, bước hiện tại
  let t = 0; let spoken = true; let sub = ''; let word = -1; let wordAt = 0; let speakT0 = 0;
  let q = null; let ans = new Map(); let left = 0; let phase = ''; let hint = 0; let cut = new Set(); let winners = []; let wait = 0; let replayed = false; let lastTick = 0;
  let typed = new Set();           // đã gõ từ khoá của mẫu câu này
  let score = new Map();           // điểm riêng của bài
  let votes = new Map(); let choices = []; let recentL = [];
  let isArena = false; let flash = 0; let star = null;
  let combo = 0; let kept = new Map(); // chuỗi câu cả lớp trả lời đúng; đáp án câu đố mở bài đã khoá
  let since = 0; let arenaNext = false; // cứ 3 bài một đấu trường
  const called = new Set(); const used = new Set(); const seats = Array(SEATS).fill(null); const dbl = new Map();

  // ---------- giọng đọc ----------
  // đọc các đoạn; đọc xong thì spoken = true. Tắt tiếng thì xong ngay, thời lượng tối thiểu của từng bước giữ cho người xem kịp đọc
  function speak(E, parts, onEnd) {
    E.tts.drop(TAG); spoken = false; const cur = st; const token = {}; speak.token = token;
    E.tts.sayParts(parts, { priority: true, tag: TAG, onEnd: () => { if (st === cur && speak.token === token) { spoken = true; onEnd?.(); } } });
  }
  const track = () => ({ onStart: () => { word = 0; wordAt = 0; speakT0 = performance.now(); }, onWord: (c) => { word = c; wordAt = performance.now(); } });
  // vị trí chữ đang đọc: theo trình duyệt nếu có báo, không thì ước lượng theo thời gian
  function charPos(rate = 1) { if (word < 0) return -1; if (wordAt) return word; return (performance.now() - speakT0) / 1000 * 13 * rate; }

  // ---------- lộ trình ----------
  const nextOpen = (from) => { for (let k = 0; k < LS.length; k++) { const l = LS[(from + k) % LS.length]; if (!pos.done[l.id]) return l.id; } pos.done = {}; const l = LS.find((x) => !recentL.includes(x)); return l.id; }; // học hết 72 bài thì quay lại từ đầu
  function startLesson(E, id) {
    L = LS[id]; isArena = false; score = new Map(); star = null;
    const T = L.p.map((p, i) => ({ k: 'teach', p, i })); const Q = practice(L, ALL, used, E.tts.canEnglish()).map((x) => ({ k: 'quiz', q: x })); const R = riddle(L); kept = new Map();
    steps = [{ k: 'quiz', q: R, tease: true }, { k: 'open' }, T[0], T[1], Q[0], T[2], T[3], Q[1], T[4], Q[2], { k: 'talk', i: 0 }, { k: 'quiz', q: reply(L) }, { k: 'tip' }, Q[3], Q[4], Q[5], { k: 'quiz', q: { ...R, cat: '🎁 Bật mí câu đố đầu bài', mul: 2, time: 10 }, final: true }, { k: 'sum' }];
    const qs = steps.filter((x) => x.k === 'quiz' && !x.tease); qs.forEach((x, i) => { x.i = i; x.n = qs.length; });
    if (used.size > 1500) used.clear();
    si = -1; go(E);
  }
  function startArena(E) {
    isArena = true; score = new Map(); star = null;
    const qs = arena(recentL.slice(-3), ALL, used, E.tts.canEnglish());
    steps = [{ k: 'aopen' }, ...qs.map((x, i) => ({ k: 'quiz', q: x, i, n: qs.length })), { k: 'asum' }]; si = -1; go(E);
  }
  function finishLesson(E) {
    if (!pos.done[L.id]) { pos.done[L.id] = 1; pos.count = (pos.count || 0) + 1; }
    if (L.id === pos.next) pos.next = nextOpen(pos.next); else if (pos.done[pos.next]) pos.next = nextOpen(pos.next);
    arenaNext = ++since >= 3; recentL.push(L); if (recentL.length > 24) recentL.shift();
    E.save('school_pos', pos);
  }
  function makeChoices() {
    const next = LS[pos.next]; const open = (f) => { const a = LS.filter((l) => l.id !== next.id && !recentL.slice(-10).includes(l) && f(l)); const b = a.filter((l) => !pos.done[l.id]); return pick(b.length ? b : a.length ? a : LS.filter((l) => l.id !== next.id && l !== L)); };
    const easy = next.lv > 0 ? open((l) => l.lv < next.lv) : open((l) => l.lv === 1);
    const hard = next.lv < 5 ? open((l) => l.lv > Math.max(next.lv, easy.lv)) : open((l) => l.lv === 5);
    choices = [next, easy, hard]; votes = new Map();
  }
  function go(E) {
    si++;
    if (si >= steps.length) {
      if (arenaNext) { arenaNext = false; since = 0; startArena(E); return; }
      const c = [0, 0, 0]; for (const v of votes.values()) c[v.i]++;
      const m = Math.max(...c); const w = m ? c.indexOf(m) : 0;
      startLesson(E, (choices[w] || LS[pos.next]).id); return;
    }
    st = steps[si]; t = 0; word = -1; sub = ''; enter(E);
  }
  function enter(E) {
    const k = st.k; E.sfx.play(k === 'quiz' ? 'whoosh' : 'ding');
    if (k === 'open') {
      const lead = L.no === 1 ? `Mình bắt đầu chặng ${LEVELS[L.lv].name} nha!` : pick(['Vào bài mới nào cả nhà!', 'Mời cả lớp vào bài tiếp theo!', 'Cả lớp sẵn sàng chưa nào!']);
      speak(E, [{ text: lead, mood: 'hype' }, { text: `Hôm nay mình học: ${L.vi}.` }, { text: L.en, lang: 'en' }]);
    } else if (k === 'teach') {
      typed = new Set(); sub = 'listen';
      // mời một bạn đang có mặt trong lớp đọc theo
      const here = st.i % 2 ? seats.filter((s) => s && E.t - s.last < 240 && !s.user.unsafe && !called.has(s.user.id)) : []; const who = here.length ? pick(here) : null;
      if (who) { if (called.size > 60) called.clear(); called.add(who.user.id); st.call = who.user.name; }
      const tail = who ? `Mời ${who.user.name} đọc theo nha!` : st.i === 0 ? 'Nghe chậm rồi đọc theo nha.' : '';
      speak(E, [{ text: st.p.en, lang: 'en', ...track() }, { text: st.p.vi }, { text: tail }, { text: st.p.en, lang: 'en', slow: true, onStart: () => { sub = 'slow'; track().onStart(); }, onWord: track().onWord }]);
    } else if (k === 'tip') speak(E, [{ text: 'Mẹo nhỏ cho bạn.' }, ...tipParts(L.t)]);
    else if (k === 'talk') { sub = '0'; line(E, 0); }
    else if (k === 'quiz') startQuiz(E);
    else if (k === 'sum' || k === 'asum') {
      const top = [...score.values()].sort((a, b) => b.pts - a.pts)[0]; star = top || null;
      if (k === 'sum') finishLesson(E);
      makeChoices();
      if (top) { E.fireworks(4); E.sfx.play('win'); }
      const name = top ? (top.user.unsafe ? 'bạn' : top.user.name) : '';
      const w = top ? `${k === 'sum' ? 'Ngôi sao của bài này' : 'Quán quân đấu trường'} là ${name}, chúc mừng bạn!` : 'Xong một phần nữa rồi, cả nhà giỏi quá!';
      speak(E, [{ text: w, mood: 'hype' }, { text: `${k === 'sum' ? 'Chụp lại bảng ghi nhớ nha. ' : ''}${arenaNext ? 'Ở lại nhé, đấu trường ôn tập sắp bắt đầu!' : 'Comment 1, 2 hoặc 3 để chọn bài tiếp theo!'}` }]);
    } else if (k === 'aopen') speak(E, [{ text: 'Đấu trường ôn tập bắt đầu! Tám câu thật nhanh, câu cuối nhân ba điểm!', mood: 'hype' }]);
  }
  function toRepeat(E) { sub = 'repeat'; st.r = 0; st.rl = 3 + st.p.en.length * 0.07; word = 0; wordAt = 0; speakT0 = performance.now(); E.sfx.play('ding'); }
  function line(E, i) { st.i = i; st.lt = 0; word = -1; const d = L.d[i]; speak(E, [{ text: d.en, lang: 'en', alt: d.who === 'B', ...track() }]); }

  // ---------- luyện tập ----------
  function startQuiz(E) {
    q = st.q; ans = st.final ? new Map(kept) : new Map(); left = q.time; phase = 'ask'; hint = 0; cut = new Set(); winners = []; replayed = false; wait = q.listen ? 7 : 0; lastTick = 0; flash = 0;
    if (q.mul > 1) E.float(`✨ CÂU CUỐI ×${q.mul} ĐIỂM`, MX, 560, { size: 60, color: '#ffd23f', life: 1.8 });
    const pre = st.tease ? [{ text: pick(['Đố cả nhà nha!', 'Câu đố mở màn đây!', 'Ai biết câu này không?']), mood: 'hype' }] : st.final ? [{ text: 'Giờ bật mí câu đố đầu bài. Chốt đáp án đi nào!', mood: 'hype' }] : [];
    const cur = q; speak(E, [...pre, ...q.say].map((p, i) => (q.listen && i === 0 ? { ...p, onStart: () => { if (q === cur) wait = 0; } } : p)));
  }
  const need = () => (q.type === 'gap' ? q.p.key.length : 0);
  function reveal(E) {
    phase = 'show'; t = 0;
    if (st.tease) { // giữ kín đáp án tới cuối bài
      kept = ans; E.sfx.play('pop'); speak(E, [{ text: kept.size ? 'Mình khoá đáp án rồi nha. Học xong bài này mình bật mí!' : 'Cứ nghĩ tiếp đi nha, cuối bài mình bật mí!' }]); return;
    }
    if (q.type === 'abc') winners = [...ans.values()].filter((a) => a.i === q.c).sort((a, b) => a.at - b.at);
    winners.forEach((w, i) => { w.pts = give(E, w.user, (i === 0 ? 5 : i < 3 ? 3 : 2) * (q.mul || 1), true); });
    E.sfx.play(winners.length ? 'win' : 'pop');
    combo = winners.length ? combo + 1 : 0; if (combo && combo % (combo > 20 ? 10 : 5) === 0) { E.banner(`🔥 Cả lớp đúng ${combo} câu liền!`, 'Giữ chuỗi này nha!', { color: '#ff7a45' }); E.fireworks(3); }
    if (winners[0]) { E.burst(MX, 700, { n: 46 }); const s = seatOf(winners[0].user.id); if (s) s.cheer = 3; }
    const n = winners[0] ? (winners[0].user.unsafe ? 'bạn' : winners[0].user.name) : '';
    const full = q.p?.en || q.full;
    speak(E, [{ text: winners[0] ? `${pick(PRAISE)} Nhanh nhất là ${n}.` : q.type === 'abc' ? `Đáp án ${ABC[q.c]}.` : 'Đáp án đây nha.', mood: winners[0] ? 'hype' : 'normal' }, ...(full ? [{ text: full, lang: 'en', alt: !!q.alt }] : [])]);
  }
  // ---------- học viên ----------
  const seatOf = (id) => seats.find((s) => s && s.user.id === id);
  function student(E, user) {
    const today = dayNo(); let p = people[user.id];
    if (!p) p = people[user.id] = { n: user.name, xp: 0, d: 0, s: 0, c: 0 };
    p.n = user.name; let hello = false;
    if (p.d !== today) { p.s = p.d === today - 1 ? p.s + 1 : 1; p.d = today; p.c++; hello = true; }
    let s = seatOf(user.id);
    if (!s) {
      let i = seats.findIndex((x) => !x); if (i < 0) { let old = Infinity; seats.forEach((x, j) => { if (x.last < old) { old = x.last; i = j; } }); }
      s = seats[i] = { user, last: E.t, born: E.t, cheer: 1.6, up: 0, i };
      E.sfx.play('pop');
    }
    s.user = user; s.last = E.t;
    if (hello) { const [x, y] = seatXY(s.i); E.float(p.s > 1 ? `🔥 ${p.s} ngày liền` : '📅 Điểm danh', x, y - 118, { size: 25, color: '#ffe9a8', life: 2.2, vy: -50 }); saveP(E); }
    return p;
  }
  function saveP(E) {
    const ids = Object.keys(people);
    if (ids.length > 3000) ids.sort((a, b) => people[a].d - people[b].d || people[a].xp - people[b].xp).slice(0, ids.length - 2500).forEach((id) => delete people[id]);
    E.saveSoon('school_people', people, 8000);
  }
  function give(E, user, pts, answer) {
    if (user.isMC || user.isBot) return 0;
    const p = student(E, user);
    if (answer && dbl.get(user.id) > 0) { pts *= 2; dbl.set(user.id, dbl.get(user.id) - 1); }
    const before = rankOf(p.xp); p.xp += pts; const now = rankOf(p.xp);
    const r = score.get(user.id) || { user, pts: 0 }; r.pts += pts; r.user = user; score.set(user.id, r);
    E.addScore(user, pts); saveP(E);
    const s = seatOf(user.id); if (s) { s.cheer = Math.max(s.cheer, 1.4); const [x, y] = seatXY(s.i); E.float(`+${pts}`, x, y - 100, { size: 40, color: '#7dff8a' }); }
    if (now > before) { E.banner(`${RANKS[now][1]} ${user.name} lên hạng ${RANKS[now][2]}!`, 'Cả lớp vỗ tay nào!', { color: LEVELS[now].color }); E.sfx.play('fanfare'); }
    return pts;
  }
  const seatXY = (i) => { const back = i < 5; const c = i % 5; return back ? [330 + c * 158, 1200] : [262 + c * 164, 1372]; };

  function onComment(ev, E) {
    const u = ev.user; if (u.isMC || u.isBot) return;
    student(E, u); const s = seatOf(u.id); const text = String(ev.text || ''); const n = norm(text);
    if (!st) return;
    if (st.k === 'teach' && !typed.has(u.id)) {
      const key = norm(st.p.key); if (n === key || (` ${n} `).includes(` ${key} `)) { typed.add(u.id); give(E, u, 1); E.sfx.play('coin'); }
      return;
    }
    if (st.k === 'sum' || st.k === 'asum') { if (arenaNext) return; const m = stripVN(text).trim().match(/^(?:bai|chon|so)?\s*([1-3])\b/); if (m) { votes.set(u.id, { user: u, i: Number(m[1]) - 1 }); E.sfx.play('tick'); if (s) s.up = 1.5; } return; }
    if (st.k !== 'quiz' || phase !== 'ask' || ans.get(u.id)?.ok) return;
    if (q.type === 'abc') {
      if (ans.has(u.id)) return;
      const m = stripVN(text).replace(/[^a-z0-9 ]+/g, ' ').trim().match(/^(?:(?:dap an|cau|chon|la|em chon|minh chon)\s+)*(?:([a-c])\1*|([1-3]))(?:\s+(?:nha|nhe|a|ne|di|chac|luon))*$/);
      let i = m ? (m[1] ? 'abc'.indexOf(m[1]) : Number(m[2]) - 1) : -1;
      if (i < 0 && n.length > 1) i = q.a.findIndex((a) => stripVN(a).replace(/[^a-z0-9]+/g, '') === stripVN(text).replace(/[^a-z0-9]+/g, ''));
      if (i < 0 || i >= q.a.length || cut.has(i)) return;
      ans.set(u.id, { user: u, i, at: performance.now() }); if (s) s.up = 99; E.sfx.play('tick');
      return;
    }
    const full = norm(q.p.en); let ok = n === full;
    if (q.type === 'gap') ok = ok || n === norm(q.p.key);
    else { const d = text.replace(/[^0-9]+/g, ''); if (!ok && /^[\d\s,.\-–>]+$/.test(text.trim())) ok = d.length === q.words.length && new Set(d).size === d.length && norm([...d].map((c) => q.tiles[Number(c) - 1] || '?').join(' ')) === full; else if (!ok) ok = n.replace(/ /g, '') === full.replace(/ /g, ''); }
    if (!ok) { if (!ans.has(u.id)) ans.set(u.id, { user: u, i: -1, at: 0 }); return; }
    const w = { user: u, i: 0, at: performance.now(), ok: true }; ans.set(u.id, w); winners.push(w); if (s) s.up = 99;
    E.sfx.play('coin');
    if (winners.length === 1) { left = Math.min(left, 9); flash = 1; E.float(`⚡ ${u.name} trả lời đúng rồi!`, MX, 560, { size: 46, color: '#7dff8a', life: 1.8 }); }
  }

  // ---------- vẽ ----------
  const fit = (g, s, size, max, weight = 800, min = 18) => { g.font = `${weight} ${size}px ${weight >= 800 ? A.DISPLAY : FONT}`; return clamp(Math.floor(size * max / Math.max(1, g.measureText(s).width)), min, size); };
  // xuống dòng, tự thu cỡ chữ để vừa số dòng cho phép
  function fitLines(E, s, max, size, n, weight = 800) { let ls = E.wrap(s, max, size, weight); while (ls.length > n && size > 22) { size -= 3; ls = E.wrap(s, max, size, weight); } return [ls, size]; }
  function para(E, s, y, { size = 40, n = 2, max = B.w - 110, color = '#fff', weight = 700, x = MX, lh = 1.28 } = {}) { const [ls, z] = fitLines(E, s, max, size, n, weight); ls.forEach((l, i) => E.text(l, x, y + (i - (ls.length - 1) / 2) * z * lh, { size: z, weight, color, stroke: 0 })); return z; }
  // câu tiếng Anh: tô từ khoá, tô chữ đang đọc, có thể đục lỗ một từ (blank)
  function sentence(g, E, p, y, { size = 82, n = 3, pos: cp = -1, blank = null, max = B.w - 100, big = true } = {}) {
    const [ls, z] = fitLines(E, p.en, max, size, n, 800); let at = 0; const sp = z * 0.27; const lh = z * 1.22;
    ls.forEach((l, li) => {
      const ws = l.split(' '); g.font = `800 ${z}px ${A.DISPLAY}`; const wd = ws.map((w) => g.measureText(w).width); let x = MX - (wd.reduce((a, b) => a + b, 0) + sp * (ws.length - 1)) / 2; const yy = y + (li - (ls.length - 1) / 2) * lh;
      ws.forEach((w, i) => {
        const isKey = p.at >= at && p.at < at + w.length; const on = cp >= at && cp < at + w.length + 1; const past = cp >= at + w.length + 1;
        if (isKey && blank !== null) { const pre = w.slice(0, p.at - at); const post = w.slice(p.at - at + p.key.length); const bw = wd[i]; g.fillStyle = 'rgba(255,210,63,0.22)'; g.beginPath(); g.roundRect(x - 6, yy - z * 0.52, bw + 12, z * 1.04, 14); g.fill(); g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.setLineDash([14, 9]); g.stroke(); g.setLineDash([]); const shown = pre + p.key.slice(0, blank) + (blank ? '' : '?') + (blank >= p.key.length ? post : ''); E.text(shown, x + bw / 2, yy, { size: z * 0.9, weight: 800, stroke: 0, color: '#ffd23f' }); } else {
          if (on) { g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(x - 10, yy - z * 0.54, wd[i] + 20, z * 1.08, 16); g.fill(); }
          if (big && isKey && !on) { g.fillStyle = 'rgba(255,210,63,0.9)'; g.fillRect(x, yy + z * 0.5, wd[i], 6); }
          E.text(w, x + wd[i] / 2, yy, { size: z, weight: 800, stroke: on ? 0 : 7, strokeColor: 'rgba(8,10,40,0.6)', color: on ? '#2b1440' : isKey ? '#ffe27a' : past || cp < 0 ? '#ffffff' : 'rgba(255,255,255,0.8)' });
        }
        x += wd[i] + sp; at += w.length + 1;
      });
    });
    return z;
  }
  const pill = (g, E, s, x, y, col, { size = 30, tc = '#fff', pad = 26 } = {}) => { g.font = `800 ${size}px ${A.DISPLAY}`; const w = g.measureText(s).width + pad * 2; g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y - size * 0.8, w, size * 1.6, size * 0.8); g.fill(); E.text(s, x, y, { size, weight: 800, stroke: 0, color: tc }); return w; };
  const waves = (g, x, y, on, tt, n = 21, c = '#5ee6ff') => { for (let i = 0; i < n; i++) { const h = on ? 10 + Math.abs(Math.sin(tt * 7 + i * 0.9) * Math.sin(tt * 3.1 + i * 0.4)) * 50 : 8; g.fillStyle = c; g.beginPath(); g.roundRect(x + (i - (n - 1) / 2) * 20 - 5, y - h / 2, 10, h, 5); g.fill(); } };

  function drawRoute(g, E) { // 6 chặng, chặng đang học sáng lên
    const cur = L ? L.lv : 0; const y = 262; const x0 = 100; const dx = (W - 200) / 5;
    g.lineCap = 'round'; g.lineWidth = 12; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + dx * 5, y); g.stroke();
    LEVELS.forEach((lv, i) => {
      const done = LS.filter((l) => l.lv === i && pos.done[l.id]).length / 12; if (i < 5 && done > 0) { g.strokeStyle = lv.color; g.beginPath(); g.moveTo(x0 + dx * i, y); g.lineTo(x0 + dx * (i + done), y); g.stroke(); }
    });
    LEVELS.forEach((lv, i) => {
      const x = x0 + dx * i; const on = i === cur && !isArena; const r = on ? 34 + Math.sin(E.t * 4) * 2 : 25;
      if (on) A.glow(g, lv.color, x, y, 170, 0.7);
      D.sphere(g, x, y, r, on || LS.some((l) => l.lv === i && pos.done[l.id]) ? lv.color : '#5a5f86'); E.emoji(lv.icon, x, y, r * 1.05);
      E.text(lv.name, x, y + 46, { size: on ? 24 : 21, weight: 800, stroke: 4, color: on ? '#fff' : 'rgba(255,255,255,0.75)' });
    });
  }
  function frameBoard(g, E) {
    const a = isArena ? '#ff4f8b' : LEVELS[L.lv].color;
    A.contactShadow(g, MX, B.y + B.h + 22, B.w, 60, 0.5);
    D.block(g, B.x - 10, B.y + 14, B.w + 20, B.h - 4, '#c98a4b', { depth: 10, r: 22 });
    g.save(); g.beginPath(); g.roundRect(B.x + 8, B.y + 28, B.w - 16, B.h - 34, 18); g.clip();
    drawScene(g, isArena ? 'party' : L.scene, B.x, B.y + 20, B.w, B.h);
    const show = st.k === 'talk' || st.k === 'open' || st.k === 'aopen'; g.fillStyle = show ? 'rgba(10,12,48,0.12)' : 'rgba(14,16,58,0.80)'; g.fillRect(B.x, B.y, B.w, B.h + 20); g.restore();
    // thanh tiến độ của bài
    const n = steps.length; const x0 = B.x + 34; const w = (B.w - 68) / n;
    for (let i = 0; i < n; i++) { const k = i < si ? 1 : i === si ? prog() : 0; g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.roundRect(x0 + i * w, B.y + 42, w - 6, 10, 5); g.fill(); if (k > 0) { g.fillStyle = a; g.beginPath(); g.roundRect(x0 + i * w, B.y + 42, Math.max(8, (w - 6) * k), 10, 5); g.fill(); } }
  }
  const prog = () => (st.k === 'quiz' ? (phase === 'show' ? 1 : 1 - left / q.time) : st.k === 'talk' ? (st.i + 0.5) / 3 : clamp(t / 12, 0.05, 1));
  const head = (g, E, a, b, col) => { g.font = `800 30px ${A.DISPLAY}`; const w = g.measureText(a).width + 52; pill(g, E, a, B.x + 40 + w / 2, B.y + 92, col); if (b) { E.text(b, B.x + B.w - 44, B.y + 92, { size: fit(g, b, 28, B.w - w - 130, 700), weight: 700, align: 'right', stroke: 0, color: '#d6e4ff' }); } };

  function drawTeach(g, E, tt) {
    const p = st.p; const rep = sub === 'repeat';
    head(g, E, `📘 Mẫu câu ${st.i + 1}/5`, `${L.icon} ${L.vi}`, LEVELS[L.lv].color);
    const s = backOut(clamp(t / 0.45, 0, 1)); g.save(); g.translate(MX, B.y + 262); g.scale(s, s); g.translate(-MX, -(B.y + 262));
    sentence(g, E, p, B.y + 262, { pos: rep ? charPos(0.62) : charPos(sub === 'slow' ? 0.8 : 1) }); g.restore();
    para(E, p.vi, B.y + 426, { size: 44, n: 2, color: '#ffe9a8' });
    A.glass(g, B.x + 60, B.y + 482, B.w - 120, 62, { r: 31, tint: '#0a2a4a', a: 0.7, shadow: false, lw: 2 });
    const gs = `🧩 ${L.g.en}: ${L.g.vi}`; E.text(gs, MX, B.y + 513, { size: fit(g, gs, 28, B.w - 170, 700), weight: 700, stroke: 0, color: '#c9f2ff' });
    const y = B.y + 606;
    if (rep) {
      const k = clamp(st.r / st.rl, 0, 1); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.roundRect(B.x + 60, y - 42, B.w - 120, 84, 42); g.fill(); g.save(); g.clip(); g.fillStyle = '#ff4f8b'; g.fillRect(B.x + 60, y - 42, (B.w - 120) * k, 84); g.restore();
      E.emoji('🎤', B.x + 116, y, 56 + Math.sin(tt * 9) * 5); E.text(st.call ? `Mời ${st.call} và cả lớp!` : 'Đến lượt bạn, đọc to lên nào!', MX + 30, y, { size: 44, weight: 800, stroke: 5, maxWidth: B.w - 280 });
    } else { E.emoji(sub === 'slow' ? '🐢' : '🔊', B.x + 170, y, 58); waves(g, MX - 80, y, !spoken, tt); E.text(sub === 'slow' ? 'Nghe chậm' : 'Nghe mẫu', B.x + B.w - 110, y, { size: 34, weight: 800, align: 'right', stroke: 0, color: '#5ee6ff' }); }
    const c = `💬 Comment từ "${p.key}" để nhận +1 điểm`; E.text(c, MX, B.y + 672, { size: fit(g, c, 30, B.w - 120), weight: 800, stroke: 0, color: '#7dff8a' });
  }
  function drawOpen(g, E, tt) {
    const s = backOut(clamp(t / 0.6, 0, 1)); A.rays(g, MX, B.y + 330, tt, { len: 560, alpha: 0.22 });
    A.glass(g, B.x + 60, B.y + 120, B.w - 120, 500, { r: 44, tint: '#141650', a: 0.88, accent: isArena ? '#ff4f8b' : LEVELS[L.lv].color, lw: 6 });
    g.save(); g.translate(MX, B.y + 370); g.scale(s, s); g.translate(-MX, -(B.y + 370));
    if (isArena) { E.emoji('⚔️', MX, B.y + 220, 130); A.fancyText(g, 'ĐẤU TRƯỜNG ÔN TẬP', MX, B.y + 350, { size: 76, maxWidth: B.w - 170 }); E.text(`${steps.length - 2} câu nhanh từ các bài vừa học`, MX, B.y + 440, { size: 40, weight: 700, stroke: 0 }); E.text('👑 Câu cuối nhân 3 điểm', MX, B.y + 510, { size: 44, weight: 800, stroke: 0, color: '#ffd23f' }); g.restore(); return; }
    E.emoji(L.icon, MX, B.y + 210, 124 + Math.sin(tt * 3) * 6); pill(g, E, `${LEVELS[L.lv].icon} Chặng ${LEVELS[L.lv].name} · Bài ${L.no}/12`, MX, B.y + 312, LEVELS[L.lv].color, { size: 32 });
    A.fancyText(g, L.vi, MX, B.y + 398, { size: 82, maxWidth: B.w - 190 }); E.text(L.en, MX, B.y + 474, { size: 44, weight: 700, stroke: 0, color: '#c9f2ff' });
    const gs = `🧩 ${L.g.en}`; E.text(gs, MX, B.y + 552, { size: fit(g, gs, 38, B.w - 190), weight: 800, stroke: 0, color: '#ffe9a8' }); g.restore();
  }
  function drawTip(g, E, tt) {
    head(g, E, '💡 Mẹo nhỏ', `${L.icon} ${L.vi}`, '#ff9f1c'); E.emoji('💡', MX, B.y + 210 + Math.sin(tt * 3) * 6, 120);
    // chữ tiếng Anh tô vàng
    const toks = []; L.t.split(/(\{.*?\})/).forEach((s) => { const en = s[0] === '{'; (en ? s.slice(1, -1) : s).split(/(\s+)/).forEach((w) => { if (w.trim()) toks.push({ w, en, sp: false }); else if (w && toks.length) toks[toks.length - 1].sp = true; }); });
    let size = 50; let rows; const max = B.w - 130;
    for (;; size -= 3) { g.font = `800 ${size}px ${A.DISPLAY}`; rows = [[]]; let x = 0; for (const k of toks) { k.wd = g.measureText(k.w).width; if (x + k.wd > max && !/^[,.:!?]/.test(k.w)) { rows.push([]); x = 0; } rows.at(-1).push(k); x += k.wd + (k.sp ? size * 0.26 : 0); } if (rows.length <= 5 || size < 32) break; }
    pill(g, E, '🎁 Đáp án câu đố đầu bài: chờ tới cuối bài nha!', MX, B.y + 640, 'rgba(255,79,139,0.9)', { size: 30 });
    rows.forEach((r, i) => { const w = r.reduce((a, k, j) => a + k.wd + (k.sp && j < r.length - 1 ? size * 0.26 : 0), 0); let x = MX - w / 2; const y = B.y + 440 + (i - (rows.length - 1) / 2) * size * 1.35; r.forEach((k) => { E.text(k.w, x, y, { size, weight: 800, align: 'left', stroke: 0, color: k.en ? '#ffd23f' : '#fff' }); x += k.wd + (k.sp ? size * 0.26 : 0); }); });
  }
  function drawTalk(g, E, tt) {
    const d = L.d[st.i]; const isA = d.who === 'A'; head(g, E, `🎬 Hội thoại ${st.i + 1}/4`, L.vi, LEVELS[L.lv].color);
    const by = B.y + B.h - 22; const talk = !spoken;
    for (const [who, x, col, hat, hc] of [['A', B.x + 190, '#ff9ecb', 'bow', '#ff2d78'], ['B', B.x + B.w - 190, '#a7c7ff', 'cap', '#2f6bff']]) {
      const on = who === d.who; const y = by - 6 - (on && talk ? Math.abs(Math.sin(tt * 9)) * 9 : 0);
      if (on) A.glow(g, '#fff2b0', x, by - 110, 380, 0.5);
      g.globalAlpha = 1; A.chibi(g, x, y, 238, { color: col, hat, hatColor: hc, t: tt, seed: who === 'A' ? 2 : 5, flip: who === 'B', face: on && talk ? (Math.sin(tt * 14) > 0 ? 'grin' : 'happy') : 'happy' });
    }
    // bong bóng thoại: câu đang nói to, câu trước nhỏ phía trên
    const prev = L.d[st.i - 1]; if (prev) { g.fillStyle = 'rgba(255,255,255,0.72)'; g.beginPath(); g.roundRect(B.x + 120, B.y + 124, B.w - 240, 46, 23); g.fill(); E.text(prev.en, MX, B.y + 147, { size: fit(g, prev.en, 27, B.w - 300, 700), weight: 700, stroke: 0, color: '#4a4a6a' }); }
    const s = backOut(clamp(st.lt / 0.35, 0, 1)); const top = B.y + 182; const h = 178; const tx = isA ? B.x + 220 : B.x + B.w - 220;
    g.save(); g.translate(tx, top + h); g.scale(s, s); g.translate(-tx, -(top + h)); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 24; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(B.x + 50, top, B.w - 100, h, 36); g.fill(); g.shadowBlur = 0; g.beginPath(); g.moveTo(tx - 26, top + h - 4); g.lineTo(tx + 26, top + h - 4); g.lineTo(tx, top + h + 34); g.fill();
    const [ls, z] = fitLines(E, d.en, B.w - 170, 54, 2); let at = 0; const cp = charPos(); ls.forEach((l, i) => { const ws = l.split(' '); g.font = `800 ${z}px ${A.DISPLAY}`; let x = MX - g.measureText(l).width / 2; ws.forEach((w) => { const ww = g.measureText(w).width; const on = talk && cp >= at && cp < at + w.length + 1; E.text(w, x, top + (ls.length > 1 ? 38 : 62) + i * z * 1.12, { size: z, weight: 800, align: 'left', stroke: 0, color: on ? '#ff2d78' : '#1d1a48' }); g.font = `800 ${z}px ${A.DISPLAY}`; x += ww + g.measureText(' ').width; at += w.length + 1; }); });
    E.text(d.vi, MX, top + h - 28, { size: fit(g, d.vi, 32, B.w - 170, 700), weight: 700, stroke: 0, color: '#7a5cd6' }); g.restore();
  }
  function drawQuiz(g, E, tt) {
    const hold = phase === 'show' && !!st.tease; const show = phase === 'show' && !hold; const low = phase === 'ask' && left < 5; const p = q.p;
    head(g, E, q.cat, '', isArena ? '#ff4f8b' : '#7a4dff');
    const cx = B.x + B.w - 84; const cy = B.y + 112; g.fillStyle = '#140a30'; g.beginPath(); g.arc(cx, cy, 48, 0, 7); g.fill(); g.lineWidth = 11; g.lineCap = 'round'; g.strokeStyle = show ? '#35d07f' : low ? '#ff4d6d' : '#ffd23f'; g.beginPath(); g.arc(cx, cy, 42, -Math.PI / 2, -Math.PI / 2 + 6.283 * (show ? 1 : clamp(left / q.time, 0, 1))); g.stroke(); E.text(show ? '✓' : hold ? '🔒' : String(Math.ceil(left)), cx, cy, { size: 46 + (low ? (left % 1) * 10 : 0), weight: 800, stroke: 0, color: low ? '#ffb3c0' : '#fff' });
    if (!st.tease) E.text(`${combo > 1 ? `🔥${combo} · ` : ''}Câu ${st.i + 1}/${st.n}${q.mul > 1 ? ` · ×${q.mul}` : ''}`, cx - 66, cy - 20, { size: 28, align: 'right', weight: 800, stroke: 0, color: q.mul > 1 ? '#ffd23f' : '#d6e4ff' });
    if (q.type === 'abc') {
      const two = q.a.length === 2;
      if (q.listen && !show) { E.emoji('🎧', B.x + 170, B.y + 212, 110); waves(g, MX + 50, B.y + 212, !spoken, tt, 27); } else if (q.listen) para(E, p.vi, B.y + 212, { size: 48, color: '#ffe9a8', weight: 800 });
      else { para(E, q.q, B.y + (two ? 226 : 208), { size: 56, n: 2, weight: 800, max: B.w - (two ? 120 : 250) }); if (q.ctx) E.text(`… ${q.ctx}`, MX, B.y + 158, { size: fit(g, q.ctx, 30, B.w - 300, 700), weight: 700, stroke: 0, color: 'rgba(214,228,255,0.8)' }); if (show && q.vi) para(E, `→ ${q.vi}`, B.y + 306, { size: 36, n: 1, color: '#ffe9a8' }); }
      const cnt = [0, 0, 0]; for (const a of ans.values()) cnt[a.i]++;
      q.a.forEach((a, i) => {
        const y = B.y + (two ? 350 + i * 112 : 288 + i * 100); const right = show && i === q.c; const dim = cut.has(i) || (show && !right); g.globalAlpha = dim ? 0.35 : 1;
        if (right) A.glow(g, '#35d07f', MX, y + 46, 800, 0.5); A.gem(g, B.x + 44, y, B.w - 88, 86, A.dark(right ? '#2fbf6a' : COL[i], 0.2), { r: 45, depth: 8 });
        g.fillStyle = '#fff'; g.beginPath(); g.arc(B.x + 96, y + 45, 34, 0, 7); g.fill(); A.fancyText(g, ABC[i], B.x + 96, y + 45, { size: 46, colors: [COL[i], A.dark(COL[i], 0.3)], stroke: 0, shadow: false });
        E.text(a, B.x + 150, y + 45, { size: fit(g, a, 42, B.w - (show ? 330 : 240)), align: 'left', weight: 800, stroke: 4 }); if (show) E.text(`👤 ${cnt[i]}`, B.x + B.w - 76, y + 45, { size: 30, align: 'right', weight: 800, stroke: 0 });
        g.globalAlpha = 1; if (cut.has(i) && !show) E.emoji('❌', MX, y + 45, 70);
      });
    } else if (q.type === 'gap') {
      sentence(g, E, p, B.y + 280, { size: 74, blank: show ? p.key.length : hint, big: false }); para(E, p.vi, B.y + 446, { size: 42, color: '#ffe9a8' });
      const n = need(); const bw = Math.min(72, (B.w - 140) / n - 10); for (let i = 0; i < n; i++) { const x = MX + (i - (n - 1) / 2) * (bw + 10); const on = show || i < hint; D.block(g, x - bw / 2, B.y + 524, bw, 78, on ? '#ffd23f' : '#4a4f86', { depth: 9, r: 12 }); if (on) E.text(p.key[i], x, B.y + 563, { size: Math.min(50, bw * 0.8), weight: 800, stroke: 0, color: '#3a1a00' }); }
    } else {
      para(E, q.q, B.y + 196, { size: 48, n: 2, weight: 800, color: '#ffe9a8' });
      if (show) sentence(g, E, p, B.y + 400, { size: 78, big: false });
      else { // các mảnh chữ đánh số
        const max = B.w - 90; let z = 52; let rows; const wd = (w) => { g.font = `800 ${z}px ${A.DISPLAY}`; return g.measureText(w).width + 100; };
        for (;; z -= 3) { rows = [[]]; let x = 0; q.tiles.forEach((w, i) => { const ww = wd(w); if (x + ww > max) { rows.push([]); x = 0; } rows.at(-1).push([w, i, ww]); x += ww + 18; }); if (rows.length <= 3 || z < 32) break; }
        rows.forEach((r, ri) => { let x = MX - (r.reduce((a, k) => a + k[2], 0) + 18 * (r.length - 1)) / 2; const y = B.y + 400 + (ri - (rows.length - 1) / 2) * 104; r.forEach(([w, i, ww]) => { const yy = y + Math.sin(tt * 2.4 + i) * 4; D.block(g, x, yy - 40, ww, 80, ['#ff7a9a', '#4db4ff', '#ffb547', '#5fd68a', '#b48bff', '#ff9f5e', '#4fd1c5', '#f490d8'][i], { depth: 12, r: 14 }); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 40, yy, 27, 0, 7); g.fill(); E.text(String(i + 1), x + 40, yy, { size: 36, weight: 800, stroke: 0, color: '#2b1440' }); E.text(w, x + 78, yy, { size: z, align: 'left', weight: 800, stroke: 5 }); x += ww + 18; }); });
        if (hint) E.text(`Gợi ý: bắt đầu bằng "${q.words.slice(0, hint).join(' ')}"`, MX, B.y + 566, { size: 32, weight: 800, stroke: 0, color: '#7dff8a' });
      }
    }
    // dòng cuối bảng
    const y = B.y + 652;
    if (hold) E.text('🎁 Bật mí ở cuối bài, nhớ ở lại nha!', MX, y, { size: 40, weight: 800, stroke: 4, color: '#ffd23f' });
    else if (show) { const s = winners.length ? `⚡ ${winners.slice(0, 3).map((w) => `${w.user.name} +${w.pts}`).join(' · ')}` : q.x ? `💡 ${q.x}` : '💪 Câu sau mình cùng thử lại nha!'; E.text(s, MX, y, { size: fit(g, s, 38, B.w - 110), weight: 800, stroke: 4, color: winners.length ? '#7dff8a' : '#ffe9a8' }); if (winners.length && q.x) E.text(`💡 ${q.x}`, MX, B.y + 610, { size: fit(g, `💡 ${q.x}`, 27, B.w - 110, 700), weight: 700, stroke: 0, color: '#ffe9a8' }); }
    else { const ex = q.type === 'order' ? `💬 Gõ thứ tự số, ví dụ ${q.words.map((_, i) => i + 1).reverse().join(' ')}, hoặc gõ cả câu` : q.type === 'gap' ? '💬 Gõ từ còn thiếu vào comment' : q.a.length === 2 ? '💬 Comment A hoặc B' : '💬 Comment A, B hoặc C'; const s = `${ex}${ans.size ? `  ·  👥 ${ans.size}` : ''}`; E.text(s, MX, y, { size: fit(g, s, 34, B.w - 100), weight: 800, stroke: 0, color: '#7dff8a' }); }
  }
  function drawSum(g, E, tt) {
    const ar = st.k === 'asum'; head(g, E, ar ? '🏆 Kết quả đấu trường' : '📒 Bảng ghi nhớ', ar ? '' : `📸 Chụp lại để ôn nhé`, ar ? '#ff4f8b' : '#2fbf6a');
    if (ar) { const top = [...score.values()].sort((a, b) => b.pts - a.pts).slice(0, 4); if (!top.length) E.text('Lần sau bạn thử sức nha!', MX, B.y + 270, { size: 48, weight: 800, stroke: 0 }); top.forEach((p, i) => { const y = B.y + 162 + i * 66; E.text(['🥇', '🥈', '🥉', '4'][i], B.x + 110, y, { size: 44, weight: 800, stroke: 0 }); E.avatar(p.user, B.x + 190, y, 27, '#ffd23f'); E.text(p.user.name, B.x + 236, y, { size: 40, align: 'left', weight: 800, stroke: 0, maxWidth: 480 }); E.text(`${fmt(p.pts)} điểm`, B.x + B.w - 90, y, { size: 38, align: 'right', weight: 800, stroke: 0, color: '#ffe9a8' }); }); } else L.p.forEach((p, i) => {
      const y = B.y + 150 + i * 56; g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.11)'; g.fillRect(B.x + 34, y - 27, B.w - 68, 54);
      g.font = `800 34px ${A.DISPLAY}`; const w1 = g.measureText(p.en).width; g.font = `700 28px ${FONT}`; const k = Math.min(1, (B.w - 130) / (w1 + g.measureText(p.vi).width)); // hai vế cùng co một tỉ lệ
      E.text(p.en, B.x + 50, y, { size: 34 * k, align: 'left', weight: 800, stroke: 0, color: '#ffe27a' }); E.text(p.vi, B.x + B.w - 50, y, { size: 28 * k, align: 'right', weight: 700, stroke: 0 });
    });
    const s = star ? `🌟 ${ar ? 'Quán quân' : 'Ngôi sao của bài'}: ${star.user.name} (+${star.pts} điểm)` : '🌟 Ngôi sao bài sau có thể là bạn!'; E.text(s, MX, B.y + 438, { size: fit(g, s, 34, B.w - 100), weight: 800, stroke: 0, color: '#7dff8a' });
    if (arenaNext) { A.gem(g, B.x + 60, B.y + 500, B.w - 120, 130, '#ff4f8b', { r: 40, depth: 10 }); A.fancyText(g, '⚔️ TIẾP THEO: ĐẤU TRƯỜNG ÔN TẬP', MX, B.y + 546, { size: 50, maxWidth: B.w - 190 }); E.text(`8 câu nhanh, câu cuối ×3 điểm · bắt đầu sau ${Math.max(0, Math.ceil(sumTime() - t))} giây`, MX, B.y + 600, { size: 32, weight: 800, stroke: 3 }); return; }
    const c = [0, 0, 0]; for (const v of votes.values()) c[v.i]++; const tot = Math.max(1, votes.size); const best = votes.size ? c.indexOf(Math.max(...c)) : 0;
    E.text(`🗳️ Học gì tiếp? Comment 1, 2 hoặc 3 · còn ${Math.max(0, Math.ceil(sumTime() - t))} giây`, MX, B.y + 484, { size: 31, weight: 800, stroke: 0, color: '#c9f2ff' });
    choices.forEach((l, i) => { const y = B.y + 510 + i * 57; const lv = LEVELS[l.lv]; g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(B.x + 40, y, B.w - 80, 50, 25); g.fill(); g.save(); g.clip(); g.fillStyle = A.alpha(lv.color, 0.75); g.fillRect(B.x + 40, y, (B.w - 80) * (0.09 + 0.91 * c[i] / tot), 50); g.restore(); if (i === best) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.roundRect(B.x + 40, y, B.w - 80, 50, 25); g.stroke(); }
      E.text(String(i + 1), B.x + 76, y + 25, { size: 36, weight: 800, stroke: 4 }); const lab = `${l.icon} ${l.vi} · ${lv.name}${i === 0 ? ' (bài kế trong lộ trình)' : ''}`; E.text(lab, B.x + 112, y + 25, { size: fit(g, lab, 31, B.w - 280), align: 'left', weight: 800, stroke: 4 }); E.text(`${c[i]} phiếu`, B.x + B.w - 66, y + 25, { size: 27, align: 'right', weight: 800, stroke: 3 }); });
  }
  const sumTime = () => (st.k === 'sum' ? 20 : 15);
  // kính và mũ cử nhân của cô giáo
  function teacherGear(g, x, y, tt) {
    g.save(); g.translate(x, y); g.lineWidth = 5; g.strokeStyle = '#2b1440'; g.fillStyle = 'rgba(255,255,255,0.22)';
    for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 28, -5, 23, 0, 7); g.fill(); g.stroke(); } g.beginPath(); g.moveTo(-6, -7); g.lineTo(6, -7); g.stroke();
    g.fillStyle = '#2b1d5e'; g.beginPath(); g.moveTo(-50, -56); g.lineTo(50, -56); g.lineTo(44, -86); g.lineTo(-44, -86); g.fill();
    g.fillStyle = '#3d2b80'; g.beginPath(); g.moveTo(0, -118); g.lineTo(88, -90); g.lineTo(0, -62); g.lineTo(-88, -90); g.closePath(); g.fill(); g.lineWidth = 3; g.stroke();
    const w = Math.sin(tt * 2.4) * 7; g.strokeStyle = '#ffd23f'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -90); g.lineTo(66, -84); g.quadraticCurveTo(72, -62, 68 + w, -44); g.stroke(); g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(60 + w, -46, 17, 24, 5); g.fill(); g.restore();
  }
  function drawClass(g, E, tt) {
    const cheering = phase === 'show' && st.k === 'quiz' && winners.length;
    // cô giáo
    const talk = !spoken && st.k !== 'talk'; A.glow(g, '#fff0c0', 118, 1250, 420, 0.35);
    const T = A.chibi(g, 118, 1392, 250, { color: '#9d7bff', accent: '#ff4f8b', front: true, t: tt, seed: 3, pose: cheering ? 'cheer' : 'idle', face: talk ? (Math.sin(tt * 13) > 0 ? 'grin' : 'happy') : cheering ? 'cheer' : 'happy' });
    teacherGear(g, 123, T.headY + 75, tt);
    // ghế và học viên
    for (let i = 0; i < SEATS; i++) {
      const [x, y] = seatXY(i); const s = seats[i]; const back = i < 5; const k = back ? 0.86 : 1;
      if (s) {
        const p = people[s.user.id] || { xp: 0, s: 1 }; const rk = rankOf(p.xp); const grow = backOut(clamp((E.t - s.born) / 0.45, 0, 1)); const mine = star?.user.id === s.user.id && (st.k === 'sum' || st.k === 'asum');
        A.chibi(g, x, y + 4, 142 * k * grow, { color: A.colorOf(s.user.id), hat: mine ? 'crown' : ['leaf', 'cap', 'band', 'helmet', 'wizard', 'crown'][rk], hatColor: LEVELS[rk].color, t: tt, seed: i * 3, pose: s.cheer > 0 ? 'cheer' : 'sit', face: s.cheer > 0 ? 'cheer' : 'happy', front: true });
        if (s.up > 0 && st.k === 'quiz') E.emoji('✋', x + 52 * k, y - 96 * k + Math.sin(tt * 8 + i) * 4, 40);
      }
      D.block(g, x - 72 * k, y - 18, 144 * k, 34, s ? '#d9995a' : '#8c6a52', { depth: 12, r: 8 });
      if (s) { const p = people[s.user.id]; E.avatar(s.user, x - 54 * k, y - 2, 17, '#fff'); E.text(s.user.name, x + 16 * k, y - 1, { size: 20, weight: 700, stroke: 3, maxWidth: 106 * k }); if (p?.s > 1) pill(g, E, `📅${p.s}`, x + 44 * k, y - 34, 'rgba(255,90,60,0.95)', { size: 17, pad: 9 }); } else { E.text('Ghế trống', x + 4, y - 1, { size: 20, weight: 700, stroke: 0, color: 'rgba(255,255,255,0.75)' }); if (Math.floor(tt / 1.4) % SEATS === i) E.emoji('💬', x, y - 58 + Math.sin(tt * 5) * 6, 50); }
    }
    if (!seats.some(Boolean)) { pill(g, E, '💬 Comment bất kỳ để có ghế trong lớp!', 646, 1094, '#ff4f8b', { size: 36 }); }
  }

  return {
    title: '🎒 LỚP HỌC TIẾNG ANH',
    rules: ['Comment bất kỳ là có ghế trong lớp', '✍️ Gõ từ khoá trên bảng: +1 điểm', '🎯 Trả lời đúng: nhanh nhất +5, top 3 +3, còn lại +2', '📅 Vào lớp mỗi ngày để nối dài chuỗi điểm danh', '🗳️ Cuối bài comment 1, 2, 3 để chọn bài tiếp theo', '🌹 Quà nhỏ = mở gợi ý cho cả lớp', '🍩 Quà lớn = nhân đôi điểm 3 câu đúng tiếp theo'],
    guide: [{ e: '💬', k: 'Comment', v: 'Có ghế ngồi' }, { e: '✍️', k: 'Gõ từ khoá', v: '+1 điểm' }, { e: '🎯', k: 'Trả lời đúng', v: 'Tới +5 điểm' }, { e: '🌹', k: 'Quà nhỏ', v: 'Mở gợi ý' }, { e: '🍩', k: 'Quà lớn', v: 'Nhân đôi điểm' }],
    hud: { gifters: false, bannerY: 1190 },
    // đang giảng bài, đọc hội thoại hoặc luyện nghe thì MC không chen lời
    hush: () => !!st && (['open', 'aopen', 'teach', 'tip', 'talk'].includes(st.k) || !spoken || (st.k === 'quiz' && phase === 'ask' && !!q?.listen)),
    async init(E) {
      const [a, b] = await Promise.all([E.load('school_pos'), E.load('school_people')]);
      if (a && Number.isInteger(a.next) && LS[a.next]) pos = { done: {}, count: 0, ...a };
      people = b || {};
      startLesson(E, pos.next);
    },
    // độ sôi động của nhạc nền: chơi thì dồn dập, giảng bài thì nhẹ hơn
    energy: () => (!st ? 0.6 : isArena ? 1 : st.k === 'quiz' ? (phase === 'ask' && left < 6 ? 1 : 0.85) : ['sum', 'asum', 'open'].includes(st.k) ? 0.9 : 0.55),
    debug: () => ({ LS, combo, kept, pos, people, L, steps, si, st, t, q, phase, left, ans, winners, spoken, sub, seats, votes, choices, isArena, score, startLesson, startArena, go }), // dùng khi kiểm thử
    // lệnh từ trang quản lý: bài kế, hoặc nhảy tới một chặng (arg 0-5)
    onCommand(cmd, arg, E) {
      if (!L) return; // lớp chưa mở xong
      if (cmd === 'new-round' || cmd === 'school-next') { E.tts.drop(TAG); pos.done[L.id] = 1; pos.next = nextOpen(L.id + 1); E.save('school_pos', pos); startLesson(E, pos.next); }
      if (cmd === 'school-level' && LEVELS[arg]) { E.tts.drop(TAG); pos.next = (LS.find((l) => l.lv === Number(arg) && !pos.done[l.id]) || LS.find((l) => l.lv === Number(arg))).id; E.save('school_pos', pos); startLesson(E, pos.next); }
    },
    onEvent(ev, E) {
      if (ev.type === 'comment') onComment(ev, E);
      else if (ev.type === 'follow' || ev.type === 'share') give(E, ev.user, 1);
      else if (ev.type === 'gift') {
        give(E, ev.user, 1); const name = ev.user.name;
        if (ev.gift.tier >= 3) { dbl.set(ev.user.id, 3); E.float(`✖️2 điểm cho ${name}!`, MX, 1080, { color: '#ff7ad9', size: 44 }); }
        if (st?.k === 'quiz' && phase === 'ask') {
          let ok = false;
          if (q.type === 'abc' && q.a.length === 2) { if (!dbl.get(ev.user.id)) dbl.set(ev.user.id, 1); E.float(`✖️2 điểm câu này cho ${name}!`, MX, 1050, { color: '#ff7ad9', size: 40, life: 1.8 }); } else if (q.type === 'abc') { if (!cut.size) { const r = pick([0, 1, 2].filter((i) => i !== q.c)); cut.add(r); for (const [id, a] of ans) if (a.i === r) ans.delete(id); ok = true; } } else if (hint < (q.type === 'gap' ? q.p.key.length - 1 : 2)) { hint++; ok = true; }
          if (ok) E.float(`💡 ${name} mở gợi ý cho cả lớp!`, MX, 1050, { color: '#ffd23f', size: 40, life: 1.8 });
        }
      }
    },
    update(dt, E) {
      for (const s of seats) if (s) { s.cheer = Math.max(0, s.cheer - dt); if (s.up > 0 && s.up < 50) s.up -= dt; }
      if (!st) return;
      t += dt; const k = st.k;
      // max: phòng khi trình duyệt không báo đọc xong
      if (k === 'open' || k === 'aopen') { if ((spoken && t > 5) || t > 16) go(E); } else if (k === 'teach') {
        if (sub === 'repeat') { st.r += dt; if (st.r >= st.rl) go(E); } else if ((spoken && t > 5) || t > 26) toRepeat(E);
      } else if (k === 'tip') { if ((spoken && t > 8) || t > 32) go(E); } else if (k === 'talk') {
        st.lt += dt; if ((spoken && st.lt > 2.8) || st.lt > 12) { if (st.i < 2) line(E, st.i + 1); else go(E); }
      } else if (k === 'quiz') {
        if (phase === 'show') { if ((spoken && t > (st.tease ? 3 : REVEAL)) || t > 15) { for (const s of seats) if (s) s.up = 0; go(E); } return; }
        if (wait > 0) { wait -= dt; return; }
        left -= dt;
        if (q.type === 'gap' && left < q.time * 0.42 && hint === 0) hint = 1; // tự mở chữ đầu nếu chưa ai giải được
        if (q.listen && !replayed && left < q.time * 0.5) { replayed = true; speak(E, [{ ...q.say[0], slow: true }]); }
        if (left < 5 && Math.ceil(left) !== lastTick && !q.listen) { lastTick = Math.ceil(left); E.sfx.play('tick'); }
        if (left <= 0) reveal(E);
      } else if ((k === 'sum' || k === 'asum') && t > sumTime()) go(E);
    },
    draw(g, E) {
      const tt = E.t; const col = L ? LEVELS[L.lv].color : '#35d07f';
      A.background(g, ['#fff0d6', '#ffdcb8', '#f3b98a', '#b87446']); g.fillStyle = A.alpha(col, 0.16); g.fillRect(0, 0, W, 1060); // tường lớp ngả theo màu chặng
      g.fillStyle = 'rgba(255,255,255,0.22)'; for (let i = 0; i < 9; i++) g.fillRect(i * 130 + 30, 0, 44, 1050);
      const fl = g.createLinearGradient(0, 1050, 0, H); fl.addColorStop(0, '#c98a56'); fl.addColorStop(1, '#5e3820'); g.fillStyle = fl; g.fillRect(0, 1050, W, H - 1050); g.fillStyle = '#fff6e6'; g.fillRect(0, 1042, W, 12);
      g.strokeStyle = 'rgba(60,25,5,0.22)'; g.lineWidth = 3; for (let i = -9; i <= 9; i++) { g.beginPath(); g.moveTo(MX + i * 90, 1054); g.lineTo(MX + i * 230, H); g.stroke(); }
      if (!st) { A.fancyText(g, 'Đang mở lớp…', MX, H / 2, { size: 64 }); return; }
      drawRoute(g, E); frameBoard(g, E);
      ({ open: drawOpen, aopen: drawOpen, teach: drawTeach, tip: drawTip, talk: drawTalk, quiz: drawQuiz, sum: drawSum, asum: drawSum })[st.k](g, E, tt);
      drawClass(g, E, tt);
    },
  };
};
