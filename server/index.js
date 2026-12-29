// Máy chủ lõi: nhận sự kiện (TikTok / giả lập / demo) -> chuẩn hoá -> phát tới mọi màn hình game qua WebSocket.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { normalize, isUnsafe, makeModerator, GIFT_CATALOG } from './events.js';
import { TikTokBridge } from './tiktok.js';
import { storyNext, chatReply, mcLine, aiStatus } from './ai.js';
import { synth, neuralProvider } from './tts.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const CONFIG_PATH = path.join(ROOT, 'config.json');
const STATE_PATH = process.env.STATE_FILE || path.join(DATA_DIR, 'state.json');

export const GAMES = [
  ['tug', 'Kéo co 2 phe'], ['marble', 'Đua bi tỉnh thành'], ['army', 'Đại chiến quân đội'], ['boss', 'Boss Raid'],
  ['plinko', 'Thả bóng Plinko'], ['tower', 'Tháp xếp chồng'], ['breakout', 'Phá khối bí ẩn'],
  ['quiz', 'Đố vui'], ['ielts', 'Đố vui IELTS'], ['school', 'Lớp học tiếng Anh'], ['word', 'Đoán chữ'], ['emoji', 'Đoán emoji'],
  ['pet', 'Nuôi rồng'], ['village', 'Xây làng'], ['farm', 'Nông trại'],
  ['lantern', 'Thả đèn trời'], ['aquarium', 'Bể cá'],
  ['story', 'Truyện phiêu lưu'], ['vtuber', 'Mèo AI Mochi'], ['claw', 'Máy gắp thú'],
];
const GAME_IDS = new Set(GAMES.map((g) => g[0]));

let config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
let clean = makeModerator(config.moderation);
let cleanLong = makeModerator({ ...config.moderation, maxCommentLength: 300 }); // cho câu đọc to dài hơn comment
fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- trạng thái lưu bền ----------
// mỗi lần bật server = một phiên live mới: tỉ số trận (Kéo co, Đại chiến, Đua bi) bắt đầu lại từ 0
const BOOT = Date.now();
let store = {};
try { store = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')); } catch { store = {}; }
let saveTimer = null;
function saveStore() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = STATE_PATH + '.tmp';
    // khoá test_* (từ test.html) chỉ giữ trong bộ nhớ, không ghi ra đĩa
    const persist = Object.fromEntries(Object.entries(store).filter(([k]) => !k.startsWith('test_')));
    fs.writeFileSync(tmp, JSON.stringify(persist));
    fs.renameSync(tmp, STATE_PATH);
  }, 500);
}

// ---------- runtime ----------
const runtime = {
  game: GAME_IDS.has(store.__currentGame) ? store.__currentGame : config.defaultGame,
  demo: false,
  stats: { like: 0, comment: 0, follow: 0, share: 0, gift: 0, coins: 0, join: 0 },
  tiktok: { connected: false, username: '', error: '' },
  startedAt: Date.now(),
};

// ---------- WebSocket ----------
const server = http.createServer(handle);
const wss = new WebSocketServer({ server, path: '/ws' });
function broadcast(msg) {
  const s = JSON.stringify(msg);
  for (const c of wss.clients) if (c.readyState === 1) c.send(s);
}
function statusMsg() {
  return {
    kind: 'status',
    game: runtime.game,
    demo: runtime.demo,
    stats: runtime.stats,
    tiktok: runtime.tiktok,
    ai: aiStatus(config.ai),
    schedule: config.schedule.enabled,
    mc: config.mc?.enabled !== false,
    voice: config.tts.mode === 'off' ? 'tắt' : (['auto', 'neural'].includes(config.tts.mode) && neuralProvider(config.tts)) ? `AI (${neuralProvider(config.tts)})` : config.tts.mode === 'system' ? 'loa hệ thống' : 'trình duyệt',
    clients: wss.clients.size,
  };
}
wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ kind: 'hello', game: runtime.game, boot: BOOT, config: publicConfig() }));
  ws.send(JSON.stringify(statusMsg()));
});
setInterval(() => broadcast(statusMsg()), 2000);

