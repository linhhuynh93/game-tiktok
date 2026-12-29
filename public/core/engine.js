// Engine dùng chung: canvas 1080x1920, WebSocket, HUD, hiệu ứng, âm thanh, TTS, bảng xếp hạng, lưu trạng thái.
export const W = 1080;
export const H = 1920;
const EMOJI_CACHE = new Map();
import * as A from './art.js';
import * as D from './d3.js';
import { Atmos } from './atmos.js';
import { Commentator } from './commentator.js';
import { Music } from '/core/music.js';
import { Crowd } from '/core/crowd.js';
import { voiceStyle } from '/core/voice-style.js';
export { A, D };
export const FONT = A.BODY;
export const SAFE = A.SAFE;
// emoji cho quà (khi TikTok không gửi ảnh quà)
const GIFT_EMOJI = { 'hoa hong': '🌹', rose: '🌹', tiktok: '🎵', kem: '🍦', 'ice cream cone': '🍦', 'tim ngon tay': '🫰', 'finger heart': '🫰', 'nuoc hoa': '🧴', perfume: '🧴', donut: '🍩', doughnut: '🍩', mu: '🧢', cap: '🧢', 'ngan ha': '🌌', galaxy: '🌌', 'su tu': '🦁', lion: '🦁', gg: '🎮', 'heart me': '💗', 'love you': '💞', universe: '🪐', rocket: '🚀', 'sports car': '🏎️', corgi: '🐶', 'hand hearts': '🫶', mic: '🎤', sunglasses: '🕶️', confetti: '🎊', 'money gun': '💸', diamond: '💎' };
export function giftEmoji(gift) { return GIFT_EMOJI[stripVN(gift?.name || '')] || (gift?.tier >= 4 ? '💎' : gift?.tier >= 3 ? '🎁' : '🌹'); }
const TIER_COLORS = ['#ffffff', '#ffb547', '#ff7ad9', '#b388ff', '#ffd23f'];
export const tierColor = (t) => TIER_COLORS[Math.max(0, Math.min(4, t | 0))];
const LIKE_GOALS = [500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000, 75000, 100000, 150000, 200000, 300000, 500000, 1000000];

