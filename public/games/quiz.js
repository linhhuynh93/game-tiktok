// 8. ĐỐ VUI TỰ ĐỘNG: mỗi vòng 10 câu khó dần, có câu tốc độ / câu vàng / câu quyết định, hết vòng vinh danh quán quân
import { W, H, stripVN, pick, clamp, fmt, rand, A, D, SAFE, ease } from '/core/engine.js';
import { buildBank, pickQuestion } from '/data/quiz-bank.js';

// Khung chung cho các game đố vui 4 đáp án. Bản Đố vui thường khai báo ở cuối file, bản luyện IELTS ở games/ielts.js.
// X: { seenKey, load, kinds, icons, revealTime, champTime, champY, title, rules, guide, choose?, ask?, again?, tell?, colors? }

const INTRO_TIME = 2;
const ROUND = 10; // số câu mỗi vòng
export const KINDS = {
  normal: { time: 15, mul: 1, name: '', color: '#ffd23f' },
  speed: { time: 9, mul: 2, name: '⚡ CÂU TỐC ĐỘ ×2', color: '#5ee6ff', say: 'Câu tốc độ, nhân đôi điểm!' },
  gold: { time: 15, mul: 3, name: '💎 CÂU VÀNG ×3', color: '#ffd23f', say: 'Câu vàng, nhân ba điểm!' },
  final: { time: 18, mul: 4, name: '👑 CÂU QUYẾT ĐỊNH ×4', color: '#ff7ad9', say: 'Câu quyết định, nhân bốn điểm!' },
};
const ICON = { 'Địa lý': '🗺️', 'Lịch sử': '📜', 'Văn học': '📚', 'Khoa học': '🔬', 'Động vật': '🐾', 'Thể thao': '⚽', 'Văn hoá': '🏮', 'Ẩm thực': '🍜', 'Toán': '➗', 'Đố mẹo': '🤪', 'Thế giới': '🌍', 'Ca dao tục ngữ': '🎋', 'Phim & Nhạc': '🎬', 'Công nghệ': '💻', 'Đời sống': '🏠', 'Tiếng Anh': '🔤', 'Quốc kỳ': '🚩', 'Thủ đô': '🏛️', 'Biển số xe': '🚗', 'Tỉnh thành': '📍', '12 con giáp': '🐲', 'Hoá học': '🧪', 'Tiền tệ': '💵', 'Tính nhanh': '🧮' };
const LETTERS = ['A', 'B', 'C', 'D'];
const COLORS = ['#ff5e7e', '#3fa9ff', '#ffb020', '#35d07f'];

