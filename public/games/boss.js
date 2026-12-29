// 4. BOSS RAID – cả phòng hợp sức
import { W, H, rand, pick, clamp, fmt, ease, A, SAFE } from '/core/engine.js';

const BOSSES = [
  { name: 'Rồng Lửa', emoji: '🐉', color: '#ff5e3a' },
  { name: 'Bạch Tuộc Khổng Lồ', emoji: '🐙', color: '#c45cff' },
  { name: 'Khủng Long Bạo Chúa', emoji: '🦖', color: '#62d26f' },
  { name: 'Quỷ Đỏ', emoji: '👹', color: '#ff3d5a' },
  { name: 'Người Ngoài Hành Tinh', emoji: '👾', color: '#7a7dff' },
  { name: 'Ma Cà Rồng', emoji: '🧛', color: '#c71f37' },
];
const TIME = 120;
// vị trí 8 anh hùng: xen kẽ trái/phải quanh chân boss
// tổ đội đứng vòng cung quanh boss trên sàn phối cảnh (gần = to hơn)
const HERO_A = [0.3, 0.7, 0.17, 0.83, 0.06, 0.94, 0.42, 0.58];
const heroX = (i) => W / 2 + Math.cos(HERO_A[i % 8] * Math.PI) * -430;
const heroY = (i) => 1018 + Math.sin(HERO_A[i % 8] * Math.PI) * 96;
const heroK = (i) => 0.78 + (heroY(i) - 1018) / 96 * 0.34;

