// 5. THẢ BÓNG PLINKO (điểm ảo, KHÔNG đổi thưởng)
import { W, H, rand, fmt, clamp, A, D, SAFE } from '/core/engine.js';

const MULTS = [50, 10, 3, 1, 0.5, 0.2, 0.5, 1, 3, 10, 50];
const COLORS = ['#ff3d5a', '#ff7a3d', '#ffb23d', '#ffe03d', '#9be36b', '#5ee6ff', '#9be36b', '#ffe03d', '#ffb23d', '#ff7a3d', '#ff3d5a'];
const BALL_R = 20;
const TOP = 470;
const ROWS = 12;
const SLOT_Y = 1290;

export default () => {
  const { Engine: ME, Bodies, Composite, Body } = window.Matter;
  let eng;
  const balls = [];
  const queue = [];
  let dropT = 0;
  let likeAcc = 0;
  let botT = 6;
  const slotFlash = MULTS.map(() => 0);
  const lastHits = [];
  let slotW;

  function build() {
    eng = ME.create({ gravity: { y: 1 } });
    const parts = [];
    const gap = 72;
    for (let r = 0; r < ROWS; r++) {
      const n = r + 3;
      const y = TOP + 80 + r * 64;
      const x0 = W / 2 - ((n - 1) * gap) / 2;
      for (let i = 0; i < n; i++) parts.push(Bodies.circle(x0 + i * gap, y, 9, { isStatic: true, restitution: 0.35, label: 'peg' }));
    }
    slotW = W / MULTS.length;
    for (let i = 0; i <= MULTS.length; i++) parts.push(Bodies.rectangle(i * slotW, SLOT_Y + 60, 8, 140, { isStatic: true, label: 'div' }));
    parts.push(Bodies.rectangle(W / 2, SLOT_Y + 140, W, 20, { isStatic: true, label: 'floor', isSensor: true }));
    parts.push(Bodies.rectangle(-10, H / 2, 20, H, { isStatic: true }));
    parts.push(Bodies.rectangle(W + 10, H / 2, 20, H, { isStatic: true }));
    Composite.add(eng.world, parts);
    eng.pegs = parts.filter((p) => p.label === 'peg');
  }

  function drop(user, E, big = false) {
    const b = Bodies.circle(W / 2 + rand(-30, 30), TOP, big ? BALL_R * 1.4 : BALL_R, { restitution: 0.35, friction: 0.001, frictionAir: 0.02, density: 0.003, collisionFilter: { group: -1 } });
    b.user = user;
    b.big = big;
    // ô đích bốc theo phân phối nhị thức (10 lần tung đồng xu) -> ô biên rất hiếm, như Plinko thật
    let k = 0;
    for (let i = 0; i < MULTS.length - 1; i++) if (Math.random() < 0.5) k++;
    b.targetX = (k + 0.5) * (W / MULTS.length);
    b.age = 0;
    Composite.add(eng.world, b);
    balls.push(b);
    E.preloadAvatar(user);
  }

  function settle(b, E) {
    const i = Math.max(0, Math.min(MULTS.length - 1, Math.floor(b.position.x / slotW)));
    const m = MULTS[i] * (b.big ? 2 : 1);
    const pts = Math.round(m * 100);
    slotFlash[i] = 1;
    if (!b.user.isBot) E.addScore(b.user, pts);
    lastHits.unshift({ name: b.user.name, m });
    if (lastHits.length > 5) lastHits.pop();
    E.float(`×${m}`, (i + 0.5) * slotW, SLOT_Y - 30, { color: COLORS[i], size: m >= 10 ? 60 : 40 });
    if (MULTS[i] >= 50) {
      E.banner(`🌟 ${b.user.name} vào Ô VÀNG ×${m}!`, `+${fmt(pts)} điểm`, { color: '#ffd23f', big: true });
      E.fireworks(6);
      E.sfx.play('fanfare');
      E.tts.say(`${b.user.name} rơi vào ô vàng`, { priority: true, mood: 'hype' });
    } else E.sfx.play(m >= 3 ? 'coin' : 'pop');
    Composite.remove(eng.world, b);
  }

  return {
    title: '🎯 THẢ BÓNG PLINKO',
    rules: ['🎁 Mỗi món quà = 1 quả bóng mang ảnh của bạn', '❤️ Mỗi 100 tim = 1 quả bóng', '➕ Follow / 🔁 Share = 1 quả bóng', 'Rơi vào ô ×50 = Ô VÀNG! (điểm vui, không đổi thưởng)', '🏆 Bảng xếp hạng tuần chốt vào Chủ nhật'],
    guide: [{ e: '🎁', k: 'Mỗi món quà', v: '1 quả bóng' }, { e: '❤️', k: '100 tim', v: '1 quả bóng' }, { e: '➕', k: 'Follow / Share', v: '1 quả bóng' }, { e: '🌟', k: 'Rơi ô ×50', v: 'Ô VÀNG!' }],
    atmos: { motes: { kind: 'sparkle', n: 26, a: 0.55 }, grade: { top: '#ffd0f0', bottom: '#201050', a: 0.25 } },
    hud: { gifters: false },
    init() { build(); },
    onEvent(ev, E) {
      if (ev.type === 'gift') {
        const n = Math.min(30, ev.count * (ev.gift.tier >= 3 ? 5 : ev.gift.tier === 2 ? 2 : 1));
        for (let i = 0; i < n; i++) queue.push({ user: ev.user, big: ev.gift.tier >= 3 });
      } else if (ev.type === 'like') {
        likeAcc += ev.count;
        while (likeAcc >= 100) { likeAcc -= 100; queue.push({ user: ev.user }); }
      } else if (ev.type === 'follow' || ev.type === 'share') queue.push({ user: ev.user });
      if (queue.length > 120) queue.splice(0, queue.length - 120);
    },
    update(dt, E) {
      dropT -= dt;
      if (queue.length && dropT <= 0 && balls.length < 60) {
        const q = queue.shift();
        drop(q.user, E, q.big);
        dropT = queue.length > 20 ? 0.08 : 0.25;
      }
      botT -= dt;
      if (botT <= 0) { botT = E.idleFor() > 5 ? 5 : 12; if (!queue.length) drop(E.botUser(), E); }
      ME.update(eng, Math.min(dt, 1 / 30) * 1000);
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.age += dt;
        for (const p of eng.pegs) if (Math.abs(p.position.x - b.position.x) < 30 && Math.abs(p.position.y - b.position.y) < 30) p.flash = 1;
        b.trail = b.trail || [];
        b.trail.push([b.position.x, b.position.y]);
        if (b.trail.length > 7) b.trail.shift();
        // lái nhẹ về ô đích, càng xuống thấp lái càng mạnh (nhìn vẫn như nảy tự nhiên)
        const depth = clamp((b.position.y - TOP) / (SLOT_Y - TOP), 0, 1);
        const pull = (b.targetX - b.position.x) * 0.004 * depth * depth;
        Body.setVelocity(b, { x: clamp(b.velocity.x + pull, -9, 9), y: b.velocity.y });
        if (b.position.y > SLOT_Y + 40 || b.age > 25) { if (b.age <= 25) settle(b, E); else Composite.remove(eng.world, b); balls.splice(i, 1); }
      }
      for (let i = 0; i < slotFlash.length; i++) slotFlash[i] = Math.max(0, slotFlash[i] - dt * 2);
      for (const p of eng.pegs) if (p.flash) p.flash = Math.max(0, p.flash - dt * 3);
    },
    draw(g, E) {
      const t = E.t;
      A.background(g, ['#12052e', '#2a0b52', '#3d0f5c', '#12052e']);
      A.bokeh(g, t, { n: 14, colors: ['#ff5ea8', '#5ee6ff', '#ffd23f'], seed: 21, size: 160, a: 0.18 });
      // khung kim tự tháp chứa đinh
      const lastY = TOP + 80 + (ROWS - 1) * 64;
      g.save();
      g.beginPath();
      g.moveTo(W / 2 - 130, TOP + 30); g.lineTo(W / 2 + 130, TOP + 30); g.lineTo(W - 20, lastY + 50); g.lineTo(20, lastY + 50); g.closePath();
      const pg = g.createLinearGradient(0, TOP, 0, lastY);
      pg.addColorStop(0, 'rgba(120,80,255,0.18)'); pg.addColorStop(1, 'rgba(255,80,200,0.14)');
      g.fillStyle = pg; g.fill();
      g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.18)'; g.stroke();
      g.restore();
      // đinh neon
      for (const p of eng.pegs) {
        const f = p.flash || 0;
        const { x, y } = p.position;
        // đinh trụ kim loại cắm vào bảng: bóng đổ + trụ + đầu sáng
        A.contactShadow(g, x + 8, y + 10, 30, 14, 0.5);
        if (f > 0) A.glow(g, '#ffd23f', x, y, 60 + f * 50, 0.4 + f * 0.6);
        D.cylinder(g, x, y + 5, 9, 4, 10, f > 0 ? '#ffd23f' : '#a993ff', { top: f > 0 ? '#fff6c0' : '#efe8ff' });
      }
      // ống thả bóng
      A.gem(g, W / 2 - 110, TOP - 104, 220, 76, '#7a4dff', { depth: 8 });
      A.fancyText(g, `⏳ ${queue.length}`, W / 2, TOP - 68, { size: 40, colors: ['#fff', '#e0d4ff'], strokeColor: '#2a1060', stroke: 7, shadow: false });
      E.text('bóng đang chờ', W / 2, TOP - 14, { size: 22, weight: 700, color: '#cdbbff', stroke: 0 });
      // ô điểm
      MULTS.forEach((m, i) => {
        const x = i * slotW;
        const f = slotFlash[i];
        const y = SLOT_Y + 12 - f * 18;
        if (f > 0) A.glow(g, COLORS[i], x + slotW / 2, y + 40, 220, f);
        A.gem(g, x + 5, y, slotW - 10, 96, COLORS[i], { r: 18, depth: 8 });
        A.fancyText(g, `×${m}`, x + slotW / 2, y + 48, { size: m >= 10 ? 36 : 32, colors: ['#ffffff', '#fff3d0'], strokeColor: A.dark(COLORS[i], 0.55), stroke: 6, shadow: false, maxWidth: slotW - 14 });
      });
      g.fillStyle = 'rgba(255,255,255,0.2)';
      for (let i = 0; i <= MULTS.length; i++) g.fillRect(i * slotW - 3, SLOT_Y - 6, 6, 18);
      // bóng mang ảnh đại diện
      for (const b of balls) {
        const r = b.circleRadius;
        (b.trail || []).forEach(([tx, ty], i) => { g.globalAlpha = (i / 7) * 0.3; g.fillStyle = b.big ? '#ffd23f' : '#ffffff'; g.beginPath(); g.arc(tx, ty, r * (0.4 + i / 14), 0, Math.PI * 2); g.fill(); });
        g.globalAlpha = 1;
        A.contactShadow(g, b.position.x + r * 0.5, b.position.y + r * 0.7, r * 2.4, r, 0.5);
        if (b.big) A.glow(g, '#ffd23f', b.position.x, b.position.y, r * 5, 0.8);
        E.avatar(b.user, b.position.x, b.position.y, r, b.big ? '#ffd23f' : '#ffffff');
        // lớp cầu thuỷ tinh: tối mép, sáng đỉnh -> trông như viên bi 3D
        const sg = g.createRadialGradient(b.position.x - r * 0.35, b.position.y - r * 0.4, r * 0.05, b.position.x, b.position.y, r * 1.05);
        sg.addColorStop(0, 'rgba(255,255,255,0.8)'); sg.addColorStop(0.3, 'rgba(255,255,255,0.1)'); sg.addColorStop(0.8, 'rgba(0,0,30,0.1)'); sg.addColorStop(1, 'rgba(0,0,30,0.45)');
        g.fillStyle = sg; g.beginPath(); g.arc(b.position.x, b.position.y, r, 0, Math.PI * 2); g.fill();
      }
      // bảng xếp hạng
      const sess = E.topSession('score', 3);
      const week = E.topWeekly(3);
      const box = (x, title, rows, accent) => {
        const w = W / 2 - 40;
        A.glass(g, x, SAFE.contentTop + 6, w, 160, { r: 24, a: 0.8, accent, lw: 2 });
        E.text(title, x + w / 2, SAFE.contentTop + 34, { size: 24, color: accent, stroke: 0, weight: 800 });
        if (!rows.length) E.text('Chưa có ai – thả bóng nào!', x + w / 2, SAFE.contentTop + 96, { size: 22, stroke: 0, color: '#bbb', weight: 700 });
        rows.forEach((r, i) => {
          const y = SAFE.contentTop + 72 + i * 36;
          E.emoji(['🥇', '🥈', '🥉'][i], x + 30, y, 28);
          E.text(r.name, x + 52, y, { size: 22, align: 'left', stroke: 0, maxWidth: w - 150, weight: 700 });
          E.text(fmt(r.score ?? r.pts), x + w - 18, y, { size: 22, align: 'right', stroke: 0, color: '#ffe680', weight: 800 });
        });
      };
      box(28, '🔥 HÔM NAY', sess, '#ff9a3d');
      box(W / 2 + 12, '🏆 TUẦN NÀY', week, '#ffd23f');
    },
  };
};
