# Changelog

## 1.0.0

Rilis pertama "Sistem Informasi Kehadiran Perangkat Desa" Balai Desa Geneng.

- Skema database (pegawai, absensi, profil, log aktivitas, percobaan login) dengan RLS.
- Supabase Auth, peran ADMIN/OPERATOR/PIMPINAN/PEGAWAI, otorisasi server, kelola pengguna.
- Jam kerja per hari/per periode, hari libur, penutupan harian.
- Absen mandiri: QR berputar, geofence, kiosk PIN (tanpa selfie).
- Pengelolaan: CRUD pegawai, koreksi absensi beralasan, izin/sakit dengan persetujuan, agenda dinas luar, lampiran privat.
- Laporan: rekap per pegawai/harian/matriks/tahunan/detail, ekspor XLSX dan PDF resmi bertanda tangan.
- Notifikasi dalam aplikasi, pengingat & ringkasan terjadwal.
- Halaman error/404/loading, header keamanan, `/api/health`, dokumentasi dan CI.
