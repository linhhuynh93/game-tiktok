// 6. THÁP XẾP CHỒNG (vật lý)
import { W, H, rand, clamp, hashColor, fmt, A, D, SAFE } from '/core/engine.js';

const BASE_Y = 1300; // mặt bệ (toạ độ thế giới)
const SIZES = [
  { w: 90, h: 60, label: '' },
  { w: 150, h: 54, label: '🌹' },
  { w: 200, h: 60, label: '🫰' },
  { w: 260, h: 74, label: '🍩' },
  { w: 360, h: 90, label: '👑' },
];

// Khối gạch dễ thương: bóng bẩy + mặt cười + tên người tặng
function drawBlock(g, E, s, b, t, ang = 0) {
  const w = s.w; const h = s.h; const c = b.color;
  // đùn khối 3D: độ dày nhìn lên-phải theo trục màn hình (không xoay theo khối)
  const DZ = 26; const ox = Math.cos(-ang) * DZ * 0.7 + Math.sin(-ang) * DZ; const oy = Math.sin(-ang) * DZ * 0.7 - Math.cos(-ang) * DZ;
  const N = 7;
  for (let i = N; i >= 1; i--) {
    const k = i / N;
    g.fillStyle = A.dark(c, 0.22 + k * 0.15);
    g.beginPath(); g.roundRect(-w / 2 + ox * k, -h / 2 + oy * k, w, h, 14); g.fill();
  }
  g.lineWidth = 3; g.strokeStyle = A.dark(c, 0.55);
  g.beginPath(); g.roundRect(-w / 2 + ox, -h / 2 + oy, w, h, 14); g.stroke();
  // mặt trên sáng
  g.fillStyle = A.alpha(A.light(c, 0.45), 0.85);
  g.beginPath(); g.moveTo(-w / 2 + 10, -h / 2); g.lineTo(-w / 2 + 10 + ox, -h / 2 + oy); g.lineTo(w / 2 - 6 + ox, -h / 2 + oy); g.lineTo(w / 2 - 6, -h / 2); g.closePath(); g.fill();
  const gr = g.createLinearGradient(0, -h / 2, 0, h / 2);
  gr.addColorStop(0, A.light(c, 0.35)); gr.addColorStop(0.6, c); gr.addColorStop(1, A.dark(c, 0.3));
  g.fillStyle = gr; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 14); g.fill();
  g.lineWidth = 4; g.strokeStyle = A.dark(c, 0.5); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.roundRect(-w / 2 + 8, -h / 2 + 5, w - 16, h * 0.22, 6); g.fill();
  const scared = (b.speed || 0) > 4;
  const fx = w < 120 ? 0 : -w / 2 + h * 0.55;
  const er = Math.max(4, h * 0.09);
  g.fillStyle = '#2a1a2e';
  for (const sx of [-1, 1]) {
    g.beginPath(); g.ellipse(fx + sx * h * 0.17, -h * 0.06, er, er * (scared ? 1.4 : 1.15), 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(fx + sx * h * 0.17 - er * 0.3, -h * 0.06 - er * 0.4, er * 0.35, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2a1a2e';
  }
  g.strokeStyle = '#2a1a2e'; g.lineWidth = Math.max(2, h * 0.04); g.lineCap = 'round';
  g.beginPath();
  if (scared) g.ellipse(fx, h * 0.16, er * 0.8, er, 0, 0, Math.PI * 2);
  else g.arc(fx, h * 0.1, h * 0.1, 0.15 * Math.PI, 0.85 * Math.PI);
  scared ? g.fill() : g.stroke();
  g.fillStyle = 'rgba(255,110,150,0.5)';
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(fx + sx * h * 0.32, h * 0.08, h * 0.07, h * 0.045, 0, 0, Math.PI * 2); g.fill(); }
  if (w >= 120) {
    if (s.label) E.emoji(s.label, w / 2 - 26, -h * 0.02, Math.min(36, h * 0.6));
    E.text(b.user.name, (fx + h * 0.45 + (w / 2 - (s.label ? 50 : 12))) / 2, 2, { size: Math.min(24, h * 0.36), weight: 800, stroke: 4, maxWidth: w - h * 1.1 - (s.label ? 44 : 0) });
  }
  if (b.tier >= 4) E.emoji('👑', 0, -h / 2 - 22, 46);
}

