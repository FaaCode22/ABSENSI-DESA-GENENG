# Go-Live

Runbook berurutan untuk menerapkan ke produksi. Centang satu per satu.

1. [ ] **Cadangkan** database produksi (PITR atau `bash scripts/backup.sh`). Simpan salinan di luar laptop.
2. [ ] Terapkan migrasi berurutan di Supabase SQL Editor (Tahap 1 → 7). Setiap file idempoten; jalankan satu per satu dan periksa hasilnya.
3. [ ] Buat admin pertama: `npx tsx scripts/buat-admin.ts` dengan env yang benar, lalu login dan **ganti password**.
4. [ ] Isi pengaturan: Data Desa → Jam Kerja → Hari Libur.
5. [ ] Tambah data pegawai, lalu akun pengguna (hubungkan ke pegawai).
6. [ ] Tetapkan lokasi balai desa dan uji absen di perangkat nyata (Android & iPhone, HTTPS).
7. [ ] **Uji coba 1 minggu dengan 2–3 pegawai** sebelum semua ikut memakai.
8. [ ] Isi `penutupan_mulai_tanggal` = hari go-live, lalu **aktifkan penutupan otomatis** dan jadwalkan cron.
9. [ ] Aktifkan notifikasi bila diinginkan (semua bawaan nonaktif).
10. [ ] Jadwalkan cadangan rutin dan pantau `/api/health`.

## Rencana rollback per langkah
- **Migrasi gagal di tengah**: hentikan, jangan jalankan langkah berikutnya. Pulihkan dari cadangan langkah 1, perbaiki migrasi, ulangi. Semua migrasi aditif (tidak menghapus data) sehingga aman diulang.
- **Login baru gagal**: skrip tidak menghapus mekanisme lama sebelum diverifikasi; kembalikan kode ke commit sebelumnya dan deploy ulang.
- **Penutupan otomatis salah**: matikan `penutupan_aktif` segera via `/pengaturan`; koreksi tanggal yang salah lewat koreksi absensi (beralasan, tercatat).
- **Notifikasi bermasalah**: kosongkan jam di `/pengaturan` → Notifikasi; notifikasi dalam aplikasi tidak memengaruhi absensi.

## Pengingat
Jangan pernah menjalankan migrasi ke produksi tanpa cadangan terbaru, dan jangan mengaktifkan penutupan otomatis sebelum hari libur lengkap.
