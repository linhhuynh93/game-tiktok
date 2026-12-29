// MC ảo bình luận game bằng giọng nói: chào người mới, hò reo khi có quà lớn, bình luận khoảnh khắc
// lớn (banner của game), rủ người xem tham gia theo đúng "cách tham gia" của game, và trò chuyện / đáp
// comment bằng AI (Claude, qua /api/ai/mc). AI lỗi hoặc tắt -> dùng câu soạn sẵn, không bao giờ im lặng hẳn.
// Phụ đề câu đang nói hiện trong thanh "cách tham gia" để người xem tắt tiếng vẫn đọc được.

import { voiceStyle } from '/core/voice-style.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const strip = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
// bỏ emoji / ký hiệu để giọng máy đọc trơn tru
export const speakable = (s) => String(s || '').replace(/[\p{Extended_Pictographic}‍️⃣]/gu, '').replace(/×\s?(\d)/g, 'nhân $1').replace(/[·•|]/g, ',').replace(/\s+/g, ' ').trim();
const fill = (tpl, o) => tpl.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');

const L = {
  welcome: ['Chào {n} mới vào phòng, vào chơi cùng cả nhà nhé!', 'Ồ, {n} tới rồi kìa, chào mừng bạn!', '{n} ơi, comment một câu để tham gia luôn nha!', 'Hoan nghênh {n}, đến đúng lúc đang vui đó!'],
  welcomeMany: ['Chào {n} và mọi người vừa vào phòng nha!', 'Phòng đông dần rồi, chào {n} cùng các bạn mới nha!'],
  gift3: ['Trời ơi, {n} chơi lớn quá, tặng hẳn {g}!', 'Quá đẳng cấp, cảm ơn {n} nhiều nha!', '{n} vừa làm cả sân khấu bùng nổ luôn!', 'Một tràng pháo tay cho {n} nào cả nhà!'],
  gift4: ['Siêu phẩm! Cảm ơn {n} đã tặng {g}, cả phòng vỗ tay nào!', 'Cảm ơn {n} rất nhiều, màn hình bùng nổ luôn rồi!', 'Bùng nổ! Cảm ơn {n} đã đồng hành cùng buổi live hôm nay!'],
  combo: ['Cảm ơn {n} đã ủng hộ nhiệt tình nha!', '{n} nhiệt tình quá, cảm ơn bạn nhiều!'],
  leader: ['Cảm ơn {n} đã ủng hộ buổi live nhiều nhất hôm nay!', 'Gửi lời cảm ơn đặc biệt tới {n}, người đồng hành nhiệt tình nhất nha!'],
  goal: ['Còn {r} tim nữa là cán mốc {g} tim, cả nhà thả tim thật mạnh nào!', 'Chỉ cần thêm {r} tim thôi, mình cùng chạm mốc {g} tim nhé!'],
  cta: ['Muốn {v} thì {k} nhé cả nhà!', '{K} là được {v} đó, thử ngay nào!', 'Mẹo nhỏ cho người mới: {k} sẽ được {v}!', 'Nhắc lại luật chơi nè: {k} thì được {v}!'],
  ctaGift: ['Luật chơi nè: {k} thì được {v}.', 'Cho bạn nào mới vào: {k} sẽ được {v} nha.'],
  quiet: ['Phòng hơi yên ắng nha, comment một câu cho vui nào!', 'Ai đang xem thì thả tim cho MC biết với!', 'Mọi người ơi, comment để vào chơi cùng nhé, hoàn toàn miễn phí!'],
  // bình luận không khí, chọn theo tâm trạng của game (core/voice-style.js)
  hype: {
    epic: ['Không khí đang nóng dần lên rồi đây!', 'Hay quá, chưa biết bên nào hơn đâu nha!', 'Cả nhà ơi, tiếp sức thật mạnh nào!'],
    happy: ['Vui quá cả nhà ơi, chơi tiếp nào!', 'Hồi hộp ghê, lượt sau sẽ ra sao đây!', 'Cười xỉu với mọi người luôn á!'],
    calm: ['Mình cùng thư giãn một chút nha cả nhà.', 'Khung cảnh yên bình ghê, ngồi lại ngắm cùng mình nha.', 'Cứ thong thả thôi, chúc mọi người một ngày nhẹ nhàng.'],
    curious: ['Mọi người nghĩ sao, cho mình biết với nào!', 'Ai có câu trả lời rồi thì đừng giữ một mình nha!', 'Cứ từ từ suy nghĩ, không vội đâu!'],
  },
  // tiếng cảm thán trước khoảnh khắc lớn
  bannerCalm: ['Cả nhà ơi,', 'Tuyệt quá,', 'Đẹp ghê,'],
  // giữ chân người xem: mời ở lại, trò chuyện, follow. Không hứa quà, không doạ, không nài tặng quà.
  stay: ['Bạn nào mới vào thì ở lại chơi với cả nhà một lát nha, vui lắm đó!', 'Cả nhà đang xem từ tỉnh nào vậy, comment cho mình biết với!', 'Hôm nay của mọi người thế nào, kể mình nghe với nào!', 'Rủ thêm một người bạn vào xem cùng cho vui nào cả nhà!', 'Cảm ơn mọi người đã ở lại với buổi live, có cả nhà là vui rồi!', 'Bạn nào xem im lặng nãy giờ thì gửi một chữ chào cho mình biết nha!', 'Vừa làm việc vừa mở live nghe cho đỡ buồn cũng được nha cả nhà!'],
  banner: ['Ồ!', 'Tuyệt vời!', 'Wow!', 'Quá đỉnh!', 'Cả nhà ơi!'],
};

