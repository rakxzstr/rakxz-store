# RAKXZ STORE — Vercel

## Struktur Proyek

- `public/` — Website buyer, login, dashboard, dan admin.
- `netlify/functions/` — Handler backend autentikasi, pesanan, pembayaran, wallet, NOKOS, dan admin. Nama folder ini peninggalan Netlify.
- `api/[...path].mjs` — Router Vercel yang melayani handler tersebut di `/api/<nama>`. Handler baru harus didaftarkan di sini.
- `vercel.json` — Konfigurasi rewrite, header, dan durasi fungsi.
- `supabase-setup.sql` — Setup database awal versi lama.
- `supabase-admin-login-rate-limit.sql` — Pengaturan pembatasan percobaan login admin.

## Setup Database

1. Buka Supabase Dashboard → SQL Editor.
2. `supabase-setup.sql` merupakan setup awal versi lama, bukan migrasi lengkap untuk seluruh fitur saat ini.
3. Database aktif RAKXZ STORE sudah menggunakan tabel dan fungsi tambahan untuk buyer, wallet, pembayaran, NOKOS, serta admin.
4. Jangan menjalankan ulang SQL setup lama pada database aktif tanpa memeriksa dampaknya.
5. Migrasi `supabase-payment-nokos-migration.sql` belum tersedia di repository. Jangan menganggap file tersebut tersedia atau menjalankannya dari sumber yang tidak diketahui.

Seluruh akses database backend menggunakan Supabase Service Role Key melalui API di server. Jangan pernah memasukkan key tersebut ke frontend atau membagikannya.

## Environment Variables Vercel

Buka Vercel → Project → Settings → Environment Variables.

| Nama variabel | Keterangan |
|---|---|
| `SUPABASE_URL` | URL project Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Service Role Key Supabase |
| `ADMIN_PASSWORD` | Password admin |
| `ADMIN_SESSION_SECRET` | Secret untuk sesi admin dan pembatasan percobaan |
| `DIPAYKU_API_KEY` | API key pembayaran Dipayuk |
| `DIPAYKU_CALLBACK_URL` | Opsional; domain website saja (contoh `https://domainanda.com`). Kode menambahkan `/api/dipayku-webhook` sendiri |
| `DITZNESIA_API_KEY` | API key Ditznesia: NOKOS, Suntik Sosmed, dan Top Up Game |
| `TELEGRAM_BOT_TOKEN` | Token bot Telegram |
| `TELEGRAM_CHAT_ID` | ID chat Telegram admin |
| `TELEGRAM_WEBHOOK_SECRET` | Secret webhook Telegram untuk perintah `/off` dan `/on` |
| `TURNSTILE_SECRET_KEY` | Secret Cloudflare Turnstile (`TURNSTILE_SECRET` juga diterima) |
| `TURNSTILE_HOSTNAMES` | Daftar domain yang diizinkan, dipisah koma |
| `CRON_SECRET` | Secret untuk endpoint `/api/cron/cleanup-buyer-accounts` |
| `SUPABASE_PUBLISHABLE_KEY` | Opsional; key publik untuk autentikasi buyer |
| `SUPABASE_ANON_KEY` | Alternatif key publik jika menggunakan konfigurasi lama |

**Catatan konfigurasi:**

- `ADMIN_SESSION_SECRET` wajib tersedia karena digunakan backend untuk sesi admin dan pembatasan percobaan.
- Gunakan secret acak yang kuat dan jangan samakan dengan password admin.
- Jangan pernah memasukkan `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, atau `ADMIN_SESSION_SECRET` ke file frontend.

Setelah mengubah environment variables, lakukan redeploy di Vercel.

## Alur Pembayaran Dipayuk

- Buyer membuat invoice melalui backend.
- Buyer diarahkan ke halaman pembayaran Dipayuk.
- Status pembayaran hanya dinyatakan berhasil setelah webhook dengan signature HMAC terverifikasi atau pemeriksaan status invoice membuktikan pembayaran lunas.
- Status `pending` atau `expired` tidak dianggap sebagai pembayaran berhasil.
- API key Dipayuk hanya digunakan di backend.
- Webhook menggunakan endpoint `/api/dipayku-webhook`.

## Wallet Buyer

- Buyer dapat melihat saldo dan riwayat transaksi.
- Deposit diproses melalui Dipayuk.
- Saldo hanya ditambahkan setelah pembayaran terverifikasi.
- Pemrosesan deposit menggunakan fungsi database `apply_wallet_deposit`.
- Sistem harus mencegah saldo bertambah lebih dari sekali untuk transaksi yang sama.

## Alur NOKOS

- Admin mengelola stok nomor dan kode NOKOS.
- Stok buyer dihitung dari data stok yang tersedia.
- Setelah pembayaran diverifikasi, sistem mengalokasikan stok secara otomatis.
- Alokasi menggunakan fungsi database `assign_nokos_coupon`.
- Jika stok habis, pesanan menunggu stok hingga admin menambahkan stok kembali.

## Suntik Sosmed dan Top Up Game

- Otomatis lewat API Ditznesia; harga jual = harga provider + Rp1.000 per pesanan.
- Jalankan `supabase-ditz-orders.sql` sekali di Supabase sebelum dipakai.
- Status dan refund diperbarui saat buyer membuka daftar pesanannya.
- Pesanan berstatus `review` dicek manual di dashboard Ditznesia. Jika gagal: `select ditz_refund('<id>');`

## Status SYAM

- Setelah pembayaran terverifikasi, status awal menjadi `Akun Sedang Dibuat`.
- Admin dapat mengubah status pengerjaan melalui panel admin.
- Link download aplikasi SYAM tetap menggunakan konfigurasi yang sudah ada.
- Informasi akun ditampilkan sesuai status pengerjaan pesanan.

## Admin dan Notifikasi

- Admin menggunakan sistem sesi berbasis perangkat.
- Sistem mendukung pengelolaan perangkat admin.
- Notifikasi pesanan melalui Telegram tetap dipertahankan.
- Konfigurasi Telegram menggunakan `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID`.

## Animasi dan Tampilan

Website menggunakan:
- Lenis Smooth Scroll.
- Scroll Reveal.
- Page Transition.
- Menu Appear.
- Hover dan Active Interaction.
- Focus Visible.
- Dukungan Reduced Motion.

## Keamanan

- Jangan membagikan API key, password, maupun secret.
- Jangan menaruh Service Role Key di frontend.
- Pembayaran harus diverifikasi backend.
- Akses admin harus melalui autentikasi backend.
- Tabel database menggunakan Row Level Security (RLS).
- Periksa kebijakan RLS sebelum mengubah izin akses database.

## Dokumentasi

- Supabase: https://supabase.com/docs
- Vercel: https://vercel.com/docs
- Dipayuk: https://www.dipayuk.com/docs

Jangan mengubah alur pembayaran, wallet, alokasi NOKOS, maupun notifikasi Telegram tanpa audit dan pengujian yang sesuai.
