// 16. TRUYỆN PHIÊU LƯU DO KHÁN GIẢ QUYẾT ĐỊNH
// Có AI (Claude) thì truyện viết mới liên tục; không có thì dùng cây truyện soạn sẵn.
import { W, H, clamp, stripVN, fmt, A, SAFE } from '/core/engine.js';

const VOTE_TIME = 35;
const COLORS = ['#ff5e7e', '#3fa9ff', '#35d07f'];
const SCENE = [[/rung|cay/, '🌲'], [/bien|song|nuoc|ho\b/, '🌊'], [/hang|dong/, '🦇'], [/lau dai|thanh|cung dien/, '🏰'], [/rong/, '🐉'], [/nam/, '🍄'], [/cau/, '🌉'], [/sao|dem|trang/, '🌙'], [/kho bau|vang|bau vat/, '💎'], [/ma|bong toi/, '👻'], [/hat|nhac/, '🎵'], [/nui/, '⛰️'], [/lang|nha/, '🏡'], [/meo|cho|tho|cao/, '🐾'], [/phep|phu thuy/, '🔮']];

export default () => {
  let tree = null;
  let node = null; // {text, choices:[label], next?:[id]}
  let summary = '';
  let phase = 'loading';
  let t = 0;
  let typed = 0;
  let votes = [0, 0, 0];
  let voters = new Map();
  let backers = new Map(); // userId -> {user, coins} trong vòng bình chọn
  let aiMode = true;
  let aiFails = 0;
  let chapter = 0;
  let lastChoice = '';
  let guests = [];
  const voteLeft = () => t; // draw() dùng t cho hoạt ảnh

  async function fetchNext(E, choiceIdx) {
    phase = 'loading';
    const choice = choiceIdx >= 0 && node ? node.choices[choiceIdx] : '';
    lastChoice = choice;
    let next = null;
    if (aiMode) {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 25000);
        const r = await fetch('/api/ai/story', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ summary, lastText: node?.text || '', choice, guests }), signal: ctl.signal });
        clearTimeout(timer);
        const j = await r.json();
        if (j.result) { next = { text: j.result.text, choices: j.result.choices, ai: true }; summary = j.result.summary || summary; aiFails = 0; }
      } catch { /* dùng bản soạn sẵn */ }
      if (!next && ++aiFails >= 2) aiMode = false;
    }
    if (!next) {
      const id = node?.next ? node.next[Math.max(0, choiceIdx)] : tree.start;
      const n = tree.nodes[id] || tree.nodes[tree.start];
      next = { text: n.text, choices: n.choices.map((c) => c[0]), next: n.choices.map((c) => c[1]) };
    }
    node = next;
    chapter++;
    phase = 'telling';
    typed = 0;
    t = 0;
    votes = [0, 0, 0];
    voters = new Map();
    backers = new Map();
    E.tts.say(node.text);
  }

  function parseVote(text) {
    const s = stripVN(text).replace(/\s/g, '');
    if (/^[123]$/.test(s)) return Number(s) - 1;
    if (/^[abc]$/.test(s)) return 'abc'.indexOf(s);
    return -1;
  }

  return {
    title: '📖 TRUYỆN PHIÊU LƯU CỦA MOCHI',
    rules: ['Comment 1, 2 hoặc 3 để chọn hướng đi cho câu chuyện', '🎁 Quà = phiếu bầu nặng ký (1 xu = 10 phiếu)', '🌟 Người tặng quà nhiều nhất có thể được đưa vào truyện!', 'Mỗi chương bình chọn trong 35 giây'],
    guide: [{ e: '💬', k: 'Comment 1 · 2 · 3', v: 'Chọn hướng đi' }, { e: '🎁', k: 'Quà (1 xu)', v: '= 10 phiếu' }, { e: '🌟', k: 'Top tặng quà', v: 'Được vào truyện' }, { e: '⏱️', k: 'Mỗi chương', v: 'Bầu 35 giây' }],
    atmos: { motes: { kind: 'dust', n: 30, a: 0.55, color: '#ffe8b0' }, grade: { top: '#ffd8a0', bottom: '#20104a', a: 0.28 } },
    hud: { giftersY: 470, gifters: false },
    async init(E) {
      try { tree = await (await fetch('/data/story.json')).json(); } catch { tree = { start: 's1', nodes: { s1: { text: 'Ngày xửa ngày xưa…', choices: [['Tiếp tục', 's1'], ['Tiếp tục', 's1'], ['Tiếp tục', 's1']] } } }; }
      const saved = await E.load('story_state');
      if (saved?.summary) summary = saved.summary;
      fetchNext(E, -1);
    },
    onCommand(cmd, a, E) { if (cmd === 'new-round') { summary = ''; node = null; fetchNext(E, -1); } },
    onEvent(ev, E) {
      if (phase !== 'voting' && phase !== 'telling') return;
      if (!node) return;
      if (ev.type === 'comment') {
        const v = parseVote(ev.text);
        if (v >= 0 && v < node.choices.length) {
          const prev = voters.get(ev.user.id);
          if (prev !== undefined) votes[prev]--;
          voters.set(ev.user.id, v);
          votes[v]++;
        }
      }
      if (ev.type === 'gift') {
        const v = voters.get(ev.user.id) ?? 0;
        votes[v] += ev.gift.coins * ev.count * 10;
        const b = backers.get(ev.user.id) || { user: ev.user, coins: 0 };
        b.coins += ev.gift.coins * ev.count;
        backers.set(ev.user.id, b);
        E.addScore(ev.user, ev.gift.coins * ev.count);
        E.float(`+${fmt(ev.gift.coins * ev.count * 10)} phiếu cho lựa chọn ${v + 1}`, W / 2, 900, { color: COLORS[v], size: 38 });
      }
    },
    update(dt, E) {
      if (phase === 'telling') {
        typed += dt * 28;
        if (typed >= node.text.length + 10) { phase = 'voting'; t = VOTE_TIME; E.sfx.play('ding'); }
      } else if (phase === 'voting') {
        const before = Math.ceil(t);
        t -= dt;
        if (t < 5 && Math.ceil(t) !== before) E.sfx.play('tick');
        if (t <= 0) {
          let best = 0;
          votes.forEach((v, i) => { if (i < node.choices.length && v > votes[best]) best = i; });
          if (!votes.some((v) => v > 0)) best = Math.floor(Math.random() * node.choices.length);
          guests = [...backers.values()].sort((a, b) => b.coins - a.coins).slice(0, 2).map((b) => b.user.name);
          E.banner(`Lựa chọn ${best + 1}!`, node.choices[best], { color: COLORS[best] });
          E.tts.say(`Cả phòng chọn: ${node.choices[best]}`, { priority: true });
          E.save('story_state', { summary });
          phase = 'result';
          t = 3;
          setTimeout(() => fetchNext(E, best), 2500);
        }
      }
    },
    draw(g, E) {
      const voteT = voteLeft();
      const t = E.t;
      // ---- thư viện phép thuật ----
      A.background(g, ['#120a26', '#24143f', '#3a1a3a', '#160a1e']);
      const lib = A.cached('story_lib', W, H, (cg) => {
        // kệ sách hai bên
        for (const sx of [0, W - 70]) {
          cg.fillStyle = '#2a1608'; cg.fillRect(sx, 0, 70, H);
          for (let y = 60; y < H; y += 150) {
            cg.fillStyle = '#4a2a12'; cg.fillRect(sx, y + 120, 70, 14);
            let x = sx + 6;
            while (x < sx + 64) { const w = 8 + Math.random() * 10; cg.fillStyle = ['#8a2a3a', '#2a5a8a', '#3a7a3a', '#a8782a', '#5a2a7a'][Math.floor(Math.random() * 5)]; cg.fillRect(x, y + 120 - (70 + Math.random() * 40), w, 70 + Math.random() * 40); x += w + 2; }
          }
        }
      });
      g.drawImage(lib, 0, 0);
      A.bokeh(g, t, { n: 14, colors: ['#ffd27a', '#ff9ad5', '#9ad5ff'], seed: 33, size: 70, a: 0.22, speed: 15 });
      // nến
      for (const [x, y] of [[110, 1300], [W - 110, 1300]]) { A.glow(g, '#ffb347', x, y - 40, 220, 0.7 + Math.sin(t * 9 + x) * 0.1); g.fillStyle = '#f3e6c8'; g.fillRect(x - 12, y - 30, 24, 70); E.emoji('🔥', x, y - 50, 34 * (1 + Math.sin(t * 13 + x) * 0.08)); }
      // ---- người kể chuyện ----
      A.chibi(g, 150, 345, 120, { color: '#ffcf8a', t, seed: 4, hat: 'wizard', hatColor: '#5a3aa8', face: phase === 'voting' ? 'wow' : 'happy', pose: phase === 'loading' ? 'idle' : 'cheer' });
      E.emoji('📖', 210, 300, 48, -0.2);
      A.fancyText(g, `Chương ${chapter}`, W / 2 + 90, SAFE.contentTop + 36, { size: 58, colors: ['#fff6d8', '#ffc65a'] });
      E.text(node?.ai ? '✨ Truyện do AI viết theo lựa chọn của bạn' : '📚 Truyện phiêu lưu theo lựa chọn của bạn', W / 2 + 90, SAFE.contentTop + 86, { size: 22, color: '#d8c8ff', stroke: 0, weight: 700 });
      // ---- trang sách ----
      const px = 44; const py = 340; const pw = W - 88; const ph = 590;
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(px + 6, py + 14, pw, ph, 24); g.fill();
      g.fillStyle = '#7a3a1a'; g.beginPath(); g.roundRect(px - 10, py - 10, pw + 20, ph + 20, 28); g.fill();
      const pg = A.cached('story_page', pw, ph, (cg) => {
        const gr = cg.createRadialGradient(pw / 2, ph / 2, 50, pw / 2, ph / 2, pw * 0.75);
        gr.addColorStop(0, '#fff8e6'); gr.addColorStop(1, '#ecd3a0');
        cg.fillStyle = gr; cg.beginPath(); cg.roundRect(0, 0, pw, ph, 20); cg.fill();
        for (let i = 0; i < 500; i++) { cg.fillStyle = `rgba(150,100,40,${Math.random() * 0.08})`; cg.fillRect(Math.random() * pw, Math.random() * ph, 2, 2); }
        cg.strokeStyle = 'rgba(160,110,50,0.5)'; cg.lineWidth = 3; cg.beginPath(); cg.roundRect(18, 18, pw - 36, ph - 36, 12); cg.stroke();
        cg.font = `40px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji'`; cg.textAlign = 'center'; cg.textBaseline = 'middle';
        cg.globalAlpha = 0.5; for (const [x, y] of [[34, 34], [pw - 34, 34], [34, ph - 34], [pw - 34, ph - 34]]) cg.fillText('✦', x, y);
      });
      g.drawImage(pg, px, py);
      if (phase === 'loading' || !node) {
        E.text('✍️ Đang viết chương tiếp theo…', W / 2, py + ph / 2 - 40, { size: 40, color: '#6b4a2b', stroke: 0, weight: 700 });
        E.emoji('🪶', W / 2 + Math.sin(t * 3) * 120, py + ph / 2 + 60 + Math.sin(t * 6) * 10, 80, Math.sin(t * 4) * 0.3);
      } else {
        const shown = node.text.slice(0, Math.floor(typed));
        const lines = E.wrap(shown, pw - 110, 36, 600);
        const startLine = Math.max(0, lines.length - 11);
        lines.slice(startLine, startLine + 11).forEach((l, i) => {
          if (i === 0 && startLine === 0 && l.length) {
            // chữ cái đầu trang trí
            A.fancyText(g, l[0], px + 70, py + 74, { size: 72, colors: ['#c0392b', '#7a1a10'], stroke: 0, shadow: false });
            E.text(l.slice(1), px + 104, py + 70, { size: 36, align: 'left', color: '#3a2a1a', stroke: 0, weight: 600 });
          } else E.text(l, px + 55, py + 70 + i * 46, { size: 36, align: 'left', color: '#3a2a1a', stroke: 0, weight: 600 });
        });
        // tranh minh hoạ ở phần trang còn trống
        const used = Math.min(11, lines.length);
        const room = py + ph - 60 - (py + 70 + used * 46);
        if (room > 170) {
          const cy = py + ph - 60 - room / 2;
          const sz = Math.min(190, room - 30);
          if (!node._scene) { const k = stripVN(node.text); node._scene = SCENE.filter(([re]) => re.test(k)).map(([, e]) => e).slice(0, 2); }
          g.globalAlpha = 0.9;
          node._scene.forEach((e, i) => E.emoji(e, W / 2 + (i ? 270 : -270), cy - 10 + Math.sin(t * 1.5 + i) * 6, sz * 0.62, Math.sin(t + i) * 0.05));
          g.globalAlpha = 1;
          A.contactShadow(g, W / 2, cy + sz * 0.47, sz * 0.5, sz * 0.12, 0.45);
          const kr = A.chibi(g, W / 2, cy + sz * 0.45, sz * 0.75, { color: '#ffcf8a', t, seed: 9, hat: 'helmet', hatColor: '#c0c6d6', face: 'determined', pose: 'idle', shadow: false });
          { // emoji 🗡️ gốc: lưỡi hướng 135° (xuống-trái) -> xoay để lưỡi giơ chéo lên, chuôi nằm trong tay
            const ba = -1.92 + Math.sin(t * 2) * 0.08; const es = sz * 0.34;
            E.emoji('🗡️', kr.hand.x + Math.cos(ba) * es * 0.3, kr.hand.y + Math.sin(ba) * es * 0.3, es, ba - 2.36); }
        }
        if (typed < node.text.length) E.text('▌', px + pw - 60, py + ph - 50, { size: 30, color: A.alpha('#6b4a2b', 0.5 + Math.sin(t * 8) * 0.5), stroke: 0 });
      }
      if (lastChoice && phase !== 'loading') E.text(`↪ Lần trước cả phòng chọn: ${lastChoice}`, W / 2, py + ph - 28, { size: 22, color: '#8a6a4a', stroke: 0, maxWidth: pw - 80, weight: 700 });
      // ---- lựa chọn ----
      if (node && phase !== 'loading') {
        const tot = Math.max(1, votes.reduce((a, b) => a + b, 0));
        const lead = votes.indexOf(Math.max(...votes));
        node.choices.forEach((c, i) => {
          const y = 958 + i * 110;
          const isLead = votes[i] > 0 && i === lead;
          if (isLead) A.glow(g, COLORS[i], W / 2, y + 48, 800, 0.35 + Math.sin(t * 6) * 0.1);
          A.gem(g, 50, y, W - 100, 96, A.dark(COLORS[i], 0.3), { r: 30, depth: 7 });
          g.save(); g.beginPath(); g.roundRect(50, y, W - 100, 96, 30); g.clip();
          g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(50, y, (W - 100) * (votes[i] / tot), 96); g.restore();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(106, y + 48, 32, 0, Math.PI * 2); g.fill();
          A.fancyText(g, String(i + 1), 106, y + 48, { size: 44, colors: [COLORS[i], A.dark(COLORS[i], 0.35)], stroke: 0, shadow: false });
          E.text(c, 156, y + 48, { size: 32, align: 'left', stroke: 4, weight: 800, maxWidth: W - 380 });
          E.text(`${Math.round((votes[i] / tot) * 100)}%`, W - 80, y + 48, { size: 30, align: 'right', stroke: 4, weight: 800 });
          if (isLead) E.emoji('👑', W - 70, y + 4, 40, 0.2);
        });
        const by = 958 + node.choices.length * 110 + 10;
        if (phase === 'voting') {
          A.meter(g, 70, by, W - 140, 24, voteT / VOTE_TIME, voteT < 8 ? '#ff4d6d' : '#ffd23f', { t });
          E.text(`🗳️ Comment 1-${node.choices.length} · còn ${Math.ceil(voteT)}s · ${voters.size} người đã chọn`, W / 2, by + 52, { size: 26, color: '#ffe9a8', stroke: 4, weight: 800 });
        } else if (phase === 'telling') E.text('📖 Đang kể… bạn có thể bình chọn luôn!', W / 2, by + 26, { size: 26, color: '#ddd', stroke: 4, weight: 700 });
        if (guests.length) E.text(`🌟 Khách mời: ${guests.join(', ')}`, W / 2, Math.min(1420, by + 92), { size: 24, color: '#ff9ae0', maxWidth: W - 120, stroke: 4, weight: 800 });
      }
    },
  };
};
