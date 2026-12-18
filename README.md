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
- `agm` đã cài và nằm ở đường dẫn tuyệt đối tới file `.exe` (đặt trong Settings của plugin).
- Node.js 22+ và npm để build.

## Build

```bash
npm ci
npm test
npm run build      # typecheck + tạo main.js
```

Kết quả: `main.js` (không được commit). Plugin cần ba file: `main.js`, `manifest.json`, `styles.css`.

## Cài vào vault

Dùng script (sau khi `npm run build`):

```powershell
.\scripts\install.ps1 -Vault '<vault>'                 # symlink, cần Developer Mode
.\scripts\install.ps1 -Vault '<vault>' -Mode Copy      # sao chép
```

Script chỉ nhận thư mục là vault (có `.obsidian`), không ghi đè file có sẵn nếu thiếu `-Force`,
và không tự chuyển từ symlink sang sao chép khi symlink bị từ chối.

Hoặc làm tay: chép hoặc tạo symlink **đúng ba file trên** vào `<vault>\.obsidian\plugins\agm-panel\`
(không link cả thư mục dự án hay `node_modules`).

```powershell
$src = '<đường dẫn repo này>'
$dst = '<vault>\.obsidian\plugins\agm-panel'
New-Item -ItemType Directory -Force $dst | Out-Null
foreach ($f in 'main.js','manifest.json','styles.css') {
  New-Item -ItemType SymbolicLink -Path "$dst\$f" -Target "$src\$f"   # cần Developer Mode
}
```

Không bật Developer Mode thì dùng `Copy-Item` thay cho symlink (phải chép lại sau mỗi lần build).
Rồi bật **agm-panel** trong *Settings → Community plugins* và mở bằng lệnh **"Mở agm-panel"**.

## Lưu ý an toàn

- `agm reply` **gõ trực tiếp vào terminal `hc` thật**. Đừng thử với địa chỉ terminal đang dùng.
- `daemon stop/restart` và `policy on/off` đổi trạng thái thật của `agm`.
- Plugin chạy `agm` bằng `execFile` (không qua shell), timeout 5 giây, và hiển thị dữ liệu bằng `textContent`.

## Giấy phép

[MIT](LICENSE)
