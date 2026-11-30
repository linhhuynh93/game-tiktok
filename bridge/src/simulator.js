// Fake TikTok event generator for testing without a live stream.
// Produces pre-sanitized events (same shape as normalizeTikTok output).
import { readFileSync } from 'node:fs';
import { log } from './log.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export class Simulator {
  /**
   * @param {object} opts
   * @param {string} opts.configPath
   * @param {(raw: any) => void} opts.onEvent
   * @param {number} [opts.rate] auto events per second
   */
  constructor({ configPath, onEvent, rate = 3 }) {
    this.cfg = JSON.parse(readFileSync(configPath, 'utf8'));
    this.onEvent = onEvent;
    this.rate = rate;
    this.autoTimer = null;
    this.viewers = this.cfg.viewers.map((name, i) => ({
      id: String(7000000000 + i * 7919),
      name,
      handle: `sim_${i}`,
      avatar: '',
    }));
    this.stormIndex = 0;
  }

  randomUser() {
    return pick(this.viewers);
  }

  comment(user = this.randomUser(), text = pick(this.cfg.comments)) {
    this.onEvent({ type: 'comment', user, comment: { text } });
  }

  join(user = this.randomUser()) {
    this.onEvent({ type: 'join', user });
  }

  like(user = this.randomUser(), count = 1 + Math.floor(Math.random() * 15)) {
    this.onEvent({ type: 'like', user, like: { count, total: 0 } });
  }

  follow(user = this.randomUser()) {
    this.onEvent({ type: 'follow', user });
  }

  share(user = this.randomUser()) {
    this.onEvent({ type: 'share', user });
  }

  /** @param {'small'|'medium'|'big'} tier */
  gift(tier = 'small', user = this.randomUser(), count) {
    const g = pick(this.cfg.gifts[tier]);
    const n = count ?? (tier === 'small' ? 1 + Math.floor(Math.random() * 10) : 1);
    this.onEvent({ type: 'gift', user, gift: { id: g.id, name: g.name, coins: g.coins, count: n } });
  }

  /** Same viewer sends several gifts in a row (tests combo x2/x3 logic). */
  combo(user = this.randomUser(), times = 5) {
    for (let i = 0; i < times; i++) {
      setTimeout(() => this.gift('small', user, 5), i * 400);
    }
  }

  /** Burst of unique joins to stress-test unit count (default 300). */
  storm(total = 300, perSecond = 100) {
    let sent = 0;
    const interval = Math.max(1, Math.floor(1000 / perSecond));
    const t = setInterval(() => {
      if (sent >= total) return clearInterval(t);
      const i = this.stormIndex++;
      this.join({ id: String(8000000000 + i), name: `Lính_${i}`, handle: `storm_${i}`, avatar: '' });
      sent++;
    }, interval);
    log.info(`Storm: ${total} lính, ${perSecond}/s`);
  }

  autoTick() {
    const w = this.cfg.autoWeights;
    const entries = Object.entries(w);
    let r = Math.random() * entries.reduce((s, [, v]) => s + v, 0);
    for (const [kind, weight] of entries) {
      r -= weight;
      if (r > 0) continue;
      if (kind === 'giftSmall') this.gift('small');
      else if (kind === 'giftMedium') this.gift('medium');
      else if (kind === 'giftBig') this.gift('big');
      else this[kind]();
      return;
    }
  }

  get autoRunning() {
    return this.autoTimer !== null;
  }

  startAuto() {
    this.stopAuto();
    const loop = () => {
      this.autoTick();
      // exponential inter-arrival → bursty, more natural chat
      const delay = (-Math.log(1 - Math.random()) / this.rate) * 1000;
      this.autoTimer = setTimeout(loop, Math.min(delay, 5000));
    };
    this.autoTimer = setTimeout(loop, 0);
    log.info(`Auto: BẬT (${this.rate} sự kiện/s)`);
  }

  stopAuto() {
    if (this.autoTimer) {
      clearTimeout(this.autoTimer);
      this.autoTimer = null;
      log.info('Auto: TẮT');
    }
  }

  setRate(rate) {
    this.rate = Math.min(200, Math.max(0.2, rate));
    log.info(`Tốc độ auto: ${this.rate.toFixed(1)} sự kiện/s`);
  }
}

export const KEY_HELP = `
Phím tắt giả lập:
  c  comment        j  join           l  like
  f  follow         s  share
  g  quà nhỏ        m  quà vừa        b  quà lớn
  x  combo quà (5 lần liên tiếp, cùng người)
  t  storm 300 lính (test hiệu năng)
  a  bật/tắt auto   +/-  tăng/giảm tốc độ auto
  v  bật/tắt log sự kiện
  h  trợ giúp       q  thoát
`;

/** Wire single-key controls on an interactive terminal. */
export function attachKeyboard(sim, { onQuit, onToggleLog }) {
  if (!process.stdin.isTTY) {
    log.info('stdin không phải TTY: tắt phím tắt (dùng --auto hoặc inject qua WebSocket).');
    return;
  }
  process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (key) => {
    switch (key) {
      case 'c': return sim.comment();
      case 'j': return sim.join();
      case 'l': return sim.like();
      case 'f': return sim.follow();
      case 's': return sim.share();
      case 'g': return sim.gift('small');
      case 'm': return sim.gift('medium');
      case 'b': return sim.gift('big');
      case 'x': return sim.combo();
      case 't': return sim.storm();
      case 'a': return sim.autoRunning ? sim.stopAuto() : sim.startAuto();
      case '+': case '=': return sim.setRate(sim.rate * 1.5);
      case '-': return sim.setRate(sim.rate / 1.5);
      case 'v': return onToggleLog();
      case 'h': return console.log(KEY_HELP);
      case 'q': case '\u0003': return onQuit();
      default: return undefined;
    }
  });
}
