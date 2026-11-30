const time = () => new Date().toTimeString().slice(0, 8);

let quiet = false;

export const log = {
  setQuiet(q) {
    quiet = q;
  },
  info: (...a) => console.log(`[${time()}]`, ...a),
  warn: (...a) => console.warn(`[${time()}] ⚠`, ...a),
  error: (...a) => console.error(`[${time()}] ✖`, ...a),
  event(ev) {
    if (quiet) return;
    const who = ev.user?.name ?? '?';
    let detail = '';
    if (ev.type === 'comment') detail = `: ${ev.comment.text}`;
    else if (ev.type === 'gift') detail = ` ${ev.gift.count}x ${ev.gift.name} (${ev.gift.totalCoins} xu)`;
    else if (ev.type === 'like') detail = ` +${ev.like.count}`;
    console.log(`[${time()}] ${ev.type.padEnd(7)} ${who}${detail}`);
  },
};
