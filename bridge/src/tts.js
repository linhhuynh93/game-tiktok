// Text-to-speech for the hand's lines (they contain viewer names, so they can't be pre-recorded).
//
// Unity sends {type:"tts", id, text}; the bridge answers {type:"tts", id, ok, path} with an
// absolute path to a cached WAV. Text is cleaned for speech and run through the profanity
// filter AGAIN before it is spoken (names are already filtered, but never trust the caller).
//
// Engine "tiktok": the TikTok in-app TTS voice (Vietnamese female BV074_streaming, the voice
//   viewers know from TikTok videos). Unofficial endpoint: needs a TikTok `sessionid` cookie in
//   bridge/.env (TIKTOK_TTS_SESSIONID) and may break or change any time, so every failure falls
//   back to "say". Use a spare account's sessionid, never the streaming account's.
// Engine "google": "chị Google", the Google Translate voice. No account needed; unofficial too,
//   so failures fall back to "say" the same way.
// Engine "say": macOS built-in voices (Vietnamese "Linh"), offline and free.
// Engine "none": disabled (Unity then shows the subtitle only).
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { log } from './log.js';

const DEFAULTS = {
  engine: 'say', voice: 'Linh', rate: 185, maxChars: 140, cacheDir: 'cache/tts', maxCacheFiles: 2000,
  tiktok: {
    voice: 'BV074_streaming',
    hosts: ['api16-normal-v6.tiktokv.com', 'api16-normal-c-useast1a.tiktokv.com', 'api22-normal-c-alisg.tiktokv.com'],
    timeoutMs: 6000,
  },
  google: { lang: 'vi', slow: false, timeoutMs: 6000 },
};

// TikTok status codes worth explaining.
const TIKTOK_ERRORS = { 1: 'sessionid sai hoặc hết hạn', 2: 'câu quá dài', 4: 'sai mã giọng', 5: 'thiếu sessionid' };
const TIKTOK_UA = 'com.zhiliaoapp.musically/2022600030 (Linux; U; Android 7.1.2; es_ES; SM-G988N; Build/NRD90M;tt-ok/3.12.13.1)';

