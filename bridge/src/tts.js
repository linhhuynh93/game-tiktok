// Text-to-speech for the hand's lines (they contain viewer names, so they can't be pre-recorded).
//
// Unity sends {type:"tts", id, text}; the bridge answers {type:"tts", id, ok, path} with an
// absolute path to a cached WAV. Text is cleaned for speech and run through the profanity
// filter AGAIN before it is spoken (names are already filtered, but never trust the caller).
//
// Engine "say": macOS built-in voices (Vietnamese "Linh"), offline and free.
// Engine "none": disabled (Unity then shows the subtitle only).
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { log } from './log.js';

const DEFAULTS = { engine: 'say', voice: 'Linh', rate: 185, maxChars: 140, cacheDir: 'cache/tts', maxCacheFiles: 2000 };

export function loadTtsConfig(file) {
  if (!existsSync(file)) return { ...DEFAULTS };
  return { ...DEFAULTS, ...JSON.parse(readFileSync(file, 'utf8')) };
}

/** Make a line safe and pleasant to speak. Returns '' if nothing speakable is left. */
export function speechText(text, filter, maxChars = 140) {
  if (!text) return '';
  let t = String(text).normalize('NFC');
  t = t.replace(/https?:\/\/\S+/gi, ' ');
  t = t.replace(/#/g, ' số ').replace(/[_~|]+/g, ' ');
  // Keep letters, digits, spaces and basic punctuation; drop emoji and symbols.
  t = t.replace(/[^\p{L}\p{M}\p{N}\s.,!?…'’-]/gu, ' ');
  // "aaaaaa" -> "aa", "!!!!!" -> "!"
  t = t.replace(/(\p{L})\1{2,}/gu, '$1$1').replace(/([.,!?…])\1+/g, '$1');
  if (filter) t = filter.clean(t).text.replace(/\*+/g, ' ');
  t = t.replace(/\s+/g, ' ').trim();
  // Never start with '-' (would look like a command-line option).
  t = t.replace(/^[^\p{L}\p{N}]+/u, '');
  if ([...t].length > maxChars) {
    const cut = [...t].slice(0, maxChars).join('');
    const sp = cut.lastIndexOf(' ');
    t = sp > maxChars * 0.6 ? cut.slice(0, sp) : cut;
  }
  return /[\p{L}\p{N}]/u.test(t) ? t : '';
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 15_000 }, (err, _out, stderr) => (err ? reject(new Error(stderr || err.message)) : resolve()));
  });
}

export class TtsService {
  /** @param {object} cfg see DEFAULTS; cfg.root resolves a relative cacheDir */
  constructor(cfg, { filter, root }) {
    this.cfg = cfg;
    this.filter = filter;
    this.dir = path.resolve(root, cfg.cacheDir);
    this.queue = Promise.resolve();
    this.enabled = cfg.engine === 'say' && process.platform === 'darwin';
    if (cfg.engine === 'say' && process.platform !== 'darwin') log.warn('TTS "say" chỉ có trên macOS; tắt TTS.');
    if (this.enabled) mkdirSync(this.dir, { recursive: true });
  }

  /** Resolves to { ok, path?, text?, error? }. Never rejects. */
  synth(text) {
    if (!this.enabled) return Promise.resolve({ ok: false, error: 'tts disabled' });
    const spoken = speechText(text, this.filter, this.cfg.maxChars);
    if (!spoken) return Promise.resolve({ ok: false, error: 'nothing to say' });
    const key = createHash('sha1').update(`${this.cfg.engine}|${this.cfg.voice}|${this.cfg.rate}|${spoken}`).digest('hex').slice(0, 20);
    const file = path.join(this.dir, `${key}.wav`);
    if (existsSync(file)) return Promise.resolve({ ok: true, path: file, text: spoken, cached: true });
    // One synthesis at a time: `say` is fast (~0.3 s) and lines are short.
    const job = this.queue.then(async () => {
      if (existsSync(file)) return { ok: true, path: file, text: spoken, cached: true };
      const tmp = `${file}.${process.pid}.tmp.wav`;
      try {
        await run('say', ['-v', this.cfg.voice, '-r', String(this.cfg.rate), '--file-format=WAVE', '--data-format=LEI16@22050', '-o', tmp, spoken]);
        renameSync(tmp, file);
        this.#prune();
        return { ok: true, path: file, text: spoken };
      } catch (e) {
        try { unlinkSync(tmp); } catch { /* ignore */ }
        log.warn(`TTS lỗi: ${e.message}`);
        return { ok: false, error: e.message };
      }
    });
    this.queue = job.catch(() => {});
    return job;
  }

  #prune() {
    const files = readdirSync(this.dir).filter((f) => f.endsWith('.wav'));
    if (files.length <= this.cfg.maxCacheFiles) return;
    const byAge = files.map((f) => ({ f, t: statSync(path.join(this.dir, f)).mtimeMs })).sort((a, b) => a.t - b.t);
    for (const { f } of byAge.slice(0, files.length - this.cfg.maxCacheFiles)) {
      try { unlinkSync(path.join(this.dir, f)); } catch { /* ignore */ }
    }
  }
}
