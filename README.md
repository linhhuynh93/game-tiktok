# Tiny Siege Live

Game thủ thành trên mặt bàn cho TikTok Live (dọc 1080x1920). Người xem comment/tặng quà để spawn lính
tí hon mang tên mình đánh lâu đài; một bàn tay khổng lồ tự động búng/nhón/đập lính theo kịch bản.

Xem [CLAUDE.md](CLAUDE.md) (quy ước kỹ thuật) và [HANDOFF.md](HANDOFF.md) (thiết kế & lộ trình).

| Thư mục | Nội dung |
|---|---|
| `bridge/` | Node.js: TikTok Live / giả lập → WebSocket `ws://127.0.0.1:8765` ([README](bridge/README.md)) |
| `unity/` | Project Unity 6 (URP) – tạo bằng Unity Hub vào đúng thư mục này |
| `scenarios/` | Kịch bản bàn tay tự động (JSON) |
| `assets/audio/lines/` | Câu thoại thu âm (.wav, tên = id câu thoại) |
| `assets/video/` | Video nền mặt bàn |
| `docs/` | Tài liệu thiết kế |

Chạy nhanh: `cd bridge && npm install && npm run simulate`.

Binary lớn (fbx, png, wav, mp4, font…) đi qua Git LFS (xem `.gitattributes`).
