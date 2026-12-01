# bridge – TikTok Live → WebSocket

Nhận sự kiện TikTok Live (qua `tiktok-live-connector`, thư viện **không chính thức**), chuẩn hóa,
lọc từ tục, rồi phát JSON qua WebSocket `ws://127.0.0.1:8765` cho Unity.

## Cài & chạy
```bash
cd bridge
npm install
npm run simulate                 # giả lập, bấm phím để bắn sự kiện
npm run simulate -- --auto --rate 5   # tự bắn ngẫu nhiên 5 sự kiện/giây
npm start -- --user <tiktok_username> # live thật (hoặc đặt TIKTOK_USERNAME trong bridge/.env)
npm test
```
Xem dữ liệu như Unity nhận: `node src/tail.js` (một terminal khác).

Phím tắt giả lập: `c` comment · `j` join · `l` like · `f` follow · `s` share · `g/m/b` quà nhỏ/vừa/lớn ·
`x` combo quà · `t` storm 300 lính · `a` bật/tắt auto · `+/-` tốc độ · `v` bật/tắt log · `q` thoát.

## Cấu hình
- `bridge/.env` (copy từ `/.env.example`): `TIKTOK_USERNAME`, `TIKTOK_SIGN_API_KEY` (tùy chọn), `BRIDGE_PORT`,
  `TIKTOK_TTS_SESSIONID` (giọng đọc TikTok; để trống = giọng macOS "Linh").
- Nghe thử giọng TTS: `npm run tts -- "Mày hả bưởi"`.
- `config/banned-words.txt`: từ cấm. Từ **có dấu** khớp nguyên từ; từ **không dấu** khớp sau khi bỏ dấu
  (≥4 ký tự còn bắt cả khi viết dính/chèn dấu chấm). Tên tục → `Lính #1234`; comment tục → `***`.
- `config/simulator.json`: tên người xem giả, câu comment, danh sách quà, trọng số chế độ auto.

## Giao thức (bridge → Unity)
Mỗi message là một object JSON:
```json
{ "type": "gift", "user": { "id": "123", "name": "Lan_99", "handle": "lan99", "avatar": "https://..." },
  "ts": 1733000000, "seq": 42, "source": "tiktok",
  "gift": { "id": "5655", "name": "Rose", "coins": 1, "count": 5, "totalCoins": 5 } }
```
| type | payload thêm |
|---|---|
| `comment` | `comment: { text }` |
| `gift` | `gift: { id, name, coins, count, totalCoins }` — `coins` là giá 1 quà; combo đã được gộp (chỉ gửi khi combo kết thúc) |
| `like` | `like: { count, total }` |
| `follow`, `share`, `join` | — |

- `user.filtered` / `comment.filtered` = `true` khi đã bị lọc (không nên đọc TTS nguyên văn).
- `source` ∈ `tiktok` | `sim` | `inject`. `ts` tính bằng giây, `seq` tăng dần.
- Message không phải gameplay (Unity có thể bỏ qua): `{"type":"hello", ...}` khi vừa nối,
  `{"type":"status","state":"connecting|connected|offline|disconnected|stream_end|error|viewers|simulating"}`.

## Unity → bridge (chỉ khi `--simulate` hoặc `--allow-inject`)
Gửi `{"type":"inject","event":{...}}` để bắn sự kiện giả (cùng định dạng ở trên, không cần `ts/seq`),
tiện làm phím nóng cho người trực. Sự kiện inject vẫn đi qua bộ lọc.

## Lưu ý
- Thư viện TikTok có thể hỏng khi TikTok đổi giao thức → phiên bản được ghim (`2.5.0`); cập nhật có kiểm tra.
- Bridge chỉ lắng nghe `127.0.0.1`; dùng `--host 0.0.0.0` nếu Unity chạy ở máy khác.
- Tự kết nối lại: mất mạng (5s → 60s), chưa live / hết live (30s).
