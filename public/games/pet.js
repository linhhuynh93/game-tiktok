// 11. NUÔI RỒNG CỦA CẢ PHÒNG (lưu bền qua nhiều buổi live)
import { W, H, stripVN, clamp, fmt, rand, pick, A, SAFE } from '/core/engine.js';

const STAGES = [
  { xp: 0, emoji: '🥚', name: 'Quả trứng bí ẩn' },
  { xp: 500, emoji: '🦎', name: 'Rồng sơ sinh' },
  { xp: 5000, emoji: '🐲', name: 'Rồng non' },
  { xp: 30000, emoji: '🐉', name: 'Rồng trưởng thành' },
  { xp: 150000, emoji: '🐉', name: 'Rồng thần', crown: true },
];
const DECAY = { hunger: 1.2, happy: 0.9, clean: 0.6 }; // điểm / phút
const KEY = 'pet_state';

// Rồng vẽ tay: thân chibi + sừng + cánh vỗ + đuôi; lớn dần theo cấp tiến hoá
const DRAGON_COLORS = ['#7be0b0', '#6fd3a0', '#4fc3a1', '#3fb0d0', '#ffcf4d'];
function drawDragon(g, E, x, y, stage, t, face, pose, bounce) {
  if (stage === 0) {
    // trứng: lắc lư, có đốm, nứt dần
    const wob = Math.sin(t * 3) * 0.08 + Math.sin(t * 17) * bounce * 0.15;
    g.save(); g.translate(x, y - 195); g.scale(1.5, 1.5); g.rotate(wob);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(0, 130, 110, 22, 0, 0, Math.PI * 2); g.fill();
    const eg = g.createRadialGradient(-40, -60, 10, 0, 0, 170);
    eg.addColorStop(0, '#fffdf0'); eg.addColorStop(0.7, '#f3e3c3'); eg.addColorStop(1, '#c9a979');
    g.fillStyle = eg; g.beginPath(); g.ellipse(0, 0, 115, 140, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#8a6a3a'; g.stroke();
    g.fillStyle = '#7bd389';
    for (const [sx, sy, r] of [[-50, -40, 22], [40, 10, 28], [-20, 60, 18], [60, -70, 14]]) { g.beginPath(); g.arc(sx, sy, r, 0, Math.PI * 2); g.fill(); }
    g.restore();
    return y - 440;
  }
  const size = [0, 200, 250, 300, 330][stage];
  const col = DRAGON_COLORS[stage];
  const cy = y - size * 0.55;
  const flap = Math.sin(t * (pose === 'cheer' ? 14 : 5)) * 0.35;
  // cánh
  for (const sx of [-1, 1]) {
    g.save(); g.translate(x + sx * size * 0.35, cy - size * 0.1); g.rotate(sx * (-0.5 + flap)); g.scale(sx, 1);
    const ws = size * (0.45 + stage * 0.08);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(ws * 0.4, -ws * 0.9, ws, -ws * 0.7);
    g.quadraticCurveTo(ws * 0.8, -ws * 0.35, ws * 0.95, -ws * 0.2); g.quadraticCurveTo(ws * 0.6, -ws * 0.15, ws * 0.7, 0); g.quadraticCurveTo(ws * 0.35, -ws * 0.05, 0, ws * 0.15); g.closePath();
    const wg = g.createLinearGradient(0, -ws, ws, 0); wg.addColorStop(0, A.light(col, 0.4)); wg.addColorStop(1, A.dark(col, 0.25));
    g.fillStyle = wg; g.fill(); g.lineWidth = 5; g.strokeStyle = A.dark(col, 0.55); g.stroke();
    g.restore();
  }
  // đuôi
  g.save(); g.translate(x + size * 0.38, y - size * 0.18);
  g.strokeStyle = A.dark(col, 0.1); g.lineWidth = size * 0.14; g.lineCap = 'round';
  const tw = Math.sin(t * 2.5) * 20;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(size * 0.35, size * 0.05, size * 0.42, -size * 0.2 + tw); g.stroke();
  g.fillStyle = '#ff7a8a'; g.beginPath(); g.moveTo(size * 0.42, -size * 0.32 + tw); g.lineTo(size * 0.52, -size * 0.18 + tw); g.lineTo(size * 0.36, -size * 0.16 + tw); g.closePath(); g.fill();
  g.restore();
  if (stage >= 4) A.glow(g, '#ffd23f', x, cy, size * 2.4, 0.5);
  const r = A.chibi(g, x, y, size, { color: col, t, seed: 3, face, pose, hat: 'horns', hatColor: stage >= 4 ? '#ffd23f' : '#ffe6b0', squash: bounce * 0.12 });
  // gai lưng
  g.fillStyle = '#ff9a6b';
  for (let i = -1; i <= 1; i++) { const sx = x + i * size * 0.13; const sy = r.headY + size * 0.06 + Math.abs(i) * size * 0.03; g.beginPath(); g.moveTo(sx - size * 0.05, sy + size * 0.02); g.lineTo(sx, sy - size * 0.08); g.lineTo(sx + size * 0.05, sy + size * 0.02); g.closePath(); g.fill(); }
  if (stage >= 4) E.emoji('👑', x, r.headY - size * 0.22, size * 0.32, Math.sin(t * 2) * 0.1);
  return r.headY;
}

export default () => {
  let s = null;
  let naming = null; // {votes: Map name->count, t}
  let actionT = 0;
  let action = '';
  let bounce = 0;
  let saveT = 0;

  const fresh = () => ({ name: '', xp: 0, hunger: 70, happy: 70, clean: 70, friends: [], born: Date.now(), last: Date.now(), feeds: 0 });
  const stageIdx = () => { let i = 0; STAGES.forEach((st, k) => { if (s.xp >= st.xp) i = k; }); return i; };

  function act(kind, E, user, amounts, xp) {
    const before = stageIdx();
    for (const [k, v] of Object.entries(amounts)) s[k] = clamp(s[k] + v, 0, 100);
    s.xp += xp;
    action = kind;
    actionT = 1.5;
    bounce = 1;
    if (user && !user.isBot) E.addScore(user, Math.round(xp));
    const after = stageIdx();
    if (after > before) {
      E.banner(`✨ TIẾN HOÁ! ✨`, `${s.name || 'Bé rồng'} → ${STAGES[after].name}`, { color: '#ffd23f', big: true, life: 5 });
      E.tts.say(`Chúc mừng! ${s.name || 'Bé rồng'} đã tiến hoá thành ${STAGES[after].name}`, { priority: true, mood: 'hype' });
      E.fireworks(10);
      E.sfx.play('fanfare');
    }
  }

  function mood() {
    if (!s) return '';
    const low = Object.entries({ hunger: s.hunger, happy: s.happy, clean: s.clean }).sort((a, b) => a[1] - b[1])[0];
    if (low[1] < 25) return { hunger: 'Đói quá… thả tim cho mình ăn với 😢', happy: 'Buồn quá… comment "chơi" với mình nha 🥺', clean: 'Hôi quá… tặng 🌹 để tắm cho mình 🛁' }[low[0]];
    if (low[1] < 55) return { hunger: 'Hơi đói rồi 🍖', happy: 'Muốn chơi cùng mọi người 🎾', clean: 'Muốn được tắm 🫧' }[low[0]];
    return pick(['Yêu cả phòng! 💖', 'Hôm nay vui quá!', 'Cảm ơn mọi người ✨']);
  }
  let moodText = '';
  let moodT = 0;

  return {
    title: '🐉 NUÔI RỒNG CỦA CẢ PHÒNG',
    rules: ['❤️ Thả tim = cho rồng ăn', '💬 Comment "chơi" · "tắm" · "ăn" để chăm rồng', '🌹 = tắm xà phòng · 🫰 = đồ chơi · 🍩 = tiệc lớn · 🌌 = tiến hoá nhanh', '➕ Follow = trở thành bạn của rồng (tên bạn được lưu mãi)'],
    guide: [{ e: '❤️', k: 'Thả tim', v: 'Cho rồng ăn' }, { e: '💬', k: 'chơi · tắm · ăn', v: 'Chăm rồng' }, { e: '🌹', k: 'Hoa hồng', v: 'Tắm xà phòng' }, { e: '🍩', k: 'Donut', v: 'Tiệc lớn' }, { e: '🌌', k: 'Ngân hà', v: 'Tiến hoá' }],
    atmos: { sun: { x: 140, y: 120, color: '#fff3d0', rays: 5, a: 0.08, angle: 0.4, glowA: 0.3 }, motes: { kind: 'dust', n: 34, a: 0.6 }, grade: { top: '#ffe6c0', bottom: '#5a3a80', a: 0.28 } },
    hud: { gifters: false },
    async init(E) {
      s = (await E.load(KEY)) || fresh();
      // trừ chỉ số theo thời gian offline (tối đa 1 ngày, không để về 0 ngay)
      const mins = Math.min(1440, (Date.now() - (s.last || Date.now())) / 60000);
      for (const [k, v] of Object.entries(DECAY)) s[k] = Math.max(10, s[k] - v * mins * 0.3);
      s.last = Date.now();
    },
    onCommand(cmd, a, E) { if (cmd === 'reset-pet') { s = fresh(); E.save(KEY, s); } },
    onEvent(ev, E) {
      if (!s) return;
      if (ev.type === 'like') { act('🍖', E, ev.user, { hunger: ev.count * 0.25 }, ev.count); s.feeds += ev.count; }
      if (ev.type === 'comment') {
        const t = stripVN(ev.text);
        if (naming) {
          const m = t.match(/^ten\s+(.{1,14})$/);
          if (m) {
            const raw = ev.text.trim().split(/\s+/).slice(1).join(' ').slice(0, 14);
            const key = stripVN(raw);
            const v = naming.votes.get(key) || { name: raw, n: 0, voters: new Set() };
            if (!v.voters.has(ev.user.id)) { v.voters.add(ev.user.id); v.n++; }
            naming.votes.set(key, v);
          }
        }
        if (/\bchoi\b/.test(t)) act('🎾', E, ev.user, { happy: 4 }, 3);
        else if (/\btam\b/.test(t)) act('🫧', E, ev.user, { clean: 4 }, 3);
        else if (/\ban\b/.test(t)) act('🍖', E, ev.user, { hunger: 4 }, 3);
        else if (/\b(yeu|thuong|cute|de thuong)\b/.test(t)) act('💖', E, ev.user, { happy: 2 }, 1);
      }
      if (ev.type === 'follow') {
        if (!s.friends.find((f) => f.id === ev.user.id)) s.friends.unshift({ id: ev.user.id, name: ev.user.name, at: Date.now() });
        if (s.friends.length > 500) s.friends.length = 500;
        act('🤝', E, ev.user, { happy: 10 }, 30);
        E.float(`🤝 ${ev.user.name} là bạn mới!`, W / 2, 640, { color: '#7dff8a', size: 40 });
      }
      if (ev.type === 'share') act('📣', E, ev.user, { happy: 8 }, 20);
      if (ev.type === 'gift') {
        const t = ev.gift.tier;
        const xp = ev.gift.coins * ev.count * 5;
        if (t === 1) act('🛁', E, ev.user, { clean: 25 * ev.count }, xp);
        else if (t === 2) act('🧸', E, ev.user, { happy: 35 }, xp);
        else if (t === 3) act('🎂', E, ev.user, { hunger: 100, happy: 100, clean: 100 }, xp);
        else { act('🌟', E, ev.user, { hunger: 100, happy: 100, clean: 100 }, xp); E.fireworks(6); }
      }
    },
    update(dt, E) {
      if (!s) return;
      for (const [k, v] of Object.entries(DECAY)) s[k] = Math.max(0, s[k] - (v / 60) * dt);
      s.last = Date.now();
      actionT = Math.max(0, actionT - dt);
      bounce = Math.max(0, bounce - dt * 2);
      moodT -= dt;
      if (moodT <= 0) { moodT = 7; moodText = mood(); }
      if (E.idleFor() > 20 && Math.random() < dt * 0.05) E.tts.say(moodText);
      // đặt tên khi rồng nở
      if (!s.name && stageIdx() >= 1 && !naming) { naming = { votes: new Map(), t: 90 }; E.banner('🗳️ ĐẶT TÊN CHO RỒNG!', 'Comment: ten <tên bạn muốn>', { color: '#7dff8a', life: 5 }); E.tts.say('Rồng đã nở! Comment chữ tên, rồi tên bạn muốn đặt'); }
      if (naming) {
        naming.t -= dt;
        if (naming.t <= 0) {
          const best = [...naming.votes.values()].sort((a, b) => b.n - a.n)[0];
          if (best) { s.name = best.name; E.banner(`Tên rồng: ${best.name}!`, `${best.n} phiếu`, { color: '#ffd23f', big: true }); E.tts.say(`Từ giờ rồng tên là ${best.name}`); naming = null; E.fireworks(4); }
          else naming.t = 60;
        }
      }
      saveT -= dt;
      if (saveT <= 0) { saveT = 5; E.save(KEY, s); }
    },
    draw(g, E) {
      const t = E.t;
      // ---- căn phòng ấm cúng ----
      const room = A.cached('pet_room', W, H, (cg) => {
        const wall = cg.createLinearGradient(0, 0, 0, 1080);
        wall.addColorStop(0, '#ffe3ef'); wall.addColorStop(1, '#ffd0c2');
        cg.fillStyle = wall; cg.fillRect(0, 0, W, 1080);
        cg.fillStyle = 'rgba(255,255,255,0.35)';
        for (let x = 0; x < W; x += 90) cg.fillRect(x, 0, 40, 1080);
        cg.fillStyle = '#e8a3b5'; cg.fillRect(0, 1040, W, 40);
        const fl = cg.createLinearGradient(0, 1080, 0, H);
        fl.addColorStop(0, '#d79b6a'); fl.addColorStop(1, '#8a5a35');
        cg.fillStyle = fl; cg.fillRect(0, 1080, W, H - 1080);
        cg.strokeStyle = 'rgba(80,40,10,0.25)'; cg.lineWidth = 3;
        for (let y = 1130; y < H; y += 60) { cg.beginPath(); cg.moveTo(0, y); cg.lineTo(W, y); cg.stroke(); }
        cg.fillStyle = 'rgba(255,255,255,0.18)'; cg.beginPath(); cg.ellipse(W / 2, 1120, 420, 70, 0, 0, Math.PI * 2); cg.fill();
        cg.fillStyle = '#ff9ab8'; cg.beginPath(); cg.ellipse(W / 2, 1118, 380, 58, 0, 0, Math.PI * 2); cg.fill();
        cg.fillStyle = '#ffc2d4'; cg.beginPath(); cg.ellipse(W / 2, 1118, 300, 42, 0, 0, Math.PI * 2); cg.fill();
      });
      g.drawImage(room, 0, 0);
      // cửa sổ: trời theo giờ thật
      const hr = new Date().getHours();
      const night = hr >= 18 || hr < 6;
      A.glass(g, 70, 560, 250, 300, { r: 20, tint: night ? '#1a2050' : '#6ec8ff', a: 1, accent: '#ffffff', lw: 10, shadow: false });
      if (night) { E.emoji('🌙', 240, 640, 70); A.stars(g, t, { n: 0 }); for (let i = 0; i < 6; i++) A.sparkle(g, 110 + i * 35, 700 + (i % 3) * 40, 6, '#fff', 0.5 + Math.sin(t * 3 + i) * 0.4); }
      else { E.emoji('☀️', 250, 630, 70); E.emoji('☁️', 140 + Math.sin(t * 0.3) * 20, 720, 70); }
      g.fillStyle = '#fff'; g.fillRect(190, 560, 10, 300); g.fillRect(70, 705, 250, 10);
      E.emoji('🖼️', W - 190, 640, 140, 0.04);
      E.emoji('🪴', 120, 1080, 130);
      E.emoji('🧸', W - 150, 1090, 110, -0.1);
      E.emoji('🏮', W - 110, 470 + Math.sin(t) * 5, 70);
      if (!s) return;
      const si = stageIdx();
      const st = STAGES[si];
      const nx = STAGES[si + 1];
      // ---- thông tin rồng ----
      A.glass(g, 30, SAFE.contentTop + 8, W - 60, 140, { r: 32, a: 0.85, tint: '#3a1840', accent: '#ffd23f' });
      A.fancyText(g, s.name || 'Bé rồng chưa có tên', W / 2, SAFE.contentTop + 52, { size: 54, maxWidth: W - 140 });
      const age = Math.floor((Date.now() - s.born) / 86400000) + 1;
      E.text(`${st.name} · Ngày tuổi ${age} · ⭐ ${fmt(s.xp)} XP · 🤝 ${s.friends.length} bạn`, W / 2, SAFE.contentTop + 112, { size: 26, stroke: 0, weight: 700, maxWidth: W - 120, color: '#ffe9f2' });
      // ---- rồng ----
      const low = Math.min(s.hunger, s.happy, s.clean);
      const sad = low < 25;
      const face = actionT > 0 ? 'grin' : sad ? 'sad' : (night && E.idleFor() > 30) ? 'sleep' : 'happy';
      const pose = actionT > 0 ? 'cheer' : 'idle';
      const jump = Math.abs(Math.sin(t * (sad ? 1.5 : 2.6))) * (sad ? 6 : 18) + bounce * 50;
      // bóng đổ trên thảm: thu nhỏ và nhạt đi khi rồng nhảy lên cao
      const lift = clamp(jump / 60, 0, 1);
      A.contactShadow(g, W / 2, 1112, 230 * (1 - lift * 0.35), 46 * (1 - lift * 0.35), 0.5 * (1 - lift * 0.5));
      const headY = drawDragon(g, E, W / 2, 1110 - jump, si, t, face, pose, bounce);
      if (face === 'sleep') E.text('Z z z', W / 2 + 150, headY - 20 + Math.sin(t * 2) * 8, { size: 40, weight: 800, color: '#7a6aa8', stroke: 0 });
      if (s.clean < 30) for (let i = 0; i < 3; i++) E.emoji('💨', W / 2 + Math.sin(t * 2 + i * 2) * 200, 900 + i * 50, 44, 0, 0.6);
      if (actionT > 0) {
        const k = 1.5 - actionT;
        A.glow(g, '#fff6c0', W / 2 + 210, headY - k * 60, 180, Math.min(1, actionT));
        E.emoji(action, W / 2 + 210, headY - k * 60, 110, Math.sin(k * 6) * 0.2, Math.min(1, actionT));
        for (let i = 0; i < 3; i++) A.heart(g, W / 2 - 160 + i * 40, headY - k * 120 - i * 30, 30, '#ff5ea8', Math.sin(t * 4 + i) * 0.3);
      }
      // ---- bong bóng tâm trạng ----
      if (moodText) {
        const by = SAFE.contentTop + 175;
        g.font = `700 34px ${A.BODY}`;
        const bw = Math.min(W - 120, g.measureText(moodText).width + 80);
        g.fillStyle = '#ffffff';
        g.beginPath(); g.roundRect(W / 2 - bw / 2, by, bw, 84, 42); g.fill();
        g.beginPath(); g.moveTo(W / 2 - 20, by + 82); g.lineTo(W / 2 + 20, by + 82); g.lineTo(W / 2, by + 112); g.closePath(); g.fill();
        g.lineWidth = 4; g.strokeStyle = '#f0a8c0'; g.beginPath(); g.roundRect(W / 2 - bw / 2, by, bw, 84, 42); g.stroke();
        E.text(moodText, W / 2, by + 42, { size: 34, color: '#5a2a40', stroke: 0, maxWidth: bw - 40 });
      }
      // ---- chỉ số ----
      const bars = [['🍖', 'No', s.hunger, '#ff9f43'], ['😊', 'Vui', s.happy, '#ff5e9e'], ['🫧', 'Sạch', s.clean, '#3fa9ff']];
      A.glass(g, 30, 1170, W - 60, 250, { r: 30, a: 0.88, tint: '#3a1840', accent: '#ff9ab8' });
      bars.forEach(([ic, lb, v, c], i) => {
        const y = 1208 + i * 54;
        E.emoji(ic, 76, y, 40);
        E.text(lb, 108, y, { size: 28, align: 'left', stroke: 0, weight: 800 });
        A.meter(g, 200, y - 16, W - 340, 32, v / 100, v < 25 ? '#ff4d6d' : c, { t });
        E.text(`${Math.round(v)}`, W - 64, y, { size: 26, align: 'right', stroke: 0, weight: 800 });
      });
      if (nx) {
        const p = (s.xp - st.xp) / (nx.xp - st.xp);
        E.text(`✨ Tiến hoá → ${nx.name}`, 76, 1374, { size: 24, align: 'left', color: '#ffd23f', stroke: 0, weight: 800 });
        A.meter(g, 440, 1360, W - 580, 28, p, '#ffd23f', { t });
        E.text(`${Math.floor(p * 100)}%`, W - 64, 1374, { size: 24, align: 'right', color: '#ffd23f', stroke: 0, weight: 800 });
      } else E.text('👑 Đã đạt cấp tối thượng!', W / 2, 1374, { size: 28, color: '#ffd23f', stroke: 0, weight: 800 });
      // ---- đặt tên ----
      if (naming) {
        const top = [...naming.votes.values()].sort((a, b) => b.n - a.n).slice(0, 3);
        A.glass(g, 100, 520, W - 200, 140, { r: 30, a: 0.92, accent: '#7dff8a', tint: '#0f3020' });
        E.text(`🗳️ Đặt tên (${Math.ceil(naming.t)}s): comment "ten …"`, W / 2, 565, { size: 30, color: '#9dffb0', stroke: 0, weight: 800 });
        E.text(top.length ? top.map((v) => `${v.name} (${v.n})`).join(' · ') : 'Chưa có phiếu – đặt tên ngay!', W / 2, 620, { size: 32, stroke: 0, maxWidth: W - 260, weight: 700 });
      }
    },
  };
};
