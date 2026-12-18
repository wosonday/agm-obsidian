# Hợp đồng CLI `agm` 0.12.0 (đã kiểm chứng)

Kiểm chứng ngày 2026-12-18 trên Windows, `agm.exe` 0.12.0. Các lệnh thay đổi trạng thái chạy với
`AGM_HOME` trỏ vào thư mục tạm (DB trống), stdin đóng; đã xác nhận `agm policy status` của DB thật không đổi.

| Lệnh (sau `agm.exe`) | Thành công | Lỗi |
|---|---|---|
| `daemon status --json` | exit 0; chạy: `{"interval","pid","running":true,"start_time","started_ms","version"}`; tắt: `{"running":false,"stale_pid":<null hoặc object>}` | |
| `inbox --json` | exit 0; mảng, **chỉ mục chưa xử lý** (`--all` mới có mục đã xử lý) | |
| `policy status --json` | exit 0; `{"enabled": true}` | |
| `policy off --json` | exit 0; `{"enabled": false}` (có JSON, không hỏi `y`) | |
| `policy on --json` | exit 0; `{"enabled": true}` | |
| `done <ID> --json` | (chưa thử với ID thật; không làm trên DB thật) | ID không tồn tại: exit **1**, stderr `agm: error: không có mục hộp thư #<ID>`, stdout rỗng |
| `reply <ID> <TEXT>… --json` | (chưa thử với ID thật) | ID không tồn tại: exit **1**, stderr như trên, stdout rỗng |
| `manage <TARGET> [--off] --json` | (chưa thử với terminal thật) | terminal lạ: exit **1**, stderr `agm: error: không biết terminal <T> (chạy \`agm daemon\` hoặc \`agm ps\` trước)` |
| `daemon --bg` / `daemon stop` / `daemon restart` | **chưa thử** (sẽ ảnh hưởng daemon thật); cú pháp theo `--help` | |

Hệ quả cho plugin:
- Lỗi của `agm` nằm ở **stderr + exit ≠ 0**, stdout rỗng, không phải JSON. Runner phải coi exit ≠ 0 là lỗi bất kể stdout.
- Thông báo lỗi bằng tiếng Việt, UTF-8; có thể hiển thị nguyên văn (đã cắt ngắn).
- Thành công của `policy on|off` có JSON; thành công của `done`/`reply`/`manage`/`daemon` **chưa biết** có JSON hay stdout rỗng: Actions phải chấp nhận exit 0 + stdout rỗng là thành công và luôn đọc lại trạng thái bằng `refresh`.
- `DaemonStatus.stale_pid` có thể là `null` hoặc object `{pid, interval, start_time, started_ms, version}`.
- Chưa có bằng chứng `reply` tới terminal đang `working` bị `agm` chặn hay xếp hàng; UI giữ bước xác nhận.

## Kết quả bổ sung (cùng ngày, sau khi Codex xây xong)

Thử trên `AGM_HOME` tạm với mục inbox tạo bằng `agm send user --type QUESTION …`:

| Lệnh | Kết quả thành công (exit 0) |
|---|---|
| `done <ID> --json` | JSON `{"done": <ID>}`; chạy lại lần hai vẫn exit 0 (idempotent) |
| `reply <ID> <TEXT> --json` | **chữ thường**, không phải JSON: `Replied to #<ID>.` |
| `daemon --bg` | chữ thường: `agm daemon started (pid N, interval 10s, log …)` |
| `daemon restart` | chữ thường: `stopped` rồi dòng `agm daemon started …` |
| `daemon stop` | chữ thường: `stopped` |
| `manage <T> --json` | terminal lạ: exit 1 (đã ghi ở bảng trên); trường hợp thành công chưa thử |

Hệ quả: lệnh thay đổi trạng thái **thành công = exit 0**, bất kể stdout là JSON hay chữ. Runner chỉ đòi JSON với lệnh đọc
(`daemon status`, `inbox`, `ps`, `quota`, `sys`, `policy status`).

**Cảnh báo an toàn:** `AGM_HOME` chỉ cô lập CSDL của `agm`, **không** cô lập terminal của `hc`. `agm reply` gõ chữ vào
terminal thật có địa chỉ đó. Lần thử `reply` đã gõ nhầm "xin-chao" vào terminal `t1db` (phiên đang chạy), vì `agm send`
lấy `from` là terminal hiện tại. Không bao giờ thử `reply` với địa chỉ terminal thật; chỉ thử với ID không tồn tại.
