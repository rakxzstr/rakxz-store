# RAKXZ STORE (Flutter asli, tanpa WebView)

Aplikasi pembeli yang memakai API dan akun Supabase yang sama dengan website.

- Login: email + password, atau Google (bukan username).
- Daftar dan lupa password dibuka di website.
- Tools dan Tools Islami ada di Beranda. Daftar tool ada di `lib/pages/tools.dart`.
- Harga lisensi APK BUG ditulis di `lib/pages/store.dart`. Kalau harga di website
  berubah, ubah juga di sini dan build ulang.
- Google: tambahkan `id.web.rakxz.store://login-callback` di Supabase >
  Authentication > URL Configuration > Redirect URLs.

APK dibuat oleh GitHub Actions: `.github/workflows/build-rakxz-native.yml`.

## Kunci tanda tangan

Disimpan di GitHub Secrets `KEYSTORE_BASE64` dan `KEYSTORE_PASSWORD`, jangan di repo.
Tanpa secret, build menghasilkan APK berakhiran `-UJI` yang tidak untuk dibagikan.
