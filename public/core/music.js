// Nhạc nền tự tạo bằng WebAudio: không dùng file nên không dính bản quyền, không lặp y hệt nhau.
// Mỗi game có một tâm trạng nhạc riêng. Tự nhỏ lại khi giọng đọc đang nói.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

// prog: các vòng hợp âm (nửa cung so với nốt gốc), 8 ô nhạc đổi một vòng; scale: các nốt được dùng cho giai điệu
// swing: độ nảy, clap: vỗ tay, arp: rải nốt nhanh
const I = [0, 4, 7]; const ii = [2, 5, 9]; const iii = [-8, -5, -1]; const IV = [-7, -3, 0]; const V = [-5, -1, 2]; const vi = [-3, 0, 4];
const i_ = [0, 3, 7]; const bIII = [3, 7, 10]; const iv = [-7, -4, 0]; const v = [-5, -2, 2]; const bVI = [-4, 0, 3]; const bVII = [-2, 2, 5]; const IVd = [5, 9, 12];
const MOODS = {
  calm: { bpm: 88, root: 57, prog: [[[0, 4, 7, 11], [-3, 0, 4, 7], [5, 9, 12, 16], [-5, -1, 2, 7]], [IV, I, ii, V], [vi, IV, I, V]], scale: [0, 2, 4, 7, 9, 12, 14, 16], lead: 'sine', density: 0.5, drums: 0.4, clap: 0.25, bass: 0.65, pad: 0.9, arp: 0.7, swing: 0.1 },
  happy: { bpm: 112, root: 60, prog: [[I, V, vi, IV], [IV, V, iii, vi], [vi, IV, I, V], [I, vi, ii, V]], scale: [0, 2, 4, 7, 9, 12, 14, 16], lead: 'triangle', density: 0.62, drums: 0.85, clap: 0.8, bass: 0.9, pad: 0.5, arp: 1, swing: 0.12 },
  lesson: { bpm: 108, root: 62, prog: [[I, IV, vi, V], [IV, V, iii, vi], [I, iii, IV, V], [ii, V, I, vi]], scale: [0, 2, 4, 7, 9, 12, 14, 16], lead: 'triangle', density: 0.58, drums: 0.8, clap: 0.9, bass: 1, pad: 0.45, arp: 1, swing: 0.2 },
  epic: { bpm: 122, root: 57, prog: [[i_, bVI, bIII, bVII], [i_, iv, bVI, v], [bVI, bVII, i_, i_]], scale: [0, 3, 5, 7, 10, 12, 15, 17], lead: 'triangle', density: 0.55, drums: 1.1, clap: 0.9, bass: 1, pad: 0.6, arp: 1, swing: 0 },
  curious: { bpm: 104, root: 62, prog: [[[0, 3, 7, 10], IVd, bVII, V], [i_, bVII, bVI, bVII], [iv, bVII, bIII, i_]], scale: [0, 2, 3, 5, 7, 9, 10, 12], lead: 'triangle', density: 0.52, drums: 0.7, clap: 0.6, bass: 0.85, pad: 0.6, arp: 0.9, swing: 0.14 },
};
export const GAME_MOOD = {
  lantern: 'calm', aquarium: 'calm', farm: 'calm', village: 'calm', pet: 'happy', vtuber: 'happy', plinko: 'happy', claw: 'happy', tower: 'happy', breakout: 'happy',
  tug: 'epic', army: 'epic', boss: 'epic', marble: 'epic', quiz: 'curious', ielts: 'curious', school: 'lesson', word: 'curious', emoji: 'curious', story: 'curious',
};
const KEYS = [0, 2, -3, 5, -1]; // hết một bài nhạc (32 ô) thì đổi giọng cho đỡ nhàm

