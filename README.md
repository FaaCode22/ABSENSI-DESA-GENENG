# Sistem Informasi Kehadiran Perangkat Desa - Balai Desa Geneng

Aplikasi absensi perangkat desa: absen harian, absen mandiri (QR + lokasi, kiosk PIN), izin/sakit dengan persetujuan, agenda dinas luar, laporan resmi PDF/Excel, dan log aktivitas.

## Stack
Next.js 15 (App Router) · TypeScript · Supabase (Postgres, Auth, Storage) · pdfmake · write-excel-file

## Prasyarat
- Node.js 20+
- Project Supabase (URL, anon key, service role key)

## Instal
```bash
npm install
```

## Variabel lingkungan
Salin `.env.example` menjadi `.env.local` dan isi:
| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ya | URL project Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ya | kunci publik (klien auth) |
| `SUPABASE_SERVICE_ROLE_KEY` | ya | HANYA server |
| `ADMIN_USERNAME`, `ADMIN_NAMA`, `ADMIN_PASSWORD_AWAL` | untuk skrip admin | membuat admin pertama |
| `QR_SECRET` | untuk absen QR | = 32 karakter acak |
| `CRON_SECRET` | untuk endpoint cron | rahasia header `Authorization: Bearer` |
| `APP_URL` | opsional | domain publik untuk tautan QR/notifikasi |
| `SUPABASE_DB_URL` | opsional | untuk `scripts/backup.sh` |

## Setup Supabase
1. Buat project, ambil URL dan kunci dari Dashboard ? Project Settings ? API.
2. Buat bucket privat `lampiran` (migrasi Tahap 5 sudah membuatnya bila dijalankan lewat SQL Editor).
3. Konfigurasi Auth: aktifkan provider email. Untuk akun internal `username@geneng.internal`, matikan konfirmasi email atau tandai otomatis terkonfirmasi.

## Migrasi
```bash
# Cloud (Supabase CLI terhubung ke project Anda):
npx supabase db push
# atau jalankan file supabase/migrations/*.sql berurutan di SQL Editor
```
Skema lengkap ada di `supabase/schema.sql`. Data contoh lokal: `supabase/seed.sql`.

## Admin pertama
```powershell
$env:NEXT_PUBLIC_SUPABASE_URL="https://<ref>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"
$env:ADMIN_USERNAME="admin"; $env:ADMIN_NAMA="Administrator Desa"; $env:ADMIN_PASSWORD_AWAL="<password-kuat>"
npx tsx scripts/buat-admin.ts
```
Admin wajib mengganti password saat login pertama.

## Menjalankan
```bash
npm run dev     # pengembangan (http://localhost:3000)
npm run build; npm start   # produksi
npm run typecheck
```

## Penjadwalan (cron)
- Penutupan harian: `POST /api/cron/tutup-harian` (bila `pg_cron` tidak tersedia).
- Notifikasi & pembersihan: `POST /api/cron/kirim-notifikasi`.
Keduanya memerlukan header `Authorization: Bearer <CRON_SECRET>`.
Bila `pg_cron` aktif: `select cron.schedule('tutup-harian', '*/15 * * * *', $$select public.tutup_hari_ini_bila_waktunya()$$);`

## Deploy
Deploy ke Vercel/Railway/hosting Node. Set semua env di dashboard hosting, jangan commit rahasia. Lihat `docs/GO_LIVE.md`.

## Dokumentasi
- `docs/PANDUAN_ADMIN.md`, `docs/PANDUAN_PEGAWAI.md`
- `docs/KEAMANAN.md`, `docs/CADANGAN.md`, `docs/KEPUTUSAN.md`, `docs/GO_LIVE.md`
- `CHANGELOG.md`

## Pemecahan masalah umum
- **"Konfigurasi Supabase belum lengkap"**: `NEXT_PUBLIC_SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` tidak terbaca di server.
- **Login gagal padahal password benar**: pastikan email internal `username@geneng.internal` ada di Auth dan sudah dikonfirmasi.
- **QR tidak valid**: `QR_SECRET` beda antara server dan proses yang membuat token, atau jam server tidak sinkron.
- **Lokasi tidak terambil**: browser hanya memberi lokasi di HTTPS/localhost dan setelah izin diberikan.