export default () => {
  const { Engine: ME, Bodies, Composite, Body } = window.Matter;
  let eng, base, blocks, queue, dropT, crane, camY, fallen, phase, phaseT, maxH, best, lastDropper, likeAcc, botT;

  function reset() {
    eng = ME.create({ gravity: { y: 1 } });
    base = Bodies.rectangle(W / 2, BASE_Y + 40, 520, 80, { isStatic: true, friction: 1 });
    Composite.add(eng.world, base);
    blocks = []; queue = []; dropT = 0; camY = 0; fallen = []; phase = 'build'; maxH = 0; lastDropper = null; likeAcc = 0; botT = 8;
    crane = { x: W / 2, t: 0 };
  }

  function towerTop() {
    let top = BASE_Y;
    for (const b of blocks) if (b.settled && b.position.y < top) top = b.bounds.min.y;
    return top;
  }

  function dropBlock(q, E) {
    const s = SIZES[q.tier];
    const y = Math.min(towerTop(), BASE_Y) - 520;
    const b = Bodies.rectangle(crane.x, y, s.w, s.h, { friction: 0.9, frictionStatic: 1.2, restitution: 0.02, density: 0.002 + q.tier * 0.0005, angle: rand(-0.05, 0.05) });
    b.user = q.user; b.tier = q.tier; b.age = 0; b.settled = false; b.color = q.tier >= 4 ? '#ffd23f' : A.colorOf(q.user.id);
    Composite.add(eng.world, b);
    blocks.push(b);
    lastDropper = q.user;
    E.sfx.play('whoosh');
  }

  function collapse(E) {
    phase = 'fall'; phaseT = 6;
    const h = maxH;
    if (h > best.h) { best = { h, at: Date.now(), who: lastDropper?.name || '' }; E.save('tower_best', best); E.banner(`🏆 KỶ LỤC MỚI ${h.toFixed(1)} m!`, 'Cả phòng thật đỉnh!', { color: '#ffd23f', big: true }); E.fireworks(6); }
    else E.banner('💥 THÁP SẬP RỒI!', lastDropper ? `${lastDropper.name} đã… phá tháp 😂` : '', { color: '#ff7a3d', big: true });
    E.tts.say(lastDropper ? `Tháp sập! ${lastDropper.name} đã phá tháp` : 'Tháp sập rồi', { priority: true });
    E.shake(30); E.sfx.play('boom');
  }

  reset();
  best = { h: 0 };

  return {
    title: '🏗️ THÁP XẾP CHỒNG',
    rules: ['🎁 Quà = thả 1 khối lên tháp (quà càng to khối càng lớn)', '❤️ 50 tim = 1 khối nhỏ', 'Xây cao để phá KỶ LỤC!', 'Ai làm sập tháp sẽ bị… lên bảng 😂'],
    guide: [{ e: '🎁', k: 'Mỗi món quà', v: 'Thả 1 khối' }, { e: '🍩', k: 'Quà càng to', v: 'Khối càng lớn' }, { e: '❤️', k: '50 tim', v: '1 khối nhỏ' }, { e: '🏆', k: 'Mục tiêu', v: 'Phá kỷ lục' }],
    atmos: { sun: { x: 960, y: 80, color: '#fff0c8', rays: 5, a: 0.07, angle: -0.4, glowA: 0.35 }, motes: { kind: 'dust', n: 30, a: 0.5 }, grade: { top: '#ffe0b8', bottom: '#2c3c78', a: 0.28 } },
    hud: { giftersY: 470 },
    async init(E) { best = (await E.load('tower_best')) || { h: 0 }; },
    debug() { return { blocks: blocks.length, maxH: +maxH.toFixed(2), phase, queue: queue.length, fallen: fallen.length }; },
    onCommand(cmd) { if (cmd === 'new-round') reset(); },
    onEvent(ev, E) {
      if (phase !== 'build') return;
      if (ev.type === 'gift') { for (let i = 0; i < Math.min(5, ev.count); i++) queue.push({ user: ev.user, tier: ev.gift.tier }); E.addScore(ev.user, ev.gift.coins * ev.count); }
      else if (ev.type === 'like') { likeAcc += ev.count; while (likeAcc >= 50) { likeAcc -= 50; queue.push({ user: ev.user, tier: 0 }); } }
      else if (ev.type === 'follow' || ev.type === 'share') queue.push({ user: ev.user, tier: 1 });
      if (queue.length > 40) queue.splice(0, queue.length - 40);
    },
    update(dt, E) {
      crane.t += dt;
      crane.x = W / 2 + Math.sin(crane.t * 1.3) * 150;
      ME.update(eng, Math.min(dt, 1 / 30) * 1000);
      for (const b of blocks) {
        b.age += dt;
        if (!b.settled && b.age > 1 && b.speed < 0.25 && b.position.y < BASE_Y + 30) { b.settled = true; b.wasSettled = true; }
        if (b.settled && b.speed > 3) b.settled = false;
      }
      // khối rơi khỏi bệ
      const now = E.t;
      for (const b of blocks) if (!b.gone && b.position.y > BASE_Y + 400) { b.gone = true; if (b.wasSettled) fallen.push(now); Composite.remove(eng.world, b); }
      fallen = fallen.filter((t) => now - t < 3);
      blocks = blocks.filter((b) => !b.gone);
      const h = (BASE_Y - towerTop()) / 100;
      if (phase === 'build') {
        maxH = Math.max(maxH, h);
        if (fallen.length >= 2 || (maxH > 3 && h < maxH * 0.5)) collapse(E);
        dropT -= dt;
        if (queue.length && dropT <= 0) { dropBlock(queue.shift(), E); dropT = 0.9; }
        botT -= dt;
        if (botT <= 0) { botT = E.idleFor() > 5 ? 7 : 15; if (!queue.length) queue.push({ user: E.botUser(), tier: 0 }); }
      } else {
        phaseT -= dt;
        if (phaseT <= 0) reset();
      }
      const want = Math.min(0, towerTop() - 900);
      camY += (want - camY) * Math.min(1, dt * 2);
    },
    draw(g, E) {
      const t = E.t;
      const alt = clamp(-camY / 3500, 0, 1); // càng cao trời càng tối, lên tới vũ trụ
      const top = A.mix('#5ec8ff', '#0a0630', alt);
      const bot = A.mix('#ffe0b0', '#3a2a78', alt);
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, top); sky.addColorStop(1, bot);
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      if (alt > 0.3) { g.globalAlpha = (alt - 0.3) / 0.7; A.stars(g, t, { n: 110, seed: 31 }); E.emoji('🪐', 850, 520, 160, 0.2); g.globalAlpha = 1; }
      else A.glow(g, '#fff6c0', 860, 420, 380, 0.7);
      // thành phố xa (parallax chậm)
      g.save();
      g.translate(0, -camY * 0.3);
      const city = A.cached('tower_city', W, 700, (cg) => {
        for (let layer = 0; layer < 2; layer++) {
          const col = layer ? '#5a4f8a' : '#3a3266';
          let x = -20;
          while (x < W) {
            const bw = 60 + Math.random() * 90; const bh = 160 + Math.random() * (layer ? 260 : 420);
            const by = 700 - bh + layer * 60;
            const sd = 18 + layer * 8;
            cg.fillStyle = A.dark(col, 0.35); cg.beginPath(); cg.moveTo(x + bw, by); cg.lineTo(x + bw + sd, by - sd * 0.6); cg.lineTo(x + bw + sd, 700); cg.lineTo(x + bw, 700); cg.fill();
            cg.fillStyle = A.light(col, 0.18); cg.beginPath(); cg.moveTo(x, by); cg.lineTo(x + sd, by - sd * 0.6); cg.lineTo(x + bw + sd, by - sd * 0.6); cg.lineTo(x + bw, by); cg.fill();
            const fg = cg.createLinearGradient(x, 0, x + bw, 0); fg.addColorStop(0, A.light(col, 0.08)); fg.addColorStop(1, col);
            cg.fillStyle = fg; cg.fillRect(x, by, bw, bh);
            cg.fillStyle = 'rgba(255,220,120,0.55)';
            for (let wy = by + 16; wy < 690; wy += 30) for (let wx = x + 10; wx < x + bw - 14; wx += 22) if (Math.random() < 0.45) cg.fillRect(wx, wy, 10, 14);
            x += bw + 30;
          }
        }
      });
      g.drawImage(city, 0, BASE_Y - 640);
      g.restore();
      g.save();
      g.translate(0, -camY * 0.5);
      A.clouds(g, t, { n: 6, y0: -1600, y1: BASE_Y - 600, a: 0.8 * (1 - alt), seed: 12 });
      g.restore();
      g.save();
      g.translate(0, -camY);
      // vạch kỷ lục
      if (best.h > 0) {
        const y = BASE_Y - best.h * 100;
        A.glow(g, '#ffd23f', W / 2, y, 300, 0.25);
        g.strokeStyle = '#ffd23f'; g.setLineDash([24, 14]); g.lineWidth = 5;
        g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]);
        A.glass(g, W - 330, y - 54, 300, 46, { r: 23, a: 0.85, accent: '#ffd23f', shadow: false, lw: 2 });
        E.text(`🏆 Kỷ lục ${best.h.toFixed(1)} m`, W - 180, y - 31, { size: 26, color: '#ffd23f', stroke: 0, weight: 800 });
      }
      // thước đo bên trái
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(28, BASE_Y - 8000, 6, 8000);
      for (let m = 1; m < 80; m++) {
        const y = BASE_Y - m * 100;
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(28, y - 2, m % 5 ? 14 : 28, 4);
        if (m % 5 === 0) E.text(`${m}m`, 64, y, { size: 24, align: 'left', color: '#fff', stroke: 4, weight: 800 });
      }
      // mặt đất + bệ
      const gg = g.createLinearGradient(0, BASE_Y + 60, 0, BASE_Y + 800);
      gg.addColorStop(0, '#5fbf4a'); gg.addColorStop(1, '#1f5a24');
      g.fillStyle = gg; g.fillRect(0, BASE_Y + 70, W, 900);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, BASE_Y + 70, W, 8);
      const bgr = g.createLinearGradient(0, BASE_Y, 0, BASE_Y + 80);
      bgr.addColorStop(0, '#b8a7d9'); bgr.addColorStop(1, '#5b4b80');
      D.block(g, W / 2 - 260, BASE_Y, 520, 80, '#8a78b8', { depth: 40, dx: 0.7, r: 12 });
      g.fillStyle = bgr; g.globalAlpha = 0.0; g.beginPath(); g.roundRect(W / 2 - 260, BASE_Y, 520, 80, 14); g.fill(); g.globalAlpha = 1;
      g.fillStyle = '#ffd23f'; for (let i = 0; i < 9; i++) g.fillRect(W / 2 - 240 + i * 60, BASE_Y + 34, 30, 10);
      // khối có mặt cười
      for (const b of blocks) {
        g.save();
        g.translate(b.position.x, b.position.y);
        g.rotate(b.angle);
        const s = SIZES[b.tier];
        drawBlock(g, E, s, b, t, b.angle);
        g.restore();
      }
      // cần cẩu
      const cy = Math.min(towerTop(), BASE_Y) - 600;
      const jy = cy - 200;
      g.fillStyle = '#f2b705';
      g.fillRect(0, jy - 14, W, 28);
      g.strokeStyle = '#a87a00'; g.lineWidth = 4;
      g.beginPath(); for (let x = 0; x < W; x += 40) { g.moveTo(x, jy - 14); g.lineTo(x + 20, jy + 14); g.lineTo(x + 40, jy - 14); } g.stroke();
      g.fillStyle = '#444'; g.beginPath(); g.roundRect(crane.x - 36, jy + 10, 72, 30, 8); g.fill();
      g.strokeStyle = '#333'; g.lineWidth = 4; g.beginPath(); g.moveTo(crane.x, jy + 40); g.lineTo(crane.x, cy - 30); g.stroke();
      E.emoji('🪝', crane.x, cy - 10, 56);
      const nq = queue[0];
      if (nq) {
        const s = SIZES[nq.tier];
        g.save(); g.globalAlpha = 0.55; g.translate(crane.x, cy + 40 + s.h / 2);
        drawBlock(g, E, s, { user: nq.user, tier: nq.tier, color: nq.tier >= 4 ? '#ffd23f' : A.colorOf(nq.user.id), speed: 0 }, t);
        g.restore();
        A.nameTag(g, `Tiếp: ${nq.user.name}`, crane.x, cy - 70, { size: 24, color: '#ffe680', maxWidth: 300 });
      }
      g.restore();
      // bảng thông tin
      const h = Math.max(0, (BASE_Y - towerTop()) / 100);
      A.glass(g, 24, SAFE.contentTop + 8, 440, 196, { r: 30, a: 0.95, accent: '#5ec8ff' });
      E.text('ĐỘ CAO THÁP', 244, SAFE.contentTop + 38, { size: 24, weight: 800, color: '#9fe6ff', stroke: 0 });
      A.fancyText(g, `${h.toFixed(1)} m`, 244, SAFE.contentTop + 96, { size: 78, colors: ['#ffffff', '#bfe9ff'] });
      E.text(`🏆 Kỷ lục ${best.h.toFixed(1)} m${best.who ? ' · ' + best.who : ''}`, 244, SAFE.contentTop + 148, { size: 24, color: '#ffd23f', stroke: 0, maxWidth: 400, weight: 700 });
      E.text(`🧱 ${blocks.length} khối · ⏳ ${queue.length} đang chờ`, 244, SAFE.contentTop + 182, { size: 22, stroke: 0, weight: 700, color: '#ddd' });
    },
  };
};
