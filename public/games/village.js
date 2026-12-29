// 12. XÂY LÀNG CHUNG (lưu bền) – mỗi follow là 1 dân làng mang tên bạn
import { W, H, rand, pick, clamp, fmt, hashColor, A, D, SAFE } from '/core/engine.js';
import * as T from '/core/tex.js';

const CELL = 84;
const COLS = 12;
const ROWS = 12;
const MAP_Y = 410;
const X0 = (W - 12 * CELL) / 2;
// lưới isometric: ô (c, r) -> tâm ô trên màn hình
const TW = 88; const TH = 50;
const ISO = D.iso({ ox: W / 2, oy: 845 - 6 * TH, tw: TW, th: TH });
const tileXY = (c, r) => { const [x, y] = ISO.p(c + 0.5, r + 0.5); return [x, y]; };
// dân làng đi trên đường (hàng 6): toạ độ x logic -> vị trí dọc con đường iso
const walkXY = (w) => tileXY(clamp((w.x - 40) / (W - 80), 0, 1) * 11.99, 6 + (w.lane || 0));
const KEY = 'village_state';
const BUILD = {
  0: ['🌼', '🌷', '🍄', '🪨'],
  1: ['🌳', '🌲', '🌴', '🌳'],
  2: ['🏠', '🏡', '🛖', '🏘️'],
  3: ['🏫', '🏥', '🏪', '🏨', '⛪', '🏟️', '🏦'],
  4: ['🏯', '🏰', '🗼', '⛩️', '🎡', '🕌'],
};
const SIZE = { 0: 50, 1: 76, 2: 84, 3: 108, 4: 150 };
const RAID_EVERY = 8 * 60;
const RAID_TIME = 60;

