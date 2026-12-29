# 🎮 TikTok Live Games – 20 chương trình live tương tác tự chạy

Máy tính chạy server này sẽ đọc tim, comment, follow, share và quà từ phiên LIVE TikTok của bạn, rồi điều khiển game trên màn hình. OBS phát màn hình đó lên TikTok.

```
TikTok LIVE ──(tiktok-live-connector)──▶ server Node (cổng 3939) ──WebSocket──▶ game.html (OBS Browser Source)
                                              ▲
                                  control.html (bảng điều khiển)
```

## 1. Cài đặt và chạy

Cần Node.js 20 trở lên.

```bash
cd tiktok-live
npm install
npm start
```

- Bảng điều khiển: http://localhost:3939/control.html
- Màn hình game: http://localhost:3939/game.html
- **Khi live bằng TikTok LIVE Studio (quay cửa sổ):** mở màn hình game bằng `npm run screen` ở cửa sổ Terminal thứ hai. Lệnh này mở Edge với cờ chống tạm dừng, nên game không bị đứng khi cửa sổ bị che. Mở Edge theo cách thường thì trình duyệt ngừng vẽ khi cửa sổ bị che. Vẫn không nên thu nhỏ cửa sổ.
- Test tự động 20 game: http://localhost:3939/test.html
- Test server: `npm test`

## 2. Cài OBS

1. Trong OBS, vào **Settings → Video** và đặt Base/Output là **1080×1920** (khung dọc).
2. Thêm nguồn **Browser Source** với URL `http://localhost:3939/game.html?obs=1`, rộng 1080 và cao 1920.
   Tích "Control audio via OBS" nếu muốn OBS thu âm thanh hiệu ứng và giọng đọc của game.
3. Phát lên TikTok bằng TikTok LIVE Studio hoặc stream key, nếu tài khoản của bạn được cấp.
4. Đổi game từ bảng điều khiển: màn hình OBS tự chuyển theo.
   Muốn ghim một game cố định thì dùng `game.html?g=boss&obs=1`.

## 3. Kết nối TikTok

1. Bắt đầu LIVE trước.
2. Nhập `@username` vào bảng điều khiển và bấm **Kết nối**. Nếu rớt mạng, server tự thử lại sau mỗi 15 giây.
3. Muốn tự kết nối khi khởi động thì sửa `config.json` → `tiktok.username` và `autoConnect: true`.

> ⚠️ `tiktok-live-connector` là thư viện **không chính thức**. TikTok có thể đổi giao thức bất cứ lúc nào và làm nó ngừng chạy tạm thời. Khi đó hãy `npm update tiktok-live-connector`. Nếu bị chặn nhiều, hãy đăng ký `signApiKey` của Euler Stream và điền vào `config.json`.

## 4. Thử không cần LIVE

Phần **3. Giả lập tương tác** trong bảng điều khiển có các nút gửi comment, tim, follow và từng loại quà. Nút **Chế độ demo** sinh người xem ảo tên "Demo·…".
**Không bật demo khi đang LIVE thật**, vì làm vậy là đánh lừa người xem.

Khi phòng vắng hơn 15 giây, game tự cho "BOT …" chơi để màn hình không đứng yên. Tên BOT luôn được ghi rõ.

## 5. 20 chương trình

