# Bàn giao dự án Tiny Siege Live (từ Claude chat → Claude Code)

Tài liệu này tổng hợp mọi quyết định đã thống nhất với người dùng trước khi bắt đầu code.
Đọc cùng `CLAUDE.md` (quy ước kỹ thuật). Trao đổi với người dùng bằng tiếng Việt.

---

## 1. Nguồn cảm hứng
Video tham khảo: bài đăng Reddit r/virtualreality – bài dự thi **Meta Start competition** của hai anh em.
Game **Mixed Reality trên Meta Quest**, điều khiển bằng hand tracking, chơi trên mặt bàn thật:
"Xây nhà và bảo vệ nó khỏi đạo quân trung cổ tí hon. Dựng phòng thủ, bắt sống kẻ địch, chiến đấu, sống sót qua các đợt vô tận."

Cơ chế quan sát được trong video:
- Onboarding bởi một con bọ có cánh trong cổng không gian ("Hey kid, let's get you all set up").
- Chạm ngón trỏ vào các góc bàn để xác định sân; "nhéo vòng và nhấc lên" để dựng tường.
- Đặt nhà/lâu đài lên bàn. Nhón lính tí hon lên được vàng (+5, +10, +13).
- Shop kiểu kệ quán rượu trung cổ, giá 50–300 (tháp canh, cọc rào, giáo…). Mở menu: ngửa tay, chạm ngón giữa vào ngón cái.
- Cắm cọc kéo hàng rào (~30 vàng), dựng tháp gỗ. Lính địch bắt được đặt lên tháp → thành đồng minh ("Ally – Interior Spear").
- Địch: lính bộ chui ra từ cổng xanh trên bàn, khinh khí cầu.
- Vũ khí trên tay: ná/nỏ cổ tay ("pinch string for pullback", "weapon hand pinch to fire"), móng vuốt ("close fist to activate claws").
- Thua: "Your base has fallen" → thumbs up chơi lại / thumbs down về setup.

Điểm mạnh cần giữ: mặt bàn thật làm chiến trường, cảm giác "người khổng lồ" bóp lính tí hon, cơ chế bắt địch đổi phe.

---

## 2. Concept game: "Tiny Siege Live" (Thành Tí Hon)
- Màn hình dọc 9:16, góc nhìn thứ nhất từ người đứng cuối bàn nhìn xuống mặt bàn gỗ thật (giống video).
- Giữa bàn là lâu đài. Người xem comment/tặng quà → lính tí hon mang **tên + avatar người xem** kéo đến công thành.
- "Streamer" là **bàn tay khổng lồ 3D chạy tự động theo kịch bản** (không có người thật điều khiển tay):
  búng, nhón, đập lính, chỉ tay, giơ ngón cái… và phát câu thoại, ví dụ búng một người và nói **"Mày hả bưởi"**.
- Lính bị bắt → đặt lên tháp → đổi phe giữ thành, vẫn mang tên người xem.
- Ván 3–5 phút. Thắng/thua rõ ràng: "Thành đã sụp!" / "Thủ thành thành công!" + bảng MVP.

### Chế độ ĐANG LÀM: Chat công, streamer (bàn tay tự động) thủ
Lý do chọn: vòng tương tác 2 chiều mạnh nhất — người xem tặng quà → lính mang tên họ xuất hiện → bàn tay gọi tên và búng đúng con đó → người xem bị "chọc" nên tặng tiếp để trả thù.

### Chế độ để SAU
- **Đỏ vs Xanh**: người xem chọn phe bằng comment 1/2, mỗi phe một lâu đài. Kéo quà mạnh nhất (tâm lý PK).
- **Bản ghép (mục tiêu dài hạn)**: Đỏ vs Xanh + bàn tay là "quân bài thứ ba trung lập": phe nào nạp "hũ hối lộ" thì tay giúp phe đó; tay có thể "phản bội" đổi phe 1 lần/ván; lính sắp bị bóp được comment "tha" để xin tha.
- **Boss Raid**: cả chat đánh rồng/khinh khí cầu khổng lồ, bảng xếp hạng sát thương.

---

