// 13. NÔNG TRẠI THEO MÙA (lưu bền, cây lớn theo thời gian thật)
import { W, H, rand, pick, clamp, fmt, stripVN, A, D, SAFE } from '/core/engine.js';
import * as T from '/core/tex.js';

// Ruộng nằm ngang, nhìn chéo từ trên xuống (2.5D): hàng xa hẹp hơn hàng gần một chút.
const COLS = 7;
const ROWS = 7; // 49 ô gần vuông, mỗi ô 1 cây của 1 người
const FIELD_W = 900;
const FT = 636; const FB = 1340; // mép trên / dưới của ruộng
const RH = (FB - FT) / ROWS;
const kAt = (y) => 0.84 + 0.16 * (y - FT) / (FB - FT);
// ô i -> hình chữ nhật trên màn hình {x, y, w, h, k}
function plotRect(i) {
  const c = i % COLS; const r = Math.floor(i / COLS);
  const y = FT + r * RH; const k = kAt(y + RH / 2);
  const rowW = FIELD_W * k; const w = rowW / COLS;
  return { x: W / 2 - rowW / 2 + c * w, y, w, h: RH, k };
}
const plotXY = (i) => { const p = plotRect(i); return [p.x + p.w / 2, p.y + p.h * 0.45]; };
const KEY = 'farm_state';

function seasonal() {
  const m = new Date().getMonth() + 1;
  if (m === 12) return { e: '🎄', name: 'Cây thông Noel' };
  if (m === 1 || m === 2) return { e: '🌼', name: 'Hoa mai Tết' };
  if (m >= 8 && m <= 9) return { e: '🥮', name: 'Cây bánh Trung thu' };
  return { e: '🌻', name: 'Hoa hướng dương vàng' };
}
const CROPS = {
  1: [{ e: '🥕', name: 'Cà rốt', grow: 90, value: 10 }, { e: '🌽', name: 'Ngô', grow: 100, value: 12 }, { e: '🍅', name: 'Cà chua', grow: 90, value: 10 }, { e: '🥬', name: 'Rau cải', grow: 80, value: 8 }],
  2: [{ e: '🍓', name: 'Dâu tây', grow: 150, value: 40 }, { e: '🍆', name: 'Cà tím', grow: 140, value: 35 }, { e: '🌶️', name: 'Ớt', grow: 130, value: 30 }],
  3: [{ e: '🍉', name: 'Dưa hấu', grow: 220, value: 200 }, { e: '🎃', name: 'Bí ngô', grow: 220, value: 200 }, { e: '🍍', name: 'Dứa', grow: 200, value: 180 }],
};

