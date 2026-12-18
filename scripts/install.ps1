<#
.SYNOPSIS
  Cài agm-panel vào một vault Obsidian: đúng ba file main.js, manifest.json, styles.css.

.PARAMETER Vault
  Thư mục gốc của vault (thư mục chứa .obsidian). Bắt buộc.

.PARAMETER Mode
  Link (mặc định): symlink, cần Developer Mode hoặc quyền Administrator.
  Copy: sao chép, phải chạy lại sau mỗi lần build.
  Script KHÔNG tự đổi từ Link sang Copy khi symlink bị từ chối.

.PARAMETER Source
  Thư mục chứa ba file đã build. Mặc định: thư mục cha của scripts\.

.PARAMETER Force
  Cho phép thay file đã có trong thư mục plugin đích.

.EXAMPLE
  .\scripts\install.ps1 -Vault 'D:\Obsidian\Learning'
  .\scripts\install.ps1 -Vault 'D:\Obsidian\Other' -Mode Copy
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Vault,
  [ValidateSet('Link', 'Copy')][string]$Mode = 'Link',
  [string]$Source = (Split-Path -Parent $PSScriptRoot),
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$files = 'main.js', 'manifest.json', 'styles.css'   # chỉ ba file này, không bao giờ cả thư mục dự án
$pluginId = 'agm-panel'

function Fail([string]$msg) { Write-Error $msg; exit 1 }

$Source = (Resolve-Path -LiteralPath $Source).Path
if (-not (Test-Path -LiteralPath $Vault -PathType Container)) { Fail "Vault không tồn tại: $Vault" }
$Vault = (Resolve-Path -LiteralPath $Vault).Path
if (-not (Test-Path -LiteralPath (Join-Path $Vault '.obsidian') -PathType Container)) {
  Fail "Không phải vault Obsidian (thiếu thư mục .obsidian): $Vault"
}

$missing = $files | Where-Object { -not (Test-Path -LiteralPath (Join-Path $Source $_) -PathType Leaf) }
if ($missing) {
  Fail ("Thiếu file nguồn: {0}. Chạy 'npm ci' rồi 'npm run build' trong {1} trước." -f ($missing -join ', '), $Source)
}

if (Get-Process -Name Obsidian -ErrorAction SilentlyContinue) {
  Write-Warning 'Obsidian đang chạy. Nên đóng Obsidian trước, rồi mở lại để nhận plugin.'
}

$dst = Join-Path $Vault ".obsidian\plugins\$pluginId"
New-Item -ItemType Directory -Force $dst | Out-Null

foreach ($f in $files) {
  $from = Join-Path $Source $f
  $to = Join-Path $dst $f
  if (Test-Path -LiteralPath $to) {
    if (-not $Force) { Fail "Đã tồn tại: $to (dùng -Force để thay)" }
    Remove-Item -LiteralPath $to -Force
  }
  if ($Mode -eq 'Link') {
    try {
      New-Item -ItemType SymbolicLink -Path $to -Target $from -ErrorAction Stop | Out-Null
    } catch {
      Fail "Không tạo được symlink cho $f ($($_.Exception.Message)). Bật Developer Mode hoặc chạy lại với -Mode Copy."
    }
  } else {
    Copy-Item -LiteralPath $from -Destination $to
  }
  Write-Host ("{0,-5} {1}" -f $Mode.ToUpper(), $to)
}

Write-Host "Xong. Mở Obsidian > Settings > Community plugins, bật '$pluginId', rồi chạy lệnh 'Mở agm-panel'."
