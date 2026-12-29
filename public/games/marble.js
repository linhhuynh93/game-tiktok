// 2. ĐUA BI TỈNH THÀNH (vật lý matter-js)
// Cả 34 tỉnh thành cùng đua một trận. Người xem comment tên tỉnh để cổ vũ; vị trí xuất phát xáo ngẫu nhiên mỗi trận.
import { W, H, Teams, rand, clamp, fmt, A, SAFE, ease } from '/core/engine.js';
import { PROVINCES, findProvince } from '/data/provinces.js';

// 34 màu khác nhau, hai tỉnh liền nhau trong danh sách lệch hẳn tông
const hsl = (h, sat, l) => { const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
const FIELD = PROVINCES.map((p, i) => ({ ...p, color: hsl((i * 137.5) % 360, 0.72, [0.5, 0.42, 0.58][i % 3]) }));
// Công bằng cho mọi vị trí xuất phát (đo bằng cách chạy thử nhiều trận):
//  bi ở chỗ đường xa hơn được thả sớm hơn đúng bằng thời gian đi thêm, cộng một khoảng ngẫu nhiên `mix` giây;
//  trên độ cao GHOST_Y bi đi xuyên qua nhau nên không ai bị chặn từ đầu;
//  rb = bi dẫn đầu chịu thêm sức cản để cuộc đua sát nhau
//  rbEnd = mức đó ở nửa sau, để đoạn cuối bám nhau sát nút
const FAIR = { mix: 3, rb: 0.002, rbEnd: 0.01 };
const LEVEL_Y = 520, LEVEL_H = 440, LEVELS = 30, TILT = 0.17;
const SPRINT = 4; // số tầng nước rút trước vạch đích
const GHOST_Y = LEVEL_Y + 2 * LEVEL_H - 60; // hai tầng đầu là đường trơn
const KINDS = ['peg', 'spin', 'pad', 'bump', 'fan', 'gate', 'portal'];
const GHOST = { category: 2, mask: 1 }, SOLID = { category: 4, mask: 1 | 4 };
const COLS = 7; // lưới xuất phát 7 cột x 5 hàng
const byCode = (code) => PROVINCES.find((p) => p.code === code);
const norm = (s) => String(s).toLowerCase();
const R = 28;

export default () => {
  const { Engine: ME, Bodies, Composite, Body } = window.Matter;
  const field = FIELD;
  const teams = new Teams(field); // giữ nguyên qua các trận nên người xem luôn ở đội của tỉnh mình
  const CAM_MIN = -380;
  let eng, marbles, statics, spinners, finishY, camY = 0, phase = 'count', phaseT = 5, order = [], wins = {};
  let firstFinishT = 0;
  let pads = [], kicks = [], gates = [], portals = [];
  let called = {}, slowT = 0, leadId = -1, leadT = 0, leadCd = 0, rocketT = 0, sayCd = 0, gateT = 0;

  // người chưa chọn tỉnh mà thả tim / tặng quà: xếp ngẫu nhiên vào một tỉnh và báo cho họ biết
  function teamOf(user, E) {
    if (!teams.members.has(user.id)) {
      const i = Math.floor(Math.random() * field.length);
      teams.join(user, i);
      E.float(`${user.name} cổ vũ ${field[i].flag} ${field[i].name}`, W / 2, floatY(), { size: 34 });
    }
    return teams.members.get(user.id);
  }

  // xoay vòng 4 hàng để nhiều người comment cùng lúc không đè chữ lên nhau
  let floatI = 0;
  const floatY = () => 1330 - (floatI++ % 4) * 50;

  function platform(i) {
    const left = i % 2 === 0; const len = 880;
    const b = Bodies.rectangle(left ? len / 2 - 10 : W - len / 2 + 10, LEVEL_Y + i * LEVEL_H, len, 24, { isStatic: true, angle: left ? TILT : -TILT, friction: 0.002, label: 'plat' });
    b.w = len; b.h = 24; b.lv = i;
    return b;
  }
  const surface = (i, x) => LEVEL_Y + i * LEVEL_H + (x - (i % 2 === 0 ? 430 : W - 430)) * Math.tan(TILT) * (i % 2 === 0 ? 1 : -1);
  const slotX = (sl) => 105 + (sl % COLS) * 143;
  const slotY = (sl) => -95 + Math.floor(sl / COLS) * 112;
  const ball = (sl, filter) => Bodies.circle(slotX(sl), slotY(sl), R, { restitution: 0.45, friction: 0.002, frictionAir: 0.004, density: 0.002, collisionFilter: { group: 0, ...filter } });

  // thời gian (trung vị) mỗi ô xuất phát cần để qua hai tầng đầu: chạy thử 21 lượt một lần rồi nhớ
  let travel = null;
  function measureTravel() {
    const RUNS = 21;
    const all = field.map(() => []);
    for (let r = 0; r < RUNS; r++) {
      const e2 = ME.create({ gravity: { x: 0, y: 1.1 } });
      Composite.add(e2.world, [platform(0), platform(1), Bodies.rectangle(-200, 600, 400, 4000, { isStatic: true }), Bodies.rectangle(W + 200, 600, 400, 4000, { isStatic: true })]);
      const bs = field.map((_, sl) => { const b = ball(sl, GHOST); Body.setVelocity(b, { x: rand(-1, 1), y: 0 }); return b; });
      Composite.add(e2.world, bs);
      const at = bs.map(() => 0);
      for (let i = 1; i < 1200 && at.includes(0); i++) { ME.update(e2, 1000 / 60); bs.forEach((b, k) => { if (!at[k] && b.position.y > GHOST_Y) at[k] = i / 60; }); }
      at.forEach((a, k) => all[k].push(a || 20));
    }
    travel = all.map((a) => a.sort((x, y) => x - y)[RUNS >> 1]);
  }

  function build() {
    if (!travel) measureTravel();
    const slowest = Math.max(...travel);
    eng = ME.create({ gravity: { x: 0, y: 1.1 } });
    statics = [];
    spinners = [];
    pads = []; gates = []; portals = [];
    called = {}; slowT = 0; leadId = -1; leadT = 0; leadCd = 6; rocketT = 14; sayCd = 0;
    // 24 tầng có chướng ngại: mỗi loại ít nhất 3 lần, thứ tự xáo mỗi trận
    const deck = Array.from({ length: LEVELS - 2 - SPRINT }, (_, i) => KINDS[i % KINDS.length]).map((k) => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    let y = LEVEL_Y;
    for (let i = 0; i < LEVELS; i++) {
      const dir = i % 2 === 0 ? 1 : -1; // 1 = dốc xuống bên phải
      const plat = platform(i); statics.push(plat);
      const kind = i < 2 ? '' : i >= LEVELS - SPRINT ? 'sprint' : deck[i - 2];
      const shaft = dir > 0 ? 973 : 107; // tâm khe rơi: bi nào cũng phải đi qua đây
      const add = (b) => { b.kind = kind; b.lv = i; b.hits = 0; b.hitT = 0; statics.push(b); return b; };
      if (kind === 'peg') for (const [dx, dy] of [[0, 125], [-62, 225], [62, 225]]) add(Bodies.circle(shaft + dx, y + dy, 16, { isStatic: true, restitution: 0.9, label: 'peg' }));
      if (kind === 'bump') add(Bodies.circle(shaft + rand(-8, 8), y + 185, 38, { isStatic: true, restitution: 0.9, label: 'bump' }));
      if (kind === 'spin' || kind === 'fan') {
        // spin: thanh xoay chắn khe rơi; fan: cánh quạt quét trên mặt dốc, đầu cánh hất bi đi tới
        const w = kind === 'spin' ? 130 : 160;
        const sp = add(kind === 'spin' ? Bodies.rectangle(shaft, y + 190, w, 18, { isStatic: true, label: 'spin' }) : Bodies.rectangle(plat.position.x, y - 112, w, 18, { isStatic: true, label: 'spin' }));
        sp.w = w; sp.h = 18;
        sp.spinSpeed = kind === 'fan' ? -dir * rand(2.4, 3.2) : rand(1.6, 2.4) * (Math.random() < 0.5 ? -1 : 1);
        spinners.push(sp);
      }
      if (kind === 'gate') { const gt = add(Bodies.rectangle(shaft, y + 195, 62, 62, { isStatic: true, angle: Math.PI / 4, restitution: 0.6, label: 'gate' })); gt.x0 = shaft; gt.ph = rand(0, 6); gates.push(gt); }
      if (kind === 'portal') portals.push({ kind, x: shaft, y: y + 190, lv: i, ph: rand(0, 5), hits: 0, hitT: 0 });
      const pad = (dx) => pads.push({ kind, x: plat.position.x + dx, y, cx: plat.position.x, dir, lv: i, hits: 0, hitT: 0 });
      if (kind === 'pad') pad(rand(-120, 120));
      if (kind === 'sprint') { pad(-200); pad(170); }
      y += LEVEL_H;
    }
    finishY = y + 80;
    statics.push(Bodies.rectangle(W / 2, finishY + 280, W, 200, { isStatic: true, label: 'floor' }));
    statics.push(Bodies.rectangle(-200, finishY / 2, 400, finishY + 1200, { isStatic: true, label: 'wall' }));
    statics.push(Bodies.rectangle(W + 200, finishY / 2, 400, finishY + 1200, { isStatic: true, label: 'wall' }));
    Composite.add(eng.world, statics);
    kicks = [];
    Matter.Events.on(eng, 'collisionStart', (ev) => {
      for (const { bodyA, bodyB } of ev.pairs) {
        const ob = bodyA.kind ? bodyA : bodyB.kind ? bodyB : null;
        if (!ob) continue;
        ob.hits++; ob.hitT = 0.25;
        if (ob.label === 'bump') kicks.push({ ob, ball: ob === bodyA ? bodyB : bodyA });
      }
    });
    const slots = field.map((_, i) => i).map((i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    marbles = field.map((c, i) => {
      const sl = slots[i];
      const b = ball(sl, GHOST);
      Composite.add(eng.world, b);
      return { c, b, ti: i, row: Math.floor(sl / COLS), col: sl % COLS, wait: slowest - travel[sl] + Math.random() * FAIR.mix, held: true, done: false, rank: 0, stuckT: 0, boostT: 0, trail: [] };
    });
    Body.setStatic && marbles.forEach((m) => Body.setStatic(m.b, true)); // giữ ở vạch xuất phát
    order = [];
    firstFinishT = 0; // không đặt lại thì trận sau kết thúc ngay khi vừa xuất phát
    camY = CAM_MIN;
    phase = 'count';
    phaseT = 8; // đủ lâu để tìm tỉnh mình trong 34 bi
  }

  // những khoảnh khắc kịch tính: vượt mặt, nửa đường, nước rút, ảnh đích, tên lửa may mắn
  function drama(dt, E) {
    leadCd -= dt; sayCd -= dt; rocketT -= dt;
    const say = (text, cd = 22) => { if (sayCd > 0 || !E.tts.idle()) return; sayCd = cd; E.tts.say(text, { mood: 'hype' }); };
    const L = leader();
    const y = L.b.position.y;
    if (order.length) return;
    const ranked = [...marbles].sort((a, b) => b.b.position.y - a.b.position.y);
    if (raceT > 16) {
      if (L.ti === leadId) leadT = 0;
      else if ((leadT += dt) > 0.7) { // giữ được ngôi đầu một chút mới tính, tránh báo liên tục
        if (leadId >= 0 && leadCd <= 0) {
          leadCd = 7;
          E.float(`🔥 ${L.c.flag} ${L.c.name} VƯỢT LÊN DẪN ĐẦU!`, W / 2, 1130, { size: 46, color: '#ffd23f', life: 2.2 });
          E.sfx.play('whoosh');
          say(`${L.c.name} vượt lên dẫn đầu rồi!`);
        }
        leadId = L.ti; leadT = 0;
      }
      if (rocketT <= 0 && y < finishY - (SPRINT + 1) * LEVEL_H) { // mỗi tỉnh ngoài top 5 đều có cơ hội như nhau
        rocketT = rand(13, 19);
        const m = ranked[5 + Math.floor(Math.random() * (ranked.length - 5))];
        for (let i = 0; i < 4; i++) setTimeout(() => { if (phase === 'race' && marbles.includes(m)) boost(m, 14, E); }, i * 450);
        E.float(`🚀 Tên lửa may mắn: ${m.c.flag} ${m.c.name} bứt phá!`, W / 2, 1190, { size: 38, color: '#9fe6ff', life: 2.4 });
        E.sfx.play('whoosh');
      }
    }
    if (!called.half && y > finishY * 0.5) { called.half = 1; E.float('⏱️ ĐÃ QUA NỬA ĐƯỜNG!', W / 2, 1070, { size: 50, color: '#fff', life: 2.2 }); say(`Đã qua nửa đường, ${L.c.name} đang dẫn đầu!`); }
    if (!called.sprint && y > LEVEL_Y + (LEVELS - SPRINT) * LEVEL_H - 120) {
      called.sprint = 1; sayCd = 0;
      E.banner('🔥 NƯỚC RÚT!', `${ranked[0].c.name} · ${ranked[1].c.name} · ${ranked[2].c.name}`, { color: '#ff6b3d', big: true, life: 2.6 });
      E.sfx.play('boom'); E.shake(10);
    }
    if (!called.photo && y > finishY - 300) { called.photo = 1; slowT = 2.2; }
  }

  let raceT = 0;
  const portalOpen = (p) => (gateT + p.ph) % 5 < 2.6; // mở 2,6 giây, đóng 2,4 giây
  // chướng ngại vật: ghi nhận va chạm, hất bi khỏi nút nảy, tăng tốc trên mũi tên
  function obstacles(dt) {
    for (const o of kicks.splice(0)) {
      const dx = o.ball.position.x - o.ob.position.x, dy = o.ball.position.y - o.ob.position.y, d = Math.hypot(dx, dy) || 1;
      Body.setVelocity(o.ball, { x: (dx / d) * 11, y: (dy / d) * 9 });
    }
    for (const b of statics) if (b.hitT > 0) b.hitT -= dt;
    for (const p of portals) {
      if (p.hitT > 0) p.hitT -= dt;
      if (!portalOpen(p)) continue;
      for (const m of marbles) {
        if (m.held || m.done || Math.hypot(m.b.position.x - p.x, m.b.position.y - p.y) > 58) continue;
        // qua cổng: nhảy thẳng tới khe rơi của tầng kế
        p.hits++; p.hitT = 0.5; m.boostT = 0.6; m.trail = [];
        Body.setPosition(m.b, { x: (p.lv % 2 === 0 ? 107 : 973) + rand(-40, 40), y: LEVEL_Y + (p.lv + 1) * LEVEL_H + 50 });
        Body.setVelocity(m.b, { x: 0, y: 3 });
      }
    }
    for (const p of pads) {
      if (p.hitT > 0) p.hitT -= dt;
      for (const m of marbles) {
        if (m.held || m.done || m.pad === p || Math.abs(m.b.position.x - p.x) > 70) continue;
        const surf = p.y + (m.b.position.x - p.cx) * Math.tan(TILT) * p.dir;
        if (surf - m.b.position.y > 0 && surf - m.b.position.y < 60) {
          m.pad = p; p.hits++; p.hitT = 0.4; m.boostT = 0.5;
          const v = Math.min(16, Math.hypot(m.b.velocity.x, m.b.velocity.y) + 8);
          Body.setVelocity(m.b, { x: Math.cos(TILT) * v * p.dir, y: Math.sin(TILT) * v });
        }
      }
    }
  }
  function release() { raceT = 0; phase = 'race'; }
  function balance(dt) {
    raceT += dt;
    const lead = leader().b.position.y;
    for (const m of marbles) {
      if (m.held) {
        if (raceT < m.wait) continue;
        m.held = false;
        Body.setStatic(m.b, false);
        Body.setVelocity(m.b, { x: rand(-1, 1), y: 0 });
      }
      // chỉ đặc lại khi không đang nằm chồng lên bi khác, tránh bị đẩy văng
      if (m.b.collisionFilter.category === GHOST.category && m.b.position.y > GHOST_Y && (m.b.position.y > GHOST_Y + 1200 || !marbles.some((o) => o !== m && o.b.collisionFilter.category === SOLID.category && Math.hypot(o.b.position.x - m.b.position.x, o.b.position.y - m.b.position.y) < R * 2))) m.b.collisionFilter = { group: 0, ...SOLID };
      const behind = m.done ? 0 : clamp((lead - m.b.position.y) / 900, 0, 1);
      const ghost = m.b.collisionFilter.category === GHOST.category; // đoạn đầu giữ đúng điều kiện lúc đo thời gian bù
      m.b.frictionAir = 0.004 + (m.done || ghost ? 0 : (lead > finishY * 0.5 ? FAIR.rbEnd : FAIR.rb) * (1 - behind));
    }
  }

  function leader() {
    const alive = marbles.filter((m) => !m.done);
    return alive.sort((a, b) => b.b.position.y - a.b.position.y)[0] || marbles[0];
  }

  function boost(m, power, E, label) {
    if (phase !== 'race' || m.done || m.held) return;
    const v = m.b.velocity;
    const k = clamp(power, 0, 30);
    // đang ở trên dốc thì đẩy tới trước theo mặt dốc, đang rơi thì đẩy xuống
    const { x, y } = m.b.position;
    let i = 0; while (i < LEVELS && surface(i, x) < y) i++;
    const dir = i % 2 === 0 ? 1 : -1;
    const onSlope = i < LEVELS && (dir > 0 ? x < 850 : x > W - 850);
    const cap = (n) => clamp(n, -20, 20);
    Body.setVelocity(m.b, onSlope ? { x: cap(v.x + dir * k * Math.cos(TILT)), y: cap(v.y + k * Math.sin(TILT)) } : { x: v.x * 0.5 + rand(-1, 1), y: cap(v.y + k) });
    m.boostT = 0.8;
    if (label) E.float(label, m.b.position.x, m.b.position.y - camY - 60, { color: m.c.color === '#ffffff' ? '#ffd23f' : m.c.color, size: 40 });
  }

  return {
    title: '🏁 ĐUA BI TỈNH THÀNH',
    rules: ['Comment tên tỉnh của bạn để cổ vũ', 'Cả 34 tỉnh thành cùng đua, tỉnh nào sẽ về nhất?', '❤️ Thả tim = đẩy bi của tỉnh bạn', '🎁 Quà = TĂNG TỐC · 🍩 Donut = ném BOM vào bi dẫn đầu', '🏆 Tỉnh về nhất được +1 sao trên bảng tổng'],
    guide: [{ e: '💬', k: 'Tên tỉnh', v: 'Cổ vũ' }, { e: '❤️', k: 'Thả tim', v: 'Đẩy bi' }, { e: '🌹', k: 'Quà', v: 'TĂNG TỐC' }, { e: '🍩', k: 'Donut', v: 'Ném BOM' }, { e: '🏆', k: 'Về nhất', v: '+1 sao' }],
    atmos: { motes: { kind: 'sparkle', n: 22, a: 0.5 }, grade: { top: '#ffe0b0', bottom: '#30306a', a: 0.25 } },
    hud: { gifters: false },
    debug: () => ({ field, teams, build, phase, marbles, order, FAIR, obs: [...statics.filter((b) => b.kind), ...pads, ...portals] }), // dùng khi kiểm thử
    async init(E) {
      build();
      wins = (await E.loadRound('marble_tinh')) || {};
    },
    onCommand(cmd) { if (cmd === 'new-round') build(); },
    onEvent(ev, E) {
      if (ev.type === 'comment') {
        const hit = findProvince(ev.text);
        if (!hit) return;
        const c = hit.p;
        // tên trước sáp nhập thì ghi cả hai cho người xem khỏi thắc mắc
        const label = hit.said === c.name || norm(hit.said) === norm(c.name) ? c.name : `${hit.said} (${c.name})`;
        const ti = field.findIndex((x) => x.code === c.code);
        if (teams.join(ev.user, ti)) E.float(`${ev.user.name} cổ vũ ${c.flag} ${label}`, W / 2, floatY(), { size: 34 });
        return;
      }
      if (ev.type === 'join') return;
      const m = marbles[teamOf(ev.user, E)];
      if (ev.type === 'like') boost(m, Math.min(6, ev.count * 0.4), E);
      if (ev.type === 'follow' || ev.type === 'share') boost(m, 8, E, '⚡');
      if (ev.type === 'gift') {
        const t = ev.gift.tier;
        E.addScore(ev.user, ev.gift.coins * ev.count);
        boost(m, 8 + t * 5, E, `🚀 ${ev.user.name}`);
        if (t >= 3) {
          const L = leader();
          if (L !== m && !L.done && phase === 'race') {
            Body.setVelocity(L.b, { x: rand(-14, 14), y: -18 });
            E.burst(L.b.position.x, L.b.position.y - camY, { n: 40, colors: ['#ff8c00', '#ffd23f', '#fff'] });
            E.sfx.play('boom');
            E.shake(18);
            E.float(`💣 BOM vào ${L.c.name}!`, W / 2, 700, { size: 54, color: '#ff8c00' });
          }
        }
      }
    },
    update(dt, E) {
      if (phase === 'count') {
        const before = Math.ceil(phaseT);
        phaseT -= dt;
        if (Math.ceil(phaseT) !== before && phaseT > 0) E.sfx.play('tick');
        if (phaseT <= 0) { release(); E.sfx.play('whoosh'); }
      }
      if (phase === 'race') { balance(dt); drama(dt, E); }
      // máy chậm thì chia đôi bước tính để bi không xuyên tường
      const real = dt;
      if (slowT > 0) { slowT -= real; dt *= 0.4; } // tua chậm khoảnh khắc cán đích
      const h = Math.min(dt, 1 / 30); const sub = h > 0.02 ? 2 : 1;
      for (let i = 0; i < sub; i++) {
        for (const s of spinners) Body.setAngle(s, s.angle + (s.spinSpeed * h) / sub, true); // true = thanh xoay truyền lực, hất được bi
        gateT += h / sub;
        for (const gt of gates) Body.setPosition(gt, { x: gt.x0 + Math.sin(gateT * 2.2 + gt.ph) * 42, y: gt.position.y }, true);
        ME.update(eng, (h / sub) * 1000);
      }
      obstacles(dt);
      if (phase === 'race') {
        for (const m of marbles) {
          if (m.done || m.held) continue;
          m.boostT = Math.max(0, m.boostT - dt);
          const sp = Math.hypot(m.b.velocity.x, m.b.velocity.y);
          m.stuckT = sp < 0.4 ? m.stuckT + dt : 0;
          if (m.stuckT > 1.5) { Body.setVelocity(m.b, { x: rand(-6, 6), y: -4 }); m.stuckT = 0; }
          if (m.b.position.y > finishY) {
            m.done = true;
            order.push(m);
            m.rank = order.length;
            if (m.rank === 1) {
              firstFinishT = 0; slowT = 0;
              wins[m.c.code] = (wins[m.c.code] || 0) + 1;
              E.saveRound('marble_tinh', wins);
              E.banner(`${m.c.flag} ${m.c.name} VỀ NHẤT!`, 'Cảm ơn các cổ động viên!', { color: '#ffd23f', big: true, life: 5 });
              E.tts.say(`${m.c.name} về nhất`, { priority: true, mood: 'hype' });
              E.sfx.play('win');
              E.fireworks(6);
            } else E.sfx.play('ding');
          }
        }
        if (order.length) firstFinishT += dt;
        if (order.length === marbles.length || firstFinishT > 30) { phase = 'result'; phaseT = 9; }
        // nếu phòng vắng, bot thỉnh thoảng đẩy 1 bi ngẫu nhiên
        if (E.idleFor() > 5 && Math.random() < dt * 0.6) boost(marbles[Math.floor(Math.random() * marbles.length)], 6, E);
      } else if (phase === 'result') {
        phaseT -= dt;
        if (phaseT <= 0) build();
      }
      // camera theo bi dẫn đầu chưa về đích
      const L = leader();
      // bi dẫn đầu nằm ở phần dưới màn hình để thấy cả đoàn phía sau; vạch đích nằm trên thanh "cách tham gia"
      // đã có tỉnh về đích thì đứng yên ở vạch đích để xem các tỉnh còn lại cán đích
      const want = order.length ? finishY - 1000 : clamp(L.b.position.y - 1200, CAM_MIN, finishY - 1000);
      camY += (want - camY) * Math.min(1, dt * 3);
    },
    draw(g, E) {
      const t = E.t;
      // ---- nền đổi theo độ sâu: trời xanh -> hoàng hôn -> đêm sao ----
      const depth = clamp(camY / Math.max(1, finishY - 1200), 0, 1);
      const stops = [['#2fa8ff', '#bfeaff'], ['#7a4dff', '#ffb0d6'], ['#140c3a', '#3b2a78']];
      const seg = depth < 0.5 ? 0 : 1;
      const k = depth < 0.5 ? depth / 0.5 : (depth - 0.5) / 0.5;
      const top = A.mix(stops[seg][0], stops[seg + 1][0], k);
      const bot = A.mix(stops[seg][1], stops[seg + 1][1], k);
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, top); bg.addColorStop(1, bot);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      if (depth > 0.55) { g.globalAlpha = (depth - 0.55) / 0.45; A.stars(g, t, { n: 90, seed: 8 }); g.globalAlpha = 1; }
      if (depth < 0.4) A.glow(g, '#fff6c0', 860, 420 - camY * 0.1, 420, 0.7 - depth);
      // mây trôi parallax
      g.save();
      const off = -((camY * 0.25) % 1600);
      g.translate(0, off);
      A.clouds(g, t, { n: 5, y0: 100, y1: 1500, a: 0.75 * (1 - depth * 0.7), seed: 6, scale: 0.9 });
      g.translate(0, 1600);
      A.clouds(g, t, { n: 5, y0: 100, y1: 1500, a: 0.75 * (1 - depth * 0.7), seed: 6, scale: 0.9 });
      g.restore();
      g.save();
      g.translate(0, -camY);
      // ---- vạch đích + cổng ----
      for (let x = 0; x < W; x += 40) for (let r = 0; r < 2; r++) { g.fillStyle = (x / 40 + r) % 2 ? '#fff' : '#111'; g.fillRect(x, finishY + r * 20, 40, 20); }
      A.glass(g, W / 2 - 220, finishY - 150, 440, 100, { r: 50, tint: '#3a0f5a', accent: '#ffd23f', a: 0.9 });
      A.fancyText(g, '🏁 ĐÍCH 🏁', W / 2, finishY - 100, { size: 60 });
      for (const bx of [80, W - 80]) for (let i = 0; i < 3; i++) E.emoji('🎈', bx + (i - 1) * 40, finishY - 140 + Math.sin(t * 2 + i) * 10 - i * 20, 70);
      // ---- đường đua ----
      for (const b of statics) {
        if (b.label === 'wall' || b.label === 'floor') continue;
        const { x, y } = b.position;
        if (y - camY < -200 || y - camY > H + 200) continue;
        if (b.label === 'gate') {
          A.glow(g, '#b48bff', x, y, 180, 0.45 + Math.max(0, b.hitT) * 2);
          g.save(); g.translate(x, y); g.rotate(Math.PI / 4);
          const gg = g.createLinearGradient(-31, -31, 31, 31); gg.addColorStop(0, '#e4d0ff'); gg.addColorStop(1, '#6a2fd0');
          g.fillStyle = gg; g.beginPath(); g.roundRect(-31, -31, 62, 62, 8); g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
          g.restore();
          E.emoji('↔️', x, y, 34);
          continue;
        }
        if (b.label === 'bump') {
          const rr = 38 * (1 + Math.max(0, b.hitT) * 0.9);
          A.contactShadow(g, x + 14, y + 26, 90, 34, 0.45);
          A.glow(g, '#ffd23f', x, y, 170, 0.45 + Math.max(0, b.hitT) * 2);
          const bg2 = g.createRadialGradient(x - 12, y - 14, 4, x, y, rr);
          bg2.addColorStop(0, '#fff6c0'); bg2.addColorStop(0.5, '#ffb52e'); bg2.addColorStop(1, '#d6541a');
          g.fillStyle = bg2; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
          g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
          E.emoji('⭐', x, y, 40);
          continue;
        }
        if (b.label === 'peg') {
          A.contactShadow(g, x + 10, y + 16, 44, 20, 0.45);
          A.glow(g, '#5ee6ff', x, y, 90, 0.5);
          const pg = g.createRadialGradient(x - 5, y - 6, 2, x, y, 18);
          pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.4, '#7fe3ff'); pg.addColorStop(1, '#1f7fbf');
          g.fillStyle = pg; g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.fill();
          g.lineWidth = 3; g.strokeStyle = '#0d4a7a'; g.stroke();
          continue;
        }
        g.save();
        g.translate(x, y);
        g.rotate(b.angle);
        const w = b.w || 200; const h = b.h || 20;
        if (b.label === 'spin') {
          A.glow(g, '#ff5ea8', 0, 0, 340, 0.4);
          const sg = g.createLinearGradient(0, -h, 0, h);
          sg.addColorStop(0, '#ffc0e0'); sg.addColorStop(1, '#d6247a');
          g.fillStyle = sg; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.fill();
          g.lineWidth = 3; g.strokeStyle = '#7a0f45'; g.stroke();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#d6247a'; g.beginPath(); g.arc(0, 0, 7, 0, Math.PI * 2); g.fill();
        } else {
          // ống trượt bóng bẩy, sọc kẹo
          const hue = ['#ff6b6b', '#ffb547', '#5ec8ff', '#7bd389', '#a98bff'][(b.lv || 0) % 5];
          // bóng đổ xuống nền + độ dày khối (đùn theo trục màn hình)
          const sa = Math.sin(-b.angle); const ca = Math.cos(-b.angle);
          g.fillStyle = 'rgba(0,0,30,0.25)'; g.beginPath(); g.roundRect(-w / 2 - sa * 30 + ca * 14, -h / 2 + ca * 30 + sa * 14, w, h, h / 2); g.fill();
          for (let k = 14; k >= 2; k -= 3) { g.fillStyle = A.dark(hue, 0.45 - k * 0.008); g.beginPath(); g.roundRect(-w / 2 - sa * k, -h / 2 + ca * k, w, h, h / 2); g.fill(); }
          const pgr = g.createLinearGradient(0, -h / 2, 0, h / 2);
          pgr.addColorStop(0, A.light(hue, 0.5)); pgr.addColorStop(0.5, hue); pgr.addColorStop(1, A.dark(hue, 0.35));
          g.fillStyle = pgr; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.fill();
          g.save(); g.clip();
          g.fillStyle = 'rgba(255,255,255,0.28)';
          for (let sx = -w / 2 - 40; sx < w / 2; sx += 46) { g.beginPath(); g.moveTo(sx, h / 2); g.lineTo(sx + 20, -h / 2); g.lineTo(sx + 36, -h / 2); g.lineTo(sx + 16, h / 2); g.fill(); }
          g.restore();
          g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(-w / 2 + 14, -h / 2 + 3, w - 28, 4);
          g.lineWidth = 3; g.strokeStyle = A.dark(hue, 0.5); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h / 2); g.stroke();
        }
        g.restore();
      }
      // ---- cổng dịch chuyển: sáng xoáy khi mở, mờ khi đóng ----
      for (const p of portals) {
        if (p.y - camY < -200 || p.y - camY > H + 200) continue;
        const open = portalOpen(p);
        A.glow(g, '#5ee6ff', p.x, p.y, 230, (open ? 0.75 : 0.12) + Math.max(0, p.hitT));
        g.save(); g.translate(p.x, p.y); g.globalAlpha = open ? 1 : 0.35; g.lineCap = 'round';
        g.fillStyle = 'rgba(20,10,70,0.75)'; g.beginPath(); g.arc(0, 0, 54, 0, Math.PI * 2); g.fill();
        for (let i = 0; i < 4; i++) { g.lineWidth = 8 - i; g.strokeStyle = ['#5ee6ff', '#b48bff', '#ff8ad8', '#fff'][i]; const a0 = t * (open ? 4 : 0.5) * (i % 2 ? -1 : 1) + i; g.beginPath(); g.arc(0, 0, 56 - i * 13, a0, a0 + 4.4); g.stroke(); }
        g.restore();
      }
      // ---- mũi tên tăng tốc trên mặt dốc ----
      for (const p of pads) {
        if (p.y - camY < -250 || p.y - camY > H + 250) continue;
        g.save();
        g.translate(p.x, p.y + (p.x - p.cx) * Math.tan(TILT) * p.dir); g.rotate(TILT * p.dir); g.scale(p.dir, 1);
        A.glow(g, '#7dff8a', 0, -10, 230, 0.4 + Math.max(0, p.hitT) * 1.2);
        g.fillStyle = '#0f7a3a'; g.beginPath(); g.roundRect(-75, -15, 150, 30, 12); g.fill();
        g.lineWidth = 3; g.strokeStyle = '#c8ffd0'; g.stroke();
        for (let i = 0; i < 4; i++) { g.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 9 - i * 1.3)); g.fillStyle = '#d8ffe0'; const ax = -54 + i * 34; g.beginPath(); g.moveTo(ax, -10); g.lineTo(ax + 14, 0); g.lineTo(ax, 10); g.lineTo(ax + 9, 10); g.lineTo(ax + 23, 0); g.lineTo(ax + 9, -10); g.fill(); }
        g.restore();
      }
      // ---- viên bi ----
      const L = leader();
      const live = [...order, ...marbles.filter((m) => !m.done).sort((a, b) => b.b.position.y - a.b.position.y)];
      const tags = [];
      for (const m of [...live].reverse()) { // bi dẫn đầu vẽ sau cùng để nổi lên trên
        const { x, y } = m.b.position;
        m.trail.push([x, y]);
        if (m.trail.length > 10) m.trail.shift();
        if (y - camY < -80 || y - camY > H + 80) continue; // ngoài khung hình
        const col = m.c.color;
        // vệt đuôi
        m.trail.forEach(([tx, ty], i) => { g.globalAlpha = (i / m.trail.length) * 0.35; g.fillStyle = col === '#ffffff' ? '#ffe680' : col; g.beginPath(); g.arc(tx, ty, R * (0.4 + (i / m.trail.length) * 0.5), 0, Math.PI * 2); g.fill(); });
        g.globalAlpha = 1;
        if (m.boostT > 0) { A.glow(g, '#ffd23f', x, y, 190, m.boostT); E.emoji('🔥', x - m.b.velocity.x * 4, y - 40, 44); }
        // bóng đổ của viên bi lên nền phía sau
        A.contactShadow(g, x + R * 0.45, y + R * 0.75, R * 2.2, R * 0.9, 0.45);
        // bóng thuỷ tinh
        const mg = g.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.1, x, y, R);
        mg.addColorStop(0, A.light(col, 0.75)); mg.addColorStop(0.6, col); mg.addColorStop(1, A.dark(col, 0.45));
        g.fillStyle = mg; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
        g.lineWidth = 3; g.strokeStyle = A.dark(col, 0.6); g.stroke();
        E.emoji(m.c.flag, x, y + 2, 37, m.b.angle);
        // khúc xạ: tối mép dưới, phản chiếu cửa sổ + chấm sáng
        const rg = g.createRadialGradient(x, y - R * 0.2, R * 0.6, x, y, R);
        rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, 'rgba(0,0,40,0.35)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(x - R * 0.35, y - R * 0.45, R * 0.32, R * 0.18, -0.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(x + R * 0.45, y + R * 0.4, R * 0.09, 0, Math.PI * 2); g.fill();
        if (m === L && phase === 'race') E.emoji('👑', x, y - R - 26 + Math.sin(t * 6) * 4, 42);
        tags.push(m);
      }
      // ---- tên tỉnh: lúc xuất phát hiện đủ 34; khi đua ưu tiên nhóm đầu và tỉnh có người cổ vũ, tên nào đè nhau thì bỏ ----
      const rankOf = new Map(live.map((m, i) => [m, i + 1]));
      const starting = phase === 'count';
      const placed = [];
      const pri = (m) => rankOf.get(m) - (rankOf.get(m) <= 3 ? 1000 : 0) - Math.min(20, teams.counts[m.ti]) * 10;
      for (const m of tags.sort((a, b) => pri(a) - pri(b))) {
        const { x, y } = m.b.position;
        const label = starting ? m.c.name : `${rankOf.get(m)}. ${m.c.name}`;
        const w = label.length * 11 + 26; const tx = clamp(x, w / 2 + 8, W - w / 2 - 8); const ty = y + R + 18;
        const sy = ty - camY;
        if (!starting) {
          if (tx - w / 2 < 390 && sy < SAFE.contentTop + 440) continue; // nằm dưới bảng thứ hạng
          if (placed.some((p) => Math.abs(p.x - tx) < (p.w + w) / 2 && Math.abs(p.y - ty) < 30)) continue;
        }
        placed.push({ x: tx, y: ty, w });
        A.nameTag(g, label, tx, ty, { size: 19, bg: A.alpha(A.dark(m.c.color, 0.45), 0.9) });
      }
      g.restore();
      // ---- bảng xếp hạng trực tiếp ----
      const top8 = live.slice(0, 8);
      if (!starting) {
        A.glass(g, 24, SAFE.contentTop + 8, 360, 62 + top8.length * 44, { r: 26, accent: '#5ec8ff', a: 0.78 });
        E.text(`🏁 TOP 8 / ${marbles.length}`, 204, SAFE.contentTop + 40, { size: 30, color: '#9fe6ff', weight: 800, stroke: 0 });
        top8.forEach((m, i) => {
          const yy = SAFE.contentTop + 92 + i * 44;
          if (i < 3) E.emoji(['🥇', '🥈', '🥉'][i], 54, yy, 34); else E.text(`${i + 1}`, 54, yy, { size: 26, weight: 800, stroke: 0, color: '#ccd' });
          E.emoji(m.c.flag, 98, yy, 32);
          E.text(m.c.name, 124, yy, { size: 26, align: 'left', stroke: 0, weight: 700, color: m.done ? '#7dff8a' : '#fff', maxWidth: 170 });
          if (teams.counts[m.ti]) E.text(`👥${teams.counts[m.ti]}`, 368, yy, { size: 22, align: 'right', stroke: 0, color: '#aab' });
        });
      }
      // tổng sao
      const best = Object.entries(wins).sort((a, b) => b[1] - a[1]).slice(0, 4);
      if (best.length && !starting) {
        A.glass(g, W - 330, SAFE.contentTop + 8, 306, 62 + best.length * 44, { r: 26, accent: '#ffd23f', a: 0.78 });
        E.text('⭐ TỔNG CÚP', W - 177, SAFE.contentTop + 40, { size: 28, color: '#ffd23f', weight: 800, stroke: 0 });
        best.forEach(([code, n], i) => { const c = byCode(code); const yy = SAFE.contentTop + 92 + i * 44; E.emoji(c?.flag || '🏳️', W - 296, yy, 32); E.text(c?.name || code, W - 270, yy, { size: 26, align: 'left', stroke: 0, weight: 700, maxWidth: 160 }); E.text(`${n}🏆`, W - 40, yy, { size: 26, align: 'right', stroke: 0, color: '#ffe680', weight: 800 }); });
      }
      // ---- thanh tiến độ bên phải ----
      const px = W - 34; const py0 = 700; const ph = 640;
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.roundRect(px - 9, py0 - 9, 18, ph + 18, 9); g.fill();
      E.emoji('🏁', px, py0 + ph + 30, 36);
      for (const m of marbles) {
        const p = clamp(m.b.position.y / finishY, 0, 1);
        const yy = py0 + p * ph;
        g.fillStyle = m.c.color; g.beginPath(); g.arc(px, yy, 9, 0, Math.PI * 2); g.fill();
        g.lineWidth = 2; g.strokeStyle = '#000'; g.stroke();
      }
      // ---- đếm ngược ----
      if (phase === 'count') {
        const n = phaseT > 1 ? Math.ceil(phaseT - 1) : 0;
        const f = phaseT - Math.floor(phaseT);
        A.rays(g, W / 2, 1000, t, { color: '#ffd23f', n: 16, len: 600, alpha: 0.3 });
        A.fancyText(g, n ? String(n) : 'XUẤT PHÁT!', W / 2, 1000, { size: n ? 220 : 120, scale: 0.8 + ease(f) * 0.3 });
        E.text('Tìm bi tỉnh mình rồi comment tên tỉnh để cổ vũ!', W / 2, 1150, { size: 34, weight: 700, maxWidth: 980 });
      }
    },
  };
};
