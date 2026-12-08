# RAKXZ STORE — Vercel

## Struktur Proyek

- `public/` — Website buyer, login, dashboard, Live Chat, dan admin.
- `netlify/functions/` — Backend autentikasi, pesanan, pembayaran, wallet, NOKOS, Live Chat, dan admin.
- `supabase-setup.sql` — Setup database awal versi lama.
- `supabase-admin-login-rate-limit.sql` — Pengaturan pembatasan percobaan login admin.

## Setup Database

1. Buka Supabase Dashboard → SQL Editor.
2. `supabase-setup.sql` merupakan setup awal versi lama, bukan migrasi lengkap untuk seluruh fitur saat ini.
3. Database aktif RAKXZ STORE sudah menggunakan tabel dan fungsi tambahan untuk buyer, wallet, pembayaran, NOKOS, admin, serta Live Chat.
4. Jangan menjalankan ulang SQL setup lama pada database aktif tanpa memeriksa dampaknya.
5. Migrasi `supabase-payment-nokos-migration.sql` belum tersedia di repository. Jangan menganggap file tersebut tersedia atau menjalankannya dari sumber yang tidak diketahui.

Seluruh akses database backend menggunakan Supabase Service Role Key melalui API backend Vercel (adapter dari `netlify/functions/`). Jangan pernah memasukkan key tersebut ke frontend atau membagikannya.

## Environment Variables Vercel

Buka Vercel → Project → Settings → Environment Variables.

| Nama variabel | Keterangan |
|---|---|
| `SUPABASE_URL` | URL project Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Service Role Key Supabase |
| `ADMIN_PASSWORD` | Password admin |
| `ADMIN_SESSION_SECRET` | Secret untuk menandatangani dan memvalidasi sesi admin |
| `QIOSPAY_API_KEY` | API Key QiosPay untuk membuat dan memeriksa tagihan |
| `QIOSPAY_CALLBACK_URL` | URL production website untuk callback QiosPay, contoh `https://rakxzstore.web.id` |
| `QIOSPAY_WEBHOOK_SECRET` | Webhook Secret QiosPay untuk verifikasi tanda tangan callback |
| `TELEGRAM_BOT_TOKEN` | Token bot Telegram untuk notifikasi |
| `TELEGRAM_CHAT_ID` | ID chat Telegram penerima notifikasi |
| `SUPABASE_PUBLISHABLE_KEY` | Opsional; key publik untuk autentikasi buyer |
| `SUPABASE_ANON_KEY` | Alternatif key publik jika menggunakan konfigurasi lama |
| `CRON_SECRET` | Secret untuk melindungi endpoint pembersihan Live Chat terjadwal |

**Catatan konfigurasi:**

- `ADMIN_SESSION_SECRET` wajib tersedia karena digunakan backend untuk sesi admin dan pembatasan login buyer.
- Gunakan secret acak yang kuat dan jangan samakan dengan password admin.
- `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` harus diisi agar notifikasi Telegram tetap aktif.
- `QIOSPAY_CALLBACK_URL` sebaiknya diisi dengan URL production Vercel tanpa garis miring di akhir. Jika dikosongkan, backend mencoba menggunakan `VERCEL_URL`.
- Jangan pernah memasukkan `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, atau `ADMIN_SESSION_SECRET` ke file frontend.

Setelah mengubah environment variables, lakukan redeploy di Vercel.

## Alur Pembayaran QiosPay

- Buyer membuat invoice melalui backend.
- Buyer diarahkan ke halaman pembayaran QiosPay.
- Status pembayaran hanya dinyatakan berhasil setelah webhook dengan signature HMAC terverifikasi atau pemeriksaan status invoice membuktikan pembayaran lunas.
- Status `pending` atau `expired` tidak dianggap sebagai pembayaran berhasil.
- API key QiosPay hanya digunakan di backend.
- Webhook menggunakan endpoint `/api/qiospay-webhook`.

## Wallet Buyer

- Buyer dapat melihat saldo dan riwayat transaksi.
- Deposit diproses melalui QiosPay.
- Saldo hanya ditambahkan setelah pembayaran terverifikasi.
- Pemrosesan deposit menggunakan fungsi database `apply_wallet_deposit`.
- Sistem harus mencegah saldo bertambah lebih dari sekali untuk transaksi yang sama.

## Alur NOKOS

- Admin mengelola stok nomor dan kode NOKOS.
- Stok buyer dihitung dari data stok yang tersedia.
- Setelah pembayaran diverifikasi, sistem mengalokasikan stok secara otomatis.
- Alokasi menggunakan fungsi database `assign_nokos_coupon`.
- Jika stok habis, pesanan menunggu stok hingga admin menambahkan stok kembali.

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

## Live Chat

- Buyer harus login untuk menggunakan Live Chat.
- Buyer tidak perlu memasukkan ID pesanan secara manual.
- Sesi chat disimpan agar buyer dapat melanjutkan percakapan.
- Pesan dan file chat mengikuti mekanisme penghapusan otomatis setelah 24 jam.
- File Live Chat disimpan pada bucket private `live-chat-files`.
- Pembatasan pengiriman pesan menggunakan fungsi `consume_live_chat_message_attempt`.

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
- QiosPay: https://my.qiospay.com/dokumentasi

Jangan mengubah alur pembayaran, wallet, alokasi NOKOS, notifikasi Telegram, maupun mekanisme Live Chat tanpa audit dan pengujian yang sesuai.
