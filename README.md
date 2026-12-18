# agm-obsidian (agm-panel)

Plugin Obsidian (chỉ desktop) hiển thị và điều khiển `agm` (agmag 0.12.0) trên Windows
từ một panel ở thanh bên phải. Plugin **chỉ gọi `agm` như một CLI**; không sửa mã nguồn hay dữ liệu của `agm`
ngoài các lệnh bạn bấm.

- Plugin id: `agm-panel` · phiên bản 0.1.0 · Obsidian ≥ 1.7.2
- Bản thiết kế: [`docs/DESIGN.md`](docs/DESIGN.md) · hợp đồng CLI đã kiểm chứng: [`docs/CLI-CONTRACT.md`](docs/CLI-CONTRACT.md)
- Kết quả smoke test: [`docs/SMOKE-TEST.md`](docs/SMOKE-TEST.md)

## Panel gồm gì

Sáu khối, làm mới định kỳ (mặc định 8 giây, chỉ khi panel đang hiển thị, giữ giá trị cũ nếu một lần lấy lỗi):

| Khối | Lệnh `agm` |
|------|-----------|
| daemon | `agm daemon status --json` |
| inbox | `agm inbox --json` (chỉ mục chưa xử lý) |
| ps | `agm ps --json` |
| quota | `agm quota --json` |
| sys | `agm sys --json` |
| policy | `agm policy status --json` |

Thao tác: `Done`, `Reply`, `Manage`, `daemon start/stop/restart`, `policy on/off`
(có hộp xác nhận cho daemon stop/restart và `policy on`).

## Yêu cầu

- Windows, Obsidian desktop.
- `agm` (agmag, công cụ riêng, **không nằm trong repo này**) đã cài trên Windows. Mặc định plugin tự dò `%USERPROFILE%\.cargo\bin\agm.exe`; nếu `agm.exe` ở nơi khác, nhập đường dẫn tuyệt đối trong Settings của plugin.
- Node.js 22+ và npm để build.

## Build

```bash
npm ci
npm test
npm run build      # typecheck + tạo main.js
```

Kết quả: `main.js` (không được commit). Plugin cần ba file: `main.js`, `manifest.json`, `styles.css`.

## Cài bằng BRAT (khuyến nghị cho người dùng)

1. Cài plugin **BRAT** (*Obsidian42 - BRAT*) từ Community plugins và bật nó.
2. Mở lệnh **"BRAT: Add a beta plugin for testing"** (`Ctrl+P`), nhập `wosonday/agm-obsidian`.
3. Bật **agm-panel** trong *Settings → Community plugins*, rồi chạy lệnh **"Mở agm-panel"**.

BRAT tải bản **Release mới nhất** (ba file `main.js`, `manifest.json`, `styles.css`) và tự cập nhật khi có release mới.

## Phát hành (dành cho người bảo trì)

```bash
npm ci && npm test && npm run build
# tăng "version" trong manifest.json, package.json và thêm vào versions.json
gh release create <version> main.js manifest.json styles.css --title "<version>" --notes "..."
```

Tag **phải trùng đúng** `version` trong `manifest.json` (ví dụ `0.1.0`, không có chữ `v`), và ba file phải là asset riêng của release.

## Cài thủ công vào vault (từ mã nguồn)

Dùng script (sau khi `npm run build`):

```powershell
.\scripts\install.ps1 -Vault '<vault>'                 # symlink, cần Developer Mode
.\scripts\install.ps1 -Vault '<vault>' -Mode Copy      # sao chép
```

Script chỉ nhận thư mục là vault (có `.obsidian`), không ghi đè file có sẵn nếu thiếu `-Force`,
và không tự chuyển từ symlink sang sao chép khi symlink bị từ chối.

Chỉ ba file `main.js`, `manifest.json`, `styles.css` được đưa vào
`<vault>\.obsidian\plugins\agm-panel\`. Đừng link cả thư mục dự án hay `node_modules`, vì Obsidian sẽ quét và bị treo.
Không bật Developer Mode thì dùng `-Mode Copy` (phải chạy lại sau mỗi lần build).

Cuối cùng, bật **agm-panel** trong *Settings → Community plugins* và mở panel bằng lệnh **"Mở agm-panel"** (`Ctrl+P`).

## Cài đặt trong plugin

- Đường dẫn `agm.exe` (phải là đường dẫn tuyệt đối tới `.exe`).
- Chu kỳ làm mới: 5–10 giây (mặc định 8).
- Danh sách file harness (`.toml`/`.md`) để mở nhanh từ panel.

## Trạng thái

Phiên bản 0.1.0, đang thử nghiệm. Đã kiểm chứng với dữ liệu thật: hiển thị đủ 6 khối. Các thao tác ghi
(`Done`, `Reply`, `Manage`, `daemon`, `policy`) mới được kiểm thử bằng test tự động và fixture, chưa được
xác nhận đầy đủ trên hệ thống thật. Chi tiết ở [`docs/SMOKE-TEST.md`](docs/SMOKE-TEST.md).

## Lưu ý an toàn

- `agm reply` **gõ trực tiếp vào terminal `hc` thật**. Đừng thử với địa chỉ terminal đang dùng.
- `daemon stop/restart` và `policy on/off` đổi trạng thái thật của `agm`.
- Plugin chạy `agm` bằng `execFile` (không qua shell), timeout 5 giây, và hiển thị dữ liệu bằng `textContent`.

## Giấy phép

[MIT](LICENSE)
