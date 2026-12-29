// Bộ công cụ 2.5D cho canvas: phối cảnh, khối hộp có 3 mặt chiếu sáng, cầu, trụ, lưới isometric.
import { cached, light, dark, alpha } from './art.js';

// ---------- Camera phối cảnh ----------
// Thế giới: x sang phải, y lên trên, z đi vào trong màn hình. Mặt đất y = 0.
export function persp({ cx = 540, horizon = 300, camY = 600, f = 900, z0 = 400 } = {}) {
  const P = {
    cx, horizon, camY, f, z0,
    s(z) { return f / (z + z0); },
    // trả về [sx, sy, scale]
    p(x, y, z) { const k = f / (z + z0); return [cx + x * k, horizon + (camY - y) * k, k]; },
    // ngược: từ y màn hình trên mặt đất -> z
    zAt(sy) { return (camY * f) / Math.max(1, sy - horizon) - z0; },
  };
  return P;
}

// tứ giác mặt đất (đã chiếu)
export function quad(g, pts, fill) {
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); }
}
export function plane(g, P, x0, z0, x1, z1, y, fill) {
  quad(g, [P.p(x0, y, z0), P.p(x1, y, z0), P.p(x1, y, z1), P.p(x0, y, z1)], fill);
}

// ---------- Khối hộp trong phối cảnh ----------
// (x,z) là tâm đáy; w rộng, h cao, d sâu
export function box(g, P, x, y, z, w, h, d, color, { outline = true, topColor = null, sideK = 0.22, frontK = 0.06 } = {}) {
  const x0 = x - w / 2; const x1 = x + w / 2; const z0 = z - d / 2; const z1 = z + d / 2;
  const v = (X, Y, Z) => P.p(X, Y, Z);
  const fbl = v(x0, y, z0); const fbr = v(x1, y, z0); const ftl = v(x0, y + h, z0); const ftr = v(x1, y + h, z0);
  const bbl = v(x0, y, z1); const bbr = v(x1, y, z1); const btl = v(x0, y + h, z1); const btr = v(x1, y + h, z1);
  const ink = dark(color, 0.55);
  g.lineJoin = 'round'; g.lineWidth = Math.max(1, fbl[2] * 2.5); g.strokeStyle = ink;
  // mặt hông (bên nào hướng về camera)
  if (x1 < 0) { quad(g, [fbr, bbr, btr, ftr], dark(color, sideK)); if (outline) g.stroke(); }
  if (x0 > 0) { quad(g, [fbl, bbl, btl, ftl], dark(color, sideK)); if (outline) g.stroke(); }
  // mặt trên (thấy khi đỉnh thấp hơn camera)
  if (y + h < P.camY) {
    quad(g, [ftl, ftr, btr, btl], topColor || light(color, 0.22)); if (outline) g.stroke();
  }
  // mặt trước với gradient
  const gr = g.createLinearGradient(0, ftl[1], 0, fbl[1]);
  gr.addColorStop(0, light(color, 0.06)); gr.addColorStop(1, dark(color, frontK + 0.12));
  quad(g, [fbl, fbr, ftr, ftl], gr); if (outline) g.stroke();
  return { front: [fbl, fbr, ftr, ftl], top: [ftl, ftr, btr, btl] };
}

// ---------- Khối hộp 2.5D đơn giản trên màn hình (nhìn chéo từ trên-phải) ----------
// x,y góc trên-trái mặt trước; depth là độ dày nhìn thấy (đẩy lên-phải)
export function block(g, x, y, w, h, color, { depth = 14, dx = 0.6, r = 6, outline = true, shine = true } = {}) {
  const ox = depth * dx; const oy = -depth;
  const ink = dark(color, 0.55);
  g.lineJoin = 'round'; g.lineWidth = 2; g.strokeStyle = ink;
  // mặt trên
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + ox, y + oy); g.lineTo(x + w + ox, y + oy); g.lineTo(x + w, y); g.closePath();
  g.fillStyle = light(color, 0.28); g.fill(); if (outline) g.stroke();
  // mặt phải
  g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w + ox, y + oy); g.lineTo(x + w + ox, y + h + oy); g.lineTo(x + w, y + h); g.closePath();
  g.fillStyle = dark(color, 0.28); g.fill(); if (outline) g.stroke();
  // mặt trước
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, light(color, 0.1)); gr.addColorStop(1, dark(color, 0.14));
  g.beginPath(); g.roundRect(x, y, w, h, [0, 0, r, r]); g.fillStyle = gr; g.fill(); if (outline) g.stroke();
  if (shine) { g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x + 4, y + 3, w - 8, Math.max(2, h * 0.16)); }
}