function publicConfig() {
  return { tts: { ...config.tts, neural: neuralProvider(config.tts) }, mc: config.mc || {}, tiers: config.tiers, hardware: { enabled: config.hardware.enabled }, games: GAMES };
}

// ---------- luồng sự kiện ----------
export function ingest(raw) {
  if (!raw || !['like', 'comment', 'follow', 'share', 'gift', 'join'].includes(raw.type)) return null;
  const ev = normalize(raw, config, clean);
  runtime.stats[ev.type] += ev.type === 'like' ? ev.count : 1;
  if (ev.type === 'gift') runtime.stats.coins += ev.gift.coins * ev.count;
  broadcast({ kind: 'event', ev });
  return ev;
}

const tiktok = new TikTokBridge(ingest, (st) => { runtime.tiktok = st; broadcast(statusMsg()); });

function switchGame(game) {
  if (!GAME_IDS.has(game)) return false;
  runtime.game = game;
  store.__currentGame = game;
  saveStore();
  broadcast({ kind: 'switch', game });
  return true;
}

// ---------- demo (sự kiện giả để thử nghiệm, KHÔNG dùng khi live thật) ----------
const DEMO_NAMES = ['Lan', 'Minh', 'Tuấn', 'Hà', 'Nam', 'Linh', 'Khoa', 'Trang', 'Phúc', 'Vy', 'Long', 'My', 'Quân', 'Thảo', 'Huy', 'Ngọc', 'Bảo', 'Châu', 'Duy', 'Yến', 'Sơn', 'Hoa', 'Tâm', 'Kiên'];
const DEMO_COMMENTS = ['1', '2', '1', '2', 'a', 'b', 'c', 'hay quá', 'chơi', 'ăn', 'tưới', 'chúc mọi người năm mới vui vẻ', 'vn', 'thai', '3', '4', 'ten Bông', 'Mochi ơi bạn thích ăn gì?', 'hồ gươm', 'phở bò'];
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
function demoUser() {
  const n = rnd(DEMO_NAMES);
  return { id: 'demo_' + n, name: 'Demo·' + n, avatar: '' };
}
export function randomEvent(user = demoUser()) {
  const r = Math.random();
  if (r < 0.45) return { type: 'like', user, count: 1 + Math.floor(Math.random() * 15) };
  if (r < 0.75) return { type: 'comment', user, text: rnd(DEMO_COMMENTS) };
  if (r < 0.8) return { type: 'follow', user };
  if (r < 0.83) return { type: 'share', user };
  if (r < 0.86) return { type: 'join', user };
  const weights = [40, 15, 10, 12, 6, 8, 4, 1.5, 0.3];
  let w = Math.random() * weights.reduce((a, b) => a + b, 0);
  let gi = 0;
  while ((w -= weights[gi]) > 0) gi++;
  const g = GIFT_CATALOG[gi];
  return { type: 'gift', user, count: g.coins < 5 ? 1 + Math.floor(Math.random() * 5) : 1, gift: g };
}
let demoTimer = null;
function setDemo(on) {
  runtime.demo = !!on;
  clearInterval(demoTimer);
  if (on) {
    const every = 1000 / Math.max(0.2, config.demo.eventsPerSecond || 3);
    demoTimer = setInterval(() => ingest({ ...randomEvent(), source: 'demo' }), every);
  }
  broadcast(statusMsg());
}

// ---------- lịch tự đổi game ----------
function toMin(hhmm) { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; }
setInterval(() => {
  if (!config.schedule.enabled) return;
  const d = new Date();
  const now = d.getHours() * 60 + d.getMinutes();
  const slot = config.schedule.slots.find((s) => now >= toMin(s.from) && now < toMin(s.to));
  if (slot && slot.game !== runtime.game) switchGame(slot.game);
}, 20000);

