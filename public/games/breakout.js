// 7. PHÁ KHỐI BÍ ẨN – đập vỡ tường để lộ bức tranh
import { W, H, rand, pick, clamp, hashColor, A, D, SAFE } from '/core/engine.js';

const SCENES = [
  { emoji: ['🐱', '🧶', '🌸'], caption: 'Mèo con chơi len', bg: ['#ffb3c7', '#ffe0ea'] },
  { emoji: ['🌅', '⛵', '🐬'], caption: 'Hoàng hôn trên biển', bg: ['#ff8a5c', '#5cc3ff'] },
  { emoji: ['🐼', '🎋', '🍙'], caption: 'Gấu trúc ăn trưa', bg: ['#b8f5b0', '#e8ffe5'] },
  { emoji: ['🏯', '🌕', '🏮'], caption: 'Đêm trăng phố cổ', bg: ['#2b2f6b', '#f0c36b'] },
  { emoji: ['🦄', '🌈', '✨'], caption: 'Kỳ lân cầu vồng', bg: ['#c9a0ff', '#ffe08a'] },
  { emoji: ['🐉', '🧧', '🎆'], caption: 'Rồng vàng chúc Tết', bg: ['#c4161c', '#ffd23f'] },
];
const COLS = 12;
const ROWS = 13;
const BW = W / COLS;
const BH = 52;
const TOPY = 360;
const PADDLE_Y = 1330;