// ---------- Cầu được chiếu sáng (cache theo màu) ----------
export function sphereSprite(color, { gloss = 1 } = {}) {
  return cached(`sph|${color}|${gloss}`, 128, 128, (g) => {
    const gr = g.createRadialGradient(44, 40, 4, 64, 64, 64);
    gr.addColorStop(0, light(color, 0.6)); gr.addColorStop(0.35, light(color, 0.15)); gr.addColorStop(0.75, color); gr.addColorStop(1, dark(color, 0.5));
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    // ánh sáng phản xạ từ mặt đất (bounce light)
    const bl = g.createRadialGradient(70, 120, 4, 70, 110, 50);
    bl.addColorStop(0, alpha(light(color, 0.4), 0.55)); bl.addColorStop(1, alpha(color, 0));
    g.fillStyle = bl; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    // điểm phản chiếu
    g.fillStyle = `rgba(255,255,255,${0.85 * gloss})`; g.beginPath(); g.ellipse(42, 36, 16, 10, -0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = `rgba(255,255,255,${0.5 * gloss})`; g.beginPath(); g.arc(84, 92, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = dark(color, 0.6); g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.stroke();
  });
}
export function sphere(g, x, y, r, color, o = {}) {
  const s = sphereSprite(color, o);
  g.drawImage(s, x - r, y - r, r * 2, r * 2);
}

// ---------- Trụ đứng (cột, đinh, bục) ----------
export function cylinder(g, x, y, rx, ry, h, color, { top = null } = {}) {
  // y là tâm đáy
  const gr = g.createLinearGradient(x - rx, 0, x + rx, 0);
  gr.addColorStop(0, dark(color, 0.35)); gr.addColorStop(0.35, light(color, 0.25)); gr.addColorStop(0.7, color); gr.addColorStop(1, dark(color, 0.45));
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(x - rx, y - h); g.lineTo(x - rx, y); g.ellipse(x, y, rx, ry, 0, Math.PI, 0, true); g.lineTo(x + rx, y - h); g.closePath(); g.fill();
  g.fillStyle = top || light(color, 0.35);
  g.beginPath(); g.ellipse(x, y - h, rx, ry, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = dark(color, 0.55); g.lineWidth = Math.max(1, rx * 0.08); g.stroke();
}

// ---------- Isometric ----------
export function iso({ ox = 540, oy = 400, tw = 120, th = 60 } = {}) {
  return {
    tw, th,
    p(ix, iy, h = 0) { return [ox + (ix - iy) * tw / 2, oy + (ix + iy) * th / 2 - h]; },
  };
}
// ô đất isometric dạng khối (có 2 mặt hông)
export function isoBlock(g, I, ix, iy, h, color, { top = null, outline = true, z = 0 } = {}) {
  const [cx, cy] = I.p(ix, iy, z);
  const hw = I.tw / 2; const hh = I.th / 2;
  const T = [cx, cy - h]; const R = [cx + hw, cy + hh - h]; const B = [cx, cy + 2 * hh - h]; const L = [cx - hw, cy + hh - h];
  g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = dark(color, 0.5);
  if (h > 0) {
    quad(g, [L, B, [B[0], B[1] + h], [L[0], L[1] + h]], dark(color, 0.18)); if (outline) g.stroke();
    quad(g, [B, R, [R[0], R[1] + h], [B[0], B[1] + h]], dark(color, 0.34)); if (outline) g.stroke();
  }
  quad(g, [T, R, B, L], top || color); if (outline) g.stroke();
  return { cx, cy: cy + hh - h };
}
