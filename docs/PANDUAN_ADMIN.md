# Panduan Admin

Urutan pengaturan awal (ikit urutan ini):

1. **Data Desa** (`/pengaturan` → Data Desa): nama desa, kecamatan, kabupaten, alamat, telepon, email. Data ini muncul di kop laporan.
2. **Jam Kerja** (`/pengaturan` → Jam Kerja): atur hari kerja, jam masuk/pulang, dan toleransi per hari (mis. Jumat berbeda). Tambah periode khusus (Ramadan) bila perlu.
3. **Hari Libur** (`/pengaturan` → Hari Libur): masukkan libur nasional/cuti bersama dari sumber resmi (SKB 3 Menteri), atau impor CSV `tanggal,nama,jenis`.
4. **Pegawai** (`/pegawai`): tambah pegawai (nama, NIPD, jabatan, dusun untuk Kepala Dusun, tanggal mulai/berhenti).
5. **Akun** (`/pengguna`): buat akun pengguna dan hubungkan ke data pegawai (wajib untuk peran PEGAWAI).
6. **Absen Mandiri** (`/pengaturan` → Absen Mandiri): isi koordinat balai desa (tombol "Gunakan lokasi saya sekarang" dari HP di lokasi), radius, lalu aktifkan.
7. **Penutupan Harian** (`/pengaturan` → Penutupan Harian): isi `penutupan_mulai_tanggal` (hari go-live), aktifkan setelah hari libur terisi.
8. **Laporan** (`/pengaturan` → Laporan): pilih penandatangan Kepala Desa & Sekretaris Desa.
9. **Notifikasi** (`/pengaturan` → Notifikasi): isi jam pengingat bila diinginkan (bawaan nonaktif).

## Tugas harian
- Pantau Dashboard (belum absen, terlambat).
- Tinjau Izin (`/izin`) dan Agenda (`/agenda`).
- Periksa Log Aktivitas bila ada kejanggalan.

## Tugas bulanan
- Ekspor laporan XLSX/PDF dari `/rekap`, cetak laporan resmi untuk arsip.
- Periksa pegawai nonaktif tanpa tanggal berhenti di halaman Rekap.

## Tips
- Jangan aktifkan penutupan otomatis sebelum hari libur lengkap; hari libur yang belum tercatat akan menjadi Alpha.
- PIN kiosk hanya tampil sekali saat dibuat; catat dan serahkan langsung ke pegawai.