## 3. Map tương tác → sự kiện (bản nháp, cần cân bằng)
| Tương tác | Hiệu ứng |
|---|---|
| Comment "join" | Tạo 1 lính bộ mang tên người xem |
| Like | Lính chạy nhanh hơn / tích thanh "mưa tên" |
| Follow | Lính nâng cấp thành hiệp sĩ có khiên |
| Share | Mở thêm 1 cổng spawn trên bàn |
| Quà nhỏ (Rose…) | +3–5 lính |
| Quà vừa | Cung thủ, máy bắn đá, khinh khí cầu thả bom |
| Quà lớn | Boss (rồng, người khổng lồ) |
| Combo quà liên tục | x2, x3 + thông báo lớn giữa màn hình |

Cơ chế giữ chân: tên nổi trên đầu lính, thông báo "X vừa leo lên tường thành!", bảng MVP cuối ván
(top sát thương, "bị bắt nhiều nhất", "tù binh trung thành"), lính "báo thù" cho ai bị bóp nhiều,
chat vote đợt tiếp theo mỗi 1–2 phút, hình phạt cho "streamer" khi thua do chat chọn.

---

## 4. Bố cục màn hình (đã duyệt qua mockup)
Màn chính (từ trên xuống):
1. Thanh HUD: badge LIVE, số người xem, "Đợt 3 · 02:14".
2. Banner quà: "Lan_99 tặng 5 Rose / +15 lính đang kéo tới thành".
3. Mặt bàn gỗ: cổng spawn xanh (ellipse) ở góc trên-trái và dưới-phải; lính đỏ có tên; hàng rào nét đứt quanh lâu đài; 2 tháp gỗ (1 có tù binh xanh lá "Minh"); thanh máu lâu đài "Thành 68%"; lâu đài đá có cờ đỏ.
4. Bàn tay khổng lồ thò vào từ cạnh phải, nhón lính "Hùng_vn" kèm "+10".
5. Comment góc dưới-trái.

Màn kết thúc: "Thủ thành thành công", "Đợt 5 · streamer thắng", Top sát thương (1-2-3), Danh hiệu vui, "Ván mới sau 10s · comment join".

---

## 5. Stack kỹ thuật đã chốt
| Hạng mục | Lựa chọn |
|---|---|
| Engine | Unity 6 LTS, URP (nâng HDRP nếu cần) |
| Máy dev & chạy live | MacBook Apple Silicon (máy Windows quá yếu, bỏ) |
| Nền bàn thật | GĐ1: video/ảnh 4K quay mặt bàn thật + fSpy khớp camera + shadow catcher. GĐ2: Gaussian Splatting |
| Bàn tay | Hand model rig chất lượng cao (có thể thêm viền sáng kiểu Quest) + anim Blender + Unity Animation Rigging (IK vươn tới lính) |
| Lính | Asset low-poly trung cổ + NavMesh + Ragdoll PhysX (lính bị búng bay khỏi bàn); DOTS nếu >1000 lính |
| Tên trên đầu | TextMeshPro, font đủ dấu tiếng Việt |
| AI streamer | Kịch bản data-driven (JSON) + Behavior Tree (gói Unity Behavior) + hàng đợi ưu tiên + bảng phím nóng cho người trực |
| Thoại | Câu cố định: giọng người thật thu sẵn (3–5 biến thể/câu). Tên người xem: TTS tiếng Việt (FPT.AI/Viettel/Zalo/Azure/Google), cache sẵn. LỌC tên tục tĩu |
| Sự kiện TikTok | Bridge Node.js riêng dùng `tiktok-live-connector` (KHÔNG chính thức, reverse-engineered, có thể hỏng khi TikTok đổi) → WebSocket → Unity. Có bộ giả lập sự kiện |
| Phát live | OBS, encoder Apple VT H264 Hardware, 1080x1920 60fps. (TikTok LIVE Studio có thể không có bản Mac) |
| IDE | VS Code + extension Unity (Visual Studio không còn cho Mac) |

---

## 6. Rủi ro chính sách TikTok (QUAN TRỌNG)
- TikTok coi màn hình tĩnh, phòng trống, video lặp là LIVE chất lượng thấp; nội dung quay sẵn, không nguyên bản,
  thời gian dài không tương tác → mất đề xuất và không đủ điều kiện kiếm tiền LIVE.
