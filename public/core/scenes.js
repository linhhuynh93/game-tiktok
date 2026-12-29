// Tranh nền bối cảnh cho Lớp học tiếng Anh, vẽ một lần rồi lưu cache. drawScene(g, 'cafe', x, y, w, h)
import * as A from './art.js';
import * as D from './d3.js';

const rect = (g, x, y, w, h, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const grad = (g, y0, y1, a, b) => { const k = g.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, a); k.addColorStop(1, b); return k; };
const emo = (g, e, x, y, s) => { g.font = `${s}px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(e, x, y); };
function room(g, w, h, wallA, wallB, floorA, floorB, fy) {
  rect(g, 0, 0, w, fy, grad(g, 0, fy, wallA, wallB)); rect(g, 0, fy, w, h - fy, grad(g, fy, h, floorA, floorB));
  g.strokeStyle = 'rgba(0,0,0,0.10)'; g.lineWidth = 3; // ván sàn theo phối cảnh
  for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(w / 2 + i * 70, fy); g.lineTo(w / 2 + i * 190, h); g.stroke(); }
  rect(g, 0, fy - 12, w, 14, 'rgba(255,255,255,0.35)');
}
function win(g, x, y, w, h, skyA = '#7cc9ff', skyB = '#e2f6ff') {
  rect(g, x - 10, y - 10, w + 20, h + 20, '#fff8ea', 10); rect(g, x, y, w, h, grad(g, y, y + h, skyA, skyB), 4);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + w * (0.2 + i * 0.32), y + h * (0.3 + (i % 2) * 0.2), w * 0.13, h * 0.08, 0, 0, 7); g.fill(); }
  g.restore(); rect(g, x + w / 2 - 4, y, 8, h, '#fff8ea'); rect(g, x, y + h / 2 - 4, w, 8, '#fff8ea');
}
const plant = (g, x, y, s) => { for (let i = -3; i <= 3; i++) { g.save(); g.translate(x, y - s * 0.4); g.rotate(i * 0.32); g.fillStyle = i % 2 ? '#3fae5a' : '#2b8f49'; g.beginPath(); g.ellipse(0, -s * 0.42, s * 0.1, s * 0.44, 0, 0, 7); g.fill(); g.restore(); } D.block(g, x - s * 0.24, y - s * 0.42, s * 0.48, s * 0.42, '#e07b4f', { depth: 8, r: 8 }); };
const lamp = (g, x, len, c) => { rect(g, x - 2, 0, 4, len, '#4a3524'); A.glow(g, '#ffd98a', x, len + 40, 260, 0.55); g.fillStyle = c; g.beginPath(); g.moveTo(x - 18, len); g.lineTo(x + 18, len); g.lineTo(x + 52, len + 44); g.lineTo(x - 52, len + 44); g.closePath(); g.fill(); rect(g, x - 22, len + 42, 44, 10, '#fff3c4', 5); };
function city(g, w, base, seed, col, lit) { let x = -20; let i = 0; while (x < w) { const bw = 70 + A.sr(i, seed) * 80; const bh = 120 + A.sr(i, seed + 3) * 220; rect(g, x, base - bh, bw, bh, A.mix ? A.dark(col, A.sr(i, seed + 7) * 0.25) : col, 4); for (let r = 0; r < bh / 34 - 1; r++) for (let c = 0; c < bw / 26 - 1; c++) if (A.sr(i * 50 + r * 9 + c, 4) > 0.35) rect(g, x + 12 + c * 26, base - bh + 14 + r * 34, 13, 18, lit, 2); x += bw + 6; i++; } }

const S = {
  class(g, w, h) {
    room(g, w, h, '#bfe6d2', '#e9f7ec', '#d9a066', '#a66b3c', h * 0.72); win(g, 70, 70, 210, 210); win(g, w - 280, 70, 210, 210);
    rect(g, w / 2 - 200, 60, 400, 250, '#8a5a34', 12); rect(g, w / 2 - 186, 74, 372, 222, '#2f6b52', 6);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = `800 84px ${A.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ABC', w / 2, 170); g.fillRect(w / 2 - 120, 236, 240, 5);
    for (let i = 0; i < 9; i++) rect(g, 110 + i * 24, h * 0.72 - 88 + (i % 3) * 6, 19, 76 - (i % 3) * 6, ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c'][i % 4], 3); D.block(g, 90, h * 0.72 - 14, 250, 26, '#b9783f', { depth: 12 }); emo(g, '🌍', w - 180, h * 0.72 - 52, 100);
  },
  cafe(g, w, h) {
    room(g, w, h, '#7a4b34', '#c98d5f', '#6b4028', '#3e2416', h * 0.74); win(g, 60, 90, 260, 230, '#ffb27a', '#ffe9c4');
    rect(g, w - 380, 90, 310, 14, '#4a2c1a', 4); rect(g, w - 380, 210, 310, 14, '#4a2c1a', 4);
    ['☕', '🫖', '🍰', '🥐'].forEach((e, i) => emo(g, e, w - 340 + i * 76, 60, 58)); ['🧁', '🍪', '🥛', '🍩'].forEach((e, i) => emo(g, e, w - 340 + i * 76, 180, 58));
    for (let i = 0; i < 4; i++) lamp(g, 180 + i * (w - 360) / 3, 40 + (i % 2) * 24, '#e4572e'); D.block(g, w * 0.56, h * 0.62, w * 0.5, h * 0.2, '#a8653a', { depth: 24 });
  },
  home(g, w, h) {
    room(g, w, h, '#ffd9c2', '#fff1e4', '#d8a873', '#a9764a', h * 0.72); win(g, w / 2 - 150, 60, 300, 220);
    rect(g, w / 2 - 230, 46, 74, 260, '#ff9a8b', 10); rect(g, w / 2 + 156, 46, 74, 260, '#ff9a8b', 10);
    rect(g, 90, 100, 150, 110, '#fff', 6); emo(g, '🏞️', 165, 156, 96); D.block(g, w - 320, h * 0.5, 260, h * 0.18, '#5b8def', { depth: 26, r: 24 }); D.block(g, w - 340, h * 0.62, 300, h * 0.14, '#7aa5f7', { depth: 22, r: 20 }); plant(g, 130, h * 0.76, 190); emo(g, '🐈', w - 190, h * 0.56, 84);
  },
  street(g, w, h) {
    rect(g, 0, 0, w, h, grad(g, 0, h * 0.7, '#5db8ff', '#dff4ff')); A.glow(g, '#fff2b0', w - 160, 110, 420, 0.9); city(g, w, h * 0.7, 5, '#8fa8d6', '#eaf4ff'); city(g, w, h * 0.72, 11, '#6d7fc4', '#ffe9a8');
    rect(g, 0, h * 0.7, w, h * 0.09, '#c9ccd6'); rect(g, 0, h * 0.79, w, h * 0.21, '#4a4f63'); for (let i = 0; i < 8; i++) rect(g, i * 150 + 20, h * 0.89, 80, 10, '#fff', 4); emo(g, '🌳', 90, h * 0.62, 170); emo(g, '🚌', w - 200, h * 0.78, 170); emo(g, '🚦', w * 0.52, h * 0.63, 100);
  },
  shop(g, w, h) {
    room(g, w, h, '#ffc9de', '#ffeaf3', '#e8d5f0', '#b99ccc', h * 0.74);
    for (let r = 0; r < 3; r++) for (let s = 0; s < 2; s++) { const x = s ? w - 390 : 60; D.block(g, x, 150 + r * 130, 330, 16, '#b57edc', { depth: 10 }); [['👗', '👕', '🧥', '👖'], ['👟', '👠', '🧢', '👜'], ['🕶️', '⌚', '🧣', '🎒']][r].forEach((e, i) => emo(g, e, x + 45 + i * 80, 108 + r * 130, 66)); }
    rect(g, w / 2 - 110, 60, 220, 90, '#ff4f8b', 20); g.fillStyle = '#fff'; g.font = `800 58px ${A.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SALE', w / 2, 110);
  },
  office(g, w, h) {
    room(g, w, h, '#cfdcf5', '#eef3ff', '#8f9bb8', '#5d6888', h * 0.74); rect(g, 60, 60, w - 120, 270, grad(g, 60, 330, '#6fbcff', '#e6f6ff'), 8);
    g.save(); g.beginPath(); g.rect(60, 60, w - 120, 270); g.clip(); city(g, w, 340, 8, '#7f93cf', '#f4f9ff'); g.restore(); for (let i = 0; i <= 4; i++) rect(g, 56 + i * (w - 120) / 4, 54, 10, 282, '#fff');
    D.block(g, 80, h * 0.62, 330, 24, '#c98d5f', { depth: 20 }); emo(g, '💻', 240, h * 0.62 - 56, 120); plant(g, w - 120, h * 0.78, 220);
  },
  airport(g, w, h) {
    room(g, w, h, '#b9d4ee', '#e9f3fc', '#a9b7cc', '#7486a3', h * 0.74); rect(g, 40, 90, w - 80, 300, grad(g, 90, 390, '#ffb48a', '#ffe9c9'), 8); emo(g, '✈️', w * 0.66, 220, 220); rect(g, 40, 340, w - 80, 50, '#7f8aa3');
    for (let i = 0; i <= 3; i++) rect(g, 34 + i * (w - 80) / 3, 84, 12, 312, '#f6faff'); rect(g, w / 2 - 190, 20, 380, 64, '#1d2b4a', 10); g.fillStyle = '#ffd23f'; g.font = `800 40px ${A.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GATE 7   ✈', w / 2, 55); emo(g, '🧳', 130, h * 0.72, 130);
  },
  nature(g, w, h) {
    rect(g, 0, 0, w, h, grad(g, 0, h * 0.7, '#59b8ff', '#e8f8ff')); A.glow(g, '#fff3b0', 170, 130, 460, 1); g.fillStyle = '#fff6c9'; g.beginPath(); g.arc(170, 130, 54, 0, 7); g.fill();
    for (const [x, y, s] of [[420, 120, 1], [760, 80, 1.2], [w - 90, 190, 0.9]]) { g.fillStyle = 'rgba(255,255,255,0.92)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(x + i * 38 * s, y - (i % 3 ? 18 : 0) * s, 36 * s, 0, 7); g.fill(); } }
    for (const [a, c, b] of [[110, '#8ec5e8', 0.5], [80, '#6cc07a', 0.6], [46, '#48a95c', 0.72]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * b - Math.sin(x / (a * 2) + a) * a * 0.6); g.lineTo(w, h); g.fill(); }
    emo(g, '🌳', 110, h * 0.66, 210); emo(g, '🌲', w - 110, h * 0.64, 200); for (let i = 0; i < 9; i++) emo(g, ['🌼', '🌷', '🌸'][i % 3], 60 + i * w / 9, h * 0.88 + (i % 3) * 24, 40);
  },
  party(g, w, h) {
    room(g, w, h, '#3a1c71', '#a4508b', '#5b2a86', '#2a124a', h * 0.74); A.glow(g, '#ff9ad5', w * 0.25, 200, 620, 0.4); A.glow(g, '#6ee7ff', w * 0.78, 220, 620, 0.4);
    for (let r = 0; r < 2; r++) { g.strokeStyle = '#fff6d8'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= w; x += 20) g.lineTo(x, 60 + r * 70 + Math.sin(x / w * Math.PI * 3) * 24); g.stroke(); for (let i = 0; i < 14; i++) { const x = 30 + i * w / 14; const y = 72 + r * 70 + Math.sin(x / w * Math.PI * 3) * 24; const c = ['#ffd23f', '#ff6b9d', '#6ee7ff', '#7dff8a'][i % 4]; A.glow(g, c, x, y, 90, 0.8); g.fillStyle = c; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); } }
    emo(g, '🎈', 110, 300, 150); emo(g, '🎈', w - 110, 280, 160); emo(g, '🎂', w / 2, h * 0.7, 130);
  },
};
export function drawScene(g, id, x, y, w, h) { g.drawImage(A.cached(`scene_${id}_${w}x${h}`, w, h, (c) => (S[id] || S.class)(c, w, h)), x, y); }
