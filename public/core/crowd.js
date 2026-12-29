// Giữ phòng sôi động một cách trung thực, không giả làm người xem:
//  1. MC chơi mẫu khi vắng (tên ghi rõ "🤖", không tính điểm, không tính thử thách)
//  2. Thử thách chung cả phòng, chỉ đếm tương tác thật, mục tiêu tự co giãn theo độ đông
//  3. Thẻ chào mừng nổi bật cho người comment lần đầu trong buổi live
// Bật/tắt từng phần bằng config.json -> mc.demo / mc.challenge / mc.greet (mặc định bật)
import * as A from '/core/art.js';
import { speakable } from '/core/commentator.js';

const W = 1080;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const DEMO_IDLE = 25;   // vắng bao nhiêu giây thì MC chơi mẫu
const DEMO_GAP = 60;    // nghỉ giữa 2 lần chơi mẫu
const CH_TIME = 180;    // thời lượng một thử thách
const CH_REST = 90;     // nghỉ giữa 2 thử thách
const CH_FIRST = 30;    // chờ sau khi mở màn hình

// Lượt chơi mẫu của MC ở từng game. Chỉ dùng thao tác miễn phí mà người xem cũng làm được.
// Không có `ev` = game thi trả lời / lưu tên lâu dài: MC chỉ hướng dẫn, không chơi thay.
const side = () => pick(['1', '2']);
const DEMO = {
  lantern: { ev: () => ({ type: 'comment', text: pick(['Chúc cả nhà bình an', 'Chúc mọi người luôn vui', 'Chúc cả nhà ngủ ngon']) }), say: ['Mình thả thử một chiếc đèn nha, bạn comment là có đèn của riêng mình!', 'MC thả đèn trước nè, tới lượt bạn gửi lời chúc đó!'] },
  tug: { ev: () => ({ type: 'comment', text: side() }), say: ['Mình vào kéo thử một tay nha, bạn comment 1 hoặc 2 để chọn đội!'] },
  army: { ev: () => ({ type: 'comment', text: side() }), say: ['Mình cho một chiến binh ra trận trước, bạn comment 1 hoặc 2 để vào phe nào!'] },
  marble: { ev: () => ({ type: 'comment', text: pick(['Hà Nội', 'Huế', 'Đà Nẵng', 'Cần Thơ', 'Cà Mau', 'Nghệ An', 'Đắk Lắk', 'Lào Cai']) }), say: ['Mình chọn một tỉnh cổ vũ rồi, còn bạn quê ở đâu? Comment tên tỉnh nha!'] },
  boss: { ev: () => ({ type: 'comment', text: 'đánh' }), say: ['Mình đánh boss một cái làm mẫu nha, bạn comment gì cũng ra đòn được!'] },
  breakout: { ev: () => ({ type: 'like', count: 20 }), say: ['Mình bắn thử một quả bóng nha, cứ 20 tim là bạn có một quả!'] },
  plinko: { ev: () => ({ type: 'like', count: 100 }), say: ['Mình thả thử một quả bóng nha, cứ 100 tim là có một quả!'] },
  tower: { ev: () => ({ type: 'like', count: 50 }), say: ['Mình đặt thử một khối nha, cứ 50 tim là thêm được một khối!'] },
  farm: { ev: () => ({ type: 'comment', text: 'tưới' }), say: ['Mình tưới cây một chút nha, bạn comment chữ tưới là tưới được luôn!'] },
  aquarium: { ev: () => ({ type: 'like', count: 6 }), say: ['Mình cho cá ăn nè, bạn thả tim là cho cá ăn được đó!'] },
  pet: { ev: () => ({ type: 'comment', text: 'chơi' }), say: ['Mình chơi với bé rồng một chút, bạn comment chữ chơi là chơi cùng được nha!'] },
  ielts: { say: ['Mình không giành trả lời đâu, bạn comment A, B, C hoặc D thử nha!'] },
  school: { say: ['Lớp còn nhiều ghế trống lắm, bạn comment một câu là có chỗ ngồi liền nha!'] },
  quiz: { say: ['Mình không giành trả lời đâu, bạn comment A, B, C hoặc D thử nha!'] },
  word: { say: ['Mình biết đáp án rồi nhưng không nói đâu, bạn comment đoán thử đi!'] },
  emoji: { say: ['Mình biết đáp án rồi nhưng không nói đâu, bạn comment đoán thử đi!'] },
  story: { say: ['Truyện đi hướng nào là do bạn đó, comment 1, 2 hoặc 3 nha!'] },
  village: { say: ['Bạn follow là có ngay một dân làng mang tên mình nha!'] },
  claw: { say: ['Cả nhà gom đủ 300 tim là có một lượt gắp miễn phí nha!'] },
};

