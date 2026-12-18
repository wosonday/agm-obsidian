# agm-panel: bảng điều khiển `agm` trong Obsidian (thiết kế)

Trạng thái: **đã duyệt** (người dùng, 2026-12-18). Ngày 2026-12-18.

Bổ sung sau khi kiểm chứng `agm 0.12.0` (cùng ngày, đã chạy thật các lệnh chỉ-đọc):
- Panel đọc thêm một khối thứ sáu: `agm policy status --json` → `{"enabled": true}`; nút dừng khẩn cấp hiển thị đúng trạng thái thật, không đoán.
- "Khởi động daemon" là `agm daemon --bg` (không có `daemon start`); dừng/restart là `agm daemon stop|restart`.
- `agm inbox --json` mặc định chỉ trả mục chưa xử lý; plugin không tự lọc lại.
- Hiển thị quota theo `left_percent`; dòng có `reset_passed: true` ghi rõ "đã qua mốc reset", vì `used_percent` lúc đó có thể gây hiểu nhầm là cạn quota.

## 1. Ý định và lý do

Người dùng điều phối nhiều agent bằng `agm` (agmag 0.12.0) trên `hc` (herdr-core), và dùng
Gjetr để xem herdr trong Obsidian. Gjetr không biết `agm` là gì nên người dùng không thấy
inbox, quota, tình trạng daemon và không thao tác được như trong `herdr-app`. Hậu quả đã
thấy thật: daemon `agm` trên Windows đang tắt (`running: false`, còn `stale_pid`) mà không
có chỗ nào báo.

`agm-panel` là một plugin Obsidian **riêng**, nhỏ, chỉ làm một việc: cho xem và thao tác
`agm` từ một view trong Obsidian. Quy tắc (quota, khóa nhánh, ngân sách) vẫn nằm trong `agm`;
plugin không giữ trạng thái riêng.

## 2. Mục tiêu / không phải mục tiêu / điều phải tránh

**Mục tiêu (v1)**
- Xem: tình trạng daemon, inbox (mục chưa xử lý), terminals (`agm ps`), quota (`agm quota`),
  tải máy (`agm sys`).
- Thao tác: `reply`, `done`, `manage`, `daemon` start/stop/restart, `policy` bật/tắt
  (nút dừng khẩn cấp).
- Mở nhanh file cấu hình harness (`~/.agmag/providers.toml`, `docs/*.md` của harness) từ panel,
  để người dùng chỉnh harness dựa trên cái đang thấy.

**Không phải mục tiêu (v1)**
- Không nhúng TUI hay terminal (Gjetr đã làm); không dùng luồng `hc events` (xem Cách B);
  không hỗ trợ điện thoại; không `kill`, `interrupt`, `cleanup` (xem mục 6).

**Điều phải tránh (thất bại dù chạy được)**
- Panel hiển thị dữ liệu cũ mà trông như mới. Dữ liệu cũ phải *nhìn thấy là cũ*.
- Panel tự hành động thay người dùng. Mọi thao tác là do người dùng bấm.
- Panel giữ bản sao trạng thái lệch với `agm`.

## 3. Ràng buộc

- Chỉ chạy trên desktop (`isDesktopOnly: true`), cần `child_process`.
- `agm` chạy bên Windows: mặc định `C:\Users\<user>\.cargo\bin\agm.exe`, đường dẫn đổi được
  trong cài đặt. `agm ps`/`quota` đã gộp cả tài khoản `win` lẫn `@wsl`, nên không cần gọi WSL.
- Chỉ gọi `agm` bằng `execFile` với mảng tham số (không qua shell); nội dung `reply` là tham số,
  không ghép vào chuỗi lệnh.
- Mọi lệnh có timeout; không bao giờ để hai lần làm mới chồng nhau.
- Chỉ đọc JSON (`--json`), không phân tích chữ hiển thị cho người.

## 4. Các cách đã cân nhắc

| Cách | Nội dung | Kết quả |
|---|---|---|
| **A. Plugin riêng, gọi `agm … --json` theo chu kỳ** | Làm mới mỗi 5–10 giây khi view đang hiện | **Đã chọn** (người dùng chọn, 2026-12-18) |
| B. Như A + luồng `hc events --json` | Làm mới ngay khi có thay đổi | Để sau, chỉ làm nếu thấy trễ khó chịu |
| C. Fork Gjetr, thêm panel | Dùng lại hạ tầng runtime | Loại: nhánh lệch với upstream (1.100+ commit), mã lớn |

## 5. Thiết kế