| Nhóm | Game (id) | Cách chơi chính |
|---|---|---|
| Đối kháng | Kéo co 2 phe (`tug`) | Comment 1/2 để chọn phe, tim và quà kéo dây |
| | Đua bi tỉnh thành (`marble`) | 34 tỉnh thành cùng đua, comment tên tỉnh để cổ vũ, quà tăng tốc và ném bom vào bi đang dẫn |
| | Đại chiến quân đội (`army`) | Quà sinh lính, cấp quà càng cao lính càng mạnh |
| Hợp tác | Boss Raid (`boss`) | Cả phòng cùng đánh boss, có bảng sát thương |
| | Thả bóng Plinko (`plinko`) | Quà thả bóng, ô ×50 rất hiếm |
| | Tháp xếp chồng (`tower`) | Quà thả khối, xây phá kỷ lục, có vật lý thật |
| | Phá khối bí ẩn (`breakout`) | Tim bắn bóng, phá tường để lộ bức tranh |
| Trí tuệ | Đố vui (`quiz`) | Comment A/B/C/D, hơn 1.400 câu, không lặp trong buổi live dài. Thêm câu viết tay ở `public/data/quiz.json` (đáp án đúng đặt đầu tiên), nhóm tạo từ dữ liệu ở `public/data/quiz-bank.js` |
| | Đố vui IELTS (`ielts`) | Học tiếng Anh: từ vựng, đồng nghĩa, điền từ, ngữ pháp, cụm từ, luyện nghe bằng giọng Anh, hơn 1.300 câu. Thêm từ ở `public/data/ielts-words.js`, thêm câu ở `public/data/ielts.json` (đáp án đúng đặt đầu tiên) |
| | Lớp học tiếng Anh (`school`) | Lớp học trực tiếp đi từ vỡ lòng tới nâng cao, 72 bài. Người comment có ghế trong lớp, có điểm, thứ hạng và chuỗi ngày điểm danh. Xem mục 5a |
| | Đoán chữ (`word`) | Đoán không dấu cũng được, tim mở bớt chữ |
| | Đoán emoji (`emoji`) | Đoán tên phim, món ăn hoặc câu nói từ emoji |
| Nuôi dưỡng (lưu lâu dài) | Nuôi rồng (`pet`) | Comment "ăn/chơi/tắm", quà cho XP để tiến hoá |
| | Xây làng (`village`) | Mỗi người một ngôi nhà, quái vật đến mỗi 8 phút |
| | Nông trại (`farm`) | Tim tưới cây, quà gieo cây quý |
| Thư giãn | Thả đèn trời (`lantern`) | Comment bất kỳ = 1 đèn, 10 tim = 1 đèn, quà thả nhiều đèn |
| | Bể cá (`aquarium`) | Mỗi quà một con cá mang tên người tặng |
| AI | Truyện phiêu lưu (`story`) | Bình chọn 1/2/3, AI viết tiếp truyện |
| | Mèo AI Mochi (`vtuber`) | Hỏi Mochi, AI trả lời và đọc to |
| Phần cứng | Máy gắp thú (`claw`) | Quà đổi lấy lượt gắp. Có thể nối với máy thật qua ESP32 |

Quà được chia cấp theo số xu: cấp 1 từ 1 xu, cấp 2 từ 5 xu, cấp 3 từ 30 xu, cấp 4 từ 500 xu. Sửa mốc trong `config.json → tiers`.

## 5a. Lớp học tiếng Anh (`school`)

- Mở riêng: `http://localhost:3939/game.html?g=school`, hoặc chọn "Lớp học tiếng Anh" ở trang quản lý.
- 6 chặng (Vỡ lòng, Căn bản, Sơ cấp, Trung cấp, Khá, Nâng cao), mỗi chặng 12 bài, mỗi bài khoảng 5 đến 6 phút, học một chút là chơi ngay: câu đố mở bài → 2 mẫu câu → chơi → 2 mẫu câu → chơi → mẫu câu cuối → chơi → hội thoại, đoán câu đáp → mẹo → 3 câu luyện → bật mí câu đố → bảng ghi nhớ và bình chọn bài kế. Cứ 3 bài có một đấu trường ôn tập.
- Tiến độ của kênh (`school_pos`) và điểm của học viên (`school_people`) được lưu lại, buổi sau học tiếp từ bài đang dở.
- Khi đang phát chương trình này, trang quản lý có thêm nút **Bài kế tiếp** và các nút nhảy tới từng chặng.
- Sửa hoặc thêm bài ở `public/data/school.js` (cách viết ghi ở đầu file; dòng `h` là câu đố mở bài, dòng `w` là câu đáp hài). Dạng câu hỏi ở `public/data/school-bank.js`, tranh nền ở `public/core/scenes.js`.
- Lời thoại dùng hai giọng: `tts.englishVoice` (mặc định "Sonia") và `tts.englishVoice2` (mặc định "Ryan").
- Nhạc nền tự lên xuống theo game: trả lời câu hỏi thì dồn dập, giảng bài thì nhẹ. Chỉnh tâm trạng, tốc độ ở `public/core/music.js`; chỉnh to nhỏ ở `tts.music.volume` trong `config.json`.