- TikTok Shop đã cấm giọng AI và audio thu sẵn trong live bán hàng (chưa áp cho live thường, nhưng là xu hướng siết).
- → Thiết kế "tự động có người giám sát": có người trực, thỉnh thoảng nói mic / bấm phím kích hoạt kịch bản;
  thoại chính dùng giọng người thật; game phải luôn phản ứng theo người xem.
- Kiểm tra quy định LIVE về "tặng quà đổi hành động trong game" trước khi phát thật.

---

## 7. Tình trạng hiện tại (01/12/2026) – đã xong bước 1–7 + nâng cấp đồ hoạ; bước 8: tay Blender xong, nền bàn thật chờ ảnh

Unity 6000.6.9f1 (URP) tại `unity/`. Scene dựng hoàn toàn bằng code: menu **Tiny Siege → Build Main Scene**
(`Scripts/Editor/MainSceneBuilder*.cs`). Không chỉnh scene bằng tay; sửa builder rồi dựng lại.
Builder KHÔNG ghi đè số liệu đã chỉnh trong các asset `Config/*` (chỉ tạo khi chưa có).

**Chạy thử:** `cd bridge && npm run simulate -- --auto --rate 2` → Unity Play → `N` bỏ qua pha chuẩn bị.
Phím test (DebugHud, F1 ẩn): `1` join, `2` 20 tim, `3` follow, `4` share, `5` Rose×5, `6` Doughnut, `7` Corgi,
`8` Galaxy, `0` xoá lính, `N` qua pha, `W`/`L` ép thắng/thua, `F`/`P`/`S` tay búng/nhón/đập.

**Đã có:**
- Bridge Node (`bridge/`): TikTok (tiktok-live-connector 2.5.0 ghim) + giả lập, lọc từ tục, inject từ Unity.
- Bố cục (duyệt với người dùng): bàn 1.4×2.2 m (x -7..7, z -9..13), camera cao/lùi, mép bàn gần nằm ngay dưới khung,
  lâu đài Kenney ở giữa, sát đáy (z -5.4), cổng quay lên trên; camera (0,13,-15) nhìn (0,0,6). Nền phòng HDRI Poly Haven, bàn gỗ óc chó PBR, hậu kỳ URP.
- Lính trèo từ gầm bàn lên mép xa + 2 mép bên; xe công thành ra từ cổng xoáy giữa phía trên (z 10.8).
- 7 loại lính (`Config/Units/*.asset`) + luật tương tác → lính (`Config/ArmyRules.asset`):
  join → Bộ binh (20 máu) · mỗi 20 tim → Lính giáo (15) · follow → Hiệp sĩ khiên (60) · share → 3 Cung thủ (15) ·
  quà <10 xu → bộ binh + cung · 10–99 → Máy bắn đá (400) · 100–999 → Xe phá thành (800) · ≥1000 → Máy bắn đá lớn (1500).
- Tháp bắn tên 10 sát thương/0.8 s, ưu tiên xe công thành. Lâu đài 12000 máu, 5 đợt × 45 s, màn MVP.
- Bàn tay (procedural, shader viền sáng kiểu Quest, to 1.25×): sát thương = cố định + % máu tối đa
  (búng 10+5% và hất văng; nhón 25+25% chỉ lính bộ; đập 40+15% ở tâm, 50% ở rìa). Sống sót thì choáng
  hoặc văng khỏi bàn rồi trèo lại với máu còn lại. Xe công thành chỉ bị đẩy lùi. Thanh máu chỉ hiện khi bị thương.
- **Director (bước 6):** `Scripts/Director/HandDirector.cs` đọc `scenarios/*.json` (mỗi file 1 kịch bản) +
  `scenarios/_lines.json` (id câu thoại → chữ, chèn {name}/{gift}/{count}). Trigger người xem: comment (khớp nguyên từ),
  gift (minCoins/maxCoins theo tổng xu), like (minCount), follow, share, join. Trigger trận: siege_arrived (unitType),
  castle_hp_below (value), crowd (minCount), idle (seconds), wave_start, match_won, match_lost.
  Target: event_user_unit, event_unit, random_unit, random_infantry, biggest_siege, crowd, top_damage_user, none.
  Action: flick, pinch, slam, point, wave, thumbs_up, grab_to_tower (bắt tù binh; tháp đầy thì nhón-ném và dùng `fallbackLines`).
  Hồi chiêu theo kịch bản + theo hành động (`Config/DirectorConfig.asset`); sự kiện đến lúc đang hồi chiêu thì chờ (waitSec).
  Thoại hiện bằng bong bóng uGUI, hiệu ứng `HandVfx` (dust_poof, sparkle, shake).
  Sửa JSON lúc đang chạy: lệnh automation `scenario <id>` để bắn thử; nạp lại bằng cách Play lại.