export default () => {
  let level = 1;
  let boss;
  let hp;
  let maxHp;
  let time;
  let phase = 'fight';
  let phaseT = 0;
  let hitT = 0;
  let attackT = 8;
  let laughT = 0;
  const dmgBy = new Map();
  const recent = [];
  const hall = [];
  let heroes = []; // nhân vật chibi của những người vừa ra đòn
  let shots = [];
  let lungeT = 0;
  function heroHit(user, kind) {
    if (!user) return;
    let h = heroes.find((x) => x.user.id === user.id);
    if (!h) { h = { user, atkT: 0, seed: Math.random() * 10 }; heroes.unshift(h); if (heroes.length > 8) heroes.pop(); }
    h.atkT = 0.35;
    h.kind = kind;
    if (shots.length < 40) shots.push({ h, t: 0, kind });
  }

  function hpFor(l) { return Math.round(15000 * Math.pow(1.5, l - 1)); }
  function spawnBoss(E, keepLevel = true) {
    boss = BOSSES[(level - 1) % BOSSES.length];
    maxHp = hpFor(level);
    hp = maxHp;
    time = TIME;
    phase = 'fight';
    dmgBy.clear();
    E?.banner(`${boss.emoji} ${boss.name}`, `Cấp ${level} · ${fmt(maxHp)} máu · ${TIME} giây`, { color: boss.color, big: true });
  }
  function hit(user, dmg, E, { crit = false, label } = {}) {
    if (phase !== 'fight') return;
    dmg = Math.round(dmg);
    hp -= dmg;
    heroHit(user, crit ? 'crit' : dmg >= 300 ? 'big' : 'like');
    hitT = 0.15;
    if (user && !user.isBot) {
      const r = dmgBy.get(user.id) || { user, d: 0 };
      r.d += dmg; r.user = user;
      dmgBy.set(user.id, r);
      E.addScore(user, dmg);
      recent.unshift(user);
      if (recent.length > 8) recent.pop();
    }
    E.float(`${crit ? '💥 ' : ''}-${fmt(dmg)}`, W / 2 + rand(-240, 240), 700 + rand(-140, 100), { color: crit ? '#ffd23f' : '#ff7a7a', size: crit ? 78 : 44 });
    if (crit) { E.shake(22); E.sfx.play('boom'); E.burst(W / 2, 720, { n: 50, colors: ['#ffd23f', '#ff5e3a', '#fff'] }); E.ring(W / 2, 720, { color: '#ffd23f', r: 380 }); }
    else E.sfx.play('hit');
    // nhiều đòn cùng lúc: xếp chữ so le trái/giữa/phải để tên không chồng lên nhau
    if (label) { const i = (hit.n = (hit.n || 0) + 1); E.float(label, W / 2 + [-250, 0, 250][i % 3], 1000 + (Math.floor(i / 3) % 2) * 64, { size: 40, color: '#fff' }); }
    if (hp <= 0) {
      hp = 0;
      phase = 'win';
      phaseT = 9;
      const top = [...dmgBy.values()].sort((a, b) => b.d - a.d)[0];
      hall.unshift({ boss: boss.name, level, mvp: top?.user.name || '—' });
      if (hall.length > 5) hall.pop();
      E.save('boss_meta', { level: level + 1, hall });
      E.banner(`ĐÃ HẠ ${boss.name.toUpperCase()}!`, top ? `MVP: ${top.user.name}` : 'Cả phòng thật tuyệt!', { color: '#ffd23f', big: true, life: 5 });
      E.tts.say(`Đã hạ ${boss.name}! Người gây sát thương nhiều nhất là ${top?.user.name || 'cả phòng'}`, { priority: true, mood: 'hype' });
      E.sfx.play('win');
      E.fireworks(10);
    }
  }

  return {
    title: '🗡️ BOSS RAID – CẢ PHÒNG CÙNG ĐÁNH',
    rules: ['❤️ Mỗi tim = 10 sát thương', '💬 Comment bất kỳ = 5 sát thương', '🎁 Quà = sát thương CHÍ MẠNG (xu × 100)', '➕ Follow = 500 · 🔁 Share = 300', 'Hạ boss trước khi hết giờ, không thì boss hồi đầy máu!'],
    guide: [{ e: '❤️', k: 'Mỗi tim', v: '10 sát thương' }, { e: '💬', k: 'Comment', v: '5 sát thương' }, { e: '🎁', k: 'Quà', v: 'CHÍ MẠNG' }, { e: '➕', k: 'Follow', v: '500 sát thương' }, { e: '🔁', k: 'Share', v: '300 sát thương' }],
    atmos: { motes: { kind: 'ember', n: 44, a: 0.85 }, grade: { top: '#ff9a5a', bottom: '#2a1050', a: 0.3 } },
    hud: { gifters: false },
    async init(E) {
      const m = await E.load('boss_meta');
      if (m) { level = m.level || 1; hall.push(...(m.hall || [])); }
      spawnBoss(E);
    },
    onCommand(cmd, arg, E) { if (cmd === 'new-round') spawnBoss(E); },
    onEvent(ev, E) {
      if (ev.type === 'like') hit(ev.user, ev.count * 10, E);
      else if (ev.type === 'comment') hit(ev.user, 5, E);
      else if (ev.type === 'follow') hit(ev.user, 500, E, { label: `➕ ${ev.user.name} ra đòn!` });
      else if (ev.type === 'share') hit(ev.user, 300, E, { label: `🔁 ${ev.user.name} gọi viện binh!` });
      else if (ev.type === 'gift') hit(ev.user, ev.gift.coins * ev.count * 100, E, { crit: ev.gift.tier >= 2, label: `⚡ ${ev.user.name}` });
    },
    update(dt, E) {
      hitT = Math.max(0, hitT - dt);
      lungeT = Math.max(0, lungeT - dt);
      for (const h of heroes) h.atkT = Math.max(0, h.atkT - dt);
      for (const sh of shots) sh.t += dt * 3.2;
      shots = shots.filter((sh) => sh.t < 1);
      laughT = Math.max(0, laughT - dt);
      if (phase === 'fight') {
        time -= dt;
        if (E.idleFor() > 4 && Math.random() < dt * 1.5) hit(E.botUser(), rand(20, 60), E);
        attackT -= dt;
        if (attackT <= 0) {
          attackT = rand(7, 11);
          lungeT = 0.8;
          E.flash(boss.color, 0.25);
          E.shake(14);
          const victims = recent.slice(0, 3).map((u) => u.name);
          E.float(victims.length ? `${boss.emoji} quật ngã ${[...new Set(victims)].join(', ')}!` : `${boss.emoji} GẦM LÊN!`, W / 2, 960, { size: 40, color: boss.color, life: 2.2, vy: -40 });
          E.sfx.play('bad');
        }
        if (time <= 0) {
          phase = 'fail';
          phaseT = 6;
          laughT = 6;
          E.banner(`${boss.emoji} BOSS CƯỜI KHẨY…`, 'Hồi đầy máu! Cố lên lần nữa nào!', { color: '#ff5e7e', life: 4 });
          E.tts.say('Hết giờ, boss đã hồi đầy máu. Cả phòng cố lên', { priority: true });
        }
      } else {
        phaseT -= dt;
        if (phaseT <= 0) {
          if (phase === 'win') level++;
          spawnBoss(E);
        }
      }
    },
    draw(g, E) {
      const t = E.t;
      const c = boss.color;
      const BY = 700; // tâm boss
      // ---- đấu trường ----
      A.background(g, ['#0b0618', '#1d0d2e', '#2a1030', '#0b0618']);
      A.glow(g, c, W / 2, BY, 1100, 0.45, false);
      A.bokeh(g, t, { n: 16, colors: [c, '#ffb347', '#ff5ea8'], seed: 11, y0: 300, y1: 1400, size: 120, a: 0.25 });
      // sàn đá phối cảnh (hội tụ về điểm tụ phía sau boss)
      const floor = A.cached('boss_floor', W, H - 860, (cg) => {
        const VY = 380 - 860; const BH = H - 860;
        const gr = cg.createLinearGradient(0, 0, 0, BH); gr.addColorStop(0, '#2a1d3e'); gr.addColorStop(1, '#4a3866');
        cg.fillStyle = gr; cg.fillRect(0, 0, W, BH);
        cg.strokeStyle = 'rgba(0,0,0,0.35)'; cg.lineWidth = 3;
        for (let i = -14; i <= 14; i++) { const xb = 540 + i * 150; cg.beginPath(); cg.moveTo(540 + (xb - 540) * (0 - VY) / (BH - VY), 0); cg.lineTo(xb, BH); cg.stroke(); }
        for (let z = 0; z < 14; z++) { const y = VY + (BH - VY) / (1 + (13 - z) * 0.32); if (y < 0) continue; cg.lineWidth = 2 + z * 0.25; cg.beginPath(); cg.moveTo(0, y); cg.lineTo(W, y); cg.stroke(); }
        for (let i = 0; i < 500; i++) { const y = Math.random() * BH; cg.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; cg.fillRect(Math.random() * W, y, 4 + y * 0.02, 2 + y * 0.01); }
        const fog = cg.createLinearGradient(0, 0, 0, 200); fog.addColorStop(0, 'rgba(11,6,24,1)'); fog.addColorStop(1, 'rgba(11,6,24,0)');
        cg.fillStyle = fog; cg.fillRect(0, 0, W, 200);
      });
      g.drawImage(floor, 0, 860);
      A.glow(g, c, W / 2, 1010, 900, 0.3);
      // cột đá + đuốc
      for (const px of [70, W - 70]) {
        const pg = g.createLinearGradient(px - 40, 0, px + 40, 0);
        pg.addColorStop(0, '#3a3350'); pg.addColorStop(0.5, '#6b6290'); pg.addColorStop(1, '#2a2540');
        g.fillStyle = pg; g.fillRect(px - 40, 520, 80, 640);
        g.fillStyle = '#4a4266'; g.fillRect(px - 52, 500, 104, 30); g.fillRect(px - 52, 1150, 104, 30);
        const fl = 1 + Math.sin(t * 13 + px) * 0.08;
        A.glow(g, '#ffb347', px, 470, 260 * fl, 0.9);
        E.emoji('🔥', px, 470, 80 * fl);
      }
      // vòng phép dưới chân boss
      g.save();
      g.translate(W / 2, 1010);
      g.scale(1, 0.32);
      g.rotate(t * 0.4);
      g.strokeStyle = A.alpha(c, 0.75); g.lineWidth = 8;
      for (const r of [380, 320]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
      g.lineWidth = 5;
      g.beginPath();
      for (let i = 0; i <= 6; i++) { const a = (i * 2 * Math.PI * 2) / 6; const fn = i ? 'lineTo' : 'moveTo'; g[fn](Math.cos(a) * 320, Math.sin(a) * 320); }
      g.stroke();
      g.restore();
      A.glow(g, c, W / 2, 1010, 700, 0.35);
      // ---- boss ----
      const breathe = 1 + Math.sin(t * 2) * 0.035;
      const dead = phase === 'win';
      const k = dead ? clamp(phaseT / 9, 0, 1) : 1;
      const wob = hitT > 0 ? rand(-16, 16) : 0;
      const lunge = lungeT > 0 ? Math.sin((1 - lungeT / 0.8) * Math.PI) : 0;
      const size = 440 * breathe * (dead ? k : 1) * (1 + lunge * 0.18);
      const by = BY + (dead ? (1 - k) * 500 : 0) + lunge * 70;
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.beginPath(); g.ellipse(W / 2, 1000, 200 * (dead ? k : 1), 40, 0, 0, Math.PI * 2); g.fill();
      A.rays(g, W / 2, by, t, { color: c, n: 12, len: 420, alpha: 0.18, speed: 0.15 });
      const rot = laughT > 0 ? Math.sin(t * 12) * 0.15 : Math.sin(t * 1.3) * 0.04;
      E.emoji(boss.emoji, W / 2 + wob, by, size, rot, dead ? k : 1);
      if (hitT > 0) {
        g.save(); g.globalCompositeOperation = 'lighter';
        E.emoji(boss.emoji, W / 2 + wob, by, size, rot, hitT / 0.15 * 0.6);
        g.restore();
      }
      if (laughT > 0) A.fancyText(g, 'HA HA HA!', W / 2, 470 + Math.sin(t * 10) * 8, { size: 96, colors: ['#ffd0dc', '#ff3d6e'] });
      // ---- đòn đánh bay tới boss ----
      heroes.forEach((h, i) => { h.x = heroX(i); h.y = heroY(i); });
      for (const sh of shots) {
        if (sh.h.x === undefined) continue;
        const x = sh.h.x + (W / 2 - sh.h.x) * sh.t;
        const y = sh.h.y - 70 + (by - (sh.h.y - 70)) * sh.t - Math.sin(sh.t * Math.PI) * 120;
        if (sh.kind === 'crit') { A.glow(g, '#ffd23f', x, y, 140, 0.9); E.emoji('⚡', x, y, 70, t * 8); }
        else if (sh.kind === 'big') { A.glow(g, '#5ee6ff', x, y, 110, 0.8); E.emoji('✨', x, y, 56); }
        else A.heart(g, x, y, 34, '#ff4f8b', t * 4);
      }
      // ---- tổ đội anh hùng (người vừa ra đòn) ----
      const order = heroes.map((h, i) => [h, i]).sort((a, b) => heroY(a[1]) - heroY(b[1]));
      for (const [h, i] of order) {
        const x = heroX(i); const y = heroY(i);
        const atk = h.atkT > 0;
        const hurt = lungeT > 0.3;
        const hk = heroK(i);
        const at = atk ? (0.4 + (1 - h.atkT / 0.35) * 0.35 - h.seed * 0.17) / 1.9 : t;
        const r = A.chibi(g, x, y, 96 * hk, { color: A.colorOf(h.user.id), t: at, seed: h.seed, flip: x > W / 2, pose: hurt ? 'hurt' : atk ? 'attack' : 'idle', face: hurt ? 'wow' : atk ? 'determined' : 'happy', hat: ['helmet', 'wizard', 'cap', 'crown'][i % 4], hatColor: ['#c0c6d6', '#7a4dff', '#ff7a3d', '#ffd23f'][i % 4] });
        if (i % 4 === 0) {
          // kiếm: emoji gốc lưỡi hướng 135° -> xoay để lưỡi chĩa về phía boss, vung theo r.weapon
          const side = x > W / 2 ? -1 : 1;
          const up = atk ? -1.5 + Math.max(-2.4, Math.min(1.5, r.weapon)) * 0.45 : -1.1;
          const ba = side > 0 ? up : -Math.PI - up; const es = 54 * hk;
          E.emoji('🗡️', r.hand.x + Math.cos(ba) * es * 0.3, r.hand.y + Math.sin(ba) * es * 0.3, es, ba - 2.36);
        } else E.emoji(['🗡️', '🪄', '🏹', '🔨'][i % 4], r.hand.x, r.hand.y - 8 * hk, 50 * hk, (x > W / 2 ? -1 : 1) * (atk ? 0.4 + r.weapon * 0.5 : 0.4));
        A.queueTag(g, h.user.name, x, y + 24 * hk, { size: Math.round(16 + 5 * hk), maxWidth: 120 }, hk);
      }
      A.flushTags(g); // tên anh hùng hàng sau không bị người hàng trước che
      // ---- thanh máu boss ----
      A.glass(g, 30, SAFE.contentTop + 10, W - 60, 196, { r: 34, tint: '#1a0a24', a: 0.85, accent: c, lw: 4 });
      A.gem(g, 60, SAFE.contentTop + 30, 130, 52, c, { depth: 5 });
      E.text(`CẤP ${level}`, 125, SAFE.contentTop + 56, { size: 28, weight: 800, stroke: 3 });
      A.fancyText(g, `${boss.emoji} ${boss.name}`, W / 2 + 60, SAFE.contentTop + 58, { size: 52, colors: ['#fff', A.light(c, 0.3)], maxWidth: 700 });
      const pct = hp / maxHp;
      A.meter(g, 60, SAFE.contentTop + 100, W - 120, 52, pct, pct < 0.25 ? '#ff3d3d' : c, { t });
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3;
      for (let i = 1; i < 10; i++) { const x = 60 + (W - 120) * i / 10; g.beginPath(); g.moveTo(x, SAFE.contentTop + 104); g.lineTo(x, SAFE.contentTop + 148); g.stroke(); }
      E.text(`${fmt(hp)} / ${fmt(maxHp)} · ${Math.ceil(pct * 100)}%`, W / 2, SAFE.contentTop + 127, { size: 30, weight: 800, stroke: 5 });
      const low = time < 20;
      E.text(`⏱ ${Math.max(0, Math.ceil(time))} giây`, W / 2, SAFE.contentTop + 180, { size: low ? 38 : 32, color: low ? '#ff7a8a' : '#ffe9a8', weight: 800, stroke: 5 });
      // ---- bảng sát thương ----
      const top = [...dmgBy.values()].sort((a, b) => b.d - a.d).slice(0, 5);
      const py = 1158;
      A.glass(g, 30, py, W - 60, 268, { r: 28, a: 0.82, accent: '#ffd23f', lw: 2 });
      if (hall.length) {
        E.text('⚔️ BẢNG SÁT THƯƠNG', 64, py + 30, { size: 28, color: '#ffd23f', weight: 800, stroke: 0, align: 'left' });
        E.text(`🏅 Lần trước hạ ${hall[0].boss} · MVP ${hall[0].mvp}`, W - 64, py + 30, { size: 20, color: '#cbb8e6', stroke: 0, maxWidth: 520, weight: 700, align: 'right' });
      } else E.text('⚔️ BẢNG SÁT THƯƠNG', W / 2, py + 30, { size: 28, color: '#ffd23f', weight: 800, stroke: 0 });
      if (!top.length) E.text('Thả tim để ra đòn đầu tiên! ❤️', W / 2, py + 130, { size: 34, stroke: 0, weight: 700 });
      const maxD = top[0]?.d || 1;
      top.forEach((r, i) => {
        const y = py + 72 + i * 40;
        A.meter(g, 120, y - 14, W - 330, 28, r.d / maxD, ['#ffd23f', '#c9d3e6', '#e09a5a', '#a98bff', '#5ec8ff'][i], { glowOn: false, t });
        E.avatar(r.user, 86, y, 19, ['#ffd23f', '#ddd', '#e09a5a', '#fff', '#fff'][i]);
        E.text(r.user.name, 136, y, { size: 24, align: 'left', weight: 800, stroke: 4, maxWidth: 400 });
        E.text(fmt(r.d), W - 60, y, { size: 26, align: 'right', color: '#ffe680', weight: 800, stroke: 0 });
      });
      if (phase === 'win') {
        const kk = ease((9 - phaseT) / 0.6);
        A.rays(g, W / 2, 640, t, { color: '#ffd23f', n: 18, len: 700, alpha: 0.35 });
        E.emoji('🏆', W / 2, 640 + Math.sin(t * 3) * 10, 220 * kk);
      }
    },
  };
};
