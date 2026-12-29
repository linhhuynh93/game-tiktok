// 17. MÈO AI MOCHI – nhân vật AI trả lời comment (luôn gắn nhãn "Nhân vật AI")
import { W, H, rand, pick, clamp, stripVN, A, SAFE } from '/core/engine.js';

const CANNED = [
  [/\b(chao|hello|hi|xin chao)\b/, (n) => `Chào ${n} nha! Mochi vui lắm khi bạn ghé phòng!`],
  [/\b(an gi|thich an|mon an)\b/, (n) => `${n} ơi, Mochi mê cá nướng với pate lắm! Còn bạn thích món gì?`],
  [/\b(may tuoi|bao nhieu tuoi)\b/, (n) => `Mochi mới chỉ là mèo AI con thôi ${n} ạ, tuổi tính bằng số lần được thả tim!`],
  [/\b(buon|chan|met)\b/, (n) => `Ôm ${n} một cái nè! Nghỉ ngơi chút, uống nước, rồi mọi chuyện sẽ ổn thôi.`],
  [/\b(hat|nhay|mua)\b/, (n) => `Tặng Donut là Mochi nhảy liền cho ${n} xem nha!`],
  [/\b(ten gi|la ai|ban la)\b/, (n) => `Mình là Mochi, một chú mèo AI dẫn livestream. Rất vui được gặp ${n}!`],
  [/\b(ngu|thuc khuya|di ngu)\b/, (n) => `${n} nhớ ngủ sớm nha, thức khuya là mắt thâm như gấu trúc đó!`],
  [/\b(yeu|thuong|cute|de thuong)\b/, (n) => `Mochi cũng thương ${n} nhiều lắm! Meo meo!`],
  [/\b(tien|dau tu|chung khoan|crypto|coin)\b/, (n) => `Chuyện tiền bạc Mochi không rành đâu ${n}, bạn hỏi chuyên gia nha!`],
  [/\b(benh|thuoc|dau)\b/, (n) => `${n} nên hỏi bác sĩ nhé, Mochi chỉ là mèo thôi, không dám khuyên chuyện sức khoẻ.`],
];
const GENERIC = [
  (n) => `Câu hỏi hay quá ${n}! Mochi phải suy nghĩ thêm, mọi người nghĩ sao?`,
  (n) => `Hihi, ${n} làm Mochi bất ngờ đó! Comment thêm cho Mochi biết nha.`,
  (n) => `${n} ơi, Mochi đồng ý một trăm phần trăm!`,
  (n) => `Ồ, chuyện này thú vị nè ${n}! Cả phòng có ai biết không?`,
];
const IDLE_LINES = ['Mọi người ơi, hỏi Mochi gì đi nè!', 'Thả tim cho Mochi có động lực nha!', 'Ai đang xem từ đâu vậy? Comment cho Mochi biết với!', 'Mochi đang chán quá, kể chuyện vui cho Mochi nghe đi!'];