const KINDS = {
  like: { icon: '❤️', label: (n) => `Cả phòng thả ${n} tim`, say: (n) => `Thử thách mới nè, cả phòng cùng thả ${n} tim trong 3 phút nha!`, min: 30, step: 10 },
  comment: { icon: '💬', label: (n) => `Cả phòng gửi ${n} comment`, say: (n) => `Thử thách mới nè, cả phòng cùng gửi ${n} comment trong 3 phút nha!`, min: 5, step: 1 },
  people: { icon: '🙌', label: (n) => `${n} người cùng tham gia`, say: (n) => `Thử thách mới nè, cần ${n} người cùng comment hoặc thả tim, bạn góp một tay nha!`, min: 3, step: 1 },
};

export class Crowd {
  constructor(E) { this.E = E; this.greeted = new Set(); this.reset(); }
  reset() {
    this.lastAct = this.E.t || 0; this.lastDemo = -99;
    this.log = [];            // tương tác thật trong 3 phút gần nhất: { t, id, like, comment }
    this.ch = null; this.nextCh = (this.E.t || 0) + CH_FIRST;
    this.ease = { like: 1, comment: 1, people: 1 }; this.lastKind = '';
    this.cards = []; this.card = null; this.lastHello = -99;
  }
  get cfg() { return this.E.mc.cfg || {}; }

  // chỉ nhận sự kiện của người xem (engine gọi từ dispatch, bot và MC không đi qua đây)
  onEvent(ev) {
    if (ev.user?.isBot || ev.type === 'join') return;
    const t = this.E.t; this.lastAct = t;
    const row = { t, id: ev.user?.id, like: ev.type === 'like' ? ev.count || 1 : 0, comment: ev.type === 'comment' ? 1 : 0 };
    this.log.push(row); if (this.log.length > 3000) this.log.splice(0, 1000);
    const c = this.ch;
    if (c && !c.done) { if (c.kind === 'people') { c.ids.add(row.id); c.n = c.ids.size; } else c.n += row[c.kind]; if (c.n >= c.goal) this.win(); }
    if (ev.type === 'comment') this.greet(ev);
  }

  greet(ev) {
    const id = ev.user?.id;
    if (!id || this.greeted.has(id)) return;
    this.greeted.add(id);
    if (this.cfg.greet === false || ev.user.unsafe) return; // tên có từ xấu / link thì không đưa lên to
    const name = String(ev.user.name || '').slice(0, 20);
    this.cards.push({ user: ev.user, name, text: ev.unsafe ? '' : String(ev.text || '').slice(0, 60), life: 3.4, max: 3.4 });
    if (this.cards.length > 3) this.cards.shift(); // đông quá thì bỏ thẻ cũ
  }

  // thẻ mời follow, đi kèm câu MC nói
  followCard() { this.cards.push({ follow: true, life: 6, max: 6 }); }