export class Music {
  constructor() { this.cfg = { enabled: true, volume: 0.5 }; this.mood = 'happy'; this.ctx = null; this.duck = 1; this.step = 0; this.nextT = 0; this.energy = 0.7; }
  setConfig(c) { this.cfg = { enabled: true, volume: 0.5, ...(c || {}) }; }
  setGame(id) { const m = GAME_MOOD[id] || 'happy'; if (m !== this.mood) { this.mood = m; this.step = 0; this.motif = null; } }

  attach(ctx) {
    this.ctx = ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 2.2; // nén nhẹ để đoạn lắng và đoạn cao trào còn khác nhau
    this.bus = ctx.createGain(); this.bus.gain.value = 2.1;
    // tiếng vang nhẹ
    const echo = ctx.createDelay(1); echo.delayTime.value = 0.32;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    const wet = ctx.createGain(); wet.gain.value = 0.3;
    this.send = ctx.createGain(); this.send.gain.value = 1;
    this.send.connect(echo); echo.connect(fb).connect(echo); echo.connect(wet).connect(this.bus);
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.001; lim.release.value = 0.08; // chặn rè
    const up = ctx.createGain(); up.gain.value = 1.4; // bù âm lượng, đặt trước bộ chặn rè
    this.bus.connect(comp).connect(up).connect(lim).connect(this.master).connect(ctx.destination);
    const n = ctx.sampleRate * 0.2; this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.nextT = ctx.currentTime + 0.1;
  }

  // gọi mỗi khung hình. speaking = giọng đọc đang nói -> nhạc nhỏ còn 1/3. energy 0..1: độ sôi động lúc này của game
  update(ctx, speaking, energy = 0.7) {
    this.energy = Math.max(0, Math.min(1, energy));
    if (!ctx || ctx.state !== 'running') return;
    if (this.ctx !== ctx) this.attach(ctx);
    const target = this.cfg.enabled ? Math.max(0, Math.min(1, this.cfg.volume)) * (speaking ? 0.34 : 1) : 0;
    if (target !== this.duck) { this.duck = target; this.master.gain.cancelScheduledValues(ctx.currentTime); this.master.gain.setTargetAtTime(target, ctx.currentTime, speaking ? 0.08 : 0.5); }
    if (!this.cfg.enabled) { this.nextT = Math.max(this.nextT, ctx.currentTime + 0.1); return; }
    this.schedule(ctx.currentTime + 0.6);
  }

  schedule(until) {
    if (this.nextT < this.ctx.currentTime) this.nextT = this.ctx.currentTime + 0.05; // tab bị ngưng -> không dồn nốt
    const M = MOODS[this.mood]; const spb = 60 / (M.bpm * (0.95 + 0.1 * this.energy)) / 4; // nốt móc kép
    while (this.nextT < until) { this.playStep(M, this.step, this.nextT + (this.step % 2 ? spb * M.swing : 0), spb); this.step++; this.nextT += spb; }
  }

  // câu nhạc 16 bước, giữ vài vòng rồi đổi -> có chủ đề, không loạn
  newMotif(M) {
    let i = 2 + Math.floor(Math.random() * 3);
    return Array.from({ length: 32 }, (_, s) => {
      const on = s % 4 === 0 ? 0.75 : s % 2 === 0 ? 0.5 : 0.12;
      if (Math.random() > on * M.density * 1.7) return null;
      i = Math.max(0, Math.min(M.scale.length - 1, i + Math.floor(Math.random() * 5) - 2));
      return M.scale[i];
    });
  }