export function loadTtsConfig(file) {
  if (!existsSync(file)) return { ...DEFAULTS };
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  return { ...DEFAULTS, ...cfg, tiktok: { ...DEFAULTS.tiktok, ...(cfg.tiktok ?? {}) }, google: { ...DEFAULTS.google, ...(cfg.google ?? {}) } };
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

/**
 * One TikTok TTS request. Resolves to an MP3 Buffer, rejects with an Error that has `.code`
 * (TikTok status code) or `.network` set. `fetchImpl` is injectable for tests.
 */
export async function tiktokSpeech(text, { sessionId, voice, hosts, timeoutMs }, fetchImpl = fetch) {
  let lastErr;
  for (const host of hosts) {
    const url = `https://${host}/media/api/text/speech/invoke/?text_speaker=${encodeURIComponent(voice)}`
      + `&req_text=${encodeURIComponent(text)}&speaker_map_type=0&aid=1233`;
    let res;
    try {
      res = await fetchImpl(url, {
        method: 'POST',
        headers: { 'User-Agent': TIKTOK_UA, Cookie: `sessionid=${sessionId}`, 'Accept-Encoding': 'gzip,deflate' },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (e) {
      lastErr = Object.assign(new Error(`${host}: ${e.message}`), { network: true });
      continue; // try the next host
    }
    let body;
    try { body = await res.json(); } catch { lastErr = Object.assign(new Error(`${host}: HTTP ${res.status}`), { network: true }); continue; }
    if (body?.status_code === 0 && body?.data?.v_str) return Buffer.from(body.data.v_str, 'base64');
    const code = body?.status_code;
    throw Object.assign(new Error(TIKTOK_ERRORS[code] ?? `TikTok trả mã ${code} (${body?.status_msg ?? body?.message ?? '?'})`), { code });
  }
  throw lastErr ?? new Error('không có host TikTok nào');
}

/**
 * "Chị Google": the Google Translate read-aloud voice. Unofficial but needs no account.
 * Limit is ~200 characters per request; our lines are capped by maxChars (140).
 */
export async function googleSpeech(text, { lang, slow, timeoutMs }, fetchImpl = fetch) {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(lang)}`
    + `&ttsspeed=${slow ? 0.24 : 1}&q=${encodeURIComponent(text)}`;
  const res = await fetchImpl(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(timeoutMs) });
  if (res.status !== 200) throw new Error(`Google TTS HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 200) throw new Error('Google TTS trả về rỗng');
  return buf;
}

export class TtsService {
  /**
   * @param {object} cfg see DEFAULTS; cfg.root resolves a relative cacheDir
   * @param {{filter, root, sessionId?, fetchImpl?, platform?}} opts
   */
  constructor(cfg, { filter, root, sessionId = process.env.TIKTOK_TTS_SESSIONID, fetchImpl, platform = process.platform }) {
    this.cfg = cfg;
    this.filter = filter;
    this.fetchImpl = fetchImpl;
    this.dir = path.resolve(root, cfg.cacheDir);
    this.queue = Promise.resolve();
    this.sayOk = platform === 'darwin';
    this.sessionId = (sessionId ?? '').trim();
    // Online voice to try first ('tiktok' | 'google'), null = macOS say only.
    this.remote = cfg.engine === 'google' ? 'google' : cfg.engine === 'tiktok' && this.sessionId ? 'tiktok' : null;
    if (cfg.engine === 'tiktok' && !this.sessionId) log.warn('TTS "tiktok" cần TIKTOK_TTS_SESSIONID trong bridge/.env; dùng tạm giọng macOS.');
    this.enabled = !!this.remote || (['say', 'tiktok'].includes(cfg.engine) && this.sayOk);
    if (cfg.engine === 'say' && !this.sayOk) log.warn('TTS "say" chỉ có trên macOS; tắt TTS.');
    if (this.enabled) mkdirSync(this.dir, { recursive: true });
  }

  /** Human-readable description of the active voice (for the startup log). */
  describe() {
    if (this.remote === 'tiktok') return `giọng TikTok "${this.cfg.tiktok.voice}" (dự phòng: "${this.cfg.voice}" macOS)`;
    if (this.remote === 'google') return `giọng chị Google (Google Dịch, "${this.cfg.google.lang}") (dự phòng: "${this.cfg.voice}" macOS)`;
    return `giọng "${this.cfg.voice}" (say)`;
  }

  /** Resolves to { ok, path?, text?, engine?, error? }. Never rejects. */
  synth(text) {
    if (!this.enabled) return Promise.resolve({ ok: false, error: 'tts disabled' });
    const spoken = speechText(text, this.filter, this.cfg.maxChars);
    if (!spoken) return Promise.resolve({ ok: false, error: 'nothing to say' });
    // Fast path: the preferred engine already has this line cached.
    const first = this.remote ?? 'say';
    const cached = this.#file(first, spoken);
    if (existsSync(cached)) return Promise.resolve({ ok: true, path: cached, text: spoken, engine: first, cached: true });
    // One synthesis at a time; lines are short.
    const job = this.queue.then(async () => {
      let lastErr = 'no engine';
      for (const engine of [this.remote, this.sayOk ? 'say' : null].filter(Boolean)) {
        const file = this.#file(engine, spoken);
        if (existsSync(file)) return { ok: true, path: file, text: spoken, engine, cached: true };
        const tmp = `${file}.${process.pid}.tmp${path.extname(file)}`;
        try {
          if (engine === 'tiktok' || engine === 'google') await this.#remote(engine, spoken, tmp);
          else await run('say', ['-v', this.cfg.voice, '-r', String(this.cfg.rate), '--file-format=WAVE', '--data-format=LEI16@22050', '-o', tmp, spoken]);
          renameSync(tmp, file);
          this.#prune();
          return { ok: true, path: file, text: spoken, engine };
        } catch (e) {
          try { unlinkSync(tmp); } catch { /* ignore */ }
          lastErr = e.message;
          if (engine === 'google') log.warn(`TTS Google lỗi (${e.message}), dùng giọng macOS cho câu này.`);
          else if (engine === 'tiktok') {
            // A dead session won't heal by itself: stop asking TikTok until the bridge restarts.
            if (e.code === 1 || e.code === 5) {
              this.remote = null;
              log.warn(`TTS TikTok: ${e.message}. Chuyển hẳn sang giọng macOS; cập nhật TIKTOK_TTS_SESSIONID rồi chạy lại bridge.`);
            } else log.warn(`TTS TikTok lỗi (${e.message}), dùng giọng macOS cho câu này.`);
          } else log.warn(`TTS lỗi: ${e.message}`);
        }
      }
      return { ok: false, error: lastErr };
    });
    this.queue = job.catch(() => {});
    return job;
  }

  #file(engine, spoken) {
    const voice = engine === 'tiktok' ? this.cfg.tiktok.voice
      : engine === 'google' ? `${this.cfg.google.lang}|${this.cfg.google.slow}` : `${this.cfg.voice}|${this.cfg.rate}`;
    const key = createHash('sha1').update(`${engine}|${voice}|${spoken}`).digest('hex').slice(0, 20);
    // Without macOS afconvert (Windows/Linux) online voices stay MP3; Unity plays both.
    const ext = engine !== 'say' && !this.sayOk ? 'mp3' : 'wav';
    return path.join(this.dir, `${key}.${ext}`);
  }

  /**
   * Online voices return MP3. On macOS convert to 16-bit WAV with afconvert (loads like the
   * recordings); elsewhere keep the MP3 as is.
   */
  async #remote(engine, spoken, outWav) {
    const mp3 = engine === 'tiktok'
      ? await tiktokSpeech(spoken, { sessionId: this.sessionId, ...this.cfg.tiktok }, this.fetchImpl)
      : await googleSpeech(spoken, this.cfg.google, this.fetchImpl);
    if (!this.sayOk) {
      writeFileSync(outWav, mp3);
      return;
    }
    const tmpMp3 = `${outWav}.mp3`;
    writeFileSync(tmpMp3, mp3);
    try {
      await run('afconvert', ['-f', 'WAVE', '-d', 'LEI16@24000', tmpMp3, outWav]);
    } finally {
      try { unlinkSync(tmpMp3); } catch { /* ignore */ }
    }
  }

  #prune() {
    const files = readdirSync(this.dir).filter((f) => f.endsWith('.wav') || f.endsWith('.mp3'));
    if (files.length <= this.cfg.maxCacheFiles) return;
    const byAge = files.map((f) => ({ f, t: statSync(path.join(this.dir, f)).mtimeMs })).sort((a, b) => a.t - b.t);
    for (const { f } of byAge.slice(0, files.length - this.cfg.maxCacheFiles)) {
      try { unlinkSync(path.join(this.dir, f)); } catch { /* ignore */ }
    }
  }
}
