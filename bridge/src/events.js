// Canonical event format sent to Unity (see CLAUDE.md):
// { type, user: { id, name, handle, avatar }, ts, seq, source, ...payload }
//   comment: { comment: { text } }
//   gift:    { gift: { id, name, coins, count, totalCoins } }   coins = per unit
//   like:    { like: { count, total } }
//   follow | share | join: no payload
// Non-gameplay messages: { type: "hello" | "status", ... } – Unity may ignore them.

export const EVENT_TYPES = ['comment', 'gift', 'like', 'follow', 'share', 'join'];

const MAX_NAME_CHARS = 24;
const MAX_COMMENT_CHARS = 150;

let seq = 0;

/** Remove control/zero-width/bidi characters, collapse spaces, cap length. */
export function cleanString(s, max) {
  if (typeof s !== 'string') return '';
  const cleaned = s
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim();
  const chars = [...cleaned];
  return chars.length > max ? chars.slice(0, max).join('') : cleaned;
}

function toInt(v, def = 0, min = 0, max = 1_000_000) {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

/**
 * Validate + sanitize an event (from TikTok, simulator or injection).
 * Returns the final event or null if invalid. Applies the profanity filter.
 */
export function finalizeEvent(raw, { filter, source }) {
  if (!raw || !EVENT_TYPES.includes(raw.type)) return null;
  const u = raw.user ?? {};
  const id = cleanString(String(u.id ?? ''), 64);
  if (!id) return null;

  const handle = cleanString(u.handle ?? '', 32);
  let name = cleanString(u.name ?? '', MAX_NAME_CHARS) || handle || `user${id.slice(-4)}`;
  let nameFiltered = false;
  if (filter && (!filter.isClean(name) || (handle && !filter.isClean(handle)))) {
    name = `Lính #${id.slice(-4)}`;
    nameFiltered = true;
  }

  const avatar = typeof u.avatar === 'string' && /^https:\/\//.test(u.avatar) ? u.avatar : '';

  const ev = {
    type: raw.type,
    user: { id, name, handle: nameFiltered ? '' : handle, avatar },
    ts: Math.floor(Date.now() / 1000),
    seq: ++seq,
    source,
  };
  if (nameFiltered) ev.user.filtered = true;

  switch (raw.type) {
    case 'comment': {
      const text = cleanString(raw.comment?.text ?? '', MAX_COMMENT_CHARS);
      if (!text) return null;
      const c = filter ? filter.clean(text) : { text, flagged: false };
      ev.comment = { text: c.text };
      if (c.flagged) ev.comment.filtered = true;
      break;
    }
    case 'gift': {
      const coins = toInt(raw.gift?.coins, 0, 0, 100_000);
      const count = toInt(raw.gift?.count, 1, 1, 10_000);
      ev.gift = {
        id: cleanString(String(raw.gift?.id ?? ''), 32),
        name: cleanString(raw.gift?.name ?? '', 40) || 'Gift',
        coins,
        count,
        totalCoins: coins * count,
      };
      break;
    }
    case 'like': {
      ev.like = {
        count: toInt(raw.like?.count, 1, 1, 10_000),
        total: toInt(raw.like?.total, 0, 0, 1_000_000_000),
      };
      break;
    }
    default:
      break;
  }
  return ev;
}
