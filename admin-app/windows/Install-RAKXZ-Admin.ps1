param()

$ErrorActionPreference = "Stop"
$source = Join-Path $PSScriptRoot "RAKXZ-Admin.exe"
if (-not (Test-Path $source)) {
    Write-Host "RAKXZ-Admin.exe tidak ditemukan. Ekstrak seluruh ZIP terlebih dahulu." -ForegroundColor Red
    Read-Host "Tekan Enter untuk keluar"
    exit 1
}

$installDir = Join-Path $env:LOCALAPPDATA "Programs\RAKXZ Admin"
New-Item -ItemType Directory -Force -Path $installDir | Out-Null
Copy-Item $source (Join-Path $installDir "RAKXZ-Admin.exe") -Force

$desktop = [Environment]::GetFolderPath("Desktop")
$startMenu = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
New-Item -ItemType Directory -Force -Path $startMenu | Out-Null

$shell = New-Object -ComObject WScript.Shell
foreach ($shortcutPath in @(
    (Join-Path $desktop "RAKXZ Admin.lnk"),
    (Join-Path $startMenu "RAKXZ Admin.lnk")
)) {
    $shortcut = $shell.CreateShortcut($shortcutPath)
    $shortcut.TargetPath = Join-Path $installDir "RAKXZ-Admin.exe"
    $shortcut.WorkingDirectory = $installDir
    $shortcut.Description = "Buka panel admin RAKXZ"
    $shortcut.IconLocation = (Join-Path $installDir "RAKXZ-Admin.exe") + ",0"
    $shortcut.Save()
}

Start-Process (Join-Path $installDir "RAKXZ-Admin.exe")
Write-Host "RAKXZ Admin berhasil dipasang. Shortcut tersedia di Desktop dan Start Menu." -ForegroundColor Green
