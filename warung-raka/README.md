# Warung Raka

Aplikasi Android Flutter untuk mencatat pemasukan, pengeluaran, penjualan produk digital, riwayat transaksi, dan laporan bulanan/tahunan.

## Build APK
Buka tab **Actions** di repository, pilih **Build Toko Raka APK**, lalu tekan **Run workflow**. Setelah selesai, unduh artifact **Toko-Raka-APK**.

## Akun dan penyimpanan
- Login dan profil akun dikelola oleh Supabase Auth dan tabel `profiles`.
- Semua transaksi disimpan di perangkat dan disinkronkan otomatis ke tabel `transactions` pada Supabase.
- Saat login di perangkat baru atau setelah memasang ulang aplikasi, transaksi yang sudah tersinkron akan dimuat kembali dari Supabase.
- Jika internet terputus, data tetap disimpan di perangkat dan dicoba disinkronkan lagi saat aplikasi dibuka atau transaksi disimpan.
- Penggabungan data lokal dan cloud mencegah transaksi lokal yang belum tersinkron tertimpa oleh data cloud.
- Penghapusan transaksi disinkronkan ke cloud setelah koneksi tersedia.

## Catatan penting
- Password tidak disalin ke backup aplikasi; autentikasi tetap dikelola Supabase Auth.
- Versi ini tidak menyimpan pengaturan aplikasi permanen terpisah. Filter laporan dan tab aktif hanya berlaku selama aplikasi berjalan.
- Menu **Reset seluruh data** memang menghapus seluruh transaksi lokal dan cloud untuk akun yang sedang masuk. Gunakan hanya jika benar-benar ingin menghapus catatan.
- APK dibuat tanpa keystore permanen (menggunakan signing debug bawaan build). Jika sertifikat signing hasil build berbeda, Android mungkin meminta aplikasi lama dihapus sebelum APK baru dipasang. Pastikan transaksi sudah tersinkron ke Supabase sebelum mengganti APK.

Folder ini berdiri sendiri dan perubahan di dalamnya tidak mengubah website RAKXZ STORE.
