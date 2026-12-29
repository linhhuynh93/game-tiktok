// 3. ĐẠI CHIẾN QUÂN ĐỘI (mini RTS tự đánh)
import { W, H, Teams, rand, clamp, pick, fmt, A, SAFE } from '/core/engine.js';
import * as T from '/core/tex.js';

const UNITS = {
  soldier: { emoji: ['🗡️', '⚔️'], hp: 40, dmg: 8, range: 46, speed: 70, cd: 0.8, size: 54 },
  archer: { emoji: ['🏹'], hp: 30, dmg: 7, range: 260, speed: 60, cd: 1.0, size: 54 },
  tank: { emoji: ['🛡️'], hp: 260, dmg: 18, range: 60, speed: 42, cd: 1.1, size: 76 },
  dragon: { emoji: ['🐲'], hp: 900, dmg: 45, range: 140, speed: 55, cd: 0.9, size: 120, splash: 90 },
};
const BASE_HP = 6000;
// phối cảnh dùng chung cho vẽ và hiệu ứng
const PJ = (x, y) => { const q = Math.max(-0.2, Math.min(1.1, (y - 380) / 950)); const k = 1 / ((1 - q) / 0.55 + q / 1.05); return [540 + (x - 540) * k, -371 + 1620 * k, k]; };
const CAP = 70;

// Lâu đài vẽ tay: tường đá, 2 tháp mái màu phe, cờ bay, cổng gỗ. (x,y) = tâm.
function castle(g, E, x, y, color, hit, t, ti) {
  const stoneA = hit > 0 ? '#ffffff' : '#d9d3e6';
  const stoneB = hit > 0 ? '#ffd0d0' : '#8d86a3';
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath(); g.ellipse(x, y + 78, 190, 26, 0, 0, Math.PI * 2); g.fill();
  A.glow(g, color, x, y, 420, 0.25);
  const wall = (wx, wy, ww, wh) => {
    const gr = g.createLinearGradient(wx, 0, wx + ww, 0);
    gr.addColorStop(0, stoneA); gr.addColorStop(1, stoneB);
    g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
    g.strokeStyle = 'rgba(60,50,80,0.35)'; g.lineWidth = 2;
    for (let r = wy + 22; r < wy + wh; r += 22) { g.beginPath(); g.moveTo(wx, r); g.lineTo(wx + ww, r); g.stroke(); }
    for (let cx = wx; cx < wx + ww; cx += 26) { g.fillStyle = stoneA; g.fillRect(cx, wy - 14, 16, 14); }
    g.strokeStyle = '#4a4260'; g.lineWidth = 3; g.strokeRect(wx, wy, ww, wh);
  };
  wall(x - 130, y - 20, 260, 100);
  // cổng
  g.fillStyle = '#5a3a1e';
  g.beginPath(); g.moveTo(x - 34, y + 80); g.lineTo(x - 34, y + 30); g.arc(x, y + 30, 34, Math.PI, 0); g.lineTo(x + 34, y + 80); g.closePath(); g.fill();
  g.strokeStyle = '#2e1d0e'; g.lineWidth = 3; g.stroke();
  for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(x + i * 12, y + 4); g.lineTo(x + i * 12, y + 80); g.stroke(); }
  // tháp 2 bên + tháp chính
  for (const [tx, tw, th] of [[x - 150, 70, 150], [x + 150, 70, 150], [x, 90, 120]]) {
    if (tx === x) { wall(tx - tw / 2, y - 90, tw, 70); }
    else wall(tx - tw / 2, y - 70, tw, th);
    const roofY = tx === x ? y - 104 : y - 84;
    const rg = g.createLinearGradient(0, roofY - 80, 0, roofY);
    rg.addColorStop(0, A.light(color, 0.35)); rg.addColorStop(1, A.dark(color, 0.25));
    g.fillStyle = rg;
    g.beginPath(); g.moveTo(tx - tw / 2 - 10, roofY); g.lineTo(tx, roofY - 80); g.lineTo(tx + tw / 2 + 10, roofY); g.closePath(); g.fill();
    g.strokeStyle = A.dark(color, 0.5); g.lineWidth = 3; g.stroke();
    // cờ
    g.fillStyle = '#ddd'; g.fillRect(tx - 2, roofY - 120, 4, 42);
    const wv = Math.sin(t * 6 + tx) * 6;
    g.fillStyle = color;
    g.beginPath(); g.moveTo(tx + 2, roofY - 120); g.quadraticCurveTo(tx + 24, roofY - 116 + wv, tx + 44, roofY - 108); g.lineTo(tx + 2, roofY - 96); g.closePath(); g.fill();
    // cửa sổ sáng
    g.fillStyle = '#ffd86b';
    g.beginPath(); g.roundRect(tx - 9, (tx === x ? y - 72 : y - 40), 18, 24, 9); g.fill();
  }
}

