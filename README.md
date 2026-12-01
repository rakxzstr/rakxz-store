# RAKXZ STORE — Netlify

## Isi
- `public/` : website buyer dan dashboard admin (`/admin`)
- `netlify/functions/` : backend pesanan, pembayaran Dipayuk, webhook, dan admin
- `supabase-setup.sql` : setup awal database dan bucket lama
- `supabase-payment-nokos-migration.sql` : migrasi pembayaran otomatis dan inventaris kode kupon NOKOS

## Setup database
1. Buka Supabase → SQL Editor.
2. Untuk project baru, jalankan `supabase-setup.sql` terlebih dahulu.
3. Jalankan `supabase-payment-nokos-migration.sql` untuk menambahkan kolom invoice, tabel kupon, dan fungsi alokasi kupon.
4. Seluruh akses database website menggunakan service-role key di Netlify Functions. Jangan menaruh key tersebut di file frontend atau membagikannya.

## Environment variables Netlify
Tambahkan di Site configuration → Environment variables:
- `SUPABASE_URL` = Project URL Supabase
- `SUPABASE_SERVICE_ROLE_KEY` = service_role key Supabase
- `ADMIN_PASSWORD` = password admin yang kuat dan unik
- `DIPAYKU_API_KEY` = API key Dipayuk (simpan hanya di Netlify)
- `DIPAYKU_CALLBACK_URL` = opsional; URL penuh `https://NAMA-SITUS.netlify.app/.netlify/functions/dipayku-webhook`
- `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` = opsional untuk notifikasi admin

Setelah mengubah environment variables, trigger deploy ulang.

## Alur pembayaran
- Buyer membuat invoice melalui backend, lalu diarahkan ke QRIS/halaman pembayaran Dipayuk.
- Status pembayaran hanya menjadi `paid` setelah webhook HMAC terverifikasi atau pengecekan status invoice langsung ke API Dipayuk membuktikan `paid`.
- Jika invoice masih `pending` atau `expired`, website tidak menampilkan pembayaran berhasil.
- Callback URL diarahkan ke `/.netlify/functions/dipayku-webhook`.
- API key tidak pernah dikirim ke browser.

## Alur kode kupon NOKOS
- Admin memasukkan satu kode kupon per baris pada panel admin.
- Stok buyer dihitung dari jumlah kupon dengan status `available`.
- Setelah pembayaran diverifikasi, satu kupon dialokasikan secara atomik ke pesanan dan stok berkurang.
- Jika pembayaran sudah lunas tetapi stok habis karena pesanan lain lebih dahulu mengambil kupon, pesanan menunggu stok. Saat admin menambahkan kupon, sistem mencoba mengirimkannya otomatis.

## Status SYAM
- Setelah pembayaran terverifikasi, status awal menjadi `Akun Sedang Dibuat`.
- Admin dapat mengubah status pengerjaan dari panel admin.
- Link download aplikasi SYAM yang sudah ada di `public/app.js` tetap digunakan.
- Username dan password baru ditampilkan setelah admin mengubah status menjadi `Akun Berhasil Dibuat` atau `Berhasil`.

## Penting
- Dokumentasi Dipayuk: https://www.dipayuk.com/docs
- Dokumentasi yang tersedia menjelaskan `callback_url`, webhook `invoice.paid`, signature HMAC-SHA256, dan endpoint `/status`. Halaman dokumentasi tersebut tidak mencantumkan parameter redirect/return URL khusus, sehingga buyer membuka halaman pembayaran Dipayuk di tab baru lalu kembali ke tab toko; status akan diperbarui otomatis melalui webhook/pemeriksaan invoice.
- Jangan mengubah status pesanan menjadi status selesai sebelum pembayaran terverifikasi.
- Batasi akses dashboard admin dan jangan membagikan password admin.