## 5b. Giao diện và đồ hoạ

- Mọi game dùng chung thư viện vẽ `public/core/art.js`: nhân vật chibi (nhiều mặt, mũ, tư thế), chữ nổi viền gradient, khung kính mờ, nút đá quý, thanh tiến độ, hiệu ứng ánh sáng. Ảnh tĩnh được vẽ một lần rồi lưu cache nên vẫn chạy mượt trên 100 FPS.
- Font Baloo 2 và Be Vietnam Pro (đủ dấu tiếng Việt) nằm sẵn trong `public/fonts/`, không cần mạng.
- Khung chung cho mọi game:
  - màn giới thiệu 2,6 giây khi đổi game;
  - thẻ cảm ơn quà có avatar (quà lớn có ruy-băng "SIÊU QUÀ");
  - feed bình luận và bảng TOP QUÀ;
  - mục tiêu tim theo bậc, có pháo hoa khi đạt;
  - dòng luật chạy, chữ tự co lại cho vừa khung.
- **Vùng an toàn TikTok:** nội dung chính nằm trong khoảng y = 215 đến 1430 (khung 1080×1920). Phía trên bị thanh tiêu đề của TikTok che, góc dưới trái bị ô bình luận che. Mở `game.html?g=tug&safe=1` để xem các vùng bị che.
- **2.5D:** `public/core/d3.js` có phối cảnh, khối hộp 3 mặt, cầu, trụ và lưới isometric.
  - Đại chiến và Kéo co có sân phối cảnh: lính ở xa nhỏ hơn, ở gần to hơn.
  - Xây làng và Nông trại dùng lưới isometric (đảo nổi, luống đất nổi khối).
  - Tháp, Phá khối, Plinko, Đua bi, Đố vui dùng khối và bi có độ dày, bóng đổ, ánh phản chiếu.
  - Bể cá có lớp sâu: cá xa nhỏ và mờ hơn, quay đầu mượt khi đổi hướng.
- **Nhân vật có khung xương:** đầu, thân, tay và chân (hai khớp) chuyển động riêng.
  - Có các tư thế đứng, đi, chạy, cổ vũ, kéo, chém (vung, chém, thu về) và bị đánh.
  - Có bóng đổ dưới chân; vũ khí bám theo bàn tay.
- **Camera:** rung mượt theo "chấn động", phóng to nhẹ khi có quà lớn, khựng hình khi đánh trúng.
- **Hậu kỳ WebGL** (`public/core/post.js`):
  - Vùng màu rực (lửa, đèn, đá quý) toả sáng, vùng trắng nhạt không bị cháy.
  - Chỉnh màu, vignette, hạt phim nhẹ.
  - Mỗi khung hình mất khoảng 1–3 ms. Máy không có WebGL tự dùng canvas thường.
  - Tắt hậu kỳ bằng `game.html?fx=0` (nếu OBS trên máy yếu bị giật).
