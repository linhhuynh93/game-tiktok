// Bộ đồ hoạ dùng chung: font, màu, nền nhiều lớp, ánh sáng, chữ nghệ thuật, khung kính, nhân vật chibi.
// Mọi thứ tĩnh được vẽ 1 lần vào canvas phụ (cache) rồi tái sử dụng để giữ 60fps ở 1080x1920.

const W = 1080;
const H = 1920;

export const DISPLAY = "'Baloo 2', 'Be Vietnam Pro', system-ui, -apple-system, sans-serif";
export const BODY = "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

// Vùng an toàn: giao diện TikTok trên điện thoại che phần trên cùng và góc dưới-trái.
export const SAFE = { top: 120, titleY: 160, contentTop: 215, contentBottom: 1430, rulesY: 1468, bottom: 1500 };

// ---------- cache canvas ----------
const cache = new Map();
function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}
export function cached(key, w, h, draw) {
  let c = cache.get(key);
  if (!c) {
    c = mk(w, h);
    draw(c.getContext('2d'), c);
    cache.set(key, c);
    if (cache.size > 1500) cache.delete(cache.keys().next().value);
  }
  return c;
}

// ---------- màu ----------
const _cc = mk(1, 1).getContext('2d');
const rgbCache = new Map();
export function rgb(c) {
  let r = rgbCache.get(c);
  if (r) return r;
  _cc.fillStyle = '#000';
  _cc.fillStyle = c;
  const s = _cc.fillStyle;
  if (s[0] === '#') r = [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  else { const m = s.match(/[\d.]+/g) || [0, 0, 0]; r = [+m[0], +m[1], +m[2]]; }
  rgbCache.set(c, r);
  return r;
}
export function mix(c, target, t) {
  const a = rgb(c);
  const b = target === 'w' ? [255, 255, 255] : target === 'k' ? [0, 0, 0] : rgb(target);
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}
export const light = (c, t) => mix(c, 'w', t);
export const dark = (c, t) => mix(c, 'k', t);
export function alpha(c, a) { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; }

// số ngẫu nhiên cố định theo hạt giống (để sao, mây… không nhảy lung tung mỗi khung hình)
export function sr(i, seed = 1) { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); }

// ---------- ánh sáng ----------
export function glowSprite(color, r = 64) {
  return cached(`glow|${color}|${r}`, r * 2, r * 2, (g) => {
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, alpha(color, 1));
    gr.addColorStop(0.22, alpha(color, 0.6));
    gr.addColorStop(0.55, alpha(color, 0.18));
    gr.addColorStop(1, alpha(color, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, r * 2, r * 2);
  });
}
export function glow(g, color, x, y, size, a = 1, additive = true) {
  if (a <= 0 || size < 1) return;
  const s = glowSprite(color);
  const pa = g.globalAlpha;
  const pc = g.globalCompositeOperation;
  g.globalAlpha = pa * a;
  if (additive) g.globalCompositeOperation = 'lighter';
  g.drawImage(s, x - size / 2, y - size / 2, size, size);
  g.globalAlpha = pa;
  g.globalCompositeOperation = pc;
}

// Tia sáng xoay (sunburst) – dùng cho khoảnh khắc tặng quà, chiến thắng
export function rays(g, x, y, t, { color = '#ffd23f', n = 14, len = 900, alpha: a = 0.22, speed = 0.25, width = 0.5 } = {}) {
  g.save();
  g.translate(x, y);
  g.rotate(t * speed);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, len);
  gr.addColorStop(0, alpha(color, a));
  gr.addColorStop(1, alpha(color, 0));
  g.fillStyle = gr;
  const step = (Math.PI * 2) / n;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a0 = i * step;
    g.moveTo(0, 0);
    g.arc(0, 0, len, a0, a0 + step * width);
    g.closePath();
  }
  g.fill();
  g.restore();
}

// ---------- nền ----------
export function vgrad(stops, key = stops.join(',')) {
  return cached('vg|' + key, W, H, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    // hạt nhiễu rất nhẹ cho đỡ "phẳng"
    const img = g.getImageData(0, 0, W, H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 7; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
  });
}
export function background(g, stops) { g.drawImage(vgrad(stops), 0, 0); }

export function vignette(g, strength = 0.55, color = '#000') {
  const c = cached(`vig|${strength}|${color}`, W, H, (cg) => {
    const gr = cg.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.5, H * 0.75);
    gr.addColorStop(0, alpha(color, 0));
    gr.addColorStop(1, alpha(color, strength));
    cg.fillStyle = gr;
    cg.fillRect(0, 0, W, H);
  });
  g.drawImage(c, 0, 0);
}

export function stars(g, t, { n = 120, seed = 1, y0 = 0, y1 = H, size = 3, color = '#fff' } = {}) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = sr(i, seed) * W;
    const y = y0 + sr(i + 500, seed) * (y1 - y0);
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + sr(i + 900, seed) * 1.8) + i));
    const s = size * (0.4 + sr(i + 1300, seed));
    g.globalAlpha = tw;
    g.fillRect(x - s / 2, y - s / 2, s, s);
    if (s > size * 1.1 && tw > 0.85) glow(g, '#bfe0ff', x, y, s * 9, 0.35);
  }
  g.globalAlpha = 1;
}

