// 10. ĐOÁN EMOJI – dùng chung lõi với Đoán chữ
import { makeGuessGame } from '/games/word.js';

export default makeGuessGame({
  title: '🤔 ĐOÁN EMOJI',
  dataUrl: '/data/emoji.json',
  mode: 'emoji',
  rules: ['Nhìn emoji, comment đáp án (không cần dấu)', 'Đoán đúng càng sớm càng nhiều điểm', '❤️ 100 tim = lật 1 chữ · 🎁 Quà = lật 1 chữ', 'Chữ cái đầu mỗi từ đã được mở sẵn'],
  guide: [{ e: '💬', k: 'Comment', v: 'Đoán đáp án' }, { e: '⚡', k: 'Đoán càng sớm', v: 'Càng nhiều điểm' }, { e: '❤️', k: '100 tim', v: 'Lật 1 chữ' }, { e: '🎁', k: 'Quà', v: 'Lật 1 chữ' }],
  atmos: { motes: { kind: 'sparkle', n: 22, a: 0.45 }, grade: { top: '#fff0c8', bottom: '#1a1050', a: 0.22 } },
});
