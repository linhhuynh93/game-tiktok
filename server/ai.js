// Tuỳ chọn: dùng Claude để viết truyện tương tác và trả lời comment cho nhân vật AI.
// Không có thông tin xác thực (ANTHROPIC_API_KEY hoặc `ant auth login`) -> trả null, game tự dùng nội dung soạn sẵn.
import Anthropic from '@anthropic-ai/sdk';

let client = null;
let disabledReason = '';

function getClient() {
  if (client || disabledReason) return client;
  try {
    client = new Anthropic();
  } catch (e) {
    disabledReason = String(e?.message || e);
  }
  return client;
}

async function ask(cfg, system, user, schema) {
  if (!cfg.enabled || disabledReason) return null;
  const c = getClient();
  if (!c) return null;
  try {
    const res = await c.beta.messages.create({
      model: cfg.model,
      max_tokens: cfg.maxTokens || 1200,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: {
        effort: cfg.effort || 'low',
        ...(schema ? { format: { type: 'json_schema', schema } } : {}),
      },
      system,
      messages: [{ role: 'user', content: user }],
    });
    if (res.stop_reason === 'refusal') return null;
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    if (!text) return null;
    return schema ? JSON.parse(text) : text;
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || /authentication/i.test(String(e?.message))) {
      disabledReason = 'chưa có API key hợp lệ – đang dùng nội dung soạn sẵn';
      console.warn('[ai] Tắt AI:', e?.message || e);
    } else console.warn('[ai] lỗi:', e?.status || '', e?.message || e);
    return null;
  }
}

const SAFE = 'Nội dung phát trên livestream công khai cho mọi lứa tuổi: không bạo lực ghê rợn, không tình dục, không chính trị, không xúc phạm ai. Viết tiếng Việt tự nhiên.';

export async function storyNext(cfg, { summary, lastText, choice, guests }) {
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['text', 'choices', 'summary'],
    properties: {
      text: { type: 'string', description: 'Đoạn truyện tiếp theo, 60-90 từ' },
      choices: { type: 'array', items: { type: 'string' }, description: 'Đúng 3 lựa chọn, mỗi cái dưới 8 từ' },
      summary: { type: 'string', description: 'Tóm tắt toàn bộ truyện tới giờ, dưới 80 từ' },
    },
  };
  const system = `Bạn là người kể chuyện phiêu lưu hài hước cho một buổi livestream, khán giả bình chọn hướng đi. ${SAFE}`;
  const user = [
    summary ? `Tóm tắt tới giờ: ${summary}` : 'Bắt đầu một câu chuyện phiêu lưu mới với nhân vật chính là chú mèo hiệp sĩ Mochi.',
    lastText ? `Đoạn vừa rồi: ${lastText}` : '',
    choice ? `Khán giả đã chọn: "${choice}". Viết đoạn tiếp theo theo lựa chọn này.` : '',
    guests?.length ? `Hãy đưa khéo léo tên khán giả sau vào truyện như nhân vật phụ thân thiện: ${guests.join(', ')}.` : '',
    'Kết đoạn ở một tình huống cần chọn, đưa ra đúng 3 lựa chọn.',
  ].filter(Boolean).join('\n');
  const out = await ask(cfg, system, user, schema);
  if (!out || !out.text || !Array.isArray(out.choices) || out.choices.length < 2) return null;
  out.choices = out.choices.slice(0, 3);
  return out;
}

export async function chatReply(cfg, { name, text, persona }) {
  const system = `Bạn là ${persona || 'Mochi, một chú mèo AI dễ thương dẫn livestream'}. Trả lời comment của khán giả thật ngắn (tối đa 30 từ), vui vẻ, gọi tên người hỏi. Nếu câu hỏi nhạy cảm, y tế, tài chính hay chính trị thì khéo léo từ chối. Không bao giờ hứa tặng quà hay tiền. ${SAFE}`;
  const out = await ask(cfg, system, `${name} hỏi: ${text}`);
  return out ? out.slice(0, 220) : null;
}

// Bình luận viên (MC) của game: một câu ngắn để đọc thành tiếng, có thể đáp lại một comment.
export async function mcLine(cfg, { game, guide, events, comments, leader, mood, name }) {
  const schema = {
    type: 'object',
    additionalProperties: false,
    required: ['line', 'reply_to'],
    properties: {
      line: { type: 'string', description: 'Câu MC nói, 8-28 từ, để đọc thành tiếng' },
      reply_to: { type: 'string', description: 'Tên khán giả được đáp lời, hoặc chuỗi rỗng' },
    },
  };
  const system = [
    `Bạn là ${name || 'MC Bông'}, bình luận viên vui tính, nhiệt huyết của một game tương tác trên TikTok LIVE.`,
    'Mỗi lần chỉ nói MỘT câu ngắn (8-28 từ), văn nói tự nhiên như MC thể thao/gameshow Việt Nam, có thể pha chút hài.',
    'Ưu tiên: đáp lại comment của khán giả (gọi tên họ) nếu có comment thú vị; không thì bình luận diễn biến game; thỉnh thoảng rủ mọi người tham gia theo đúng luật chơi được cho.',
    'Không dùng emoji, không ký hiệu lạ (câu sẽ được đọc bằng giọng máy). Không bịa luật, không hứa tặng quà hay tiền thật, không xin quà dồn dập.',
    'Comment nhạy cảm, xúc phạm, chính trị, y tế, tài chính thì bỏ qua, không nhắc lại.',
    'Tuân thủ chính sách TikTok LIVE: không xin quà hay nài khán giả tặng quà, không hứa đổi quà lấy bất cứ thứ gì, không kích khán giả đua nhau tặng quà; chỉ cảm ơn người đã tặng.',
    'Không dùng từ ngữ cờ bạc hay cá cược (cược, đặt cửa, trúng thưởng, jackpot, nhà cái, ăn tiền); điểm trong game chỉ để vui, không đổi thưởng.',
    'Không chửi thề, không nói tục kể cả nói lái hay viết tắt, không trêu chọc ngoại hình, giới tính, vùng miền, tôn giáo.',
    'Không hỏi hay nhắc tuổi, địa chỉ, số điện thoại hay thông tin cá nhân của ai; không nhắc tới link hay trang web.',
    SAFE,
  ].join(' ');
  const user = [
    `Game đang chơi: ${game}`,
    guide ? `Cách tham gia: ${guide}` : '',
    events?.length ? `Diễn biến gần đây:\n- ${events.join('\n- ')}` : 'Chưa có diễn biến gì mới.',
    comments?.length ? `Comment mới của khán giả:\n${comments.map((c) => `${c.name}: ${c.text}`).join('\n')}` : 'Không có comment mới.',
    leader ? `Đang dẫn đầu: ${leader}` : '',
    mood ? `Không khí: ${mood}` : '',
  ].filter(Boolean).join('\n');
  const out = await ask({ ...cfg, model: cfg.mcModel || cfg.model, maxTokens: 300 }, system, user, schema);
  if (!out || !out.line) return null;
  return { line: String(out.line).slice(0, 200), replyTo: String(out.reply_to || '') };
}

export function aiStatus(cfg) {
  if (!cfg.enabled) return 'tắt';
  const hasEnv = !!(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
  if (disabledReason) return `không khả dụng (${disabledReason})`;
  return hasEnv ? 'sẵn sàng' : 'chưa thấy ANTHROPIC_API_KEY (sẽ thử profile ant; nếu lỗi dùng nội dung soạn sẵn)';
}