export default () => {
  let s = null;
  let likeAcc = 0;
  let saveT = 3;
  let botT = 15;
  let rain = 0;

  const fresh = () => ({ plots: Array.from({ length: COLS * ROWS }, () => null), harvested: 0, last: Date.now(), top: {} });
  function plant(tier, user, E) {
    const free = s.plots.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
    if (!free.length) { E.float('Nông trại đầy – chờ thu hoạch nhé!', W / 2, 700, { size: 32 }); return; }
    const i = pick(free);
    const crop = tier >= 4 ? { ...seasonal(), grow: 240, value: 2000 } : pick(CROPS[clamp(tier, 1, 3)]);
    s.plots[i] = { e: crop.e, name: crop.name, grow: crop.grow, value: crop.value, g: 0, wet: 0, owner: user.name, ownerId: user.id, bot: !!user.isBot };
    E.sfx.play('pop');
  }
  function water(n, E) {
    const dry = s.plots.map((p, i) => (p && p.wet <= 0 ? i : -1)).filter((i) => i >= 0);
    for (let k = 0; k < n && dry.length; k++) s.plots[dry.splice(Math.floor(Math.random() * dry.length), 1)[0]].wet = 25;
  }
  function harvest(i, E) {
    const p = s.plots[i];
    s.plots[i] = null;
    s.harvested++;
    const [x, y] = plotXY(i);
    E.float(`${p.e} +${p.value}`, x, y - 30, { color: '#ffd23f', size: 40 });
    E.burst(x, y, { n: 10, emoji: p.e, speed: 300, size: 10, life: 0.9 });
    if (!p.bot) {
      E.addScore({ id: p.ownerId, name: p.owner }, p.value);
      s.top[p.ownerId] = { name: p.owner, v: (s.top[p.ownerId]?.v || 0) + p.value };
    }
    E.sfx.play(p.value >= 200 ? 'fanfare' : 'coin');
    if (p.value >= 200) E.banner(`${p.e} ${p.owner} thu hoạch ${p.name}!`, `+${p.value} điểm`, { color: '#ffd23f' });
  }

  return {
    title: '🌾 NÔNG TRẠI CỦA CẢ PHÒNG',
    rules: ['🎁 Quà = gieo hạt mang tên bạn (quà càng to cây càng quý)', '❤️ 20 tim = tưới 1 luống (cây lớn nhanh gấp đôi)', '💬 Comment "tưới" = tưới 2 luống · 🔁 Share = mưa cả nông trại', `🌟 Quà lớn = cây đặc biệt theo mùa: ${seasonal().e} ${seasonal().name}`],
    guide: [{ e: '🎁', k: 'Mỗi món quà', v: 'Gieo 1 hạt' }, { e: '❤️', k: '20 tim', v: 'Tưới 1 luống' }, { e: '💬', k: 'Comment "tưới"', v: 'Tưới 2 luống' }, { e: '🔁', k: 'Share', v: 'Mưa cả trại' }, { e: '🌟', k: 'Quà lớn', v: 'Cây đặc biệt' }],
    atmos: { shadows: { y0: 300, a: 0.3, n: 3, speed: 13 }, sun: { x: 980, y: 60, color: '#fff2c8', rays: 6, a: 0.08, angle: -0.45 }, motes: { kind: 'petal', n: 14, a: 0.85 }, grade: { top: '#ffe2b0', bottom: '#3a4a70', a: 0.3 } },
    hud: { gifters: false },
    async init(E) {
      s = (await E.load(KEY)) || fresh();
      // đổi bố cục ruộng: giữ lại cây đang trồng, xếp vào số ô mới
      if (s.plots.length !== COLS * ROWS) { const keep = s.plots.filter(Boolean).slice(0, COLS * ROWS); s.plots = Array.from({ length: COLS * ROWS }, (_, i) => keep[i] || null); }
      // cây vẫn lớn khi không live (tối đa 30 phút)
      const sec = Math.min(1800, (Date.now() - (s.last || Date.now())) / 1000);
      for (const p of s.plots) if (p) p.g = Math.min(0.99, p.g + sec / p.grow);
    },
    onCommand(cmd, a, E) { if (cmd === 'reset-farm') { s = fresh(); E.save(KEY, s); } if (cmd === 'new-round') { rain = 20; water(99, E); } },
    onEvent(ev, E) {
      if (!s) return;
      if (ev.type === 'gift') { for (let k = 0; k < Math.min(6, ev.count); k++) plant(ev.gift.tier, ev.user, E); }
      if (ev.type === 'like') { likeAcc += ev.count; while (likeAcc >= 20) { likeAcc -= 20; water(1, E); } }
      if (ev.type === 'comment' && /\btuoi\b/.test(stripVN(ev.text))) water(2, E);
      if (ev.type === 'share') { rain = 15; water(99, E); E.float(`🌧️ ${ev.user.name} gọi mưa!`, W / 2, 700, { size: 40, color: '#9fe6ff' }); }
      if (ev.type === 'follow') plant(1, ev.user, E);
    },
    update(dt, E) {
      if (!s) return;
      rain = Math.max(0, rain - dt);
      s.plots.forEach((p, i) => {
        if (!p) return;
        p.wet = Math.max(0, p.wet - dt);
        p.g += (dt / p.grow) * (p.wet > 0 || rain > 0 ? 2 : 1);
        if (p.g >= 1) harvest(i, E);
      });
      botT -= dt;
      if (botT <= 0) { botT = 18; if (E.idleFor() > 8 && s.plots.filter(Boolean).length < 12) plant(1, E.botUser(), E); }
      s.last = Date.now();
      saveT -= dt;
      if (saveT <= 0) { saveT = 5; E.save(KEY, s); }
    },
    draw(g, E) {
      const t = E.t;
      // ---- trời + đồi + chuồng ----
      A.background(g, rain ? ['#5d6b7a', '#8795a3', '#a9b4bf', '#8795a3'] : ['#56b8ff', '#8fd3ff', '#d6f1ff', '#bfe8ff']);
      if (!rain) { A.rays(g, W - 140, 60, t, { color: '#fff3b0', n: 10, len: 500, alpha: 0.18, speed: 0.1 }); A.glow(g, '#fff3a0', W - 140, 60, 300, 0.8); E.emoji('☀️', W - 140, 60, 120); }
      A.clouds(g, t, { n: 5, y0: 20, y1: 200, speed: 12, a: rain ? 0.9 : 0.8, color: rain ? '#c8d0d8' : '#ffffff', seed: 7 });
      const land = A.cached('farm_land3', W, H, (cg) => {
        cg.fillStyle = '#6fbf4f'; cg.beginPath(); cg.moveTo(0, 290); cg.quadraticCurveTo(W * 0.3, 220, W * 0.6, 270); cg.quadraticCurveTo(W * 0.85, 300, W, 250); cg.lineTo(W, H); cg.lineTo(0, H); cg.fill();
        // cỏ thật bằng nhiễu fbm (nhìn từ trên xuống)
        const grass = T.paint(W, H - 290, 3, (x, y) => { const c = T.grassAt(x * 1.6, (y + 290) * 2.2); const f = Math.max(0, 1 - y / 260) * 0.25; return [c[0] + (190 - c[0]) * f, c[1] + (225 - c[1]) * f, c[2] + (200 - c[2]) * f]; });
        cg.save(); cg.beginPath(); cg.moveTo(0, 290); cg.quadraticCurveTo(W * 0.3, 220, W * 0.6, 270); cg.quadraticCurveTo(W * 0.85, 300, W, 250); cg.lineTo(W, H); cg.lineTo(0, H); cg.clip();
        cg.drawImage(grass, 0, 250, W, H - 250); cg.restore();
        T.grassBlades(cg, (x, z) => [x, z, 0.5 + (z - 300) / 2400], 5000, { x0: 0, x1: W, z0: 320, z1: H, seed: 8 });
        // lối đất giữa sân nhà và ruộng
        cg.fillStyle = '#c9a26a'; cg.beginPath(); cg.roundRect(20, 586, W - 40, 34, 17); cg.fill();
        cg.fillStyle = 'rgba(120,80,40,0.25)'; for (let i = 0; i < 90; i++) { cg.beginPath(); cg.ellipse(40 + Math.random() * (W - 80), 592 + Math.random() * 22, 4 + Math.random() * 5, 2 + Math.random() * 2, 0, 0, Math.PI * 2); cg.fill(); }
        // nền đất cả ruộng (thấy ở khe giữa các luống)
        const wTop = FIELD_W * kAt(FT) + 24; const wBot = FIELD_W * kAt(FB) + 24;
        cg.fillStyle = 'rgba(30,50,10,0.25)'; cg.beginPath(); cg.moveTo(W / 2 - wTop / 2, FT - 4); cg.lineTo(W / 2 + wTop / 2, FT - 4); cg.lineTo(W / 2 + wBot / 2 + 10, FB + 22); cg.lineTo(W / 2 - wBot / 2 - 10, FB + 22); cg.fill();
        const dg = cg.createLinearGradient(0, FT, 0, FB); dg.addColorStop(0, '#8a6a3c'); dg.addColorStop(1, '#7a5a30');
        cg.fillStyle = dg; cg.beginPath(); cg.moveTo(W / 2 - wTop / 2, FT - 10); cg.lineTo(W / 2 + wTop / 2, FT - 10); cg.lineTo(W / 2 + wBot / 2, FB + 12); cg.lineTo(W / 2 - wBot / 2, FB + 12); cg.closePath(); cg.fill();
        // hàng rào gỗ thấp quanh ruộng
        const post = (x, y, k) => { cg.fillStyle = '#7a4e26'; cg.fillRect(x - 4 * k, y - 26 * k, 8 * k, 28 * k); cg.fillStyle = '#b07a40'; cg.fillRect(x - 4 * k, y - 26 * k, 4 * k, 28 * k); };
        cg.strokeStyle = '#a8743c'; cg.lineWidth = 5;
        for (const hy of [18, 8]) { cg.beginPath(); cg.moveTo(W / 2 - wTop / 2, FT - 10 - hy); cg.lineTo(W / 2 + wTop / 2, FT - 10 - hy); cg.stroke(); }
        for (let k = 0; k <= 10; k++) post(W / 2 - wTop / 2 + wTop * k / 10, FT - 10, 0.9);
      });
      g.drawImage(land, 0, 0);
      if (!s) return;
      // ---- sân nhà phía trên: nhà, cối xay, chuồng rào có bò & dê ----
      for (const [e, x, y, sz] of [['🌳', 60, 400, 130], ['🌲', W - 60, 420, 140]]) { A.contactShadow(g, x, y + sz * 0.42, sz * 0.8, sz * 0.22, 0.5); E.emoji(e, x, y, sz, Math.sin(t + x) * 0.03); }
      A.contactShadow(g, 200, 545, 220, 50, 0.6);
      E.emoji('🏡', 200, 465, 200);
      // chuồng rào bên phải nhà
      const PX0 = 360; const PX1 = 830; const PY0 = 410; const PY1 = 570;
      g.fillStyle = 'rgba(160,210,110,0.35)'; g.beginPath(); g.roundRect(PX0, PY0, PX1 - PX0, PY1 - PY0, 18); g.fill();
      E.emoji('🌾', PX1 - 50, PY0 + 40, 54); E.emoji('🪣', PX0 + 44, PY1 - 30, 40);
      // bò, dê đi lại trong chuồng, xếp theo chiều sâu
      const animals = [['🐄', 0, 104], ['🐐', 1.7, 80], ['🐄', 3.4, 96], ['🐐', 5.1, 74]].map(([e, ph, sz]) => {
        const ax = PX0 + 70 + ((Math.sin(t * 0.13 + ph) + 1) / 2) * (PX1 - PX0 - 140);
        const ay = PY0 + 50 + ((Math.sin(t * 0.09 + ph * 1.9) + 1) / 2) * (PY1 - PY0 - 70);
        const dir = Math.cos(t * 0.13 + ph) > 0 ? 1 : -1; // quay đầu theo hướng đi
        return { e, ax, ay, sz: sz * (0.85 + (ay - PY0) / (PY1 - PY0) * 0.2), dir, ph };
      }).sort((a, b) => a.ay - b.ay);
      for (const a of animals) {
        A.contactShadow(g, a.ax, a.ay + a.sz * 0.36, a.sz * 0.85, a.sz * 0.22, 0.5);
        g.save(); g.translate(a.ax, a.ay); g.scale(-a.dir, 1);
        E.emoji(a.e, 0, -Math.abs(Math.sin(t * 3 + a.ph)) * 3, a.sz, Math.sin(t * 2 + a.ph) * 0.04);
        g.restore();
      }
      // rào chuồng (vẽ sau thú để thú đứng trong rào)
      g.strokeStyle = '#a8743c'; g.lineWidth = 6;
      for (const hy of [24, 10]) { g.beginPath(); g.moveTo(PX0, PY1 - hy); g.lineTo(PX1, PY1 - hy); g.stroke(); g.beginPath(); g.moveTo(PX0, PY0 - hy + 14); g.lineTo(PX1, PY0 - hy + 14); g.stroke(); }
      for (let k = 0; k <= 10; k++) { const x = PX0 + (PX1 - PX0) * k / 10; for (const yy of [PY0 + 14, PY1]) { g.fillStyle = '#7a4e26'; g.fillRect(x - 5, yy - 34, 10, 36); g.fillStyle = '#c08a4e'; g.fillRect(x - 5, yy - 34, 5, 36); } }
      for (const x of [PX0, PX1]) { g.beginPath(); g.moveTo(x, PY0 + 4); g.lineTo(x, PY1 - 10); g.stroke(); }
      // cối xay gió
      g.save(); g.translate(W - 140, 400); g.fillStyle = '#e8d2b0'; g.beginPath(); g.moveTo(-26, 150); g.lineTo(-14, 0); g.lineTo(14, 0); g.lineTo(26, 150); g.fill(); g.strokeStyle = '#8a6a4a'; g.lineWidth = 3; g.stroke();
      g.rotate(t * 1.2); g.fillStyle = '#fff6e6'; for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.roundRect(-8, 0, 16, 84, 6); g.fill(); g.stroke(); } g.restore();
      // gà con đi dạo trên lối đất
      for (let k = 0; k < 3; k++) { const gx = ((t * 38 + k * 380) % (W + 200)) - 100; E.emoji('🐤', gx, 596 + Math.abs(Math.sin(t * 8 + k)) * -6, 34); }
      // ---- luống ruộng nằm ngang, từ xa tới gần ----
      for (let i = 0; i < s.plots.length; i++) {
        const p = s.plots[i];
        const R = plotRect(i); const k = R.k;
        const wet = !!(p && (p.wet > 0 || rain));
        const bx = R.x + 5 * k; const bw = R.w - 10 * k; const by = R.y + 5; const bh = R.h - 31; const dep = 8 * k;
        // mặt luống + thành trước (độ dày)
        g.fillStyle = wet ? '#3e2812' : '#6a4422';
        g.beginPath(); g.roundRect(bx, by + dep, bw, bh, 12 * k); g.fill();
        const tg = g.createLinearGradient(0, by, 0, by + bh);
        tg.addColorStop(0, wet ? '#5e3e20' : '#b9844e'); tg.addColorStop(1, wet ? '#4c321a' : '#9c6a3a');
        g.fillStyle = tg; g.beginPath(); g.roundRect(bx, by, bw, bh, 12 * k); g.fill();
        // rãnh cày chạy ngang
        g.strokeStyle = wet ? 'rgba(10,5,0,0.35)' : 'rgba(80,45,15,0.4)'; g.lineWidth = 3;
        for (let f = 1; f <= 2; f++) { const fy = by + bh * f / 3; g.beginPath(); g.moveTo(bx + 10, fy); g.lineTo(bx + bw - 10, fy); g.stroke(); }
        g.strokeStyle = 'rgba(255,230,180,0.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx + 14, by + 3); g.lineTo(bx + bw - 14, by + 3); g.stroke();
        const cx = bx + bw / 2; const base = by + bh * 0.74;
        const stripY = by + bh + dep + 9; // dải dưới ô: tên chủ
        if (!p) { g.globalAlpha = 0.3; E.text('+', cx, by + bh / 2 + 2, { size: 28, weight: 800, color: '#ffe9c0', stroke: 0 }); g.globalAlpha = 1; continue; }
        const ready = p.g >= 1;
        if (ready) A.glow(g, '#ffe066', cx, base - 20, bw * 0.9, 0.45 + Math.sin(t * 5 + i) * 0.15);
        // 1 cây giữa ô
        {
          const px = cx; const sway = Math.sin(t * 2 + i) * 0.08;
          if (p.g < 0.66) {
            const h = (12 + p.g * 38) * k;
            A.contactShadow(g, px + 4, base + 2, 30 * k, 8 * k, 0.4);
            g.save(); g.translate(px, base); g.rotate(sway);
            g.strokeStyle = '#3f9a2f'; g.lineWidth = 5 * k; g.lineCap = 'round';
            g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h); g.stroke();
            const leaves = p.g < 0.33 ? 2 : 4;
            for (let q = 0; q < leaves; q++) { const side = q % 2 ? 1 : -1; const ly = -h + Math.floor(q / 2) * 12 * k; g.fillStyle = side > 0 ? '#4fbf3a' : '#6fe055'; g.beginPath(); g.ellipse(side * 11 * k, ly, 12 * k, 6 * k, side * -0.5, 0, Math.PI * 2); g.fill(); }
            g.restore();
          } else {
            const sz = (30 + p.g * 16) * k;
            A.contactShadow(g, px + 4, base + 2, sz * 0.9, sz * 0.25, 0.45);
            E.emoji(p.e, px, base - sz * 0.42 + (ready ? -Math.abs(Math.sin(t * 3 + i)) * 4 : 0), sz, sway);
          }
        }
        if (ready) A.sparkle(g, bx + bw - 14, by + 9, 9 + Math.sin(t * 6 + i) * 3, '#fff8c0', 0.9);
        if (p.wet > 0) E.emoji('💧', bx + 14, by + 12, 18);
        // thanh tiến độ mỏng dọc mép dưới ô + tên chủ ô ở khe giữa 2 hàng (không đè cây)
        A.meter(g, bx + 8, by + bh - 9, bw - 16, 6, p.g, ready ? '#ffd23f' : '#7dff8a', { glowOn: false, t });
        E.text(p.owner, cx, stripY, { size: Math.round(15 * k + 1), weight: 700, color: '#fff3d6', stroke: 3, strokeColor: 'rgba(40,20,0,0.8)', maxWidth: bw - 6 });
      }
      // ---- mưa ----
      if (rain) {
        g.strokeStyle = 'rgba(210,235,255,0.65)'; g.lineWidth = 3;
        for (let k = 0; k < 80; k++) { const rx = (k * 97 + t * 260) % W; const ry = (k * 211 + t * 1100) % H; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 6, ry + 26); g.stroke(); }
      }
      // ---- bảng thông tin trên ----
      A.glass(g, 24, SAFE.contentTop - 10, W - 48, 100, { r: 28, a: 0.85, tint: '#2d4a1a', accent: '#ffd23f' });
      A.fancyText(g, `🧺 ${fmt(s.harvested)}`, 60, SAFE.contentTop + 22, { size: 44, align: 'left', colors: ['#fff', '#fff0a8'] });
      E.text('đã thu hoạch', 60, SAFE.contentTop + 64, { size: 20, align: 'left', stroke: 0, color: '#d8ffc0', weight: 700 });
      E.text(`🌱 ${s.plots.filter(Boolean).length}/${s.plots.length} luống`, 420, SAFE.contentTop + 40, { size: 28, stroke: 0, weight: 800 });
      E.text(`Mùa này: ${seasonal().e} ${seasonal().name}`, W - 60, SAFE.contentTop + 40, { size: 24, align: 'right', stroke: 0, color: '#ffd23f', weight: 800, maxWidth: 380 });
      // ---- nhà nông giỏi ----
      const top = Object.values(s.top).sort((a, b) => b.v - a.v).slice(0, 3);
      const fy = 1372;
      if (top.length) {
        A.glass(g, 60, fy - 28, W - 120, 56, { r: 28, a: 0.8, accent: '#ffd23f', lw: 2 });
        E.text(`👨‍🌾 ${top.map((x, k) => `${['🥇', '🥈', '🥉'][k]} ${x.name} ${fmt(x.v)}`).join('   ')}`, W / 2, fy, { size: 24, stroke: 0, weight: 800, maxWidth: W - 160 });
      }
    },
  };
};
