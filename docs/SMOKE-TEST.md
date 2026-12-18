# Smoke test agm-panel 0.1.0 (2026-12-18)

Môi trường: Windows 11, Obsidian vault `Learning`, `agm` 0.12.0 chạy trên Windows,
ba symlink (`main.js`, `manifest.json`, `styles.css`) trong `.obsidian/plugins/agm-panel/`.

## Đã xác nhận (người dùng báo)
- Bật plugin trong Community plugins, mở bằng lệnh "Mở agm-panel": panel hiện.
- Đủ 6 khối (daemon, inbox, ps, quota, sys, policy); số liệu khớp dữ liệu thật của `agm`.
- Đã bấm `Done` trên một mục inbox.

## Chưa xác nhận / còn mở
- Sau `Done`, kiểm tra độc lập (`agm inbox --json`) vẫn trả 7 mục, bằng lúc trước khi thử.
  Chưa rõ vì có mục mới đến cùng lúc hay `Done` chưa làm giảm số đếm. Cần đối chiếu:
  ID mục đã bấm có còn trong `agm inbox` không.
- Ẩn/hiện panel, chủ đề sáng/tối, độ rộng 280–400 px, Settings + tải lại: chưa có kết quả.
- Chưa thử (có chủ đích, đổi trạng thái thật): `Reply`, `daemon stop/restart`, `policy on/off`, `Manage`.

## Lưu ý an toàn
`agm reply` gõ thẳng vào terminal `hc` thật; không thử với địa chỉ terminal đang dùng.
