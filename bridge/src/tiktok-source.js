// Live TikTok source with automatic reconnect.
import { TikTokLiveConnection, WebcastEvent, ControlEvent, UserOfflineError } from 'tiktok-live-connector';
import { normalizeTikTok, messageId } from './tiktok-normalize.js';
import { log } from './log.js';

const EVENT_MAP = {
  [WebcastEvent.CHAT]: 'comment',
  [WebcastEvent.GIFT]: 'gift',
  [WebcastEvent.LIKE]: 'like',
  [WebcastEvent.FOLLOW]: 'follow',
  [WebcastEvent.SHARE]: 'share',
  [WebcastEvent.MEMBER]: 'join',
};

const RETRY_MIN_MS = 5_000;
const RETRY_MAX_MS = 60_000;
const OFFLINE_RETRY_MS = 30_000;
const DEDUP_SIZE = 5_000;

export class TikTokSource {
  /**
   * @param {object} opts
   * @param {string} opts.username
   * @param {string} [opts.signApiKey]
   * @param {(raw: any) => void} opts.onEvent  receives pre-sanitized events
   * @param {(state: string, extra?: object) => void} opts.onStatus
   */
  constructor({ username, signApiKey, onEvent, onStatus }) {
    this.username = username.replace(/^@/, '');
    this.signApiKey = signApiKey || undefined;
    this.onEvent = onEvent;
    this.onStatus = onStatus;
    this.retryMs = RETRY_MIN_MS;
    this.timer = null;
    this.stopped = false;
    this.seen = new Set();
    this.conn = null;
  }

  start() {
    this.#connect();
  }

  #isDuplicate(data) {
    const id = messageId(data);
    if (!id) return false;
    const key = String(id);
    if (this.seen.has(key)) return true;
    this.seen.add(key);
    if (this.seen.size > DEDUP_SIZE) this.seen.delete(this.seen.values().next().value);
    return false;
  }

  #createConnection() {
    const conn = new TikTokLiveConnection(this.username, {
      signApiKey: this.signApiKey,
      processInitialData: false, // don't replay old chat history on connect
      enableExtendedGiftInfo: false,
    });
    for (const [webcastEvent, type] of Object.entries(EVENT_MAP)) {
      conn.on(webcastEvent, (data) => {
        try {
          if (this.#isDuplicate(data)) return;
          const ev = normalizeTikTok(type, data);
          if (ev) this.onEvent(ev);
        } catch (err) {
          log.warn(`Lỗi xử lý sự kiện ${type}: ${err.message}`);
        }
      });
    }
    conn.on(WebcastEvent.ROOM_USER, (data) => {
      const viewers = Number(data?.total ?? data?.viewerCount ?? 0);
      if (viewers) this.onStatus('viewers', { viewers });
    });
    conn.on(WebcastEvent.STREAM_END, () => {
      log.warn('Phiên live đã kết thúc.');
      this.onStatus('stream_end');
      this.#scheduleRetry(OFFLINE_RETRY_MS);
    });
    conn.on(ControlEvent.DISCONNECTED, () => {
      if (this.stopped) return;
      log.warn('Mất kết nối TikTok.');
      this.onStatus('disconnected');
      this.#scheduleRetry();
    });
    conn.on(ControlEvent.ERROR, (err) => {
      // Payload is { info, exception }. Offline errors are reported by #connect().
      const ex = err?.exception ?? err;
      if (ex instanceof UserOfflineError) return;
      log.warn(`TikTok lỗi: ${err?.info ?? ''} ${ex?.message ?? ''}`.trim());
    });
    return conn;
  }

  async #connect() {
    if (this.stopped) return;
    this.#teardown();
    this.conn = this.#createConnection();
    log.info(`Đang kết nối TikTok @${this.username}...`);
    this.onStatus('connecting', { username: this.username });
    try {
      const state = await this.conn.connect();
      this.retryMs = RETRY_MIN_MS;
      const roomId = state?.roomId ?? '';
      log.info(`Đã kết nối live @${this.username} (room ${roomId})`);
      this.onStatus('connected', { username: this.username, roomId: String(roomId) });
    } catch (err) {
      if (err instanceof UserOfflineError || /offline|not live|isn't online/i.test(err?.message ?? '')) {
        log.warn(`@${this.username} chưa phát live. Thử lại sau ${OFFLINE_RETRY_MS / 1000}s.`);
        this.onStatus('offline', { username: this.username });
        this.#scheduleRetry(OFFLINE_RETRY_MS);
      } else {
        log.error(`Kết nối thất bại: ${err?.message ?? err}`);
        this.onStatus('error', { message: String(err?.message ?? err) });
        this.#scheduleRetry();
      }
    }
  }

  #scheduleRetry(ms) {
    if (this.stopped || this.timer) return;
    const delay = ms ?? this.retryMs;
    if (!ms) this.retryMs = Math.min(this.retryMs * 2, RETRY_MAX_MS);
    log.info(`Kết nối lại sau ${Math.round(delay / 1000)}s...`);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.#connect();
    }, delay);
  }

  #teardown() {
    if (!this.conn) return;
    const old = this.conn;
    this.conn = null;
    old.removeAllListeners?.();
    Promise.resolve()
      .then(() => old.disconnect?.())
      .catch(() => {});
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.#teardown();
  }
}
