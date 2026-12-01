# RAKXZ STORE — Netlify

## Isi
- `public/` : website buyer dan dashboard admin (`/admin`)
- `netlify/functions/` : backend untuk menyimpan order, upload bukti, dan admin
- `supabase-setup.sql` : tabel database dan bucket bukti pembayaran
- `public/qris.png` : QRIS toko

## Setup
1. Buat project di Supabase.
2. Buka SQL Editor, jalankan isi `supabase-setup.sql`.
3. Dari Supabase Project Settings > API, salin Project URL dan `service_role` key. Jangan pernah menaruh service-role key di file frontend atau membagikannya.
4. Deploy folder project ini ke Netlify (bisa upload ZIP atau hubungkan Git).
5. Di Netlify > Site configuration > Environment variables, tambahkan:
   - `SUPABASE_URL` = Project URL Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role key Supabase
   - `ADMIN_PASSWORD` = password admin yang kuat dan unik
6. Setelah mengisi environment variables, trigger deploy ulang.
7. Buka `https://NAMA-SITUS.netlify.app/` untuk buyer dan `https://NAMA-SITUS.netlify.app/admin` untuk admin.

## Penting
- Ganti `public/qris.png` dengan QRIS milik toko sebelum deploy (file QRIS yang dikirim sudah disertakan).
- QRIS statis tidak mengirim notifikasi pembayaran ke website. Admin wajib mencocokkan bukti transfer dengan mutasi/riwayat transaksi sebelum mengubah status menjadi Berhasil.
- Dashboard admin memakai password environment variable. Jangan gunakan password yang mudah ditebak dan jangan bagikan link admin beserta password.
- Form ini mengumpulkan password request dari buyer dan menyimpannya di database agar admin bisa memproses permintaan. Gunakan hanya untuk kredensial yang memang diperlukan, batasi akses dashboard, dan hapus data setelah pesanan selesai sesuai kebijakan toko.
- Untuk penggunaan produksi, tambahkan kebijakan privasi, pembatasan percobaan login, dan mekanisme penghapusan data.