// Câu gợi tò mò riêng từng game, đúng với luật và diễn biến thật của game đó
const HOOKS = {
  lantern: ['Bạn muốn gửi lời chúc tới ai hôm nay? Comment để mình thả đèn và đọc lên nha!', 'Mỗi chiếc đèn mang theo một lời chúc, còn lời chúc của bạn là gì nào?', 'Comment một điều ước, rồi ở lại ngắm đèn của mình bay lên nhé!'],
  tug: ['Đội nào sẽ thắng ván này? Comment 1 hoặc 2 để chọn phe nào!', 'Ở lại xem đội nào kéo được dây qua vạch trước nha!'],
  army: ['Phe Rồng hay phe Hổ mạnh hơn? Comment 1 hoặc 2 để vào trận nào!', 'Ở lại xem thành nào sụp trước nha cả nhà!'],
  marble: ['Bạn quê ở đâu? Comment tên tỉnh để cổ vũ cho quê mình nào!', 'Ở lại xem bi tỉnh nào cán vạch đích đầu tiên nha!', 'Đủ 34 tỉnh thành cùng đua, tỉnh bạn đang ở hạng mấy rồi?'],
  boss: ['Cả phòng cùng đánh thì mới kịp giờ, comment một câu là góp sức rồi!', 'Liệu có hạ được boss trước khi hết giờ không? Ở lại xem nha!'],
  plinko: ['Đoán xem quả bóng tiếp theo rơi vào ô nào đây?', 'Ô vàng ở đâu nhỉ, ở lại canh cùng mình nha!'],
  tower: ['Tháp còn trụ được bao lâu nữa? Mọi người đoán thử xem!', 'Nhìn tháp lắc mà hồi hộp quá, ở lại xem có phá kỷ lục không nha!'],
  breakout: ['Sau bức tường là tranh gì nhỉ? Comment đoán thử xem!', 'Phá hết tường là thấy bức tranh bí mật, ở lại xem cùng mình nha!'],
  ielts: ['Mỗi ngày mười từ mới, một tháng là ba trăm từ rồi đó!', 'Sai cũng không sao, sai rồi mới nhớ lâu. Comment A, B, C hoặc D nha!', 'Cuối vòng có sổ từ vừa học, bạn chụp màn hình lại để ôn nhé!', 'Bạn đang nhắm band mấy? Comment cho mình biết với!'],
  school: ['Comment một câu bất kỳ là bạn có ghế trong lớp rồi đó!', 'Mới bắt đầu cũng học được nha, lớp mình đi từ dễ tới khó!', 'Sai không sao hết, cứ mạnh dạn gõ thử nha!', 'Đọc to theo mình ở nhà nha, không ai cười đâu!', 'Cuối bài có bảng ghi nhớ, bạn chụp màn hình lại để ôn nhé!', 'Bạn học tiếng Anh để làm gì, comment cho mình biết với!', 'Mỗi ngày vào lớp một chút là chuỗi điểm danh của bạn dài thêm đó!'],
  quiz: ['Câu này dễ hay khó? Comment đáp án xem ai nhanh nhất nào!', 'Ở lại thêm một câu nữa xem mình đúng được mấy câu nha!', 'Mười câu một vòng, ai sẽ là quán quân vòng này đây?', 'Đúng ba câu liền là được thưởng thêm điểm đó!'],
  word: ['Bạn nào đoán ra rồi? Comment đáp án liền nào!', 'Gõ không dấu cũng được, cứ đoán thoải mái nha!'],
  emoji: ['Nhìn mấy hình này bạn nghĩ tới gì? Comment đoán thử nào!', 'Gõ không dấu cũng được, đoán sai cũng không sao đâu!'],
  pet: ['Comment chơi, tắm hoặc ăn là chăm được bé rồng rồi đó!', 'Bé rồng đang lớn dần nhờ cả nhà, ở lại chăm cùng mình nha!'],
  village: ['Follow là có một dân làng mang tên bạn trong làng luôn đó!', 'Ngôi làng này do cả phòng cùng xây, ở lại xem nó lớn lên nha!'],
  farm: ['Comment chữ tưới là tưới được cho cây rồi đó, thử đi nào!', 'Nông trại này do cả phòng cùng chăm, ở lại chơi với mình chút nha!'],
  aquarium: ['Bạn thích con cá nào nhất trong bể? Comment cho mình biết với!', 'Ngắm cá một chút cho thư giãn đầu óc nha cả nhà!'],
  story: ['Theo bạn nhân vật nên làm gì tiếp? Comment 1, 2 hoặc 3 nào!', 'Chuyện rẽ hướng nào là do cả phòng chọn, ở lại nghe tiếp nha!'],
  claw: ['Con thú nào dễ thương nhất? Comment chọn thử xem!', 'Hồi hộp quá, xem lần này có gắp được không nha!'],
};