export const makeQuiz = (X) => {
  const KINDS = X.kinds; const ICON = X.icons;
  const REVEAL_TIME = X.revealTime || 6; const CHAMP_TIME = X.champTime || 9;
  let learnt = [];      // thẻ học của các câu trong vòng (bản IELTS)
  let wait = 0;         // câu luyện nghe: đồng hồ chờ tới khi giọng đọc cất lên
  let replayed = false; // câu luyện nghe đã đọc lại lần hai chưa
  let bank = [];
  let seen = {};        // câu đã hỏi (được lưu lại)
  let recent = [];
  let upcoming = null;  // câu kế đã chọn sẵn để báo trước chủ đề
  let kind = KINDS.normal;
  let plan = [];        // loại câu của từng câu trong vòng
  let round = 0;
  let roundPts = new Map(); // id -> { user, pts } điểm riêng của vòng này
  const streaks = new Map(); // id -> số câu đúng liên tiếp
  let q = null;
  let phase = 'load';
  let t = 0;
  let answers = new Map(); // userId -> {user, idx, at}
  let removed = new Set();
  let correctOrder = [];
  let doubles = new Set();
  let num = 0;

  // Chỉ nhận comment là đáp án khi thật sự là đáp án: "b", "B!", "bbb", "câu b", "đáp án 2", hoặc gõ hẳn nội dung đáp án.
  // ("có", "đúng rồi"… không bị tính nhầm thành C, D)
  function parseAnswer(text) {
    const s = stripVN(text).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const full = q.a.findIndex((a) => { const k = stripVN(a).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); return k && k === s && !/^[1-4a-d]$/.test(k); });
    if (full >= 0) return full;
    const m = s.match(/^(?:(?:dap an|cau|chon|la|y|minh chon|em chon)\s+)*(?:([a-d])\1*|([1-4]))(?:\s+(?:nha|nhe|a|ne|di|chac|luon))*$/);
    if (!m) return -1;
    return m[1] ? 'abcd'.indexOf(m[1]) : Number(m[2]) - 1;
  }
  const levelAt = (i) => (i < 3 ? 1 : i < 7 ? 2 : 3); // dễ -> vừa -> khó
  function choose(E, i) {
    const o = X.choose ? X.choose(E, i, { bank, seen, recent, level: levelAt(i), plan }) : pickQuestion(bank, seen, recent, levelAt(i));
    E.save(X.seenKey, seen);
    return o;
  }
  function newRound(E) {
    round++; num = 0; roundPts = new Map(); upcoming = null; learnt = [];
    plan = Array(ROUND).fill('normal');
    plan[2 + Math.floor(Math.random() * 2)] = 'speed';
    plan[4 + Math.floor(Math.random() * 2)] = 'gold';
    plan[6 + Math.floor(Math.random() * 3)] = 'speed';
    plan[ROUND - 1] = 'final';
    next(E);
  }
  function next(E) {
    if (num >= ROUND) return champion(E);
    q = upcoming || choose(E, num);
    kind = KINDS[plan[num]];
    upcoming = null;
    answers = new Map();
    removed = new Set();
    correctOrder = [];
    num++;
    phase = 'intro';
    t = INTRO_TIME;
    E.sfx.play(kind.name ? 'whoosh' : 'ding');
    if (kind.say) E.tts.say(kind.say, { mood: 'hype' });
  }
  function ask(E) {
    phase = 'ask';
    t = kind.time;
    replayed = false;
    if (X.ask) { wait = q.listen ? 7 : 0; const cur = q; X.ask(E, q, () => { if (q === cur) wait = 0; }); return; }
    E.tts.say(q.q.replace(' = ?', ' bằng mấy?').replace(' − ', ' trừ ').replace(' × ', ' nhân ').replace(' : ', ' chia '));
  }
  function reveal(E) {
    phase = 'reveal';
    t = REVEAL_TIME;
    const right = [...answers.values()].filter((a) => a.idx === q.c).sort((a, b) => a.at - b.at);
    for (const a of answers.values()) if (a.idx !== q.c) streaks.delete(a.user.id);
    correctOrder = right;
    let hot = null;
    right.forEach((a, i) => {
      const st = (streaks.get(a.user.id) || 0) + 1;
      streaks.set(a.user.id, st);
      let pts = (i === 0 ? 3 : i < 5 ? 2 : 1) * kind.mul + (st >= 5 ? 3 : st >= 3 ? 1 : 0);
      if (doubles.has(a.user.id)) pts *= 2;
      a.pts = pts; a.st = st;
      E.addScore(a.user, pts);
      if (!a.user.isMC) { const rp = roundPts.get(a.user.id) || { user: a.user, pts: 0 }; rp.pts += pts; rp.user = a.user; roundPts.set(a.user.id, rp); }
      if (st >= 3 && (!hot || st > hot.st)) hot = a;
    });
    doubles = new Set([...doubles].filter((id) => !answers.has(id))); // dùng x2 rồi thì hết
    if (num < ROUND) upcoming = choose(E, num);
    E.sfx.play(right.length ? 'win' : 'bad');
    if (q.card?.vi) learnt.push(q.card);
    if (X.tell) X.tell(E, q, LETTERS[q.c], right[0], hot);
    else E.tts.say(`Đáp án ${LETTERS[q.c]}, ${q.a[q.c]}.${right[0] ? ' Nhanh nhất là ' + right[0].user.name + '.' : ''}${hot ? ` ${hot.user.name} đúng ${hot.st} câu liên tiếp rồi!` : ''}`);
    if (right[0]) E.burst(W / 2, 730 + q.c * 118, { n: 40 });
    if (hot) E.float(`🔥 ${hot.user.name}: chuỗi ${hot.st} câu đúng!`, W / 2, 640, { size: 42, color: '#ffb02e', life: 2.4 });
  }
  const ranking = () => [...roundPts.values()].sort((a, b) => b.pts - a.pts);
  function champion(E) {
    phase = 'champ';
    t = CHAMP_TIME;
    const top = ranking()[0];
    if (top) {
      E.fireworks(5); E.sfx.play('win');
      E.tts.say(`Quán quân vòng ${round} là ${top.user.name}, chúc mừng bạn! Vòng mới bắt đầu ngay, ai cũng có cơ hội như nhau.`, { priority: true, mood: 'hype' });
    } else E.tts.say('Vòng này chưa có quán quân. Vòng mới bắt đầu ngay, bạn thử nha!');
  }

  function drawChampion(g, E, tt) {
    const list = ranking().slice(0, 5);
    A.glow(g, '#ffd23f', W / 2, 620, 900, 0.4);
    A.rays(g, W / 2, 640, tt, { len: 700, alpha: 0.16 });
    A.glass(g, 60, 470, W - 120, 720, { r: 40, tint: '#1d1250', a: 0.9, accent: '#ffd23f', lw: 5 });
    A.fancyText(g, `🏆 QUÁN QUÂN VÒNG ${round}`, W / 2, 540, { size: 62, maxWidth: W - 180 });
    if (!list.length) { E.text('Chưa có ai ghi điểm', W / 2, 780, { size: 46, weight: 800, stroke: 0 }); E.text('Vòng sau là cơ hội của bạn!', W / 2, 850, { size: 38, color: '#d6c8ff', stroke: 0, weight: 700 }); }
    list.forEach((p, i) => {
      if (i === 0) {
        E.avatar(p.user, W / 2, 690 + Math.sin(tt * 4) * 6, 76, '#ffd23f'); E.emoji('👑', W / 2, 598 + Math.sin(tt * 4) * 6, 64, -0.1);
        A.fancyText(g, p.user.name, W / 2, 808, { size: 54, colors: ['#fff', '#ffd23f'], maxWidth: W - 220 });
        E.text(`${fmt(p.pts)} điểm vòng này`, W / 2, 862, { size: 32, color: '#ffe9a8', stroke: 0, weight: 800 });
        return;
      }
      const y = 930 + (i - 1) * 58;
      E.text(['', '🥈', '🥉', '4', '5'][i], 170, y, { size: 36, weight: 800, stroke: 0 });
      E.avatar(p.user, 236, y, 24, '#fff');
      E.text(p.user.name, 280, y, { size: 34, align: 'left', weight: 700, stroke: 0, maxWidth: 480 });
      E.text(`${fmt(p.pts)} điểm`, W - 130, y, { size: 32, align: 'right', weight: 800, stroke: 0, color: '#ffe9a8' });
    });
    if (learnt.length) { // sổ từ của vòng: chụp màn hình lại để ôn
      A.glass(g, 60, 1200, W - 120, 186, { r: 30, tint: '#0d2f4a', a: 0.9, accent: '#5ee6ff', lw: 3 });
      E.text('📒 Từ vừa học (chụp lại để ôn nhé)', W / 2, 1226, { size: 27, weight: 800, stroke: 0, color: '#a8f0ff' });
      learnt.slice(-8).forEach((c, i) => E.text(`${c.w}: ${c.vi}`, i % 2 ? W / 2 + 16 : 92, 1264 + Math.floor(i / 2) * 32, { size: 26, align: 'left', weight: 700, stroke: 0, maxWidth: 440 }));
    }
    E.text(`Vòng mới sau ${Math.max(1, Math.ceil(t))} giây, điểm vòng tính lại từ đầu`, W / 2, learnt.length ? 1158 : 1280, { size: 34, color: '#d6c8ff', stroke: 3, weight: 700 });
  }
  // thẻ học: hiện trong ô câu hỏi khi công bố đáp án
  function drawCard(g, E) {
    const c = q.card;
    if (!c.w) { const ls = E.wrap(c.ex, W - 150, 46, 800).slice(0, 3); ls.forEach((l, i) => E.text(l, W / 2, 550 + (i - (ls.length - 1) / 2) * 56, { size: 46, weight: 800, stroke: 0, color: '#c8ffd9' })); return; }
    if (!c.vi) { A.fancyText(g, c.w, W / 2, 550, { size: 84, colors: ['#ffffff', '#5ee68a'], maxWidth: W - 150 }); return; }
    A.fancyText(g, c.w, W / 2, 492, { size: 56, colors: ['#ffffff', '#5ee68a'], maxWidth: W - 150 });
    E.text(`(${c.pos}) ${c.vi}`, W / 2, 545, { size: 34, weight: 800, stroke: 0, color: '#ffe9a8', maxWidth: W - 150 });
    const ls = E.wrap(c.ex, W - 150, 31, 700).slice(0, 2);
    ls.forEach((l, i) => E.text(l, W / 2, 603 + (i - (ls.length - 1) / 2) * 38, { size: 31, weight: 700, stroke: 0, color: '#e6dcff' }));
  }
  function drawListen(g, E, tt) {
    const on = E.tts.busy || wait > 0;
    E.emoji('🎧', 150, 550, 120);
    E.text(q.q, W / 2 + 70, 512, { size: 46, weight: 800, stroke: 0, maxWidth: W - 330 });
    for (let i = 0; i < 25; i++) { // sóng âm nhảy khi đang đọc
      const h = on ? 10 + Math.abs(Math.sin(tt * 7 + i * 0.9) * Math.sin(tt * 3.1 + i * 0.37)) * 56 : 8;
      g.fillStyle = `hsl(${175 + i * 4},90%,65%)`; g.beginPath(); g.roundRect(W / 2 + 70 + (i - 12) * 22 - 6, 592 - h / 2, 12, h, 6); g.fill();
    }
  }
  function drawPodium(g, E) {
    // ---- bục vinh danh top 3 ----
    const sess = E.topSession('score', 3);
    const podium = [[0, W / 2, '#ffd23f', 92], [1, W / 2 - 250, '#c9d3e6', 66], [2, W / 2 + 250, '#e09a5a', 48]];
    for (const [rank, x, col, h] of podium) {
      const bt = 1408 - h;
      A.contactShadow(g, x + 10, 1408, 260, 26, 0.5);
      D.block(g, x - 115, bt, 230, h, A.dark(col, 0.1), { depth: 22, dx: 0.55, r: 10 });
      const s = sess[rank];
      if (s) {
        // nhún nhảy trên bục: hạng nhất nhảy cao nhất, bóng co lại khi bật lên
        const hop = Math.abs(Math.sin(E.t * (3.2 - rank * 0.5) + rank)) * (18 - rank * 5);
        A.contactShadow(g, x + 6, bt - 4, 70 - hop, 14, 0.45);
        const sq = hop < 2 ? 0.92 : 1;
        g.save(); g.translate(x, bt - 4); g.scale(1 / sq, sq); g.translate(-x, -(bt - 4));
        E.avatar(s, x, bt - 40 - hop, 34, col);
        g.restore();
        if (rank === 0) E.emoji('👑', x, bt - 90 - hop, 42, -0.15);
        A.nameTag(g, `${['🥇', '🥈', '🥉'][rank]} ${s.name} · ${fmt(s.score)}`, x, bt + 22, { size: 20, maxWidth: 210, bg: 'rgba(10,6,30,0.75)' });
      } else E.text(['🥇', '🥈', '🥉'][rank], x, bt + h / 2, { size: 36, stroke: 0 });
    }
  }

  return {
    title: X.title,
    rules: X.rules,
    guide: X.guide,
    hush: () => phase === 'ask' && !!q?.listen, // đang luyện nghe: MC không chen lời
    atmos: { motes: { kind: 'sparkle', n: 22, a: 0.45 }, grade: { top: '#ffd8f0', bottom: '#1a1050', a: 0.22 } },
    hud: { gifters: false },
    async init(E) {
      bank = await X.load();
      seen = (await E.load(X.seenKey)) || {};
      newRound(E);
    },
    debug: () => ({ bank, seen, q, phase, num, kind, round, answers, roundPts, streaks, parseAnswer, t }), // dùng khi kiểm thử
    onCommand(cmd, a, E) { if (cmd === 'new-round') newRound(E); },
    onEvent(ev, E) {
      if (ev.type === 'comment' && phase === 'ask') {
        const idx = parseAnswer(ev.text);
        if (idx >= 0 && !answers.has(ev.user.id) && !removed.has(idx)) { answers.set(ev.user.id, { user: ev.user, idx, at: performance.now() }); E.sfx.play('tick'); }
      }
      if (ev.type === 'gift') {
        if (ev.gift.tier <= 2 && phase === 'ask' && removed.size < 2) {
          const wrong = [0, 1, 2, 3].filter((i) => i !== q.c && !removed.has(i));
          const r = pick(wrong);
          removed.add(r);
          for (const [id, a] of answers) if (a.idx === r) answers.delete(id);
          E.float(`${ev.user.name} loại đáp án ${LETTERS[r]}!`, W / 2, 660, { color: '#ffd23f', size: 40 });
        }
        if (ev.gift.tier >= 3) { doubles.add(ev.user.id); E.float(`✖️2 điểm cho ${ev.user.name}!`, W / 2, 660, { color: '#ff7ad9', size: 44 }); }
        E.addScore(ev.user, 1);
      }
      if (ev.type === 'follow') E.addScore(ev.user, 1);
    },
    update(dt, E) {
      if (phase === 'load') return;
      if (phase === 'ask' && wait > 0) { wait -= dt; return; }
      const before = Math.ceil(t);
      t -= dt;
      if (phase === 'intro') { if (t <= 0) ask(E); } else if (phase === 'ask') {
        if (q.listen && !replayed && t < kind.time * 0.55) { replayed = true; X.again?.(E, q); }
        if (t < 5 && Math.ceil(t) !== before && !q.listen) E.sfx.play('tick');
        if (t <= 0) reveal(E);
      } else if (phase === 'reveal' && t <= 0) next(E);
      else if (phase === 'champ' && t <= 0) newRound(E);
    },
    draw(g, E) {
      const tt = E.t;
      // ---- trường quay ----
      A.background(g, X.colors || ['#120a3a', '#2a0f5c', '#4a1260', '#160a30']);
      for (const [sx, dir] of [[80, 1], [W - 80, -1]]) {
        const a = 0.35 + Math.sin(tt * 0.7 + sx) * 0.25;
        g.save(); g.translate(sx, 130); g.rotate(dir * a);
        const cone = g.createLinearGradient(0, 0, 0, 1300);
        cone.addColorStop(0, 'rgba(255,240,200,0.22)'); cone.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = cone; g.beginPath(); g.moveTo(-20, 0); g.lineTo(20, 0); g.lineTo(220, 1300); g.lineTo(-220, 1300); g.closePath(); g.fill();
        g.restore();
      }
      A.bokeh(g, tt, { n: 16, colors: ['#ff5ea8', '#5ec8ff', '#ffd23f', '#a98bff'], seed: 51, size: 110, a: 0.2 });
      if (!q) { A.fancyText(g, 'Đang tải câu hỏi…', W / 2, H / 2, { size: 60 }); return; }
      // ---- MC Mochi ----
      const low = phase === 'ask' && t < 5;
      A.chibi(g, 150, 440, 150, { color: '#ffd6a5', t: tt, seed: 2, hat: 'ears', face: phase === 'reveal' || phase === 'champ' ? 'grin' : low ? 'wow' : 'happy', pose: phase === 'reveal' || phase === 'champ' ? 'cheer' : 'idle' });
      E.emoji('🎤', 222, 395, 54, 0.4);
      E.emoji('🎀', 150, 405, 44);
      // ---- đồng hồ ----
      const total = { intro: INTRO_TIME, ask: kind.time, reveal: REVEAL_TIME, champ: CHAMP_TIME }[phase] || 1;
      const cx = W / 2; const cy = 318;
      A.glow(g, low ? '#ff3d6e' : '#ffd23f', cx, cy, 300, low ? 0.6 + Math.sin(tt * 12) * 0.3 : 0.4);
      g.fillStyle = '#140a30'; g.beginPath(); g.arc(cx, cy, 92, 0, Math.PI * 2); g.fill();
      g.lineWidth = 18; g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(cx, cy, 78, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = phase === 'ask' ? (low ? '#ff4d6d' : '#ffd23f') : '#35d07f'; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, cy, 78, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(t / total, 0, 1)); g.stroke();
      A.fancyText(g, phase === 'ask' ? String(Math.max(0, Math.ceil(t))) : { intro: '?', champ: '★' }[phase] || '✓', cx, cy, { size: 84, colors: ['#ffffff', low ? '#ffb3c0' : '#ffe9a8'], scale: low ? 1 + (t % 1) * 0.15 : 1 });
      // nhãn câu
      A.gem(g, W - 330, 262, 290, 64, '#7a4dff', { depth: 6 });
      E.text(`Câu ${num}/${ROUND}`, W - 185, 286, { size: 30, weight: 800, stroke: 3 });
      E.text(`${ICON[q.cat] || '🎯'} ${q.cat || 'Đố vui'}`, W - 185, 356, { size: 26, color: '#d6c8ff', stroke: 0, weight: 700, maxWidth: 280 });
      if (kind.name) E.text(kind.name, W - 185, 396, { size: 27, color: kind.color, weight: 800, stroke: 4, maxWidth: 300 });
      // tiến độ vòng: chấm xanh dương = tốc độ, vàng = câu vàng, hồng = quyết định
      plan.forEach((k, i) => {
        const x = W / 2 + (i - (ROUND - 1) / 2) * 27; const now = i === num - 1;
        g.fillStyle = i < num - 1 ? '#35d07f' : k === 'normal' ? (now ? '#fff' : 'rgba(255,255,255,0.3)') : KINDS[k].color;
        g.beginPath(); g.arc(x, 432, now ? 9 + Math.sin(tt * 6) * 1.5 : 6, 0, Math.PI * 2); g.fill();
      });
      if (phase === 'champ') { drawChampion(g, E, tt); return; }
      // ---- câu hỏi ----
      A.glass(g, 36, 450, W - 72, 200, { r: 34, tint: '#1d1250', a: 0.88, accent: kind.color, lw: 4 });
      if (phase === 'intro') { // mở màn: giấu câu hỏi, khoe chủ đề và loại câu
        const s = Math.min(1, (INTRO_TIME - t) * 4);
        A.glow(g, kind.color, W / 2, 560, 700, 0.35);
        A.fancyText(g, kind.name || `Câu ${num}`, W / 2, 518, { size: 58, scale: ease(s), colors: ['#ffffff', kind.color], maxWidth: W - 140 });
        E.text(`${ICON[q.cat] || '🎯'} Chủ đề: ${q.cat}`, W / 2, 596, { size: 42, weight: 800, stroke: 0, color: '#d6c8ff' });
        drawPodium(g, E);
        return;
      }
      if (phase === 'reveal' && q.card) drawCard(g, E);
      else if (q.listen) drawListen(g, E, tt);
      else {
      const pic = q.pic; const tx = pic ? W / 2 + 85 : W / 2;
      if (pic) { A.glow(g, '#ffffff', 145, 550, 200, 0.25); E.emoji(pic, 145, 550 + Math.sin(tt * 3) * 5, 128); }
      let size = 48; let lines = E.wrap(q.q, W - (pic ? 310 : 150), size, 800);
      if (q.hint && lines.length > 2) { size = 40; lines = E.wrap(q.q, W - 150, size, 800); }
      const n = Math.min(3, lines.length); const mid = q.hint ? 526 : 550; const lh = size * 1.25;
      lines.slice(0, 3).forEach((l, i) => E.text(l, tx, mid - (n - 1) * lh / 2 + i * lh, { size, weight: 800, stroke: 0 }));
      if (q.hint) E.text(`Gợi ý nghĩa: ${q.hint}`, tx, 622, { size: 32, weight: 700, stroke: 0, color: '#ffe9a8', maxWidth: W - 150 });
      }
      // ---- đáp án ----
      const counts = [0, 0, 0, 0];
      for (const a of answers.values()) counts[a.idx]++;
      const tot = Math.max(1, answers.size);
      q.a.forEach((ans, i) => {
        const y = 680 + i * 118;
        const right = phase === 'reveal' && i === q.c;
        const dim = removed.has(i) || (phase === 'reveal' && !right);
        g.globalAlpha = dim ? 0.35 : 1;
        if (right) { A.glow(g, '#35d07f', W / 2, y + 50, 900, 0.5 + Math.sin(tt * 8) * 0.2); }
        const col = right ? '#2fbf6a' : COLORS[i];
        const sc = right ? 1 + Math.sin(tt * 8) * 0.015 : 1;
        g.save(); g.translate(W / 2, y + 50); g.scale(sc, sc); g.translate(-W / 2, -(y + 50));
        A.gem(g, 50, y, W - 100, 100, A.dark(col, 0.25), { r: 50, depth: 8 });
        // phần phiếu bầu
        g.save(); g.beginPath(); g.roundRect(50, y, W - 100, 100, 50); g.clip();
        g.fillStyle = 'rgba(255,255,255,0.16)'; if (phase === 'reveal') g.fillRect(50, y, (W - 100) * (counts[i] / tot), 100); // chỉ công bố sau khi hết giờ, khỏi chép bài nhau
        g.restore();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(112, y + 50, 38, 0, Math.PI * 2); g.fill();
        A.fancyText(g, LETTERS[i], 112, y + 50, { size: 50, colors: [col, A.dark(col, 0.3)], stroke: 0, shadow: false });
        E.text(ans, 172, y + 50, { size: 40, align: 'left', weight: 800, stroke: 4, maxWidth: W - 400 });
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.roundRect(W - 190, y + 26, 110, 48, 24); g.fill();
        E.text(phase === 'reveal' ? `👤 ${counts[i]}` : '👤 ?', W - 135, y + 50, { size: 28, weight: 800, stroke: 0 });
        if (right) E.emoji('✅', W - 40, y + 10, 70);
        g.restore();
        g.globalAlpha = 1;
        if (removed.has(i)) E.emoji('❌', W / 2, y + 50, 90);
      });
      E.text(phase === 'reveal' && q.x ? `💡 ${q.x}` : `👥 ${answers.size} người đã trả lời`, W / 2, 1172, { size: 30, color: phase === 'reveal' && q.x ? '#ffe9a8' : '#d6c8ff', stroke: 0, weight: 700, maxWidth: W - 80 });
      if (phase === 'reveal') {
        const top = correctOrder.slice(0, 4);
        A.fancyText(g, top.length ? `⚡ ${top.map((a) => `${a.user.name} +${a.pts}${a.st >= 3 ? `🔥${a.st}` : ''}`).join(' · ')}` : 'Chưa ai trả lời đúng 😢', W / 2, 1236, { size: 44, colors: ['#e0ffe8', '#5ee68a'], maxWidth: W - 80, stroke: 6 });
        A.glass(g, 90, 1290, W - 180, 92, { r: 40, tint: '#1d1250', a: 0.85, accent: KINDS[plan[num]]?.color || '#ff7ad9', lw: 3 });
        const nk = KINDS[plan[num]]; // hé lộ câu kế để người xem nán lại
        E.text(upcoming ? `Tiếp theo: ${nk.name || 'câu mới'} · ${ICON[upcoming.cat] || '🎯'} ${upcoming.cat}` : '👑 Sắp công bố quán quân!', W / 2, 1336, { size: 36, color: nk?.color || '#ff7ad9', stroke: 3, weight: 800, maxWidth: W - 230 });
      }
      if (phase !== 'reveal') drawPodium(g, E); // lúc công bố đáp án nhường chỗ cho người thắng và câu kế
    },
  };
};

