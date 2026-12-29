// Giọng đọc AI tự nhiên (neural) qua API chính thức. Key lấy từ biến môi trường, không lưu trong config.json:
//   ELEVENLABS_API_KEY  (+ ELEVENLABS_VOICE_ID tuỳ chọn)  – biểu cảm, vui tươi nhất
//   AZURE_SPEECH_KEY + AZURE_SPEECH_REGION                 – vi-VN-HoaiMyNeural / NamMinhNeural
//   GOOGLE_TTS_API_KEY                                     – vi-VN-Neural2 / Chirp3-HD
// Không có key nào -> neuralProvider() trả null, trình duyệt tự đọc bằng giọng có sẵn.

const cache = new Map(); // text|mood -> Buffer mp3 (tránh tốn phí đọc lại câu lặp như "Cảm ơn X đã tặng...")

export function neuralProvider(cfg = {}) {
  const want = cfg.provider || 'auto';
  const has = {
    elevenlabs: !!process.env.ELEVENLABS_API_KEY,
    azure: !!(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION),
    google: !!process.env.GOOGLE_TTS_API_KEY,
  };
  if (want !== 'auto') return has[want] ? want : null;
  return ['elevenlabs', 'azure', 'google'].find((p) => has[p]) || null;
}

const xml = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

// mood: 'normal' | 'hype' (hò reo) | 'calm'
const PROSODY = { normal: { rate: 1.08, pitch: 2 }, hype: { rate: 1.14, pitch: 4 }, calm: { rate: 1.0, pitch: 0 } };

// lang 'en': dùng giọng bản xứ (tts.azureEnglishVoice / googleEnglishVoice) thay cho giọng Việt
async function elevenlabs(text, mood, cfg, lang) {
  const voice = process.env.ELEVENLABS_VOICE_ID || cfg.elevenVoice || 'XrExE9yKIg1WjnnlVkGX'; // giọng nữ trẻ, tươi
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({
      text,
      model_id: cfg.elevenModel || 'eleven_turbo_v2_5',
      language_code: lang,
      voice_settings: { stability: mood === 'hype' ? 0.3 : 0.42, similarity_boost: 0.75, style: mood === 'hype' ? 0.75 : 0.5, use_speaker_boost: true },
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error(`elevenlabs ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function azure(text, mood, cfg, lang, alt) {
  const p = lang === 'en' ? { rate: 0.95, pitch: 0 } : PROSODY[mood] || PROSODY.normal;
  const voice = lang === 'en' ? (alt ? cfg.azureEnglishVoice2 || 'en-GB-RyanNeural' : cfg.azureEnglishVoice || 'en-GB-SoniaNeural') : cfg.azureVoice || 'vi-VN-HoaiMyNeural';
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.slice(0, 5)}"><voice name="${xml(voice)}"><prosody rate="${Math.round((p.rate - 1) * 100)}%" pitch="+${p.pitch * 2}%">${xml(text)}</prosody></voice></speak>`;
  const r = await fetch(`https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': process.env.AZURE_SPEECH_KEY,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'tiktok-live-games',
    },
    body: ssml,
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error(`azure ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

async function google(text, mood, cfg, lang, alt) {
  const p = lang === 'en' ? { rate: 0.95, pitch: 0 } : PROSODY[mood] || PROSODY.normal;
  const name = lang === 'en' ? (alt ? cfg.googleEnglishVoice2 || 'en-GB-Neural2-B' : cfg.googleEnglishVoice || 'en-GB-Neural2-A') : cfg.googleVoice || 'vi-VN-Neural2-A';
  const chirp = /chirp/i.test(name); // giọng Chirp3-HD không nhận pitch
  const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(process.env.GOOGLE_TTS_API_KEY)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: name.slice(0, 5), name },
      audioConfig: { audioEncoding: 'MP3', speakingRate: p.rate, ...(chirp ? {} : { pitch: p.pitch }) },
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error(`google ${r.status}`);
  const j = await r.json();
  return Buffer.from(j.audioContent || '', 'base64');
}

const IMPL = { elevenlabs, azure, google };

export async function synth(text, mood, cfg = {}, lang = 'vi', alt = false) { // alt: giọng Anh thứ hai (lời thoại)
  const prov = neuralProvider(cfg);
  if (!prov || !text) return null;
  const key = `${prov}|${lang}${alt ? '2' : ''}|${mood}|${text}`;
  if (cache.has(key)) return cache.get(key);
  try {
    const buf = await IMPL[prov](text.slice(0, 300), mood, cfg, lang, alt);
    if (!buf?.length) return null;
    cache.set(key, buf);
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    return buf;
  } catch (e) {
    console.warn('[tts] lỗi giọng AI:', e?.message || e);
    return null;
  }
}