// ---------- tiện ích ----------
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const backOut = (t) => { t = clamp(t, 0, 1) - 1; return 1 + 2.70158 * t * t * t + 1.70158 * t * t; };
export function hashColor(s, sat = 70, light = 55) {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return `hsl(${h % 360} ${sat}% ${light}%)`;
}
export function stripVN(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}
export function fmt(n) {
  n = Math.round(n);
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(0) + 'K';
  return n.toLocaleString('vi-VN');
}
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${Math.ceil(((t - y) / 864e5 + 1) / 7)}`;
}

// ---------- âm thanh tổng hợp (không cần file) ----------
class Sfx {
  constructor() { this.ctx = null; this.volume = 0.35; this.last = {}; }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  tone(freq, dur, type = 'sine', vol = 1, slide = 0, delay = 0) {
    if (this.volume <= 0) return;
    const ctx = this.ensure();
    if (!ctx) return;
    if (!(freq > 0) || !(dur > 0)) return;
    try { this._tone(ctx, freq, dur, type, vol, slide, delay); } catch { /* âm thanh lỗi không được làm hỏng game */ }
  }
  _tone(ctx, freq, dur, type, vol, slide, delay) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, this.volume * (vol || 0)), t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  noise(dur, vol = 1) {
    if (this.volume <= 0) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const s = ctx.createBufferSource();
    const g = ctx.createGain();
    g.gain.value = this.volume * vol;
    s.buffer = buf;
    s.connect(g).connect(ctx.destination);
    s.start();
  }
  play(name) {
    const now = performance.now();
    if (now - (this.last[name] || 0) < 60) return; // chống spam
    this.last[name] = now;
    switch (name) {
      case 'pop': this.tone(rand(500, 700), 0.08, 'triangle', 0.5, 300); break;
      case 'tick': this.tone(1200, 0.03, 'square', 0.15); break;
      case 'coin': this.tone(988, 0.08, 'square', 0.3); this.tone(1319, 0.25, 'square', 0.3, 0, 0.08); break;
      case 'ding': this.tone(1568, 0.4, 'sine', 0.5); break;
      case 'whoosh': this.tone(200, 0.35, 'sawtooth', 0.15, 900); break;
      case 'boom': this.noise(0.6, 0.9); this.tone(90, 0.5, 'sine', 0.9, -50); break;
      case 'hit': this.noise(0.12, 0.4); break;
      case 'bad': this.tone(220, 0.3, 'sawtooth', 0.3, -100); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.5, 0, i * 0.12)); break;
      case 'fanfare': [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'square', 0.25, 0, i * 0.1)); break;
      case 'bubble': this.tone(rand(300, 500), 0.12, 'sine', 0.25, 400); break;
      default: break;
    }
  }
}

// ---------- TTS ----------
class Speaker {
  constructor() { this.mode = 'browser'; this.voice = null; this.queue = []; this.busy = false; this.lastSpoke = 0; this.neuralOffUntil = 0; this.audio = null; }
  setConfig(tts) {
    this.cfg = tts || {};
    this.mode = tts?.mode || 'browser';
    // chọn giọng tiếng Việt hay nhất trình duyệt có: giọng neural/online (Edge "Natural", Google) trước, giọng máy cục bộ sau
    const pickVoice = () => {
      const vs = (window.speechSynthesis?.getVoices?.() || []).filter((v) => v.lang?.toLowerCase().replace('_', '-').startsWith('vi'));
      const score = (v) => (/natural|neural|online/i.test(v.name) ? 40 : 0) + (/hoaimy|hoài my/i.test(v.name) ? 10 : 0) + (/google/i.test(v.name) ? 25 : 0) + (/premium|enhanced|nâng cao/i.test(v.name) ? 20 : 0) + (v.localService ? 0 : 5);
      // giọng chủ phòng đã chọn (config tts.browserVoice, vd. "Hoài My") luôn được ưu tiên nếu trình duyệt có
      const want = String(this.cfg?.browserVoice || '').toLowerCase();
      this.voice = (want && vs.find((v) => v.name.toLowerCase().includes(want))) || vs.sort((a, b) => score(b) - score(a))[0] || null;
      // giọng tiếng Anh riêng (game IELTS): giọng Việt đọc tiếng Anh sẽ sai âm. Đổi ở config tts.englishVoice
      const en = (window.speechSynthesis?.getVoices?.() || []).filter((v) => /^en[-_](gb|us|au)/i.test(v.lang || ''));
      const wantEn = String(this.cfg?.englishVoice || 'Sonia').toLowerCase();
      const good = (v) => (/natural|neural|online|google/i.test(v.name) ? 40 : 0) + (/premium|enhanced|siri/i.test(v.name) ? 20 : 0) + (/^en[-_]gb/i.test(v.lang) ? 8 : 0) + (/daniel|samantha/i.test(v.name) ? 15 : 0);
      this.enVoice = en.find((v) => v.name.toLowerCase().includes(wantEn)) || en.sort((a, b) => good(b) - good(a))[0] || null;
      // giọng Anh thứ hai cho lời thoại (đoạn có alt: true). Đổi ở config tts.englishVoice2
      const want2 = String(this.cfg?.englishVoice2 || 'Ryan').toLowerCase();
      this.enVoice2 = en.find((v) => v.name.toLowerCase().includes(want2)) || this.enVoice;
    };
    pickVoice();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = pickVoice;
  }
  // giọng AI có dùng được không (server có key, không lỗi gần đây)
  neuralOn() { return ['auto', 'neural'].includes(this.mode) && !!this.cfg?.neural && performance.now() > this.neuralOffUntil; }
  // mood: 'normal' | 'hype' (hò reo, cao giọng hơn) | 'calm'
  say(text, { priority = false, onEnd, mood = 'normal' } = {}) {
    text = this.safe(text);
    if (!text || this.mode === 'off') { onEnd?.(); return; }
    if (this.mode === 'system') {
      this.busyUntil = Math.max(performance.now(), this.busyUntil || 0) + 400 + text.length * 70;
      fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) }).catch(() => {});
      setTimeout(() => onEnd?.(), 400 + text.length * 70);
      return;
    }
    this.enqueue({ parts: [{ text, mood }], onEnd }, priority);
  }
  // lưới an toàn: chữ đã bị che (***) hoặc link thì không bao giờ đọc thành tiếng
  safe(text) { return String(text || '').replace(/\S*\*{2,}\S*/g, 'bạn').replace(/\[link\]/g, '').replace(/\s+/g, ' ').trim(); }
  // Đọc liền mạch nhiều đoạn, mỗi đoạn một thứ tiếng: [{ text, lang: 'en', slow }, { text }]. tag: để bỏ bằng drop() khi đã qua câu
  // mỗi đoạn có thể kèm onStart (bắt đầu đọc đoạn đó) và onWord(vị trí chữ đang đọc) để tô chữ theo giọng
  sayParts(parts, { priority = false, onStart, onEnd, tag } = {}) {
    parts = parts.map((p) => ({ mood: 'normal', ...p, text: this.safe(p.text) })).filter((p) => p.text);
    if (!parts.length || this.mode === 'off') { onStart?.(); onEnd?.(); return; }
    if (this.mode === 'system') {
      onStart?.();
      for (const p of parts) { this.busyUntil = Math.max(performance.now(), this.busyUntil || 0) + 400 + p.text.length * 70; fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: p.text, lang: p.lang }) }).catch(() => {}); }
      setTimeout(() => onEnd?.(), this.busyUntil - performance.now());
      return;
    }
    this.enqueue({ parts, onStart, onEnd, tag }, priority);
  }
  drop(tag) { this.queue = this.queue.filter((q) => q.tag !== tag); }
  // có đọc được tiếng Anh chuẩn không (không có thì game bỏ câu luyện nghe)
  canEnglish() { return this.mode !== 'off' && (this.mode === 'system' || this.neuralOn() || !!this.enVoice); }
  enqueue(item, priority) {
    if (priority) this.queue.unshift(item);
    else this.queue.push(item);
    while (this.queue.length > 5) this.queue.splice(priority ? this.queue.length - 1 : 0, 1);
    this.pump();
  }
  // không đang nói và không còn câu chờ -> MC được phép chen vào
  idle() { return this.mode === 'off' ? true : !this.busy && !this.queue.length && performance.now() > (this.busyUntil || 0); }
  // số giây đã im lặng kể từ câu gần nhất
  quietFor() { return this.idle() ? (performance.now() - Math.max(this.lastEnd || 0, this.busyUntil || 0)) / 1000 : 0; }
  pump() {
    if (this.busy || !this.queue.length) return;
    const item = this.queue.shift();
    this.busy = true;
    let done = false;
    const fin = () => { if (done) return; done = true; this.busy = false; this.lastEnd = performance.now(); item.onEnd?.(); setTimeout(() => this.pump(), 120); };
    const run = (i) => {
      const p = item.parts[i];
      if (!p) { fin(); return; }
      let went = false; const next = () => { if (went) return; went = true; run(i + 1); };
      if (i === 0 && item.onStart) { const own = p.onStart; p.onStart = () => { item.onStart(); own?.(); }; }
      if (this.neuralOn()) this.playNeural(p, next);
      else this.speakBrowser(p, next);
    };
    run(0);
  }
  async playNeural(item, fin) {
    try {
      const r = await fetch('/api/tts/audio', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: item.text, lang: item.lang, alt: item.alt, mood: this.style?.mood === 'calm' ? (item.mood === 'hype' ? 'normal' : 'calm') : item.mood }), signal: AbortSignal.timeout(9000) });
      if (r.status !== 200) throw new Error('no audio ' + r.status);
      const url = URL.createObjectURL(await r.blob());
      const a = new Audio(url);
      this.audio = a;
      a.volume = 1;
      const end = () => { URL.revokeObjectURL(url); fin(); };
      a.onended = end; a.onerror = end;
      setTimeout(end, 4000 + item.text.length * 140); // phòng khi trình duyệt không báo ended
      if (item.slow) a.playbackRate = 0.85;
      await a.play();
      item.onStart?.();
    } catch (e) {
      // lỗi mạng / hết quota / bị chặn tự phát: nghỉ giọng AI 60 giây, đọc câu này bằng giọng trình duyệt
      this.neuralOffUntil = performance.now() + 60000;
      this.speakBrowser(item, fin);
    }
  }
  speakBrowser(item, fin) {
    if (!window.speechSynthesis) { fin(); return; }
    const u = new SpeechSynthesisUtterance(item.text);
    u.lang = 'vi-VN';
    if (this.voice) u.voice = this.voice;
    // nhấn nhá cho tươi: cao giọng nhẹ, nhanh hơn chút; hò reo thì cao và nhanh hơn nữa
    const st = this.style || { say: [1.08, 1.12], hype: [1.14, 1.25] }; // theo từng game, xem core/voice-style.js
    const P = item.mood === 'hype' ? st.hype : item.mood === 'calm' ? [0.95, 1.0] : st.say;
    u.rate = P[0]; u.pitch = P[1];
    if (item.lang === 'en') { u.lang = this.enVoice?.lang || 'en-GB'; u.voice = (item.alt ? this.enVoice2 : this.enVoice) || null; u.rate = item.slow ? 0.8 : 0.95; u.pitch = 1; }
    if (item.onWord) u.onboundary = (e) => { if (e.name !== 'sentence') item.onWord(e.charIndex); };
    u.onstart = () => item.onStart?.();
    u.onend = fin;
    u.onerror = fin;
    setTimeout(fin, (item.lang === 'en' ? 3500 : 1500) + item.text.length * 110 / Math.min(1, u.rate)); // phòng khi trình duyệt không báo đọc xong
    window.speechSynthesis.speak(u);
  }
}

// ---------- Engine ----------
export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = W;
    canvas.height = H;
    this.g = canvas.getContext('2d');
    this.t = 0;
    this.particles = [];
    this.floaters = [];
    this.banners = [];
    this.feed = [];
    this.shakeAmt = 0;
    this.avatars = new Map();
    this.sfx = new Sfx();
    this.tts = new Speaker();
    this.mc = new Commentator(this);
    this.music = new Music();
    this.crowd = new Crowd(this);
    this.session = new Map(); // id -> {name, avatar, coins, likes, score}
    this.boardKey = null;
    this.weekly = null;
    this.ruleIdx = 0;
    this.lastEventAt = performance.now();
    this.config = { tiers: [], tts: {} };
    this.game = null;
    this.hud = { feed: true, rules: true, gifters: true, title: true };
    this.errors = [];
    this.botNames = ['Hiệp sĩ', 'Ninja', 'Phi công', 'Đầu bếp', 'Thám tử', 'Phù thuỷ', 'Cướp biển', 'Phi hành gia'];
    this.saveTimers = {};
    this.ns = ''; // tiền tố khoá lưu trữ (test dùng 'test_' để không đụng dữ liệu thật)
    this.hearts = [];
    this.likeTotal = 0;
    this.goalIdx = 0;
    this.goalFlash = 0;
    this.intro = 0;
    this.ruleSlide = 0;
    this.lastRule = -1;
    this.giftIcons = new Map();
    this.flashA = 0;
    // camera: rung theo 'trauma' (mượt, không giật cục), dập zoom bằng lò xo, khựng hình khi va chạm mạnh
    this.cam = { trauma: 0, zoom: 1, zv: 0, x: 0, y: 0, roll: 0 };
    this.stopT = 0;
    this.post = null;
  }

  // ---- kết nối ----
  connect(onSwitch) {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const open = () => {
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      this.ws = ws;
      ws.onmessage = (m) => {
        let msg;
        try { msg = JSON.parse(m.data); } catch { return; }
        if (msg.kind === 'hello') { this.boot = msg.boot; this.config = msg.config; this.tts.setConfig(msg.config.tts); this.music.setConfig(msg.config.tts?.music); this.mc.cfg = msg.config.mc || {}; this.serverGame = msg.game; onSwitch?.(msg.game, true); }
        else if (msg.kind === 'config') { this.config = msg.config; this.tts.setConfig(msg.config.tts); this.music.setConfig(msg.config.tts?.music); this.mc.cfg = msg.config.mc || {}; }
        else if (msg.kind === 'switch') onSwitch?.(msg.game, false);
        else if (msg.kind === 'event') this.dispatch(msg.ev);
        else if (msg.kind === 'cmd') this.command(msg.cmd, msg.arg);
        else if (msg.kind === 'status') { this.status = msg; this.demoOn = !!msg.demo; this.checkTestMode(); }
      };
      ws.onclose = () => setTimeout(open, 1500);
    };
    open();
  }

  setGame(game) {
    this.game = game;
    this.particles = [];
    this.floaters = [];
    this.banners = [];
    this.hud = { feed: true, rules: true, gifters: true, title: true, goal: true, hearts: true, intro: true, ...(game.hud || {}) };
    this.intro = this.hud.intro ? 2.6 : 0;
    this.atmos = game.atmos ? new Atmos(game.atmos) : null;
    this.mc.reset(game);
    this.music.setGame(game.id);
    this.tts.style = voiceStyle(game.id);
    this.boardKey = 'board_' + game.id;
    this.weekly = { week: weekKey(), scores: {} };
    this.load(this.boardKey).then((v) => {
      if (v && v.week === weekKey()) this.weekly = v;
    });
    // init có thể là async (đọc dữ liệu đã lưu): chưa xong thì chưa cập nhật/vẽ game, sự kiện được giữ lại rồi phát sau
    this.gameReady = false; this.pending = this.carryPending ? this.pending : []; this.carryPending = false;
    const done = () => { if (this.game !== game) return; this.gameReady = true; const q = this.pending; this.pending = []; for (const ev of q) this.gameEvent(ev); };
    try {
      const r = game.init?.(this);
      if (r && typeof r.then === 'function') r.then(done, (e) => { this.reportError(e); done(); });
      else done();
    } catch (e) { this.reportError(e); done(); }
  }

  gameEvent(ev) {
    if (!this.gameReady) { if (this.pending.length < 500) this.pending.push(ev); return; }
    try { this.game?.onEvent?.(ev, this); } catch (e) { this.reportError(e); }
  }

  reportError(e) {
    console.error(e);
    this.errors.push(String(e?.stack || e));
    if (this.errors.length > 20) this.errors.shift();
  }

  dispatch(ev) {
    if (ev.source === 'sim' || ev.source === 'demo') { this.simUntil = performance.now() + 90000; this.checkTestMode(); }
    this.lastEventAt = performance.now();
    const s = this.sessionUser(ev.user);
    if (ev.type === 'gift') s.coins += ev.gift.coins * ev.count;
    if (ev.type === 'like') { s.likes += ev.count; this.onLikes(ev); }
    if (ev.type === 'gift' && ev.gift.icon) this.loadGiftIcon(ev.gift.icon);
    this.preloadAvatar(ev.user);
    if (ev.type !== 'like' || ev.count >= 10) this.pushFeed(ev);
    this.announce(ev);
    try { this.crowd.onEvent(ev); } catch (e) { this.reportError(e); }
    try { this.mc.onEvent(ev); } catch (e) { this.reportError(e); }
    this.gameEvent(ev);
  }

  onLikes(ev) {
    this.likeTotal += ev.count;
    if (this.hud.hearts) {
      const n = Math.min(6, 1 + Math.floor(ev.count / 8));
      for (let i = 0; i < n && this.hearts.length < 90; i++) {
        this.hearts.push({ x: W - 95 + rand(-30, 30), y: SAFE.contentBottom - 20 + rand(0, 40), vx: rand(-40, 40), vy: rand(-260, -180), life: rand(2.2, 3), max: 3, s: rand(34, 60), c: pick(['#ff3d6e', '#ff5ea8', '#ff9a3d', '#b46bff', '#ff4b4b']), ph: rand(0, 6), delay: i * 0.08 });
      }
    }
    while (this.goalIdx < LIKE_GOALS.length && this.likeTotal >= LIKE_GOALS[this.goalIdx]) {
      const goal = LIKE_GOALS[this.goalIdx++];
      this.goalFlash = 2;
      if (this.hud.goal) {
        this.banner(`🎯 ĐẠT ${fmt(goal)} TIM!`, 'Cảm ơn cả nhà đã thả tim! 🎉', { color: '#ff5ea8', big: true });
        this.fireworks(6);
        this.sfx.play('win');
        this.tts.say(`Cả phòng đã đạt ${goal} tim. Cảm ơn mọi người`, { priority: true });
      }
    }
  }
  likeGoal() {
    const prev = this.goalIdx ? LIKE_GOALS[this.goalIdx - 1] : 0;
    const goal = LIKE_GOALS[Math.min(this.goalIdx, LIKE_GOALS.length - 1)];
    return { goal, prev, pct: clamp((this.likeTotal - prev) / Math.max(1, goal - prev), 0, 1) };
  }
  loadGiftIcon(url) {
    if (this.giftIcons.has(url)) return;
    const img = new Image();
    img.crossOrigin = 'anonymous'; // bắt buộc: thiếu dòng này ảnh ngoài làm WebGL từ chối canvas
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => this.giftIcons.set(url, null);
    img.src = url;
    this.giftIcons.set(url, img);
  }
  // vẽ biểu tượng quà: ảnh thật từ TikTok nếu có, không thì emoji
  giftIcon(gift, x, y, size, rot = 0) {
    const img = gift?.icon ? this.giftIcons.get(gift.icon) : null;
    if (img && img.complete && img.naturalWidth) {
      const g = this.g; g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(img, -size / 2, -size / 2, size, size); g.restore();
    } else this.emoji(giftEmoji(gift), x, y, size, rot);
  }

  command(cmd, arg) {
    if (cmd === 'reset-board') { this.weekly = { week: weekKey(), scores: {} }; this.session.clear(); this.save(this.boardKey, this.weekly); }
    if (cmd === 'reload') location.reload();
    if (cmd === 'tts-test') this.tts.say(arg || `Xin chào cả nhà! Mình là ${this.mc?.name || 'MC Bông'}, hôm nay mình cùng chơi thật vui nhé!`, { priority: true, mood: 'hype' });
    try { this.game?.onCommand?.(cmd, arg, this); } catch (e) { this.reportError(e); }
  }

  sessionUser(u) {
    let s = this.session.get(u.id);
    if (!s) { s = { id: u.id, name: u.name, avatar: u.avatar, coins: 0, likes: 0, score: 0 }; this.session.set(u.id, s); }
    s.name = u.name;
    if (u.avatar) s.avatar = u.avatar;
    return s;
  }

  tierOf(ev) { return ev.type === 'gift' ? ev.gift.tier : 0; }

  // Đọc tên + banner chung cho quà/follow
  announce(ev) {
    const tts = this.config.tts || {};
    if (ev.type === 'gift') {
      const tier = ev.gift.tier;
      this.sfx.play(tier >= 3 ? 'fanfare' : 'coin');
      if (tier >= 3) { this.giftAlert(ev); this.punch(tier >= 4 ? 0.07 : 0.035); }
      if (tier >= 4) this.shake(30);
      if (tts.readGifts !== false && tier >= (tts.minTierToRead || 1)) {
        this.tts.say(`Cảm ơn ${ev.user.unsafe ? 'bạn' : ev.user.name} đã tặng ${ev.count > 1 ? ev.count + ' ' : ''}${ev.gift.name}${tier >= 3 ? '!' : ''}`, { priority: tier >= 3, mood: tier >= 3 ? 'hype' : 'normal' });
      }
    } else if (ev.type === 'follow') {
      this.sfx.play('ding');
      if (tts.readFollows !== false) this.tts.say(`Chào mừng ${ev.user.unsafe ? 'bạn' : ev.user.name} đã theo dõi nha!`, { mood: 'hype' });
    }
  }

  // ---- bảng xếp hạng (phiên + tuần, lưu bền) ----
  addScore(user, pts) {
    if (!pts || user?.isMC) return;
    const s = this.sessionUser(user);
    s.score += pts;
    if (user.isBot) return;
    const w = this.weekly;
    if (w.week !== weekKey()) { w.week = weekKey(); w.scores = {}; }
    const row = w.scores[user.id] || (w.scores[user.id] = { name: user.name, pts: 0 });
    row.name = user.name;
    row.pts += pts;
    this.saveSoon(this.boardKey, w);
  }
  topSession(field = 'score', n = 5) {
    return [...this.session.values()].filter((s) => s[field] > 0).sort((a, b) => b[field] - a[field]).slice(0, n);
  }
  topWeekly(n = 5) {
    return Object.entries(this.weekly?.scores || {}).map(([id, r]) => ({ id, ...r })).sort((a, b) => b.pts - a.pts).slice(0, n);
  }

  // ---- lưu trạng thái lên server ----
  async load(key) {
    // tối đa 3 giây: server không trả lời thì game chạy với dữ liệu mới thay vì đứng màn hình
    try { const r = await fetch('/api/state/' + this.ns + key, { signal: AbortSignal.timeout(3000) }); return (await r.json()).value; } catch { return null; }
  }
  save(key, value) {
    return fetch('/api/state/' + this.ns + key, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value }) }).catch(() => {});
  }
  // Tỉ số theo phiên live: chỉ đọc lại nếu được lưu trong lần bật server này (tải lại trang giữa buổi vẫn giữ)
  async loadRound(key) { const v = await this.load(key); return v && v.boot === this.boot ? v.value : null; }
  saveRound(key, value) { return this.save(key, { boot: this.boot, value }); }

  // Chế độ thử: khi bật demo hoặc vừa bấm nút giả lập trên bảng điều khiển, game chơi trên một bản sao riêng
  // (khoá "test_…"), nên người xem giả / quà giả không bao giờ lẫn vào điểm, nông trại, bảng xếp hạng thật.
  // Tắt demo (và 90 giây không giả lập) -> nạp lại game từ dữ liệu thật.
  checkTestMode() {
    if (this.forceTest) return;
    const want = this.demoOn || performance.now() < (this.simUntil || 0) ? 'test_' : '';
    if (want === this.ns) return;
    this.ns = want;
    this.testMode = !!want;
    this.session.clear(); // top quà của phiên: không để người xem giả lẫn vào người thật
    // giữ lại sự kiện đến trong lúc nạp lại (kể cả sự kiện vừa kích hoạt chế độ thử) rồi phát cho game mới
    this.crowd.greeted.clear(); this.crowd.reset(); // thử nghiệm và live thật không trộn vào nhau
    if (this.reloadGame) { this.gameReady = false; this.pending = []; this.carryPending = true; this.reloadGame(); }
  }

  saveSoon(key, value, ms = 3000) {
    if (this.saveTimers[key]) return;
    this.saveTimers[key] = setTimeout(() => { this.saveTimers[key] = null; this.save(key, value); }, ms);
  }
  api(pathname, body) {
    return fetch(pathname, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then((r) => r.json());
  }

  // ---- bot khi phòng vắng (gắn nhãn BOT rõ ràng) ----
  idleFor() { return (performance.now() - this.lastEventAt) / 1000; }
  botUser() { const n = pick(this.botNames); return { id: 'bot_' + n, name: 'BOT ' + n, avatar: '', isBot: true }; }

  // ---- hiệu ứng ----
  shake(a) { this.cam.trauma = Math.min(1, this.cam.trauma + a / 40); }
  punch(a = 0.06) { this.cam.zv += a * 9; }
  hitstop(sec = 0.08) { this.stopT = Math.max(this.stopT, sec); }
  burst(x, y, { n = 20, colors = ['#ffd23f', '#ff5e7e', '#5ee6ff', '#7dff8a', '#b388ff'], speed = 600, life = 1.1, size = 10, gravity = 900, emoji = null, kind = null } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const k = emoji ? 'emoji' : kind || (Math.random() < 0.55 ? 'confetti' : 'spark');
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life: life * rand(0.8, 1.2), max: life, size: size * rand(0.7, 1.4), color: pick(colors), gravity, emoji, rot: rand(0, 6), vr: rand(-8, 8), k, flip: rand(0, 6) });
    }
    if (this.particles.length > 900) this.particles.splice(0, this.particles.length - 900);
  }
  // vòng sóng xung kích
  ring(x, y, { color = '#fff', r = 200, life = 0.5, width = 16 } = {}) {
    this.particles.push({ k: 'ring', x, y, color, r, life, max: life, width, vx: 0, vy: 0, gravity: 0 });
  }
  flash(color = '#fff', a = 0.5) { this.flashA = a; this.flashC = color; }
  fireworks(n = 5) {
    for (let i = 0; i < n; i++) setTimeout(() => {
      const x = rand(150, W - 150); const y = rand(SAFE.contentTop + 50, 850);
      const c = pick(['#ffd23f', '#ff5ea8', '#5ee6ff', '#7dff8a', '#b388ff']);
      this.burst(x, y, { n: 46, speed: 900, gravity: 300, life: 1.3, colors: [c, A.light(c, 0.45)], kind: 'spark', size: 10 });
      this.ring(x, y, { color: c, r: 300, life: 0.45, width: 6 });
      this.sfx.play('pop');
    }, i * 220);
  }
  float(text, x, y, { color = '#fff', size = 44, life = 1.3, vy = -120 } = {}) {
    this.floaters.push({ text, x, y, color, size, life, max: life, vy });
    if (this.floaters.length > 80) this.floaters.shift();
  }
  banner(title, sub = '', { color = '#ffd23f', big = false, life = 3.2 } = {}) {
    this.banners.push({ title, sub, color, big, life, max: life });
    this.mc.onBanner(title, sub);
    if (this.banners.length > 4) this.banners.shift();
  }
  giftAlert(ev) {
    const tier = ev.gift.tier;
    const life = tier >= 4 ? 4.2 : 3.2;
    this.banners.push({ kind: 'gift', title: ev.user.name, sub: ev.gift.name, user: ev.user, gift: ev.gift, count: ev.count, color: tierColor(tier), big: tier >= 4, life, max: life });
    if (this.banners.length > 4) this.banners.splice(1, 1);
    if (tier >= 4) { this.flash('#fff', 0.6); this.fireworks(4); }
  }
  pushFeed(ev) {
    let txt;
    if (ev.type === 'gift') txt = `${ev.count > 1 ? ev.count + '× ' : ''}${ev.gift.name}`;
    else if (ev.type === 'follow') txt = 'đã follow ➕';
    else if (ev.type === 'share') txt = 'đã chia sẻ 🔁';
    else if (ev.type === 'like') txt = `thả ❤️ ×${ev.count}`;
    else if (ev.type === 'comment') txt = ev.text;
    else if (ev.type === 'join') txt = 'vào phòng 👋';
    if (!txt) return;
    if (this.hud.feedTypes && !this.hud.feedTypes.includes(ev.type)) return;
    this.feed.unshift({ txt, t: 0, type: ev.type, user: ev.user, gift: ev.gift, tier: ev.type === 'gift' ? ev.gift.tier : 0 });
    if (this.feed.length > 6) this.feed.pop();
  }

  // ---- ảnh đại diện ----
  preloadAvatar(u) {
    if (!u?.avatar || this.avatars.has(u.avatar)) return;
    const img = new Image();
    img.crossOrigin = 'anonymous'; // bắt buộc: thiếu dòng này ảnh ngoài làm WebGL từ chối canvas
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => this.avatars.set(u.avatar, null);
    img.src = u.avatar;
    this.avatars.set(u.avatar, img);
    if (this.avatars.size > 600) this.avatars.delete(this.avatars.keys().next().value);
  }
  avatar(u, x, y, r, ring = null) {
    const g = this.g;
    const img = u?.avatar ? this.avatars.get(u.avatar) : null;
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.closePath();
    if (img && img.complete && img.naturalWidth) {
      g.clip();
      g.drawImage(img, x - r, y - r, r * 2, r * 2);
    } else {
      g.fillStyle = hashColor(u?.id || u?.name || '?');
      g.fill();
      this.text(String(u?.name || '?').replace(/^(BOT|Demo·)\s?/, '').charAt(0).toUpperCase(), x, y + 1, { size: r * 1.1, weight: 800, stroke: 0 });
    }
    g.restore();
    if (ring) { g.lineWidth = Math.max(2, r * 0.15); g.strokeStyle = ring; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
  }

  // ---- vẽ ----
  text(str, x, y, { size = 40, color = '#fff', align = 'center', weight = 700, stroke = 6, strokeColor = 'rgba(0,0,0,0.75)', baseline = 'middle', maxWidth, font } = {}) {
    const g = this.g;
    const disp = !font && weight >= 800;
    g.font = `${disp ? 800 : weight} ${size}px ${font || (disp ? A.DISPLAY : FONT)}`;
    if (disp && baseline === 'middle') y += size * 0.07;
    g.textAlign = align;
    g.textBaseline = baseline;
    str = String(str);
    if (maxWidth && g.measureText(str).width > maxWidth) {
      while (str.length > 1 && g.measureText(str + '…').width > maxWidth) str = str.slice(0, -1);
      str += '…';
    }
    if (stroke) { g.lineJoin = 'round'; g.lineWidth = stroke; g.strokeStyle = strokeColor; g.strokeText(str, x, y); }
    g.fillStyle = color;
    g.fillText(str, x, y);
  }
  // Emoji được vẽ 1 lần vào canvas phụ rồi tái sử dụng (vẽ chữ emoji trực tiếp rất chậm)
  emojiSprite(e, size) {
    const bucket = size <= 64 ? Math.max(16, Math.ceil(size / 16) * 16) : Math.ceil(size / 64) * 64;
    const key = e + '|' + bucket;
    let c = EMOJI_CACHE.get(key);
    if (!c) {
      c = document.createElement('canvas');
      const pad = Math.ceil(bucket * 0.3);
      c.width = c.height = bucket + pad * 2;
      const cg = c.getContext('2d');
      cg.font = `${bucket}px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif`;
      cg.textAlign = 'center';
      cg.textBaseline = 'middle';
      cg.fillText(e, c.width / 2, c.height / 2 + bucket * 0.06);
      c.bucket = bucket;
      EMOJI_CACHE.set(key, c);
      if (EMOJI_CACHE.size > 800) EMOJI_CACHE.delete(EMOJI_CACHE.keys().next().value);
    }
    return c;
  }
  emoji(e, x, y, size, rot = 0, alpha = 1) {
    if (size < 2 || alpha <= 0) return;
    const g = this.g;
    const c = this.emojiSprite(e, size);
    const s = size / c.bucket;
    const w = c.width * s;
    const prevA = g.globalAlpha;
    if (alpha !== 1) g.globalAlpha = prevA * alpha;
    if (rot) {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.drawImage(c, -w / 2, -w / 2, w, w);
      g.restore();
    } else g.drawImage(c, x - w / 2, y - w / 2, w, w);
    g.globalAlpha = prevA;
  }
  wrap(str, maxWidth, size, weight = 600) {
    const g = this.g;
    g.font = `${weight >= 800 ? 800 : weight} ${size}px ${weight >= 800 ? A.DISPLAY : FONT}`;
    const words = String(str).split(/\s+/);
    const lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxWidth && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  rrect(x, y, w, h, r, fill, stroke, lw = 3) {
    const g = this.g;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); }
  }
  bar(x, y, w, h, pct, color, bg = 'rgba(0,0,0,0.45)', r = h / 2) {
    this.rrect(x, y, w, h, r, bg);
    if (pct > 0) this.rrect(x, y, Math.max(h, w * clamp(pct, 0, 1)), h, r, color);
  }
  panel(x, y, w, h, alpha = 0.6, opts = {}) { A.glass(this.g, x, y, w, h, { a: Math.min(0.85, alpha + 0.12), r: 26, ...opts }); }
  fancy(str, x, y, opts) { A.fancyText(this.g, str, x, y, opts); }

  // ---- vòng lặp ----
  start() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      requestAnimationFrame(loop); // đặt lịch trước: một khung hình lỗi không được làm dừng cả vòng vẽ
      this.t += dt;
      try { this.frame(dt); } catch (e) { this.reportError(e); }
      try { this.post?.render(); } catch (e) { this.reportError(e); this.dropPost(); }
    };
    requestAnimationFrame(loop);
    // Trình duyệt ngừng requestAnimationFrame khi cửa sổ bị che/thu nhỏ. Worker vẫn chạy, nên dùng nó để
    // game tiếp tục tính toán (không dồn sự kiện). Hình phát live chỉ chạy tiếp nếu mở bằng `npm run screen`.
    try {
      const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100)'], { type: 'text/javascript' })));
      w.onmessage = () => {
        if (!document.hidden) return;
        for (let i = 0; i < 2; i++) { this.t += 0.05; this.frame(0.05); }
        last = performance.now();
      };
    } catch { /* không có Worker thì giữ hành vi cũ */ }
  }

  // hậu kỳ WebGL hỏng -> hiện thẳng canvas 2D, game vẫn chạy
  dropPost() {
    this.post?.canvas.remove();
    this.post = null;
    this.canvas.style.display = '';
  }

  // Dùng cho test tự động: tua nhanh N giây (kể cả khi tab bị ẩn)
  simulate(seconds, step = 1 / 30) {
    for (let t = 0; t < seconds; t += step) { this.t += step; this.frame(step); }
    return this.errors.length;
  }

  frame(dt) {
    const g = this.g;
    const game = this.game;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    const c = this.cam;
    // lò xo zoom
    c.zv += (-(c.zoom - 1) * 160 - c.zv * 14) * dt;
    c.zoom += c.zv * dt;
    c.trauma = Math.max(0, c.trauma - dt * 1.1);
    const k = c.trauma * c.trauma;
    const tt = this.t * 22;
    const ox = k * 42 * (Math.sin(tt * 1.13) * 0.6 + Math.sin(tt * 2.71 + 1.3) * 0.4);
    const oy = k * 42 * (Math.sin(tt * 1.37 + 2.1) * 0.6 + Math.sin(tt * 3.07) * 0.4);
    const roll = k * 0.035 * Math.sin(tt * 0.91 + 0.5);
    g.translate(W / 2 + ox + c.x, H / 2 + oy + c.y);
    g.scale(c.zoom, c.zoom);
    g.rotate(roll);
    g.translate(-W / 2, -H / 2);
    try {
      if (game && this.gameReady === false) { g.fillStyle = '#0b0618'; g.fillRect(0, 0, W, H); }
      else {
        if (this.stopT > 0) this.stopT -= dt; else game?.update?.(dt, this);
        game?.draw?.(g, this);
        if (this.atmos) this.atmos.draw(g, this.t, dt);
      }
      A.flushTags(g);
    } catch (e) {
      this.reportError(e);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    try { this.crowd.update(dt); } catch (e) { this.reportError(e); }
    try { this.mc.update(dt); } catch (e) { this.reportError(e); }
    try { this.music.update(this.sfx.ctx, !this.tts.idle(), this.game?.energy?.() ?? 0.7); } catch (e) { this.reportError(e); }
    if (this.testMode && (this.tmT = (this.tmT || 0) + dt) > 2) { this.tmT = 0; this.checkTestMode(); }
    this.drawParticles(dt);
    this.drawHud(dt);
    if (this.flashA > 0.01) { g.globalAlpha = this.flashA; g.fillStyle = this.flashC; g.fillRect(0, 0, W, H); g.globalAlpha = 1; this.flashA *= Math.pow(0.02, dt); }
  }

  drawParticles(dt) {
    const g = this.g;
    for (const p of this.particles) {
      p.life -= dt;
      if (p.k === 'ring') {
        const k = clamp(1 - p.life / p.max, 0, 1);
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        g.strokeStyle = p.color;
        g.lineWidth = p.width * (1 - k) + 1;
        g.beginPath(); g.arc(p.x, p.y, Math.max(1, p.r * ease(k)), 0, Math.PI * 2); g.stroke();
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.k === 'confetti') { p.vx *= Math.pow(0.35, dt); if (p.vy > 260) p.vy = 260; }
      else if (p.k === 'spark') { const d = Math.pow(0.12, dt); p.vx *= d; p.vy *= d; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += (p.vr || 4) * dt;
      const a = clamp((p.life / p.max) * 1.6, 0, 1);
      if (p.k === 'emoji') this.emoji(p.emoji, p.x, p.y, p.size * 3, p.rot, a);
      else if (p.k === 'spark') {
        // vệt sáng có đuôi theo hướng bay
        g.globalAlpha = a;
        g.strokeStyle = p.color; g.lineWidth = p.size * 0.45; g.lineCap = 'round';
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); g.stroke();
        g.fillStyle = '#fff';
        g.beginPath(); g.arc(p.x, p.y, p.size * 0.28, 0, Math.PI * 2); g.fill();
      } else {
        g.save();
        g.globalAlpha = a;
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.scale(1, Math.cos(p.flip + this.t * 9));
        g.fillStyle = p.color;
        g.fillRect(-p.size * 0.65, -p.size * 0.35, p.size * 1.3, p.size * 0.7);
        g.restore();
      }
    }
    g.globalAlpha = 1;
    this.particles = this.particles.filter((p) => p.life > 0);
    // chữ bay: bật ra rồi trôi lên
    for (const f of this.floaters) {
      f.life -= dt;
      const age = f.max - f.life;
      f.y += f.vy * dt * (age < 0.15 ? 0.2 : 1);
      const sc = age < 0.16 ? 0.4 + backOut(age / 0.16) * 0.6 : 1;
      g.globalAlpha = clamp((f.life / f.max) * 2.2, 0, 1);
      A.fancyText(g, f.text, f.x, f.y, { size: f.size, colors: [A.light(f.color, 0.65), f.color], scale: sc, stroke: Math.max(4, f.size * 0.14), shadow: false });
    }
    g.globalAlpha = 1;
    this.floaters = this.floaters.filter((f) => f.life > 0);
    // tim bay khi có like
    for (const h of this.hearts) {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.life -= dt;
      h.x += (h.vx + Math.sin(this.t * 4 + h.ph) * 60) * dt;
      h.y += h.vy * dt;
      const age = h.max - h.life;
      g.globalAlpha = clamp(h.life / 0.8, 0, 1) * 0.95;
      A.heart(g, h.x, h.y, h.s * (age < 0.2 ? backOut(age / 0.2) : 1), h.c, Math.sin(this.t * 3 + h.ph) * 0.2);
    }
    g.globalAlpha = 1;
    this.hearts = this.hearts.filter((h) => h.life > 0);
  }

  drawHud(dt) {
    const game = this.game;
    if (!game) return;
    const g = this.g;
    const t = this.t;
    // ---- tiêu đề + mục tiêu tim ----
    if (this.hud.title && game.title) {
      const ty = SAFE.titleY;
      const hasGoal = this.hud.goal;
      g.font = `800 46px ${A.DISPLAY}`;
      const chRow = hasGoal && this.crowd.showRow(); // hàng dưới tiêu đề: thử thách chung hoặc mốc tim
      const tw = clamp(g.measureText(game.title).width + 90, chRow ? 800 : 520, 900);
      const ph = hasGoal ? 104 : 80;
      const px = W / 2 - tw / 2;
      const py = ty - (hasGoal ? 60 : 40);
      A.glass(g, px, py, tw, ph, { r: 40, tint: '#1b1240', a: 0.78, accent: this.goalFlash > 0 ? '#ff5ea8' : '#ffd23f', lw: 4 });
      // vệt sáng lướt qua
      const sw = (t % 6) / 6;
      if (sw < 0.35) {
        g.save();
        g.beginPath(); g.roundRect(px, py, tw, ph, 40); g.clip();
        const sx = px + (sw / 0.35) * (tw + 200) - 100;
        const gr = g.createLinearGradient(sx - 80, 0, sx + 80, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(sx - 80, py, 160, ph);
        g.restore();
      }
      A.fancyText(g, game.title, W / 2, py + 40, { size: 46, colors: ['#ffffff', '#ffe9a8'], maxWidth: tw - 60, stroke: 7, shadow: false });
      if (chRow) this.crowd.drawRow(g, px + 36, py + 72, tw - 72);
      else if (hasGoal) {
        const lg = this.likeGoal();
        const label = `${fmt(this.likeTotal)}/${fmt(lg.goal)}`;
        g.font = `700 22px ${A.BODY}`;
        // thanh tim co lại theo độ dài con số để không đè lên chữ số
        const bx = px + 70; const bw = Math.max(120, tw - 70 - 28 - g.measureText(label).width - 18); const by = py + 72;
        A.heart(g, px + 46, by + 8, 34, '#ff3d6e', Math.sin(t * 6) * 0.15);
        A.meter(g, bx, by, bw, 16, lg.pct, '#ff4f8b', { t });
        this.text(label, px + tw - 28, by + 9, { size: 22, align: 'right', weight: 700, stroke: 0, color: '#ffc2d6' });
      }
      if (this.goalFlash > 0) this.goalFlash -= dt;
    }
    // ---- nhãn chế độ thử (nằm trong vùng TikTok che phía trên, chủ phòng nhìn thấy trong OBS) ----
    if (this.testMode) {
      g.fillStyle = 'rgba(255,120,0,0.9)'; g.beginPath(); g.roundRect(W / 2 - 250, 30, 500, 50, 25); g.fill();
      this.text('🧪 CHẾ ĐỘ THỬ · không lưu điểm', W / 2, 55, { size: 26, weight: 800, stroke: 0 });
    }
    // ---- feed sự kiện ----
    if (this.hud.feed) {
      let y = this.hud.feedY || 1560;
      for (const f of this.feed.slice(0, this.hud.feedMax || 4)) {
        f.t += dt;
        const a = clamp(1.4 - f.t / 12, 0, 1);
        if (a <= 0) continue;
        g.globalAlpha = a;
        const off = -(1 - ease(f.t / 0.35)) * 320;
        const x = 20 + off;
        const nameStr = String(f.user?.name || '');
        g.font = `800 26px ${A.BODY}`;
        const nm = nameStr.length > 14 ? nameStr.slice(0, 13) + '…' : nameStr;
        const nw = g.measureText(nm).width;
        g.font = `600 26px ${A.BODY}`;
        let txt = f.txt;
        const maxT = 560 - nw;
        if (g.measureText(txt).width > maxT) { while (txt.length > 1 && g.measureText(txt + '…').width > maxT) txt = txt.slice(0, -1); txt += '…'; }
        const w = 78 + nw + 12 + g.measureText(txt).width + 24 + (f.type === 'gift' ? 50 : 0);
        const col = f.type === 'gift' ? tierColor(f.tier) : f.type === 'follow' ? '#5ee6ff' : f.type === 'share' ? '#7dff8a' : null;
        const bg = g.createLinearGradient(x, 0, x + w, 0);
        bg.addColorStop(0, col ? A.alpha(A.dark(col, 0.25), 0.92) : 'rgba(10,10,30,0.72)');
        bg.addColorStop(1, col ? A.alpha(A.dark(col, 0.6), 0.6) : 'rgba(10,10,30,0.45)');
        g.fillStyle = bg;
        g.beginPath(); g.roundRect(x, y - 27, w, 54, 27); g.fill();
        this.avatar(f.user, x + 30, y, 22, col || 'rgba(255,255,255,0.6)');
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.font = `800 26px ${A.BODY}`;
        g.fillStyle = col ? A.light(col, 0.55) : A.colorOf(f.user?.id || nm);
        g.fillText(nm, x + 62, y + 1);
        g.font = `600 26px ${A.BODY}`;
        g.fillStyle = '#fff';
        g.fillText(txt, x + 62 + nw + 12, y + 1);
        if (f.type === 'gift') this.giftIcon(f.gift, x + w - 36, y, 40);
        y += 62;
      }
      g.globalAlpha = 1;
    }
    // ---- top tặng quà (phiên) ----
    if (this.hud.gifters) {
      const top = this.topSession('coins', 3);
      if (top.length) {
        const x = W - 296;
        const y = this.hud.giftersY || SAFE.contentTop + 10;
        A.glass(g, x, y, 276, 50 + top.length * 54, { r: 22, a: 0.7, accent: '#ffd23f', lw: 2 });
        this.text('🏆 TOP QUÀ', x + 138, y + 27, { size: 26, weight: 800, color: '#ffd23f', stroke: 0 });
        top.forEach((s, i) => {
          const yy = y + 76 + i * 54;
          this.avatar(s, x + 38, yy, 21, ['#ffd23f', '#e0e6f0', '#e09a5a'][i]);
          if (i === 0) this.emoji('👑', x + 38, yy - 30, 30, -0.2);
          // đồng xu đặt theo độ rộng con số (số lớn như 12.345 không bị che)
          const num = fmt(s.coins);
          g.font = `800 24px ${A.DISPLAY}`;
          const coinX = x + 258 - Math.min(80, g.measureText(num).width) - 16;
          this.text(s.name, x + 68, yy, { size: 24, align: 'left', stroke: 0, maxWidth: Math.min(120, coinX - 16 - (x + 68)), weight: 700 });
          A.coin(g, coinX, yy, 10);
          this.text(num, x + 258, yy, { size: 24, align: 'right', color: '#ffe680', stroke: 0, weight: 800, maxWidth: 80 });
        });
      }
    }
    // ---- luật chơi chạy luân phiên ----
    const rules = [...(game.rules || [])];
    if (this.hud.goal && rules.length) {
      const lg = this.likeGoal();
      rules.push(`❤️ Còn ${fmt(Math.max(0, lg.goal - this.likeTotal))} tim nữa là đạt mục tiêu ${fmt(lg.goal)} tim!`);
    }
    if (this.hud.rules && game.guide?.length) this.drawGuide(game.guide, dt);
    else if (this.hud.rules && rules.length) {
      this.ruleIdx += dt;
      const i = Math.floor(this.ruleIdx / 4.5) % rules.length;
      if (i !== this.lastRule) { this.lastRule = i; this.ruleSlide = 0; }
      this.ruleSlide += dt;
      const y = this.hud.rulesY || SAFE.rulesY;
      A.glass(g, 30, y - 40, W - 60, 80, { r: 40, tint: '#2a1240', a: 0.82, accent: '#ffd23f', lw: 3 });
      const k = ease(this.ruleSlide / 0.35);
      g.save();
      g.beginPath(); g.roundRect(30, y - 40, W - 60, 80, 40); g.clip();
      g.globalAlpha = k;
      // tự thu nhỏ chữ để luật dài (vd. cảnh báo nhân vật AI) không bị cắt
      g.font = `700 34px ${A.BODY}`;
      const rs = clamp(Math.floor(34 * (W - 120) / Math.max(1, g.measureText(rules[i]).width)), 24, 34);
      this.text(rules[i], W / 2, y + (1 - k) * 30, { size: rs, weight: 700, color: '#fff3c4', stroke: 0, maxWidth: W - 120 });
      g.restore();
      g.globalAlpha = 1;
    }
    this.crowd.drawCard(g);
    // ---- banner / thông báo quà ----
    const b = this.banners[0];
    if (b) {
      b.life -= dt;
      const k = b.max - b.life;
      const sc = k < 0.4 ? backOut(k / 0.4) : b.life < 0.3 ? Math.max(0, b.life / 0.3) : 1;
      const cy = this.hud.bannerY || H * 0.4;
      g.save();
      g.globalAlpha = clamp(Math.min(k / 0.15, b.life / 0.3), 0, 1);
      if (b.big) { g.fillStyle = 'rgba(5,0,20,0.35)'; g.fillRect(0, 0, W, H); }
      A.rays(g, W / 2, cy, t, { color: b.color, n: 16, len: b.big ? 900 : 650, alpha: b.big ? 0.4 : 0.25 });
      g.translate(W / 2, cy);
      g.scale(sc, sc);
      g.rotate((1 - Math.min(1, k / 0.4)) * -0.08);
      if (b.kind === 'gift') this.drawGiftCard(b, t);
      else {
        const bh = b.big ? 250 : b.sub ? 200 : 150;
        A.glass(g, -470, -bh / 2, 940, bh, { r: 44, tint: '#1a0f3a', a: 0.9, accent: b.color, lw: 7 });
        A.fancyText(g, b.title, 0, b.sub ? -bh * 0.17 : 0, { size: b.big ? 82 : 64, colors: [A.light(b.color, 0.7), b.color], maxWidth: 880 });
        if (b.sub) this.text(b.sub, 0, bh * 0.24, { size: b.big ? 44 : 38, weight: 700, maxWidth: 860, stroke: 0 });
        for (let s = 0; s < 4; s++) A.sparkle(g, Math.cos(t * 2 + s * 1.6) * 470, Math.sin(t * 2 + s * 1.6) * bh * 0.55, 18 + Math.sin(t * 8 + s) * 6, '#fff', 0.9);
      }
      g.restore();
      g.globalAlpha = 1;
      if (b.life <= 0) this.banners.shift();
    }
    // ---- màn giới thiệu khi vào game ----
    if (this.intro > 0) {
      this.intro -= dt;
      const age = 2.6 - this.intro;
      const a = clamp(Math.min(age / 0.2, this.intro / 0.45), 0, 1);
      g.save();
      g.globalAlpha = a;
      g.fillStyle = 'rgba(8,4,28,0.78)';
      g.fillRect(0, 0, W, H);
      A.rays(g, W / 2, H * 0.42, t, { color: '#ffd23f', n: 18, len: 1000, alpha: 0.28 });
      const sc = age < 0.5 ? backOut(age / 0.5) : 1;
      g.translate(W / 2, H * 0.42);
      g.scale(sc, sc);
      this.text('🎮 CHƯƠNG TRÌNH', 0, -150, { size: 38, weight: 700, color: '#ffe9a8', stroke: 0 });
      A.fancyText(g, game.title || '', 0, -40, { size: 92, maxWidth: 980 });
      if (game.rules?.[0]) { g.font = `700 40px ${FONT}`; const rs = clamp(Math.floor(40 * 940 / Math.max(1, g.measureText(game.rules[0]).width)), 28, 40); this.text(game.rules[0], 0, 80, { size: rs, weight: 700, maxWidth: 940, stroke: 0 }); }
      A.gem(g, -170, 150, 340, 84, '#ff4f8b');
      A.fancyText(g, 'BẮT ĐẦU!', 0, 190, { size: 50, colors: ['#ffffff', '#ffe0ec'], strokeColor: '#7a0f3a', stroke: 8, shadow: false, scale: 1 + Math.sin(t * 8) * 0.04 });
      g.restore();
      g.globalAlpha = 1;
    }
  }

  // Thanh "cách tham gia": mỗi ô = biểu tượng (quà/tim/comment) + tên hành động + kết quả. Người xem mới vào
  // nhìn một lần là biết phải làm gì, không phải chờ dòng luật chạy hết vòng.
  drawGuide(guide, dt) {
    const g = this.g; const t = this.t;
    const items = guide.slice(0, 6);
    const n = items.length;
    const y = this.hud.rulesY || SAFE.rulesY;
    const x0 = 22; const bw = W - 44; const bh = 100; const top = y - 52;
    // MC đang nói -> thanh này hiện phụ đề câu nói (người xem tắt tiếng vẫn theo được)
    const cap = this.mc?.caption;
    this.capA = clamp((this.capA || 0) + (cap ? dt : -dt) * 5, 0, 1);
    if (this.capA > 0.01 && (cap || this.lastCap)) {
      if (cap) this.lastCap = cap;
      this.drawCaption(this.lastCap, x0, top, bw, bh, this.capA);
      if (this.capA >= 0.99) return;
      g.globalAlpha = 1 - this.capA;
    }
    A.glass(g, x0, top, bw, bh, { r: 30, tint: '#1a0d33', a: 0.86, accent: '#ffd23f', lw: 3 });
    // nhãn nhỏ phía trên
    const lab = 'CÁCH THAM GIA';
    g.font = `800 19px ${A.DISPLAY}`;
    const lw = g.measureText(lab).width + 34;
    g.fillStyle = '#ffd23f'; g.beginPath(); g.roundRect(W / 2 - lw / 2, top - 15, lw, 30, 15); g.fill();
    this.text(lab, W / 2, top + 1, { size: 19, weight: 800, color: '#3a1a00', stroke: 0 });
    const cw = (bw - 16) / n;
    this.guideT = (this.guideT || 0) + dt;
    const act = Math.floor(this.guideT / 2.2) % n;
    items.forEach((it, i) => {
      const cx = x0 + 8 + cw * i;
      const on = i === act;
      const cy = top + bh / 2 + 4;
      if (on) {
        const k = Math.min(1, ((this.guideT % 2.2) / 0.25));
        g.save(); g.globalAlpha = 0.5 + 0.5 * k;
        const gr = g.createLinearGradient(0, top + 8, 0, top + bh - 8);
        gr.addColorStop(0, 'rgba(255,210,63,0.30)'); gr.addColorStop(1, 'rgba(255,94,168,0.18)');
        g.fillStyle = gr; g.beginPath(); g.roundRect(cx + 3, top + 9, cw - 6, bh - 18, 20); g.fill();
        g.strokeStyle = 'rgba(255,230,140,0.75)'; g.lineWidth = 2; g.stroke();
        g.restore();
      }
      if (i > 0) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(cx, top + 22, 2, bh - 44); }
      const ix = cx + 36; const bounce = on ? Math.sin(t * 9) * 3 - 2 : 0;
      const isz = on ? 48 : 42;
      if (it.e === '❤️') A.heart(g, ix, cy + bounce, isz * 0.95, '#ff3d6e', on ? Math.sin(t * 6) * 0.15 : 0);
      else this.emoji(it.e, ix, cy + bounce, isz);
      const tx = cx + 66; const tw = cw - 74;
      // chữ dài thì thu nhỏ cỡ chữ trước, chỉ cắt "…" khi đã nhỏ hết mức
      const fit = (str, sz, wt, fam, min) => { g.font = `${wt} ${sz}px ${fam}`; return clamp(Math.floor(sz * tw / Math.max(1, g.measureText(str).width)), min, sz); };
      this.text(it.k, tx, cy - 15, { size: fit(it.k, 19, 600, FONT, 15), weight: 600, align: 'left', color: on ? '#ffe9a8' : 'rgba(255,255,255,0.72)', stroke: 0, maxWidth: tw });
      this.text(it.v, tx, cy + 13, { size: fit(it.v, 23, 800, A.DISPLAY, 17), weight: 800, align: 'left', color: '#ffffff', stroke: 0, maxWidth: tw });
    });
    g.globalAlpha = 1;
  }

  drawCaption(cap, x0, top, bw, bh, a) {
    const g = this.g; const t = this.t;
    g.save();
    g.globalAlpha = a;
    A.glass(g, x0, top, bw, bh, { r: 30, tint: '#0d1a3a', a: 0.9, accent: '#5ee6ff', lw: 3 });
    // nhãn tên MC
    const lab = `🎙️ ${(this.mc.name || 'MC').toUpperCase()}`;
    g.font = `800 19px ${A.DISPLAY}`;
    const lw = g.measureText(lab).width + 34;
    g.fillStyle = '#5ee6ff'; g.beginPath(); g.roundRect(W / 2 - lw / 2, top - 15, lw, 30, 15); g.fill();
    this.text(lab, W / 2, top + 1, { size: 19, weight: 800, color: '#06223a', stroke: 0 });
    // micro + sóng âm nhấp nháy theo lúc nói
    const mx = x0 + 52; const my = top + bh / 2 + 3;
    A.glow(g, '#5ee6ff', mx, my, 120, 0.5);
    this.emoji('🎙️', mx, my, 46, Math.sin(t * 5) * 0.08);
    for (let i = 0; i < 3; i++) {
      const hh = 8 + Math.abs(Math.sin(t * 11 + i * 1.9)) * 22;
      g.fillStyle = 'rgba(94,230,255,0.85)';
      g.beginPath(); g.roundRect(mx + 32 + i * 9, my - hh / 2, 5, hh, 3); g.fill();
    }
    // chữ: tối đa 2 dòng, tự thu nhỏ
    const tx = x0 + 120; const tw = bw - 140;
    let txt = cap.text;
    if (cap.replyTo) txt = `@${cap.replyTo} ${txt.replace(new RegExp('^' + cap.replyTo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[,:]?\\s*', 'i'), '')}`;
    let size = 30; let lines;
    const wrap = (sz) => {
      g.font = `700 ${sz}px ${FONT}`;
      const words = txt.split(' '); const out = []; let cur = '';
      for (const w of words) { const nx = cur ? cur + ' ' + w : w; if (g.measureText(nx).width > tw && cur) { out.push(cur); cur = w; } else cur = nx; }
      if (cur) out.push(cur);
      return out;
    };
    for (; size >= 20; size -= 2) { lines = wrap(size); if (lines.length <= 2) break; }
    if (lines.length > 2) { lines = lines.slice(0, 2); lines[1] += '…'; }
    const lh = size * 1.18; const y0 = my - (lines.length - 1) * lh / 2;
    lines.forEach((ln, i) => {
      if (i === 0 && cap.replyTo && ln.startsWith('@')) {
        const at = ln.split(' ')[0];
        g.font = `800 ${size}px ${FONT}`;
        const aw = g.measureText(at + ' ').width;
        this.text(at, tx, y0, { size, weight: 700, align: 'left', color: '#5ee6ff', stroke: 0 });
        this.text(ln.slice(at.length + 1), tx + aw, y0, { size, weight: 700, align: 'left', color: '#ffffff', stroke: 0, maxWidth: tw - aw });
      } else this.text(ln, tx, y0 + i * lh, { size, weight: 700, align: 'left', color: '#ffffff', stroke: 0, maxWidth: tw });
    });
    g.restore();
  }

  drawGiftCard(b, t) {
    const g = this.g;
    const big = b.big;
    const h = big ? 300 : 250;
    A.glass(g, -480, -h / 2, 960, h, { r: 50, tint: big ? '#2a1a00' : '#2a0f3a', a: 0.92, accent: b.color, lw: 8 });
    if (big) {
      A.gem(g, -200, -h / 2 - 46, 400, 68, '#ffb300', { depth: 6 });
      A.fancyText(g, '⭐ SIÊU QUÀ ⭐', 0, -h / 2 - 12, { size: 40, colors: ['#fff', '#fff1c4'], strokeColor: '#6a3b00', stroke: 7, shadow: false });
    }
    A.glow(g, b.color, -350, 0, 300, 0.8);
    this.avatar(b.user, -350, 0, big ? 92 : 80, b.color);
    A.fancyText(g, b.user.name, -230, -h * 0.17, { size: big ? 66 : 58, colors: [A.light(b.color, 0.75), b.color], align: 'left', maxWidth: 430 });
    this.text(`đã tặng ${b.gift.name}`, -230, h * 0.13, { size: 40, weight: 700, align: 'left', stroke: 0, maxWidth: 430 });
    this.text(`💰 ${fmt(b.gift.coins * b.count)} xu`, -230, h * 0.33, { size: 30, weight: 700, align: 'left', stroke: 0, color: '#ffe680' });
    A.glow(g, b.color, 330, -10, 320, 0.9);
    const bounce = Math.sin(t * 6) * 10;
    this.giftIcon(b.gift, 330, -10 + bounce, big ? 190 : 160, Math.sin(t * 3) * 0.1);
    if (b.count > 1) A.fancyText(g, `×${b.count}`, 400, 80, { size: 76, colors: ['#ffffff', '#ffd23f'] });
    for (let s = 0; s < 6; s++) A.sparkle(g, 330 + Math.cos(t * 2.5 + s) * 140, -10 + Math.sin(t * 2.5 + s) * 120, 14 + Math.sin(t * 9 + s * 2) * 7, '#fff');
  }
}

// ---------- tiện ích cho game theo phe ----------
export class Teams {
  constructor(defs) {
    this.defs = defs; // [{key, name, color, emoji, aliases:[]}]
    this.members = new Map(); // userId -> index
    this.counts = defs.map(() => 0);
  }
  parse(text) {
    const t = stripVN(text);
    const m = t.match(/^\s*(\d)\s*$/);
    if (m) { const i = Number(m[1]) - 1; if (i >= 0 && i < this.defs.length) return i; }
    for (let i = 0; i < this.defs.length; i++) if ((this.defs[i].aliases || []).some((a) => t === stripVN(a))) return i;
    return -1;
  }
  join(user, idx) {
    const prev = this.members.get(user.id);
    if (prev === idx) return false;
    if (prev !== undefined) this.counts[prev]--;
    this.members.set(user.id, idx);
    this.counts[idx]++;
    return true;
  }
  // Người chưa chọn phe -> tự vào phe ít người hơn
  of(user) {
    let i = this.members.get(user.id);
    if (i === undefined) {
      i = this.counts.indexOf(Math.min(...this.counts));
      this.join(user, i);
    }
    return i;
  }
  reset() { this.members.clear(); this.counts = this.defs.map(() => 0); }
}