// Mời follow: nói đều đặn (mc.followEvery giây, mặc định 240), kèm thẻ trên màn hình cho người tắt tiếng.
// Chỉ mời nhẹ nhàng, không đổi quà lấy follow, không hứa follow chéo (trái chính sách TikTok).
const FOLLOW = ['Thấy vui thì bấm follow kênh để lần sau gặp lại nhau nha!', 'Bạn nào chưa follow kênh thì bấm nút cộng cạnh ảnh đại diện giúp mình nhé, cảm ơn cả nhà!', 'Follow kênh để không bỏ lỡ buổi live sau nha cả nhà!', 'Kênh mình hay có trò chơi mới, follow để cùng chơi tiếp nha!', 'Cảm ơn mọi người đã xem! Ai thích buổi live này thì cho kênh mình một follow nhé!'];
const FOLLOW_GAME = {
  ielts: ['Muốn học tiếng Anh cùng nhau thì follow kênh nha cả nhà!', 'Follow kênh để lần sau vào ôn từ vựng tiếp với mình nhé!'],
  school: ['Follow kênh để mai vào lớp học bài tiếp theo với mình nha!', 'Muốn học tiếng Anh mỗi ngày thì follow kênh để không lỡ buổi nào nhé!'],
  quiz: ['Thích đố vui thì follow kênh để lần sau vào thử sức tiếp nha!', 'Follow kênh rồi rủ bạn bè vào đố vui cùng cho đông nào!'],
  marble: ['Follow kênh để lần sau lại vào cổ vũ cho tỉnh mình nha!'],
  lantern: ['Bạn thấy bình yên thì follow kênh, lần sau mình lại cùng thả đèn nhé.'],
  pet: ['Follow kênh để lần sau vào xem bé rồng lớn thêm chút nào chưa nha!'],
  farm: ['Follow kênh để lần sau vào chăm nông trại tiếp cùng cả nhà nha!'],
};
const GIFT_E = new Set(['🌹', '🫰', '🍩', '🌌', '🎁', '🧴', '🍦', '🎵', '🧢', '🦁']);
function guidePhrase(it) {
  let k = speakable(it.k).replace(/\s\/\s/g, ' hoặc ');
  if (it.e === '❤️') k = k.replace(/^mỗi\s+/i, ''); // "Mỗi tim" -> "thả tim"
  if (GIFT_E.has(it.e) && !/^(tặng|quà|mỗi)/i.test(k)) k = `tặng ${k}`;
  else if (it.e === '❤️' && !/^thả/i.test(k)) k = `thả ${k}`;
  else if (it.e === '➕' && !/^follow/i.test(k)) k = `follow`;
  return { k: k.charAt(0).toLowerCase() + k.slice(1), K: k.charAt(0).toUpperCase() + k.slice(1), v: speakable(it.v).replace(/\s\/\s/g, ' hoặc ').toLowerCase() };
}

