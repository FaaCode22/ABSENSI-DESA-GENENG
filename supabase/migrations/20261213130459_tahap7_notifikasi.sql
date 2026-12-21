-- Tahap 7: notifikasi dan penyelesaian (aditif).
-- Notifikasi dalam aplikasi, antrean saluran eksternal, pengingat terjadwal, dan pembersihan.
-- Semua fungsi: set search_path = '', hak eksekusi dicabut dari public/anon/authenticated.

-- ============ notifikasi ============
create table if not exists public.notifikasi (
  id uuid primary key default gen_random_uuid(),
  penerima_id uuid not null references public.profil(id) on delete cascade,
  jenis text not null,
  judul text not null,
  isi text not null default '',
  tautan text null,
  kunci_dedup text null,
  dibaca_pada timestamptz null,
  dibuat_pada timestamptz not null default now(),
  -- Tautan hanya boleh path internal.
  constraint notifikasi_tautan_check check (tautan is null or (tautan like '/%' and tautan not like '//%'))
);

create unique index if not exists notifikasi_dedup_idx on public.notifikasi (penerima_id, kunci_dedup) where kunci_dedup is not null;
create index if not exists notifikasi_penerima_idx on public.notifikasi (penerima_id, dibaca_pada, dibuat_pada desc);

alter table public.notifikasi enable row level security;

-- ============ antrean_notifikasi ============
create table if not exists public.antrean_notifikasi (
  id uuid primary key default gen_random_uuid(),
  notifikasi_id uuid not null references public.notifikasi(id) on delete cascade,
  saluran text not null check (saluran in ('email', 'whatsapp')),
  tujuan text not null,
  status text not null default 'menunggu' check (status in ('menunggu', 'terkirim', 'gagal')),
  percobaan smallint not null default 0 check (percobaan >= 0),
  pesan_error text null,
  dijadwalkan_pada timestamptz not null default now(),
  dikirim_pada timestamptz null
);

create index if not exists antrean_notifikasi_status_idx on public.antrean_notifikasi (status, dijadwalkan_pada);

alter table public.antrean_notifikasi enable row level security;

-- ============ profil: kontak & preferensi ============
alter table public.profil add column if not exists email_notifikasi text null;
alter table public.profil add column if not exists no_whatsapp text null check (no_whatsapp is null or no_whatsapp ~ '^\+[1-9][0-9]{7,14}$');
alter table public.profil add column if not exists notif_eksternal_pengingat boolean not null default false;
alter table public.profil add column if not exists notif_eksternal_pengajuan boolean not null default false;
alter table public.profil add column if not exists terima_ringkasan boolean not null default false;

-- ============ pengaturan: jadwal & saluran (semua bawaan NONAKTIF) ============
alter table public.pengaturan add column if not exists jam_pengingat_masuk time null;
alter table public.pengaturan add column if not exists jam_pengingat_pulang time null;
alter table public.pengaturan add column if not exists jam_ringkasan time null;
alter table public.pengaturan add column if not exists saluran_email_aktif boolean not null default false;
alter table public.pengaturan add column if not exists saluran_whatsapp_aktif boolean not null default false;
alter table public.pengaturan add column if not exists retensi_lokasi_bulan smallint not null default 12 check (retensi_lokasi_bulan between 1 and 120);

-- ============ fungsi: pengingat & ringkasan (idempoten via kunci_dedup) ============
create or replace function public.buat_pengingat_masuk()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_jam time; v_tanggal date := (now() at time zone 'Asia/Jakarta')::date;
  v_sekarang time := (now() at time zone 'Asia/Jakarta')::time;
  v_jumlah integer := 0;
begin
  select jam_pengingat_masuk into v_jam from public.pengaturan where id = 1;
  if v_jam is null or v_sekarang < v_jam or not public.hari_kerja_efektif(v_tanggal) then
    return 0;
  end if;
  insert into public.notifikasi (penerima_id, jenis, judul, isi, tautan, kunci_dedup)
  select pr.id, 'pengingat-masuk', 'Belum absen hari ini',
         'Anda belum absen hari ini. Buka halaman Absen Saya untuk absen.',
         '/absen', 'pengingat-masuk:' || v_tanggal
  from public.profil pr
  join public.pegawai_desa pg on pg.id = pr.pegawai_id
  where pr.aktif and pr.pegawai_id is not null
    and public.pegawai_wajib_hadir(pg.id, v_tanggal)
    and not exists (select 1 from public.absensi_harian a where a.pegawai_id = pg.id and a.tanggal = v_tanggal)
  on conflict (penerima_id, kunci_dedup) do nothing;
  get diagnostics v_jumlah = row_count;
  return v_jumlah;
