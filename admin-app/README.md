# RAKXZ Admin WebView

Aplikasi WebView terpisah untuk membuka panel admin RAKXZ STORE.

## Target
- Android APK (min Android 6.0 / API 23).
- Windows 10/11 x64 (.NET 8 WinForms + Microsoft Edge WebView2).

## Keamanan
- Aplikasi hanya membuka HTTPS pada host `rakxzstore.my.id`.
- Login tetap dilakukan di halaman admin; tidak ada password/token admin yang ditanam di aplikasi.
- Cookie/session dikelola oleh WebView dan backend tetap menentukan masa berlaku sesi.
- Windows membutuhkan Microsoft Edge WebView2 Runtime.

## Build otomatis
Push perubahan di folder `admin-app/` atau jalankan workflow **Build RAKXZ Admin Apps** dari tab Actions. APK dan paket Windows akan tersedia sebagai workflow artifacts.

## Instalasi Windows dengan shortcut

1. Unduh artifact **RAKXZ-Admin-Windows-x64** dari GitHub Actions dan ekstrak seluruh isi ZIP.
2. Klik dua kali **Install-RAKXZ-Admin.vbs**. Installer berjalan tanpa jendela CMD/PowerShell.
3. Setelah muncul pemberitahuan berhasil, shortcut **RAKXZ Admin** tersedia di Desktop dan Start Menu.
4. Buka aplikasi dari shortcut Desktop.

Installer tidak meminta akses administrator dan tidak mengubah proses login atau masa berlaku sesi admin.
