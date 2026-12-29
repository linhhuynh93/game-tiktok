#!/bin/bash
# Mở màn hình game trong cửa sổ Edge riêng, không bị đứng khi cửa sổ bị che.
# Dùng hồ sơ Edge riêng vì các cờ dưới đây chỉ có tác dụng khi Edge khởi động mới.
URL="${1:-http://localhost:3939/game.html}"
PROFILE="${SCREEN_PROFILE:-$HOME/Library/Application Support/tiktok-live-edge}"
if ! curl -s -o /dev/null -m 3 "$URL"; then
  echo "Chưa thấy app ở $URL. Hãy chạy 'npm start' ở một cửa sổ Terminal khác trước."; exit 1
fi
if pgrep -f -- "--user-data-dir=$PROFILE" > /dev/null; then
  echo "Màn hình game đang mở sẵn. Đóng cửa sổ đó (Cmd+Q) rồi chạy lại nếu muốn mở mới."; exit 0
fi
open -na "Microsoft Edge" --args \
  --user-data-dir="$PROFILE" --no-first-run --no-default-browser-check \
  --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling \
  --autoplay-policy=no-user-gesture-required \
  --window-size=540,960 $SCREEN_EXTRA --app="$URL"
echo "Đã mở màn hình game."