export class Commentator {
  constructor(E) {
    this.E = E;
    this.cfg = {};
    this.reset(null);
  }
  get name() { return this.cfg.name || 'MC Bông'; }
  get enabled() { return this.cfg.enabled !== false && this.game?.mc !== false; }
  reset(game) {
    this.game = game;
    this.quietT = 6; // lần nói chuyện đầu tiên sau khi vào game
    this.lastSpoke = -99;
    this.caption = null;
    this.comments = [];
    this.events = [];
    this.joins = [];
    this.joinT = 0;
    this.aiBusy = false;
    this.aiFails = this.aiFails || 0;
    this.aiOffUntil = this.aiOffUntil || 0;
    this.directT = 0;
    this.ctaIdx = 0;
    this.followT = 90; // lời mời follow đầu tiên
    this.lastLines = []; // các câu níu kéo vừa nói, tránh lặp
    this.combo = new Map();
    this.pendingBanner = null;
    this.lastLeader = '';
  }
  now() { return this.E.t; }
  log(s) { this.events.push({ s: speakable(s), t: this.now() }); if (this.events.length > 10) this.events.shift(); }

  // kind: 'react' (phản ứng tức thời, bỏ qua nếu đang có tiếng), 'force' (luôn xếp hàng)
  say(text, { force = false, replyTo = '', mood = null } = {}) {
    if (!this.enabled || !text || (!force && this.E.game?.hush?.())) return false; // hush: câu luyện nghe cần yên lặng
    const tts = this.E.tts;
    const idle = tts.idle ? tts.idle() : true;
    if (!force && !idle) return false;
    const clean = speakable(text);
    if (!clean) return false;
    // câu có dấu ! hoặc hò reo -> giọng phấn khích hơn
    tts.say(clean, { priority: false, mood: mood || (/!/.test(clean) ? 'hype' : 'normal') });
    this.lastSpoke = this.now();
    this.quietT = Math.max((this.cfg.talkEvery ?? 14) * voiceStyle(this.game?.id).pace, 6) + Math.random() * 6;
    const dur = Math.min(9, 1.8 + clean.length * 0.075);
    this.caption = { text: clean, replyTo, life: dur + 0.8, max: dur + 0.8 };
    return true;
  }

