# RAKXZ STORE (aplikasi Android pembeli)

Aplikasi Flutter yang membuka https://rakxzstore.my.id. Perubahan di situs langsung ikut.

- Portfolio (beranda) dan panel admin tidak ada di aplikasi; tautannya diarahkan ke dashboard.
- Login Google disembunyikan karena Google menolaknya di WebView.
- Halaman terakhir dibuka lagi saat aplikasi dibuka ulang.

## Build

APK dibuat otomatis oleh GitHub Actions (`Build RAKXZ STORE App`).

Di komputer dengan Flutter:

    flutter create --platforms=android --org id.web.rakxz --project-name rakxz_store .
    cp -r overlay/res/. android/app/src/main/res/

Lalu tambahkan izin INTERNET dan nama "RAKXZ STORE" di
`android/app/src/main/AndroidManifest.xml`, kemudian `flutter build apk --release`.