- Dành cho dev:
  - `game.html?g=<id>&dev=1` có hàm `show('<id>', giây)` để nạp lại game và bơm sự kiện giả.
  - `game.html?g=<id>&shot=12` giả lập 12 giây rồi dừng để chụp ảnh. Tiêu đề trang đổi thành `SHOT_READY` khi xong.
  - Dò chữ đè nhau: trong `?dev=1`, chạy `(await import('/core/devtools.js')).textOverlaps(E)` để liệt kê các cặp chữ chồng lên nhau và chữ tràn khỏi khung ở khung hình hiện tại.
  - Nhãn tên đám đông (lính, dân làng, cá) dùng `A.queueTag` thay cho `A.nameTag`: nhãn nào sẽ đè lên nhãn khác thì tự ẩn, nhãn gần camera và người tặng quà lớn được ưu tiên.

- Mặt đất và mặt nước thật (`core/tex.js`): cỏ và đất theo nhiễu fbm chiếu đúng phối cảnh, vân sáng gợn dưới nước (caustics).
- Lớp khí quyển (`core/atmos.js`): tia nắng, bóng mây trôi, hạt lơ lửng (bụi nắng, đom đóm, tàn lửa, bong bóng, cánh hoa), chỉnh màu. Mỗi game khai báo `atmos: {...}`.
- Thanh **Cách tham gia** (`guide: [{ e, k, v }]` trong mỗi game): hiện tất cả hành động cùng lúc, mỗi ô là biểu tượng + hành động + kết quả. Ô sáng lần lượt để gây chú ý.

## 6. AI (Claude)

Game Truyện và Mèo Mochi dùng Claude nếu có API key. Nếu không có key, hai game vẫn chạy bằng nội dung soạn sẵn.

```bash
export ANTHROPIC_API_KEY=sk-ant-...
npm start
```

- Model mặc định: `claude-opus-5-5` với `effort: low`. Đổi trong `config.json → ai`.
- Code bật **fallbacks** của API (`fallbacks: "default"`): khi model chính quá tải, Anthropic có thể trả lời bằng model dự phòng để live không bị ngắt. Muốn tắt tính năng này thì sửa `server/ai.js`.
- Mèo Mochi luôn hiển thị nhãn "🤖 Nhân vật AI" để minh bạch với người xem.

## 7. Giọng đọc (TTS) và MC bình luận

`config.json → tts.mode`:
- `auto` (mặc định): dùng **giọng AI tự nhiên** nếu có key, không có thì dùng giọng trình duyệt (đã chỉnh cao độ và tốc độ cho tươi hơn).
- `browser`: luôn dùng giọng của trình duyệt hoặc OBS.
- `system`: máy tính tự đọc (macOS `say -v Linh`, Windows PowerShell, Linux espeak).
- `off`: tắt giọng.

**Giọng AI tự nhiên:** đặt **một** trong các biến môi trường sau rồi chạy lại `npm start`. Key không lưu trong `config.json`.

| Dịch vụ | Biến môi trường | Ghi chú |
|---|---|---|
| ElevenLabs | `ELEVENLABS_API_KEY` (và `ELEVENLABS_VOICE_ID` nếu muốn) | biểu cảm, vui tươi nhất |
| Azure Speech | `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION` (vd. `southeastasia`) | giọng `vi-VN-HoaiMyNeural`, đổi bằng `tts.azureVoice` |
| Google Cloud TTS | `GOOGLE_TTS_API_KEY` | giọng `vi-VN-Neural2-A`, đổi bằng `tts.googleVoice` |

Có nhiều key thì thứ tự ưu tiên là ElevenLabs → Azure → Google. Muốn chọn cố định thì đặt `tts.provider`.
Câu hay lặp lại (ví dụ "Cảm ơn X đã tặng…") được lưu tạm để không tốn phí đọc lại. Dịch vụ lỗi hoặc hết hạn mức thì tự quay về giọng trình duyệt trong 60 giây.
Nút **🔊 Nghe thử giọng** nằm trong bảng điều khiển.

**Giọng AI miễn phí bằng Microsoft Edge (không cần key):**
1. Mở `game.html` trong Edge và bấm vào trang một lần để Edge cho phép phát tiếng.
2. Trong OBS, dùng **macOS Screen Capture** chọn cửa sổ Edge, bật thu âm thanh ứng dụng.