  onEvent(ev) {
    if (!this.enabled) return;
    // tên có từ xấu / link (server đã đánh dấu) thì gọi chung là "bạn", không đọc to
    const n = ev.user?.unsafe ? 'bạn' : (speakable(ev.user?.name).replace(/[^\p{L}\p{N}\s._-]/gu, '').slice(0, 20) || 'bạn');
    const isBot = !!ev.user?.isBot;
    if (ev.type === 'join' && !isBot) { this.joins.push(n); if (this.joins.length > 6) this.joins.shift(); }
    else if (ev.type === 'comment') {
      const text = String(ev.text || '').trim();
      // bỏ comment chỉ là lệnh chơi (1, 2, a, b...) khi gửi cho AI
      if (ev.unsafe || ev.user?.unsafe) return; // comment xấu: bỏ qua hoàn toàn, không trả lời, không nhắc lại
      if (text.length >= 4 && /\p{L}{2,}/u.test(text)) { this.comments.push({ name: n, text: text.slice(0, 90) }); if (this.comments.length > 8) this.comments.shift(); }
      const s = strip(text); const nm = strip(this.name).split(' ').pop();
      if (/(^|\s)mc(\s|$|\W)/.test(s) || (nm && s.includes(nm))) this.directT = 1.2; // gọi thẳng MC -> đáp sớm
    } else if (ev.type === 'gift') {
      const tier = ev.gift?.tier || 0;
      const g = ev.gift?.name || 'quà';
      this.log(`${n} tặng ${ev.count > 1 ? ev.count + ' ' : ''}${g}`);
      const c = (this.combo.get(n) || 0) + 1; this.combo.set(n, c);
      setTimeout(() => this.combo.set(n, Math.max(0, (this.combo.get(n) || 1) - 1)), 20000);
      // câu cảm ơn đã được engine đọc; MC chỉ thêm phần hò reo, chờ một nhịp cho câu cảm ơn đọc xong
      if (tier >= 4) setTimeout(() => this.say(fill(pick(L.gift4), { n, g }), { force: true }), 2600);
      else if (tier >= 3) setTimeout(() => this.say(fill(pick(L.gift3), { n, g })), 2600);
      else if (c === 4) setTimeout(() => this.say(fill(pick(L.combo), { n })), 2000);
    } else if (ev.type === 'follow') this.log(`${n} vừa follow`);
    else if (ev.type === 'share') this.log(`${n} vừa chia sẻ buổi live`);
  }

  // Banner của game = khoảnh khắc lớn (thắng, hạ boss, kỷ lục...). Engine đã tự đọc mốc tim nên bỏ qua.
  onBanner(title, sub) {
    const tt = speakable(title); const ss = speakable(sub);
    if (!tt) return;
    this.log(`${tt}${ss ? ' – ' + ss : ''}`);
    if (/ĐẠT .*TIM/i.test(title)) return;
    this.pendingBanner = { text: `${pick(voiceStyle(this.game?.id).mood === 'calm' ? L.bannerCalm : L.banner)} ${tt}${ss ? '. ' + ss : ''}`, at: this.now() + 1.6 };
  }

  update(dt) {
    if (this.caption) { this.caption.life -= dt; if (this.caption.life <= 0) this.caption = null; }
    if (!this.enabled || !this.game) return;
    const E = this.E;
    if (this.pendingBanner && this.now() >= this.pendingBanner.at) {
      const b = this.pendingBanner; this.pendingBanner = null;
      if (this.now() - b.at < 6) this.say(b.text);
    }
    // chào người mới: gom lại vài giây rồi chào một lượt
    this.joinT -= dt;
    if (this.joins.length && this.joinT <= 0 && this.now() - this.lastSpoke > 5) {
      const list = this.joins.splice(0);
      this.joinT = 18;
      this.say(fill(pick(list.length > 2 ? L.welcomeMany : L.welcome), { n: list[list.length - 1] }));
    }
    if (this.directT > 0) { this.directT -= dt; if (this.directT <= 0) this.talk(true); }
    this.followT -= dt;
    if (this.followT <= 0) this.inviteFollow();
    this.quietT -= dt;
    if (this.quietT <= 0) { this.quietT = 5; this.talk(false); }
  }

  inviteFollow() {
    if (this.cfg.follow === false) { this.followT = 30; return; }
    const own = (FOLLOW_GAME[this.game.id] || []).filter((x) => x !== this.lastFollow);
    const line = pick(own.length && Math.random() < 0.5 ? own : FOLLOW.filter((x) => x !== this.lastFollow));
    const ok = !this.E.banners.length && this.now() - this.lastSpoke > 4 && this.say(line);
    if (!ok) { this.followT = 3; return; } // đang có người nói hoặc có khoảnh khắc lớn: đợi chút rồi thử lại
    this.lastFollow = line;
    this.followT = Math.max(120, this.cfg.followEvery ?? 240);
    this.E.crowd?.followCard();
  }

  aiReady() { return this.cfg.ai !== false && !this.aiBusy && performance.now() > this.aiOffUntil; }