- **Tù binh (bước 7):** 2 tháp canh gỗ cạnh lâu đài (x ±3.4, z -5.8), mỗi tháp 2 chỗ (`Castle/PrisonerTowers.cs`).
  Tay nhón lính bộ → lắc → mang lên tháp → lính đổi phe: hồi đầy máu, tên xanh lá, bắn tên vào quân chat
  (12 sát thương/1.1 s, tầm 9, tăng tốc theo đợt như tháp – `MatchConfig` mục "Tù binh"). Không bị tay/tháp nhắm.
  Thành sập / chat thắng → tù binh nhảy xuống, về lại phe chat. Streamer thắng → tù binh ăn mừng.
  Kịch bản: comment "xin tha" → bị bắt lên tháp; tay rảnh 6 s → bắt ngẫu nhiên (`idle_capture_random`).
  Thống kê mới: "Tù binh trung thành" (tù binh hạ nhiều lính nhất), "Bị bắt nhiều nhất".
- **HUD uGUI (bước 7):** `UI/GameHud.cs` dựng bằng code (khung tham chiếu 1080x1920, chừa vùng TikTok phía trên
  ~240 px và comment góc dưới-trái): viên LIVE + đợt/giờ + số người xem, thanh máu thành có vệt sát thương,
  banner quà trượt vào (vàng/cam/tím theo xu; ≥1000 xu có thêm thông báo lớn giữa màn hình), banner bắt tù binh,
  banner đợt, thẻ chuẩn bị, bảng kết quả. `UI/SpeechBubble.cs` cũng chuyển sang uGUI. DebugHud vẫn IMGUI (F1 ẩn).
- **Tên không chồng nhau:** `UnitManager.DeclutterLabels` mỗi 0.15 s chiếu tên lên màn hình, ưu tiên
  lính đang bị tay bắt > tù binh > xe công thành > đội trưởng (lính cũ trước để tên không nhấp nháy), tên chồng thì ẩn.

**Asset tải về (CC0):** xem `unity/Assets/_Game/Art/CREDITS.md` (Poly Haven, Kenney Castle Kit, Kenney Mini Characters).

**MCP Unity:** server MCP for Unity chạy ở `http://127.0.0.1:8080/mcp` (tên trong cấu hình: `UnityMCP`).
Phải mở Unity + bật server TRƯỚC khi mở phiên Claude Code thì công cụ mới có. Có MCP thì Claude tự dựng scene,
Play, đọc Console, chụp Game view để tự kiểm tra – không cần người dùng chụp ảnh.

**Tự kiểm tra không cần MCP:** `Scripts/Editor/EditorAutomation.cs` nhận lệnh qua file (Unity chỉ cần đang mở,
không cần được chọn). Từ terminal:
`tools/unity-cmd.sh "stop" "refresh" "build" "play" "wait 4" "hand demo off" "match skip" "wait 10" "screenshot /đường/dẫn.png" "status" "errors"`
Lệnh: refresh, build, play, stop, wait <giây>, screenshot <png>, hand flick|pinch|slam|capture|demo on|demo off,
match skip|chatwin|streamerwin, scenario <id>, director on|off, prisoners (vị trí/tên tù binh),
handinfo [TênPose] (vị trí đầu ngón trong không gian tay), plate synth (tạo ảnh bàn giả + file fSpy để test) | plate clear, status (có kịch bản vừa chạy + câu thoại), errors. Bắn sự kiện thử: `node bridge/src/tail.js --inject '<json>'`.

---