App tự dùng giọng `tts.browserVoice` (mặc định "Hoài My", đổi thành "Nam Minh" nếu muốn giọng nam). Cần có mạng. Phần tiếng Anh của game IELTS dùng giọng `tts.englishVoice` (mặc định "Sonia", giọng Anh nữ; đổi thành "Ryan" nếu muốn giọng nam). Trang `voice.html` dùng để nghe thử mọi giọng trình duyệt đang có.

**MC bình luận (`config.json → mc`)** có các việc sau:
- Chào người mới vào (gom lại chào một lượt).
- Hò reo và cảm ơn khi có quà lớn.
- Bình luận khoảnh khắc lớn của game (thắng, hạ boss, kỷ lục…).
- Nhắc cách chơi, ưu tiên các hành động miễn phí (tim, comment, follow).
- Đáp comment bằng AI. Gọi "MC" hoặc "Bông" trong comment là MC trả lời sớm.

Câu MC đang nói hiện thành phụ đề trong thanh "Cách tham gia", nên người xem tắt tiếng vẫn đọc được.
Tuỳ chọn trong `mc`:
- `enabled`: bật/tắt, có nút trong bảng điều khiển.
- `name`: tên MC.
- `ai`: `false` thì chỉ dùng câu soạn sẵn.
- `model`: mặc định `claude-haiku-5-5` cho nhanh.
- `talkEvery`: số giây nghỉ giữa các lần tự nói.

Game Mèo AI Mochi tự tắt MC vì Mochi đã tự trò chuyện.

**Câu níu kéo người xem:** khoảng một nửa số lần MC tự nói là câu gợi tò mò riêng từng game (`HOOKS`) hoặc câu trò chuyện chung (`L.stay`) trong `public/core/commentator.js`. Không hứa quà, không nài tặng quà.

**Giữ phòng sôi động (`public/core/crowd.js`)**, bật/tắt trong bảng điều khiển hoặc `mc.demo`, `mc.challenge`, `mc.greet`, `mc.follow`:

- **MC chơi mẫu:** vắng 25 giây thì "MC Bông 🤖" tự chơi một lượt miễn phí. Luôn ghi rõ là 🤖, không vào thống kê, bảng xếp hạng hay thử thách.
- **Thử thách cả phòng:** 3 phút, chỉ đếm tương tác thật. Mục tiêu tính theo độ đông của phòng.
- **Thẻ chào mừng:** hiện tên người comment lần đầu trong buổi live.
- **Mời follow:** MC mời follow kèm thẻ trên màn hình, lần đầu sau 90 giây, sau đó khoảng 4 phút một lần (`mc.followEvery`, tính bằng giây, tối thiểu 120).

**Giọng theo từng game (`public/core/voice-style.js`):** tốc độ, cao độ và độ dày của lời nói đổi theo game, ví dụ Đèn trời chậm và nhẹ, Kéo co nhanh và sôi nổi.

**Nhạc nền (`public/core/music.js`):** nhạc tự tạo bằng code nên không dính bản quyền. Mỗi game có một tâm trạng nhạc (`GAME_MOOD`), nhạc tự nhỏ lại khi giọng đọc đang nói. Bật/tắt và chỉnh âm lượng trong bảng điều khiển, lưu ở `config.json → tts.music`.

## 8. Lịch tự đổi game

Bật trong bảng điều khiển hoặc sửa `config.json → schedule.slots`, ví dụ trưa chơi Đố vui, tối chơi Boss, khuya mở Bể cá.

## 9. Máy gắp thú thật (tuỳ chọn)

Xem `docs/hardware/esp32_claw.ino`. Đặt `hardware.enabled: true` và điền `deviceUrl` bằng IP của ESP32.
ESP32 báo kết quả về `POST /api/hardware/result {"success": true}` và màn hình game hiện đúng kết quả của máy thật.
Phần thưởng chỉ là "lên kệ vinh danh". **Không đổi quà ra tiền hay hiện vật** để tránh bị coi là cờ bạc.

