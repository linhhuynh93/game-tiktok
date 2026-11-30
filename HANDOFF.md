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

## 7. Tình trạng hiện tại (30/11/2026)
Đã cài trên Mac: git 2.56, git-lfs, Node 26, npm 11, Python 3.15, uv/uvx 0.13, Claude Code 2.1, Unity Hub, VS Code, Blender, OBS.
Chưa có: Audacity (tùy chọn), Unity 6 LTS editor (người dùng tự cài qua Unity Hub).
Thư mục dự án: `~/Documents/source/game-tiktok`.
MCP cần nối: Unity (CoplayDev MCP for Unity), Blender (`uvx blender-mcp`), OBS (`uvx obs-studio-mcp`).

---

## 8. Việc tiếp theo (theo thứ tự)
1. Khung project: `bridge/`, `scenarios/`, `unity/`, `assets/`, `docs/`; `.gitignore` cho Unity + Node; git init.
2. Bridge Node.js: kết nối TikTok + chế độ `--simulate` (nút/CLI bắn comment, quà, like giả) → WebSocket `ws://localhost:8765`.
3. Unity: scene Main – mặt bàn placeholder, camera góc nhìn như video, lâu đài placeholder, nhận WebSocket, spawn lính có tên.
4. Lính: di chuyển về lâu đài, đánh lâu đài, máu lâu đài, đợt/timer, thắng thua.
5. Bàn tay: model + IK + 3 hành động đầu tiên (flick, pinch, slam) + ragdoll.
6. Director + 15–20 kịch bản mẫu (kèm câu thoại kiểu "Mày hả bưởi") → người dùng duyệt giọng điệu.
7. Tù binh đổi phe, màn MVP, UI banner quà.
8. Đồ họa thật: quay nền bàn, fSpy, ánh sáng, asset lính, viền tay.
9. Âm thanh: thu thoại, TTS tên, lọc từ cấm.
10. OBS + chạy thử live riêng tư.