## 8. Việc tiếp theo (theo thứ tự)
1. ~~Khung project~~ ✔
2. ~~Bridge Node.js + giả lập~~ ✔
3. ~~Unity: scene, camera, lâu đài, WebSocket, spawn lính có tên~~ ✔
4. ~~Lính đánh thành, máu, đợt, thắng thua~~ ✔
5. ~~Bàn tay: búng, nhón, đập~~ ✔ (model procedural; model Blender có rig để sau)
6. ~~Director + 25 kịch bản + câu thoại~~ ✔ (giọng điệu đã duyệt)
7. ~~Tù binh đổi phe, banner quà, HUD uGUI, tên không chồng nhau~~ ✔
8. Đồ họa:
   - ~~Model tay Blender có rig~~ ✔ `tools/blender/build_hand.py` (chạy Blender nền, metaball → mesh ~20k mặt,
     23 xương, trọng số tự tính) → `unity/Assets/_Game/Art/Hand/Hand.fbx`. HandRig xoay quanh trục không gian tay
     trên tư thế bind lưu sẵn (không phụ thuộc hướng xương), nên đổi model khác chỉ cần đặt tên xương giống.
     Chạy lại: `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/blender/build_hand.py -- <repo>/unity/Assets/_Game/Art/Hand/Hand.fbx <repo>/art-src/hand.blend`
   - Nền bàn thật: đường ống xong và đã test bằng ảnh giả (khớp camera, cắt ảnh 3:4 → 9:16, bóng đổ lên ảnh).
     **Chờ người dùng chụp ảnh + fSpy** theo `assets/table/README.md`. Cần chỉnh khi có ảnh thật: hướng đèn,
     độ đậm bóng, có thể đổi kích thước bàn game nếu tỉ lệ bàn thật khác nhiều (bàn game 14×22 = 1,4×2,2 m).
9. ~~Âm thanh: thu thoại, TTS tên, lọc từ cấm~~ ✔
   - TTS ở bridge (`bridge/src/tts.js`, cấu hình `bridge/config/tts.json`): giọng macOS "Linh" (offline, miễn phí),
     cache WAV ở `bridge/cache/tts/`. Unity gửi `{type:"tts",id,text}`, bridge lọc từ cấm LẦN NỮA, bỏ emoji/link,
     đọc "#" thành "số", rồi trả `{type:"tts",id,ok,path}`. Lần đầu ~1 s, có cache ~5 ms; trễ quá 2,5 s thì bỏ.
   - Unity `Audio/VoicePlayer`: câu không có tên → file thu âm `assets/audio/lines/<id>.wav` (biến thể `<id>-2.wav`),
     chưa thu thì đọc TTS; câu có {name}/{gift}/{count} → TTS. Phụ đề giữ tới khi nói xong. Câu mới cắt câu cũ.
     Danh sách câu cần thu: `assets/audio/lines/KICH_BAN_THU_AM.md` (tạo lại: `python3 tools/audio/recording_script.py`).
   - SFX tổng hợp bằng code `tools/audio/make_sfx.py` → `unity/Assets/_Game/Audio/Sfx` (búng, đập, nhón, bắt tù binh,
     quà, quà lớn, đầu đợt, thắng, thua, thành bị đánh); `Audio/GameAudio` nối sự kiện game → âm thanh.
     Âm lượng/khoảng cách chống ồn ở `Config/AudioConfig.asset`.
   - Lọc từ cấm: bỏ kiểu "ghép cả câu" gây bắt nhầm ("đủ mấy", "Dư Mai" chứa "duma"); giờ chỉ ghép các mẩu 1–2 chữ
     ("đ.m", "f u c k") và tìm trong một từ dài với từ cấm ≥ 5 chữ. Có test (`npm test` trong bridge).
   - Nhạc nền: `tools/audio/make_music.py` tổng hợp 2 lớp lặp khớp nhịp (D thứ, 112 BPM, 16 ô nhịp ~34 s):
     `music_base` (đàn gảy, bass, sáo) và `music_drums` (trống + bass dồn). `Audio/MusicPlayer`: chờ trận chỉ lớp nền,
     trong trận thêm trống (đợt cuối trống to nhất), giảm nhạc khi bàn tay nói, hết trận tắt cho nhạc thắng/thua rồi bật lại.
   - Giọng mặc định: chị Google (Google Dịch, `engine: "google"`), không cần tài khoản; lỗi → đọc bằng "Linh".
   - Giọng TikTok ( `BV074_streaming`): `engine: "tiktok"` trong `tts.json`, cần
     `TIKTOK_TTS_SESSIONID` (cookie sessionid của TK TikTok PHỤ) trong `bridge/.env`. API không chính thức:
     lỗi/mất mạng → câu đó đọc bằng "Linh"; sessionid hỏng → bridge chuyển hẳn sang "Linh" tới khi chạy lại.
     MP3 được đổi sang WAV bằng `afconvert`. Nghe thử: `cd bridge && npm run tts -- "Mày hả bưởi"`.
   - Chưa làm: nhạc thật do người soạn (thay 2 file wav cùng độ dài là xong).
