// Kết cấu thủ tục (procedural textures): nhiễu fbm, cỏ/đất/cát thật theo phối cảnh, vân sáng đáy nước (caustics).
// Mọi thứ vẽ một lần rồi cache, mỗi khung hình chỉ drawImage.

// ---------- nhiễu giá trị (value noise) + fbm ----------
const PERM = new Uint8Array(512);
{
  const p = Array.from({ length: 256 }, (_, i) => i);
  let s = 1337;
  for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
}
const VAL = new Float32Array(256).map((_, i) => PERM[i] / 255);
const fade = (t) => t * t * (3 - 2 * t);
export function vnoise(x, y) {
  const xi = Math.floor(x); const yi = Math.floor(y);
  const xf = x - xi; const yf = y - yi;
  const X = xi & 255; const Y = yi & 255;
  const a = VAL[PERM[PERM[X] + Y]]; const b = VAL[PERM[PERM[X + 1] + Y]];
  const c = VAL[PERM[PERM[X] + Y + 1]]; const d = VAL[PERM[PERM[X + 1] + Y + 1]];
  const u = fade(xf); const v = fade(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 5) {
  let s = 0; let amp = 0.5; let f = 1; let n = 0;
  for (let i = 0; i < oct; i++) { s += vnoise(x * f + i * 17.3, y * f - i * 9.1) * amp; n += amp; amp *= 0.5; f *= 2.03; }
  return s / n;
}

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Tô một canvas w×h theo từng điểm ảnh ở độ phân giải 1/scale rồi phóng mượt lên.
export function paint(w, h, scale, fn) {
  const lw = Math.ceil(w / scale); const lh = Math.ceil(h / scale);
  const lo = mk(lw, lh); const lg = lo.getContext('2d');
  const img = lg.createImageData(lw, lh); const d = img.data;
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
    const c = fn(x * scale, y * scale);
    const i = (y * lw + x) * 4;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3] ?? 255;
  }
  lg.putImageData(img, 0, 0);
  if (scale === 1) return lo;
  const out = mk(w, h); const og = out.getContext('2d');
  og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high';
  og.drawImage(lo, 0, 0, w, h);
  return out;
}

// ---------- bảng màu vật liệu ----------
const GRASS = { deep: hex('#2f6e2a'), mid: hex('#4f9a3c'), lit: hex('#8fcf55'), dry: hex('#a9b84e') };
const DIRT = { dark: hex('#7a5532'), mid: hex('#a57a49'), lit: hex('#cfa56c') };
const SAND = { dark: hex('#d9b878'), lit: hex('#f6e1a8') };

// Màu cỏ tại toạ độ thế giới (wx, wz); s = tỉ lệ (1 = 1 đơn vị ~ 1px ở gần)
export function grassAt(wx, wz) {
  const big = fbm(wx * 0.0022, wz * 0.0022, 4); // mảng sáng tối lớn
  const mid = fbm(wx * 0.012, wz * 0.012, 3);
  const fine = vnoise(wx * 0.09, wz * 0.09);
  let c = mix3(GRASS.deep, GRASS.mid, sstep(0.25, 0.6, big));
  c = mix3(c, GRASS.lit, sstep(0.55, 0.85, mid) * 0.55);
  c = mix3(c, GRASS.dry, sstep(0.68, 0.82, fbm(wx * 0.004 + 40, wz * 0.004, 3)) * 0.45);
  const k = 0.86 + fine * 0.28;
  return [c[0] * k, c[1] * k, c[2] * k];
}
export function dirtAt(wx, wz) {
  const n = fbm(wx * 0.02, wz * 0.02, 4); const f = vnoise(wx * 0.15, wz * 0.15);
  let c = mix3(DIRT.dark, DIRT.mid, sstep(0.3, 0.6, n));
  c = mix3(c, DIRT.lit, sstep(0.6, 0.8, n) * 0.6);
  const k = 0.88 + f * 0.24;
  // vệt bánh xe / dấu chân nhạt
  const rut = Math.abs(Math.sin(wx * 0.05 + n * 3)) < 0.06 ? 0.9 : 1;
  return [c[0] * k * rut, c[1] * k * rut, c[2] * k * rut];
}
export function sandAt(wx, wz) {
  const n = fbm(wx * 0.03, wz * 0.03, 3); const f = vnoise(wx * 0.3, wz * 0.3);
  const c = mix3(SAND.dark, SAND.lit, sstep(0.3, 0.75, n));
  const k = 0.93 + f * 0.12;
  return [c[0] * k, c[1] * k, c[2] * k];
}

// Ngọn cỏ vẽ bằng nét (lớp chi tiết phía trên nền nhiễu). P(wx,wz) -> [x,y,k] chiếu ra màn hình.
export function grassBlades(g, P, n, { x0 = -300, x1 = 1380, z0 = 200, z1 = 1500, skip = null, seed = 1 } = {}) {
  let s = seed * 9973;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const wx = lerp(x0, x1, r()); const wz = lerp(z0, z1, r());
    if (skip && skip(wx, wz)) continue;
    const [x, y, k] = P(wx, wz);
    const h = (8 + r() * 14) * k; const lean = (r() - 0.5) * 8 * k;
    const lit = r();
    g.strokeStyle = lit < 0.5 ? `rgba(30,70,25,${0.25 + r() * 0.3})` : `rgba(190,235,120,${0.2 + r() * 0.35})`;
    g.lineWidth = Math.max(1, 2.2 * k);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.3, y - h * 0.6, x + lean, y - h); g.stroke();
  }
}

// ---------- caustics: vân sáng gợn dưới nước, ô lặp liền mạch ----------
const caustCache = new Map();
export function causticTile(size = 256, cells = 6, seed = 3) {
  const key = `${size}|${cells}|${seed}`;
  if (caustCache.has(key)) return caustCache.get(key);
  const pts = [];
  let s = seed * 7919;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + 0.15 + r() * 0.7) / cells, (j + 0.15 + r() * 0.7) / cells]);
  const c = paint(size, size, 1, (x, y) => {
    const u = x / size; const v = y / size;
    let f1 = 9; let f2 = 9;
    const ci = Math.floor(u * cells); const cj = Math.floor(v * cells);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = (ci + di + cells) % cells; const jj = (cj + dj + cells) % cells;
      const p = pts[jj * cells + ii];
      // dịch điểm theo ô lặp
      const ox = (ci + di) - ((ci + di + cells) % cells); const oy = (cj + dj) - ((cj + dj + cells) % cells);
      const dx = u - (p[0] + ox / cells); const dy = v - (p[1] + oy / cells);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    const e = f2 - f1;
    const a = Math.pow(1 - sstep(0, 0.045, e), 1.6);
    return [255, 255, 255, a * 255];
  });
  caustCache.set(key, c);
  return c;
}
// Vẽ 2 lớp caustics trôi ngược chiều (cộng sáng) trong vùng clip hiện tại.
export function caustics(g, t, { x = 0, y = 0, w = 1080, h = 1920, a = 0.18, scale = 1.6 } = {}) {
  const tile = causticTile();
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const [sp, ph, sc, aa] of [[1, 0, scale, a], [-0.7, 90, scale * 1.37, a * 0.8]]) {
    const pat = g.createPattern(tile, 'repeat');
    const m = new DOMMatrix().translateSelf(t * 14 * sp + ph, t * 9 + ph * 0.5).scaleSelf(sc, sc * 0.75);
    pat.setTransform(m);
    g.globalAlpha = aa;
    g.fillStyle = pat;
    g.fillRect(x, y, w, h);
  }
  g.restore();
}