  // mục tiêu = sức của phòng trong 3 phút qua, nhích lên chút; vắng thì về mức tối thiểu
  goalFor(kind) {
    const K = KINDS[kind]; const from = this.E.t - CH_TIME;
    const rows = this.log.filter((r) => r.t >= from);
    const now = kind === 'people' ? new Set(rows.map((r) => r.id)).size : rows.reduce((a, r) => a + r[kind], 0);
    return Math.max(K.min, Math.ceil((now * 1.1 * this.ease[kind]) / K.step) * K.step);
  }
  startChallenge(kind) {
    kind = kind || pick(Object.keys(KINDS).filter((k) => k !== this.lastKind));
    this.lastKind = kind;
    const goal = this.goalFor(kind);
    this.ch = { kind, goal, n: 0, ids: new Set(), left: CH_TIME, extended: false, done: 0 };
    this.E.sfx.play('ding');
    this.E.mc.say(KINDS[kind].say(goal));
  }
  win() {
    const c = this.ch; c.n = c.goal; c.done = 4;
    this.ease[c.kind] = Math.min(1.6, this.ease[c.kind] * 1.15);
    this.E.banner('🎉 CẢ PHÒNG LÀM ĐƯỢC RỒI!', 'Cảm ơn mọi người đã cùng góp sức', { color: '#7dff8a' });
    this.E.fireworks(8); this.E.sfx.play('win');
  }

  update(dt) {
    const E = this.E; const t = E.t; const game = E.game;
    if (!game || E.intro > 0) return;
    while (this.log.length && this.log[0].t < t - CH_TIME) this.log.shift();
    // --- thử thách ---
    const allow = this.cfg.challenge !== false && E.hud.title && E.hud.goal;
    if (!allow) { this.ch = null; this.nextCh = Math.max(this.nextCh, t + 10); }
    else if (this.ch) {
      const c = this.ch;
      if (c.done) { c.done -= dt; if (c.done <= 0) { this.ch = null; this.nextCh = t + CH_REST; } }
      else {
        c.left -= dt;
        if (c.left <= 0) {
          if (!c.extended && c.n >= c.goal * 0.6) { c.extended = true; c.left = 45; E.mc.say('Sắp được rồi cả nhà ơi, mình thêm 45 giây nữa nha!'); }
          else { this.ease[c.kind] = Math.max(0.4, this.ease[c.kind] * 0.7); this.ch = null; this.nextCh = t + CH_REST; } // hụt thì thôi, lần sau dễ hơn
        }
      }
    } else if (t >= this.nextCh) this.startChallenge();
    // --- MC chơi mẫu ---
    if (E.mc.enabled && this.cfg.demo !== false && t - this.lastAct > DEMO_IDLE && t - this.lastDemo > DEMO_GAP && E.gameReady && E.tts.idle() && !E.banners.length) this.demo();
    // --- thẻ chào mừng: đợi banner lớn xong mới hiện ---
    if (this.card) { this.card.life -= dt; if (this.card.life <= 0) this.card = null; }
    else if (this.cards.length && !E.banners.length) {
      this.card = this.cards.shift(); E.sfx.play('ding');
      // game đèn trời đã đọc tên trong lời chúc nên không chào thêm bằng giọng
      if (!this.card.follow && game.id !== 'lantern' && t - this.lastHello > 12) { const n = speakable(this.card.name) || 'bạn'; if (E.mc.say(pick([`Chào ${n}, cảm ơn bạn đã tham gia nha!`, `${n} vào cuộc rồi, chơi vui nha!`, `Ồ có ${n} chơi cùng rồi nè, chào bạn!`]))) this.lastHello = t; }
    }
  }

  demo() {
    const E = this.E; const d = DEMO[E.game.id];
    this.lastDemo = E.t;
    if (!d) return;
    E.mc.say(pick(d.say));
    if (!d.ev) return;
    const ev = { id: 'mc' + E.t, source: 'mc', ts: Date.now(), count: 1, power: 0, user: { id: 'mc_demo', name: `${E.mc.name} 🤖`, avatar: '', isBot: true, isMC: true }, ...d.ev() };
    E.pushFeed(ev);
    E.gameEvent(ev); // đi thẳng vào game: không vào thống kê, bảng xếp hạng hay thử thách
  }

