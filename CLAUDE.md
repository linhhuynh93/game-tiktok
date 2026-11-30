# Tiny Siege Live – Game tương tác TikTok Live

## Mô tả dự án
Game tower defense trên mặt bàn, phát trên TikTok Live (khung dọc 1080x1920).
- Góc nhìn: góc nhìn thứ nhất từ mắt người đứng ở cuối bàn, nhìn xuống mặt bàn gỗ thật (giống game AR Meta Quest gốc).
- Người xem comment/tặng quà → spawn lính tí hon mang TÊN người xem, tấn công lâu đài giữa bàn.
- "Streamer" là một BÀN TAY KHỔNG LỒ 3D chạy TỰ ĐỘNG theo kịch bản: búng, nhón, đập lính và phát câu thoại (vd: "Mày hả bưởi").
- Lính bị bắt có thể đặt lên tháp → đổi phe thành quân phòng thủ (vẫn giữ tên người xem).
- Chế độ đang làm: **Chat công, streamer (bàn tay tự động) thủ**.

## Kiến trúc
```
TikTok Live → bridge/ (Node.js, tiktok-live-connector) → WebSocket ws://localhost:8765 → unity/ (Unity 6)
```
- `bridge/`  : Node.js. Nhận sự kiện TikTok (comment, gift, like, follow, share, join) và chuẩn hóa thành JSON gửi qua WebSocket. Có chế độ GIẢ LẬP (`--simulate`) để test không cần live.
- `unity/`   : Project Unity 6 (URP). Game chính.
- `scenarios/`: Kịch bản của bàn tay tự động, dạng JSON (data-driven, KHÔNG hardcode trong C#).
- `assets/audio/`: Câu thoại thu âm thật (.wav), đặt tên theo id câu thoại.
- `assets/video/`: Video nền mặt bàn thật.

## Định dạng sự kiện (bridge → Unity)
```json
{ "type": "gift", "user": { "id": "123", "name": "Lan_99", "avatar": "url" }, "gift": { "name": "Rose", "coins": 1, "count": 5 }, "ts": 1733000000 }
```
`type` ∈ comment | gift | like | follow | share | join.

## Định dạng kịch bản (scenarios/*.json)
Mỗi kịch bản: trigger → chọn mục tiêu → hành động tay → thoại → hiệu ứng, có cooldown và trọng số.
```json
{
  "id": "flick_big_gifter",
  "trigger": { "event": "gift", "minCoins": 100 },
  "target": "event_user_unit",
  "action": "flick",
  "lines": ["may_ha_buoi_01", "may_ha_buoi_02"],
  "vfx": "dust_poof",
  "cooldownSec": 8,
  "weight": 1.0,
  "priority": 5
}
```
action ∈ flick | pinch | slam | point | wave | thumbs_up | grab_to_tower.

## Quy ước
- Code C#: namespace `TinySiege`, mỗi hệ thống một thư mục trong `unity/Assets/_Game/Scripts/` (Bridge, Director, Hand, Units, Castle, UI, Audio).
- Mọi giá trị cân bằng (máu, sát thương, quà → số lính) để trong ScriptableObject hoặc JSON, không hardcode.
- Tên người xem hiển thị bằng TextMeshPro, font phải hỗ trợ đầy đủ tiếng Việt.
- LỌC tên/comment tục tĩu trước khi hiển thị hoặc đọc TTS.
- Hiệu năng mục tiêu: 60fps ở 1080x1920 với 300 lính trên màn hình trên MacBook Apple Silicon.
- Commit git sau mỗi tính năng hoạt động; không commit file .env hay mật khẩu.

## Công cụ đã nối (MCP)
- Unity (MCP for Unity – Coplay): thao tác scene, script, đọc console.
- Blender (blender-mcp): chỉnh model/animation bàn tay, xuất FBX vào `unity/Assets/_Game/Art/`.
- OBS (obs-studio-mcp): scene và stream.

## Ngôn ngữ
Trao đổi với người dùng bằng tiếng Việt. Code và tên biến bằng tiếng Anh.