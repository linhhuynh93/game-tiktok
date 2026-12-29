// 9. ĐOÁN CHỮ TIẾNG VIỆT (và là lõi cho 10. ĐOÁN EMOJI)
import { W, H, stripVN, pick, clamp, fmt, rand, A, SAFE, ease } from '/core/engine.js';

const ROUND = 75;
const AUTO_REVEAL = 12;

export function makeGuessGame(cfg) {
  const { title, dataUrl, mode, rules } = cfg;
  return () => {
    let bank = [];
    let order = [];
    let item = null;
    let letters = []; // {ch, shown}
    let phase = 'load';
    let t = 0;
    let revealT = AUTO_REVEAL;
    let likeAcc = 0;
    let winner = null;
    let hint2 = false;
    let round = 0;
    let wrongs = [];

    const norm = (s) => stripVN(s).replace(/[^a-z0-9]/g, '');

    function next(E) {
      if (!order.length) order = bank.map((_, i) => i).sort(() => Math.random() - 0.5);
      item = bank[order.pop()];
      letters = [...item.w].map((ch) => ({ ch, shown: ch === ' ', at: -99 }));
      // đoán emoji: lộ sẵn chữ cái đầu mỗi từ cho dễ
      if (mode === 'emoji') item.w.split(' ').reduce((pos, word) => { letters[pos].shown = true; return pos + word.length + 1; }, 0);
      phase = 'play';
      t = ROUND;
      revealT = AUTO_REVEAL;
      winner = null;
      hint2 = false;
      wrongs = [];
      round++;
      E.sfx.play('ding');
    }
    function hiddenCount() { return letters.filter((l) => !l.shown).length; }
    function revealOne(E) {
      const hidden = letters.map((l, i) => (!l.shown ? i : -1)).filter((i) => i >= 0);
      if (hidden.length <= 1) return false; // luôn giữ ít nhất 1 chữ ẩn
      const L = letters[pick(hidden)]; L.shown = true; L.at = E.t;
      E.sfx.play('pop');
      return true;
    }
    function solve(user, E) {
      const pts = 2 + hiddenCount();
      winner = { user, pts };
      letters.forEach((l, i) => { if (!l.shown) { l.shown = true; l.at = E.t + i * 0.06; } });
      phase = 'done';
      t = 6;
      E.addScore(user, pts);
      E.banner(`🎉 ${user.name} đoán đúng!`, `${item.w} · +${pts} điểm`, { color: '#7dff8a' });
      E.tts.say(`${user.name} đoán đúng: ${item.w}`, { priority: true, mood: 'hype' });
      E.sfx.play('win');
      E.fireworks(4);
    }

    return {
      title,
      rules,
      guide: cfg.guide,
      atmos: cfg.atmos,
      hud: { gifters: false },
      async init(E) {
        try { bank = await (await fetch(dataUrl)).json(); } catch { bank = []; }
        if (!bank.length) bank = [{ w: 'XIN CHÀO', h: 'Lời chào', e: '👋' }];
        next(E);
      },
      onCommand(cmd, a, E) { if (cmd === 'new-round') next(E); },
      onEvent(ev, E) {
        if (phase !== 'play') return;
        if (ev.type === 'comment') {
          if (norm(ev.text) === norm(item.w)) solve(ev.user, E);
          else if (ev.text.length >= 2 && ev.text.length <= 30) { wrongs.unshift(`${ev.user.name}: ${ev.text}`); if (wrongs.length > 4) wrongs.pop(); }
        }
        if (ev.type === 'like') { likeAcc += ev.count; while (likeAcc >= 100) { likeAcc -= 100; revealOne(E); } }
        if (ev.type === 'gift') {
          if (ev.gift.tier >= 2 && !hint2 && item.h2) { hint2 = true; E.float(`${ev.user.name} mở gợi ý 2!`, W / 2, 660, { color: '#ffd23f', size: 40 }); }
          else if (revealOne(E)) E.float(`${ev.user.name} lật 1 chữ!`, W / 2, 660, { color: '#ffd23f', size: 40 });
          E.addScore(ev.user, 1);
        }
      },
      update(dt, E) {
        if (phase === 'load') return;
        t -= dt;
        if (phase === 'play') {
          revealT -= dt;
          if (revealT <= 0) { revealT = AUTO_REVEAL; revealOne(E); }
          if (t <= 0) {
            letters.forEach((l, i) => { if (!l.shown) { l.shown = true; l.at = E.t + i * 0.06; } });
            phase = 'done'; t = 6;
            E.banner('⏰ Hết giờ!', `Đáp án: ${item.w}`, { color: '#ff7a3d' });
            E.tts.say(`Hết giờ. Đáp án là ${item.w}`);
            E.sfx.play('bad');
          }
        } else if (t <= 0) next(E);
      },
      draw(g, E) {
        const tt = E.t;
        const em = mode === 'emoji';
        const theme = em ? '#3fd0ff' : '#ffb547';
        A.background(g, em ? ['#04284a', '#0a5a8a', '#1a8ab8', '#06305a'] : ['#2a1305', '#5a2a0a', '#7a3a12', '#2a1305']);
        if (em) A.bokeh(g, tt, { n: 18, colors: ['#ffffff', '#9fe6ff'], seed: 61, size: 60, a: 0.35, speed: 40 });
        else {
          // đèn lồng chợ đêm
          for (let i = 0; i < 7; i++) {
            const x = 80 + i * 155; const y = 250 + (i % 2) * 30 + Math.sin(tt * 1.5 + i) * 6;
            g.strokeStyle = 'rgba(255,220,150,0.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y - 30); g.stroke();
            A.glow(g, '#ff9a3d', x, y, 160, 0.5);
            E.emoji('🏮', x, y, 64, Math.sin(tt + i) * 0.06);
          }
        }
        if (!item) return;
        // ---- người dẫn + đồng hồ ----
        const urgent = phase === 'play' && t < 15;
        A.chibi(g, 120, 400, 120, { color: em ? '#9fe6ff' : '#ffd6a5', t: tt, seed: 5, hat: em ? 'cap' : 'wizard', hatColor: em ? '#ff5ea8' : '#7a4dff', face: phase === 'done' ? 'grin' : urgent ? 'wow' : 'happy', pose: phase === 'done' ? 'cheer' : 'idle' });
        E.emoji(em ? '🤔' : '🔍', 186, 360, 48, 0.3);
        A.glass(g, 210, 268, W - 240, 112, { r: 30, a: 0.8, accent: theme, lw: 3 });
        A.fancyText(g, `Vòng ${round}`, 250, 306, { size: 40, align: 'left', colors: ['#fff', A.light(theme, 0.4)] });
        E.text(`⏱ ${Math.max(0, Math.ceil(t))} giây`, W - 60, 306, { size: 32, align: 'right', weight: 800, stroke: 4, color: urgent ? '#ff8a9a' : '#fff' });
        A.meter(g, 250, 340, W - 310, 22, t / ROUND, urgent ? '#ff4d6d' : theme, { t: tt });
        // ---- thẻ gợi ý ----
        A.glass(g, 36, 400, W - 72, 260, { r: 34, tint: em ? '#06243f' : '#2a1608', a: 0.88, accent: theme, lw: 4 });
        if (em) {
          const es = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(item.e)].map((x) => x.segment);
          const size = es.length > 3 ? 140 : 170;
          es.forEach((e, i) => {
            const x = W / 2 + (i - (es.length - 1) / 2) * size * 1.15;
            A.glow(g, '#ffffff', x, 515, size * 1.6, 0.25);
            E.emoji(e, x, 512 + Math.sin(tt * 2 + i) * 10, size, Math.sin(tt * 1.5 + i) * 0.06);
          });
          A.gem(g, W / 2 - 230, 612, 460, 56, '#ff5ea8', { depth: 5 });
          E.text(`Chủ đề: ${item.h}`, W / 2, 638, { size: 28, weight: 800, stroke: 3, maxWidth: 430 });
        } else {
          E.text('💡 GỢI Ý', W / 2, 444, { size: 30, color: '#ffd23f', stroke: 0, weight: 800 });
          E.wrap(item.h, W - 180, 42).slice(0, 3).forEach((l, i) => E.text(l, W / 2, 500 + i * 52, { size: 42, stroke: 0, weight: 700 }));
          if (hint2) E.text(`➕ ${item.h2}`, W / 2, 628, { size: 32, color: '#7dff8a', stroke: 0, weight: 700, maxWidth: W - 140 });
          else E.text('🔒 Gợi ý 2: tặng 🫰 để mở', W / 2, 628, { size: 28, color: '#bba58a', stroke: 0, weight: 700 });
        }
        // ---- ô chữ lật ----
        const words = item.w.split(' ');
        let idx = 0;
        const rows = [];
        let cur = [];
        let curLen = 0;
        for (const w of words) {
          if (curLen + w.length > 9 && cur.length) { rows.push(cur); cur = []; curLen = 0; }
          cur.push({ w, start: idx });
          curLen += w.length + 1;
          idx += w.length + 1;
        }
        if (cur.length) rows.push(cur);
        const maxLen = Math.max(...rows.map((row) => row.reduce((sum, x) => sum + x.w.length, 0) + (row.length - 1) * 0.6));
        const box = Math.min(132, Math.floor((W - 80) / Math.max(1, maxLen)));
        const blockH = rows.length * (box + 22) + 120;
        const top0 = 700 + Math.max(0, (590 - blockH) / 2);
        rows.forEach((row, ri) => {
          const len = row.reduce((sum, x) => sum + x.w.length, 0) + (row.length - 1) * 0.6;
          let x = W / 2 - (len * box) / 2;
          const y = top0 + ri * (box + 22);
          row.forEach((wd, wi) => {
            for (let k = 0; k < wd.w.length; k++) {
              const L = letters[wd.start + k];
              const age = tt - L.at;
              const flipping = age >= 0 && age < 0.35;
              const showFace = L.shown && !(age < 0.175);
              const sx = flipping ? Math.abs(Math.cos((age / 0.35) * Math.PI)) : 1;
              const cx = x + box / 2;
              g.save(); g.translate(cx, y + box / 2); g.scale(Math.max(0.05, sx), 1 + (flipping ? 0.08 : 0));
              if (showFace) {
                A.gem(g, -box / 2 + 4, -box / 2, box - 8, box - 6, '#fff1cf', { r: 16, depth: 6 });
                A.fancyText(g, L.ch, 0, -2, { size: box * 0.62, colors: [A.dark(theme, 0.35), A.dark(theme, 0.6)], stroke: 0, shadow: false });
              } else {
                A.gem(g, -box / 2 + 4, -box / 2, box - 8, box - 6, em ? '#2a7bd6' : '#8a4dff', { r: 16, depth: 6 });
                E.text('?', 0, -4, { size: box * 0.52, weight: 800, color: 'rgba(255,255,255,0.75)', stroke: 0 });
              }
              g.restore();
              if (flipping && age > 0.15 && age < 0.25) A.glow(g, '#ffd23f', cx, y + box / 2, 150, 0.6);
              x += box;
            }
            if (wi < row.length - 1) x += box * 0.6;
          });
        });
        const by = top0 + rows.length * (box + 22) + 10;
        E.text(`${hiddenCount()} chữ còn ẩn · ❤️ 100 tim = lật 1 chữ`, W / 2, by + 16, { size: 28, color: '#fff', stroke: 4, weight: 700 });
        // ---- đoán sai gần đây ----
        if (wrongs.length && phase === 'play') {
          let x = 40; const y = by + 66;
          for (const wtxt of wrongs.slice(0, 3)) {
            g.font = `700 22px ${A.BODY}`;
            const w = Math.min(330, g.measureText(wtxt).width + 54);
            g.fillStyle = 'rgba(255,60,90,0.28)'; g.beginPath(); g.roundRect(x, y - 20, w, 40, 20); g.fill();
            E.text(`❌ ${wtxt}`, x + w / 2, y, { size: 22, weight: 700, stroke: 0, maxWidth: w - 16, color: '#ffd0d8' });
            x += w + 10;
            if (x > W - 120) break;
          }
        }
        // ---- cao thủ hôm nay ----
        const sess = E.topSession('score', 3);
        A.glass(g, 36, 1318, W - 72, 100, { r: 28, a: 0.82, accent: '#ffd23f', lw: 2 });
        E.text('🏆 CAO THỦ', 130, 1368, { size: 26, color: '#ffd23f', stroke: 0, weight: 800 });
        if (!sess.length) E.text('Chưa ai đoán đúng – thử ngay!', 640, 1368, { size: 26, stroke: 0, weight: 700, color: '#ddd' });
        sess.forEach((s, i) => {
          const x = 260 + i * 260;
          E.avatar(s, x, 1368, 26, ['#ffd23f', '#ddd', '#e09a5a'][i]);
          E.text(s.name, x + 36, 1354, { size: 22, align: 'left', stroke: 0, weight: 800, maxWidth: 180 });
          E.text(`${fmt(s.score)} điểm`, x + 36, 1386, { size: 20, align: 'left', stroke: 0, color: '#ffe680', weight: 700 });
        });
      },
    };
  };
}

export default makeGuessGame({
  title: '🔤 ĐOÁN CHỮ',
  dataUrl: '/data/words.json',
  mode: 'word',
  rules: ['Comment đáp án (không cần dấu) để đoán', 'Đoán đúng càng sớm càng nhiều điểm', '❤️ 100 tim = lật 1 chữ · 🌹 = lật 1 chữ', '🫰 Tim ngón tay trở lên = mở gợi ý 2'],
  guide: [{ e: '💬', k: 'Comment', v: 'Đoán đáp án' }, { e: '❤️', k: '100 tim', v: 'Lật 1 chữ' }, { e: '🌹', k: 'Hoa hồng', v: 'Lật 1 chữ' }, { e: '🫰', k: 'Tim ngón tay', v: 'Mở gợi ý 2' }],
  atmos: { motes: { kind: 'sparkle', n: 22, a: 0.45 }, grade: { top: '#d8f0ff', bottom: '#1a1050', a: 0.22 } },
});
