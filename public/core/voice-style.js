// Phong cách giọng đọc theo từng game. Sửa ở đây để đổi cách nói của một game.
// say: [tốc độ, cao độ] khi nói thường · hype: khi hò reo · pace: nhân với mc.talkEvery (lớn = nói thưa hơn)
import { GAME_MOOD } from '/core/music.js';

const STYLES = {
  calm: { say: [0.96, 1.0], hype: [1.02, 1.06], pace: 1.4 },     // êm, chậm rãi
  happy: { say: [1.08, 1.12], hype: [1.14, 1.22], pace: 1 },     // tươi, nhí nhảnh
  epic: { say: [1.14, 1.08], hype: [1.24, 1.2], pace: 0.8 },     // bình luận viên thể thao, dồn dập
  curious: { say: [1.03, 1.06], hype: [1.1, 1.14], pace: 1.1 },  // người dẫn đố vui, rõ chữ
};
// tinh chỉnh riêng
const OVERRIDES = {
  lantern: { say: [0.9, 0.98], hype: [0.97, 1.03], pace: 1.6 },  // nhẹ nhàng, trang trọng để đọc lời chúc
  school: { say: [1.0, 1.08], hype: [1.08, 1.16], pace: 1.3 }, // thầy cô vui vẻ nhưng rõ chữ, nói thưa để nhường bài học
  story: { say: [0.95, 0.96], hype: [1.04, 1.04], pace: 1.3 },   // người kể chuyện
  boss: { say: [1.1, 0.94], hype: [1.2, 1.06], pace: 0.8 },      // trầm, kịch tính
  pet: { say: [1.04, 1.18], hype: [1.1, 1.26], pace: 1.1 },      // dễ thương
};
export function voiceStyle(id) {
  const mood = GAME_MOOD[id] || 'happy';
  return { mood, ...STYLES[mood], ...(OVERRIDES[id] || {}) };
}