10. ~~Sửa theo đánh giá Game Designer (ưu tiên 1)~~ ✔
   - **Tự cân bằng độ khó** (`MatchConfig` mục "Tự cân bằng"): máu thành mỗi ván tính từ sức chat ván trước.
     Chat thua → sức = sát thương gây được; chat thắng sớm → sức = sát thương / tỉ lệ thời gian đã dùng (≥ 35%).
     Máu mới = tiến 60% về (sức × 0,9), kẹp 1200–80000, làm tròn 100, nhớ qua các lần mở game (PlayerPrefs).
     Ván đầu 3000. Tắt bằng `adaptiveCastleHp = false` (dùng `castleMaxHp` cố định). Lệnh `difficulty` xoá giá trị nhớ;
     `status` in dòng `difficulty:`. Lưu ý: phím W/L ép kết quả cũng làm đổi máu ván sau.
   - **Bảng "CÁCH GỌI QUÂN"** bên trái (y 900 px, trên vùng comment TikTok), luôn hiện trừ màn kết quả,
     chữ sinh từ `ArmyRules` nên đổi cân bằng là bảng tự đổi.
   - **Lính báo thù** (`Director/HandRevenge.cs`, `ArmyRules` mục "Lính báo thù"): lính bị tay búng/nhón/đập/bắt
     trong trận → chủ lính được +1 Lính giáo (hồi 8 s/người, tối đa 6 lần/ván). Banner xanh ngọc ưu tiên thấp
     (không đẩy banner quà), danh hiệu "Bị tay trêu nhiều nhất" ở bảng kết quả.
   - Còn lại từ đánh giá: lưu cấp/xếp hạng người xem giữa các ván, lệnh comment (trái/phải, vote đợt, vượt ngục),
     giờ vàng + combo quà, màn chờ dài hơn, việc cho tù binh.
11. ~~Ưu tiên 2: giữ chân + tăng comment~~ ✔ (số liệu ở `Config/EngagementConfig.asset`)
   - **Cấp người xem** (`Director/ViewerProgress.cs`): XP = 10/ván có tham gia + sát thương×0,05 + xu quà×1 + 25 nếu chat thắng.
     Cấp L cần tổng 50·L(L−1)/2 XP. Tên lính hiện "Lv5 Tên" từ cấp 2, lính bền hơn +3%/cấp (tối đa +30%).
     Lưu ở `~/Library/Application Support/DefaultCompany/Tiny Siege Live/viewers.json`. Màn kết quả: 6,5 s đầu là
     kết quả ván, sau đó BẢNG XẾP HẠNG (top buổi live 4 người, top tuần 5 người, ai vừa lên cấp). Lệnh `progress` xoá dữ liệu.
   - **Chọn hướng**: comment `trái` / `phải` / `giữa` (từ khoá ở `ArmyRules`), lính sau leo lên ở mép đó; người chưa có lính
     thì comment này cũng tính là join.
   - **Bình chọn đợt sau** (`Director/LiveOps.cs`): comment `1`/`2`/`3` trong màn chờ và mọi đợt trừ đợt cuối;
     đầu đợt áp dụng lựa chọn nhiều phiếu nhất trong cả đợt: Xung phong (tốc độ ×1,4), Khiên gỗ (sát thương tên ×0,6),
     Búa tạ (sát thương vào thành ×1,4). Bảng bên phải hiện số phiếu và hiệu ứng đang chạy.
   - **Vượt ngục**: comment chứa "vượt ngục"/"cứu" khi có tù binh: +1 điểm (chủ tù binh +3), mỗi người 1 lần/3 s;
     đủ 12 điểm → 1 tù binh nhảy xuống về phe chat (ưu tiên tù binh của chủ vừa góp).
   - **Giờ vàng**: 30 s cuối đợt cuối, quà ra lính ×2; đồng hồ đổi chữ vàng, bảng bên phải viền vàng.
   - **Combo quà**: cùng người tặng tiếp trong 12 s → +0,25 hệ số mỗi bậc (tối đa ×2); nhân với giờ vàng.
     Banner quà ghi "COMBO x3 · GIỜ VÀNG".
   - Giả lập (`bridge/config/simulator.json`) có thêm comment 1/2/3, trái/phải/giữa, vượt ngục để test.
   - `status` có dòng `liveops:` và `progress:`. Banner "bị tay trêu" giờ tối đa 1 cái mỗi lúc.