function cloudSprite(color, seed) {
  return cached(`cloud|${color}|${seed}`, 520, 240, (g) => {
    const puffs = 7;
    for (let i = 0; i < puffs; i++) {
      const x = 90 + (i / (puffs - 1)) * 340 + (sr(i, seed) - 0.5) * 40;
      const r = 55 + sr(i + 30, seed) * 55 - Math.abs(i - 3) * 8;
      const y = 150 - r * 0.45 - sr(i + 60, seed) * 25;
      const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
      gr.addColorStop(0, light(color, 0.6));
      gr.addColorStop(0.7, color);
      gr.addColorStop(1, alpha(color, 0));
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = alpha(dark(color, 0.08), 0.6);
    g.beginPath(); g.ellipse(260, 170, 210, 26, 0, 0, Math.PI * 2); g.fill();
  });
}
export function clouds(g, t, { n = 5, y0 = 200, y1 = 700, speed = 18, a = 0.9, color = '#ffffff', seed = 3, scale = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const sc = scale * (0.55 + sr(i + 7, seed) * 0.7);
    const w = 520 * sc;
    const span = W + w;
    const x = ((sr(i, seed) * span + t * speed * (0.6 + sc * 0.6)) % span) - w;
    const y = y0 + sr(i + 20, seed) * (y1 - y0);
    g.globalAlpha = a;
    g.drawImage(cloudSprite(color, (i % 3) + seed * 10), x, y, w, 240 * sc);
  }
  g.globalAlpha = 1;
}

// đốm sáng mờ trôi lên (bokeh)
export function bokeh(g, t, { n = 18, colors = ['#ff7ad9', '#5ee6ff', '#ffd23f'], seed = 5, y0 = 0, y1 = H, size = 140, a = 0.25, speed = 20 } = {}) {
  for (let i = 0; i < n; i++) {
    const span = y1 - y0 + size;
    const y = y1 - ((sr(i + 40, seed) * span + t * speed * (0.5 + sr(i, seed))) % span);
    const x = sr(i, seed) * W + Math.sin(t * 0.4 + i) * 30;
    glow(g, colors[i % colors.length], x, y, size * (0.5 + sr(i + 80, seed)), a);
  }
}

// dãy đồi/núi nhiều lớp
export function hills(g, baseY, { amp = 60, color = '#2b8a4a', seed = 9, freq = 3, top = null } = {}) {
  const c = cached(`hill|${baseY}|${amp}|${color}|${seed}|${freq}`, W, H - baseY + amp * 2, (cg, cv) => {
    const off = amp * 2;
    cg.beginPath();
    cg.moveTo(0, cv.height);
    for (let x = 0; x <= W; x += 12) {
      const y = off - amp * (0.6 * Math.sin((x / W) * Math.PI * freq + seed) + 0.4 * Math.sin((x / W) * Math.PI * freq * 2.3 + seed * 2));
      cg.lineTo(x, y);
    }
    cg.lineTo(W, cv.height);
    cg.closePath();
    const gr = cg.createLinearGradient(0, 0, 0, cv.height);
    gr.addColorStop(0, top || light(color, 0.18));
    gr.addColorStop(0.35, color);
    gr.addColorStop(1, dark(color, 0.35));
    cg.fillStyle = gr;
    cg.fill();
    cg.lineWidth = 4;
    cg.strokeStyle = alpha(light(color, 0.45), 0.6);
    cg.stroke();
  });
  g.drawImage(c, 0, baseY - amp * 2);
}

// ---------- chữ nghệ thuật ----------
// Chữ kiểu game: tô gradient, viền dày, bóng đổ.
export function fancyText(g, str, x, y, { size = 72, colors = ['#fffbe0', '#ffc531'], stroke = null, strokeColor = '#2b1440', shadow = true, align = 'center', weight = 800, maxWidth = null, font = DISPLAY, scale = 1 } = {}) {
  str = String(str);
  g.save();
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  if (maxWidth) {
    const w = g.measureText(str).width;
    if (w > maxWidth) scale *= maxWidth / w;
  }
  g.translate(x, y);
  if (scale !== 1) g.scale(scale, scale);
  const sw = stroke ?? Math.max(4, size * 0.16);
  g.lineJoin = 'round';
  g.miterLimit = 2;
  const dy = size * 0.06; // Baloo hơi cao: dịch xuống cho cân giữa
  if (shadow) {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = sw;
    g.strokeText(str, 0, dy + size * 0.09);
    g.fillText(str, 0, dy + size * 0.09);
  }
  if (sw) { g.lineWidth = sw; g.strokeStyle = strokeColor; g.strokeText(str, 0, dy); }
  const gr = g.createLinearGradient(0, -size * 0.45, 0, size * 0.45);
  if (colors.length === 1) g.fillStyle = colors[0];
  else { colors.forEach((c, i) => gr.addColorStop(i / (colors.length - 1), c)); g.fillStyle = gr; }
  g.fillText(str, 0, dy);
  g.restore();
}

// ---------- khung kính ----------
export function glass(g, x, y, w, h, { r = 28, tint = '#151a3c', a = 0.72, border = 'rgba(255,255,255,0.22)', accent = null, shadow = true, lw = 3 } = {}) {
  g.save();
  if (shadow) { g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 24; g.shadowOffsetY = 8; }
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, alpha(light(tint, 0.12), a));
  gr.addColorStop(1, alpha(dark(tint, 0.25), a));
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.restore();
  // viền
  g.lineWidth = lw;
  if (accent) {
    const bg = g.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, light(accent, 0.35));
    bg.addColorStop(0.5, accent);
    bg.addColorStop(1, dark(accent, 0.2));
    g.strokeStyle = bg;
  } else g.strokeStyle = border;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
  // ánh sáng mép trên
  g.save();
  g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, h - 6, Math.max(0, r - 3)); g.clip();
  const hl = g.createLinearGradient(0, y, 0, y + Math.min(60, h * 0.5));
  hl.addColorStop(0, 'rgba(255,255,255,0.16)');
  hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl;
  g.fillRect(x, y, w, Math.min(60, h * 0.5));
  g.restore();
}

// nút/thẻ bóng bẩy (kiểu nút game)
export function gem(g, x, y, w, h, color, { r = h / 2, depth = 8 } = {}) {
  g.fillStyle = dark(color, 0.45);
  g.beginPath(); g.roundRect(x, y + depth, w, h, r); g.fill();
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, light(color, 0.3));
  gr.addColorStop(0.5, color);
  gr.addColorStop(1, dark(color, 0.15));
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.beginPath(); g.roundRect(x + r * 0.4, y + 5, w - r * 0.8, h * 0.32, h * 0.16); g.fill();
}