export default () => {
  let bricks, balls, rockets, paddle, chapter, scene, phase, phaseT, likeAcc, botT, credits;

  function newWall() {
    scene = SCENES[(chapter - 1) % SCENES.length];
    bricks = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) bricks.push({ x: c * BW, y: TOPY + r * BH, hp: r < 3 ? 2 : 1, color: ['#ff5e7e', '#ff9a3d', '#ffd23f', '#7bd389', '#4fd1c5', '#5ec8ff', '#a98bff', '#ff7eb6'][(r + chapter) % 8] });
    balls = []; rockets = [];
    phase = 'play';
    credits = new Map();
  }

  function addBall(user) {
    if (balls.length >= 50) return;
    const a = rand(-2.4, -0.7);
    balls.push({ x: paddle.x, y: PADDLE_Y - 30, trail: [], vx: Math.cos(a) * 650, vy: Math.sin(a) * 650, user, life: 30 });
  }
  function hitBrick(b, user, E) {
    b.hp--;
    if (b.hp <= 0) {
      E.burst(b.x + BW / 2, b.y + BH / 2, { n: 6, colors: [b.color], speed: 250, life: 0.6 });
      if (user && !user.isBot) { credits.set(user.id, { user, n: (credits.get(user.id)?.n || 0) + 1 }); E.addScore(user, 1); }
      E.sfx.play('pop');
    }
  }
  function explode(x, y, radius, user, E) {
    for (const b of bricks) if (b.hp > 0 && Math.hypot(b.x + BW / 2 - x, b.y + BH / 2 - y) < radius) { b.hp = 1; hitBrick(b, user, E); }
    E.burst(x, y, { n: 50, colors: ['#ff8c00', '#ffd23f', '#fff'], speed: 700 });
    E.shake(16);
    E.sfx.play('boom');
  }

  chapter = 1;
  paddle = { x: W / 2 };
  likeAcc = 0;
  botT = 3;
  newWall();

  return {
    title: '🧱 PHÁ KHỐI BÍ ẨN',
    rules: ['❤️ Mỗi 20 tim = bắn 1 quả bóng', '🎁 Quà = phóng TÊN LỬA phá cả mảng tường', 'Phá hết tường để xem bức tranh bí mật!', '➕ Follow = 3 quả bóng'],
    guide: [{ e: '❤️', k: '20 tim', v: '1 quả bóng' }, { e: '🎁', k: 'Quà', v: 'TÊN LỬA' }, { e: '➕', k: 'Follow', v: '3 quả bóng' }, { e: '🖼️', k: 'Phá hết tường', v: 'Lộ tranh bí mật' }],
    atmos: { motes: { kind: 'sparkle', n: 24, a: 0.5 }, grade: { top: '#c8e0ff', bottom: '#1a0a40', a: 0.25 } },
    hud: { gifters: false },
    debug: () => ({ balls, paddle }), // dùng khi kiểm thử
    async init(E) { const m = await E.load('breakout_meta'); if (m?.chapter) { chapter = m.chapter; newWall(); } },
    onCommand(cmd, a, E) { if (cmd === 'new-round') { chapter++; newWall(); } },
    onEvent(ev, E) {
      if (phase !== 'play') return;
      if (ev.type === 'like') { likeAcc += ev.count; while (likeAcc >= 20) { likeAcc -= 20; addBall(ev.user); } }
      if (ev.type === 'follow') for (let i = 0; i < 3; i++) addBall(ev.user);
      if (ev.type === 'share') addBall(ev.user);
      if (ev.type === 'gift') {
        const t = ev.gift.tier;
        const n = Math.min(8, ev.count);
        for (let i = 0; i < n; i++) {
          const alive = bricks.filter((b) => b.hp > 0);
          const target = alive.length ? pick(alive) : { x: W / 2, y: 600 };
          rockets.push({ x: rand(200, W - 200), y: PADDLE_Y + 40, tx: target.x + BW / 2, ty: target.y + BH / 2, t: 0, r: 90 + t * 60, user: ev.user });
        }
      }
    },
    update(dt, E) {
      if (phase === 'reveal') {
        phaseT -= dt;
        if (phaseT <= 0) { chapter++; E.save('breakout_meta', { chapter }); newWall(); }
        return;
      }
      botT -= dt;
      if (botT <= 0) { botT = E.idleFor() > 4 ? 2.5 : 8; if (balls.length < 3) addBall(E.botUser()); }
      // bệ đỡ tự chạy theo bóng thấp nhất
      const low = balls.filter((b) => b.vy > 0).sort((a, b) => b.y - a.y)[0];
      // đỡ lệch tâm một khoảng ngẫu nhiên (mỗi lần bật chọn lại) để bóng văng nhiều góc, không dính một đường
      if (low && low.aim == null) low.aim = rand(-0.75, 0.75) * 100;
      const tx = low ? low.x - low.aim : W / 2;
      const px0 = paddle.x;
      paddle.x = clamp(paddle.x + clamp(tx - paddle.x, -900 * dt, 900 * dt), 110, W - 110);
      paddle.vx = dt > 0 ? (paddle.x - px0) / dt : 0;
      for (const b of balls) {
        b.life -= dt;
        const steps = 3;
        for (let s = 0; s < steps; s++) {
          const sdt = dt / steps;
          b.x += b.vx * sdt; b.y += b.vy * sdt;
          if (b.x < 14 || b.x > W - 14) { b.vx *= -1; b.x = clamp(b.x, 14, W - 14); }
          if (b.y < TOPY - 110) { b.vy = Math.abs(b.vy); }
          if (b.vy > 0 && b.y > PADDLE_Y - 14 && b.y < PADDLE_Y + 16 && Math.abs(b.x - paddle.x) < 110) {
            // phản xạ theo góc tới (góc tới = góc phản xạ), rồi bẻ thêm theo chỗ chạm trên thanh
            // (chạm mép văng chéo mạnh, chạm giữa giữ gần nguyên góc) và theo hướng thanh đang chạy
            const off = clamp((b.x - paddle.x) / 110, -1, 1);
            const sp = Math.hypot(b.vx, b.vy);
            let vx = b.vx + off * sp * 0.6 + (paddle.vx || 0) * 0.25;
            let vy = -Math.abs(b.vy);
            let ang = Math.atan2(vy, vx); // trong khoảng (-π, 0): đi lên
            // không quá ngang (tối thiểu 22° so với phương ngang) và không thẳng đứng tuyệt đối (lệch ít nhất ~8°)
            ang = clamp(ang, -Math.PI + 0.38, -0.38);
            const dv = ang + Math.PI / 2;
            if (Math.abs(dv) < 0.14) ang = -Math.PI / 2 + (dv === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dv)) * 0.14;
            b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
            b.y = PADDLE_Y - 15;
            b.aim = null;
          }
          const c = Math.floor(b.x / BW);
          const r = Math.floor((b.y - TOPY) / BH);
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
            const br = bricks[r * COLS + c];
            if (br.hp > 0) { hitBrick(br, b.user, E); b.vy *= -1; b.y += Math.sign(b.vy) * 6; }
          }
        }
      }
      balls = balls.filter((b) => b.life > 0 && b.y < PADDLE_Y + 200);
      for (const b of balls) { b.trail.push([b.x, b.y]); if (b.trail.length > 8) b.trail.shift(); }
      for (const r of rockets) {
        r.t += dt * 1.6;
        if (Math.random() < 0.6) E.burst(r.x + (r.tx - r.x) * r.t, r.y + (r.ty - r.y) * r.t, { n: 1, colors: ['#ff8c00', '#ffd23f'], speed: 120, life: 0.4, gravity: 0, kind: 'spark', size: 10 });
        if (r.t >= 1 && !r.done) { r.done = true; explode(r.tx, r.ty, r.r, r.user, E); }
      }
      rockets = rockets.filter((r) => !r.done);
      if (!bricks.some((b) => b.hp > 0)) {
        phase = 'reveal'; phaseT = 9;
        const top = [...credits.values()].sort((a, b) => b.n - a.n)[0];
        E.banner(`✨ ${scene.caption}!`, top ? `Phá nhiều nhất: ${top.user.name}` : `Chương ${chapter} hoàn thành`, { color: '#ffd23f', big: true, life: 5 });
        E.tts.say(`Đã lộ bức tranh: ${scene.caption}`, { priority: true, mood: 'hype' });
        E.sfx.play('win'); E.fireworks(8);
      }
    },
    draw(g, E) {
      const t = E.t;
      A.background(g, ['#0d0b24', '#1c1540', '#2a1a4a', '#0d0b24']);
      A.stars(g, t, { n: 60, seed: 41, size: 2.5 });
      const wallH = ROWS * BH;
      // khung tranh
      A.glass(g, 14, TOPY - 24, W - 28, wallH + 48, { r: 26, tint: '#3a2500', a: 0.95, accent: '#ffd23f', lw: 8 });
      // bức tranh phía sau
      g.save();
      g.beginPath(); g.rect(0, TOPY, W, wallH); g.clip();
      const grd = g.createLinearGradient(0, TOPY, 0, TOPY + wallH);
      grd.addColorStop(0, scene.bg[0]); grd.addColorStop(1, scene.bg[1]);
      g.fillStyle = grd; g.fillRect(0, TOPY, W, wallH);
      A.rays(g, W / 2, TOPY + 330, t, { color: '#ffffff', n: 14, len: 800, alpha: 0.14, speed: 0.1 });
      E.emoji(scene.emoji[0], W / 2, TOPY + 360 + Math.sin(t * 1.5) * 10, 400, Math.sin(t) * 0.04);
      E.emoji(scene.emoji[1], 200, TOPY + 560, 170, Math.sin(t * 1.2) * 0.08);
      E.emoji(scene.emoji[2], W - 200, TOPY + 170, 170, Math.sin(t * 1.4 + 1) * 0.08);
      for (let i = 0; i < 6; i++) A.sparkle(g, 120 + i * 170, TOPY + 90 + (i % 3) * 210, 14 + Math.sin(t * 4 + i) * 6, '#fff', 0.8);
      // gạch kẹo (vẽ sẵn thành sprite)
      // bóng đổ của bức tường lên cảnh phía sau (tạo chiều sâu)
      g.fillStyle = 'rgba(10,0,30,0.38)';
      for (const b of bricks) if (b.hp > 0) { g.beginPath(); g.roundRect(b.x + 12, b.y + 16, BW - 4, BH - 4, 9); g.fill(); }
      for (const b of bricks) {
        if (b.hp <= 0) continue;
        const spr = A.cached(`brick3|${b.color}|${b.hp}`, BW, BH, (cg) => {
          const c = b.hp > 1 ? '#b8c2d6' : b.color;
          // khối vát cạnh: viền sáng trên-trái, tối dưới-phải
          cg.fillStyle = A.dark(c, 0.5); cg.beginPath(); cg.roundRect(1, 1, BW - 2, BH - 2, 10); cg.fill();
          cg.fillStyle = A.light(c, 0.45); cg.beginPath(); cg.moveTo(1, BH - 2); cg.lineTo(1, 10); cg.quadraticCurveTo(1, 1, 10, 1); cg.lineTo(BW - 2, 1); cg.lineTo(BW - 12, 11); cg.lineTo(11, 11); cg.lineTo(11, BH - 12); cg.closePath(); cg.fill();
          const gr = cg.createLinearGradient(0, 11, 0, BH - 12);
          gr.addColorStop(0, A.light(c, 0.22)); gr.addColorStop(1, A.dark(c, 0.08));
          cg.fillStyle = gr; cg.beginPath(); cg.roundRect(11, 11, BW - 23, BH - 23, 5); cg.fill();
          cg.fillStyle = 'rgba(255,255,255,0.5)'; cg.beginPath(); cg.roundRect(14, 13, BW - 30, 5, 3); cg.fill();
          if (b.hp > 1) { cg.fillStyle = '#6b7590'; for (const x of [12, BW - 12]) { cg.beginPath(); cg.arc(x, BH / 2 - 2, 4, 0, Math.PI * 2); cg.fill(); } }
        });
        g.drawImage(spr, b.x, b.y);
      }
      g.restore();
      if (phase === 'reveal') {
        A.glass(g, W / 2 - 360, TOPY + wallH - 120, 720, 90, { r: 45, a: 0.85, accent: '#ffd23f' });
        A.fancyText(g, scene.caption, W / 2, TOPY + wallH - 75, { size: 58, maxWidth: 680 });
      }
      // thanh tiến độ chương
      const left = bricks.filter((b) => b.hp > 0).length;
      const pct = 1 - left / bricks.length;
      A.glass(g, 24, SAFE.contentTop + 4, W - 48, 106, { r: 28, a: 0.82, accent: '#7dff8a', lw: 3 });
      A.fancyText(g, `Chương ${chapter}: ${phase === 'reveal' ? scene.caption : '???'}`, 50, SAFE.contentTop + 36, { size: 38, align: 'left', colors: ['#fff', '#d6ffd9'], maxWidth: 640 });
      E.text(`${Math.round(pct * 100)}% · ⚪ ${balls.length} bóng`, W - 50, SAFE.contentTop + 38, { size: 28, align: 'right', stroke: 0, weight: 800, color: '#d6ffd9' });
      A.meter(g, 50, SAFE.contentTop + 66, W - 100, 26, pct, '#4fd16a', { t });
      // bóng
      for (const b of balls) {
        b.trail.forEach(([x, y], i) => { g.globalAlpha = (i / 8) * 0.4; g.fillStyle = '#9fe6ff'; g.beginPath(); g.arc(x, y, 6 + i * 1.2, 0, Math.PI * 2); g.fill(); });
        g.globalAlpha = 1;
        A.contactShadow(g, b.x + 14, b.y + 20, 46, 30, 0.55);
        A.glow(g, '#9fe6ff', b.x, b.y, 70, 0.6);
        E.avatar(b.user, b.x, b.y, 19, '#ffffff');
        // lớp kính cầu bóng loáng phủ lên avatar
        const sg = g.createRadialGradient(b.x - 7, b.y - 8, 1, b.x, b.y, 20);
        sg.addColorStop(0, 'rgba(255,255,255,0.75)'); sg.addColorStop(0.35, 'rgba(255,255,255,0.08)'); sg.addColorStop(1, 'rgba(0,0,40,0.35)');
        g.fillStyle = sg; g.beginPath(); g.arc(b.x, b.y, 19, 0, Math.PI * 2); g.fill();
      }
      // tên lửa
      for (const r of rockets) {
        const x = r.x + (r.tx - r.x) * r.t;
        const y = r.y + (r.ty - r.y) * r.t;
        A.glow(g, '#ff8c00', x, y, 140, 0.8);
        E.emoji('🚀', x, y, 70, Math.atan2(r.ty - r.y, r.tx - r.x) + Math.PI / 4);
        // tâm ngắm
        g.strokeStyle = A.alpha('#ff3d3d', 0.5 + Math.sin(t * 20) * 0.3); g.lineWidth = 4;
        g.beginPath(); g.arc(r.tx, r.ty, 30, 0, Math.PI * 2); g.stroke();
      }
      // bệ đỡ
      A.glow(g, '#5ee6ff', paddle.x, PADDLE_Y + 10, 300, 0.5);
      A.contactShadow(g, paddle.x + 10, PADDLE_Y + 46, 260, 30, 0.6);
      D.block(g, paddle.x - 110, PADDLE_Y, 220, 28, '#5ec8ff', { depth: 16, dx: 0.5, r: 10 });
      // người phá nhiều nhất
      const top = [...credits.values()].sort((a, b) => b.n - a.n).slice(0, 3);
      if (top.length) {
        A.glass(g, 60, 1376, W - 120, 46, { r: 23, a: 0.75, shadow: false, lw: 2 });
        E.text('🔨 ' + top.map((c) => `${c.user.name} (${c.n})`).join(' · '), W / 2, 1384, { size: 24, color: '#ffe680', maxWidth: W - 160, stroke: 0, weight: 700 });
      }
    },
  };
};
