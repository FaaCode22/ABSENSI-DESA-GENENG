# Keputusan & Asumsi

Kumpulan keputusan desain dari Tahap 1–7.

## Umum
- Akses data **server-only** dengan service role; RLS aktif tanpa policy di semua tabel `public`. Klien browser tidak membaca tabel langsung.
- Waktu bisnis selalu **Asia/Jakarta (WIB)** dari server/DB, bukan jam browser.
- Semua fungsi SQL di `public`: `set search_path = ''`, hak eksekusi dicabut dari `public/anon/authenticated`.

## Skema & absensi
- ID pegawai tetap `text` (`pg-001`) dengan sequence `pegawai_id_seq` untuk ID baru.
- "Belum Absen" adalah status turunan (tidak ada baris), bukan baris tersimpan.
- Status Hadir/Terlambat selalu dihitung server dari jam kerja yang berlaku, tidak dari kiriman klien.
- Hari libur/akhir pekan/tanggal di luar masa tugas tidak dihitung sebagai hari wajib.
- Penutupan harian hanya membuat Alpha untuk tanggal yang dipilih (cron hari ini atau manual setelah dry-run), tidak mengejar tanggal lampau.
- Seed data contoh pegawai dipindah ke `supabase/seed.sql` (lokal/staging saja).

## Auth & keamanan
- Peran disimpan di `profil`, bukan `user_metadata`.
- Login username+password dipetakan ke email Supabase (`username@geneng.internal` bila tanpa email asli).
- Penguncian login: 5 gagal → 15 menit (konstanta mudah diubah). Kiosk dikunci per NIPD agar tidak membocorkan keberadaan NIPD.

## Absen mandiri
- **Tanpa selfie** (keputusan pemilik sistem). Kolom `foto_path` ada tetapi tidak dipakai.
- QR berputar (HMAC stateless) + geofence; server memutuskan.
- PIN kiosk 6 digit, hash SHA-256 bergaram NIPD, ditolak bila pola mudah.

## Laporan
- Persentase kehadiran = (Hadir + Terlambat + Dinas Luar) / hari wajib × 100 (Dinas Luar bisa dimatikan di pengaturan).
- Satu tata letak PDF untuk unduh dan cetak (inline di tab).
- Laporan resmi tidak memuat keterangan izin/sakit; XLSX detail hanya untuk ADMIN/OPERATOR.
- `exceljs` diganti `write-excel-file` untuk menghindari 2 kerentanan high.
- `tanggal_final` = hari ini bila penutupan hari ini ada, selain itu kemarin.

## Notifikasi & retensi
- Notifikasi dalam aplikasi selalu aktif; email/WhatsApp hanya bila penyedia dikonfigurasi dan admin mengaktifkannya. Polling 60 detik, bukan Realtime.
- Koordinat GPS dikosongkan setelah 12 bulan (bisa diubah); log aktivitas dan koreksi tidak dihapus.

## Yang belum dikerjakan
- UI unggah lampiran belum ada (endpoint siap).
- Pengiriman email/WhatsApp nyata menunggu adaptor penyedia.
- E2E Playwright/axe belum ditambahkan.
