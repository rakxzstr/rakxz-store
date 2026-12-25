# RAKXZ STORE (aplikasi Android pembeli)

Aplikasi Flutter yang membuka https://rakxzstore.my.id. Perubahan di situs langsung ikut.

- Portfolio (beranda) dan panel admin tidak ada di aplikasi; tautannya diarahkan ke dashboard.
- Login Google dibuka di browser HP (Google menolak WebView), lalu kembali ke aplikasi.
  Wajib: tambahkan `id.web.rakxz.store://login-callback` di Supabase > Authentication >
  URL Configuration > Redirect URLs.
- Halaman terakhir dibuka lagi saat aplikasi dibuka ulang.

## Build

APK dibuat otomatis oleh GitHub Actions (`Build RAKXZ STORE App`).

Di komputer dengan Flutter:

    flutter create --platforms=android --org id.web.rakxz --project-name rakxz_store .
    python3 configure_android.py
    cp -r overlay/res/. android/app/src/main/res/

Lalu `flutter build apk --release`.