// thanh tiến độ bóng bẩy
export function meter(g, x, y, w, h, pct, color, { bg = 'rgba(0,0,0,0.45)', glowOn = true, t = 0 } = {}) {
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill();
  pct = Math.max(0, Math.min(1, pct));
  if (pct <= 0) return;
  const fw = Math.max(h, w * pct);
  g.save();
  g.beginPath(); g.roundRect(x, y, fw, h, h / 2); g.clip();
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, light(color, 0.35));
  gr.addColorStop(0.55, color);
  gr.addColorStop(1, dark(color, 0.25));
  g.fillStyle = gr;
  g.fillRect(x, y, fw, h);
  // sọc chạy
  g.globalAlpha = 0.18;
  g.fillStyle = '#fff';
  const sp = h * 1.4;
  for (let sx = x - sp * 2 + ((t * 60) % (sp * 2)); sx < x + fw; sx += sp * 2) {
    g.beginPath(); g.moveTo(sx, y + h); g.lineTo(sx + sp, y); g.lineTo(sx + sp * 2, y); g.lineTo(sx + sp, y + h); g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(x, y + 2, fw, h * 0.28);
  g.restore();
  if (glowOn && pct < 1) glow(g, color, x + fw, y + h / 2, h * 3.5, 0.7);
}

// ---------- hình vẽ nhỏ ----------
export function heart(g, x, y, s, color = '#ff3d6e', rot = 0) {
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.scale(s / 100, s / 100);
  g.beginPath();
  g.moveTo(0, 30);
  g.bezierCurveTo(-60, -10, -45, -60, 0, -32);
  g.bezierCurveTo(45, -60, 60, -10, 0, 30);
  const gr = g.createLinearGradient(0, -50, 0, 30);
  gr.addColorStop(0, light(color, 0.35));
  gr.addColorStop(1, dark(color, 0.1));
  g.fillStyle = gr;
  g.fill();
  g.lineWidth = 5; g.strokeStyle = dark(color, 0.35); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.ellipse(-20, -30, 9, 6, -0.6, 0, Math.PI * 2); g.fill();
  g.restore();
}

export function star(g, x, y, r, color = '#ffd23f', rot = 0, points = 5, inner = 0.48) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 ? r * inner : r;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.restore();
}

// lấp lánh 4 cánh
export function sparkle(g, x, y, r, color = '#fff', a = 1) {
  g.save();
  g.globalAlpha *= a;
  g.translate(x, y);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, -r); g.quadraticCurveTo(0, 0, r, 0); g.quadraticCurveTo(0, 0, 0, r); g.quadraticCurveTo(0, 0, -r, 0); g.quadraticCurveTo(0, 0, 0, -r);
  g.fill();
  g.restore();
}

