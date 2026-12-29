// Kết nối TikTok LIVE qua thư viện cộng đồng tiktok-live-connector (không chính thức).
// Chuyển các message gốc về dạng "raw" rồi đẩy qua onRaw().
import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';

const pickUrl = (img) => (img && Array.isArray(img.urlList) && img.urlList[0]) || '';

function userOf(u) {
  if (!u) return { id: 'anon', name: 'Ẩn danh', avatar: '' };
  return {
    id: u.uniqueId || u.displayId || u.id || u.userId || 'anon',
    name: u.nickname || u.uniqueId || u.displayId || 'Ẩn danh',
    avatar: pickUrl(u.avatarThumb) || pickUrl(u.avatarMedium) || u.profilePictureUrl || '',
  };
}

// Lỗi gốc -> câu dễ hiểu + thời gian chờ tối thiểu trước khi thử lại (giây)
export function explainError(e) {
  const m = String(e?.message || e);
  if (/DEVICE_BLOCKED/i.test(m)) return { kind: 'blocked', wait: 60, text: 'TikTok tạm chặn vì kết nối quá nhiều lần (DEVICE_BLOCKED)' };
  if (/isn't online|not online|offline/i.test(m)) return { kind: 'offline', wait: 30, text: 'Tài khoản chưa LIVE' };
  if (/rate.?limit|too many|\b429\b/i.test(m)) return { kind: 'blocked', wait: 60, text: 'Kết nối quá nhiều lần, đang bị giới hạn' };
  return { kind: 'other', wait: 15, text: m };
}
const MAX_WAIT = 300;

export class TikTokBridge {
  constructor(onRaw, onStatus, makeConn = (u, o) => new TikTokLiveConnection(u, o)) {
    this.makeConn = makeConn;
    this.fails = 0; // số lần hỏng liên tiếp -> chờ lâu dần, không gọi TikTok dồn dập
    this.connecting = null;
    this.blockedUntil = 0;
    this.onRaw = onRaw;
    this.onStatus = onStatus;
    this.conn = null;
    this.state = { connected: false, username: '', error: '', roomId: '' };
    this.retryTimer = null;
    this.wantConnected = false;
  }

  status(patch) {
    Object.assign(this.state, patch);
    this.onStatus({ ...this.state });
  }

  // Bấm "Kết nối" khi đang nối/đã nối đúng tài khoản thì không mở thêm kết nối mới
  connect(username, signApiKey, auto = false) {
    username = String(username || '').replace(/^@/, '').trim();
    if (!username) return Promise.reject(new Error('Thiếu username TikTok'));
    const same = this.lastArgs?.[0] === username;
    if (same && this.connecting) return this.connecting;
    if (same && this.conn && this.state.connected) return Promise.resolve();
    const left = Math.ceil((this.blockedUntil - Date.now()) / 1000);
    if (!auto && left > 0) return Promise.reject(new Error(`TikTok đang tạm chặn, app sẽ tự nối lại sau ${left} giây. Đừng bấm liên tục.`));
    const p = this.open(username, signApiKey).finally(() => { if (this.connecting === p) this.connecting = null; });
    this.connecting = p;
    return p;
  }

  async open(username, signApiKey) {
    this.disconnect(false);
    this.wantConnected = true;
    this.lastArgs = [username, signApiKey];
    const opts = { processInitialData: false, enableExtendedGiftInfo: true };
    if (signApiKey) opts.signApiKey = signApiKey;
    const conn = this.makeConn(username, opts);
    this.conn = conn;
    this.status({ username, error: '', connected: false });

    this.wire(conn);
    conn.on('disconnected', () => {
      if (this.conn !== conn) return;
      const wasUp = this.state.connected;
      this.status({ connected: false });
      if (wasUp) this.scheduleRetry(15); // đang nối dở mà hỏng thì nhánh catch bên dưới lo
    });
    conn.on('error', (e) => { if (this.conn === conn) this.status({ error: String(e?.message || e) }); });

    try {
      const st = await conn.connect();
      if (this.conn !== conn) return;
      this.status({ connected: true, roomId: st?.roomId || '', error: '' });
      this.blockedUntil = 0;
      clearTimeout(this.stableTimer);
      this.stableTimer = setTimeout(() => { this.fails = 0; }, 60000); // nối ổn định 1 phút mới tính lại từ đầu
      this.stableTimer.unref?.();
    } catch (e) {
      if (this.conn !== conn) return; // đã bị ngắt / thay bằng kết nối khác
      const x = explainError(e);
      const wait = this.scheduleRetry(x.wait);
      if (x.kind === 'blocked') this.blockedUntil = Date.now() + wait * 1000;
      this.status({ connected: false, error: `${x.text}. Tự thử lại sau ${wait} giây` });
      throw new Error(this.state.error);
    }
  }

  // Gắn bộ chuyển đổi message TikTok -> sự kiện raw (tách riêng để test được)
  wire(conn) {
    conn.on(WebcastEvent.CHAT, (d) => this.onRaw({ type: 'comment', source: 'tiktok', user: userOf(d.user), text: d.content || d.comment }));
    conn.on(WebcastEvent.LIKE, (d) => this.onRaw({ type: 'like', source: 'tiktok', user: userOf(d.user), count: d.count || d.likeCount || 1 }));
    conn.on(WebcastEvent.FOLLOW, (d) => this.onRaw({ type: 'follow', source: 'tiktok', user: userOf(d.user) }));
    conn.on(WebcastEvent.SHARE, (d) => this.onRaw({ type: 'share', source: 'tiktok', user: userOf(d.user) }));
    conn.on(WebcastEvent.MEMBER, (d) => this.onRaw({ type: 'join', source: 'tiktok', user: userOf(d.user) }));
    conn.on(WebcastEvent.GIFT, (d) => {
      const g = d.gift || d.giftDetails || {};
      const comboable = g.type === 1 || d.giftType === 1;
      // Quà dạng combo: chỉ tính khi combo kết thúc để không đếm trùng
      if (comboable && !d.repeatEnd) return;
      this.onRaw({
        type: 'gift',
        source: 'tiktok',
        user: userOf(d.user),
        count: d.repeatCount || d.comboCount || 1,
        gift: {
          name: g.name || g.giftName || d.giftName || 'Quà',
          coins: g.diamondCount || d.diamondCount || 1,
          icon: pickUrl(g.image) || pickUrl(g.icon) || '',
        },
      });
    });
  }

  scheduleRetry(base) {
    if (!this.wantConnected) return 0;
    clearTimeout(this.retryTimer);
    clearTimeout(this.stableTimer);
    const wait = Math.min(MAX_WAIT, base * 2 ** Math.min(this.fails++, 5));
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.wantConnected) this.connect(...this.lastArgs, true).catch(() => {});
    }, wait * 1000);
    return wait;
  }

  disconnect(userInitiated = true) {
    if (userInitiated) { this.wantConnected = false; this.connecting = null; this.fails = 0; }
    clearTimeout(this.retryTimer);
    clearTimeout(this.stableTimer);
    this.retryTimer = null;
    if (this.conn) {
      const old = this.conn;
      this.conn = null; // đặt null trước để sự kiện muộn của kết nối cũ bị bỏ qua
      old.removeAllListeners?.();
      old.on?.('error', () => {}); // EventEmitter không có người nghe 'error' sẽ làm sập server
      try { Promise.resolve(old.disconnect()).catch(() => {}); } catch { /* ignore */ }
    }
    this.status({ connected: false });
  }
}
