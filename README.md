# Castle War

Trò chơi mô phỏng trận **Castle War** portrait 9:16: hai đội **LAM (Blue)** và **Đỏ (Red)**, bản đồ **MOBA ba làn cong** (MAP 02), server Node authoritative, client React + React Three Fiber.

**Trạng thái:** đã triển khai client/server, tạo build thành công và khởi động cục bộ. **Chưa kiểm thử nghiệm thu** theo yêu cầu người dùng.

## Yêu cầu

- **Node.js ≥ 20**
- Thư mục dự án: `/Users/macbook/Documents/source/castle-war`

## Cài đặt & chạy dev

```bash
cd /Users/macbook/Documents/source/castle-war
npm install
npm run dev
```

Mở **http://127.0.0.1:5173** — Vite proxy WebSocket và `/api` tới server **127.0.0.1:3001**.

1. Tab dashboard tự kết nối `observeOnly` (không spawn nhân vật lạ).
2. Lần đầu thử **giành quyền chủ phòng** (nếu chưa có owner).
3. Chọn dân số bot / bật demo → **Bắt đầu trận**.

**OBS:** mở `http://127.0.0.1:5173/?obs=1` (hoặc link trong khung game) — chỉ khung 9:16, letterbox đen; session OBS tách trong `sessionStorage` (không tranh owner).

## Build & production (một cổng)

```bash
npm run build
npm start
```

- Client build: `dist/client`
- Server emit: `dist/node`
- Mặc định **http://127.0.0.1:3001** — static client + `/ws` + `/api/events` + `/health`

Biến môi trường (tùy chọn):

| Biến | Ý nghĩa |
|------|---------|
| `PORT` / `SERVER_PORT` | Cổng HTTP/WS (mặc định 3001) |
| `EVENT_INGEST_TOKEN` | Bearer token cho `POST /api/events` |
| `STATIC_CLIENT_ROOT` | Thư mục static (mặc định `dist/client` cạnh build server) |

Node **không** tự đọc `.env` — dùng `export VAR=...` hoặc `node --env-file-if-exists=.env dist/node/server/index.js` nếu cần.

**Lưu ý:** trạng thái trận chỉ trong **RAM**; restart server mất match (mã nối lại phía client không khôi phục trạng thái server sau restart).

## TikTok LIVE / adapter HTTP (hợp đồng, chưa tích hợp thật)

Trình duyệt **không** POST trực tiếp. Bridge local gửi JSON chuẩn hóa:

```bash
curl -sS -X POST http://127.0.0.1:3001/api/events \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer $EVENT_INGEST_TOKEN" \
  -d '{
    "kind": "comment",
    "source": "tiktok-bridge",
    "eventId": "evt-001",
    "userId": "tt-user-1",
    "displayName": "Viewer",
    "text": "ATTACK"
  }'
```

Các `kind`: `comment`, `like`, `follow`, `gift` (xem `src/shared/types.ts`). Dashboard dùng **mô phỏng** qua WebSocket `injectMockEvent` khi bật demo + owner.

Giới hạn 100–500 người: thiết kế hướng tới capacity shared config; **không** benchmark FPS/QA trong repo.

## Điều khiển / lệnh khán giả

- `ATTACK` — đẩy theo làn hiện tại, ưu tiên trụ địch phía trước
- `DEFEND` — về trụ trong của làn, đánh xâm nhập
- `GATE` / `CORE` — tiến theo MID tới cổng/lõi địch (sau khi cổng gãy với lõi)
- `TOP` / `MID` / `BOT` — đổi làn qua đường rừng/sông (graph chung, không dịch chuyển tức thì)
- `SKILL` — ép dùng kỹ năng lớp khi đủ năng lượng

Bản đồ MOBA cong: xem minimap trên HUD và `docs/MAP_DESIGN.md`.

## Scripts

| Script | Mô tả |
|--------|--------|
| `npm run dev` | Server + Vite |
| `npm run build` | Biên dịch TypeScript client/server và đóng gói Vite |
| `npm start` | Production server + static |
| `npm run test:mcp` | MCP runner test (giữ nguyên) |
| `npm run mcp:castle-war` | MCP server |

## Tài liệu

- `docs/MAP_DESIGN.md` — MAP 02 MOBA lanes & navigation
- `docs/PROJECT_STATUS.md` — tiến độ
- `docs/TASKS.md` — việc còn lại
- `docs/QA_REPORT.md` — chưa chạy QA