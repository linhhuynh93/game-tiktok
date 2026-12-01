#!/usr/bin/env node
// Tiny Siege Live bridge: TikTok Live (or simulator) → WebSocket → Unity.
//
//   node src/index.js --user <tiktok_username>     # live
//   node src/index.js --simulate [--auto] [--rate 5]
import { parseArgs } from 'node:util';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Hub } from './hub.js';
import { ProfanityFilter } from './profanity.js';
import { finalizeEvent } from './events.js';
import { TikTokSource } from './tiktok-source.js';
import { Simulator, attachKeyboard, KEY_HELP } from './simulator.js';
import { TtsService, loadTtsConfig } from './tts.js';
import { log } from './log.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const { values: args } = parseArgs({
  options: {
    simulate: { type: 'boolean', default: false },
    auto: { type: 'boolean', default: false },
    rate: { type: 'string', default: '3' },
    user: { type: 'string', default: process.env.TIKTOK_USERNAME ?? '' },
    port: { type: 'string', default: process.env.BRIDGE_PORT ?? '8765' },
    host: { type: 'string', default: '127.0.0.1' },
    'allow-inject': { type: 'boolean', default: false },
    quiet: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
});

if (args.help) {
  console.log(`Tiny Siege bridge
  --simulate        Chạy giả lập, không cần live
  --auto            (giả lập) tự bắn sự kiện ngẫu nhiên
  --rate <n>        (giả lập) số sự kiện/giây khi auto, mặc định 3
  --user <name>     Username TikTok đang live (hoặc TIKTOK_USERNAME trong .env)
  --port <n>        Cổng WebSocket, mặc định 8765
  --host <ip>       Địa chỉ lắng nghe, mặc định 127.0.0.1
  --allow-inject    Cho phép client gửi {"type":"inject"} khi chạy live
  --quiet           Không in từng sự kiện ra terminal`);
  process.exit(0);
}

if (!args.simulate && !args.user) {
  log.error('Thiếu username TikTok. Dùng --user <name>, đặt TIKTOK_USERNAME trong bridge/.env, hoặc chạy --simulate.');
  process.exit(1);
}

log.setQuiet(args.quiet);
const mode = args.simulate ? 'simulate' : 'tiktok';
const filter = ProfanityFilter.fromFile(path.join(ROOT, 'config', 'banned-words.txt'));

let hub;
const emit = (source) => (raw) => {
  const ev = finalizeEvent(raw, { filter, source });
  if (!ev) return;
  log.event(ev);
  hub.broadcast(ev);
};

const tts = new TtsService(loadTtsConfig(path.join(ROOT, 'config', 'tts.json')), { filter, root: ROOT });
if (tts.enabled) log.info(`TTS: giọng "${tts.cfg.voice}" (say), cache ${tts.dir}`);

const injectEnabled = args.simulate || args['allow-inject'];
hub = new Hub({
  port: Number(args.port),
  host: args.host,
  mode,
  onInject: injectEnabled ? emit('inject') : null,
  onTts: (text) => tts.synth(text),
});

let source;
if (args.simulate) {
  const sim = new Simulator({
    configPath: path.join(ROOT, 'config', 'simulator.json'),
    onEvent: emit('sim'),
    rate: Number(args.rate) || 3,
  });
  source = sim;
  hub.status('simulating');
  log.info('Chế độ GIẢ LẬP.');
  console.log(KEY_HELP);
  if (args.auto) sim.startAuto();
  attachKeyboard(sim, {
    onQuit: () => shutdown(),
    onToggleLog: () => {
      args.quiet = !args.quiet;
      log.setQuiet(args.quiet);
      log.info(`Log sự kiện: ${args.quiet ? 'TẮT' : 'BẬT'}`);
    },
  });
} else {
  source = new TikTokSource({
    username: args.user,
    signApiKey: process.env.TIKTOK_SIGN_API_KEY,
    onEvent: emit('tiktok'),
    onStatus: (state, extra) => hub.status(state, extra),
  });
  source.start();
}

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info('Đang tắt bridge...');
  if (source?.stopAuto) source.stopAuto();
  if (source?.stop) source.stop();
  await hub.close();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
