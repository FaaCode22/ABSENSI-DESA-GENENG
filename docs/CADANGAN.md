# Cadangan & Pemulihan

## Apa yang dicadangkan Supabase
- **Paket Free**: project dijeda saat tidak aktif, tanpa PITR. Cadangan harian terbatas.
- **Paket Pro dan ke atas**: cadangan harian otomatis, dan **PITR** (Point-in-Time Recovery) dapat diaktifkan di Dashboard → Database → Backups.
- Periksa paket dan pengaturan backup Anda di Dashboard sebelum go-live.

## Cadangan manual (disarankan sebelum migrasi besar)
```bash
export SUPABASE_DB_URL="postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres"
bash scripts/backup.sh
```
Hasil: `cadangan/absensi-<tanggal>.sql.gz`. Enkripsi opsional: `CADANGAN_ENKRIPSI=1`.

Lampiran di Storage (`lampiran`) tidak ikut `pg_dump`; unduh juga dari Dashboard → Storage.

## Pemulihan (uji di staging/lokal dulu)
```bash
gunzip -c cadangan/absensi-2026-12-13-120000.sql.gz | psql "$SUPABASE_DB_URL"
```
Untuk PITR, gunakan Dashboard → Database → Backups → Restore.

## Jadwal yang disarankan
- Harian otomatis (PITR atau cadangan platform).
- Manual sebelum setiap migrasi (`supabase/migrations/*.sql`).
- Simpan salinan terenkripsi di luar laptop admin.

## Retensi data
- Koordinat GPS dikosongkan setelah `retensi_lokasi_bulan` (bawaan 12 bulan).
- Notifikasi terbaca dihapus setelah 90 hari; antrean selesai setelah 30 hari.
- `log_aktivitas` dan `koreksi_absensi` bersifat append-only dan **tidak** dihapus otomatis.
- Lampiran tidak dihapus otomatis saat pengajuan dibatalkan (riwayat).

Data berisi informasi pribadi (NIPD, lokasi, alasan sakit). Kelola sesuai ketentuan pelindungan data pribadi.
