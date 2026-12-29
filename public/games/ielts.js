// 19. ĐỐ VUI IELTS: từ vựng, đồng nghĩa, điền từ, ngữ pháp, cụm từ và LUYỆN NGHE bằng giọng Anh–Anh. Khung chơi dùng chung với games/quiz.js
import { makeQuiz, KINDS } from '/games/quiz.js';
import { pickQuestion } from '/data/quiz-bank.js';
import { buildIelts, listenNumber } from '/data/ielts-bank.js';

const LISTEN = 'ielts-listen'; const STUDY = 'ielts-study';
const parts = (say) => say.map(([lang, text, slow]) => ({ text, lang: lang === 'en' ? 'en' : undefined, slow: !!slow }));

export default () => makeQuiz({
  seenKey: 'ielts_seen',
  title: '🎓 ĐỐ VUI IELTS',
  revealTime: 11, // đủ để đọc từ + nghĩa + câu ví dụ
  champTime: 14,
  colors: ['#06203a', '#0d3a5c', '#12406e', '#081a30'],
  kinds: {
    normal: { ...KINDS.normal, time: 18 }, speed: { ...KINDS.speed, time: 11 },
    gold: { ...KINDS.gold, time: 18 }, final: { ...KINDS.final, time: 20 },
  },
  icons: { 'Từ vựng': '📘', 'Chọn từ': '🔎', 'Đồng nghĩa': '🔁', 'Điền từ': '✏️', 'Luyện nghe': '🎧', 'Cụm từ': '💬', 'Ngữ pháp': '🧩', Collocation: '🧲', 'Dễ nhầm': '🤔', 'Từ loại': '🔤', 'Từ nối': '🔗', 'Về kỳ thi': '🎓' },
  rules: ['Comment A, B, C, D (hoặc 1-4) để trả lời', '🎧 Câu luyện nghe được đọc 2 lần bằng giọng Anh', 'Đúng nhanh nhất +3 · top 5 +2 · còn lại +1', '⚡ Câu tốc độ ×2 · 💎 Câu vàng ×3 · 👑 Câu quyết định ×4', '📒 Hết 10 câu có sổ từ vừa học để chụp lại', '🌹 Quà nhỏ = loại bớt 1 đáp án sai', '🍩 Quà lớn = NHÂN ĐÔI điểm câu tiếp theo của bạn'],
  guide: [{ e: '💬', k: 'Comment', v: 'A · B · C · D' }, { e: '🎧', k: 'Câu nghe', v: 'Đọc 2 lần' }, { e: '🔥', k: 'Đúng 3 câu liền', v: 'Thưởng thêm' }, { e: '🌹', k: 'Quà nhỏ', v: 'Bỏ 1 đáp án sai' }, { e: '🍩', k: 'Quà lớn', v: 'Nhân đôi điểm' }],
  async load() {
    let hand = [];
    try { hand = await (await fetch('/data/ielts.json')).json(); } catch { /* vẫn còn câu sinh từ bảng từ vựng */ }
    return buildIelts(hand);
  },
  // mỗi vòng có 2 câu luyện nghe (câu 2 và câu 6), xen giữa nghe từ và nghe số/giờ/đánh vần
  choose(E, i, { bank, seen, recent, level }) {
    const listen = (i === 1 || i === 5) && E.tts.canEnglish();
    return pickQuestion(bank.filter((b) => !!b.listen === listen), seen, recent, level, { gen: listen ? listenNumber : null, genRate: 0.4 });
  },
  ask(E, q, ready) {
    E.tts.drop(STUDY);
    E.tts.sayParts(parts(q.say), { priority: !!q.listen, onStart: ready, tag: LISTEN });
  },
  again(E, q) { E.tts.sayParts(parts(q.say), { priority: true, tag: LISTEN }); },
  tell(E, q, letter, first, hot) {
    E.tts.drop(LISTEN);
    const c = q.card || {}; const vn = q.cat === 'Về kỳ thi';
    const win = `${first ? ` Nhanh nhất là ${first.user.name}.` : ''}${hot ? ` ${hot.user.name} đúng ${hot.st} câu liên tiếp rồi!` : ''}`;
    E.tts.sayParts([
      { text: vn ? `Đáp án ${letter}, ${q.a[q.c]}.` : `Đáp án ${letter}.` },
      ...(vn ? [] : [{ text: c.w || (c.ex ? '' : q.a[q.c]), lang: 'en', slow: true }, { text: c.vi || '' }, { text: c.ex || '', lang: 'en' }]),
      { text: win, mood: 'hype' },
    ], { tag: STUDY });
  },
});
