// Map raw tiktok-live-connector v2 (proto v3) messages to the pre-sanitized
// event shape consumed by finalizeEvent(). Field names are read defensively
// because the library is unofficial and TikTok changes its schema often.

function pickUser(u) {
  if (!u) return null;
  const id = u.id ?? u.userId ?? '';
  const handle = u.displayId ?? u.uniqueId ?? '';
  const name = u.nickname || handle;
  const pic = u.avatarThumb ?? u.avatarMedium ?? u.profilePicture;
  const avatar = pic?.urlList?.[0] ?? pic?.url?.[0] ?? pic?.urls?.[0] ?? '';
  return { id: String(id || handle), name, handle, avatar };
}

/** Gift streak handling: returns true when the gift should be emitted now. */
export function isGiftFinal(data) {
  const giftType = data.gift?.type ?? data.giftDetails?.giftType;
  // Streakable gifts (type 1) fire repeatedly while the combo runs; only the
  // final message (repeatEnd) carries the definitive repeatCount.
  if (giftType === 1) return Boolean(data.repeatEnd);
  return true;
}

/**
 * @param {'comment'|'gift'|'like'|'follow'|'share'|'join'} type
 * @param {any} data raw connector payload
 * @returns pre-sanitized event or null to drop
 */
export function normalizeTikTok(type, data) {
  const user = pickUser(data?.user);
  if (!user) return null;
  switch (type) {
    case 'comment':
      return { type, user, comment: { text: data.comment ?? data.content ?? '' } };
    case 'gift': {
      if (!isGiftFinal(data)) return null;
      const g = data.gift ?? {};
      const d = data.giftDetails ?? {};
      return {
        type,
        user,
        gift: {
          id: String(data.giftId ?? g.id ?? ''),
          name: g.name ?? d.giftName ?? '',
          coins: g.diamondCount ?? d.diamondCount ?? 0,
          count: data.repeatCount || data.comboCount || 1,
        },
      };
    }
    case 'like':
      return { type, user, like: { count: data.likeCount ?? 1, total: data.totalLikeCount ?? 0 } };
    case 'follow':
    case 'share':
    case 'join':
      return { type, user };
    default:
      return null;
  }
}

export function messageId(data) {
  return data?.common?.msgId ?? data?.msgId ?? null;
}