export default () => {
  const teams = new Teams([
    { name: 'RỒNG', color: '#ff4d6d', emoji: '🐉', aliases: ['rong', 'do', 'red'] },
    { name: 'HỔ', color: '#3fa9ff', emoji: '🐯', aliases: ['ho', 'xanh', 'blue'] },
  ]);
  // phe 0 ở dưới đi lên, phe 1 ở trên đi xuống
  const baseY = [1250, 480];
  let units = [];
  let arrows = [];
  let bases;
  let phase = 'play';
  let endT = 0;
  let botT = 0;
  const likeAcc = [0, 0];
  let wins = [0, 0];
  const kills = new Map();
  const hitBase = [0, 0];

  function reset() {
    units = []; arrows = [];
    bases = [{ hp: BASE_HP }, { hp: BASE_HP }];
    phase = 'play';
  }
  function spawn(ti, type, owner) {
    const side = units.filter((u) => u.ti === ti);
    if (side.length >= CAP) {
      // quá đông: cường hoá 1 lính sẵn có thay vì sinh thêm
      const u = pick(side);
      u.maxHp *= 1.3; u.hp = u.maxHp; u.dmg *= 1.15; u.lvl = (u.lvl || 1) + 1;
      return u;
    }
    const d = UNITS[type];
    const u = { ti, type, x: rand(120, W - 120), y: baseY[ti] + (ti === 0 ? -60 : 60), hp: d.hp, maxHp: d.hp, dmg: d.dmg, cd: rand(0, d.cd), owner, emoji: pick(d.emoji), wob: rand(0, 6), hitT: 0, atkT: 0, seed: rand(0, 10), px: 0 };
    units.push(u);
    return u;
  }
  function win(ti, E) {
    phase = 'end'; endT = 8; wins[ti]++;
    E.saveRound('army_meta', { wins });
    E.banner(`${teams.defs[ti].emoji} PHE ${teams.defs[ti].name} CHIẾN THẮNG!`, 'Trận mới sau 8 giây', { color: teams.defs[ti].color, big: true, life: 5 });
    E.sfx.play('win'); E.fireworks(8);
    E.tts.say(`Phe ${teams.defs[ti].name} chiến thắng`, { priority: true, mood: 'hype' });
  }
  reset();

  return {
    title: '⚔️ ĐẠI CHIẾN RỒNG vs HỔ',
    rules: ['Comment 1 vào phe RỒNG 🐉 · 2 vào phe HỔ 🐯', 'Comment lần đầu = 1 chiến binh mang tên bạn', '❤️ 30 tim = 1 lính + hồi máu thành', '🌹 cung thủ · 🫰 3 cung thủ · 🍩 xe tăng · 🌌 RỒNG THẦN', 'Phá thành địch để thắng!'],
    guide: [{ e: '💬', k: 'Comment 1 / 2', v: 'Rồng / Hổ' }, { e: '❤️', k: '30 tim', v: '+1 lính' }, { e: '🌹', k: 'Hoa hồng', v: 'Cung thủ' }, { e: '🍩', k: 'Donut', v: 'Xe tăng' }, { e: '🌌', k: 'Ngân hà', v: 'RỒNG THẦN' }],
    atmos: { shadows: { y0: 330, a: 0.32, n: 3, speed: 14 }, sun: { x: 980, y: 40, color: '#fff3cf', rays: 6, a: 0.085, angle: -0.45, len: 1700, width: 170 }, motes: { kind: 'dust', n: 36, y0: 300, y1: 1450, a: 0.55 }, grade: { top: '#ffe2b0', bottom: '#3b4a7a', a: 0.32 } },
    hud: { feedMax: 3 },
    async init(E) { const m = await E.loadRound('army_meta'); if (m?.wins) wins = m.wins; },
    onCommand(cmd) { if (cmd === 'new-round') reset(); },
    onEvent(ev, E) {
      if (phase !== 'play') return;
      if (ev.type === 'comment') {
        const pi = teams.parse(ev.text);
        const fresh = !teams.members.has(ev.user.id) || pi >= 0;
        if (pi >= 0) teams.join(ev.user, pi);
        if (fresh) { const ti = teams.of(ev.user); spawn(ti, 'soldier', ev.user); E.sfx.play('pop'); }
        return;
      }
      if (ev.type === 'join') return;
      const ti = teams.of(ev.user);
      if (ev.type === 'like') {
        likeAcc[ti] += ev.count;
        while (likeAcc[ti] >= 30) { likeAcc[ti] -= 30; spawn(ti, 'soldier', ev.user); bases[ti].hp = Math.min(BASE_HP, bases[ti].hp + 40); }
      }
      if (ev.type === 'follow') spawn(ti, 'soldier', ev.user).hp *= 2;
      if (ev.type === 'share') { spawn(ti, 'archer', ev.user); spawn(ti, 'archer', ev.user); }
      if (ev.type === 'gift') {
        const t = ev.gift.tier;
        E.addScore(ev.user, ev.gift.coins * ev.count);
        const n = Math.min(12, ev.count);
        for (let i = 0; i < n; i++) {
          if (t === 1) spawn(ti, 'archer', ev.user);
          else if (t === 2) { spawn(ti, 'archer', ev.user); spawn(ti, 'archer', ev.user); spawn(ti, 'soldier', ev.user); }
          else if (t === 3) spawn(ti, 'tank', ev.user);
          else spawn(ti, 'dragon', ev.user);
        }
        if (t >= 4) { E.shake(30); E.sfx.play('boom'); }
      }
    },
    update(dt, E) {
      hitBase[0] = Math.max(0, hitBase[0] - dt); hitBase[1] = Math.max(0, hitBase[1] - dt);
      if (phase === 'end') { endT -= dt; if (endT <= 0) reset(); return; }
      // lính tự sinh đều đặn (bot) để trận không bao giờ đứng yên
      botT -= dt;
      if (botT <= 0) { botT = E.idleFor() > 5 ? 2 : 4; spawn(0, 'soldier', null); spawn(1, 'soldier', null); }
      for (const u of units) {
        const d = UNITS[u.type];
        u.cd -= dt; u.wob += dt * 8; u.hitT = Math.max(0, u.hitT - dt); u.atkT = Math.max(0, u.atkT - dt);
        // tìm địch gần nhất
        let best = null; let bd = 1e9;
        for (const o of units) {
          if (o.ti === u.ti || o.hp <= 0) continue;
          const dd = (o.x - u.x) ** 2 + (o.y - u.y) ** 2;
          if (dd < bd) { bd = dd; best = o; }
        }
        const dist = Math.sqrt(bd);
        const enemyBaseY = baseY[1 - u.ti];
        const distBase = Math.abs(u.y - enemyBaseY);
        if (best && dist < 420) {
          if (dist > d.range) { u.x += ((best.x - u.x) / dist) * d.speed * dt; u.y += ((best.y - u.y) / dist) * d.speed * dt; }
          else if (u.cd <= 0) {
            u.cd = d.cd; u.atkT = 0.3; u.face = best.x < u.x;
            if (u.type === 'archer') arrows.push({ x: u.x, y: u.y, tx: best, t: 0, dmg: u.dmg, ti: u.ti });
            else {
              const targets = d.splash ? units.filter((o) => o.ti !== u.ti && Math.hypot(o.x - best.x, o.y - best.y) < d.splash) : [best];
              for (const o of targets) { o.hp -= u.dmg; o.hitT = 0.15; if (o.hp <= 0) o.killer = u.owner; }
              if (d.splash) { const [bx, by, bk] = PJ(best.x, best.y); E.burst(bx, by, { n: 14, colors: ['#ff8c00', '#ffd23f'], speed: 300 }); E.ring(bx, by, { color: '#ff8c00', r: d.splash * 1.4 * bk }); E.shake(6); }
            }
          }
        } else if (distBase > 70) {
          u.y += (u.ti === 0 ? -1 : 1) * d.speed * dt;
          u.x += (W / 2 - u.x) * 0.05 * dt;
        } else if (u.cd <= 0) {
          u.cd = d.cd;
          bases[1 - u.ti].hp -= u.dmg; u.atkT = 0.3; hitBase[1 - u.ti] = 0.2;
          if (Math.random() < 0.3) E.sfx.play('hit');
        }
        u.x = clamp(u.x, 40, W - 40);
      }
      for (const a of arrows) {
        a.t += dt * 2.5;
        if (a.t >= 1) { a.tx.hp -= a.dmg; a.tx.hitT = 0.15; if (a.tx.hp <= 0 && !a.tx.killer) a.tx.killer = null; }
      }
      arrows = arrows.filter((a) => a.t < 1);
      const dead = units.filter((u) => u.hp <= 0);
      for (const u of dead) {
        if (u.type !== 'soldier') { const [bx, by] = PJ(u.x, u.y); E.burst(bx, by, { n: 10, speed: 250 }); }
        if (u.killer && !u.killer.isBot) { kills.set(u.killer.id, { user: u.killer, n: (kills.get(u.killer.id)?.n || 0) + 1 }); E.addScore(u.killer, 1); }
      }
      if (dead.length) units = units.filter((u) => u.hp > 0);
      if (bases[0].hp <= 0) win(1, E);
      else if (bases[1].hp <= 0) win(0, E);
    },
    draw(g, E) {
      const t = E.t;
      // ---- phối cảnh: logic y (380 xa -> 1330 gần) -> màn hình, kèm tỉ lệ k ----
      const pj = PJ;
      // ---- chiến trường ----
      const field = A.cached('army_field_tex', W, H, (cg) => {
        // bầu trời + núi xa phía chân trời
        const [, hy] = pj(0, 200);
        const sky = cg.createLinearGradient(0, 0, 0, hy);
        sky.addColorStop(0, '#5aa8f0'); sky.addColorStop(1, '#cfe9ff');
        cg.fillStyle = sky; cg.fillRect(0, 0, W, hy + 2);
        for (const [col, amp, base, fr] of [['#9db8d8', 90, hy - 40, 0.006], ['#7fa6c4', 60, hy - 12, 0.011]]) {
          cg.fillStyle = col; cg.beginPath(); cg.moveTo(0, hy + 2);
          for (let x = 0; x <= W; x += 20) cg.lineTo(x, base - Math.abs(Math.sin(x * fr + amp)) * amp);
          cg.lineTo(W, hy + 2); cg.closePath(); cg.fill();
        }
        cg.fillStyle = '#6f9b5c'; cg.beginPath(); cg.moveTo(0, hy + 2); for (let x = 0; x <= W; x += 30) cg.lineTo(x, hy - 14 - Math.sin(x * 0.02) * 8); cg.lineTo(W, hy + 2); cg.fill();
        // mặt đất thật: mỗi điểm ảnh chiếu ngược về toạ độ thế giới rồi lấy màu cỏ/đất theo nhiễu fbm,
        // nên vân cỏ nhỏ dần về phía xa đúng phối cảnh
        const pathOff = (ly) => Math.sin(ly / 170) * 50;
        const ground = T.paint(W, H - Math.floor(hy), 2, (sx, sy0) => {
          const sy = sy0 + Math.floor(hy);
          const k = Math.max(0.5, (sy + 371) / 1620);
          const q = (1 / k - 1 / 0.55) / (1 / 1.05 - 1 / 0.55);
          const ly = 380 + 950 * q; const wx = 540 + (sx - 540) / k;
          const e = Math.abs(wx - 540 - pathOff(ly)) - 125 + (T.fbm(wx * 0.03, ly * 0.03, 3) - 0.5) * 34;
          let c = T.grassAt(wx, ly);
          if (e < 26) {
            const d = T.dirtAt(wx, ly);
            const tt = Math.max(0, Math.min(1, (e + 8) / 16));
            c = [d[0] + (c[0] - d[0]) * tt, d[1] + (c[1] - d[1]) * tt, d[2] + (c[2] - d[2]) * tt];
            // cỏ mòn/tối sát mép đường
            if (e > 0) { const ao = 0.82 + 0.18 * (e / 26); c = [c[0] * ao, c[1] * ao, c[2] * ao]; }
          }
          // xa thì nhạt dần vào màu trời (phối cảnh không khí)
          const f = Math.max(0, Math.min(1, (1 - (k - 0.55) / 0.3))) * 0.45;
          return [c[0] + (205 - c[0]) * f, c[1] + (228 - c[1]) * f, c[2] + (240 - c[2]) * f];
        });
        cg.drawImage(ground, 0, Math.floor(hy));
        T.grassBlades(cg, pj, 9000, { z0: 330, z1: 1700, skip: (wx, wz) => Math.abs(wx - 540 - pathOff(wz)) < 140, seed: 4 });
        for (let i = 0; i < 260; i++) { const ly = 200 + Math.random() * 1500; const off = Math.sin(ly / 170) * 50; const [x, y, k] = pj(540 + off + (Math.random() - 0.5) * 220, ly); cg.fillStyle = 'rgba(90,60,30,0.35)'; cg.beginPath(); cg.ellipse(x, y, 7 * k, 4 * k, 0, 0, Math.PI * 2); cg.fill(); }
        // trang trí đặt trên mặt đất
        cg.textAlign = 'center'; cg.textBaseline = 'alphabetic';
        const deco = [];
        for (let i = 0; i < 60; i++) { const lx = A.sr(i, 3) * 1400 - 160; const ly = 260 + A.sr(i, 7) * 1350; if (Math.abs(lx - 540 - Math.sin(ly / 170) * 50) < 190) continue; deco.push([lx, ly, ['🌼', '🪨', '🌿', '🌸', '🍄', '🌳', '🌲', '🌳'][i % 8]]); }
        deco.sort((a, b) => a[1] - b[1]);
        for (const [lx, ly, e] of deco) { const [x, y, k] = pj(lx, ly); const big = e === '🌳' || e === '🌲'; const s = (big ? 110 : 40) * k; cg.fillStyle = 'rgba(0,0,0,0.25)'; cg.beginPath(); cg.ellipse(x, y, s * 0.35, s * 0.1, 0, 0, Math.PI * 2); cg.fill(); cg.font = `${s}px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji'`; cg.fillText(e, x, y + s * 0.08); }
        // sương mù xa (phối cảnh không khí)
        const fog = cg.createLinearGradient(0, 0, 0, 900); fog.addColorStop(0, 'rgba(210,235,255,0.55)'); fog.addColorStop(1, 'rgba(210,235,255,0)');
        cg.fillStyle = fog; cg.fillRect(0, 0, W, 900);
      });
      g.drawImage(field, 0, 0);
      A.clouds(g, t, { n: 4, y0: 60, y1: 330, speed: 10, a: 0.85, seed: 12, scale: 0.7 });
      // ánh sáng phe (gần/xa)
      for (let ti = 0; ti < 2; ti++) {
        const gr = g.createLinearGradient(0, ti === 0 ? H : 0, 0, ti === 0 ? 1000 : 760);
        gr.addColorStop(0, A.alpha(teams.defs[ti].color, 0.3)); gr.addColorStop(1, A.alpha(teams.defs[ti].color, 0));
        g.fillStyle = gr; g.fillRect(0, ti === 0 ? 1000 : 0, W, ti === 0 ? H - 1000 : 760);
      }
      // ---- vẽ mọi thứ theo chiều sâu: lâu đài xa, quân, lâu đài gần ----
      const drawCastle = (ti) => {
        const def = teams.defs[ti];
        const ly = ti === 0 ? 1335 : 395;
        const [x, y, k] = pj(540, ly + 80);
        g.save(); g.translate(x, y); g.scale(k, k); g.translate(-540, -(ly + 80));
        castle(g, E, 540, ly, def.color, hitBase[ti], t, ti);
        g.restore();
      };
      drawCastle(1);
      const sorted = [...units].sort((a, b) => a.y - b.y);
      const many = units.length > 60;
      for (const u of sorted) {
        const def = teams.defs[u.ti];
        const tc = def.color;
        const [sx, sy, k] = pj(u.x, u.y);
        const body = A.mix(tc, u.owner ? A.colorOf(u.owner.id) : '#ffffff', 0.35);
        const atk = u.atkT > 0;
        const flip = u.face ?? (u.ti === 1);
        if (u.type === 'dragon') {
          A.glow(g, tc, sx, sy - 40 * k, 280 * k, 0.6);
          A.contactShadow(g, sx, sy + 40 * k, 160 * k, 36 * k, 0.8);
          const fly = Math.sin(u.wob * 0.5) * 14 * k;
          E.emoji('🐉', sx, sy - 30 * k + fly, 160 * k * (u.hitT > 0 ? 1.08 : 1), Math.sin(u.wob * 0.3) * 0.08);
          if (atk) { A.glow(g, '#ff9a3d', sx + (flip ? -100 : 100) * k, sy - 20 * k, 200 * k, 0.8); E.emoji('🔥', sx + (flip ? -100 : 100) * k, sy - 20 * k, 90 * k); }
        } else {
          const size = (u.type === 'tank' ? 96 : 68) * k;
          let pose = 'walk'; let tt = t;
          if (atk) { pose = 'attack'; const p = 0.4 + (1 - u.atkT / 0.3) * 0.35; tt = (p - u.seed * 0.17) / 1.9; }
          else if (u.hitT > 0) pose = 'hurt';
          const r = A.chibi(g, sx, sy + 22 * k, size, { color: body, t: tt, seed: u.seed, flip, pose, face: atk ? 'angry' : 'determined', hat: u.type === 'archer' ? 'cap' : 'helmet', hatColor: tc, hurt: u.hitT > 0, accent: A.dark(tc, 0.1) });
          if (u.type === 'soldier') E.emoji('🗡️', r.hand.x, r.hand.y - 6 * k, 44 * k, (flip ? -1 : 1) * (atk ? 0.4 + r.weapon * 0.6 : 0.5));
          else if (u.type === 'archer') E.emoji('🏹', r.hand.x, r.hand.y, 42 * k, flip ? Math.PI : 0);
          else E.emoji('🛡️', r.hand.x, r.hand.y - 4 * k, 60 * k);
        }
        const d = UNITS[u.type];
        if (u.hp < u.maxHp) { const bw = 56 * k; const by = sy - d.size * 1.05 * k; g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(sx - bw / 2, by, bw, 9 * k); g.fillStyle = u.hp / u.maxHp < 0.35 ? '#ff4d4d' : '#7dff8a'; g.fillRect(sx - bw / 2 + 1, by + 1, (bw - 2) * clamp(u.hp / u.maxHp, 0, 1), 7 * k); }
        if (u.owner && (u.type !== 'soldier' || !many)) A.queueTag(g, u.owner.name, sx, sy + 46 * k, { size: Math.round(14 + 6 * k), maxWidth: 110, bg: A.alpha(A.dark(tc, 0.45), 0.8) }, k + (u.type !== 'soldier' ? 2 : 0));
        if (u.lvl > 1) E.text(`⭐${u.lvl}`, sx + 34 * k, sy - 40 * k, { size: 20, color: '#ffd23f', stroke: 4, weight: 800 });
      }
      // mũi tên bay theo đường cong trong không gian
      g.lineCap = 'round';
      for (const a of arrows) {
        const at = (tt0) => { const lx = a.x + (a.tx.x - a.x) * tt0; const ly = a.y + (a.tx.y - a.y) * tt0; const [x, y, k] = pj(lx, ly); return [x, y - Math.sin(tt0 * Math.PI) * 90 * k - 30 * k, k]; };
        const [x, y, k] = at(a.t); const [nx, ny] = at(Math.min(1, a.t + 0.05));
        A.contactShadow(g, x, pj(a.x + (a.tx.x - a.x) * a.t, a.y + (a.tx.y - a.y) * a.t)[1], 30 * k, 8 * k, 0.4);
        g.save(); g.translate(x, y); g.rotate(Math.atan2(ny - y, nx - x)); g.scale(k, k);
        g.strokeStyle = '#6b4a2b'; g.lineWidth = 4; g.beginPath(); g.moveTo(-22, 0); g.lineTo(10, 0); g.stroke();
        g.fillStyle = '#dfe6ee'; g.beginPath(); g.moveTo(16, 0); g.lineTo(6, -6); g.lineTo(6, 6); g.fill();
        g.fillStyle = A.light(teams.defs[a.ti].color, 0.2); g.fillRect(-24, -4, 8, 8);
        g.restore();
      }
      drawCastle(0);
      A.flushTags(g, [[W / 2 - 200, 578, 400, 44], [W / 2 - 200, 1083, 400, 44]]); // nhãn tên không chen vào thanh máu thành
      // thanh máu thành (cố định trên màn hình để dễ đọc)
      for (let ti = 0; ti < 2; ti++) {
        const def = teams.defs[ti];
        const pct = Math.max(0, bases[ti].hp) / BASE_HP;
        const by = ti === 0 ? 1105 : 600;
        A.glass(g, W / 2 - 200, by - 22, 400, 44, { r: 22, a: 0.8, shadow: false, lw: 2, accent: def.color });
        A.meter(g, W / 2 - 190, by - 12, 380, 24, pct, pct < 0.3 ? '#ff3d3d' : def.color, { t });
        E.text(`${def.emoji} ${def.name} · ${fmt(Math.max(0, bases[ti].hp))}`, W / 2, by, { size: 22, weight: 800, stroke: 4 });
      }
      // ---- tỉ số + chiến binh xuất sắc ----
      A.glass(g, 24, SAFE.contentTop + 8, 250, 120, { r: 26, a: 0.8, accent: '#ffd23f' });
      E.text('🏆 TỈ SỐ', 149, SAFE.contentTop + 38, { size: 26, color: '#ffd23f', weight: 800, stroke: 0 });
      A.fancyText(g, String(wins[0]), 62, SAFE.contentTop + 90, { size: 56, maxWidth: 70, colors: ['#fff', teams.defs[0].color] });
      E.text(teams.defs[0].emoji + ' vs ' + teams.defs[1].emoji, 149, SAFE.contentTop + 90, { size: 22, stroke: 0, maxWidth: 104 });
      A.fancyText(g, String(wins[1]), 236, SAFE.contentTop + 90, { size: 56, maxWidth: 70, colors: ['#fff', teams.defs[1].color] });
      const top = [...kills.values()].sort((a, b) => b.n - a.n).slice(0, 3);
      if (top.length) {
        A.glass(g, 24, SAFE.contentTop + 140, 250, 50 + top.length * 46, { r: 22, a: 0.78 });
        E.text('🎖️ Hạ gục nhiều', 149, SAFE.contentTop + 168, { size: 22, color: '#ffd23f', weight: 800, stroke: 0 });
        top.forEach((kk, i) => {
          const yy = SAFE.contentTop + 212 + i * 46;
          E.avatar(kk.user, 52, yy, 18, ['#ffd23f', '#ddd', '#e09a5a'][i]);
          E.text(kk.user.name, 80, yy, { size: 22, align: 'left', stroke: 0, maxWidth: 130, weight: 700 });
          E.text(`${kk.n}`, 260, yy, { size: 22, align: 'right', stroke: 0, color: '#ff9aa8', weight: 800 });
        });
      }
      for (let ti = 0; ti < 2; ti++) {
        const n = units.filter((u) => u.ti === ti).length;
        E.text(`${teams.defs[ti].emoji} ${n} quân · 👥 ${teams.counts[ti]}`, W - 30, ti === 0 ? 1190 : 620, { size: 26, align: 'right', weight: 800, color: A.light(teams.defs[ti].color, 0.4), stroke: 5 });
      }
    },
  };
};