export function coin(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  gr.addColorStop(0, '#fff6b0');
  gr.addColorStop(0.6, '#ffc531');
  gr.addColorStop(1, '#c47a00');
  g.fillStyle = gr;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.lineWidth = r * 0.14; g.strokeStyle = '#8a5200'; g.stroke();
  g.lineWidth = r * 0.1; g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.beginPath(); g.arc(x, y, r * 0.66, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
}

// ---------- NHÂN VẬT CHIBI ----------
// Nhân vật tròn trịa, mắt to, có biểu cảm + mũ. (x,y) = điểm chân chạm đất. size ≈ chiều cao thân.
const HATS = ['crown', 'helmet', 'band', 'cap', 'wizard', 'chef', 'horns', 'leaf', 'ears', 'bow', 'none'];
export { HATS };

function drawHat(g, s, hat, hc, body) {
  const top = -s * 0.46;
  g.lineJoin = 'round';
  if (hat === 'crown') {
    const w = s * 0.42;
    g.beginPath();
    g.moveTo(-w / 2, top + s * 0.06);
    g.lineTo(-w / 2, top - s * 0.14); g.lineTo(-w / 4, top - s * 0.04); g.lineTo(0, top - s * 0.2); g.lineTo(w / 4, top - s * 0.04); g.lineTo(w / 2, top - s * 0.14);
    g.lineTo(w / 2, top + s * 0.06); g.closePath();
    const gr = g.createLinearGradient(0, top - s * 0.2, 0, top + s * 0.06);
    gr.addColorStop(0, '#fff3a0'); gr.addColorStop(1, '#f0a500');
    g.fillStyle = gr; g.fill();
    g.lineWidth = s * 0.03; g.strokeStyle = '#8a5200'; g.stroke();
    g.fillStyle = '#ff3d6e'; g.beginPath(); g.arc(0, top - s * 0.02, s * 0.035, 0, Math.PI * 2); g.fill();
  } else if (hat === 'helmet') {
    g.beginPath(); g.ellipse(0, top + s * 0.12, s * 0.43, s * 0.3, 0, Math.PI, 0); g.closePath();
    const gr = g.createLinearGradient(0, top - s * 0.18, 0, top + s * 0.12);
    gr.addColorStop(0, light(hc, 0.3)); gr.addColorStop(1, dark(hc, 0.2));
    g.fillStyle = gr; g.fill();
    g.lineWidth = s * 0.035; g.strokeStyle = dark(hc, 0.5); g.stroke();
    g.fillStyle = dark(hc, 0.25); g.beginPath(); g.roundRect(-s * 0.47, top + s * 0.08, s * 0.94, s * 0.07, s * 0.035); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.ellipse(-s * 0.14, top - s * 0.06, s * 0.1, s * 0.05, -0.4, 0, Math.PI * 2); g.fill();
  } else if (hat === 'band') {
    g.save();
    g.beginPath(); g.ellipse(0, 0, s * 0.5, s * 0.46, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = hc; g.fillRect(-s * 0.6, top + s * 0.13, s * 1.2, s * 0.1);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-s * 0.6, top + s * 0.13, s * 1.2, s * 0.025);
    g.restore();
    g.fillStyle = hc;
    g.beginPath(); g.moveTo(s * 0.45, top + s * 0.16); g.lineTo(s * 0.66, top + s * 0.08); g.lineTo(s * 0.62, top + s * 0.22); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(s * 0.45, top + s * 0.2); g.lineTo(s * 0.64, top + s * 0.3); g.lineTo(s * 0.52, top + s * 0.32); g.closePath(); g.fill();
  } else if (hat === 'cap') {
    g.beginPath(); g.ellipse(0, top + s * 0.1, s * 0.4, s * 0.24, 0, Math.PI, 0); g.closePath();
    g.fillStyle = hc; g.fill(); g.lineWidth = s * 0.03; g.strokeStyle = dark(hc, 0.45); g.stroke();
    g.beginPath(); g.ellipse(s * 0.26, top + s * 0.1, s * 0.28, s * 0.06, 0, 0, Math.PI * 2); g.fillStyle = dark(hc, 0.15); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, top - s * 0.13, s * 0.03, 0, Math.PI * 2); g.fill();
  } else if (hat === 'wizard') {
    g.beginPath(); g.moveTo(-s * 0.3, top + s * 0.08); g.quadraticCurveTo(s * 0.05, top - s * 0.2, s * 0.12, top - s * 0.5); g.quadraticCurveTo(s * 0.12, top - s * 0.1, s * 0.3, top + s * 0.08); g.closePath();
    const gr = g.createLinearGradient(0, top - s * 0.5, 0, top + s * 0.08);
    gr.addColorStop(0, light(hc, 0.25)); gr.addColorStop(1, dark(hc, 0.2));
    g.fillStyle = gr; g.fill(); g.lineWidth = s * 0.03; g.strokeStyle = dark(hc, 0.5); g.stroke();
    g.fillStyle = dark(hc, 0.3); g.beginPath(); g.ellipse(0, top + s * 0.08, s * 0.4, s * 0.07, 0, 0, Math.PI * 2); g.fill();
    star(g, -s * 0.02, top - s * 0.15, s * 0.06, '#ffd23f');
  } else if (hat === 'chef') {
    g.fillStyle = '#fff'; g.strokeStyle = '#c9c9d6'; g.lineWidth = s * 0.03;
    for (const [dx, r] of [[-0.15, 0.14], [0.15, 0.14], [0, 0.17]]) { g.beginPath(); g.arc(dx * s, top - s * 0.1, r * s, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.beginPath(); g.roundRect(-s * 0.24, top - s * 0.06, s * 0.48, s * 0.15, s * 0.03); g.fill(); g.stroke();
  } else if (hat === 'horns') {
    for (const sx of [-1, 1]) {
      g.beginPath(); g.moveTo(sx * s * 0.18, top + s * 0.06); g.quadraticCurveTo(sx * s * 0.34, top - s * 0.12, sx * s * 0.26, top - s * 0.26); g.quadraticCurveTo(sx * s * 0.22, top - s * 0.06, sx * s * 0.06, top + s * 0.04); g.closePath();
      const gr = g.createLinearGradient(0, top - s * 0.26, 0, top + s * 0.06); gr.addColorStop(0, '#fff6e0'); gr.addColorStop(1, hc);
      g.fillStyle = gr; g.fill(); g.lineWidth = s * 0.025; g.strokeStyle = dark(hc, 0.5); g.stroke();
    }
  } else if (hat === 'leaf') {
    g.strokeStyle = '#2e7d32'; g.lineWidth = s * 0.03;
    g.beginPath(); g.moveTo(0, top + s * 0.02); g.quadraticCurveTo(s * 0.02, top - s * 0.08, 0, top - s * 0.12); g.stroke();
    for (const sx of [-1, 1]) {
      g.beginPath(); g.ellipse(sx * s * 0.08, top - s * 0.14, s * 0.09, s * 0.045, sx * -0.5, 0, Math.PI * 2);
      g.fillStyle = sx < 0 ? '#5fd068' : '#43b04e'; g.fill(); g.stroke();
    }
  } else if (hat === 'ears') {
    for (const sx of [-1, 1]) {
      g.beginPath(); g.moveTo(sx * s * 0.12, top + s * 0.08); g.lineTo(sx * s * 0.34, top - s * 0.16); g.lineTo(sx * s * 0.4, top + s * 0.16); g.closePath();
      g.fillStyle = body; g.fill(); g.lineWidth = s * 0.035; g.strokeStyle = dark(body, 0.5); g.stroke();
      g.beginPath(); g.moveTo(sx * s * 0.2, top + s * 0.08); g.lineTo(sx * s * 0.32, top - s * 0.06); g.lineTo(sx * s * 0.35, top + s * 0.12); g.closePath();
      g.fillStyle = '#ffb3c7'; g.fill();
    }
  } else if (hat === 'bow') {
    g.fillStyle = hc; g.strokeStyle = dark(hc, 0.4); g.lineWidth = s * 0.025;
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.22, top + s * 0.02); g.lineTo(s * 0.22 + sx * s * 0.14, top - s * 0.08); g.lineTo(s * 0.22 + sx * s * 0.14, top + s * 0.12); g.closePath(); g.fill(); g.stroke(); }
    g.beginPath(); g.arc(s * 0.22, top + s * 0.02, s * 0.045, 0, Math.PI * 2); g.fill(); g.stroke();
  }
}

