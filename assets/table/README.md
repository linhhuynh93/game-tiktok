# Nền bàn thật (bước 8)

Khi thư mục này có `plate.json`, menu **Tiny Siege/Build Main Scene** dùng ảnh bàn thật làm nền:
camera đặt theo fSpy, mặt bàn 3D trở thành "bắt bóng" (chỉ hiện bóng của lính/lâu đài/bàn tay),
tắt DOF và chỉnh màu để giữ nguyên màu ảnh. Xoá `plate.json` để quay lại bàn gỗ 3D.

## 1. Chụp ảnh
- Đứng ở cuối bàn, cầm điện thoại **dọc**, ngang tầm mắt người đứng (~1,6 m), chĩa xuống bàn
  giống góc nhìn trong game: thấy trọn mặt bàn, mép gần ở sát đáy khung, phía sau là phòng.
- Ống kính chính 1x (không góc rộng 0.5x), tắt HDR/chế độ chân dung, khoá lấy nét và phơi sáng.
- Dọn sạch mặt bàn. Đèn chính nên chiếu từ phía trước-trái hoặc trên cao (ghi lại hướng đèn).
- Ảnh sau 4:3 dọc là tốt nhất (game cắt hai bên còn 9:16). Đặt tên `table.jpg`.
- (Tuỳ chọn) quay thêm 1 video 10–20 giây giữ máy cố định bằng chân máy: để dành làm nền động sau.

## 2. Khớp camera bằng fSpy (https://fspy.io, miễn phí)
1. Mở `table.jpg` trong fSpy.
2. Vanishing point axes: **trục 1 = X** (hai cạnh ngang của bàn, trái→phải),
   **trục 2 = Y** (hai cạnh dọc của bàn, từ phía mình ra xa). Kéo các đường cho trùng mép bàn.
3. Principal point: để mặc định **Image midpoint**.
4. Kéo điểm gốc toạ độ (origin) vào **tâm mặt bàn**. Kiểm tra trục Z hướng lên trên.
5. Reference distance: dọc trục X, kéo thước đúng bề rộng bàn, nhập số **cm**.
6. File → Export → **Camera parameters (.json)**, lưu thành `table_camera.json` cạnh ảnh.

## 3. Cấu hình
Copy `plate.example.json` thành `plate.json`, sửa:
- `tableWidthCm`: bề rộng thật của bàn (cm). Game co giãn để bàn thật = bàn game.
- `lightEuler`: hướng đèn (độ) để bóng game cùng phía với bóng trong ảnh.
- `shadowAlpha`: độ đậm bóng (0–1).

Rồi chạy **Tiny Siege/Build Main Scene**.
