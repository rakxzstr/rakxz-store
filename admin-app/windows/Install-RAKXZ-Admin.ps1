$ErrorActionPreference = "Stop"

try {
    $source = Join-Path $PSScriptRoot "RAKXZ-Admin.exe"
    if (-not (Test-Path -LiteralPath $source)) {
        throw "RAKXZ-Admin.exe tidak ditemukan. Ekstrak seluruh isi ZIP terlebih dahulu."
    }

    $installDir = Join-Path $env:LOCALAPPDATA "Programs\RAKXZ Admin"
    New-Item -ItemType Directory -Force -Path $installDir | Out-Null
    $installedExe = Join-Path $installDir "RAKXZ-Admin.exe"
    Copy-Item -LiteralPath $source -Destination $installedExe -Force

    $desktop = [Environment]::GetFolderPath("Desktop")
    $startMenu = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
    New-Item -ItemType Directory -Force -Path $startMenu | Out-Null

    $shell = New-Object -ComObject WScript.Shell
    foreach ($shortcutPath in @(
        (Join-Path $desktop "RAKXZ Admin.lnk"),
        (Join-Path $startMenu "RAKXZ Admin.lnk")
    )) {
        $shortcut = $shell.CreateShortcut($shortcutPath)
        $shortcut.TargetPath = $installedExe
        $shortcut.WorkingDirectory = $installDir
        $shortcut.Description = "Buka panel admin RAKXZ"
        $shortcut.IconLocation = "$installedExe,0"
        $shortcut.Save()
    }

    Start-Process -FilePath $installedExe
    exit 0
}
catch {
    [System.IO.File]::WriteAllText((Join-Path $env:TEMP "rakxz-admin-install-error.txt"), $_.Exception.Message)
    exit 1
}