  // Đang có thử thách thì hàng tim trong ô tiêu đề luân phiên hiện thử thách (không chiếm thêm chỗ)
  showRow() { const c = this.ch; return !!c && (c.done > 0 || c.left > CH_TIME - 8 || this.E.t % 12 < 8); }
  drawRow(g, x, y, w) {
    const E = this.E; const c = this.ch; const K = KINDS[c.kind];
    const left = Math.max(0, Math.ceil(c.left));
    const num = c.done > 0 ? 'Xong rồi! 🎉' : `${Math.min(c.n, c.goal)}/${c.goal} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    g.font = `700 22px ${A.BODY}`;
    const lab = `${K.icon} ${K.label(c.goal)}`; const lw = Math.min(330, g.measureText(lab).width); const nw = g.measureText(num).width;
    E.text(lab, x, y + 9, { size: 22, align: 'left', weight: 800, stroke: 0, color: '#c8ffd0', maxWidth: 330 });
    A.meter(g, x + lw + 16, y, Math.max(60, w - lw - nw - 34), 16, clamp(c.n / c.goal, 0, 1), '#3ddc84', { t: E.t });
    E.text(num, x + w, y + 9, { size: 22, align: 'right', weight: 700, stroke: 0, color: '#eafff0' });
  }

  drawCard(g) {
    const c = this.card; const E = this.E;
    if (!c || E.banners.length || E.intro > 0) return;
    const age = c.max - c.life; const a = clamp(Math.min(age / 0.2, c.life / 0.35), 0, 1);
    const k = age < 0.4 ? 1 - (1 - age / 0.4) ** 3 : 1;
    const w = 780; const h = 150; const x = W / 2 - w / 2; const y = 1240 + (1 - k) * 120;
    g.save(); g.globalAlpha = a;
    A.glow(g, '#5ee6ff', W / 2, y + h / 2, 620, 0.35 * a);
    A.glass(g, x, y, w, h, { r: 40, tint: '#0f1f4a', a: 0.93, accent: '#5ee6ff', lw: 5 });
    if (c.follow) {
      const p = 1 + Math.sin(E.t * 6) * 0.07; // nút cộng nhấp nháy giống nút trên TikTok
      g.save(); g.translate(x + 84, y + h / 2); g.scale(p, p);
      g.fillStyle = '#ff2d55'; g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-24, -5, 48, 10, 5); g.roundRect(-5, -24, 10, 48, 5); g.fill();
      g.restore();
      A.fancyText(g, 'Follow kênh nha cả nhà!', x + 156, y + 54, { size: 46, align: 'left', colors: ['#ffffff', '#ffb3c6'], maxWidth: w - 190 });
      E.text('Để lần sau vào chơi cùng nhau tiếp', x + 156, y + 106, { size: 28, align: 'left', stroke: 0, weight: 700, color: '#d8f4ff', maxWidth: w - 190 });
      g.restore(); g.globalAlpha = 1;
      return;
    }
    E.avatar(c.user, x + 84, y + h / 2, 50, '#5ee6ff');
    g.globalAlpha = a;
    A.fancyText(g, `Chào mừng ${c.name}!`, x + 156, y + (c.text ? 54 : h / 2), { size: 46, align: 'left', colors: ['#ffffff', '#9fe6ff'], maxWidth: w - 190 });
    if (c.text) E.text(`“${c.text}”`, x + 156, y + 106, { size: 28, align: 'left', stroke: 0, weight: 700, color: '#d8f4ff', maxWidth: w - 190 });
    for (let i = 0; i < 3; i++) A.sparkle(g, x + 40 + i * (w - 80) / 2, y + (i % 2 ? h : 0), 16 + Math.sin(E.t * 8 + i) * 5, '#fff', 0.9 * a);
    g.restore(); g.globalAlpha = 1;
  }
}
