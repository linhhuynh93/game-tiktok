// Hỗ trợ kiểm thử thủ công: window.E.feed? – bơm sự kiện giả thẳng vào game đang mở (không qua server)
export function pump(E, seconds = 8, intensity = 1) {
  const users = Array.from({ length: 10 }, (_, i) => ({ id: 'dev' + i, name: ['Lan', 'Minh', 'Tuấn', 'Hà', 'Nam', 'Linh', 'Khoa', 'Trang', 'Phúc', 'Vy'][i], avatar: '' }));
  const gifts = [{ name: 'Hoa hồng', coins: 1, tier: 1 }, { name: 'Tim ngón tay', coins: 5, tier: 2 }, { name: 'Donut', coins: 30, tier: 3 }, { name: 'Ngân hà', coins: 1000, tier: 4 }];
  const comments = ['1', '2', 'a', 'b', 'c', 'vn', 'thai', 'chơi', 'tưới', 'chúc cả nhà bình an', 'Mochi ơi bạn thích ăn gì?', 'ten Bông', 'trái'];
  const r = (a) => a[Math.floor(Math.random() * a.length)];
  for (let s = 0; s < seconds; s++) {
    for (let k = 0; k < 4 * intensity; k++) {
      const user = r(users);
      const x = Math.random();
      if (x < 0.4) E.dispatch({ type: 'like', user, count: 5 + Math.floor(Math.random() * 40) });
      else if (x < 0.75) E.dispatch({ type: 'comment', user, text: r(comments) });
      else if (x < 0.85) E.dispatch({ type: 'follow', user });
      else { const g = Math.random() < 0.85 ? gifts[Math.floor(Math.random() * 2)] : r(gifts); E.dispatch({ type: 'gift', user, count: 1, gift: g }); }
    }
    E.simulate(1);
  }
}

// Dò chữ đè nhau ở khung hình hiện tại: ghi lại mọi fillText/strokeText trên canvas chính rồi tìm cặp hộp chữ giao nhau.
export function textOverlaps(E) {
  E.banners = []; E.intro = 0; E.cam.trauma = 0; E.cam.zoom = 1; E.cam.zv = 0;
  const g = E.g; const P = CanvasRenderingContext2D.prototype;
  const boxes = [];
  const rec = function (orig) {
    return function (s, x, y, mw) {
      if (this === g && g.globalAlpha > 0.25) {
        s = String(s);
        if (s.trim()) {
          const m = this.measureText(s);
          let sc = 1; if (mw && m.width > mw) sc = mw / m.width;
          const l = x - m.actualBoundingBoxLeft * sc; const r = x + m.actualBoundingBoxRight * sc;
          const t = y - m.actualBoundingBoxAscent; const b = y + m.actualBoundingBoxDescent;
          const T = this.getTransform();
          const pts = [[l, t], [r, t], [l, b], [r, b]].map(([px, py]) => [T.a * px + T.c * py + T.e, T.b * px + T.d * py + T.f]);
          const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
          const bx = { s, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), font: this.font };
          const last = boxes[boxes.length - 1];
          if (!(last && last.s === s && Math.abs(last.x0 - bx.x0) < 6 && Math.abs(last.y0 - bx.y0) < 6)) boxes.push(bx);
        }
      }
      return orig.apply(this, arguments);
    };
  };
  const of = P.fillText; const os = P.strokeText;
  P.fillText = rec(of); P.strokeText = rec(os);
  try { E.t += 1 / 30; E.frame(1 / 30); } finally { P.fillText = of; P.strokeText = os; }
  // gộp các lần vẽ trùng (bóng chữ, viền nhiều lớp)
  const uniq = [];
  for (const b of boxes) if (!uniq.some((u) => u.s === b.s && Math.abs(u.x0 - b.x0) < 8 && Math.abs(u.y0 - b.y0) < 8)) uniq.push(b);
  const isEmoji = (s) => /^[\p{Extended_Pictographic}‍️\s]+$/u.test(s);
  const out = [];
  for (let i = 0; i < uniq.length; i++) for (let j = i + 1; j < uniq.length; j++) {
    const a = uniq[i]; const b = uniq[j];
    const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0); const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if (w <= 2 || h <= 2) continue;
    const ar = Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0));
    const k = (w * h) / Math.max(1, ar);
    if (k < 0.12) continue;
    if (isEmoji(a.s) && isEmoji(b.s)) continue;
    out.push({ k: +k.toFixed(2), a: a.s.slice(0, 40), b: b.s.slice(0, 40), at: [Math.round(Math.max(a.x0, b.x0)), Math.round(Math.max(a.y0, b.y0))] });
  }
  // chữ tràn ra ngoài khung hình
  const clipped = uniq.filter((b) => b.x0 < -2 || b.x1 > 1082 || b.y0 < -2 || b.y1 > 1922).map((b) => ({ s: b.s.slice(0, 40), x: [Math.round(b.x0), Math.round(b.x1)], y: Math.round(b.y0) }));
  return { texts: uniq.length, overlaps: out, clipped };
}