export default () => {
  const queue = [];
  let speaking = false;
  let line = 'Xin chào! Mình là Mochi 🐱 Hỏi mình bất cứ điều gì nhé!';
  let asker = null;
  let question = '';
  let busy = false;
  let cool = 2;
  let blink = 0;
  let danceT = 0;
  let hearts = [];
  let idleT = 15;
  let answered = 0;

  function canned(name, text) {
    const t = stripVN(text);
    for (const [re, f] of CANNED) if (re.test(t)) return f(name);
    return pick(GENERIC)(name);
  }
  function speak(text, E) {
    line = text;
    speaking = true;
    let done = false;
    const end = () => { if (done) return; done = true; speaking = false; };
    E.tts.say(text, { onEnd: end, priority: true });
    setTimeout(end, 1200 + text.length * 80);
  }
  async function answerNext(E) {
    if (busy || !queue.length) return;
    // ưu tiên người tặng quà nhiều
    queue.sort((a, b) => b.prio - a.prio || a.at - b.at);
    const q = queue.shift();
    busy = true;
    asker = q.user;
    question = q.text;
    let reply = null;
    try {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 15000);
      const r = await fetch('/api/ai/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: q.user.name, text: q.text }), signal: ctl.signal });
      clearTimeout(timer);
      reply = (await r.json()).result;
    } catch { /* dùng câu soạn sẵn */ }
    speak(reply || canned(q.user.name, q.text), E);
    answered++;
    busy = false;
    cool = 3;
  }

  return {
    title: '🐱 MOCHI – MÈO AI TRÒ CHUYỆN',
    rules: ['💬 Hỏi Mochi bất cứ điều gì (có dấu ? hoặc gọi Mochi)', '🎁 Người tặng quà được Mochi trả lời trước', '🍩 Donut trở lên = Mochi nhảy cho bạn xem!', '🤖 Mochi là nhân vật AI – câu trả lời có thể chưa chính xác'],
    guide: [{ e: '💬', k: 'Hỏi Mochi', v: 'Mochi trả lời' }, { e: '🎁', k: 'Tặng quà', v: 'Được trả lời trước' }, { e: '🍩', k: 'Donut trở lên', v: 'Mochi nhảy' }, { e: '❤️', k: 'Thả tim', v: 'Mochi vui' }],
    atmos: { motes: { kind: 'sparkle', n: 24, a: 0.5 }, grade: { top: '#ffe0f0', bottom: '#3a2a70', a: 0.24 } },
    mc: false, // Mochi đã tự trò chuyện, không cần MC chen vào
    hud: { gifters: false },
    onEvent(ev, E) {
      if (ev.type === 'comment') {
        const t = stripVN(ev.text);
        if (ev.text.includes('?') || /\bmochi\b/.test(t) || ev.text.length >= 12) {
          if (queue.length < 30 && !queue.find((q) => q.user.id === ev.user.id)) {
            queue.push({ user: ev.user, text: ev.text, at: performance.now(), prio: E.sessionUser(ev.user).coins });
          }
        }
      }
      if (ev.type === 'gift') {
        for (let i = 0; i < Math.min(12, 3 + ev.gift.tier * 3); i++) hearts.push({ x: W / 2 + rand(-200, 200), y: 1000, vy: rand(-260, -140), life: 2.5, e: pick(['💖', '💕', '✨', '🌸']) });
        if (ev.gift.tier >= 3) { danceT = 8; E.sfx.play('fanfare'); }
        const q = queue.find((x) => x.user.id === ev.user.id);
        if (q) q.prio += ev.gift.coins * ev.count;
      }
      if (ev.type === 'like') for (let i = 0; i < Math.min(3, ev.count); i++) hearts.push({ x: rand(100, W - 100), y: 1500, vy: rand(-200, -100), life: 2, e: '❤️' });
      if (hearts.length > 120) hearts.splice(0, hearts.length - 120);
    },
    update(dt, E) {
      blink -= dt;
      if (blink < -0.15) blink = rand(2, 5);
      danceT = Math.max(0, danceT - dt);
      for (const h of hearts) { h.y += h.vy * dt; h.life -= dt; }
      hearts = hearts.filter((h) => h.life > 0);
      if (!speaking && !busy) {
        cool -= dt;
        if (cool <= 0 && queue.length) answerNext(E);
        idleT -= dt;
        if (idleT <= 0) { idleT = 25; if (!queue.length && E.idleFor() > 15) { asker = null; question = ''; speak(pick(IDLE_LINES), E); } }
      }
    },
    draw(g, E) {
      const t = E.t;
      // ---- phòng stream ấm cúng ----
      const room = A.cached('vt_room', W, H, (cg) => {
        const wall = cg.createLinearGradient(0, 0, 0, H);
        wall.addColorStop(0, '#2b1d4a'); wall.addColorStop(0.7, '#4a2a6a'); wall.addColorStop(1, '#2a1838');
        cg.fillStyle = wall; cg.fillRect(0, 0, W, H);
        // tấm cách âm
        for (let y = 0; y < 1200; y += 120) for (let x = (y / 120) % 2 ? -60 : 0; x < W; x += 120) { cg.fillStyle = 'rgba(255,255,255,0.03)'; cg.beginPath(); cg.roundRect(x + 6, y + 6, 108, 108, 14); cg.fill(); }
        // cửa sổ thành phố đêm
        cg.fillStyle = '#0d1030'; cg.beginPath(); cg.roundRect(W - 330, 560, 280, 340, 20); cg.fill();
        for (let i = 0; i < 9; i++) { const bx = W - 320 + i * 30; const bh = 80 + Math.random() * 160; cg.fillStyle = '#1c1f4a'; cg.fillRect(bx, 900 - bh, 28, bh); for (let k = 0; k < 6; k++) if (Math.random() < 0.5) { cg.fillStyle = '#ffd27a'; cg.fillRect(bx + 6 + (k % 2) * 10, 900 - bh + 10 + Math.floor(k / 2) * 22, 6, 8); } }
        cg.strokeStyle = '#6a4a9a'; cg.lineWidth = 10; cg.beginPath(); cg.roundRect(W - 330, 560, 280, 340, 20); cg.stroke();
        // bàn
        cg.fillStyle = '#3a2440'; cg.fillRect(0, 1180, W, 30);
        cg.fillStyle = '#24152e'; cg.fillRect(0, 1210, W, H - 1210);
      });
      g.drawImage(room, 0, 0);
      // đèn LED đổi màu
      const hue = (t * 40) % 360;
      g.fillStyle = `hsl(${hue},90%,65%)`; g.fillRect(0, 1176, W, 6);
      A.glow(g, `hsl(${hue},90%,60%)`, W / 2, 1180, 900, 0.25);
      // biển neon
      const flick = Math.sin(t * 23) > 0.96 ? 0.4 : 1;
      A.glow(g, '#ff5ec8', 210, 640, 360, 0.45 * flick);
      g.globalAlpha = flick;
      A.fancyText(g, 'MOCHI', 210, 620, { size: 76, colors: ['#ffe0f6', '#ff5ec8'], stroke: 4, strokeColor: '#ff5ec8' });
      A.fancyText(g, 'LIVE ♥', 210, 690, { size: 50, colors: ['#e0f6ff', '#5ec8ff'], stroke: 4, strokeColor: '#5ec8ff' });
      g.globalAlpha = 1;
      E.emoji('🪴', 90, 1120, 110); E.emoji('🎧', W - 120, 1140, 90, -0.2);
      // ---- Mochi ----
      const cx = W / 2;
      const dance = danceT > 0;
      const S = 0.72;
      const cy = 830 + (dance ? Math.abs(Math.sin(t * 8)) * -60 : Math.sin(t * 2) * 8);
      const tilt = dance ? Math.sin(t * 8) * 0.2 : Math.sin(t) * 0.03;
      const fur = '#f6c08a'; const furD = '#e3a066'; const ink = '#5a3418';
      g.save(); g.translate(cx, cy); g.scale(S, S); g.rotate(tilt);
      g.lineJoin = 'round'; g.lineCap = 'round';
      // đuôi
      g.strokeStyle = ink; g.lineWidth = 62; g.beginPath(); g.moveTo(170, 400); g.quadraticCurveTo(360, 380, 330 + Math.sin(t * 2.5) * 40, 180); g.stroke();
      g.strokeStyle = fur; g.lineWidth = 46; g.stroke();
      // thân
      const body = g.createRadialGradient(-60, 260, 40, 0, 330, 260);
      body.addColorStop(0, '#ffd8a8'); body.addColorStop(1, furD);
      g.fillStyle = body; g.strokeStyle = ink; g.lineWidth = 10;
      g.beginPath(); g.ellipse(0, 330, 210, 190, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#fff3e3'; g.beginPath(); g.ellipse(0, 360, 120, 130, 0, 0, Math.PI * 2); g.fill();
      // khăn quàng
      g.fillStyle = '#ff5e8a'; g.beginPath(); g.ellipse(0, 200, 190, 46, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(80, 210); g.lineTo(140, 320); g.lineTo(60, 300); g.closePath(); g.fill(); g.stroke();
      // tay vẫy khi nói
      for (const sd of [-1, 1]) {
        const wave = (speaking && sd === 1) || dance ? Math.sin(t * (dance ? 10 : 6)) * 0.5 - 0.8 : 0;
        g.save(); g.translate(sd * 160, 300); g.rotate(sd * (0.3 + wave * sd));
        g.fillStyle = fur; g.beginPath(); g.ellipse(0, 60, 54, 80, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#ffb3c4'; for (const k of [-18, 0, 18]) { g.beginPath(); g.arc(k, 118, 10, 0, Math.PI * 2); g.fill(); }
        g.restore();
      }
      // tai (giật nhẹ)
      const ef = Math.sin(t * 0.9) > 0.97 ? 0.15 : 0;
      for (const sd of [-1, 1]) {
        g.save(); g.rotate(sd * ef);
        g.fillStyle = fur; g.beginPath(); g.moveTo(sd * 70, -190); g.quadraticCurveTo(sd * 200, -360, sd * 235, -330); g.quadraticCurveTo(sd * 250, -200, sd * 220, -110); g.fill(); g.stroke();
        g.fillStyle = '#ff9fb3'; g.beginPath(); g.moveTo(sd * 115, -185); g.quadraticCurveTo(sd * 195, -295, sd * 212, -280); g.lineTo(sd * 200, -150); g.fill();
        g.restore();
      }
      // đầu
      const head = g.createRadialGradient(-80, -80, 30, 0, 0, 300);
      head.addColorStop(0, '#ffe0b8'); head.addColorStop(1, furD);
      g.fillStyle = head; g.beginPath(); g.ellipse(0, 0, 270, 230, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#e59b5a';
      for (const k of [-1, 0, 1]) { g.beginPath(); g.ellipse(k * 50, -195, 14, 36, 0, 0, Math.PI * 2); g.fill(); }
      // mắt to long lanh
      for (const sd of [-1, 1]) {
        if (blink < 0 || dance) { g.strokeStyle = ink; g.lineWidth = 11; g.beginPath(); g.arc(sd * 100, -10, 34, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        else {
          const eg = g.createLinearGradient(0, -60, 0, 40); eg.addColorStop(0, '#1a1030'); eg.addColorStop(1, '#5a3aa8');
          g.fillStyle = eg; g.beginPath(); g.ellipse(sd * 100, -10, 40, 52, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(sd * 100 + 14, -28, 15, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.arc(sd * 100 - 12, 14, 7, 0, Math.PI * 2); g.fill();
        }
      }
      g.fillStyle = 'rgba(255,110,150,0.5)';
      for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * 175, 60, 46, 26, 0, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#ff7a95'; g.beginPath(); g.moveTo(-16, 40); g.lineTo(16, 40); g.lineTo(0, 58); g.fill();
      const open = speaking ? 10 + Math.abs(Math.sin(t * 18)) * 30 : 4;
      g.fillStyle = '#7a2a3a'; g.beginPath(); g.ellipse(0, 90, 34, open, 0, 0, Math.PI * 2); g.fill();
      if (open > 14) { g.fillStyle = '#ff8aa0'; g.beginPath(); g.ellipse(0, 90 + open * 0.45, 20, open * 0.4, 0, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = ink; g.lineWidth = 5;
      for (const sd of [-1, 1]) for (const k of [-1, 1]) { g.beginPath(); g.moveTo(sd * 150, 60 + k * 18); g.lineTo(sd * 290, 50 + k * 34); g.stroke(); }
      // nơ
      g.fillStyle = '#ff5e8a'; g.lineWidth = 7;
      for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(130, -170); g.lineTo(130 + sd * 60, -210); g.lineTo(130 + sd * 60, -130); g.closePath(); g.fill(); g.stroke(); }
      g.beginPath(); g.arc(130, -170, 18, 0, Math.PI * 2); g.fill(); g.stroke();
      g.restore();
      // mic
      g.fillStyle = '#333'; g.fillRect(cx - 230, 1060, 14, 130);
      g.fillStyle = '#555'; g.beginPath(); g.roundRect(cx - 255, 990, 64, 100, 30); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(cx - 245, 1000, 10, 70);
      if (dance) for (let i = 0; i < 4; i++) E.emoji(i % 2 ? '🎵' : '🎶', cx + Math.cos(t * 3 + i * 1.6) * 380, cy - 100 + Math.sin(t * 3 + i * 1.6) * 200, 70);
      for (const h of hearts) E.emoji(h.e, h.x, h.y, 54, 0, clamp(h.life, 0, 1));
      // ---- nhãn AI (minh bạch) ----
      A.gem(g, W - 290, SAFE.contentTop + 4, 260, 56, '#2a2a3a', { depth: 4 });
      E.text('🤖 Nhân vật AI', W - 160, SAFE.contentTop + 30, { size: 28, stroke: 0, weight: 800 });
      // ---- bong bóng thoại ----
      const lines = E.wrap(line, W - 200, 38, 700).slice(0, 4);
      const by = SAFE.contentTop + 76;
      const bh = 60 + lines.length * 50 + (asker ? 48 : 0);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.roundRect(56, by + 8, W - 112, bh, 36); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(50, by, W - 100, bh, 36); g.fill();
      g.beginPath(); g.moveTo(W / 2 - 30, by + bh - 2); g.lineTo(W / 2 + 30, by + bh - 2); g.lineTo(W / 2 + 6, by + bh + 40); g.fill();
      g.lineWidth = 5; g.strokeStyle = '#ff7ad9'; g.beginPath(); g.roundRect(50, by, W - 100, bh, 36); g.stroke();
      let y = by + 52;
      if (asker) {
        E.avatar(asker, 100, y - 4, 20, '#ff7ad9');
        E.text(`${asker.name}: ${question}`, 130, y - 4, { size: 26, align: 'left', color: '#8a4a7a', stroke: 0, maxWidth: W - 230, weight: 700 });
        y += 48;
      }
      lines.forEach((l, i) => E.text(l, W / 2, y + i * 50, { size: 38, color: '#2a1a3a', stroke: 0, weight: 700 }));
      // ---- hàng chờ câu hỏi ----
      const qs = [...queue].sort((a, b) => b.prio - a.prio || a.at - b.at).slice(0, 3);
      A.glass(g, 30, 1232, W - 60, 190, { r: 30, a: 0.85, tint: '#2a1838', accent: '#ffd23f' });
      E.text(`📝 Câu hỏi đang chờ (${queue.length}) · đã trả lời ${answered}`, W / 2, 1266, { size: 26, color: '#ffd23f', stroke: 0, weight: 800 });
      if (!qs.length) E.text('Comment câu hỏi để trò chuyện với Mochi nha! 💬', W / 2, 1340, { size: 28, stroke: 0, weight: 700, color: '#eee' });
      qs.forEach((q, i) => {
        const yy = 1310 + i * 40;
        E.avatar(q.user, 70, yy, 16, q.prio > 0 ? '#ffd23f' : '#fff');
        E.text(`${q.prio > 0 ? '⭐ ' : ''}${q.user.name}: ${q.text}`, 96, yy, { size: 24, align: 'left', stroke: 0, maxWidth: W - 160, weight: 700 });
      });
    },
  };
};