  // Đến lượt MC tự nói: ưu tiên AI (đáp comment / bình luận diễn biến), không thì câu soạn sẵn.
  talk(direct) {
    const E = this.E;
    if (!(E.tts.idle ? E.tts.idle() : true)) return;
    if (E.game?.hush?.()) return; // game đang cần yên lặng (câu luyện nghe)
    if (!direct && E.tts.quietFor && E.tts.quietFor() < 3) { this.quietT = 3; return; } // vừa có người nói xong thì nghỉ một nhịp
    const fresh = this.comments.length > 0;
    if (this.aiReady() && (direct || fresh || Math.random() < 0.45)) { this.askAI(); return; }
    this.say(this.template());
  }

  // chọn câu chưa nói gần đây
  freshLine(list) {
    const left = list.filter((x) => !this.lastLines.includes(x));
    const line = pick(left.length ? left : list);
    this.lastLines.push(line); if (this.lastLines.length > 7) this.lastLines.shift();
    return line;
  }

  template() {
    const E = this.E; const game = this.game;
    // khoảng một nửa số lần nói là câu níu kéo: gợi tò mò theo game, hoặc trò chuyện chung
    if (Math.random() < 0.5) { const hooks = HOOKS[game.id]; return this.freshLine(hooks && Math.random() < 0.55 ? hooks : L.stay); }
    const r = Math.random();
    const top = E.topSession?.('coins', 1)?.[0];
    if (top && !String(top.name).includes('*') && top.name !== this.lastLeader && r < 0.3) { this.lastLeader = top.name; return fill(pick(L.leader), { n: top.name }); }
    const guide = game.guide || [];
    if (guide.length && r < 0.7) {
      // ưu tiên rủ thả tim / comment / follow (miễn phí); nhắc luật quà chỉ thỉnh thoảng, mang tính giải thích, không nài quà
      const free = guide.filter((it) => !GIFT_E.has(it.e));
      const pool = free.length && Math.random() < 0.8 ? free : guide;
      const it = pool[this.ctaIdx++ % pool.length];
      // luật quà chỉ được nói như thông tin, không giục tặng
      return fill(pick(GIFT_E.has(it.e) ? L.ctaGift : L.cta), guidePhrase(it));
    }
    if (E.likeGoal && r < 0.82) { const lg = E.likeGoal(); const rem = Math.max(0, lg.goal - E.likeTotal); if (rem > 0) return fill(pick(L.goal), { r: rem.toLocaleString('vi-VN'), g: lg.goal.toLocaleString('vi-VN') }); }
    return pick(E.idleFor?.() > 20 ? L.quiet : L.hype[voiceStyle(game.id).mood]);
  }

  async askAI() {
    const E = this.E; const game = this.game;
    this.aiBusy = true;
    const comments = this.comments.splice(0).slice(-6);
    const since = this.now() - 45;
    const top = E.topSession?.('coins', 1)?.[0];
    const body = {
      game: speakable(game.title),
      guide: (game.guide || []).map((it) => `${speakable(it.k)} = ${speakable(it.v)}`).join('; '),
      events: this.events.filter((e) => e.t > since).map((e) => e.s).slice(-6),
      comments,
      leader: top ? `${top.name} (${top.coins} xu quà)` : '',
      mood: E.idleFor?.() > 20 ? 'phòng đang vắng, mời mọi người trò chuyện' : 'đang sôi nổi',
    };
    body.mood += '. Giọng điệu: ' + { calm: 'nhẹ nhàng, thư giãn, không hò hét', happy: 'tươi vui, nhí nhảnh', epic: 'bình luận viên thể thao, kịch tính', curious: 'người dẫn đố vui, gợi tò mò' }[voiceStyle(game.id).mood];
    let res = null;
    try {
      const r = await fetch('/api/ai/mc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(9000) });
      res = (await r.json())?.result || null;
    } catch { res = null; }
    this.aiBusy = false;
    if (this.game !== game) return;
    if (res?.line) { this.aiFails = 0; this.say(res.line, { replyTo: res.replyTo }); return; }
    // AI không trả lời: sau 2 lần liên tiếp thì nghỉ AI 3 phút, dùng câu soạn sẵn
    if (++this.aiFails >= 2) { this.aiOffUntil = performance.now() + 180000; this.aiFails = 0; }
    this.say(this.template());
  }
}