end;
$$;

create or replace function public.buat_pengingat_pulang()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_jam time; v_tanggal date := (now() at time zone 'Asia/Jakarta')::date;
  v_sekarang time := (now() at time zone 'Asia/Jakarta')::time;
  v_jumlah integer := 0;
begin
  select jam_pengingat_pulang into v_jam from public.pengaturan where id = 1;
  if v_jam is null or v_sekarang < v_jam or not public.hari_kerja_efektif(v_tanggal) then
    return 0;
  end if;
  insert into public.notifikasi (penerima_id, jenis, judul, isi, tautan, kunci_dedup)
  select pr.id, 'pengingat-pulang', 'Belum absen pulang',
         'Anda sudah absen masuk tetapi belum absen pulang. Buka halaman Absen Saya.',
         '/absen', 'pengingat-pulang:' || v_tanggal
  from public.profil pr
  join public.absensi_harian a on a.pegawai_id = pr.pegawai_id and a.tanggal = v_tanggal
  where pr.aktif and a.jam_masuk is not null and a.jam_pulang is null
  on conflict (penerima_id, kunci_dedup) do nothing;
  get diagnostics v_jumlah = row_count;
  return v_jumlah;
end;
$$;

-- Ringkasan harian untuk ADMIN/PIMPINAN yang memilih terima_ringkasan.
-- Tanpa nama dan tanpa data kesehatan.
create or replace function public.buat_ringkasan_harian()
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_jam time; v_tanggal date := (now() at time zone 'Asia/Jakarta')::date;
  v_sekarang time := (now() at time zone 'Asia/Jakarta')::time;
  v_isi text; v_jumlah integer := 0;
begin
  select jam_ringkasan into v_jam from public.pengaturan where id = 1;
  if v_jam is null or v_sekarang < v_jam then
    return 0;
  end if;
  select format('Hadir %s, Terlambat %s, Izin %s, Sakit %s, Dinas Luar %s, Tanpa catatan %s.',
      coalesce(sum(case when a.status = 'Hadir' then 1 else 0 end), 0),
      coalesce(sum(case when a.status = 'Terlambat' then 1 else 0 end), 0),
      coalesce(sum(case when a.status = 'Izin' then 1 else 0 end), 0),
      coalesce(sum(case when a.status = 'Sakit' then 1 else 0 end), 0),
      coalesce(sum(case when a.status = 'Dinas Luar' then 1 else 0 end), 0),
      (select count(*) from public.pegawai_desa p where p.aktif and public.pegawai_wajib_hadir(p.id, v_tanggal)
        and not exists (select 1 from public.absensi_harian a2 where a2.pegawai_id = p.id and a2.tanggal = v_tanggal)))
    into v_isi
  from public.absensi_harian a where a.tanggal = v_tanggal;
  insert into public.notifikasi (penerima_id, jenis, judul, isi, tautan, kunci_dedup)
  select pr.id, 'ringkasan-harian', 'Ringkasan kehadiran ' || v_tanggal, v_isi, '/rekap', 'ringkasan:' || v_tanggal
  from public.profil pr
  where pr.aktif and pr.terima_ringkasan and pr.peran in ('ADMIN', 'PIMPINAN')
  on conflict (penerima_id, kunci_dedup) do nothing;
  get diagnostics v_jumlah = row_count;
  return v_jumlah;
end;
$$;

-- ============ fungsi: pembersihan harian ============
create or replace function public.bersihkan_data_lama()
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare v_bulan smallint;
begin
  select retensi_lokasi_bulan into v_bulan from public.pengaturan where id = 1;
  delete from public.notifikasi where dibaca_pada is not null and dibaca_pada < now() - interval '90 days';
  delete from public.antrean_notifikasi where status <> 'menunggu' and dijadwalkan_pada < now() - interval '30 days';
  delete from public.percobaan_login where updated_at < now() - interval '1 day' and (terkunci_sampai is null or terkunci_sampai < now());
  -- Koordinat GPS dikosongkan setelah masa retensi; status dan jam tetap utuh.
  update public.absensi_harian
  set lat = null, lng = null, akurasi_meter = null
  where (lat is not null or lng is not null or akurasi_meter is not null)
    and tanggal < ((now() at time zone 'Asia/Jakarta')::date - make_interval(months => v_bulan));
end;
$$;

revoke execute on function public.buat_pengingat_masuk() from public, anon, authenticated;
revoke execute on function public.buat_pengingat_pulang() from public, anon, authenticated;
revoke execute on function public.buat_ringkasan_harian() from public, anon, authenticated;
revoke execute on function public.bersihkan_data_lama() from public, anon, authenticated;
