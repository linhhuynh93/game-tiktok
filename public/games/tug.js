// 1. KÉO CO 2 PHE
import { W, H, Teams, rand, clamp, fmt, ease, A, SAFE } from '/core/engine.js';

const ROUND = 180; // giây

export default () => {
  const teams = new Teams([
    { name: 'ĐỎ', color: '#ff4d6d', dark: '#8a1030', emoji: '🔥', aliases: ['do', 'đỏ', 'red'] },
    { name: 'XANH', color: '#3fa9ff', dark: '#0d3f80', emoji: '🌊', aliases: ['xanh', 'blue'] },
  ]);
  let pos = 0; // -1 (đỏ thắng) .. 1 (xanh thắng)
  let target = 0;
  const GOAL = 2000; // tổng lực chênh lệch cần để thắng
  let time = ROUND;
  let phase = 'play'; // play | end
  let endT = 0;
  let winner = -1;
  let wins = [0, 0];
  let streak = { team: -1, n: 0 };
  const contrib = [new Map(), new Map()];
  const pullers = [[], []]; // người kéo hiển thị
  let jolt = 0;
  let hype = 0;
  let joltTeam = -1;

  function addPuller(ti, user) {
    const arr = pullers[ti];
    if (arr.find((p) => p.user.id === user.id)) return;
    arr.push({ user, bob: rand(0, 6) });
    if (arr.length > 10) arr.shift();
  }
  function pull(ti, amount, user, E) {
    if (phase !== 'play') return;
    // mỗi sự kiện tối đa dịch 45% quãng đường -> quà lớn vẫn kịch tính, không thắng ngay
    target = clamp(target + (ti === 0 ? -1 : 1) * Math.min(0.45, amount / GOAL), -1.05, 1.05);
    if (user && !user.isBot) {
      const m = contrib[ti];
      m.set(user.id, { user, v: (m.get(user.id)?.v || 0) + amount });
      E.addScore(user, amount);
    }
  }
  function newRound(E) {
    pos = 0; target = 0; time = ROUND; phase = 'play'; winner = -1;
    contrib[0].clear(); contrib[1].clear();
    E.banner('VÒNG MỚI!', 'Comment 1 = ĐỎ · 2 = XANH', { color: '#ffd23f' });
  }
  function finish(ti, E) {
    phase = 'end'; endT = 8; winner = ti;
    wins[ti]++;
    streak = streak.team === ti ? { team: ti, n: streak.n + 1 } : { team: ti, n: 1 };
    E.saveRound('tug_meta', { wins, streak });
    E.sfx.play('win');
    E.fireworks(8);
    E.banner(`${teams.defs[ti].emoji} ĐỘI ${teams.defs[ti].name} THẮNG!`, streak.n > 1 ? `Chuỗi ${streak.n} trận liên tiếp!` : 'Cảm ơn cả phòng!', { color: teams.defs[ti].color, big: true, life: 5 });
    E.tts.say(`Đội ${teams.defs[ti].name} chiến thắng`, { priority: true, mood: 'hype' });
  }

  return {
    title: '🪢 KÉO CO ĐỎ vs XANH',
    rules: ['Comment 1 vào đội ĐỎ 🔥 · Comment 2 vào đội XANH 🌊', '❤️ Thả tim = kéo 1 lực', '🌹 Quà = kéo mạnh · 🍩 Donut = GIẬT MẠNH', '➕ Follow = thêm 1 người kéo · 🔁 Share = +30 lực', 'Kéo dây qua vạch là THẮNG!'],
    guide: [{ e: '💬', k: 'Comment 1 / 2', v: 'Chọn đội' }, { e: '❤️', k: 'Thả tim', v: 'Kéo 1 lực' }, { e: '🌹', k: 'Quà nhỏ', v: 'Kéo mạnh' }, { e: '🍩', k: 'Donut', v: 'GIẬT MẠNH' }, { e: '➕', k: 'Follow', v: '+1 người kéo' }],
    atmos: { motes: { kind: 'dust', n: 30, a: 0.6 }, sun: { x: 120, y: 330, color: '#fff2c8', rays: 5, a: 0.07, angle: -0.35, glowA: 0.25 }, grade: { top: '#ffd9a8', bottom: '#2a3a80', a: 0.3 } },
    hud: { giftersY: 500 },
    async init(E) {
      const meta = await E.loadRound('tug_meta');
      if (meta) { wins = meta.wins || wins; streak = meta.streak || streak; }
    },
    onCommand(cmd, arg, E) { if (cmd === 'new-round') newRound(E); },
    onEvent(ev, E) {
      if (ev.type === 'comment') {
        const ti = teams.parse(ev.text);
        if (ti >= 0) {
          if (teams.join(ev.user, ti)) { addPuller(ti, ev.user); E.float(`${ev.user.name} → ${teams.defs[ti].name}`, ti === 0 ? 280 : 800, 1150, { color: teams.defs[ti].color, size: 34 }); }
          pull(ti, 2, ev.user, E);
        }
        return;
      }
      if (ev.type === 'join') return;
      const ti = teams.of(ev.user);
      hype = Math.min(1, hype + (ev.type === 'gift' ? 0.3 : 0.04));
      addPuller(ti, ev.user);
      if (ev.type === 'like') pull(ti, ev.count, ev.user, E);
      if (ev.type === 'follow') { pull(ti, 20, ev.user, E); }
      if (ev.type === 'share') pull(ti, 30, ev.user, E);
      if (ev.type === 'gift') {
        const amt = ev.gift.coins * ev.count * 10;
        pull(ti, amt, ev.user, E);
        const x = ti === 0 ? 260 : 820;
        E.float(`+${fmt(amt)} 💪`, x, 1080, { color: teams.defs[ti].color, size: 64 });
        joltTeam = ti;
        if (ev.gift.tier >= 3) { jolt = 1; E.shake(25); E.sfx.play('boom'); E.burst(W / 2 + pos * W * 0.35, 1225, { n: 60, colors: [teams.defs[ti].color, '#fff', '#ffd23f'] }); E.ring(W / 2 + pos * W * 0.35, 1225, { color: teams.defs[ti].color, r: 320 }); }
        else jolt = Math.max(jolt, 0.35);
      }
    },
    update(dt, E) {
      jolt = Math.max(0, jolt - dt * 2);
      hype = Math.max(0, hype - dt * 0.12);
      for (const arr of pullers) for (const p of arr) p.bob += dt * 6;
      if (phase === 'end') {
        endT -= dt;
        if (endT <= 0) newRound(E);
        return;
      }
      time -= dt;
      // phòng vắng: bot kéo nhẹ 2 bên để màn hình không đứng yên
      if (E.idleFor() > 4 && Math.random() < dt * 2) pull(Math.random() < 0.5 ? 0 : 1, rand(2, 8), E.botUser(), E);
      // lực cản + lò xo nhẹ về giữa để trận không kết thúc quá nhanh
      target -= target * 0.01 * dt; // trôi rất nhẹ về giữa
      pos = clamp(pos + (target - pos) * Math.min(1, dt * 3), -1, 1);
      if (pos <= -0.999) finish(0, E);
      else if (pos >= 0.999) finish(1, E);
      else if (time <= 0) finish(pos < 0 ? 0 : 1, E);
      if (time < 10 && Math.floor(time) !== Math.floor(time + dt)) E.sfx.play('tick');
    },
    draw(g, E) {
      const [TA, TB] = teams.defs;
      const t = E.t;
      const split = W / 2 + pos * W * 0.35;
      // ---- bầu trời 2 phe, ranh giới chạy theo dây ----
      g.save(); g.beginPath(); g.rect(0, 0, split, H); g.clip();
      A.background(g, ['#2a0718', '#6e1533', '#ff7a4d', '#ffb36b']);
      g.restore();
      g.save(); g.beginPath(); g.rect(split, 0, W - split, H); g.clip();
      A.background(g, ['#06102e', '#123a7a', '#3fa9ff', '#9fe0ff']);
      g.restore();
      A.stars(g, t, { n: 60, seed: 4, y0: 0, y1: 520, size: 3 });
      A.glow(g, '#fff', split, 640, 260, 0.25);
      // đèn sân vận động
      for (const lx of [90, W - 90]) {
        g.fillStyle = '#20182e'; g.fillRect(lx - 8, 520, 16, 200);
        g.fillStyle = '#3a3050'; g.beginPath(); g.roundRect(lx - 60, 500, 120, 40, 10); g.fill();
        for (let k = 0; k < 4; k++) A.glow(g, '#fff6d0', lx - 45 + k * 30, 518, 90, 0.9);
        const cone = g.createLinearGradient(0, 520, 0, 1100);
        cone.addColorStop(0, 'rgba(255,246,208,0.18)'); cone.addColorStop(1, 'rgba(255,246,208,0)');
        g.fillStyle = cone;
        g.beginPath(); g.moveTo(lx - 50, 530); g.lineTo(lx + 50, 530); g.lineTo(W / 2 + (lx < W / 2 ? 120 : -120), 1150); g.lineTo(W / 2 + (lx < W / 2 ? -260 : 260), 1150); g.closePath(); g.fill();
      }
      // ---- khán đài + đám đông cổ vũ ----
      const sg = g.createLinearGradient(0, 640, 0, 900);
      sg.addColorStop(0, '#261c3c'); sg.addColorStop(1, '#3a2c58');
      g.fillStyle = sg; g.fillRect(0, 650, W, 260);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      for (let r = 0; r < 3; r++) g.fillRect(0, 700 + r * 80, W, 6);
      const cheer = hype > 0.25 || phase === 'end';
      for (let row = 0; row < 3; row++) {
        const rs = [0.78, 0.9, 1.04][row];
        for (let i = 0; i < 16; i++) {
          const x = 20 + i * 70 + (row % 2 ? 35 : 0);
          const side = x < split ? 0 : 1;
          const base = teams.defs[side].color;
          const col = A.mix(base, ['#ffffff', '#000000', '#ffd23f'][(i + row) % 3], [0.25, 0.2, 0.25][(i + row) % 3]);
          if (row < 2) g.globalAlpha = 0.75 + row * 0.12;
          A.chibi(g, x, 715 + row * 72, 62 * rs, { color: A.mix(col, '#2a1f45', (2 - row) * 0.15), t, seed: i * 3 + row * 7, pose: cheer ? 'cheer' : 'idle', face: cheer ? 'grin' : 'happy', shadow: false, hat: (i + row) % 4 === 0 ? 'cap' : 'none', hatColor: base, front: true });
          g.globalAlpha = 1;
        }
      }
      // bảng quảng cáo
      for (let i = 0; i < 6; i++) {
        const x = i * 180; const side = x + 90 < split ? 0 : 1;
        const gr = g.createLinearGradient(0, 880, 0, 940);
        gr.addColorStop(0, A.light(teams.defs[side].color, 0.15)); gr.addColorStop(1, A.dark(teams.defs[side].color, 0.3));
        g.fillStyle = gr; g.fillRect(x + 3, 880, 174, 60);
        E.text(`${teams.defs[side].emoji} ${teams.defs[side].name}`, x + 90, 910, { size: 30, weight: 800, stroke: 0 });
      }
      // ---- sân cỏ phối cảnh (sọc cắt cỏ hội tụ về điểm tụ) ----
      const field = A.cached('tug_field3d', W, H - 940, (cg) => {
        const VY = 560 - 940; const BH = H - 940;
        const gr = cg.createLinearGradient(0, 0, 0, BH);
        gr.addColorStop(0, '#2f8a3c'); gr.addColorStop(1, '#3fae4c');
        cg.fillStyle = gr; cg.fillRect(0, 0, W, BH);
        const xAt = (xb, y) => 540 + (xb - 540) * (y - VY) / (BH - VY);
        for (let i = -12; i < 18; i++) {
          if (i % 2) continue;
          const x0 = 540 + i * 220; const x1 = x0 + 220;
          cg.fillStyle = 'rgba(255,255,255,0.07)';
          cg.beginPath(); cg.moveTo(xAt(x0, 0), 0); cg.lineTo(xAt(x1, 0), 0); cg.lineTo(x1, BH); cg.lineTo(x0, BH); cg.closePath(); cg.fill();
        }
        // vạch ngang theo khoảng cách phối cảnh
        for (let z = 1; z < 9; z++) { const y = VY + (BH - VY) / (1 + (8 - z) * 0.45); if (y < 0) continue; cg.fillStyle = 'rgba(0,40,0,0.12)'; cg.fillRect(0, y, W, 2 + z * 0.6); }
        // vạch giữa sân + biên
        cg.strokeStyle = 'rgba(255,255,255,0.55)'; cg.lineWidth = 6;
        cg.beginPath(); cg.moveTo(xAt(540, 0), 0); cg.lineTo(540, BH); cg.stroke();
        for (const xb of [-500, 1580]) { cg.lineWidth = 8; cg.beginPath(); cg.moveTo(xAt(xb, 0), 0); cg.lineTo(xb, BH); cg.stroke(); }
        for (let i = 0; i < 900; i++) { const y = Math.random() * BH; const k = (y - VY) / (BH - VY); cg.fillStyle = `rgba(20,80,30,${Math.random() * 0.4})`; cg.fillRect(Math.random() * W, y, 3 * k, 12 * k); }
        // tối dần về phía xa (phối cảnh không khí)
        const fog = cg.createLinearGradient(0, 0, 0, 220); fog.addColorStop(0, 'rgba(10,20,40,0.45)'); fog.addColorStop(1, 'rgba(10,20,40,0)');
        cg.fillStyle = fog; cg.fillRect(0, 0, W, 220);
      });
      g.drawImage(field, 0, 940);
      // hố bùn giữa sân
      const mud = g.createRadialGradient(W / 2, 1290, 10, W / 2, 1290, 170);
      mud.addColorStop(0, '#5b3a1e'); mud.addColorStop(0.8, '#7a5230'); mud.addColorStop(1, 'rgba(122,82,48,0)');
      g.fillStyle = mud; g.beginPath(); g.ellipse(W / 2, 1290, 170, 38, 0, 0, Math.PI * 2); g.fill();
      // cột cờ đích của mỗi đội
      for (let ti = 0; ti < 2; ti++) {
        const x = W / 2 + (ti === 0 ? -1 : 1) * W * 0.35;
        g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x - 3, 1290, 6, 260);
        g.fillStyle = '#eee'; g.fillRect(x - 5, 1010, 10, 290);
        const wave = Math.sin(t * 5 + ti) * 10;
        g.fillStyle = teams.defs[ti].color;
        g.beginPath(); g.moveTo(x + 5, 1015); g.quadraticCurveTo(x + 60, 1030 + wave, x + 110 * (ti ? 1 : 1), 1045); g.lineTo(x + 5, 1080); g.closePath(); g.fill();
        E.text('ĐÍCH', x + 45, 1047, { size: 20, weight: 800, stroke: 0 });
      }
      // ---- dây thừng ----
      const ropeY = 1228 + jolt * Math.sin(t * 60) * 12;
      const sag = 18;
      const ropePath = () => { g.beginPath(); g.moveTo(-20, ropeY); g.quadraticCurveTo(split, ropeY + sag, W + 20, ropeY); };
      g.lineCap = 'round';
      g.save(); g.translate(0, 74); g.globalAlpha = 0.25; ropePath(); g.strokeStyle = '#000'; g.lineWidth = 22; g.stroke(); g.restore();
      ropePath(); g.strokeStyle = '#4a2e12'; g.lineWidth = 26; g.stroke();
      ropePath(); g.strokeStyle = '#c99a55'; g.lineWidth = 19; g.stroke();
      ropePath(); g.strokeStyle = '#e8c48a'; g.lineWidth = 6; g.setLineDash([10, 16]); g.lineDashOffset = -split * 0.3; g.stroke(); g.setLineDash([]);
      // dải băng đánh dấu giữa dây
      A.glow(g, '#ffd23f', split, ropeY + sag / 2, 220, 0.6 + jolt * 0.6);
      g.fillStyle = '#ff2a55';
      g.beginPath(); g.moveTo(split - 8, ropeY); g.lineTo(split + 8, ropeY); g.lineTo(split + 18 + Math.sin(t * 8) * 4, ropeY + 90); g.lineTo(split, ropeY + 76); g.lineTo(split - 18 + Math.sin(t * 8) * 4, ropeY + 90); g.closePath(); g.fill();
      E.emoji('🎀', split, ropeY + 6, 74);
      // ---- người kéo (chibi đeo băng đô màu đội) ----
      for (let ti = 0; ti < 2; ti++) {
        const arr = pullers[ti];
        const dir = ti === 0 ? -1 : 1;
        const won = phase === 'end' && winner === ti;
        const lost = phase === 'end' && winner !== ti;
        for (const i of [5, 3, 1, 4, 2, 0]) {
          const p = arr[arr.length - 1 - i];
          const x = split + dir * (130 + i * 108);
          const back = i % 2 === 1; const py = back ? 1282 : 1306; const ps = back ? 0.9 : 1;
          if (x < -60 || x > W + 60) continue;
          if (!p) {
            if (i > 2) continue;
            g.globalAlpha = 0.35;
            A.chibi(g, x, py, 104 * ps, { color: '#8a8aa0', t, seed: i, pose: 'idle', face: 'happy', hat: 'band', hatColor: teams.defs[ti].color, flip: ti === 1 });
            g.globalAlpha = 1;
            E.text('?', x, 1215, { size: 40, weight: 800 });
            continue;
          }
          const pow = joltTeam === ti && jolt > 0.1;
          const r = A.chibi(g, x, py, 112 * ps, {
            color: A.colorOf(p.user.id), t, seed: i * 1.7 + ti,
            pose: won ? 'cheer' : lost ? 'idle' : 'pull',
            face: won ? 'grin' : lost ? 'sad' : pow ? 'grin' : 'determined',
            hat: 'band', hatColor: teams.defs[ti].color, flip: ti === 1,
            rot: won || lost ? 0 : dir * (0.16 + (pow ? 0.12 : 0)),
          });
          E.avatar(p.user, x, r.headY - 34, 26, teams.defs[ti].color);
          A.nameTag(g, p.user.name.replace(/^Demo·/, ''), x, py + 30, { size: 22, maxWidth: 100, bg: A.alpha(A.dark(teams.defs[ti].color, 0.4), 0.85) });
        }
      }
      // ---- top đóng góp mỗi đội ----
      for (let ti = 0; ti < 2; ti++) {
        const top = [...contrib[ti].values()].sort((a, b) => b.v - a.v).slice(0, 3);
        const x = ti === 0 ? 30 : W / 2 + 10;
        A.glass(g, x, 1356, W / 2 - 40, 56, { r: 28, tint: teams.defs[ti].dark, a: 0.8, accent: teams.defs[ti].color, lw: 2, shadow: false });
        E.text(top.length ? `💪 ${top.map((c) => c.user.name).join(', ')}` : `Đội ${teams.defs[ti].name} đang chờ bạn!`, x + 22, 1384, { size: 24, align: 'left', color: '#fff', maxWidth: W / 2 - 84, stroke: 0, weight: 700 });
      }
      // ---- bảng tỉ số ----
      A.glass(g, 30, 234, W - 60, 180, { r: 36, tint: '#160c2e', a: 0.82, accent: '#ffd23f', lw: 3 });
      for (let ti = 0; ti < 2; ti++) {
        const d = teams.defs[ti];
        const bx = ti === 0 ? 120 : W - 120;
        A.glow(g, d.color, bx, 324, 220, 0.5 + (joltTeam === ti ? jolt : 0));
        const bg = g.createRadialGradient(bx - 20, 300, 10, bx, 324, 62);
        bg.addColorStop(0, A.light(d.color, 0.4)); bg.addColorStop(1, A.dark(d.color, 0.25));
        g.fillStyle = bg; g.beginPath(); g.arc(bx, 324, 60, 0, Math.PI * 2); g.fill();
        g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke();
        E.emoji(d.emoji, bx, 324, 66);
        const nx = ti === 0 ? 200 : W - 200;
        A.fancyText(g, d.name, nx, 296, { size: 54, colors: [A.light(d.color, 0.6), d.color], align: ti === 0 ? 'left' : 'right' });
        E.text(`👥 ${teams.counts[ti]} người`, nx, 362, { size: 28, align: ti === 0 ? 'left' : 'right', weight: 700, stroke: 0, color: '#e6e0ff' });
        A.fancyText(g, String(wins[ti]), ti === 0 ? W / 2 - 150 : W / 2 + 150, 318, { size: 84, colors: ['#ffffff', A.light(d.color, 0.3)] });
      }
      // đồng hồ
      const tl = Math.max(0, time) / ROUND;
      g.fillStyle = '#0d0820'; g.beginPath(); g.arc(W / 2, 318, 66, 0, Math.PI * 2); g.fill();
      g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(W / 2, 318, 58, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = time < 15 ? '#ff4d6d' : '#ffd23f'; g.lineCap = 'round';
      g.beginPath(); g.arc(W / 2, 318, 58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tl); g.stroke();
      A.fancyText(g, String(Math.max(0, Math.ceil(time))), W / 2, 312, { size: 52, colors: ['#fff', time < 15 ? '#ffb3c0' : '#ffe9a8'], scale: time < 10 ? 1 + Math.abs(Math.sin(t * 6)) * 0.12 : 1 });
      E.text('giây', W / 2, 352, { size: 20, weight: 700, stroke: 0, color: '#bbb' });
      if (streak.n > 1) E.text(`🔥 ${teams.defs[streak.team].name} thắng ${streak.n} trận liên tiếp`, W / 2, 398, { size: 22, color: '#ffd23f', stroke: 0, weight: 700 });
      // ---- thanh lực ----
      const bx = 40; const bw = W - 80; const by = 432; const bh = 44;
      const sx = bx + bw * (pos + 1) / 2;
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.roundRect(bx - 4, by - 4, bw + 8, bh + 8, 26); g.fill();
      g.save(); g.beginPath(); g.roundRect(bx, by, bw, bh, 22); g.clip();
      const la = g.createLinearGradient(0, by, 0, by + bh); la.addColorStop(0, A.light(TA.color, 0.3)); la.addColorStop(1, A.dark(TA.color, 0.2));
      g.fillStyle = la; g.fillRect(bx, by, sx - bx, bh);
      const lb = g.createLinearGradient(0, by, 0, by + bh); lb.addColorStop(0, A.light(TB.color, 0.3)); lb.addColorStop(1, A.dark(TB.color, 0.2));
      g.fillStyle = lb; g.fillRect(sx, by, bx + bw - sx, bh);
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(bx, by + 3, bw, 10);
      g.restore();
      E.text('◀ ĐỎ thắng', bx + 20, by + bh / 2, { size: 24, align: 'left', weight: 800, stroke: 4 });
      E.text('XANH thắng ▶', bx + bw - 20, by + bh / 2, { size: 24, align: 'right', weight: 800, stroke: 4 });
      A.glow(g, '#fff', sx, by + bh / 2, 140, 0.8);
      E.emoji('🎀', sx, by + bh / 2, 64, Math.sin(t * 4) * 0.15);
      // ---- kết thúc trận ----
      if (phase === 'end') {
        const k = ease((8 - endT) / 0.6);
        const wx = winner === 0 ? W * 0.28 : W * 0.72;
        A.rays(g, wx, 1000, t, { color: teams.defs[winner].color, n: 14, len: 520, alpha: 0.35 });
        A.glow(g, '#ffd23f', wx, 1000, 360 * k, 0.8);
        E.emoji('🏆', wx, 1000 + Math.sin(t * 3) * 12, 200 * k);
      }
    },
  };
};