function drawFace(g, s, face, closed, turn = 0) {
  const ink = '#2a1a2e';
  const ey = -s * 0.04;
  const ex = s * 0.165;
  g.save(); g.translate(turn * s * 0.1, 0); g.scale(1 - Math.abs(turn) * 0.08, 1);
  // lông mày
  g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = s * 0.035;
  if (face === 'angry' || face === 'determined') {
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * (ex + s * 0.09), ey - s * 0.16); g.lineTo(sx * (ex - s * 0.07), ey - s * 0.1); g.stroke(); }
  } else if (face === 'sad' || face === 'wow') {
    for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * (ex + s * 0.08), ey - s * 0.12); g.lineTo(sx * (ex - s * 0.06), ey - s * 0.17); g.stroke(); }
  }
  // mắt
  for (const sx of [-1, 1]) {
    const x = sx * ex;
    if (closed || face === 'sleep') {
      g.beginPath(); g.arc(x, ey, s * 0.07, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    } else if (face === 'grin' || face === 'cheer') {
      g.beginPath(); g.arc(x, ey + s * 0.03, s * 0.075, 1.15 * Math.PI, 1.85 * Math.PI); g.lineWidth = s * 0.045; g.stroke(); g.lineWidth = s * 0.035;
    } else {
      const ry = face === 'wow' ? s * 0.12 : s * 0.11;
      g.fillStyle = '#fff';
      g.beginPath(); g.ellipse(x, ey, s * 0.085, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = ink;
      const pr = face === 'angry' ? s * 0.05 : s * 0.065;
      g.beginPath(); g.ellipse(x + sx * s * 0.005, ey + s * 0.02, pr, pr * 1.15, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(x - s * 0.02, ey - s * 0.015, s * 0.026, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x + s * 0.025, ey + s * 0.04, s * 0.012, 0, Math.PI * 2); g.fill();
    }
  }
  // má hồng
  g.fillStyle = 'rgba(255,110,150,0.45)';
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * s * 0.29, ey + s * 0.1, s * 0.065, s * 0.04, 0, 0, Math.PI * 2); g.fill(); }
  // miệng
  const my = ey + s * 0.13;
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = s * 0.03;
  if (face === 'grin' || face === 'cheer') {
    g.beginPath(); g.moveTo(-s * 0.09, my - s * 0.01); g.quadraticCurveTo(0, my + s * 0.15, s * 0.09, my - s * 0.01); g.closePath(); g.fill();
    g.fillStyle = '#ff6b8a'; g.beginPath(); g.ellipse(0, my + s * 0.06, s * 0.045, s * 0.025, 0, 0, Math.PI * 2); g.fill();
  } else if (face === 'wow') {
    g.beginPath(); g.ellipse(0, my + s * 0.02, s * 0.04, s * 0.055, 0, 0, Math.PI * 2); g.fill();
  } else if (face === 'angry') {
    g.beginPath(); g.moveTo(-s * 0.07, my + s * 0.04); g.quadraticCurveTo(0, my - s * 0.02, s * 0.07, my + s * 0.04); g.stroke();
  } else if (face === 'sad') {
    g.beginPath(); g.moveTo(-s * 0.06, my + s * 0.04); g.quadraticCurveTo(0, my - s * 0.01, s * 0.06, my + s * 0.04); g.stroke();
  } else if (face === 'determined') {
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-s * 0.08, my - s * 0.01, s * 0.16, s * 0.055, s * 0.015); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-s * 0.08, my + s * 0.017); g.lineTo(s * 0.08, my + s * 0.017); g.lineWidth = s * 0.012; g.stroke();
  } else if (face === 'sleep') {
    g.beginPath(); g.ellipse(0, my + s * 0.01, s * 0.025, s * 0.02, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.beginPath(); g.moveTo(-s * 0.06, my); g.quadraticCurveTo(-s * 0.03, my + s * 0.05, 0, my + s * 0.01); g.quadraticCurveTo(s * 0.03, my + s * 0.05, s * 0.06, my); g.stroke();
  }
  g.restore();
}

// ================= NHÂN VẬT 2.5D CÓ KHUNG XƯƠNG =================
// Đầu + thân là sprite cache (tô khối, viền sáng); tay chân vẽ trực tiếp bằng động học thuận
// (vai→khuỷu→bàn tay, hông→gối→bàn chân) nên mọi tư thế đều chuyển động mượt.

