# Keamanan

## Arsitektur akses
- Semua akses data lewat server dengan **service role**; kunci tidak pernah memakai prefix `NEXT_PUBLIC_` dan tidak dikirim ke browser.
- Semua tabel di schema `public` ber-RLS aktif **tanpa policy** (deny-all untuk anon/authenticated). Klien browser tidak membaca tabel langsung.
- Fungsi SQL di `public` memakai `set search_path = ''` dan hak eksekusinya **dicabut** dari `public`, `anon`, `authenticated`.
- Identitas selalu dari sesi server (`auth.getUser()`), bukan dari body/query request.

## Autentikasi
- Supabase Auth (email + password); peran disimpan di tabel `profil`, bukan `user_metadata`.
- Pesan login selalu generik. Penguncian setelah 5 kegagalan (15 menit) per username+IP; kiosk PIN per NIPD.
- Password wajib diganti pada login pertama (`wajib_ganti_password`).

## Batasan yang diketahui
- **Pemalsuan lokasi GPS** mungkin dengan aplikasi fake GPS. Mitigasi: QR berputar + geofence + log aktivitas. Tanpa selfie, tidak ada bukti foto.
- PIN kiosk disimpan sebagai hash SHA-256 bergaram NIPD; bukan KDF lambat karena hanya 6 digit. Penguncian otomatis setelah 5 percobaan adalah lapisan utama.
- Header IP (`x-forwarded-for`) dapat dipalsukan; dipakai hanya untuk audit, bukan otorisasi.

## Header keamanan
`next.config.ts` memasang HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (geolokasi hanya untuk self), `X-Frame-Options: DENY`, dan CSP yang aman untuk Next.js.

## Audit
- `npm audit`: 4 temuan moderate dari rantai dependensi ekspor (minimatch), tidak ada high/critical.
- Endpoint `/api/health` untuk pemantauan tanpa data sensitif.
- Log aktivitas append-only (`log_aktivitas`, `koreksi_absensi`).