export default () => {
  let s = null;
  let walkers = [];
  let likeAcc = 0;
  let raid = null;
  let raidIn = RAID_EVERY;
  let saveT = 3;
  let botT = 20;

  const fresh = () => ({ island: 1, villagers: [], builds: [], history: [] });
  const occupied = () => new Set(s.builds.map((b) => b.c + ',' + b.r));
  function freeCell(big) {
    const occ = occupied();
    const free = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (r === 6) continue; // đường làng
      if (!occ.has(c + ',' + r)) free.push([c, r]);
    }
    if (!free.length) return null;
    // công trình lớn ưu tiên gần trung tâm
    if (big) free.sort((a, b) => Math.hypot(a[0] - 5.5, a[1] - 6) - Math.hypot(b[0] - 5.5, b[1] - 6));
    return big ? free[Math.floor(Math.random() * Math.min(8, free.length))] : pick(free);
  }
  function build(tier, user, E) {
    const cell = freeCell(tier >= 3);
    if (!cell) return newIsland(E);
    const b = { c: cell[0], r: cell[1], e: pick(BUILD[tier]), t: tier, owner: user.name, at: Date.now(), pop: 1, bornT: E.t };
    s.builds.push(b);
    if (tier >= 2) { const [fx, fy] = tileXY(cell[0], cell[1]); E.float(`${b.e} ${user.name}`, fx, fy - 60, { size: 34, color: '#ffd23f' }); }
    if (tier >= 3) { E.sfx.play('fanfare'); { const [fx, fy] = tileXY(cell[0], cell[1]); E.burst(fx, fy - 30, { n: 30 }); E.ring(fx, fy, { color: '#ffd23f', r: 160 }); E.punch(0.03); } }
    else E.sfx.play('pop');
    if (s.builds.length > COLS * (ROWS - 1) * 0.85) newIsland(E);
  }
  function newIsland(E) {
    s.history.unshift({ island: s.island, builds: s.builds.length, at: Date.now() });
    if (s.history.length > 20) s.history.length = 20;
    s.island++;
    s.builds = [];
    E.banner(`🏝️ MỞ ĐẢO MỚI SỐ ${s.island}!`, 'Đảo cũ đã kín chỗ – cảm ơn cả làng!', { color: '#7dff8a', big: true, life: 5 });
    E.tts.say(`Làng đã kín chỗ. Mở đảo mới số ${s.island}`, { priority: true });
    E.fireworks(8);
  }
  function addWalker(v) {
    if (walkers.find((w) => w.id === v.id)) return;
    walkers.push({ ...v, x: rand(60, W - 60), y: MAP_Y + 6 * CELL + CELL / 2 + rand(-14, 18), vx: rand(-60, 60), e: pick(['🧑', '👩', '👨', '🧒', '👵', '👴', '🧑‍🌾', '👷']), hat: pick(['none', 'cap', 'leaf', 'bow', 'chef', 'none']), seed: rand(0, 9), lane: rand(-0.3, 0.3) });
    if (walkers.length > 40) walkers.shift();
  }
  function startRaid(E) {
    raid = { t: RAID_TIME, wall: 0, need: 300 + s.builds.length * 4, x: -100 };
    E.banner('👹 QUÁI VẬT TẤN CÔNG!', `Tặng quà để xây tường: cần ${raid.need} điểm trong ${RAID_TIME}s`, { color: '#ff5e7e', big: true, life: 5 });
    E.tts.say('Quái vật đang tấn công làng! Cả phòng cùng nhau bảo vệ làng nào', { priority: true });
    E.sfx.play('bad');
  }
  function endRaid(E) {
    if (raid.wall >= raid.need) {
      E.banner('🛡️ LÀNG AN TOÀN!', 'Quái vật bỏ chạy!', { color: '#7dff8a', big: true });
      E.fireworks(6); E.sfx.play('win');
    } else {
      // quái chỉ phá cây/hoa, không phá nhà của mọi người
      const soft = s.builds.filter((b) => b.t <= 1);
      const lost = soft.sort(() => Math.random() - 0.5).slice(0, 6);
      s.builds = s.builds.filter((b) => !lost.includes(b));
      E.banner('😭 Quái vật phá mất cây cối…', `${lost.length} cây/hoa bị phá. Lần sau cùng nhau bảo vệ nhé!`, { color: '#ff7a3d', big: true });
      E.shake(20); E.sfx.play('boom');
    }
    raid = null;
    raidIn = RAID_EVERY;
  }

  return {
    title: '🏘️ XÂY LÀNG CỦA CẢ PHÒNG',
    rules: ['➕ Follow = trở thành dân làng mang tên bạn', '🌹 = trồng cây · 🫰 = xây nhà · 🍩 = công trình lớn · 🌌 = kỳ quan', '❤️ 200 tim = trồng 1 bông hoa', '👹 Mỗi 8 phút quái vật tấn công – tặng quà để xây tường!'],
    guide: [{ e: '➕', k: 'Follow', v: 'Thành dân làng' }, { e: '🌹', k: 'Hoa hồng', v: 'Trồng cây' }, { e: '🫰', k: 'Tim ngón tay', v: 'Xây nhà' }, { e: '🍩', k: 'Donut', v: 'Công trình lớn' }, { e: '🌌', k: 'Ngân hà', v: 'Kỳ quan' }],
    atmos: { shadows: { y0: 0, a: 0.28, n: 3, speed: 12 }, sun: { x: 100, y: 60, color: '#fff4d0', rays: 6, a: 0.07, angle: 0.5, len: 1800, width: 180 }, grade: { top: '#ffe6b8', bottom: '#103a70', a: 0.3 } },
    hud: { giftersY: SAFE.contentTop + 8 },
    async init(E) {
      s = (await E.load(KEY)) || fresh();
      s.villagers.slice(0, 30).forEach(addWalker);
    },
    onCommand(cmd, a, E) { if (cmd === 'new-round') startRaid(E); if (cmd === 'reset-village') { s = fresh(); walkers = []; E.save(KEY, s); } },
    onEvent(ev, E) {
      if (!s) return;
      if (ev.type === 'follow') {
        if (!s.villagers.find((v) => v.id === ev.user.id)) {
          const v = { id: ev.user.id, name: ev.user.name, at: Date.now() };
          s.villagers.push(v);
          if (s.villagers.length > 2000) s.villagers.shift();
          addWalker(v);
          E.float(`🏠 Chào dân làng mới: ${ev.user.name}`, W / 2, 700, { color: '#7dff8a', size: 38 });
        }
      }
      if (ev.type === 'like') { likeAcc += ev.count; while (likeAcc >= 200) { likeAcc -= 200; build(0, ev.user, E); } }
      if (ev.type === 'share') build(1, ev.user, E);
      if (ev.type === 'gift') {
        const n = Math.min(10, ev.count);
        for (let i = 0; i < n; i++) build(ev.gift.tier, ev.user, E);
        E.addScore(ev.user, ev.gift.coins * ev.count);
        if (raid) { raid.wall += ev.gift.coins * ev.count * 10; E.float(`🧱 +${ev.gift.coins * ev.count * 10}`, W / 2, 560, { color: '#ffd23f', size: 50 }); }
      }
      if (raid && ev.type === 'like') raid.wall += ev.count;
      if (raid && ev.type === 'comment') raid.wall += 1;
    },
    update(dt, E) {
      if (!s) return;
      for (const w of walkers) {
        w.x += w.vx * dt;
        if (w.x < 40 || w.x > W - 40) w.vx *= -1;
        if (Math.random() < dt * 0.3) w.vx = rand(-70, 70);
      }
      if (raid) {
        raid.t -= dt;
        raid.x = Math.min(W / 2, raid.x + dt * 25);
        if (raid.wall >= raid.need || raid.t <= 0) endRaid(E);
      } else {
        raidIn -= dt;
        if (raidIn <= 0) startRaid(E);
      }
      botT -= dt;
      if (botT <= 0) { botT = 25; if (E.idleFor() > 10) build(0, E.botUser(), E); }
      saveT -= dt;
      if (saveT <= 0) { saveT = 5; E.save(KEY, s); }
    },
    draw(g, E) {
      const t = E.t;
      // ---- biển có sóng ----
      A.background(g, ['#0a5d8f', '#1a8cc4', '#2fb4e0', '#0a5d8f']);
      T.caustics(g, t, { a: 0.13, scale: 2.4 });
      // bọt sóng vỗ quanh đảo
      {
        const N = 12; const P4 = [ISO.p(0, 0), ISO.p(N, 0), ISO.p(N, N), ISO.p(0, N)];
        const cx = (P4[0][0] + P4[2][0]) / 2; const cy = (P4[0][1] + P4[2][1]) / 2 + 40;
        g.save(); g.globalCompositeOperation = 'lighter';
        for (let ring = 0; ring < 3; ring++) {
          const ph = ((t * 0.35 + ring / 3) % 1);
          const sc = 1.06 + ph * 0.16;
          g.globalAlpha = 0.32 * (1 - ph);
          g.strokeStyle = '#eafcff'; g.lineWidth = 6 * (1 - ph) + 2;
          g.beginPath();
          P4.forEach(([x, y], i) => { const X = cx + (x - cx) * sc; const Y = cy + (y + 40 - cy) * sc; i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
          g.closePath(); g.stroke();
        }
        g.restore();
      }
      g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 3;
      for (let row = 0; row < 26; row++) {
        const y = row * 76 + ((t * 12) % 76);
        g.beginPath();
        for (let x = 0; x <= W; x += 30) g.lineTo(x, y + Math.sin(x / 70 + t * 1.5 + row) * 6);
        g.stroke();
      }
      // ---- đảo nổi isometric (vẽ sẵn) ----
      const island = A.cached('village_iso', W, H, (cg) => {
        const N = 12; const T = ISO.p(0, 0); const R = ISO.p(N, 0); const B = ISO.p(N, N); const L = ISO.p(0, N);
        const DEP = 70;
        // bóng đảo dưới nước
        cg.fillStyle = 'rgba(0,30,60,0.35)'; D.quad(cg, [[T[0], T[1] + 60], [R[0] + 30, R[1] + 80], [B[0], B[1] + 110], [L[0] - 30, L[1] + 80]]); cg.fill();
        // vành cát
        cg.fillStyle = '#f3d79a'; D.quad(cg, [[T[0], T[1] - 26], [R[0] + 46, R[1]], [B[0], B[1] + 26 + DEP], [L[0] - 46, L[1]]]); cg.fill();
        // mặt đất 2 bên hông (đất + đá)
        const side = (a, b, c1) => { const gr = cg.createLinearGradient(0, a[1], 0, a[1] + DEP); gr.addColorStop(0, c1); gr.addColorStop(1, A.dark(c1, 0.35)); D.quad(cg, [a, b, [b[0], b[1] + DEP], [a[0], a[1] + DEP]], gr); cg.strokeStyle = 'rgba(60,30,10,0.4)'; cg.lineWidth = 2; cg.stroke(); };
        side(L, B, '#a8703f'); side(B, R, '#8a5a30');
        for (let i = 0; i < 40; i++) { const k = Math.random(); const onL = i % 2; const a = onL ? L : B; const b = onL ? B : R; const x = a[0] + (b[0] - a[0]) * k; const y = a[1] + (b[1] - a[1]) * k + 12 + Math.random() * (DEP - 24); cg.fillStyle = 'rgba(70,40,15,0.4)'; cg.beginPath(); cg.ellipse(x, y, 9, 5, 0, 0, Math.PI * 2); cg.fill(); }
        // mặt cỏ: từng ô so le 2 sắc
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const road = r === 6;
          D.isoBlock(cg, ISO, c, r, 0, road ? '#dcbd80' : (c + r) % 2 ? '#7ccf5f' : '#72c556', { outline: false });
          if (road) { const [x, y] = ISO.p(c + 0.5, r + 0.5); cg.fillStyle = 'rgba(150,110,60,0.45)'; for (let k = 0; k < 3; k++) { cg.beginPath(); cg.ellipse(x - 18 + k * 18, y - 6 + k * 6, 10, 5, 0, 0, Math.PI * 2); cg.fill(); } }
        }
        // cỏ lấm tấm
        for (let i = 0; i < 900; i++) { const c = Math.random() * N; const r = Math.random() * N; if (Math.abs(r - 6.5) < 0.55) continue; const [x, y] = ISO.p(c, r); cg.fillStyle = `rgba(${Math.random() < 0.5 ? '40,110,40' : '190,240,130'},${Math.random() * 0.45})`; cg.fillRect(x, y, 3, 7); }
        // viền sáng mép trên
        cg.strokeStyle = 'rgba(255,255,255,0.35)'; cg.lineWidth = 3; cg.beginPath(); cg.moveTo(L[0], L[1]); cg.lineTo(T[0], T[1]); cg.lineTo(R[0], R[1]); cg.stroke();
      });
      g.drawImage(island, 0, 0);
      if (!s) return;
      // ---- công trình + dân làng, vẽ theo chiều sâu (c + r) ----
      const items = [];
      for (const b of s.builds) items.push({ d: b.c + b.r + 1, b });
      for (const w of walkers) { const lane = w.lane || 0; const c = clamp((w.x - 40) / (W - 80), 0, 1) * 11.99; items.push({ d: c + 6.5 + lane, w }); }
      items.sort((a, b) => a.d - b.d);
      for (const it of items) {
        if (it.b) {
          const b = it.b;
          const [x, y] = tileXY(b.c, b.r);
          const sz = SIZE[b.t] * 0.95;
          if (b.t >= 2) D.isoBlock(g, ISO, b.c + 0.08, b.r + 0.08, 8, b.t >= 4 ? '#e8d6a0' : '#c9c2b8', { top: b.t >= 4 ? '#fff0c0' : '#ddd6cc' });
          A.contactShadow(g, x, y + 4, sz * 0.9, sz * 0.32, 0.6);
          if (b.t >= 4) { A.glow(g, '#ffd23f', x, y - sz * 0.45, sz * 2.2, 0.35 + Math.sin(t * 2 + b.c) * 0.1); }
          const sway = b.t <= 1 ? Math.sin(t * 1.6 + b.c + b.r) * 0.06 : 0;
          const born = b.bornT != null && b.bornT <= t ? t - b.bornT : 99;
          const grow = born < 0.6 ? Math.min(1, born / 0.45) * (1 + Math.sin(Math.min(1, born / 0.6) * Math.PI) * 0.25) : 1;
          E.emoji(b.e, x, y - sz * 0.38 * grow, sz * grow, sway);
          if (b.t >= 3) A.queueTag(g, b.owner, x, y + 16, { size: 17, maxWidth: 140, bg: 'rgba(40,20,0,0.65)' }, 100 + b.t);
        } else {
          const w = it.w;
          const [x, y] = walkXY(w);
          A.chibi(g, x, y + 4, 54, { color: A.colorOf(w.id), t, seed: w.seed || 0, pose: Math.abs(w.vx || 0) > 8 ? 'walk' : 'idle', flip: (w.vx || 0) < 0, hat: w.hat || 'none', hatColor: A.colorOf(w.name) });
          A.queueTag(g, w.name, x, y - 64, { size: 16, maxWidth: 120, bg: 'rgba(20,40,20,0.6)' }, y / 100);
        }
      }
      A.flushTags(g);
      // ---- quái vật tấn công ----
      if (raid) {
        g.fillStyle = A.alpha('#ff0030', 0.1 + Math.sin(t * 4) * 0.05); g.fillRect(0, 0, W, H);
        const k = clamp((raid.x + 100) / (W / 2 + 100), 0, 1);
        const [mx, my] = ISO.p(-1.2 + k * 3.2, -1.2 + k * 3.2);
        A.glow(g, '#b000ff', mx, my - 110, 380, 0.5);
        A.chibi(g, mx, my, 230, { color: '#8a4dff', t, seed: 1, face: 'angry', pose: 'walk', hat: 'horns', hatColor: '#ffe0a0', flip: false });
        E.emoji('🔥', mx + 120, my - 150, 64, Math.sin(t * 8) * 0.2);
        const p = clamp(raid.wall / raid.need, 0, 1);
        A.glass(g, 40, 1290, W - 80, 120, { r: 30, a: 0.92, tint: '#3a0a14', accent: '#ff5e7e' });
        E.text(`🧱 Tường bảo vệ: ${fmt(raid.wall)} / ${fmt(raid.need)}  ·  ⏱ ${Math.ceil(raid.t)}s`, W / 2, 1326, { size: 30, color: '#ffd23f', stroke: 0, weight: 800 });
        A.meter(g, 80, 1352, W - 160, 34, p, '#4fd16a', { t });
      }
      // ---- thông tin đảo ----
      A.glass(g, 24, SAFE.contentTop + 8, 560, 170, { r: 30, a: 0.85, tint: '#0d3a2a', accent: '#7dff8a' });
      A.fancyText(g, `🏝️ Đảo số ${s.island}`, 54, SAFE.contentTop + 54, { size: 50, align: 'left', colors: ['#fff', '#c8ffd0'] });
      E.text(`👥 ${fmt(s.villagers.length)} dân · 🏗️ ${s.builds.length} công trình`, 54, SAFE.contentTop + 110, { size: 28, align: 'left', stroke: 0, weight: 700 });
      const rtxt = raid ? '👹 ĐANG BỊ TẤN CÔNG!' : `👹 Quái vật đến sau ${Math.floor(raidIn / 60)}:${String(Math.floor(raidIn % 60)).padStart(2, '0')}`;
      E.text(rtxt, 54, SAFE.contentTop + 150, { size: 26, align: 'left', stroke: 0, color: raid ? '#ff8a9a' : '#ffe9a8', weight: 800 });
    },
  };
};
