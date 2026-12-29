// 15. BỂ CÁ THƯ GIÃN (lưu bền) – mỗi món quà thả một con cá mang tên bạn
import { W, H, rand, pick, clamp, fmt, A, SAFE } from '/core/engine.js';
import * as T from '/core/tex.js';
const FLOOR = 1390;

const KEY = 'aquarium_state';
const KINDS = {
  0: [{ e: '🦐', size: 46, speed: 50 }, { e: '🦀', size: 50, speed: 30, floor: true }],
  1: [{ e: '🐟', size: 64, speed: 80 }],
  2: [{ e: '🐠', size: 76, speed: 75 }, { e: '🐡', size: 76, speed: 50 }],
  3: [{ e: '🦑', size: 100, speed: 60 }, { e: '🐢', size: 110, speed: 40 }, { e: '🐙', size: 100, speed: 45 }],
  4: [{ e: '🐋', size: 220, speed: 35 }, { e: '🐬', size: 170, speed: 90 }, { e: '🦈', size: 200, speed: 60 }],
};
const MAX_FISH = 90;

const hashN = (str) => { let h = 7; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; };

export default () => {
  let fish = [];
  let food = [];
  let bubbles = [];
  let total = 0;
  let saveT = 4;
  let botT = 10;

  function addFish(tier, user, E, saved) {
    const k = saved ? { e: saved.e, size: saved.size, speed: saved.speed, floor: saved.floor } : pick(KINDS[tier]);
    const f = { ...k, tier, name: user.name, id: user.id, x: rand(100, W - 100), y: k.floor ? FLOOR - 20 : rand(420, FLOOR - 120), dir: Math.random() < 0.5 ? -1 : 1, vy: 0, ph: rand(0, 6), born: saved?.born || Date.now(), tx: null, face: 1, py: 0 };
    // độ sâu trong bể: 0 = sát kính sau, 1 = sát kính trước (ổn định theo người tặng)
    f.z = k.floor || tier >= 3 ? 0.75 + Math.random() * 0.25 : ((hashN(String(user.id) + f.born) % 1000) / 1000) * 0.85 + 0.15;
    f.face = f.dir;
    fish.push(f);
    // giới hạn sinh vật lớn để bể không bị che kín (bớt con cũ nhất cùng loại)
    const LIMIT = { 3: 12, 4: 5 };
    if (LIMIT[tier] && fish.filter((x) => x.tier === tier).length > LIMIT[tier]) fish.splice(fish.findIndex((x) => x.tier === tier), 1);
    // bể đầy: bớt cá nhỏ cũ nhất (giữ cá lớn)
    if (fish.length > MAX_FISH) {
      const idx = fish.findIndex((x) => x.tier <= 1);
      fish.splice(idx >= 0 ? idx : 0, 1);
    }
    if (!saved) {
      total++;
      E.sfx.play('bubble');
      if (tier >= 3) E.float(`${k.e} ${user.name}`, f.x, f.y - 80, { size: 40, color: '#bff' });
    }
  }
  const serial = () => ({ total, fish: fish.map((f) => ({ e: f.e, size: f.size, speed: f.speed, floor: f.floor, tier: f.tier, name: f.name, id: f.id, born: f.born })) });

  return {
    title: '🐠 BỂ CÁ THƯ GIÃN',
    rules: ['🎁 Mỗi món quà = thả 1 con cá mang tên bạn vào bể', '🌹 cá nhỏ · 🫰 cá cảnh · 🍩 mực, rùa, bạch tuộc · 🌌 cá voi!', '❤️ Thả tim = rắc thức ăn cho cá', '➕ Follow = 1 chú tôm/cua nhỏ'],
    guide: [{ e: '🌹', k: 'Hoa hồng', v: 'Cá nhỏ' }, { e: '🫰', k: 'Tim ngón tay', v: 'Cá cảnh' }, { e: '🍩', k: 'Donut', v: 'Mực · rùa' }, { e: '🌌', k: 'Ngân hà', v: 'CÁ VOI!' }, { e: '❤️', k: 'Thả tim', v: 'Rắc thức ăn' }],
    atmos: { sun: { x: 640, y: -120, color: '#c8f4ff', rays: 7, a: 0.09, angle: -0.12, spread: 0.11, len: 1900, width: 160, glowA: 0.2 }, motes: { kind: 'bubble', n: 26, a: 0.5 }, grade: { top: '#a0f0ff', bottom: '#04204a', a: 0.3 } },
    hud: { giftersY: SAFE.contentTop + 8 },
    async init(E) {
      const st = await E.load(KEY);
      if (st) { total = st.total || 0; for (const f of st.fish || []) addFish(f.tier, { id: f.id, name: f.name }, E, f); }
    },
    onEvent(ev, E) {
      if (ev.type === 'gift') { for (let i = 0; i < Math.min(5, ev.count); i++) addFish(ev.gift.tier, ev.user, E); E.addScore(ev.user, ev.gift.coins * ev.count); }
      if (ev.type === 'follow') addFish(0, ev.user, E);
      if (ev.type === 'share') addFish(1, ev.user, E);
      if (ev.type === 'like') for (let i = 0; i < Math.min(6, ev.count); i++) food.push({ x: rand(150, W - 150), y: rand(300, 700), vy: rand(80, 140), life: 10 });
      if (food.length > 80) food.splice(0, food.length - 80);
    },
    update(dt, E) {
      for (const p of food) { p.y = Math.min(FLOOR - 10, p.y + p.vy * dt); p.life -= dt; }
      for (const f of fish) {
        f.ph += dt;
        f.face = (f.face ?? f.dir) + (f.dir - (f.face ?? f.dir)) * Math.min(1, dt * 5);
        // tìm thức ăn gần
        if (!f.floor && food.length && (!f.tx || f.tx.life <= 0) && Math.random() < dt * 0.5) f.tx = food[Math.floor(Math.random() * food.length)];
        if (f.tx && f.tx.life > 0 && !f.floor) {
          const dx = f.tx.x - f.x; const dy = f.tx.y - f.y;
          const d = Math.hypot(dx, dy);
          if (d < 30) { f.tx.life = 0; f.tx = null; E.sfx.play('bubble'); }
          else { f.x += (dx / d) * f.speed * 1.6 * dt; f.y += (dy / d) * f.speed * 1.6 * dt; f.dir = dx < 0 ? -1 : 1; }
        } else {
          f.x += f.dir * f.speed * (0.6 + 0.4 * (f.z ?? 1)) * dt;
          if (!f.floor) f.y += Math.sin(f.ph * 0.8) * 12 * dt;
          if (f.x < 60 || f.x > W - 60) f.dir *= -1;
        }
        f.x = clamp(f.x, 40, W - 40);
        f.y = clamp(f.y, 380, f.floor ? FLOOR - 20 : FLOOR - 60);
      }
      food = food.filter((p) => p.life > 0);
      if (Math.random() < dt * 4) bubbles.push({ x: rand(0, W), y: FLOOR, r: rand(3, 10), vy: rand(60, 140) });
      for (const b of bubbles) { b.y -= b.vy * dt; b.x += Math.sin(b.y * 0.02) * 0.6; }
      bubbles = bubbles.filter((b) => b.y > 260);
      botT -= dt;
      if (botT <= 0) { botT = 30; if (E.idleFor() > 20 && fish.length < 8) addFish(1, E.botUser(), E); }
      saveT -= dt;
      if (saveT <= 0) { saveT = 8; E.save(KEY, serial()); }
    },
    draw(g, E) {
      const t = E.t;
      // ---- nước biển ----
      A.background(g, ['#22b6e0', '#0d7fb5', '#085a8a', '#04304f']);
      // tia nắng xuyên nước
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const x = (i * 210 + Math.sin(t * 0.25 + i * 1.7) * 80);
        const gr = g.createLinearGradient(0, 0, 0, FLOOR);
        gr.addColorStop(0, 'rgba(200,250,255,0.16)'); gr.addColorStop(1, 'rgba(200,250,255,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 90, 0); g.lineTo(x + 260, FLOOR); g.lineTo(x + 40, FLOOR); g.fill();
      }
      g.restore();
      // gợn sáng (caustics) trên mặt nước
      // vân sáng gợn thật (2 lớp Voronoi trôi ngược chiều), mạnh ở gần mặt nước, nhạt dần xuống sâu
      g.save();
      const cm = g.createLinearGradient(0, 0, 0, FLOOR + 200);
      T.caustics(g, t, { x: 0, y: 0, w: W, h: FLOOR + 200, a: 0.1, scale: 2.2 });
      cm.addColorStop(0, 'rgba(4,48,79,0)'); cm.addColorStop(1, 'rgba(4,48,79,0.35)');
      g.fillStyle = cm; g.fillRect(0, 0, W, FLOOR + 200);
      g.restore();
      A.bokeh(g, t, { n: 12, colors: ['#bff6ff'], seed: 21, size: 40, a: 0.2, speed: 20 });
      // ---- đáy cát + san hô (cached) ----
      const floor = A.cached('aq_floor', W, H - FLOOR + 120, (cg) => {
        const gr = cg.createLinearGradient(0, 60, 0, H - FLOOR + 120);
        gr.addColorStop(0, '#f1d39a'); gr.addColorStop(1, '#b8915a');
        cg.fillStyle = gr; cg.beginPath(); cg.moveTo(0, 90); for (let x = 0; x <= W; x += 40) cg.lineTo(x, 70 + Math.sin(x / 130) * 22); cg.lineTo(W, H); cg.lineTo(0, H); cg.fill();
        for (let i = 0; i < 700; i++) { cg.fillStyle = `rgba(${Math.random() < 0.5 ? '150,110,60' : '255,240,200'},${Math.random() * 0.5})`; cg.fillRect(Math.random() * W, 90 + Math.random() * 500, 3, 3); }
        // san hô nhánh
        const coral = (x, y, col, s) => { cg.strokeStyle = col; cg.lineCap = 'round'; const br = (bx, by, a, len, w) => { if (len < 10) return; const ex = bx + Math.cos(a) * len; const ey = by + Math.sin(a) * len; cg.lineWidth = w; cg.beginPath(); cg.moveTo(bx, by); cg.lineTo(ex, ey); cg.stroke(); br(ex, ey, a - 0.45, len * 0.72, w * 0.75); br(ex, ey, a + 0.4, len * 0.68, w * 0.75); }; br(x, y, -Math.PI / 2, 60 * s, 16 * s); };
        coral(150, 100, '#ff7a9a', 1.1); coral(880, 95, '#ffa45e', 1.0); coral(520, 110, '#c77dff', 0.7);
        // rương báu
        cg.fillStyle = '#8a5a2b'; cg.beginPath(); cg.roundRect(660, 60, 120, 70, 10); cg.fill();
        cg.fillStyle = '#a8703a'; cg.beginPath(); cg.ellipse(720, 62, 62, 26, 0, Math.PI, 0); cg.fill();
        cg.fillStyle = '#ffd23f'; cg.fillRect(712, 70, 16, 22); cg.fillRect(660, 80, 120, 6);
      });
      // rong biển vẽ tay đung đưa (sau đáy)
      for (let i = 0; i < 10; i++) {
        const bx = 40 + i * 112; const hh = 140 + (i * 37) % 90;
        g.strokeStyle = i % 2 ? '#2fa86a' : '#4fc77e'; g.lineWidth = 14; g.lineCap = 'round';
        g.beginPath(); g.moveTo(bx, FLOOR + 30);
        for (let k = 1; k <= 6; k++) g.lineTo(bx + Math.sin(t * 1.4 + i + k * 0.7) * (6 + k * 3), FLOOR + 30 - (hh * k) / 6);
        g.stroke();
      }
      g.drawImage(floor, 0, FLOOR - 120);
      if (Math.sin(t * 0.7) > 0.6) A.glow(g, '#ffd23f', 720, FLOOR - 40, 160, 0.5); // rương lấp lánh
      // ---- bong bóng ----
      for (const b of bubbles) {
        g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 2; g.beginPath(); g.arc(b.x + Math.sin(t * 3 + b.y / 40) * 3, b.y, b.r, 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.28, 0, Math.PI * 2); g.fill();
      }
      for (const p of food) { g.fillStyle = '#e8a03a'; g.beginPath(); g.arc(p.x, p.y, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(p.x - 2, p.y - 2, 2.5, 0, Math.PI * 2); g.fill(); }
      // ---- cá ----
      // xếp theo chiều sâu: cá xa vẽ trước, nhỏ hơn, nhạt màu nước hơn
      const sorted = [...fish].sort((a, b) => (a.z ?? 1) - (b.z ?? 1));
      let fogged = false;
      for (const f of sorted) {
        const z = f.z ?? 1;
        if (!fogged && z > 0.55) { fogged = true; g.fillStyle = 'rgba(20,110,170,0.16)'; g.fillRect(0, 300, W, FLOOR - 300); }
        const k = 0.55 + 0.45 * z;
        const sz = f.size * 1.25 * k;
        // quay đầu mượt + nghiêng theo hướng bơi lên/xuống
        const vy = f.y - (f.py ?? f.y); f.py = f.y;
        const pitch = clamp(vy * 0.08, -0.35, 0.35) * f.dir;
        const shadowY = FLOOR + 10 - (1 - z) * 60;
        g.fillStyle = `rgba(0,30,50,${0.06 + 0.12 * z * (1 - clamp((shadowY - f.y) / 900, 0, 0.8))})`; g.beginPath(); g.ellipse(f.x, shadowY, sz * 0.32, 6 * k, 0, 0, Math.PI * 2); g.fill();
        if (f.tier >= 3) A.glow(g, f.tier >= 4 ? '#9ff6ff' : '#ffd6ff', f.x, f.y, sz * 1.5, 0.35);
        g.save();
        g.globalAlpha = 0.5 + 0.5 * z;
        g.translate(f.x, f.y);
        g.rotate(pitch + Math.sin(t * 6 + f.ph) * 0.05);
        // f.face từ -1..1: lật dần qua 0 = đang quay người
        g.scale(-(Math.abs(f.face) < 0.12 ? Math.sign(f.face || 1) * 0.12 : f.face), 1);
        g.scale(1 + Math.sin(t * 8 + f.ph) * 0.03, 1);
        E.emoji(f.e, 0, 0, sz);
        g.restore();
        if (f.tier >= 3 || (fish.length < 25 && z > 0.45)) A.queueTag(g, f.name, f.x, f.y + sz * 0.45, { size: f.tier >= 3 ? 22 : 17, maxWidth: 180, bg: 'rgba(0,40,70,0.6)', maxY: 1420 }, f.tier * 10 + z);
      }
      A.flushTags(g);
      // ---- bảng thông tin ----
      A.glass(g, 24, SAFE.contentTop + 8, 560, 132, { r: 30, a: 0.72, tint: '#03304f', accent: '#7fe8ff' });
      A.fancyText(g, `🐠 ${fish.length}`, 60, SAFE.contentTop + 56, { size: 54, align: 'left', colors: ['#ffffff', '#9ff6ff'] });
      E.text('cư dân trong bể', 210, SAFE.contentTop + 56, { size: 28, align: 'left', stroke: 0, weight: 800 });
      E.text(`Tổng cá từng được thả: ${fmt(total)}`, 60, SAFE.contentTop + 108, { size: 24, align: 'left', stroke: 0, color: '#bdeeff', weight: 700 });
    },
  };
};