// bóng mềm dưới chân (gradient tròn cache 1 lần)
const softShadow = () => cached('soft_shadow', 128, 64, (g) => {
  const gr = g.createRadialGradient(64, 32, 2, 64, 32, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.setTransform(1, 0, 0, 0.5, 0, 0); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill();
});
export function contactShadow(g, x, y, w, h, a = 1) {
  g.globalAlpha = a; g.drawImage(softShadow(), x - w / 2, y - h / 2, w, h); g.globalAlpha = 1;
}

// tô khối kiểu 3D: sáng trên-trái, tối dưới-phải, viền sáng phía sau (rim light)
function shadeBlob(g, rx, ry, color, s) {
  const gr = g.createRadialGradient(-rx * 0.35, -ry * 0.42, rx * 0.08, 0, 0, Math.max(rx, ry) * 1.15);
  gr.addColorStop(0, light(color, 0.45));
  gr.addColorStop(0.45, color);
  gr.addColorStop(0.85, dark(color, 0.28));
  gr.addColorStop(1, dark(color, 0.45));
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = gr; g.fill();
  // rim light
  g.save(); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = s * 0.05;
  g.beginPath(); g.ellipse(-rx * 0.06, -ry * 0.04, rx, ry, 0, Math.PI * 0.05, Math.PI * 0.42); g.stroke();
  g.restore();
  g.lineWidth = s * 0.04; g.strokeStyle = dark(color, 0.6);
  g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.stroke();
  // điểm bóng loáng
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.ellipse(-rx * 0.42, -ry * 0.5, rx * 0.2, ry * 0.1, -0.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.beginPath(); g.arc(-rx * 0.58, -ry * 0.38, rx * 0.045, 0, Math.PI * 2); g.fill();
}

function headSprite(color, face, hat, hatColor, closed, bucket, turn) {
  const key = `head|${color}|${face}|${hat}|${hatColor}|${closed ? 1 : 0}|${bucket}|${turn}`;
  const pad = bucket * 0.7;
  return cached(key, bucket + pad * 2, bucket + pad * 2, (g, c) => {
    const s = bucket;
    g.translate(c.width / 2, c.height / 2);
    if (hat === 'ears') drawHat(g, s, hat, hatColor, color);
    shadeBlob(g, s * 0.5, s * 0.46, color, s);
    drawFace(g, s, face, closed, turn);
    if (hat !== 'ears' && hat !== 'none') { g.save(); g.translate(turn * s * 0.04, 0); drawHat(g, s, hat, hatColor, color); g.restore(); }
  });
}

function torsoSprite(color, bucket, belly, accent) {
  const key = `torso|${color}|${bucket}|${belly}|${accent}`;
  return cached(key, bucket * 1.2, bucket * 1.2, (g, c) => {
    const s = bucket;
    g.translate(c.width / 2, c.height / 2);
    // thân hình quả lê
    const w = s * 0.33; const h = s * 0.36;
    g.beginPath();
    g.moveTo(-w * 0.62, -h * 0.5);
    g.bezierCurveTo(-w * 1.05, -h * 0.1, -w * 1.1, h * 0.5, 0, h * 0.5);
    g.bezierCurveTo(w * 1.1, h * 0.5, w * 1.05, -h * 0.1, w * 0.62, -h * 0.5);
    g.closePath();
    const gr = g.createLinearGradient(-w, -h, w, h);
    gr.addColorStop(0, light(color, 0.3)); gr.addColorStop(0.5, color); gr.addColorStop(1, dark(color, 0.35));
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    if (belly) { g.fillStyle = alpha(light(color, 0.65), 0.7); g.beginPath(); g.ellipse(-w * 0.1, h * 0.12, w * 0.55, h * 0.36, 0, 0, Math.PI * 2); g.fill(); }
    if (accent) { g.fillStyle = accent; g.fillRect(-w * 1.2, h * 0.18, w * 2.4, h * 0.13); g.fillStyle = '#ffd23f'; g.fillRect(-w * 0.12, h * 0.16, w * 0.24, h * 0.17); }
    // bóng đổ của đầu lên cổ (ambient occlusion)
    const ao = g.createLinearGradient(0, -h * 0.5, 0, -h * 0.1);
    ao.addColorStop(0, 'rgba(0,0,0,0.35)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ao; g.fillRect(-w * 1.2, -h * 0.5, w * 2.4, h * 0.4);
    g.restore();
    g.lineWidth = s * 0.035; g.strokeStyle = dark(color, 0.6); g.stroke();
  });
}

const frac = (v) => v - Math.floor(v);
const easeO = (k) => 1 - (1 - k) * (1 - k);

// Tính tư thế: trả về góc khớp (rad, 0 = thẳng xuống, dương = hướng mặt)
function posePose(pose, t, seed, u) {
  const P = { bob: 0, lean: 0, sy: 1, head: 0, armF: [0.12, 0.2], armB: [-0.1, 0.2], legF: [0, 0], legB: [0, 0], air: 0, weapon: 0.4 };
  const b = Math.sin(t * 2.2 + seed);
  if (pose === 'walk' || pose === 'run') {
    const sp = pose === 'run' ? 13 : 9;
    const f = t * sp + seed;
    const sw = pose === 'run' ? 0.75 : 0.55;
    P.legF = [Math.sin(f) * sw, Math.max(0, -Math.cos(f)) * 0.9];
    P.legB = [-Math.sin(f) * sw, Math.max(0, Math.cos(f)) * 0.9];
    P.armF = [-Math.sin(f) * sw * 1.1, 0.45 + Math.max(0, Math.sin(f)) * 0.4];
    P.armB = [Math.sin(f) * sw * 1.1, 0.45 + Math.max(0, -Math.sin(f)) * 0.4];
    P.bob = -Math.abs(Math.cos(f)) * u * (pose === 'run' ? 0.07 : 0.04);
    P.lean = pose === 'run' ? 0.16 : 0.07;
    P.head = Math.sin(f * 2 - 0.9) * 0.04;
    P.sy = 1 + Math.cos(f * 2) * 0.025;
  } else if (pose === 'cheer') {
    const p = frac(t * 1.35 + seed * 0.13);
    if (p < 0.2) { const k = p / 0.2; P.sy = 1 - Math.sin(k * Math.PI) * 0.14; P.bob = Math.sin(k * Math.PI) * u * 0.04; P.legF = [0.3 * Math.sin(k * Math.PI), 0.7 * Math.sin(k * Math.PI)]; P.legB = [-0.3 * Math.sin(k * Math.PI), 0.7 * Math.sin(k * Math.PI)]; }
    else if (p < 0.78) { const k = (p - 0.2) / 0.58; P.air = Math.sin(k * Math.PI) * u * 0.32; P.sy = 1 + (k < 0.3 ? (0.3 - k) * 0.35 : 0); P.legF = [0.45, 1.1 * Math.sin(k * Math.PI)]; P.legB = [-0.1, 1.3 * Math.sin(k * Math.PI)]; }
    else { const k = (p - 0.78) / 0.22; P.sy = 1 - Math.sin(k * Math.PI) * 0.12; P.bob = Math.sin(k * Math.PI) * u * 0.035; }
    const w = Math.sin(t * 15 + seed) * 0.25;
    P.armF = [-2.35 + w, -0.2]; P.armB = [2.35 + w * 0.5, 0.2];
    P.head = Math.sin(t * 7 + seed) * 0.07;
  } else if (pose === 'pull') {
    const j = Math.sin(t * 11 + seed);
    P.lean = -0.38 + j * 0.04; P.bob = u * 0.06;
    P.legF = [0.75, 0.15]; P.legB = [-0.15, 0.8];
    P.armF = [1.45 + j * 0.06, 0.1]; P.armB = [1.3 + j * 0.05, 0.25];
    P.head = 0.1 + j * 0.03; P.sy = 0.96 + j * 0.02;
  } else if (pose === 'attack') {
    const p = frac(t * 1.9 + seed * 0.17);
    let a;
    if (p < 0.45) a = 0.2 - easeO(p / 0.45) * 2.6; // vung lên ra sau
    else if (p < 0.58) a = -2.4 + ((p - 0.45) / 0.13) * 3.9; // chém xuống thật nhanh
    else a = 1.5 - easeO((p - 0.58) / 0.42) * 1.3; // thu về
    const strike = p >= 0.45 && p < 0.7;
    P.armF = [a, -0.2]; P.armB = [0.6, 0.7];
    P.lean = p < 0.45 ? -0.12 * easeO(p / 0.45) : strike ? 0.22 : 0.22 * (1 - (p - 0.7) / 0.3);
    P.legF = [strike ? 0.6 : 0.3, 0.2]; P.legB = [-0.35, 0.35];
    P.sy = strike ? 0.94 : 1.02; P.bob = strike ? u * 0.03 : 0;
    P.weapon = a; P.strike = strike;
  } else if (pose === 'hurt') {
    const j = Math.sin(t * 30) * 0.05;
    P.lean = -0.32 + j; P.sy = 0.9; P.armF = [1.9, 0.7]; P.armB = [-1.9, -0.7]; P.legF = [0.5, 0.3]; P.legB = [-0.2, 0.2]; P.head = -0.2;
  } else if (pose === 'sit') {
    P.legF = [1.5, -1.4]; P.legB = [1.4, -1.3]; P.bob = u * 0.12; P.armF = [0.5, 0.6]; P.armB = [0.4, 0.6];
    P.sy = 1 + b * 0.015; P.head = Math.sin(t * 0.8 + seed) * 0.06;
  } else {
    // idle: thở, dồn trọng tâm, nghiêng đầu ngẫu nhiên
    const shift = Math.sin(t * 0.7 + seed * 2.3);
    P.sy = 1 + b * 0.018;
    P.lean = shift * 0.03;
    P.armF = [-0.25 + b * 0.04, 0.3 + b * 0.05]; P.armB = [0.22 - b * 0.04, 0.25];
    P.legF = [0.06 + shift * 0.03, 0]; P.legB = [-0.06 + shift * 0.03, 0];
    P.head = Math.sin(t * 0.9 + seed * 1.7) * 0.06;
  }
  return P;
}

function limb(g, x, y, a1, l1, a2, l2, w, col, ink) {
  const ex = x + Math.sin(a1) * l1; const ey = y + Math.cos(a1) * l1;
  const hx = ex + Math.sin(a1 + a2) * l2; const hy = ey + Math.cos(a1 + a2) * l2;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.lineTo(hx, hy);
  g.strokeStyle = ink; g.lineWidth = w + w * 0.55; g.stroke();
  g.strokeStyle = col; g.lineWidth = w; g.stroke();
  return [hx, hy, a1 + a2];
}

// o: {color, face, hat, hatColor, t, seed, flip, pose, squash, shadow, belly, rot, hurt, front, accent}
// pose: idle | walk | run | cheer | pull | attack | hurt | sit
// trả về {headY, cy, hand:{x,y,a}, hand2, strike}
export function chibi(g, x, y, size, o = {}) {
  const color = o.color || '#ffb84d';
  const hat = o.hat || 'none';
  const hatColor = o.hatColor || '#e8453c';
  const t = o.t || 0;
  const seed = o.seed || 0;
  const pose = o.pose || 'idle';
  const fl = o.flip ? -1 : 1;
  const u = size;
  const bucket = size <= 48 ? 48 : size <= 96 ? 96 : size <= 160 ? 160 : 256;
  const P = posePose(pose, t, seed, u);
  const face = o.face || (pose === 'hurt' ? 'wow' : 'happy');
  const closed = (t * 0.9 + seed * 0.37) % 3.2 < 0.12;
  const sy = P.sy * (1 + (o.squash || 0));
  const sx = 2 - sy;
  const ink = dark(color, 0.6);
  // bóng mềm (nhỏ + nhạt khi bay lên)
  if (o.shadow !== false) { const k = 1 - Math.min(0.6, P.air / u); contactShadow(g, x, y, u * 0.9 * k, u * 0.24 * k, 0.9 * k); }
  g.save();
  g.translate(x, y - P.air + P.bob);
  if (o.rot) g.rotate(o.rot);
  g.rotate(P.lean * fl);
  g.scale(fl, 1);
  const legL = u * 0.095;
  const hipY = -u * 0.17 * sy;
  const limbC = dark(color, 0.06); const limbB = dark(color, 0.22);
  const shoeC = dark(o.hatColor && hat === 'helmet' ? hatColor : color, 0.45);
  // chân sau, chân trước
  for (const [side, L, col] of [[1, P.legB, limbB], [-1, P.legF, limbC]]) {
    const [fx, fy, fa] = limb(g, side * u * 0.065, hipY, L[0], legL, L[1] * -1, legL, u * 0.085, col, ink);
    g.save(); g.translate(fx, fy); g.rotate(-fa * 0.4);
    g.fillStyle = side > 0 ? dark(shoeC, 0.15) : shoeC; g.strokeStyle = ink; g.lineWidth = u * 0.025;
    g.beginPath(); g.ellipse(u * 0.035, -u * 0.005, u * 0.075, u * 0.045, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }
  // tay sau (khuất sau thân)
  const shY = hipY - u * 0.25 * sy;
  const armL = u * 0.11;
  const hb = limb(g, u * 0.15, shY + u * 0.02, P.armB[0], armL, P.armB[1], armL, u * 0.075, limbB, ink);
  g.fillStyle = dark(color, 0.12); g.beginPath(); g.arc(hb[0], hb[1], u * 0.052, 0, Math.PI * 2); g.fill(); g.lineWidth = u * 0.022; g.strokeStyle = ink; g.stroke();
  // thân
  const tb = Math.max(48, bucket);
  const ts = torsoSprite(color, tb, o.belly !== false, o.accent || null);
  const tk = u / tb;
  g.save(); g.translate(0, hipY - u * 0.13 * sy); g.scale(tk * sx, tk * sy);
  g.drawImage(ts, -ts.width / 2, -ts.height / 2); g.restore();
  // đầu (trễ nhịp nhẹ – chuyển động thứ cấp)
  const turn = o.front ? 0 : 0.35;
  const hs = headSprite(color, face, hat, hatColor, closed, bucket, turn);
  const hk = (u * 0.66) / bucket;
  const headCY = shY - u * 0.25;
  g.save(); g.translate(u * 0.02, headCY + (sy - 1) * u * 0.25); g.rotate(P.head); g.scale(hk * (1 + (1 - sy) * 0.4), hk * (1 + (sy - 1) * 0.5));
  g.drawImage(hs, -hs.width / 2, -hs.height / 2); g.restore();
  // tay trước
  const hf = limb(g, -u * 0.15, shY + u * 0.03, P.armF[0], armL, P.armF[1], armL, u * 0.08, limbC, ink);
  g.fillStyle = light(color, 0.12); g.beginPath(); g.arc(hf[0], hf[1], u * 0.056, 0, Math.PI * 2); g.fill(); g.lineWidth = u * 0.022; g.strokeStyle = ink; g.stroke();
  // ánh trắng khi bị đánh
  if (o.hurt || pose === 'hurt') {
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45;
    g.save(); g.translate(u * 0.02, headCY); g.scale(hk, hk); g.drawImage(hs, -hs.width / 2, -hs.height / 2); g.restore();
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  // chuyển toạ độ khớp ra màn hình
  const m = g.getTransform();
  g.restore();
  const tr = (px, py) => { const d = m; return { x: d.a * px + d.c * py + d.e, y: d.b * px + d.d * py + d.f }; };
  const H1 = tr(hf[0], hf[1]); const H2 = tr(hb[0], hb[1]); const HD = tr(0, headCY - u * 0.3); const CY = tr(0, hipY - u * 0.13);
  // m là ma trận canvas (đã gồm transform của người gọi) -> đổi về toạ độ của người gọi
  const inv = g.getTransform().inverse();
  const back = (p) => ({ x: inv.a * p.x + inv.c * p.y + inv.e, y: inv.b * p.x + inv.d * p.y + inv.f });
  const h1 = back(H1); const h2 = back(H2);
  return { headY: back(HD).y, cy: back(CY).y, hand: { x: h1.x, y: h1.y, a: (hf[2] - Math.PI / 2) * fl + (fl < 0 ? Math.PI : 0) }, hand2: h2, strike: !!P.strike, weapon: P.weapon };
}

// bảng tên nhỏ dưới/ trên nhân vật
export function nameTag(g, name, x, y, { color = '#ffffff', bg = 'rgba(10,10,30,0.65)', size = 24, maxWidth = 180 } = {}) {
  g.font = `700 ${size}px ${BODY}`;
  let str = String(name);
  if (g.measureText(str).width > maxWidth) { while (str.length > 1 && g.measureText(str + '…').width > maxWidth) str = str.slice(0, -1); str += '…'; }
  const w = g.measureText(str).width + size * 0.9;
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(x - w / 2, y - size * 0.68, w, size * 1.36, size * 0.68); g.fill();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(str, x, y + 1);
}

// Nhãn tên tránh đè nhau: xếp hàng trong khung hình, cuối khung vẽ theo độ ưu tiên (cao trước),
// nhãn nào chồng lên nhãn đã đặt thì bỏ qua. Engine gọi flushTags() sau khi game vẽ xong.
const _tagQ = [];
export function queueTag(g, name, x, y, opts = {}, prio = 0) {
  _tagQ.push({ name, x, y, opts, prio, m: g.getTransform(), i: _tagQ.length });
}
// avoid: các vùng [x, y, w, h] (toạ độ màn hình) không đặt nhãn, ví dụ thanh máu cố định
export function flushTags(g, avoid = []) {
  if (!_tagQ.length) return;
  const placed = avoid.map(([x, y, w, h]) => ({ x0: x, x1: x + w, y0: y, y1: y + h }));
  _tagQ.sort((a, b) => b.prio - a.prio || a.i - b.i);
  g.save();
  for (const q of _tagQ) {
    const size = q.opts.size || 24;
    g.setTransform(q.m);
    g.font = `700 ${size}px ${BODY}`;
    const w = Math.min(g.measureText(String(q.name)).width, q.opts.maxWidth || 180) + size * 0.9;
    const h = size * 1.36;
    const M = q.m;
    const cx = M.a * q.x + M.c * q.y + M.e; const cy = M.b * q.x + M.d * q.y + M.f;
    const sx = Math.hypot(M.a, M.b); const sy = Math.hypot(M.c, M.d);
    const r = { x0: cx - (w / 2) * sx - 2, x1: cx + (w / 2) * sx + 2, y0: cy - (h / 2) * sy - 1, y1: cy + (h / 2) * sy + 1 };
    if (placed.some((p) => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0)) continue;
    if (q.opts.maxY != null && r.y1 > q.opts.maxY) continue;
    placed.push(r);
    nameTag(g, q.name, q.x, q.y, q.opts);
  }
  g.restore();
  _tagQ.length = 0;
}

// Bảng màu chung cho nhân vật (tươi, dễ thương)
export const PALETTE = ['#ff8a5c', '#ffc94d', '#7bd389', '#5ec8ff', '#a98bff', '#ff7eb6', '#4fd1c5', '#f6a6ff', '#ffd6a5', '#9ad0ec'];
export function colorOf(id) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; }
export function hashN(id, n) { let h = 7; for (const ch of String(id)) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return h % n; }