## 10. Lưu ý chính sách TikTok

- Không hứa đổi quà TikTok ra tiền hay hiện vật, và không làm "quay số trúng thưởng" ăn tiền. Điểm trong game chỉ để vui. Các từ "jackpot", "trúng" đã được đổi thành "Ô VÀNG", "gắp được".
- MC **không xin quà**:
  - Chỉ cảm ơn người đã tặng.
  - Luật quà chỉ được nhắc như thông tin.
  - Không kích người xem đua nhau tặng.
  - Không dùng từ cờ bạc (cược, trúng thưởng, nhà cái).
  - Câu do AI viết đi qua thêm một lớp lọc ở server trước khi đọc.
- **Từ xấu:**
  - Tên và comment chứa từ cấm hoặc link bị che `***` / `[link]` và đánh dấu `unsafe`.
  - MC không đọc, không trả lời comment `unsafe`, và gọi người có tên xấu là "bạn".
  - Giọng đọc không bao giờ phát âm phần đã che.
  - Danh sách từ cấm nằm trong `config.json → moderation.bannedWords`. Hãy bổ sung từ lóng mới theo phòng của bạn.
- Không để màn hình tĩnh và lặp lại hoàn toàn. TikTok có thể hạn chế các LIVE "không người". Tốt nhất vẫn có người dẫn thật. MC ảo và game chỉ là phần tương tác hỗ trợ.
- Giọng MC là giọng máy hoặc AI. Nên ghi rõ trong tiêu đề hoặc mô tả phiên live (ví dụ "MC ảo AI") cho minh bạch.
- Chính sách TikTok thay đổi thường xuyên. Hãy đọc bản mới nhất của *LIVE Monetization Guidelines* và *Community Guidelines* trong TikTok LIVE Center trước khi phát.

## 11. Dữ liệu

Dữ liệu lưu trong `data/state.json`, chia làm ba loại:
- **Lưu bền qua mọi lần chạy:** bảng xếp hạng tuần (tự làm mới vào Chủ nhật), các game nuôi dưỡng (rồng, làng, nông trại, đèn trời, bể cá, kệ vinh danh), cấp boss, chương Phá khối, kỷ lục Tháp.
- **Theo phiên live:** tỉ số Kéo co, Đại chiến, Đua bi. Mỗi lần bật lại server (`npm start`) là về 0. Tải lại trang giữa buổi thì vẫn giữ.
- **Chế độ thử:** khi bật Demo hoặc bấm nút giả lập trên bảng điều khiển, màn hình game chuyển sang bản sao riêng (khoá `test_…`) và hiện nhãn cam "🧪 CHẾ ĐỘ THỬ · không lưu điểm". Người xem giả, quà giả không lẫn vào dữ liệu thật. Tắt demo và 90 giây không giả lập thì game tự nạp lại dữ liệu thật.

Muốn bắt đầu lại hoàn toàn: tắt server, xoá `data/state.json`, rồi chạy lại.

## 12. Cấu trúc mã

```
server/index.js    HTTP + WebSocket + API, demo, lịch, TTS hệ thống, phần cứng
server/tiktok.js   kết nối TikTok, chuyển message -> sự kiện
server/events.js   chuẩn hoá sự kiện, chia cấp quà, lọc từ cấm
server/ai.js       gọi Claude (truyện, trò chuyện)
public/core/       engine canvas 1080x1920: HUD, hiệu ứng, âm thanh, TTS, bảng xếp hạng
public/games/      20 game, mỗi game 1 file
public/data/       câu đố, từ, emoji, cây truyện soạn sẵn
test/              npm test (server + chuyển đổi sự kiện TikTok)
```

Thêm game mới: tạo `public/games/<id>.js` theo đúng giao diện của các game có sẵn (`init`, `onEvent`, `update`, `draw`), rồi thêm id vào `GAMES` trong `server/index.js`.