12. ~~Ưu tiên 3~~ ✔
   - **Màn chờ** 15 s (`MatchConfig.lobbySec`); mỗi người xem MỚI có lính trong màn chờ +2 s, tối đa 25 s
     (`lobbyExtendPerJoinSec`, `lobbyMaxSec`). Thẻ chờ ghi "(chờ thêm người vào)".
   - **Tù binh có việc làm**: chủ tù binh thả 15 tim = 1 điểm vượt ngục (`jailbreakLikesPerPoint`); tù binh bắn hạ lính
     được 3 XP/lính cho chủ (`xpPerPrisonerKill`). Banner bị bắt ghi "thả tim để tháo dây".
   - **Người trực** (`Director/OperatorConsole.cs`, cấu hình `scenarios/_operator.json`): F5–F10 bắn kịch bản
     (búng, nhón, bắt tù binh, đập đám đông, trị top sát thương, vẫy tay); F12 bật/tắt tay tự động (tắt = chỉ theo phím);
     F11 bật/tắt theo dõi mic: đang nói thì nhạc giảm còn 35% và bàn tay không tự nói chen (kịch bản bấm phím vẫn chạy).
     Mic mặc định TẮT (`"mic": {"enabled": false}`) vì macOS sẽ hỏi quyền micro cho Unity lần đầu.
     Lớp phủ DebugHud (F1) có thêm dòng phím người trực. Lệnh automation: `operator <n> | auto | talk <mức>`.
   - Bố cục HUD (sau góp ý): một hàng ở y 250 (ngay dưới vùng TikTok): bảng "CÁCH GỌI QUÂN" (trái, rộng 332),
     cột giữa rộng 356 gồm ô LIVE + thanh máu (bỏ số người xem vì TikTok đã hiện), bảng bình chọn/vượt ngục (phải, 332).
     Nền bảng trong 68% + viền mảnh. Banner quà từ y 520, chữ đợt ở 1010, thẻ chuẩn bị ở 1250.
   - Thông báo trong suốt: banner 760×96, nền tối 50% + viền màu mảnh (màu = loại tin), không bóng đổ;
     bong bóng thoại trắng mờ 78%; thẻ chuẩn bị nền 45%.
   - **Bảng người trực** là cửa sổ Editor riêng (`Editor/OperatorWindow.cs`, menu Tiny Siege → Bảng người trực), tự mở
     khi Play (không chiếm focus Game view): trạng thái bridge/trận, nút giả lập người xem, bàn tay, trận, phím người trực,
     tay tự động, mic. Lớp DebugHud trong khung game giờ TẮT mặc định (F1 hoặc ô tick trong cửa sổ để bật) nên không lọt
     lên stream. Phím tắt trong game vẫn dùng được khi Game view đang được chọn.
13. OBS + chạy thử live riêng tư; cân bằng lại theo số liệu live thật.

## Hiệu năng (đo 2026-12-03, 300 lính, Unity Editor, Apple Silicon)
- Game (PlayerLoop) ~2.9 ms/khung; script của game < 0.5 ms. Đạt 60fps.
- Scene view mở cạnh Game view tốn ~7 ms/khung (vẽ lại bàn chơi lần nữa) → khi live đóng nó (nút trong Bảng người trực) hoặc để chung nhóm tab sau Game view.
- HUD chỉ dựng lại chữ khi giá trị đổi (trước đây ~3.4 KB rác/khung).
- Pool lính được tạo sẵn lúc mở game (UnitBalance.prewarm*), quà lớn đầu tiên không còn Instantiate hàng loạt.
- Lệnh đo: `tools/unity-cmd.sh "perf start" "wait 5" "perf"` (thời gian khung + GC), `"perf deep start" "wait 4" "perf deep"` (ai cấp phát), `"perf deep time"` (ai tốn thời gian), `"component <Tên> off|on"` (tắt bớt để so).
- Sau khi test nhớ `difficulty` + `progress` để xoá máu thành tự điều chỉnh và cấp người xem giả.

