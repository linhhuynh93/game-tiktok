import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ProfanityFilter } from '../src/profanity.js';
import { finalizeEvent, cleanString } from '../src/events.js';
import { normalizeTikTok } from '../src/tiktok-normalize.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const filter = ProfanityFilter.fromFile(path.join(ROOT, 'config', 'banned-words.txt'));

test('profanity: catches Vietnamese with and without diacritics', () => {
  assert.equal(filter.isClean('địt mẹ mày'), false);
  assert.equal(filter.isClean('dcm tay to'), false);
  assert.equal(filter.isClean('d.i.t.m.e'), false);
  assert.equal(filter.isClean('F u c k'), false);
  assert.equal(filter.isClean('fuuuck'), true); // known limitation, documented
});

test('profanity: spelled-out words caught, innocent squashes not', () => {
  assert.equal(filter.isClean('đ.m'), false);
  assert.equal(filter.isClean('v c l'), false);
  assert.equal(filter.isClean('đủ mấy người'), true);
  assert.equal(filter.isClean('Dư Mai'), true);
  assert.equal(filter.isClean('cái lớn quá'), true);
});

test('profanity: does not flag normal Vietnamese words', () => {
  for (const ok of ['lâu đài lớn quá', 'các bạn ơi', 'mày hả bưởi', 'đi đâu đó', 'đít', 'Lan_99', 'Hùng_vn']) {
    assert.equal(filter.isClean(ok), true, ok);
  }
});

test('profanity: masks only bad tokens in comments', () => {
  assert.deepEqual(filter.clean('dcm tay to quá'), { text: '*** tay to quá', flagged: true });
});

test('cleanString strips control/zero-width chars and caps length', () => {
  assert.equal(cleanString('A​B‮ C\n\nD', 50), 'AB C D');
  assert.equal([...cleanString('😀'.repeat(30), 24)].length, 24);
});

test('finalizeEvent: gift fields and totals', () => {
  const ev = finalizeEvent(
    { type: 'gift', user: { id: '123', name: 'Lan_99' }, gift: { name: 'Rose', coins: 1, count: 5 } },
    { filter, source: 'test' },
  );
  assert.equal(ev.type, 'gift');
  assert.equal(ev.user.name, 'Lan_99');
  assert.deepEqual(ev.gift, { id: '', name: 'Rose', coins: 1, count: 5, totalCoins: 5 });
  assert.equal(typeof ev.ts, 'number');
});

test('finalizeEvent: rude name replaced, rude comment masked', () => {
  const ev = finalizeEvent(
    { type: 'comment', user: { id: '98765', name: 'thằng dcm' }, comment: { text: 'vcl luôn' } },
    { filter, source: 'test' },
  );
  assert.equal(ev.user.name, 'Lính #8765');
  assert.equal(ev.user.filtered, true);
  assert.equal(ev.comment.text, '*** luôn');
});

test('finalizeEvent: rejects unknown type / missing id / non-https avatar', () => {
  assert.equal(finalizeEvent({ type: 'hack', user: { id: '1' } }, { filter }), null);
  assert.equal(finalizeEvent({ type: 'join', user: {} }, { filter }), null);
  const ev = finalizeEvent({ type: 'join', user: { id: '1', avatar: 'javascript:x' } }, { filter });
  assert.equal(ev.user.avatar, '');
});

test('normalizeTikTok: gift streak only emitted at repeatEnd', () => {
  const base = {
    user: { id: '42', displayId: 'lan99', nickname: 'Lan_99', avatarThumb: { urlList: ['https://x/a.jpg'] } },
    giftId: '5655',
    gift: { name: 'Rose', diamondCount: 1, type: 1 },
    repeatCount: 3,
  };
  assert.equal(normalizeTikTok('gift', { ...base, repeatEnd: 0 }), null);
  const ev = normalizeTikTok('gift', { ...base, repeatEnd: 1 });
  assert.deepEqual(ev.gift, { id: '5655', name: 'Rose', coins: 1, count: 3 });
  assert.deepEqual(ev.user, { id: '42', name: 'Lan_99', handle: 'lan99', avatar: 'https://x/a.jpg' });
  // non-streakable gift emits immediately
  const big = normalizeTikTok('gift', { ...base, gift: { name: 'Lion', diamondCount: 29999, type: 2 }, repeatCount: 1 });
  assert.equal(big.gift.coins, 29999);
});

test('normalizeTikTok: chat and like', () => {
  const user = { id: '7', displayId: 'h', nickname: 'Hùng' };
  assert.equal(normalizeTikTok('comment', { user, comment: 'join' }).comment.text, 'join');
  assert.deepEqual(normalizeTikTok('like', { user, likeCount: 15, totalLikeCount: 900 }).like, { count: 15, total: 900 });
  assert.equal(normalizeTikTok('join', {}), null);
});
