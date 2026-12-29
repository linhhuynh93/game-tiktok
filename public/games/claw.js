// 18. MÁY GẮP THÚ (mô phỏng + cầu nối phần cứng ESP32 tuỳ chọn)
// Phần thưởng chỉ là "lên kệ vinh danh" – không gửi quà thật để tránh rủi ro cờ bạc.
import { W, H, rand, pick, clamp, stripVN, A, D, SAFE } from '/core/engine.js';

const PRIZES = ['🧸', '🐰', '🦄', '🐻', '🐼', '🐥', '🐶', '🐱', '🦊', '🐸', '🐨', '🐙'];
const RARE = ['💎', '👑', '🏆'];
const HOME_X = 200;
const TOP_Y = 420;
const PILE_Y = 1040;
const CHUTE_X = 160;
const KEY = 'claw_state';

export default () => {
  let pile = [];
  const queue = [];
  let claw = { x: HOME_X, y: TOP_Y, open: 1, holding: null };
  let cur = null; // lượt hiện tại {user, phase, t, tx, success}
  let shelf = [];
  let totalWins = 0;
  let likeAcc = 0;
  let botT = 25;
  let saveT = 5;
  let hwNote = '';

  function refill() {
    while (pile.length < 22) pile.push({ e: Math.random() < 0.06 ? pick(RARE) : pick(PRIZES), x: rand(380, W - 90), y: PILE_Y + rand(-40, 60), r: rand(-0.4, 0.4) });
  }
  function startTurn(E) {
    if (cur || !queue.length) return;
    const q = queue.shift();
    const target = pick(pile);
    cur = { user: q.user, phase: 'aim', t: 3, tx: target ? target.x : W / 2, target, success: false };
    E.tts.say(`Lượt của ${q.user.name}. Comment trái hoặc phải để chỉnh`);
    if (E.config?.hardware?.enabled) {
      E.api('/api/hardware', { action: 'claw', user: q.user.name }).then((r) => { hwNote = r.ok ? '🔌 Đã gửi lệnh tới máy thật' : `🔌 Máy thật: ${r.reason || r.status}`; }).catch(() => {});
    }
  }
  function nearest(x) {
    let best = null; let bd = 1e9;
    for (const p of pile) { const d = Math.abs(p.x - x); if (d < bd) { bd = d; best = p; } }
    return bd < 70 ? best : null;
  }

  return {
    title: '🕹️ MÁY GẮP THÚ',
    rules: ['🎁 Quà = lượt gắp (🌹 1 · 🫰 2 · 🍩 5 · 🌌 10 lượt)', '❤️ 300 tim = 1 lượt gắp miễn phí', '💬 Đang ngắm: comment "trái" / "phải" để chỉnh vị trí', '🏆 Gắp được thì tên bạn lên KỆ VINH DANH (không đổi thưởng)'],
    guide: [{ e: '🌹', k: 'Hoa hồng', v: '1 lượt gắp' }, { e: '🫰', k: 'Tim ngón tay', v: '2 lượt' }, { e: '🍩', k: 'Donut', v: '5 lượt' }, { e: '❤️', k: '300 tim', v: '1 lượt free' }, { e: '💬', k: 'trái / phải', v: 'Chỉnh vị trí' }],
    atmos: { motes: { kind: 'sparkle', n: 24, a: 0.5 }, grade: { top: '#ffd8f8', bottom: '#1a1050', a: 0.24 } },
    hud: { gifters: false },
    async init(E) {
      const st = await E.load(KEY);
      if (st) { shelf = st.shelf || []; totalWins = st.totalWins || 0; }
      refill();
    },
    onCommand(cmd, arg, E) {
      if (cmd === 'hardware-result' && arg && cur) { cur.forced = !!arg.success; hwNote = arg.success ? '🔌 Máy thật báo: GẮP TRÚNG!' : '🔌 Máy thật báo: trượt'; }
    },
    onEvent(ev, E) {
      if (ev.type === 'gift') { const n = Math.min(20, ev.count * [0, 1, 2, 5, 10][ev.gift.tier]); for (let i = 0; i < n; i++) queue.push({ user: ev.user }); E.addScore(ev.user, ev.gift.coins * ev.count); }
      if (ev.type === 'like') { likeAcc += ev.count; while (likeAcc >= 300) { likeAcc -= 300; queue.push({ user: ev.user }); } }
      if (ev.type === 'follow') queue.push({ user: ev.user });
      if (ev.type === 'comment' && cur && cur.phase === 'aim') {
        const t = stripVN(ev.text);
        if (/\btrai\b|^<+$/.test(t)) cur.tx = clamp(cur.tx - 60, 360, W - 70);
        if (/\bphai\b|^>+$/.test(t)) cur.tx = clamp(cur.tx + 60, 360, W - 70);
      }
      if (queue.length > 60) queue.splice(60);
    },
    update(dt, E) {
      if (!cur) {
        startTurn(E);
        claw.x += (HOME_X - claw.x) * Math.min(1, dt * 3);
        botT -= dt;
        if (botT <= 0) { botT = 30; if (E.idleFor() > 15 && !queue.length) queue.push({ user: E.botUser() }); }
      } else {
        cur.t -= dt;
        const c = cur;
        if (c.phase === 'aim') {
          claw.x += (c.tx - claw.x) * Math.min(1, dt * 2.5);
          if (c.t <= 0) { c.phase = 'down'; claw.open = 1; E.sfx.play('whoosh'); }
        } else if (c.phase === 'down') {
          claw.y += 520 * dt;
          if (claw.y >= PILE_Y - 120) {
            claw.y = PILE_Y - 120;
            const p = nearest(claw.x);
            const chance = p ? (RARE.includes(p.e) ? 0.15 : 0.38) : 0;
            c.success = c.forced ?? (Math.random() < chance);
            if (c.success && p) { claw.holding = p; pile = pile.filter((x) => x !== p); }
            c.phase = 'grab'; c.t = 0.6; claw.open = 0;
          }
        } else if (c.phase === 'grab') {
          if (c.t <= 0) c.phase = 'up';
        } else if (c.phase === 'up') {
          claw.y -= 400 * dt;
          if (claw.holding && !c.slipChecked && claw.y < PILE_Y - 400) {
            c.slipChecked = true;
            if (c.forced === undefined && Math.random() < 0.12) { const p = claw.holding; claw.holding = null; p.y = PILE_Y + rand(-30, 40); pile.push(p); E.float('Ối! Rơi mất rồi 😭', claw.x, claw.y, { size: 44, color: '#ff9aa8' }); E.sfx.play('bad'); }
          }
          if (claw.y <= TOP_Y) { claw.y = TOP_Y; c.phase = 'home'; }
        } else if (c.phase === 'home') {
          claw.x += (CHUTE_X - claw.x) * Math.min(1, dt * 3);
          if (Math.abs(claw.x - CHUTE_X) < 6) {
            claw.open = 1;
            if (claw.holding) {
              const p = claw.holding;
              claw.holding = null;
              totalWins++;
              shelf.unshift({ e: p.e, name: c.user.name, at: Date.now() });
              if (shelf.length > 12) shelf.length = 12;
              E.banner(`🎉 ${c.user.name} gắp được ${p.e}!`, RARE.includes(p.e) ? 'MÓN HIẾM!!!' : 'Lên kệ vinh danh!', { color: '#ffd23f', big: RARE.includes(p.e) });
              E.tts.say(`${c.user.name} gắp được rồi`, { priority: true, mood: 'hype' });
              E.sfx.play('win');
              E.fireworks(RARE.includes(p.e) ? 8 : 3);
              if (!c.user.isBot) E.addScore(c.user, RARE.includes(p.e) ? 50 : 10);
              E.save(KEY, { shelf, totalWins });
            } else if (!c.success) E.float('Trượt rồi, thử lại nhé!', W / 2, 700, { size: 44, color: '#fff' });
            cur = null;
            refill();
          }
        }
      }
      saveT -= dt;
      if (saveT <= 0) { saveT = 15; E.save(KEY, { shelf, totalWins }); }
    },
    draw(g, E) {
      const t = E.t;
      A.background(g, ['#1a0630', '#3a0d4a', '#5a1050', '#1a0630']);
      A.bokeh(g, t, { n: 14, colors: ['#ff5ea8', '#ffd23f', '#5ec8ff'], seed: 71, size: 90, a: 0.2 });
      // ---- tủ máy gắp ----
      const mx = 34; const my = 300; const mw = W - 68; const mh = 880;
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(mx + 8, my + 16, mw, mh, 44); g.fill();
      const cab = g.createLinearGradient(mx, 0, mx + mw, 0);
      cab.addColorStop(0, '#d93a8a'); cab.addColorStop(0.5, '#ff6eb4'); cab.addColorStop(1, '#c02a7a');
      g.fillStyle = cab; g.beginPath(); g.roundRect(mx, my, mw, mh, 44); g.fill();
      g.lineWidth = 6; g.strokeStyle = '#ffd23f'; g.stroke();
      // đèn bóng chạy quanh viền
      const per = 2 * (mw + mh); const nB = 44;
      for (let i = 0; i < nB; i++) {
        let d = (i / nB) * per; let bx; let by;
        if (d < mw) { bx = mx + d; by = my + 14; } else if ((d -= mw) < mh) { bx = mx + mw - 14; by = my + d; } else if ((d -= mh) < mw) { bx = mx + mw - d; by = my + mh - 14; } else { d -= mw; bx = mx + 14; by = my + mh - d; }
        const on = (Math.floor(t * 8) + i) % 3 === 0;
        if (on) A.glow(g, '#fff3a0', bx, by, 40, 0.8);
        g.fillStyle = on ? '#fffbe0' : '#b8860b'; g.beginPath(); g.arc(bx, by, 7, 0, Math.PI * 2); g.fill();
      }
      // khoang kính
      const gx = mx + 36; const gy = my + 36; const gw = mw - 72; const gh = mh - 72;
      const inside = g.createLinearGradient(0, gy, 0, gy + gh);
      inside.addColorStop(0, '#ffe3f1'); inside.addColorStop(1, '#c9b8ff');
      g.fillStyle = inside; g.beginPath(); g.roundRect(gx, gy, gw, gh, 24); g.fill();
      g.save(); g.beginPath(); g.roundRect(gx, gy, gw, gh, 24); g.clip();
      // họa tiết sao trên vách sau
      for (let i = 0; i < 18; i++) A.star(g, gx + ((i * 173) % gw), gy + 60 + ((i * 97) % 500), 14, 'rgba(255,255,255,0.55)', t * 0.3 + i);
      // ray + xe trượt
      const rail = g.createLinearGradient(0, TOP_Y - 40, 0, TOP_Y - 20);
      rail.addColorStop(0, '#f0f0f0'); rail.addColorStop(1, '#888');
      g.fillStyle = rail; g.fillRect(gx, TOP_Y - 44, gw, 22);
      g.fillStyle = '#555'; g.beginPath(); g.roundRect(claw.x - 46, TOP_Y - 54, 92, 40, 10); g.fill();
      // máng trả thưởng
      const cx0 = CHUTE_X - 85;
      g.fillStyle = '#ffd23f'; g.fillRect(cx0, PILE_Y - 150, 170, 16);
      g.fillStyle = 'rgba(60,20,60,0.35)'; g.fillRect(cx0, PILE_Y - 134, 170, 260);
      for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,0.25)' : 'rgba(255,94,168,0.35)'; g.fillRect(cx0 + k * 28.3, PILE_Y - 134, 28.3, 260); }
      A.fancyText(g, 'LỐI RA', CHUTE_X, PILE_Y - 180, { size: 30, colors: ['#fff', '#ffd23f'] });
      E.emoji('⬇️', CHUTE_X, PILE_Y - 30 + Math.sin(t * 5) * 8, 50);
      // sàn khoang máy theo phối cảnh (mặt sàn nghiêng ra sau) + vạch gạch
      const fy0 = PILE_Y - 70; const fy1 = gy + gh;
      g.fillStyle = '#e9d2ff'; D.quad(g, [[gx + 60, fy0], [gx + gw - 60, fy0], [gx + gw, fy1], [gx, fy1]]); g.fill();
      g.strokeStyle = 'rgba(120,80,170,0.25)'; g.lineWidth = 3;
      for (let i = 1; i < 8; i++) { const k = i / 8; g.beginPath(); g.moveTo(gx + 60 + (gw - 120) * k, fy0); g.lineTo(gx + gw * k, fy1); g.stroke(); }
      for (const k of [0.3, 0.6]) { const y = fy0 + (fy1 - fy0) * k; g.beginPath(); g.moveTo(gx + 60 * (1 - k), y); g.lineTo(gx + gw - 60 * (1 - k), y); g.stroke(); }
      // bóng của móng gắp in xuống sàn (nhỏ dần khi lên cao)
      const ch = clamp((claw.y - TOP_Y) / (PILE_Y - TOP_Y), 0, 1);
      A.contactShadow(g, claw.x, PILE_Y + 40, 80 + ch * 60, 24 + ch * 14, 0.25 + ch * 0.4);
      // đống thú bông có bóng đổ, xếp theo chiều sâu
      for (const p of [...pile].sort((a, b) => a.y - b.y)) {
        A.contactShadow(g, p.x + 6, p.y + 40, 96, 26, 0.45);
        if (RARE.includes(p.e)) A.glow(g, '#fff3a0', p.x, p.y, 150, 0.6 + Math.sin(t * 5 + p.x) * 0.2);
        E.emoji(p.e, p.x, p.y, 96, p.r);
      }
      // vạch ngắm
      if (cur?.phase === 'aim') {
        g.strokeStyle = 'rgba(255,80,160,0.8)'; g.setLineDash([14, 10]); g.lineWidth = 5;
        g.beginPath(); g.moveTo(cur.tx, TOP_Y); g.lineTo(cur.tx, PILE_Y + 40); g.stroke(); g.setLineDash([]);
        g.strokeStyle = '#ff3d8a'; g.lineWidth = 5; g.beginPath(); g.ellipse(cur.tx, PILE_Y + 40, 60, 16, 0, 0, Math.PI * 2); g.stroke();
      }
      // dây + móng kim loại
      g.strokeStyle = '#7a7a8a'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(claw.x, TOP_Y - 20); g.lineTo(claw.x, claw.y); g.stroke();
      const hub = g.createLinearGradient(claw.x - 40, 0, claw.x + 40, 0);
      hub.addColorStop(0, '#9aa0ae'); hub.addColorStop(0.5, '#f4f6fa'); hub.addColorStop(1, '#8a90a0');
      g.fillStyle = hub; g.beginPath(); g.roundRect(claw.x - 42, claw.y - 12, 84, 34, 12); g.fill();
      g.fillStyle = '#ff3d8a'; g.beginPath(); g.arc(claw.x, claw.y + 4, 9, 0, Math.PI * 2); g.fill();
      const spread = 20 + claw.open * 40;
      g.lineCap = 'round'; g.lineJoin = 'round';
      for (const [col, lw] of [['#5a5f6e', 14], ['#d8dce6', 8]]) {
        g.strokeStyle = col; g.lineWidth = lw;
        for (const sd of [-1, 0, 1]) { const sp = sd === 0 ? 0 : spread; if (sd === 0 && claw.open > 0.5) continue; g.beginPath(); g.moveTo(claw.x + sd * 20, claw.y + 18); g.lineTo(claw.x + sd * sp, claw.y + 70); g.lineTo(claw.x + sd * (sp - 26), claw.y + 112); g.stroke(); }
      }
      if (claw.holding) E.emoji(claw.holding.e, claw.x, claw.y + 108, 96);
      // phản chiếu kính
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.beginPath(); g.moveTo(gx + gw * 0.62, gy); g.lineTo(gx + gw * 0.74, gy); g.lineTo(gx + gw * 0.5, gy + gh); g.lineTo(gx + gw * 0.38, gy + gh); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.1)';
      g.beginPath(); g.moveTo(gx + gw * 0.78, gy); g.lineTo(gx + gw * 0.82, gy); g.lineTo(gx + gw * 0.58, gy + gh); g.lineTo(gx + gw * 0.54, gy + gh); g.fill();
      g.restore();
      g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.roundRect(gx, gy, gw, gh, 24); g.stroke();
      // ---- người chơi hiện tại ----
      A.glass(g, 30, SAFE.contentTop - 6, W - 60, 82, { r: 30, a: 0.88, tint: '#3a0d4a', accent: '#ffd23f' });
      if (cur) {
        E.avatar(cur.user, 84, SAFE.contentTop + 35, 30, '#ffd23f');
        E.text(`Lượt của ${cur.user.name}`, 128, SAFE.contentTop + 35, { size: 34, align: 'left', stroke: 0, weight: 800, maxWidth: 520 });
        if (cur.phase === 'aim') { A.gem(g, W - 380, SAFE.contentTop + 12, 140, 46, '#ff3d8a', { depth: 4 }); E.text(`🎯 ${Math.ceil(cur.t)}s`, W - 310, SAFE.contentTop + 35, { size: 28, weight: 800, stroke: 3 }); }
      } else E.text('🎁 Tặng quà để bắt đầu lượt gắp!', W / 2 - 60, SAFE.contentTop + 35, { size: 32, stroke: 0, weight: 800 });
      E.text(`⏳ ${queue.length} chờ`, W - 60, SAFE.contentTop + 35, { size: 28, align: 'right', stroke: 0, color: '#ffd23f', weight: 800 });
      if (hwNote) E.text(hwNote, W / 2, my + mh - 52, { size: 22, color: '#5a2a7a', stroke: 0, weight: 700 });
      // ---- kệ vinh danh ----
      A.glass(g, 30, 1196, W - 60, 226, { r: 30, a: 0.88, tint: '#3a0d4a', accent: '#ffd23f' });
      E.text(`🏆 KỆ VINH DANH · ${totalWins} lần gắp được`, W / 2, 1230, { size: 28, color: '#ffd23f', stroke: 0, weight: 800 });
      g.fillStyle = '#8a5a2b'; g.fillRect(60, 1316, W - 120, 10); g.fillRect(60, 1400, W - 120, 10);
      if (!shelf.length) E.text('Chưa ai gắp được – bạn sẽ là người đầu tiên? ✨', W / 2, 1330, { size: 26, stroke: 0, weight: 700, color: '#eee' });
      shelf.slice(0, 8).forEach((s, i) => {
        const x = 110 + (i % 4) * 235;
        const y = 1286 + Math.floor(i / 4) * 84;
        E.emoji(s.e, x, y, 58, Math.sin(t * 2 + i) * 0.06);
        E.text(s.name, x + 38, y + 4, { size: 21, align: 'left', stroke: 3, maxWidth: 170, weight: 800 });
      });
    },
  };
};
