// 14. THẢ ĐÈN TRỜI GỬI LỜI CHÚC
import { W, H, rand, pick, clamp, fmt, stripVN, A, SAFE } from '/core/engine.js';
import { speakable } from '/core/commentator.js';

const DEFAULT_WISHES = ['Bình an', 'Sức khoẻ dồi dào', 'Gia đình hạnh phúc', 'Vạn sự như ý', 'Thi đâu đỗ đó', 'Phát tài phát lộc', 'Tình yêu viên mãn', 'Mọi điều tốt đẹp'];
const KEY = 'lantern_state';
// điều kiện tham gia miễn phí
const COMMENT_CD = 5;        // giây giữa 2 đèn miễn phí từ comment của cùng một người (chống spam)
const LIKES_PER_LANTERN = 10; // số tim cộng dồn để được 1 đèn
const READ_CD = 20;          // mỗi người được đọc lời chúc nhiều nhất 1 lần trong ngần này giây (tặng quà thì đọc luôn)
const READ_MAX = 4;          // số lời chúc chờ đọc; đông quá thì bỏ câu cũ, giữ câu mới
const READ_GAP = 4;           // nghỉ im lặng ngần này giây rồi mới đọc lời chúc tiếp theo, tránh dồn dập
const READ_STALE = 45;       // chờ quá lâu thì thôi, không đọc lời chúc đã cũ
const GIFT_LANTERNS = [0, 3, 6, 15, 40]; // theo bậc quà

// đèn trời giấy vẽ tay (cache theo màu)
function lanternSprite(color) {
  return A.cached('lantern_' + color, 120, 150, (cg) => {
    const gr = cg.createLinearGradient(0, 0, 0, 150);
    gr.addColorStop(0, A.light(color, 0.35)); gr.addColorStop(0.65, color); gr.addColorStop(1, A.dark(color, 0.3));
    cg.fillStyle = gr;
    cg.beginPath(); cg.moveTo(18, 10); cg.quadraticCurveTo(60, -4, 102, 10); cg.lineTo(88, 128); cg.quadraticCurveTo(60, 138, 32, 128); cg.closePath(); cg.fill();
    // vân tre
    cg.strokeStyle = A.alpha(A.dark(color, 0.45), 0.5); cg.lineWidth = 2.5;
    for (const k of [0.33, 0.5, 0.67]) { cg.beginPath(); cg.moveTo(18 + 84 * k, 8); cg.lineTo(32 + 56 * k, 130); cg.stroke(); }
    // lõi lửa
    const core = cg.createRadialGradient(60, 112, 2, 60, 105, 46);
    core.addColorStop(0, 'rgba(255,255,220,0.95)'); core.addColorStop(0.4, 'rgba(255,230,140,0.55)'); core.addColorStop(1, 'rgba(255,200,100,0)');
    cg.fillStyle = core; cg.fillRect(0, 50, 120, 100);
    cg.fillStyle = '#5a2a10'; cg.fillRect(32, 126, 56, 6);
    // chữ phúc
    cg.font = `800 34px ${A.DISPLAY}`; cg.textAlign = 'center'; cg.textBaseline = 'middle';
    cg.fillStyle = A.alpha('#7a1a00', 0.55); cg.fillText('福', 60, 62);
  });
}