export default () => makeQuiz({
  seenKey: 'quiz_seen',
  title: '🧠 ĐỐ VUI SIÊU TỐC',
  kinds: KINDS,
  icons: ICON,
  rules: ['Comment A, B, C, D (hoặc 1-4) để trả lời', 'Đúng nhanh nhất +3 · top 5 +2 · còn lại +1', '⚡ Câu tốc độ ×2 · 💎 Câu vàng ×3 · 👑 Câu quyết định ×4', '🔥 Đúng liên tiếp từ 3 câu được thưởng thêm', '10 câu một vòng, hết vòng tìm ra quán quân', '🌹 Quà nhỏ = loại bớt 1 đáp án sai', '🍩 Quà lớn = NHÂN ĐÔI điểm câu tiếp theo của bạn'],
  guide: [{ e: '💬', k: 'Comment', v: 'A · B · C · D' }, { e: '⚡', k: 'Nhanh nhất', v: '+3 điểm' }, { e: '🔥', k: 'Đúng 3 câu liền', v: 'Thưởng thêm' }, { e: '🌹', k: 'Quà nhỏ', v: 'Bỏ 1 đáp án sai' }, { e: '🍩', k: 'Quà lớn', v: 'Nhân đôi điểm' }],
  async load() {
    let hand = [];
    try { hand = await (await fetch('/data/quiz.json')).json(); } catch { /* vẫn còn các nhóm câu tạo sẵn */ }
    return buildBank(hand);
  },
});
