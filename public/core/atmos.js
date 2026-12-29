// Lớp khí quyển dùng chung cho mọi game: tia nắng, bóng mây trôi trên mặt đất, hạt lơ lửng có chiều sâu
// (bụi nắng, đom đóm, tàn lửa, bong bóng, cánh hoa, tuyết) và chỉnh màu soft-light.
// Mỗi game khai báo `atmos: {...}`; engine vẽ lớp này sau game, trước nhãn tên và HUD.
import * as A from './art.js';

const W = 1080; const H = 1920;
const TAU = Math.PI * 2;

function shadowSprite() {
  return A.cached('atmos_cloudshadow', 900, 420, (g) => {
    for (let i = 0; i < 9; i++) {
      const x = 170 + A.sr(i, 4) * 560; const y = 130 + A.sr(i, 8) * 160; const r = 110 + A.sr(i, 2) * 120;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(10,25,45,0.55)'); gr.addColorStop(0.6, 'rgba(10,25,45,0.3)'); gr.addColorStop(1, 'rgba(10,25,45,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
  });
}

function rayGrad(color) {
  return A.cached(`atmos_ray_${color}`, 64, 1024, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 1024);
    gr.addColorStop(0, A.alpha(color, 1)); gr.addColorStop(0.45, A.alpha(color, 0.35)); gr.addColorStop(1, A.alpha(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 64, 1024);
    // mép mềm theo chiều ngang
    g.globalCompositeOperation = 'destination-in';
    const hg = g.createLinearGradient(0, 0, 64, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.5, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hg; g.fillRect(0, 0, 64, 1024);
  });
}

const KINDS = {
  dust: { n: 46, color: '#fff6d8', size: [2, 6], vy: [-8, -2], vx: [-4, 10], glow: 4 },
  firefly: { n: 34, color: '#d8ff6a', size: [3, 7], vy: [-14, 8], vx: [-14, 14], glow: 7, blink: true },
  ember: { n: 40, color: '#ffab3d', size: [2, 6], vy: [-70, -30], vx: [-12, 12], glow: 5, blink: true },
  bubble: { n: 30, color: '#d6f4ff', size: [4, 13], vy: [-80, -35], vx: [-6, 6], ring: true },
  petal: { n: 22, color: '#ffc2dc', size: [8, 14], vy: [30, 60], vx: [10, 35], petal: true },
  snow: { n: 60, color: '#ffffff', size: [2, 7], vy: [30, 80], vx: [-10, 10], glow: 3 },
  sparkle: { n: 28, color: '#fff0b0', size: [3, 8], vy: [-6, 6], vx: [-6, 6], glow: 6, blink: true, star: true },
};

export class Atmos {
  constructor(cfg = {}) { this.cfg = cfg; this.motes = []; this.t = 0; this.init(); }
  init() {
    const m = this.cfg.motes;
    if (!m) return;
    const K = KINDS[m.kind || 'dust'];
    const n = m.n ?? K.n;
    const y0 = m.y0 ?? 0; const y1 = m.y1 ?? H;
    for (let i = 0; i < n; i++) {
      const z = Math.random();
      this.motes.push({
        x: Math.random() * W, y: y0 + Math.random() * (y1 - y0), z,
        vx: A.sr(i, 3) * (K.vx[1] - K.vx[0]) + K.vx[0], vy: A.sr(i, 5) * (K.vy[1] - K.vy[0]) + K.vy[0],
        s: (K.size[0] + Math.random() * (K.size[1] - K.size[0])) * (0.5 + z * 0.8), ph: Math.random() * TAU, rot: Math.random() * TAU,
      });
    }
  }
  draw(g, t, dt) {
    const c = this.cfg;
    if (c.shadows) this.drawShadows(g, t, c.shadows);
    if (c.sun) this.drawSun(g, t, c.sun);
    if (c.motes) this.drawMotes(g, t, dt, c.motes);
    if (c.grade) this.drawGrade(g, c.grade);
  }
  drawShadows(g, t, s) {
    const spr = shadowSprite();
    const y0 = s.y0 ?? 0; const y1 = s.y1 ?? H;
    g.save();
    g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip();
    g.globalAlpha = s.a ?? 0.35;
    const sp = s.speed ?? 16;
    for (let i = 0; i < (s.n ?? 3); i++) {
      const span = W + 1100;
      const x = ((t * sp * (1 + i * 0.22) + i * 620) % span) - 900;
      const y = y0 + ((i * 0.37 + 0.15) % 1) * (y1 - y0) - 210;
      const sc = 1 + (i % 2) * 0.35;
      g.drawImage(spr, x, y, 900 * sc, 420 * sc * 0.8);
    }
    g.restore();
  }
  drawSun(g, t, s) {
    const color = s.color || '#fff1c2';
    const tex = rayGrad(color);
    const n = s.rays ?? 6;
    const base = s.angle ?? 0.35; // hướng chiếu (rad, 0 = thẳng xuống)
    g.save();
    const m0 = g.getTransform();
    g.globalCompositeOperation = 'lighter';
    if (s.glow !== false) A.glow(g, color, s.x, s.y, s.glowSize ?? 520, s.glowA ?? 0.45);
    for (let i = 0; i < n; i++) {
      const ang = base + (i - (n - 1) / 2) * (s.spread ?? 0.13) + Math.sin(t * 0.23 + i * 1.7) * 0.025;
      const len = (s.len ?? 1500) * (0.75 + A.sr(i, 11) * 0.4);
      const wid = (s.width ?? 150) * (0.6 + A.sr(i, 13) * 0.9);
      g.globalAlpha = (s.a ?? 0.1) * (0.55 + 0.45 * Math.sin(t * 0.5 + i * 2.1) ** 2);
      g.setTransform(m0);
      g.translate(s.x, s.y); g.rotate(-ang);
      g.drawImage(tex, -wid / 2, 0, wid, len);
    }
    g.restore();
  }
  drawMotes(g, t, dt, m) {
    const K = KINDS[m.kind || 'dust'];
    const color = m.color || K.color;
    const y0 = m.y0 ?? 0; const y1 = m.y1 ?? H;
    const spr = A.glowSprite(color);
    g.save();
    if (!K.petal && !K.ring) g.globalCompositeOperation = 'lighter';
    for (const p of this.motes) {
      const sp = 0.4 + p.z * 0.9; // gần trôi nhanh hơn (thị sai)
      p.x += (p.vx + Math.sin(t * 0.7 + p.ph) * 10) * sp * dt;
      p.y += (p.vy + Math.cos(t * 0.5 + p.ph) * 6) * sp * dt;
      if (p.y < y0 - 30) { p.y = y1 + 20; p.x = Math.random() * W; }
      if (p.y > y1 + 30) { p.y = y0 - 20; p.x = Math.random() * W; }
      if (p.x < -30) p.x = W + 20; if (p.x > W + 30) p.x = -20;
      let a = (m.a ?? 0.8) * (0.35 + p.z * 0.65);
      if (K.blink) a *= 0.25 + 0.75 * Math.max(0, Math.sin(t * (1.3 + p.z) + p.ph)) ** 2;
      g.globalAlpha = a;
      if (K.petal) {
        p.rot += dt * (1 + p.z);
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(t * 3 + p.ph) * 0.7 + 0.3);
        g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, TAU); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(-p.s * 0.25, -p.s * 0.1, p.s * 0.4, p.s * 0.2, 0, 0, TAU); g.fill();
        g.restore();
      } else if (K.ring) {
        p.x += Math.sin(t * 2 + p.ph) * 12 * dt;
        g.strokeStyle = color; g.lineWidth = Math.max(1, p.s * 0.16);
        g.beginPath(); g.arc(p.x, p.y, p.s, 0, TAU); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(p.x - p.s * 0.35, p.y - p.s * 0.35, p.s * 0.28, 0, TAU); g.fill();
      } else {
        const r = p.s * (K.glow || 4);
        g.drawImage(spr, p.x - r, p.y - r, r * 2, r * 2);
        g.fillStyle = '#fff';
        g.globalAlpha = a * 0.9;
        if (K.star) A.sparkle(g, p.x, p.y, p.s * 1.6, '#fff', a);
        else { g.beginPath(); g.arc(p.x, p.y, p.s * 0.45, 0, TAU); g.fill(); }
      }
    }
    g.restore();
  }
  drawGrade(gx, gr) {
    const key = `atmos_grade_${gr.top}_${gr.bottom}`;
    const img = A.cached(key, 54, 96, (g) => {
      const lg = g.createLinearGradient(0, 0, 0, 96);
      lg.addColorStop(0, gr.top); lg.addColorStop(0.5, gr.mid || '#808080'); lg.addColorStop(1, gr.bottom);
      g.fillStyle = lg; g.fillRect(0, 0, 54, 96);
    });
    gx.save();
    gx.globalCompositeOperation = 'soft-light';
    gx.globalAlpha = gr.a ?? 0.35;
    gx.drawImage(img, 0, 0, W, H);
    gx.restore();
  }
}