## Build ra app (2026-12-03)
- Unity: menu Tiny Siege → Build Windows / Build macOS, hoặc `tools/unity-cmd.sh "player win"` / `"player mac"`.
- Kết quả: `Builds/<Windows|macOS>/TinySiegeLive/` = game + scenarios/ + assets/audio/ + bridge/ (kèm node_modules, không có .env) + start.bat/start-simulate.bat (Windows) hoặc start.command (Mac) + HUONG-DAN.txt. Thư mục Builds/ không commit.
- Game tìm dữ liệu theo GamePaths: cạnh .exe → cạnh .app → repo (Editor) → StreamingAssets.
- Cửa sổ bản build: 9:16 lớn nhất vừa màn hình; F2 = đúng 1080x1920.
- Tự kiểm tra bản build: `<game> -selftest <thư mục> 25` → selftest.txt + selftest.png rồi tự tắt.
- Bridge trên Windows/Linux giữ MP3 của giọng Google (không có afconvert); Unity phát MP3.
- Sau khi cài module build mới phải khởi động lại Unity, nếu không Unity báo build OK mà không xuất file.
- Bản Windows CHƯA chạy thử trên máy Windows thật (chỉ thử bản macOS cùng mã nguồn).

## Lính tự do (2026-12-05)
Khi phòng vắng, game tự gọi vài tốp "lính tự do" (tên xám: Lính tự do / Quân đánh thuê / Lính hoang) để bàn không trống.
- KHÔNG giả người xem: tên rõ là quân của game, id nội bộ bắt đầu `npc:`. Không vào thống kê, XP, cấp, bảng xếp hạng, không đổi máu thành thích ứng, không kéo dài sảnh chờ, không được "trả thù".
- Rút dần: số tốp = maxSquads × (1 − người xem thật đang có lính / fullAtViewers); đủ người thì không gọi thêm.
- Không phá được thành: sát thương × 0.5 và không đánh thành xuống dưới 50% máu (chỉ người xem thật mới thắng).
- Người xem comment join → nhận ngay 1 tốp đang đứng trên bàn (đổi tên, hồi đầy máu), banner "X thay chỗ …".
- Lời mời "Comment join để thay chỗ lính tự do!" mỗi 25s; tay trêu lính tự do (scenarios/free_army_tease.json, trigger `only_free_army`, target `free_army_unit`).
- Chỉnh trong EngagementConfig → "Lính tự do". Lệnh tự động: `freearmy on|off` (status có dòng freeArmy).
- `--simulate` của bridge tạo tên người xem giả: chỉ để test, KHÔNG bật khi live thật.

## Lớp hài hước – FunFx (2026-12-05)
`UI/FunFx.cs` + `Config/FunConfig.asset` (chỉnh chữ, tỉ lệ, giới hạn trong asset):
- Comment của người xem hiện thành bóng thoại trên đầu lính của họ (đã lọc tục ở bridge, comment bị gắn cờ thì không hiện; chặn markup).
- Lính bị búng/đập la hét ("Áaaa!", "Mẹ ơiii!"…), tiếng huýt sáo bay + "boing" khi rơi xuống; bị nhón thì kêu "Thả tui ra!".
- Chữ tượng thanh: BÚNG!/TẠCH! (búng), RẦM!!/UỲNH!! (đập), "TRÚNG N ĐỨA!" khi đập trúng ≥3.
- Đo bay xa theo cm bàn thật (10cm/đơn vị), "RỚT KHỎI BÀN!"; kỷ lục ván → banner + dòng "Bay xa nhất" ở màn kết quả (chỉ người xem thật).
- Lực búng ngẫu nhiên + 12% "SIÊU BÚNG!!!" (HandConfig flickPowerRange / superFlickChance) để kỷ lục có đua.
- Số sát thương "-N" gộp mỗi 0.35s trên thành.
- Âm thanh mới (tools/audio/make_sfx.py): whee, boing, pop, record.