// ---------- TTS hệ thống (đọc qua loa máy tính, OBS bắt âm thanh desktop) ----------
const ttsQueue = [];
let ttsBusy = false;
function systemSay(text, lang) {
  if (ttsQueue.length > 6) ttsQueue.shift();
  ttsQueue.push({ text: cleanLong(text).replace(/\S*\*{2,}\S*/g, 'bạn').slice(0, 300), en: lang === 'en' });
  pumpTts();
}
function pumpTts() {
  if (ttsBusy || !ttsQueue.length) return;
  ttsBusy = true;
  const { text, en } = ttsQueue.shift();
  let p;
  if (process.platform === 'darwin') p = spawn('say', ['-v', en ? config.tts.systemEnglishVoice || 'Daniel' : config.tts.systemVoice || 'Linh', text]);
  else if (process.platform === 'win32') {
    p = spawn('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak($env:TTS_TEXT)'], { env: { ...process.env, TTS_TEXT: text } });
  } else p = spawn('espeak-ng', ['-v', 'vi', text]);
  const done = () => { ttsBusy = false; pumpTts(); };
  p.on('error', done);
  p.on('exit', done);
}

// ---------- phần cứng (ESP32/Arduino qua HTTP) ----------
let lastHw = 0;
async function hardwareSend(payload) {
  const hw = config.hardware;
  if (!hw.enabled) return { ok: false, reason: 'disabled' };
  if (Date.now() - lastHw < hw.cooldownMs) return { ok: false, reason: 'cooldown' };
  lastHw = Date.now();
  try {
    const r = await fetch(hw.deviceUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    return { ok: r.ok, status: r.status };
  } catch (e) {
    return { ok: false, reason: String(e?.message || e) };
  }
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 1e6) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}
function serveFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    send(res, 200, buf, MIME[path.extname(file)] || 'application/octet-stream');
  });
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    // ----- API -----
    if (p.startsWith('/api/')) {
      // chỉ nhận request từ máy này hoặc mạng LAN
      const ra = req.socket.remoteAddress || '';
      if (!/^(::1|127\.|::ffff:127\.|10\.|192\.168\.|::ffff:10\.|::ffff:192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::ffff:172\.(1[6-9]|2\d|3[01])\.)/.test(ra)) return send(res, 403, { error: 'forbidden' });
      const body = req.method === 'POST' || req.method === 'PUT' ? await readBody(req) : {};

      if (p === '/api/status') return send(res, 200, statusMsg());
      if (p === '/api/config' && req.method === 'GET') return send(res, 200, { ...publicConfig(), gifts: GIFT_CATALOG, full: config });
      if (p === '/api/config' && req.method === 'POST') {
        // chỉ cho sửa vài nhóm an toàn
        for (const k of ['tts', 'schedule', 'hardware', 'demo', 'ai', 'moderation', 'tiktok', 'mc']) if (body[k]) config[k] = { ...config[k], ...body[k] };
        clean = makeModerator(config.moderation);
        cleanLong = makeModerator({ ...config.moderation, maxCommentLength: 300 });
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
        broadcast({ kind: 'config', config: publicConfig() });
        return send(res, 200, { ok: true });
      }
      if (p === '/api/sim' && req.method === 'POST') {
        const n = Math.min(200, Math.max(1, Number(body.repeat) || 1));
        let ev = null;
        for (let i = 0; i < n; i++) ev = ingest(body.random ? { ...randomEvent(body.user ? body.user : undefined), source: 'sim' } : { ...body, source: 'sim' });
        return send(res, ev ? 200 : 400, ev ? { ok: true, ev } : { error: 'bad event' });
      }
      if (p === '/api/demo' && req.method === 'POST') { setDemo(body.on); return send(res, 200, { ok: true, demo: runtime.demo }); }
      if (p === '/api/game' && req.method === 'POST') return send(res, switchGame(body.game) ? 200 : 400, { ok: GAME_IDS.has(body.game), game: runtime.game });
      if (p === '/api/command' && req.method === 'POST') { broadcast({ kind: 'cmd', cmd: String(body.cmd || ''), arg: body.arg }); return send(res, 200, { ok: true }); }
      if (p === '/api/connect' && req.method === 'POST') {
        const username = body.username || config.tiktok.username;
        config.tiktok.username = String(username || '').replace(/^@/, '');
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
        try {
          await tiktok.connect(username, config.tiktok.signApiKey);
          return send(res, 200, { ok: true, tiktok: runtime.tiktok });
        } catch (e) {
          return send(res, 502, { ok: false, error: String(e?.message || e) });
        }
      }
      if (p === '/api/disconnect' && req.method === 'POST') { tiktok.disconnect(); return send(res, 200, { ok: true }); }
      if (p.startsWith('/api/state/')) {
        const key = decodeURIComponent(p.slice('/api/state/'.length));
        if (!/^[a-z0-9_-]{1,40}$/i.test(key)) return send(res, 400, { error: 'bad key' });
        if (req.method === 'GET') return send(res, 200, { value: store[key] ?? null });
        if (req.method === 'PUT' || req.method === 'POST') { store[key] = body.value ?? null; saveStore(); return send(res, 200, { ok: true }); }
      }
      if (p === '/api/tts' && req.method === 'POST') { systemSay(String(body.text || ''), body.lang); return send(res, 200, { ok: true }); }
      if (p === '/api/tts/audio' && req.method === 'POST') {
        const buf = await synth(cleanLong(String(body.text || '')).replace(/\S*\*{2,}\S*/g, 'bạn').replace(/\[link\]/g, ''), ['hype', 'calm'].includes(body.mood) ? body.mood : 'normal', config.tts, body.lang === 'en' ? 'en' : 'vi', !!body.alt);
        return buf ? send(res, 200, buf, 'audio/mpeg') : send(res, 204, '');
      }
      if (p === '/api/ai/story' && req.method === 'POST') return send(res, 200, { result: await storyNext(config.ai, body) });
      if (p === '/api/ai/chat' && req.method === 'POST') return send(res, 200, { result: await chatReply(config.ai, body) });
      if (p === '/api/ai/mc' && req.method === 'POST') {
        let r = config.mc?.ai === false ? null : await mcLine({ ...config.ai, mcModel: config.mc?.model }, { ...body, name: config.mc?.name });
        // lưới an toàn cuối: câu AI có từ cấm / link / từ cờ bạc -> bỏ, client dùng câu soạn sẵn
        if (r && (isUnsafe(cleanLong(r.line), config.moderation) || /jackpot|cá cược|đặt cược|nhà cái|trúng thưởng/i.test(r.line))) r = null;
        return send(res, 200, { result: r });
      }
      if (p === '/api/hardware' && req.method === 'POST') return send(res, 200, await hardwareSend(body));
      if (p === '/api/hardware/result' && req.method === 'POST') { broadcast({ kind: 'cmd', cmd: 'hardware-result', arg: body }); return send(res, 200, { ok: true }); }
      return send(res, 404, { error: 'unknown api' });
    }
    // ----- tệp tĩnh -----
    if (p === '/vendor/matter.js') return serveFile(res, path.join(ROOT, 'node_modules/matter-js/build/matter.min.js'));
    const rel = p === '/' ? '/index.html' : p;
    const file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: 'forbidden' });
    return serveFile(res, file);
  } catch (e) {
    return send(res, 500, { error: String(e?.message || e) });
  }
}

const port = Number(process.env.PORT) || config.port;
server.listen(port, () => {
  console.log(`\n🎮 TikTok Live Games đang chạy`);
  console.log(`   Bảng điều khiển : http://localhost:${port}/control.html`);
  console.log(`   Màn hình OBS    : http://localhost:${port}/game.html   (1080x1920)`);
  console.log(`   AI              : ${aiStatus(config.ai)}\n`);
  if (config.tiktok.autoConnect && config.tiktok.username) tiktok.connect(config.tiktok.username, config.tiktok.signApiKey).catch((e) => console.warn('[tiktok]', e.message));
});