  // một bài nhạc = 32 ô, 4 đoạn: chính -> chính có rải nốt -> lắng xuống rồi dồn lên -> cao trào
  playStep(M, step, t, spb) {
    const bar = Math.floor(step / 16); const s = step % 16; const E = this.energy;
    const part = Math.floor(bar / 8) % 4; const inPart = bar % 8; const quiet = part === 2 && inPart < 6; const peak = part === 3; const last = inPart === 7;
    if (!this.motif || step % 256 === 0) this.motif = [this.newMotif(M), this.newMotif(M)];
    const root = M.root + KEYS[Math.floor(bar / 32) % KEYS.length];
    const ch = M.prog[Math.floor(bar / 8) % M.prog.length][bar % 4];
    if (s === 0) for (const n of ch) this.note(hz(root + n), t, spb * 17, 'sine', (quiet ? 0.045 : 0.034) * M.pad, spb * 4, 0.2);
    // trầm nảy theo nhịp, thỉnh thoảng nhảy quãng tám
    const bs = quiet ? s === 0 || s === 8 : s === 0 || s === 6 || s === 8 || s === 11 || (E > 0.7 && s === 14);
    if (bs) this.note(hz(root + ch[0] - 12 + (s === 11 || s === 14 ? 12 : 0)), t, spb * (s === 0 ? 4 : 2.4), 'triangle', 0.15 * M.bass, 0.012);
    // hợp âm nảy ở phách lệch
    if (s % 4 === 2 && !quiet) for (const n of ch.slice(0, 3)) this.note(hz(root + n + 12), t, spb * 1.6, 'triangle', 0.02 + 0.012 * E, 0.006, 0.25);
    if (part !== 0 && s % 2 === 0 && E > 0.4) this.note(hz(root + ch[(step >> 1) % 3] + 24), t, spb * 1.5, 'sine', 0.024 * M.arp * (peak ? 1.25 : 1), 0.005, 0.5);
    // giai điệu A A B A, cuối mỗi đoạn nghỉ một ô cho thoáng
    const n = last ? null : this.motif[Math.floor(bar / 2) % 4 === 2 ? 1 : 0][(bar % 2) * 16 + s];
    if (n !== null) { this.note(hz(root + 12 + n), t, spb * 3.4, M.lead, quiet ? 0.06 : 0.085, 0.008, 0.6); if (peak) this.note(hz(root + 24 + n), t, spb * 2.4, 'sine', 0.026, 0.008, 0.5); }
    const dr = M.drums * (0.65 + 0.45 * E); if (!dr) return;
    if (quiet) { if (s % 4 === 2) this.hat(t, 0.02 * dr, 0.05, 7000); return; }
    if (last && s >= 8) { if (part === 2 || s % 2 === 0) this.hat(t, (0.012 + 0.004 * (s - 8)) * dr, 0.07, 1500); } // dồn trống sang đoạn mới
    else if (s === 4 || s === 12) this.clap(t, 0.1 * M.clap * (0.7 + 0.4 * E));
    if (s === 0 || s === 8 || (E > 0.6 && s === 10) || (peak && E > 0.8 && s % 4 === 0)) this.kick(t, 0.24 * dr);
    if (s % 4 === 2) this.hat(t, 0.045 * dr, 0.07, 6500); else if (E > 0.6 || s % 2 === 0) this.hat(t, 0.02 * dr, 0.03, 8000);
    if (s === 0 && inPart === 0 && bar) this.hat(t, 0.035 * dr, 0.7, 5000); // vào đoạn mới
  }
  clap(t, vol) { for (const d of [0, 0.012, 0.024]) this.hat(t + d, vol * (d === 0.024 ? 1 : 0.5), d === 0.024 ? 0.13 : 0.015, 1300); }
  note(f, t, dur, type, vol, atk, send = 0) {
    const c = this.ctx; const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + 0.05));
    o.connect(g).connect(this.bus);
    if (send) { const w = c.createGain(); w.gain.value = send; g.connect(w).connect(this.send); }
    o.start(t); o.stop(t + Math.max(dur, atk + 0.05) + 0.02);
  }
  kick(t, vol) {
    const c = this.ctx; const o = c.createOscillator(); const g = c.createGain();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(this.bus); o.start(t); o.stop(t + 0.2);
  }
  hat(t, vol, dur, freq) {
    const c = this.ctx; const b = c.createBufferSource(); b.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    b.connect(f).connect(g).connect(this.bus); b.start(t); b.stop(t + dur + 0.02);
  }
}