export default () => {
  let lanterns = [];
  let fireflies = [];
  let stars = Array.from({ length: 120 }, () => ({ x: rand(0, W), y: rand(0, 1100), s: rand(1, 3), p: rand(0, 6) }));
  const wishes = new Map(); // userId -> lời chúc gần nhất
  const lastFree = new Map(); // userId -> thời điểm thả đèn miễn phí gần nhất
  const likeAcc = new Map(); // userId -> số tim đang cộng dồn
  let quietT = 99; // số giây giọng đọc đã im
  let toRead = []; // lời chúc chờ đọc: { id, name, text, at, gift }
  const lastRead = new Map(); // userId -> { at, text }
  let total = 0;
  let saveT = 5;
  let botT = 6;
  const recentWishes = [];

  // xếp lời chúc vào hàng chờ đọc. Chỉ nhận lời người xem tự viết và đã qua bộ lọc từ xấu.
  function queueWish(user, E, gift = false) {
    const text = speakable(wishes.get(user.id) || '');
    if (user.isBot || !/\p{L}{2,}/u.test(text)) return;
    const prev = lastRead.get(user.id);
    if (!gift && prev && (E.t - prev.at < READ_CD || (prev.text === text && E.t - prev.at < 120))) return;
    const name = user.unsafe ? 'Một bạn' : (speakable(user.name).slice(0, 20) || 'Một bạn');
    toRead = toRead.filter((w) => w.id !== user.id); // mỗi người 1 câu, lấy câu mới nhất
    const item = { id: user.id, name, text, at: E.t, gift };
    if (gift) toRead.unshift(item); else toRead.push(item);
    while (toRead.length > READ_MAX) { const i = toRead.findIndex((w) => !w.gift); toRead.splice(i < 0 ? toRead.length - 1 : i, 1); }
  }
  // đợi giọng đọc rảnh rồi mới đọc câu tiếp, để không đè lên lời cảm ơn quà
  function readNext(E, dt) {
    quietT = E.tts.idle() ? quietT + dt : 0;
    toRead = toRead.filter((w) => w.gift || E.t - w.at < READ_STALE);
    if (!toRead.length || quietT < (toRead[0].gift ? 1 : READ_GAP)) return; // lời chúc kèm quà chỉ nghỉ 1 giây
    quietT = 0;
    const w = toRead.shift();
    lastRead.set(w.id, { at: E.t, text: w.text });
    // câu ngắn kiểu "hi", "alo" không phải lời chúc -> đọc là "nhắn"
    const isWish = w.text.split(' ').length >= 3 || /chúc|bình an|sức khoẻ|sức khỏe|hạnh phúc|may mắn|phát tài/i.test(w.text);
    E.tts.say(`${w.name} ${isWish ? 'gửi lời chúc' : 'nhắn'}: ${w.text}`, { mood: w.gift ? 'hype' : 'normal' });
  }

  function release(user, n, E, big = false) {
    const wish = wishes.get(user.id) || pick(DEFAULT_WISHES);
    for (let i = 0; i < n; i++) {
      lanterns.push({ x: rand(140, W - 140), y: 1360 + rand(-30, 60), hue: pick(['#ff7a3d', '#ff9f43', '#ff5e5e', '#ffb347']), vy: rand(40, 70) * (big ? 0.8 : 1), sway: rand(0, 6), size: big && i === 0 ? 120 : rand(56, 80), name: user.name, wish, show: i === 0, life: 0, bot: user.isBot });
    }
    if (lanterns.length > 220) lanterns.splice(0, lanterns.length - 220);
    if (!user.isBot) {
      total += n;
      recentWishes.unshift({ name: user.name, wish });
      if (recentWishes.length > 4) recentWishes.pop();
    }
  }

  return {
    title: '🏮 THẢ ĐÈN TRỜI GỬI LỜI CHÚC',
    rules: ['💬 Comment bất kỳ = thả ngay 1 đèn mang lời của bạn', '❤️ Mỗi 10 tim = 1 đèn · ➕ Follow = 1 đèn · 🔁 Share = 2 đèn', '🌹 = 3 đèn · 🫰 = 6 đèn · 🍩 = 15 đèn · 🌌 = 40 đèn + pháo hoa'],
    guide: [{ e: '💬', k: 'Comment', v: 'Thả ngay 1 đèn' }, { e: '❤️', k: '10 tim', v: 'Thả 1 đèn' }, { e: '🌹', k: 'Hoa hồng', v: 'Thả 3 đèn' }, { e: '🍩', k: 'Donut', v: 'Thả 15 đèn' }, { e: '🌌', k: 'Ngân hà', v: 'Thả 40 đèn' }],
    atmos: { motes: { kind: 'firefly', n: 30, y0: 900, y1: 1500, a: 0.8, color: '#ffe28a' }, grade: { top: '#4060c0', bottom: '#ff9a50', a: 0.25 } },
    hud: { giftersY: 330 },
    debug: () => ({ lanterns, wishes }), // dùng khi kiểm thử
    async init(E) { const st = await E.load(KEY); total = st?.total || 0; },
    onEvent(ev, E) {
      if (ev.type === 'comment') {
        // comment gì cũng được 1 đèn; có chữ thì chữ đó là lời chúc, chỉ số/emoji (hoặc bị lọc) thì dùng lời chúc có sẵn
        const t = ev.text.trim();
        if (!ev.unsafe && /\p{L}{2,}/u.test(t)) {
          wishes.set(ev.user.id, t.length > 60 ? t.slice(0, 60).replace(/\s+\S*$/, '') : t); // cắt ở ranh giới từ
          queueWish(ev.user, E);
        }
        if (E.t - (lastFree.get(ev.user.id) ?? -99) >= COMMENT_CD) { lastFree.set(ev.user.id, E.t); release(ev.user, 1, E); }
      }
      if (ev.type === 'like') {
        const sum = (likeAcc.get(ev.user.id) || 0) + ev.count;
        likeAcc.set(ev.user.id, sum % LIKES_PER_LANTERN);
        const n = Math.min(5, Math.floor(sum / LIKES_PER_LANTERN));
        if (n) release(ev.user, n, E);
      }
      if (ev.type === 'like') for (let i = 0; i < Math.min(8, ev.count); i++) fireflies.push({ x: rand(0, W), y: rand(900, 1400), vx: rand(-30, 30), vy: rand(-40, -10), life: rand(3, 6) });
      if (fireflies.length > 200) fireflies.splice(0, fireflies.length - 200);
      if (ev.type === 'follow') release(ev.user, 1, E);
      if (ev.type === 'share') release(ev.user, 2, E);
      if (ev.type === 'gift') {
        const t = ev.gift.tier;
        const n = Math.min(60, ev.count * GIFT_LANTERNS[t]);
        release(ev.user, n, E, t >= 3);
        E.addScore(ev.user, n);
        queueWish(ev.user, E, true); // engine đã đọc câu cảm ơn, đọc tiếp lời chúc
        if (t >= 4) E.fireworks(12);
      }
    },
    update(dt, E) {
      readNext(E, dt);
      for (const l of lanterns) { l.y -= l.vy * dt; l.sway += dt; l.life += dt; }
      lanterns = lanterns.filter((l) => l.y > -120);
      for (const f of fireflies) { f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt; }
      fireflies = fireflies.filter((f) => f.life > 0);
      botT -= dt;
      if (botT <= 0) { botT = E.idleFor() > 6 ? 4 : 10; if (lanterns.length < 6) release(E.botUser(), 1, E); }
      saveT -= dt;
      if (saveT <= 0) { saveT = 10; E.save(KEY, { total }); }
    },
    draw(g, E) {
      const t = E.t;
      // ---- trời đêm ----
      A.background(g, ['#040616', '#0f0f3a', '#2a1a55', '#5a2a5a']);
      A.stars(g, t, { n: 160, seed: 9, y0: 0, y1: 1150, size: 2.6 });
      // trăng rằm
      A.glow(g, '#fff2c0', W - 230, 730, 520, 0.55);
      const mg = g.createRadialGradient(W - 260, 700, 10, W - 230, 730, 90);
      mg.addColorStop(0, '#fffbe8'); mg.addColorStop(1, '#ffe39a');
      g.fillStyle = mg; g.beginPath(); g.arc(W - 230, 730, 90, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(200,170,90,0.25)'; for (const [dx, dy, r] of [[-30, -20, 16], [20, 25, 22], [35, -30, 10]]) { g.beginPath(); g.arc(W - 210 + dx, 730 + dy, r, 0, Math.PI * 2); g.fill(); }
      // núi + mái chùa (cached)
      const land = A.cached('lantern_land', W, H, (cg) => {
        cg.fillStyle = '#1a1238';
        cg.beginPath(); cg.moveTo(0, 1180); for (let x = 0; x <= W; x += 60) cg.lineTo(x, 1130 - Math.sin(x / 160) * 70 - Math.sin(x / 47) * 18); cg.lineTo(W, 1300); cg.lineTo(0, 1300); cg.fill();
        cg.fillStyle = '#120c2a';
        cg.beginPath(); cg.moveTo(0, 1240); for (let x = 0; x <= W; x += 50) cg.lineTo(x, 1220 - Math.sin(x / 110 + 2) * 40); cg.lineTo(W, 1320); cg.lineTo(0, 1320); cg.fill();
        // chùa
        const px = 170; const py = 1230;
        cg.fillStyle = '#0a0618';
        cg.fillRect(px - 50, py - 120, 100, 120);
        for (const [w, y] of [[200, py - 120], [150, py - 200], [100, py - 260]]) { cg.beginPath(); cg.moveTo(px - w / 2 - 20, y); cg.quadraticCurveTo(px, y - 50, px + w / 2 + 20, y); cg.lineTo(px + w / 2 - 10, y + 14); cg.lineTo(px - w / 2 + 10, y + 14); cg.fill(); if (y > py - 250) cg.fillRect(px - w / 3, y, w * 0.66, 70); }
        cg.fillStyle = '#ffcf6a'; for (const [x, y] of [[px - 22, py - 80], [px + 10, py - 80], [px - 6, py - 160]]) cg.fillRect(x, y, 14, 22);
        // mặt hồ
        const lk = cg.createLinearGradient(0, 1300, 0, H);
        lk.addColorStop(0, '#1b1446'); lk.addColorStop(1, '#07061a');
        cg.fillStyle = lk; cg.fillRect(0, 1300, W, H - 1300);
      });
      g.drawImage(land, 0, 0);
      // ánh trăng lăn tăn trên hồ
      for (let i = 0; i < 14; i++) {
        const y = 1320 + i * 22; const w = 160 - i * 6 + Math.sin(t * 2 + i) * 30;
        g.fillStyle = `rgba(255,220,150,${0.22 - i * 0.012})`; g.fillRect(W - 210 - w / 2 + Math.sin(t + i) * 10, y, w, 4);
      }
      // ---- đom đóm ----
      for (const f of fireflies) { const a = clamp(f.life, 0, 1) * (0.6 + Math.sin(t * 8 + f.x) * 0.4); A.glow(g, '#fff59a', f.x, f.y, 34, a); g.globalAlpha = a; g.fillStyle = '#fffbd0'; g.beginPath(); g.arc(f.x, f.y, 3.5, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      // ---- đèn trời ----
      const labelSet = new Set(lanterns.filter((l) => l.show && l.life < 9 && !l.bot).slice(-3));
      const bubbles = [];
      for (const l of lanterns) {
        const x = l.x + Math.sin(l.sway) * 18;
        const fade = clamp(l.y / 300, 0.25, 1);
        const flick = 1 + Math.sin(t * 11 + l.sway * 7) * 0.06;
        A.glow(g, '#ff9a3d', x, l.y + l.size * 0.25, l.size * 2.6 * flick, 0.55 * fade);
        const spr = lanternSprite(l.hue || '#ff7a3d');
        const w = l.size * 0.9; const h = w * 1.25;
        g.globalAlpha = fade;
        g.save(); g.translate(x, l.y); g.rotate(Math.sin(l.sway * 1.3) * 0.06);
        g.drawImage(spr, -w / 2, -h / 2, w, h);
        g.restore();
        // phản chiếu xuống hồ khi còn thấp
        if (l.y > 1000) { g.globalAlpha = 0.18 * fade; g.save(); g.translate(x, 2 * 1305 - l.y); g.scale(1, -0.5); g.drawImage(spr, -w / 2, -h / 2, w, h); g.restore(); }
        g.globalAlpha = 1;
        if (labelSet.has(l)) bubbles.push({ l, x, h });
      }
      // bong bóng lời chúc vẽ sau mọi chiếc đèn; đèn mới nhất ưu tiên, bóng nào chồng lên bóng đã đặt thì ẩn
      const placed = [];
      for (const { l, x, h } of bubbles.sort((a, b) => a.l.life - b.l.life)) {
        g.font = `700 24px ${A.BODY}`;
        const txt = `“${l.wish}”`;
        const bw = Math.min(380, Math.max(g.measureText(txt).width, 140) + 40);
        const lx = clamp(x, bw / 2 + 20, W - bw / 2 - 20);
        const by = l.y + h * 0.55;
        const r = { x0: lx - bw / 2 - 6, x1: lx + bw / 2 + 6, y0: by - 6, y1: by + 80 };
        if (placed.some((p) => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0)) continue;
        placed.push(r);
        g.globalAlpha = clamp(9 - l.life, 0, 1);
        A.glass(g, lx - bw / 2, by, bw, 74, { r: 20, a: 0.7, tint: '#2a1030', accent: '#ffb347', shadow: false, lw: 2 });
        E.text(l.name, lx, by + 22, { size: 20, color: '#ffd9a0', stroke: 0, weight: 800, maxWidth: bw - 20 });
        E.text(txt, lx, by + 52, { size: 22, color: '#fff', stroke: 0, weight: 700, maxWidth: bw - 20 });
        g.globalAlpha = 1;
      }
      // ---- tổng đèn + lời chúc gần đây ----
      A.glass(g, 24, SAFE.contentTop - 4, W - 48, 96, { r: 28, a: 0.92, tint: '#2a1030', accent: '#ffb347' });
      A.fancyText(g, `🏮 ${fmt(total)}`, 60, SAFE.contentTop + 44, { size: 52, align: 'left', colors: ['#fff6d8', '#ffb347'] });
      E.text('chiếc đèn đã bay lên bầu trời', 280, SAFE.contentTop + 44, { size: 28, align: 'left', stroke: 0, weight: 700, color: '#ffe0b0' });
      if (recentWishes.length) {
        recentWishes.forEach((w, i) => {
          const y = SAFE.contentTop + 120 + i * 46;
          g.globalAlpha = 1 - i * 0.18;
          g.fillStyle = 'rgba(30,10,40,0.78)'; g.beginPath(); g.roundRect(40, y - 20, W * 0.62, 40, 20); g.fill();
          E.text(`💌 ${w.name}: “${w.wish}”`, 60, y, { size: 22, align: 'left', stroke: 0, color: '#ffe0b0', maxWidth: W * 0.62 - 40, weight: 700 });
          g.globalAlpha = 1;
        });
      }
    },
  };
};