Cùng bộ công cụ với Gjetr cho dễ đọc mã của nhau: TypeScript, esbuild, vitest.

```
Runner   execFile(agm.exe, args) → JSON | lỗi có kiểu (không tìm thấy, timeout, JSON hỏng, exit≠0)
Poller   mỗi N giây gọi: daemon status, inbox, ps, quota, sys. Dừng khi view bị ẩn.
         Mỗi lệnh độc lập: một lệnh lỗi không làm mất các khối còn lại.
Model    kết quả mới nhất + thời điểm lấy + lỗi gần nhất cho từng khối
View     ItemView ở thanh bên phải, vẽ từ Model
Actions  reply/done/manage/daemon/policy → Runner → làm mới ngay khối liên quan
Settings đường dẫn agm.exe, chu kỳ làm mới, đường dẫn file harness muốn mở nhanh
```

Bố cục (phác thảo):

```
┌ agm-panel ──────────────────────── [Làm mới] ┐
│ ● Daemon: TẮT (pid cũ 20960)   [Khởi động]     │  ← đỏ, luôn ở trên cùng
│ ⏻ Dừng khẩn cấp (policy off)                   │
├ Inbox (5) ─────────────────────────────────────┤
│ t1c9 · rotation · đã đạt 91% ngữ cảnh…         │
│   [Trả lời…] [Xong] [Manage]                   │
├ Terminals (12) ────────────────────────────────┤
│ t1bt pwsh idle  D:\Project\…  turn 7           │
├ Quota ─────────────────────────────────────────┤
│ agy-gemini 5h  ▓░░░░ 0%                        │
│ agy-3p 5h      ▓░░░░ 10%   (cũ 6 ngày) ← xám   │
├ Máy: RAM 59% · CPU 14% · D: 54% ───────────────┤
└─────────────────────────────────────────────────┘
```

Quy tắc hiển thị:
- Khối nào lấy lỗi thì hiện lỗi ngay tại khối đó, kèm giá trị cũ ở dạng xám.
- Quota có `stale: true` (hoặc `observed_age_s` lớn) hiển thị xám kèm tuổi dữ liệu.
- Nút Khởi động/Dừng/Restart daemon luôn dùng `agm daemon …` (có sẵn `status|stop|restart|--bg`).
- Gửi `reply` luôn qua hộp thoại có nội dung; không có thao tác một-chạm gửi chữ tự soạn.

Kiểm thử: lưu mẫu JSON thật (đã lấy từ `agm inbox/ps/quota/sys --json`) làm fixture;
Runner nhận một hàm thực thi giả nên test không cần `agm` thật.

Nơi làm việc: thư mục dự án `D:\.harnessing\agm-panel`. Cài vào vault bằng cách liên kết
**riêng ba file** `main.js`, `manifest.json`, `styles.css` vào
`D:\Obsidian\Learning\.obsidian\plugins\agm-panel\`. Không liên kết cả thư mục dự án
(Gjetr cảnh báo `node_modules` làm Obsidian treo khi mở vault).

## 6. Các quyết định tôi tự đặt (bạn có thể sửa)

1. **v1 không có `kill`/`interrupt`/`cleanup`.** `agm` bắt gõ `y` với phiên Claude/Codex;
   chưa rõ nó có chấp nhận xác nhận khi chạy không tương tác hay không. Phải thử trước khi hứa.
2. **Có `policy` bật/tắt** vì là nút dừng khẩn cấp của harness và dễ giải thích.
3. Chu kỳ làm mới mặc định 8 giây, chỉ chạy khi view đang hiện.
4. Ngôn ngữ giao diện: tiếng Việt cho nhãn, giữ nguyên tên lệnh `agm`.

## 7. Để người xây dựng quyết định

- Hình dạng JSON của `agm workflow ls`, `agm branch get` và `agm budget` (chưa lấy mẫu); v1
  không bắt buộc hiển thị chúng.
- Cú pháp chính xác của `agm policy`, `agm manage`, `agm daemon restart` và mã thoát khi lỗi.
- Có cho `reply` gửi tới terminal đang `working` hay chặn; nên theo hành vi của `agm`.
- Bố cục chi tiết, màu sắc, chọn giữa bảng hay thẻ cho danh sách terminals.

## Cập nhật sau 0.1.0
- Mặc định xe là chuỗi rỗng: plugin tự dò `%USERPROFILE%\.cargo\bin\agm.exe` (`resolveExe`). Đường dẫn do người dùng nhập vẫn phải là `.exe` tuyệt đối.

