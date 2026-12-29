// Chuẩn hoá mọi sự kiện (TikTok thật, giả lập, demo) về một dạng duy nhất:
// { id, type, source, ts, user:{id,name,avatar}, count, text?, gift?:{name,coins,tier,icon}, power }
// type: like | comment | follow | share | gift | join

let seq = 0;

export function tierOf(coins, tiers) {
  let t = 1;
  for (const row of tiers) if (coins >= row.minCoins) t = row.tier;
  return t;
}

export function makeModerator(cfg) {
  const words = (cfg.bannedWords || []).map((w) => w.toLowerCase());
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Match whole words only (so "vl" does not mask "vlog")
  const re = words.length
    ? new RegExp(`(^|[^\\p{L}\\p{N}])(${words.map(esc).join('|')})(?=$|[^\\p{L}\\p{N}])`, 'giu')
    : null;
  return function clean(text) {
    if (!text) return '';
    let t = String(text).replace(/[\u0000-\u001f]/g, ' ').trim();
    if (t.length > (cfg.maxCommentLength || 80)) t = t.slice(0, cfg.maxCommentLength || 80) + '…';
    // link / tên miền: không hiển thị, không đọc (tránh spam và quảng cáo trên live)
    t = t.replace(/(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|vn|xyz|io|me|link|shop|top|club)\b\S*/gi, '[link]');
    if (re) t = t.replace(re, (_m, pre) => pre + (cfg.mask || '***'));
    return t;
  };
}
// Chuỗi đã bị che từ xấu hoặc link -> MC không đọc to, game không đưa lên chỗ nổi bật
export function isUnsafe(text, cfg = {}) { const s = String(text || ''); return s.includes(cfg.mask || '***') || s.includes('[link]'); }

export function normalize(raw, cfg, clean) {
  const user = raw.user || {};
  const ev = {
    id: `${Date.now().toString(36)}-${(seq++).toString(36)}`,
    type: raw.type,
    source: raw.source || 'sim',
    ts: Date.now(),
    user: {
      id: String(user.id || user.name || 'anon'),
      name: clean(user.name || 'Ẩn danh').slice(0, 24) || 'Ẩn danh',
      avatar: user.avatar || '',
    },
    count: Math.max(1, Math.floor(Number(raw.count) || 1)),
  };
  if (isUnsafe(ev.user.name, cfg.moderation)) ev.user.unsafe = true;
  if (raw.type === 'comment') { ev.text = clean(raw.text || ''); if (isUnsafe(ev.text, cfg.moderation)) ev.unsafe = true; }
  if (raw.type === 'gift') {
    const coins = Math.max(1, Math.floor(Number(raw.gift?.coins) || 1));
    ev.gift = {
      name: raw.gift?.name || 'Quà',
      coins,
      tier: tierOf(coins, cfg.tiers),
      icon: raw.gift?.icon || '',
    };
  }
  // "power" = sức mạnh quy đổi chung để game dùng
  ev.power =
    raw.type === 'gift' ? ev.gift.coins * ev.count
      : raw.type === 'like' ? ev.count * 0.1
        : raw.type === 'follow' ? 2
          : raw.type === 'share' ? 3
            : raw.type === 'comment' ? 0.2 : 0;
  return ev;
}

// Danh mục quà dùng cho giả lập/demo (giá xu tham khảo)
export const GIFT_CATALOG = [
  { name: 'Hoa hồng', coins: 1, icon: '🌹' },
  { name: 'TikTok', coins: 1, icon: '🎵' },
  { name: 'Kem', coins: 1, icon: '🍦' },
  { name: 'Tim ngón tay', coins: 5, icon: '🫰' },
  { name: 'Nước hoa', coins: 20, icon: '🧴' },
  { name: 'Donut', coins: 30, icon: '🍩' },
  { name: 'Mũ', coins: 99, icon: '🧢' },
  { name: 'Ngân hà', coins: 1000, icon: '🌌' },
  { name: 'Sư tử', coins: 29999, icon: '🦁' },
];
