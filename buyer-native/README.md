# RAKXZ STORE (Android) 3.0

Layar login dibuat asli dengan Flutter (email atau Google, tanpa Cloudflare). Setelah login,
aplikasi menampilkan website rakxzstore.my.id dengan tema glassmorphism (`lib/glass.js`).
Tata letak, ukuran, dan fitur mengikuti website, jadi perubahan website otomatis ikut.

Tidak ada di aplikasi: portfolio, panel admin, dan alat pembuat chat/panggilan/story palsu serta NGL.
Daftar dan lupa password dibuka di browser HP.

Login Google butuh `id.web.rakxz.store://login-callback` di Supabase > Authentication > Redirect URLs.

APK dibuat oleh GitHub Actions (`Build RAKXZ STORE Native App`).

## Kunci tanda tangan

Disimpan di GitHub Secrets `KEYSTORE_BASE64` dan `KEYSTORE_PASSWORD`, jangan di repo.
Tanpa secret, build menghasilkan APK berakhiran `-UJI` yang tidak untuk dibagikan.
