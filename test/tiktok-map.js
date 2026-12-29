// Kiểm tra chuyển đổi message TikTok (giả) -> sự kiện, không cần mạng.
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import { WebcastEvent } from 'tiktok-live-connector';
import { TikTokBridge } from '../server/tiktok.js';

const got = [];
const b = new TikTokBridge((r) => got.push(r), () => {});
const conn = new EventEmitter();
b.wire(conn);
const user = { uniqueId: 'lan99', nickname: 'Lan 🌸', avatarThumb: { urlList: ['https://example.com/a.jpg'] } };
conn.emit(WebcastEvent.CHAT, { user, content: 'xin chào' });
conn.emit(WebcastEvent.LIKE, { user, count: 15 });
conn.emit(WebcastEvent.FOLLOW, { user });
conn.emit(WebcastEvent.SHARE, { user });
// quà combo: chưa kết thúc combo -> bỏ qua; kết thúc -> tính repeatCount
conn.emit(WebcastEvent.GIFT, { user, repeatCount: 3, repeatEnd: 0, gift: { name: 'Rose', diamondCount: 1, type: 1 } });
conn.emit(WebcastEvent.GIFT, { user, repeatCount: 7, repeatEnd: 1, gift: { name: 'Rose', diamondCount: 1, type: 1 } });
// quà không combo
conn.emit(WebcastEvent.GIFT, { user, repeatCount: 1, repeatEnd: 0, gift: { name: 'Lion', diamondCount: 29999, type: 2 } });
assert.deepEqual(got.map((g) => g.type), ['comment', 'like', 'follow', 'share', 'gift', 'gift']);
assert.equal(got[0].text, 'xin chào');
assert.equal(got[0].user.id, 'lan99');
assert.equal(got[0].user.avatar, 'https://example.com/a.jpg');
assert.equal(got[1].count, 15);
assert.equal(got[4].count, 7);
assert.equal(got[4].gift.coins, 1);
assert.equal(got[5].gift.coins, 29999);
console.log('✔ Chuyển đổi message TikTok -> sự kiện: 6/6 đúng (combo chỉ tính 1 lần khi kết thúc)');

// ---- nối lại: không gọi TikTok dồn dập (kết nối giả, đồng hồ giả) ----
import { mock } from 'node:test';
mock.timers.enable({ apis: ['setTimeout', 'Date'] });
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
let calls = 0; let fail = 'Error connecting to WebSocket with message: DEVICE_BLOCKED'; let last;
const mk = () => { last = new EventEmitter(); last.disconnect = async () => {}; last.connect = async () => { calls++; if (fail) throw new Error(fail); return { roomId: '1' }; }; return last; };
const r = new TikTokBridge(() => {}, () => {}, mk);
await assert.rejects(r.connect('a'), /tạm chặn/);
await assert.rejects(r.connect('a'), /Đừng bấm liên tục/);
assert.equal(calls, 1); // bấm lại khi đang bị chặn -> không gọi thêm
mock.timers.tick(59000); await flush(); assert.equal(calls, 1);
mock.timers.tick(1000); await flush(); assert.equal(calls, 2); // chờ 60 giây
mock.timers.tick(119000); await flush(); assert.equal(calls, 2);
fail = ''; mock.timers.tick(1000); await flush(); assert.equal(calls, 3); // rồi 120 giây
assert.equal(r.state.connected, true);
await r.connect('a'); assert.equal(calls, 3); // đã nối rồi -> bấm nữa không mở kết nối mới
mock.timers.tick(61000); last.emit('disconnected'); // rớt mạng sau khi ổn định -> nối lại sau 15 giây
mock.timers.tick(15000); await flush(); assert.equal(calls, 4); assert.equal(r.state.connected, true);
r.disconnect(); mock.timers.tick(600000); await flush(); assert.equal(calls, 4); // bấm Ngắt -> không tự nối lại
await Promise.all([r.connect('a'), r.connect('a')]); assert.equal(calls, 5); // bấm đúp -> 1 kết nối
r.disconnect();
mock.timers.reset();
console.log('✔ Nối lại TikTok: chờ tăng dần, không mở trùng kết nối');
