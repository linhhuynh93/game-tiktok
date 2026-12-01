# Kịch bản thu âm

Thu các câu ở bảng 1 bằng giọng thật, lưu vào thư mục này, **tên file = id** (vd `tim_01.wav`).
Muốn nhiều cách đọc cho một câu: `tim_01.wav`, `tim_01-2.wav`, `tim_01-3.wav` (game chọn ngẫu nhiên).
Định dạng: WAV/OGG/MP3, mono, 44.1 kHz, cắt sát đầu đuôi, không nhạc nền. Không cần mở lại Unity: bấm Play là nhận.
Câu ở bảng 2 có tên người xem nên luôn đọc bằng TTS (giọng Linh của macOS, chỉnh ở bridge/config/tts.json).
Câu chưa thu: game đọc tạm bằng TTS (tắt ở AudioConfig → ttsForMissingRecordings).

## 1. Cần thu (0/32 đã có)

| id | câu | đã thu |
|---|---|---|
| `join_02` | Thêm một đứa nữa hả? Lại đây! |  |
| `bung_02` | Muốn bị búng hả? Có ngay! |  |
| `cuoi_01` | Cười gì đó? Chút nữa khóc nha! |  |
| `cuoi_02` | Cười đi, cười nữa đi! |  |
| `tim_01` | Tim nhiều quá, tay mỏi rồi nè! |  |
| `tim_02` | Cảm ơn tim nha cả nhà! |  |
| `may_ha_buoi_01` | Mày hả bưởi? |  |
| `catapult_02` | Kéo cả máy bắn đá tới hả? Để tao lo! |  |
| `gate_01` | Đừng hòng phá cổng! |  |
| `gate_02` | Húc cổng nhà ai đó?! |  |
| `shove_01` | Lùi lại coi! |  |
| `shove_02` | Đẩy chỗ khác chơi! |  |
| `treb_hit_01` | Đập cho bõ ghét! |  |
| `treb_hit_02` | Cái máy to nhất phải đập trước! |  |
| `crowd_01` | Đông dữ ta… ĐẬP! |  |
| `crowd_02` | Bu đông vậy hả? Bẹp hết! |  |
| `crowd_03` | Xếp hàng gọn gàng cho tao đập nè! |  |
| `castle_half_01` | Thành tao mà dám đụng hả?! |  |
| `castle_half_02` | Mất nửa thành rồi, nổi điên nè! |  |
| `castle_low_01` | Cứu! Cứu thành! |  |
| `castle_low_02` | Sắp sập rồi, đập hết! |  |
| `idle_pinch_01` | Để coi đứa nào xui nè… |  |
| `idle_pinch_02` | Bắt đại một đứa! |  |
| `idle_flick_01` | Bay đi cưng~ |  |
| `idle_flick_02` | Tạch! |  |
| `idle_flick_03` | Một búng là về quê! |  |
| `wave_01` | Đợt mới tới rồi, vô đi! |  |
| `wave_02` | Tiếp đi chat ơi, chưa đủ đâu! |  |
| `win_01` | Thủ thành thành công! Hẹn ván sau nha chat! |  |
| `win_02` | Thành vẫn đứng! Chat thua rồi nha! |  |
| `lose_01` | Thua rồi… chat giỏi ghê! |  |
| `lose_02` | Thành sập rồi… ván sau phục thù! |  |

## 2. Đọc bằng TTS (26 câu)

| id | câu |
|---|---|
| `join_01` | Ê {name}, vô đây làm gì? |
| `join_03` | {name} tới rồi kìa, chuẩn bị bay nha! |
| `ga_01` | Ai gà? {name} hả?! |
| `ga_02` | Nói ai gà đó {name}? Bay! |
| `ga_03` | Gà mà búng bay xa vậy nè {name}! |
| `bung_01` | Chiều mày luôn {name}! |
| `tha_01` | Tha hả? Tha… nhưng lên tháp canh cho tao nha {name}! |
| `tha_02` | Xin tha thì đổi phe! {name} giờ là lính của tao! |
| `follow_01` | Cảm ơn {name} đã follow… nhưng không tha đâu nha! |
| `follow_02` | Follow rồi thì làm lính ngoan nha {name}! |
| `share_01` | {name} rủ thêm quân hả? Tới luôn! |
| `share_02` | Share cho cả làng vô bị búng hả {name}? |
| `may_ha_buoi_02` | {name} đó hả bưởi?! |
| `may_ha_buoi_03` | Tặng {gift} mà tưởng ngon hả {name}? |
| `catapult_01` | Máy bắn đá hả {name}? Đập! |
| `ram_01` | Xe phá thành của {name} hả? Bẹp! |
| `ram_02` | Đem xe húc cổng hả {name}? Mơ đi! |
| `trebuchet_01` | Ối {name} chơi lớn vậy?! |
| `trebuchet_02` | {name} ơi, cái máy to vậy… tao sợ quá hà! |
| `mvp_01` | {name} đánh thành nhiều nhất hả? Lên đây! |
| `mvp_02` | Bắt được thủ phạm rồi: {name}! |
| `tha_full_01` | Tháp đầy rồi, tha kiểu này nè {name}! |
| `capture_01` | Bắt được {name} rồi! Lên tháp bắn tụi nó cho tao! |
| `capture_02` | {name} từ giờ theo phe tao nha! |
| `capture_03` | Tù binh mới nè! Bắn đi {name}! |
| `capture_full_01` | Hết chỗ nhốt rồi… bay đi {name}! |
