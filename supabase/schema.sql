-- Referensi skema gabungan. Sumber kebenaran: supabase/migrations/*.sql-- Data contoh tidak termasuk; lihat supabase/seed.sql.

-- ===== 20260101000000_baseline_skema.sql =====
-- Baseline skema yang sudah berjalan di database.
-- Idempoten: aman dijalankan pada database yang sudah berisi tabel dan data.
-- Data contoh TIDAK ada di file ini; lihat supabase/seed.sql.

create extension if not exists pgcrypto;

create table if not exists public.pegawai_desa (
  id text primary key,
  nama text not null check (length(trim(nama)) > 0),
  nipd text not null unique check (nipd ~ '^[0-9]{6,30}$'),
  jabatan text not null default 'Sekretaris Desa' check (jabatan in (
    'Kepala Desa',
    'Sekretaris Desa',
    'Kaur Tata Usaha dan Umum',
    'Kaur Keuangan',
    'Kaur Perencanaan',
    'Kasi Pemerintahan',
    'Kasi Kesejahteraan',
    'Kasi Pelayanan',
    'Kepala Dusun (Kasun)'
  )),
  aktif boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.absensi_harian (
  id uuid primary key default gen_random_uuid(),
  pegawai_id text not null references public.pegawai_desa(id) on update cascade on delete restrict,
  tanggal date not null,
  status text not null check (status in ('Hadir', 'Terlambat', 'Izin', 'Sakit', 'Dinas Luar', 'Alpha')),
  jam_masuk time,
  jam_pulang time,
  keterangan text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint absensi_pegawai_tanggal_unique unique (pegawai_id, tanggal),
  constraint jam_pulang_setelah_masuk check (jam_pulang is null or (jam_masuk is not null and jam_pulang >= jam_masuk))
);

create index if not exists absensi_tanggal_idx on public.absensi_harian (tanggal desc);
create index if not exists absensi_status_idx on public.absensi_harian (status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_absensi_updated_at on public.absensi_harian;
create trigger set_absensi_updated_at
before update on public.absensi_harian
for each row execute function public.set_updated_at();

-- Akses data hanya lewat server dengan service role. RLS tetap deny-all.
alter table public.pegawai_desa enable row level security;
alter table public.absensi_harian enable row level security;

-- ===== 20261212120000_perbaikan_skema.sql =====
-- Perbaikan skema (migrasi aditif). Tidak menghapus tabel, kolom, atau data yang ada.
-- Diperiksa terhadap data live per 2026-12-12: 104 baris absensi_harian, 8 pegawai.
-- Pelanggaran constraint "Hadir/Terlambat wajib punya jam_masuk": 2 baris (lihat catatan di bawah).

-- (b) Jabatan tidak lagi diam-diam menjadi 'Sekretaris Desa' bila kolom dibiarkan kosong.
alter table public.pegawai_desa alter column jabatan drop default;

-- (c) Nama dusun untuk Kepala Dusun (Kasun).
alter table public.pegawai_desa add column if not exists dusun text null;

-- (d) Masa tugas dan penanda waktu perubahan.
alter table public.pegawai_desa add column if not exists tanggal_mulai date null;
alter table public.pegawai_desa add column if not exists tanggal_berhenti date null;
alter table public.pegawai_desa add column if not exists updated_at timestamptz not null default now();

-- Data lama belum mengisi dusun, jadi constraint belum divalidasi (not valid).
alter table public.pegawai_desa drop constraint if exists pegawai_desa_dusun_kasun_check;
alter table public.pegawai_desa add constraint pegawai_desa_dusun_kasun_check
  check (jabatan <> 'Kepala Dusun (Kasun)' or (dusun is not null and length(trim(dusun)) > 0)) not valid;

alter table public.pegawai_desa drop constraint if exists pegawai_desa_periode_tugas_check;
alter table public.pegawai_desa add constraint pegawai_desa_periode_tugas_check
  check (tanggal_berhenti is null or tanggal_mulai is null or tanggal_berhenti >= tanggal_mulai);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_pegawai_updated_at on public.pegawai_desa;
create trigger set_pegawai_updated_at
before update on public.pegawai_desa
for each row execute function public.set_updated_at();

-- (e) Aturan status absensi ditegakkan di database.
-- Data live bersih untuk dua constraint pertama, sehingga langsung divalidasi.
alter table public.absensi_harian drop constraint if exists absensi_status_khusus_keterangan_check;
alter table public.absensi_harian add constraint absensi_status_khusus_keterangan_check
  check (status not in ('Izin', 'Sakit', 'Dinas Luar', 'Alpha') or length(trim(coalesce(keterangan, ''))) > 0);

alter table public.absensi_harian drop constraint if exists absensi_status_khusus_tanpa_jam_check;
alter table public.absensi_harian add constraint absensi_status_khusus_tanpa_jam_check
  check (status not in ('Izin', 'Sakit', 'Alpha') or (jam_masuk is null and jam_pulang is null));

-- 2 baris lama melanggar: Hadir tanpa jam_masuk (keterangan "Otomatis: tidak ada absensi...").
-- Constraint dipasang sebagai not valid agar data lama tidak diubah diam-diam.
-- Perbaikan manual tersedia di supabase/fix/2026-12-12_perbaiki_hadir_tanpa_jam_masuk.sql
alter table public.absensi_harian drop constraint if exists absensi_status_kehadiran_jam_masuk_check;
alter table public.absensi_harian add constraint absensi_status_kehadiran_jam_masuk_check
  check (status not in ('Hadir', 'Terlambat') or jam_masuk is not null) not valid;

-- (f) Jejak sumber absensi, lokasi, foto, dan pelaku perubahan.
alter table public.absensi_harian add column if not exists sumber text not null default 'manual';
alter table public.absensi_harian drop constraint if exists absensi_sumber_check;
alter table public.absensi_harian add constraint absensi_sumber_check
  check (sumber in ('manual', 'qr', 'kiosk', 'sistem'));

alter table public.absensi_harian add column if not exists lat numeric null;
alter table public.absensi_harian add column if not exists lng numeric null;
alter table public.absensi_harian add column if not exists akurasi_meter numeric null;
alter table public.absensi_harian add column if not exists foto_path text null;
alter table public.absensi_harian add column if not exists dibuat_oleh uuid null;
alter table public.absensi_harian add column if not exists diubah_oleh uuid null;

-- Indeks pendukung rekap dan pencarian.
create index if not exists absensi_pegawai_tanggal_idx on public.absensi_harian (pegawai_id, tanggal desc);
create index if not exists pegawai_desa_aktif_idx on public.pegawai_desa (aktif);

-- ===== 20261212130000_auth_peran_log.sql =====
-- Profil pengguna, log aktivitas, dan proteksi brute-force.

create table if not exists public.profil (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username = lower(username) and username ~ '^[a-z0-9._-]{3,30}$'),
  nama text not null check (length(trim(nama)) > 0),
  peran text not null check (peran in ('ADMIN', 'OPERATOR', 'PIMPINAN', 'PEGAWAI')),
  pegawai_id text null unique references public.pegawai_desa(id) on update cascade on delete restrict,
  aktif boolean not null default true,
  wajib_ganti_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profil_pegawai_wajib_check check (peran <> 'PEGWAIIII' or pegawai_id is not null)
);

drop trigger if exists set_profil_updated_at on public.profil;
create trigger set_profil_updated_at before update on public.profil for each row execute function public.set_updated_at();
alter table public.profil enable row level security;

create table if not exists public.log_aktivitas (
  id uuid primary key default gen_random_uuid(),
  waktu timestamptz not null default now(),
  user_id uuid null,
  username text,
  peran text,
  aksi text not null,
  entitas text,
  entitas_id text,
  nilai_lama jsonb,
  nilai_baru jsonb,
  ip text,
  user_agent text
);

create index if not exists log_aktivitas_waktu_idx on public.log_aktivitas (waktu desc);
create index if not exists log_aktivitas_user_waktu_idx on public.log_aktivitas (user_id, waktu desc);
create index if not exists log_aktivitas_aksi_idx on public.log_aktivitas (aksi);

create or replace function public.tolak_perubahan_log()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Log aktivitas bersifat append-only: % tidak diizinkan.', tg_op;
end;
$$;

drop trigger if exists log_aktivitas_append_only on public.log_aktivitas;
create trigger log_aktivitas_append_only before update or delete on public.log_aktivitas for each row execute function public.tolak_perubahan_log();
drop trigger if exists log_aktivitas_append_only_truncate on public.log_aktivitas;
create trigger log_aktivitas_append_only_truncate before truncate on public.log_aktivitas for each statement execute function public.tolak_perubahan_log();
alter table public.log_aktivitas enable row level security;

create table if not exists public.percobaan_login (
  username text not null,
  ip text not null,
  jumlah_gagal integer not null default 0 check (jumlah_gagal >= 0),
  terkunci_sampai timestamptz null,
  updated_at timestamptz not null default now(),
  primary key (username, ip)
);

drop trigger if exists set_percobaan_login_updated_at on public.percobaan_login;
create trigger set_percobaan_login_updated_at before update on public.percobaan_login for each row execute function public.set_updated_at();
alter table public.percobaan_login enable row level security;


-- ===== 20261213033054_tahap3_waktu_kerja.sql =====
-- Tahap 3: dasar waktu kerja (aditif).
-- Pengaturan desa, periode/jam kerja, hari libur, penutupan harian, dan fungsi
-- sumber kebenaran untuk menghitung hari kerja efektif serta status Hadir/Terlambat.
-- Semua tabel baru: RLS aktif TANPA policy (deny-all untuk anon/authenticated).
-- Semua fungsi baru: hak eksekusi DICABUT dari public/anon/authenticated.

-- ============ extension ============
create extension if not exists btree_gist;

-- ============ public.pengaturan ============
create table if not exists public.pengaturan (
  id smallint primary key default 1 check (id = 1),
  nama_desa text not null default 'Geneng',
  kecamatan text not null default '',
  kabupaten text not null default '',
  provinsi text not null default '',
  alamat text not null default '',
  telepon text not null default '',
  email text not null default '',
  penutupan_aktif boolean not null default false,
  jam_tutup time not null default '17:00',
  penutupan_mulai_tanggal date null,
  updated_at timestamptz not null default now()
);

drop trigger if exists set_pengaturan_updated_at on public.pengaturan;
create trigger set_pengaturan_updated_at
before update on public.pengaturan
for each row execute function public.set_updated_at();

-- Baris tunggal bawaan (identitas desa tetap bisa diedit, penutupan NONAKTIF).
insert into public.pengaturan (id) values (1) on conflict (id) do nothing;

alter table public.pengaturan enable row level security;

-- ============ public.periode_jam_kerja ============
create table if not exists public.periode_jam_kerja (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  jenis text not null check (jenis in ('reguler', 'khusus')),
  mulai date not null,
  selesai date null check (selesai is null or selesai >= mulai),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tepat SATU periode reguler.
create unique index if not exists periode_reguler_tunggal_idx
  on public.periode_jam_kerja ((true)) where jenis = 'reguler';

-- Periode khusus tidak boleh saling tumpang tindih.
alter table public.periode_jam_kerja
  add constraint periode_khusus_tumpang_tindih_excl
  exclude using gist (daterange(mulai, selesai, '[)') with &&) where (jenis = 'khusus');

drop trigger if exists set_periode_jam_kerja_updated_at on public.periode_jam_kerja;
create trigger set_periode_jam_kerja_updated_at
before update on public.periode_jam_kerja
for each row execute function public.set_updated_at();

alter table public.periode_jam_kerja enable row level security;

-- Periode reguler bawaan: Senin-Jumat 08:00-16:00, tol 0; Sabtu-Minggu libur.
-- Dijaga agar migrasi aman dijalankan ulang.
insert into public.periode_jam_kerja (id, nama, jenis, mulai)
select gen_random_uuid(), 'Reguler', 'reguler', '2020-01-01'::date
where not exists (select 1 from public.periode_jam_kerja where jenis = 'reguler');

-- ============ public.jam_kerja_hari ============
create table if not exists public.jam_kerja_hari (
  periode_id uuid not null references public.periode_jam_kerja(id) on delete cascade,
  hari smallint not null check (hari between 1 and 7),
  hari_kerja boolean not null default false,
  jam_masuk time null,
  jam_pulang time null,
  toleransi_menit smallint not null default 0 check (toleransi_menit between 0 and 120),
  primary key (periode_id, hari),
  constraint jam_kerja_hari_waktu_check check (
    not hari_kerja or (jam_masuk is not null and jam_pulang is not null and jam_pulang > jam_masuk)
  )
);

alter table public.jam_kerja_hari enable row level security;

-- Isi bawaan untuk periode reguler (7 hari). Senin=1 ... Minggu=7 (ISO).
insert into public.jam_kerja_hari (periode_id, hari, hari_kerja, jam_masuk, jam_pulang, toleransi_menit)
select p.id, h.hari, h.hari_kerja, h.jam_masuk, h.jam_pulang, 0
from public.periode_jam_kerja p
cross join (
  values
    (1, true,  '08:00'::time, '16:00'::time),
    (2, true,  '08:00'::time, '16:00'::time),
    (3, true,  '08:00'::time, '16:00'::time),
    (4, true,  '08:00'::time, '16:00'::time),
    (5, true,  '08:00'::time, '16:00'::time),
    (6, false, null::time,    null::time),
    (7, false, null::time,    null::time)
) as h(hari, hari_kerja, jam_masuk, jam_pulang)
where p.jenis = 'reguler'
on conflict (periode_id, hari) do nothing;

-- ============ public.hari_libur ============
create table if not exists public.hari_libur (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null unique,
  nama text not null check (length(trim(nama)) > 0),
  jenis text not null check (jenis in ('nasional', 'cuti_bersama', 'desa')),
  keterangan text not null default '',
  sumber text not null default 'manual' check (sumber in ('manual', 'impor')),
  dibuat_oleh uuid null,
  created_at timestamptz not null default now()
);

create index if not exists hari_libur_tanggal_idx on public.hari_libur (tanggal);

alter table public.hari_libur enable row level security;

-- ============ public.penutupan_harian ============
create table if not exists public.penutupan_harian (
  tanggal date primary key,
  dijalankan_pada timestamptz not null default now(),
  jumlah_alpha integer not null default 0 check (jumlah_alpha >= 0),
  sumber text not null check (sumber in ('cron', 'manual')),
  dijalankan_oleh uuid null
);

alter table public.penutupan_harian enable row level security;

-- ============ fungsi sumber kebenaran ============
-- Semua fungsi: stable, set search_path = '', dan hak eksekusi dicabut dari PUBLIC.

create or replace function public.aturan_jam_kerja(p_tanggal date)
returns table (
  hari_kerja boolean,
  jam_masuk time,
  jam_pulang time,
  toleransi_menit smallint,
  batas_terlambat time,
  nama_periode text
)
language sql
stable
set search_path = ''
as $$
  with periode_berlaku as (
    -- Periode khusus yang mencakup tanggal menang atas reguler.
    select p.id, p.nama, 1 as prioritas
    from public.periode_jam_kerja p
    where p.jenis = 'khusus'
      and p_tanggal >= p.mulai
      and (p.selesai is null or p_tanggal < p.selesai)
    union all
    select p.id, p.nama, 2 as prioritas
    from public.periode_jam_kerja p
    where p.jenis = 'reguler'
  )
  select
    j.hari_kerja,
    j.jam_masuk,
    j.jam_pulang,
    j.toleransi_menit,
    (j.jam_masuk + make_interval(mins => j.toleransi_menit))::time as batas_terlambat,
    pb.nama
  from periode_berlaku pb
  join public.jam_kerja_hari j on j.periode_id = pb.id
  where j.hari = extract(isodow from p_tanggal)
  order by pb.prioritas
  limit 1;
$$;

create or replace function public.hari_kerja_efektif(p_tanggal date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    coalesce((select a.hari_kerja from public.aturan_jam_kerja(p_tanggal) a), false)
    and not exists (select 1 from public.hari_libur l where l.tanggal = p_tanggal);
$$;

create or replace function public.pegawai_wajib_hadir(p_pegawai_id text, p_tanggal date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    exists (
      select 1 from public.pegawai_desa pg
      where pg.id = p_pegawai_id
        and pg.aktif
        and (pg.tanggal_mulai is null or pg.tanggal_mulai <= p_tanggal)
        and (pg.tanggal_berhenti is null or pg.tanggal_berhenti >= p_tanggal)
    )
    and public.hari_kerja_efektif(p_tanggal);
$$;

create or replace function public.status_masuk(p_tanggal date, p_jam time)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when not public.hari_kerja_efektif(p_tanggal) then null
    when p_jam <= (select batas_terlambat from public.aturan_jam_kerja(p_tanggal)) then 'Hadir'
    else 'Terlambat'
  end;
$$;

-- Penutupan harian: membuat baris Alpha untuk pegawai yang wajib hadir tapi belum punya catatan.
-- Idempoten (on conflict do nothing). Menolak tanggal terlarang.
create or replace function public.tutup_hari(p_tanggal date, p_sumber text, p_oleh uuid default null)
returns integer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_aturan public.periode_jam_kerja%rowtype;
  v_jam_tutup time;
  v_penutupan_aktif boolean;
  v_mulai_tanggal date;
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_jam_sekarang time := (now() at time zone 'Asia/Jakarta')::time;
  v_jumlah integer := 0;
begin
  if p_sumber not in ('cron', 'manual') then
    raise exception 'Sumber penutupan tidak valid.' using errcode = '22000';
  end if;

  select penutupan_aktif, jam_tutup, penutupan_mulai_tanggal
    into v_penutupan_aktif, v_jam_tutup, v_mulai_tanggal
  from public.pengaturan where id = 1;

  if p_sumber = 'cron' and not v_penutupan_aktif then
    raise exception 'Penutupan harian otomatis belum diaktifkan.' using errcode = '55000', hint = 'aktifkan';
  end if;

  if v_mulai_tanggal is null then
    raise exception 'penutupan_mulai_tanggal wajib diisi sebelum penutupan berjalan.' using errcode = '22000';
  end if;
  if p_tanggal < v_mulai_tanggal then
    raise exception 'Tanggal sebelum penutupan_mulai_tanggal tidak dapat diproses.' using errcode = '22000';
  end if;
  if p_tanggal > v_hari_ini then
    raise exception 'Tanggal di masa depan tidak dapat diproses.' using errcode = '22000';
  end if;
  if p_sumber = 'cron' and p_tanggal = v_hari_ini and v_jam_sekarang < v_jam_tutup then
    raise exception 'Belum waktunya tutup hari ini.' using errcode = '22000';
  end if;

  insert into public.absensi_harian (pegawai_id, tanggal, status, keterangan, sumber, dibuat_oleh)
  select pg.id, p_tanggal, 'Alpha', 'Tidak ada catatan kehadiran (ditutup otomatis)', 'sistem', p_oleh
  from public.pegawai_desa pg
  where public.pegawai_wajib_hadir(pg.id, p_tanggal)
    and not exists (
      select 1 from public.absensi_harian a
      where a.pegawai_id = pg.id and a.tanggal = p_tanggal
    );

  get diagnostics v_jumlah = row_count;

  insert into public.penutupan_harian (tanggal, dijalankan_pada, jumlah_alpha, sumber, dijalankan_oleh)
  values (p_tanggal, now(), v_jumlah, p_sumber, p_oleh)
  on conflict (tanggal) do update
    set dijalankan_pada = now(), jumlah_alpha = excluded.jumlah_alpha, sumber = excluded.sumber, dijalankan_oleh = excluded.dijalankan_oleh;

  return v_jumlah;
end;
$$;

-- Dipanggil pg_cron tiap 15 menit (UTC). Logika WIB ada di dalam fungsi.
create or replace function public.tutup_hari_ini_bila_waktunya()
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_jam_tutup time;
  v_penutupan_aktif boolean;
  v_jam_sekarang time := (now() at time zone 'Asia/Jakarta')::time;
begin
  select penutupan_aktif, jam_tutup into v_penutupan_aktif, v_jam_tutup
  from public.pengaturan where id = 1;
  if not v_penutupan_aktif then
    return;
  end if;
  if v_jam_sekarang < v_jam_tutup then
    return;
  end if;
  if exists (select 1 from public.penutupan_harian where tanggal = v_hari_ini) then
    return;
  end if;
  perform public.tutup_hari(v_hari_ini, 'cron', null);
end;
$$;

-- Cabut hak eksekusi semua fungsi baru dari peran publik.
revoke execute on function public.aturan_jam_kerja(date) from public, anon, authenticated;
revoke execute on function public.hari_kerja_efektif(date) from public, anon, authenticated;
revoke execute on function public.pegawai_wajib_hadir(text, date) from public, anon, authenticated;
revoke execute on function public.status_masuk(date, time) from public, anon, authenticated;
revoke execute on function public.tutup_hari(date, text, uuid) from public, anon, authenticated;
revoke execute on function public.tutup_hari_ini_bila_waktunya() from public, anon, authenticated;

-- ===== 20261213093449_tahap4_absen_mandiri.sql =====
-- Tahap 4: absen mandiri tanpa selfie (aditif).
-- Pengaturan lokasi/QR/kiosk, PIN kiosk ber-hash, dan fungsi atomik absen masuk/pulang.
-- Semua fungsi: set search_path = '', hak eksekusi dicabut dari public/anon/authenticated.

-- ============ pengaturan: kolom absen mandiri ============
alter table public.pengaturan add column if not exists lokasi_lat numeric null;
alter table public.pengaturan add column if not exists lokasi_lng numeric null;
alter table public.pengaturan add column if not exists radius_meter integer not null default 100;
alter table public.pengaturan add column if not exists akurasi_maks_meter integer not null default 100;
alter table public.pengaturan add column if not exists absen_mandiri_aktif boolean not null default false;
alter table public.pengaturan add column if not exists geofence_wajib boolean not null default true;
alter table public.pengaturan add column if not exists qr_wajib boolean not null default true;
alter table public.pengaturan add column if not exists qr_interval_detik integer not null default 60;
alter table public.pengaturan add column if not exists kiosk_aktif boolean not null default false;

alter table public.pengaturan drop constraint if exists pengaturan_radius_check;
alter table public.pengaturan add constraint pengaturan_radius_check check (radius_meter between 20 and 1000);
alter table public.pengaturan drop constraint if exists pengaturan_akurasi_check;
alter table public.pengaturan add constraint pengaturan_akurasi_check check (akurasi_maks_meter between 10 and 500);
alter table public.pengaturan drop constraint if exists pengaturan_qr_interval_check;
alter table public.pengaturan add constraint pengaturan_qr_interval_check check (qr_interval_detik between 15 and 300);
-- Absen mandiri hanya bisa aktif bila minimal satu syarat dipilih.
alter table public.pengaturan drop constraint if exists pengaturan_absen_syarat_check;
alter table public.pengaturan add constraint pengaturan_absen_syarat_check
  check (not absen_mandiri_aktif or geofence_wajib or qr_wajib);

-- ============ pegawai_desa: PIN kiosk ============
alter table public.pegawai_desa add column if not exists pin_hash text null;
alter table public.pegawai_desa add column if not exists pin_diubah_pada timestamptz null;

-- ============ absensi_harian: sumber gps ============
alter table public.absensi_harian drop constraint if exists absensi_sumber_check;
alter table public.absensi_harian add constraint absensi_sumber_check
  check (sumber in ('manual', 'qr', 'gps', 'kiosk', 'sistem'));

-- ============ fungsi atomik ============
-- Kode kesalahan: 20001 = sudah ada catatan, 20002 = bukan hari kerja, 20003 = pegawai tidak
-- aktif/berhak, 20004 = belum masuk, 20005 = sudah pulang, 20006 = butuh konfirmasi pulang awal.

create or replace function public.catat_masuk(
  p_pegawai_id text,
  p_sumber text,
  p_lat numeric,
  p_lng numeric,
  p_akurasi numeric,
  p_oleh uuid
)
returns public.absensi_harian
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_tanggal date := (now() at time zone 'Asia/Jakarta')::date;
  v_jam time := date_trunc('minute', (now() at time zone 'Asia/Jakarta')::time);
  v_status text;
  v_baris public.absensi_harian;
  v_nama_libur text;
begin
  if p_sumber not in ('qr', 'gps', 'kiosk') then
    raise exception 'Sumber absen tidak valid.' using errcode = '22000';
  end if;
  if not exists (select 1 from public.pegawai_desa pg where pg.id = p_pegawai_id and pg.aktif) then
    raise exception 'Pegawai tidak ditemukan atau tidak aktif.' using errcode = '20003';
  end if;
  if not public.hari_kerja_efektif(v_tanggal) then
    select l.nama into v_nama_libur from public.hari_libur l where l.tanggal = v_tanggal;
    raise exception 'Hari ini bukan hari kerja%.', case when v_nama_libur is null then '' else ': ' || v_nama_libur end using errcode = '20002';
  end if;
  if exists (select 1 from public.absensi_harian a where a.pegawai_id = p_pegawai_id and a.tanggal = v_tanggal) then
    raise exception 'Sudah ada catatan absensi hari ini.' using errcode = '20001';
  end if;

  v_status := public.status_masuk(v_tanggal, v_jam);

  insert into public.absensi_harian (pegawai_id, tanggal, status, jam_masuk, keterangan, sumber, lat, lng, akurasi_meter, dibuat_oleh)
  values (p_pegawai_id, v_tanggal, coalesce(v_status, 'Hadir'), v_jam, '', p_sumber, p_lat, p_lng, p_akurasi, p_oleh)
  returning * into v_baris;

  return v_baris;
end;
$$;

create or replace function public.catat_pulang(
  p_pegawai_id text,
  p_sumber text,
  p_konfirmasi_awal boolean,
  p_oleh uuid
)
returns public.absensi_harian
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_tanggal date := (now() at time zone 'Asia/Jakarta')::date;
  v_jam time := date_trunc('minute', (now() at time zone 'Asia/Jakarta')::time);
  v_aturan_pulang time;
  v_baris public.absensi_harian;
begin
  if p_sumber not in ('qr', 'gps', 'kiosk') then
    raise exception 'Sumber absen tidak valid.' using errcode = '22000';
  end if;
  if not exists (select 1 from public.absensi_harian a where a.pegawai_id = p_pegawai_id and a.tanggal = v_tanggal and a.jam_masuk is not null) then
    raise exception 'Belum ada absen masuk hari ini.' using errcode = '20004';
  end if;
  if exists (select 1 from public.absensi_harian a where a.pegawai_id = p_pegawai_id and a.tanggal = v_tanggal and a.jam_pulang is not null) then
    raise exception 'Absen pulang hari ini sudah tercatat.' using errcode = '20005';
  end if;

  select jam_pulang into v_aturan_pulang from public.aturan_jam_kerja(v_tanggal);
  if v_aturan_pulang is not null and v_jam < v_aturan_pulang and not p_konfirmasi_awal then
    raise exception 'Pulang lebih awal dari %. Konfirmasi diperlukan.', v_aturan_pulang using errcode = '20006';
  end if;

  update public.absensi_harian
  set jam_pulang = v_jam,
      diubah_oleh = p_oleh,
      keterangan = case when v_aturan_pulang is not null and v_jam < v_aturan_pulang
        then trim(keterangan || ' Pulang lebih awal dari ' || v_aturan_pulang || '.')
        else keterangan end
  where pegawai_id = p_pegawai_id and tanggal = v_tanggal and jam_pulang is null
  returning * into v_baris;

  if v_baris.id is null then
    raise exception 'Absen pulang hari ini sudah tercatat.' using errcode = '20005';
  end if;

  return v_baris;
end;
$$;

revoke execute on function public.catat_masuk(text, text, numeric, numeric, numeric, uuid) from public, anon, authenticated;
revoke execute on function public.catat_pulang(text, text, boolean, uuid) from public, anon, authenticated;

-- ===== 20261213103050_tahap5_pengelolaan_data.sql =====
-- Tahap 5: pengelolaan data (aditif).
-- CRUD pegawai (sequence ID), koreksi absensi beralasan, pengajuan izin/sakit rentang
-- tanggal dengan persetujuan, agenda dinas luar, dan lampiran Storage privat.
-- Semua fungsi: set search_path = '', hak eksekusi dicabut dari public/anon/authenticated.

-- ============ pengaturan tambahan ============
alter table public.pengaturan add column if not exists izin_maks_mundur_hari smallint not null default 3;
alter table public.pengaturan add column if not exists izin_maks_hari smallint not null default 30;
alter table public.pengaturan add column if not exists lampiran_sakit_wajib boolean not null default false;

-- ============ sequence ID pegawai ============
create sequence if not exists public.pegawai_id_seq;

-- Inisialisasi di atas nomor tertinggi 'pg-<angka>' yang sudah ada.
do $$
declare
  v_maks integer;
begin
  select coalesce(max(substring(id from '^pg-([0-9]+)$')::integer), 0)
    into v_maks
  from public.pegawai_desa
  where id ~ '^pg-[0-9]+$';
  if v_maks > 0 then
    perform setval('public.pegawai_id_seq', v_maks, true);
  end if;
end;
$$;

create or replace function public.buat_id_pegawai()
returns text
language sql
volatile
set search_path = ''
as $$
  select 'pg-' || lpad(nextval('public.pegawai_id_seq')::text, 3, '0');
$$;

-- ============ pengajuan_izin ============
create table if not exists public.pengajuan_izin (
  id uuid primary key default gen_random_uuid(),
  pegawai_id text not null references public.pegawai_desa(id) on update cascade on delete restrict,
  jenis text not null check (jenis in ('Izin', 'Sakit')),
  tanggal_mulai date not null,
  tanggal_selesai date not null,
  alasan text not null check (length(trim(alasan)) >= 5),
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak', 'dibatalkan')),
  asal text not null default 'pegawai' check (asal in ('pegawai', 'admin')),
  diajukan_oleh uuid null,
  diajukan_pada timestamptz not null default now(),
  ditinjau_oleh uuid null,
  ditinjau_pada timestamptz null,
  catatan_peninjau text null,
  updated_at timestamptz not null default now(),
  constraint pengajuan_izin_rentang_check check (tanggal_selesai >= tanggal_mulai)
);

-- Satu pegawai tidak boleh punya dua pengajuan menunggu/disetujui yang tumpang tindih.
alter table public.pengajuan_izin
  add constraint pengajuan_izin_tumpang_tindih_excl
  exclude using gist (
    pegawai_id with =,
    daterange(tanggal_mulai, tanggal_selesai, '[]') with &&
  ) where (status in ('menunggu', 'disetujui'));

create index if not exists pengajuan_izin_pegawai_tanggal_idx on public.pengajuan_izin (pegawai_id, tanggal_mulai);
create index if not exists pengajuan_izin_status_idx on public.pengajuan_izin (status);

drop trigger if exists set_pengajuan_izin_updated_at on public.pengajuan_izin;
create trigger set_pengajuan_izin_updated_at
before update on public.pengajuan_izin
for each row execute function public.set_updated_at();

alter table public.pengajuan_izin enable row level security;

-- ============ agenda_dinas_luar ============
create table if not exists public.agenda_dinas_luar (
  id uuid primary key default gen_random_uuid(),
  judul text not null check (length(trim(judul)) > 0),
  tujuan text not null default '',
  nomor_surat_tugas text not null default '',
  keterangan text not null default '',
  tanggal_mulai date not null,
  tanggal_selesai date not null,
  status text not null default 'berlaku' check (status in ('berlaku', 'dibatalkan')),
  dibuat_oleh uuid null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agenda_rentang_check check (tanggal_selesai >= tanggal_mulai)
);

create index if not exists agenda_rentang_idx on public.agenda_dinas_luar (tanggal_mulai, tanggal_selesai);

drop trigger if exists set_agenda_updated_at on public.agenda_dinas_luar;
create trigger set_agenda_updated_at
before update on public.agenda_dinas_luar
for each row execute function public.set_updated_at();

alter table public.agenda_dinas_luar enable row level security;

create table if not exists public.agenda_peserta (
  agenda_id uuid not null references public.agenda_dinas_luar(id) on delete cascade,
  pegawai_id text not null references public.pegawai_desa(id) on update cascade on delete restrict,
  primary key (agenda_id, pegawai_id)
);

alter table public.agenda_peserta enable row level security;

-- ============ absensi_harian: tautan izin/agenda ============
alter table public.absensi_harian add column if not exists izin_id uuid null references public.pengajuan_izin(id) on delete set null;
alter table public.absensi_harian add column if not exists agenda_id uuid null references public.agenda_dinas_luar(id) on delete set null;

alter table public.absensi_harian drop constraint if exists absensi_sumber_check;
alter table public.absensi_harian add constraint absensi_sumber_check
  check (sumber in ('manual', 'qr', 'gps', 'kiosk', 'sistem', 'izin', 'agenda'));

create index if not exists absensi_izin_idx on public.absensi_harian (izin_id);
create index if not exists absensi_agenda_idx on public.absensi_harian (agenda_id);

-- ============ koreksi_absensi (append-only) ============
create table if not exists public.koreksi_absensi (
  id uuid primary key default gen_random_uuid(),
  absensi_id uuid null references public.absensi_harian(id) on delete set null,
  pegawai_id text not null,
  tanggal date not null,
  nilai_lama jsonb null,
  nilai_baru jsonb not null,
  alasan text not null check (length(trim(alasan)) >= 5),
  dikoreksi_oleh uuid null,
  dikoreksi_pada timestamptz not null default now()
);

create index if not exists koreksi_absensi_tanggal_idx on public.koreksi_absensi (tanggal desc);
create index if not exists koreksi_absensi_pegawai_idx on public.koreksi_absensi (pegawai_id, tanggal desc);

create or replace function public.tolak_perubahan_koreksi()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Riwayat koreksi bersifat append-only: % tidak diizinkan.', tg_op;
end;
$$;

drop trigger if exists koreksi_absensi_append_only on public.koreksi_absensi;
create trigger koreksi_absensi_append_only
before update or delete on public.koreksi_absensi
for each row execute function public.tolak_perubahan_koreksi();

alter table public.koreksi_absensi enable row level security;

-- ============ lampiran ============
create table if not exists public.lampiran (
  id uuid primary key default gen_random_uuid(),
  pengajuan_id uuid null references public.pengajuan_izin(id) on delete cascade,
  agenda_id uuid null references public.agenda_dinas_luar(id) on delete cascade,
  path text not null,
  nama_asli text not null,
  mime text not null,
  ukuran integer not null check (ukuran >= 0),
  diunggah_oleh uuid null,
  created_at timestamptz not null default now(),
  constraint lampiran_tepat_satu_check check ((pengajuan_id is null) <> (agenda_id is null))
);

create index if not exists lampiran_pengajuan_idx on public.lampiran (pengajuan_id);
create index if not exists lampiran_agenda_idx on public.lampiran (agenda_id);

alter table public.lampiran enable row level security;

-- Bucket Storage privat (hanya service role yang bisa mengakses).
insert into storage.buckets (id, name, public)
values ('lampiran', 'lampiran', false)
on conflict (id) do nothing;

-- ============ fungsi: terapkan rentang absensi ============
-- Mengisi hari kerja efektif dalam rentang dengan status tertentu, melewati hari libur
-- dan baris yang sudah berisi catatan non-Alpha-sistem.
create or replace function public.terapkan_rentang_absensi(
  p_pegawai_id text,
  p_dari date,
  p_sampai date,
  p_status text,
  p_keterangan text,
  p_sumber text,
  p_izin_id uuid,
  p_agenda_id uuid,
  p_oleh uuid
)
returns table (diterapkan integer, dilewati jsonb)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_tanggal date;
  v_ada public.absensi_harian;
  v_diterapkan integer := 0;
  v_dilewati jsonb := '[]'::jsonb;
begin
  if p_sumber not in ('izin', 'agenda') then
    raise exception 'Sumber rentang tidak valid.' using errcode = '22000';
  end if;
  if p_sampai < p_dari then
    raise exception 'Tanggal selesai tidak boleh sebelum mulai.' using errcode = '22000';
  end if;

  for v_tanggal in select generate_series(p_dari, p_sampai, interval '1 day')::date loop
    if not public.pegawai_wajib_hadir(p_pegawai_id, v_tanggal) then
      continue; -- hari libur/akhir pekan/di luar masa tugas: dilewati diam-diam
    end if;

    select * into v_ada from public.absensi_harian a where a.pegawai_id = p_pegawai_id and a.tanggal = v_tanggal;

    if v_ada.id is null then
      insert into public.absensi_harian (pegawai_id, tanggal, status, keterangan, sumber, izin_id, agenda_id, dibuat_oleh)
      values (p_pegawai_id, v_tanggal, p_status, p_keterangan, p_sumber, p_izin_id, p_agenda_id, p_oleh);
      v_diterapkan := v_diterapkan + 1;
    elsif v_ada.status = 'Alpha' and v_ada.sumber = 'sistem' then
      insert into public.koreksi_absensi (absensi_id, pegawai_id, tanggal, nilai_lama, nilai_baru, alasan, dikoreksi_oleh)
      values (v_ada.id, p_pegawai_id, v_tanggal, to_jsonb(v_ada) - 'created_at' - 'updated_at',
              jsonb_build_object('status', p_status, 'keterangan', p_keterangan, 'sumber', p_sumber), 'Diganti oleh ' || p_sumber, p_oleh);
      update public.absensi_harian
      set status = p_status, keterangan = p_keterangan, sumber = p_sumber, izin_id = p_izin_id, agenda_id = p_agenda_id, diubah_oleh = p_oleh
      where id = v_ada.id;
      v_diterapkan := v_diterapkan + 1;
    else
      v_dilewati := v_dilewati || jsonb_build_array(jsonb_build_object('tanggal', v_tanggal, 'alasan', 'Sudah tercatat ' || v_ada.status));
    end if;
  end loop;

  return query select v_diterapkan, v_dilewati;
end;
$$;

-- ============ fungsi: pengajuan izin ============
create or replace function public.buat_pengajuan(
  p_pegawai_id text,
  p_jenis text,
  p_mulai date,
  p_selesai date,
  p_alasan text,
  p_asal text,
  p_oleh uuid
)
returns public.pengajuan_izin
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_pengaturan public.pengaturan%rowtype;
  v_baris public.pengajuan_izin;
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_ada_hari_kerja boolean;
begin
  select * into v_pengaturan from public.pengaturan where id = 1;
  if p_jenis not in ('Izin', 'Sakit') then
    raise exception 'Jenis pengajuan tidak valid.' using errcode = '22000';
  end if;
  if p_asal not in ('pegawai', 'admin') then
    raise exception 'Asal pengajuan tidak valid.' using errcode = '22000';
  end if;
  if p_selesai < p_mulai then
    raise exception 'Tanggal selesai tidak boleh sebelum mulai.' using errcode = '22000';
  end if;
  if not exists (select 1 from public.pegawai_desa pg where pg.id = p_pegawai_id and pg.aktif) then
    raise exception 'Pegawai tidak ditemukan atau tidak aktif.' using errcode = '20003';
  end if;
  if p_selesai - p_mulai + 1 > v_pengaturan.izin_maks_hari then
    raise exception 'Rentang pengajuan maksimal % hari.', v_pengaturan.izin_maks_hari using errcode = '22000';
  end if;
  if p_asal = 'pegawai' and p_mulai < v_hari_ini - v_pengaturan.izin_maks_mundur_hari then
    raise exception 'Tanggal mulai paling lama % hari ke belakang.', v_pengaturan.izin_maks_mundur_hari using errcode = '22000';
  end if;

  select exists (
    select 1 from generate_series(p_mulai, p_selesai, interval '1 day') d
    where public.hari_kerja_efektif(d::date)
  ) into v_ada_hari_kerja;
  if not v_ada_hari_kerja then
    raise exception 'Rentang tidak memuat satu pun hari kerja.' using errcode = '22000';
  end if;

  insert into public.pengajuan_izin (pegawai_id, jenis, tanggal_mulai, tanggal_selesai, alasan, status, asal, diajukan_oleh,
    ditinjau_oleh, ditinjau_pada)
  values (p_pegawai_id, p_jenis, p_mulai, p_selesai, trim(p_alasan), case when p_asal = 'admin' then 'disetujui' else 'menunggu' end, p_asal, p_oleh,
    case when p_asal = 'admin' then p_oleh else null end, case when p_asal = 'admin' then now() else null end)
  returning * into v_baris;

  if p_asal = 'admin' then
    perform public.terapkan_rentang_absensi(p_pegawai_id, p_mulai, p_selesai, p_jenis,
      p_jenis || ': ' || trim(p_alasan), 'izin', v_baris.id, null, p_oleh);
  end if;

  return v_baris;
end;
$$;

create or replace function public.setujui_pengajuan(p_id uuid, p_oleh uuid, p_catatan text default null)
returns table (diterapkan integer, dilewati jsonb)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_pengajuan public.pengajuan_izin;
begin
  update public.pengajuan_izin
  set status = 'disetujui', ditinjau_oleh = p_oleh, ditinjau_pada = now(), catatan_peninjau = p_catatan
  where id = p_id and status = 'menunggu'
  returning * into v_pengajuan;
  if v_pengajuan.id is null then
    raise exception 'Pengajuan tidak ditemukan atau sudah ditinjau.' using errcode = '20007';
  end if;
  return query
    select * from public.terapkan_rentang_absensi(v_pengajuan.pegawai_id, v_pengajuan.tanggal_mulai, v_pengajuan.tanggal_selesai,
      v_pengajuan.jenis, v_pengajuan.jenis || ': ' || v_pengajuan.alasan, 'izin', v_pengajuan.id, null, p_oleh);
end;
$$;

create or replace function public.tolak_pengajuan(p_id uuid, p_oleh uuid, p_catatan text)
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  if length(trim(coalesce(p_catatan, ''))) < 5 then
    raise exception 'Catatan penolakan wajib diisi (minimal 5 karakter).' using errcode = '22000';
  end if;
  update public.pengajuan_izin
  set status = 'ditolak', ditinjau_oleh = p_oleh, ditinjau_pada = now(), catatan_peninjau = p_catatan
  where id = p_id and status = 'menunggu';
  if not found then
    raise exception 'Pengajuan tidak ditemukan atau sudah ditinjau.' using errcode = '20007';
  end if;
end;
$$;

create or replace function public.batalkan_pengajuan(p_id uuid, p_oleh uuid, p_boleh_semua boolean)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_pengajuan public.pengajuan_izin;
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
begin
  select * into v_pengajuan from public.pengajuan_izin where id = p_id;
  if v_pengajuan.id is null then
    raise exception 'Pengajuan tidak ditemukan.' using errcode = '20007';
  end if;
  if v_pengajuan.status = 'menunggu' then
    update public.pengajuan_izin set status = 'dibatalkan' where id = p_id and status = 'menunggu';
  elsif v_pengajuan.status = 'disetujui' and p_boleh_semua then
    -- Hapus baris absensi tertaut untuk tanggal hari ini dan seterusnya; riwayat lampau dibiarkan.
    delete from public.absensi_harian
    where izin_id = p_id and tanggal >= v_hari_ini and sumber = 'izin';
    update public.pengajuan_izin set status = 'dibatalkan' where id = p_id and status = 'disetujui';
  else
    raise exception 'Pengajuan ini tidak dapat dibatalkan.' using errcode = '22000';
  end if;
end;
$$;

-- ============ fungsi: agenda dinas luar ============
create or replace function public.buat_agenda(
  p_judul text,
  p_tujuan text,
  p_nomor_surat text,
  p_keterangan text,
  p_mulai date,
  p_selesai date,
  p_peserta text[],
  p_oleh uuid
)
returns public.agenda_dinas_luar
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_agenda public.agenda_dinas_luar;
  v_peserta text;
begin
  if p_selesai < p_mulai then
    raise exception 'Tanggal selesai tidak boleh sebelum mulai.' using errcode = '22000';
  end if;
  if coalesce(array_length(p_peserta, 1), 0) = 0 then
    raise exception 'Pilih minimal satu peserta.' using errcode = '22000';
  end if;
  insert into public.agenda_dinas_luar (judul, tujuan, nomor_surat_tugas, keterangan, tanggal_mulai, tanggal_selesai, dibuat_oleh)
  values (trim(p_judul), coalesce(p_tujuan, ''), coalesce(p_nomor_surat, ''), coalesce(p_keterangan, ''), p_mulai, p_selesai, p_oleh)
  returning * into v_agenda;
  foreach v_peserta in array p_peserta loop
    insert into public.agenda_peserta (agenda_id, pegawai_id) values (v_agenda.id, v_peserta) on conflict do nothing;
    perform public.terapkan_rentang_absensi(v_peserta, p_mulai, p_selesai, 'Dinas Luar',
      'Dinas Luar: ' || trim(p_judul) || case when coalesce(p_tujuan, '') <> '' then ' (' || p_tujuan || ')' else '' end
        || case when coalesce(p_nomor_surat, '') <> '' then ' - ' || p_nomor_surat else '' end,
      'agenda', null, v_agenda.id, p_oleh);
  end loop;
  return v_agenda;
end;
$$;

create or replace function public.batalkan_agenda(p_id uuid, p_oleh uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
begin
  update public.agenda_dinas_luar set status = 'dibatalkan', updated_at = now() where id = p_id and status = 'berlaku';
  if not found then
    raise exception 'Agenda tidak ditemukan atau sudah dibatalkan.' using errcode = '20008';
  end if;
  delete from public.absensi_harian where agenda_id = p_id and tanggal >= v_hari_ini and sumber = 'agenda';
end;
$$;

-- ============ fungsi: koreksi absensi ============
create or replace function public.koreksi_catatan_absensi(
  p_pegawai_id text,
  p_tanggal date,
  p_status text,
  p_jam_masuk time,
  p_jam_pulang time,
  p_keterangan text,
  p_alasan text,
  p_oleh uuid
)
returns public.absensi_harian
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_lama public.absensi_harian;
  v_baru public.absensi_harian;
  v_status text := p_status;
  v_keterangan text := coalesce(p_keterangan, '');
begin
  if p_tanggal > v_hari_ini then
    raise exception 'Tanggal di masa depan tidak dapat dikoreksi.' using errcode = '22000';
  end if;
  if length(trim(coalesce(p_alasan, ''))) < 5 then
    raise exception 'Alasan koreksi wajib diisi (minimal 5 karakter).' using errcode = '22000';
  end if;
  if p_status not in ('Hadir', 'Terlambat', 'Izin', 'Sakit', 'Dinas Luar', 'Alpha') then
    raise exception 'Status tidak valid.' using errcode = '22000';
  end if;
  -- Status kehadiran selalu dihitung dari jam (admin tidak bisa mengarang).
  if p_status in ('Hadir', 'Terlambat') and p_jam_masuk is not null then
    v_status := coalesce(public.status_masuk(p_tanggal, p_jam_masuk), p_status);
  end if;

  select * into v_lama from public.absensi_harian where pegawai_id = p_pegawai_id and tanggal = p_tanggal;

  if v_lama.id is null then
    insert into public.absensi_harian (pegawai_id, tanggal, status, jam_masuk, jam_pulang, keterangan, sumber, dibuat_oleh)
    values (p_pegawai_id, p_tanggal, v_status, p_jam_masuk, p_jam_pulang, v_keterangan, 'manual', p_oleh)
    returning * into v_baru;
  else
    update public.absensi_harian
    set status = v_status, jam_masuk = p_jam_masuk, jam_pulang = p_jam_pulang, keterangan = v_keterangan,
        sumber = 'manual', izin_id = null, agenda_id = null, diubah_oleh = p_oleh
    where id = v_lama.id
    returning * into v_baru;
  end if;

  insert into public.koreksi_absensi (absensi_id, pegawai_id, tanggal, nilai_lama, nilai_baru, alasan, dikoreksi_oleh)
  values (v_baru.id, p_pegawai_id, p_tanggal,
    case when v_lama.id is null then null else to_jsonb(v_lama) - 'created_at' - 'updated_at' end,
    to_jsonb(v_baru) - 'created_at' - 'updated_at', trim(p_alasan), p_oleh);

  return v_baru;
end;
$$;

revoke execute on function public.buat_id_pegawai() from public, anon, authenticated;
revoke execute on function public.terapkan_rentang_absensi(text, date, date, text, text, text, uuid, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.buat_pengajuan(text, text, date, date, text, text, uuid) from public, anon, authenticated;
revoke execute on function public.setujui_pengajuan(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.tolak_pengajuan(uuid, uuid, text) from public, anon, authenticated;
revoke execute on function public.batalkan_pengajuan(uuid, uuid, boolean) from public, anon, authenticated;
revoke execute on function public.buat_agenda(text, text, text, text, date, date, text[], uuid) from public, anon, authenticated;
revoke execute on function public.batalkan_agenda(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.koreksi_catatan_absensi(text, date, text, time, time, text, text, uuid) from public, anon, authenticated;

-- ===== 20261213112836_tahap6_laporan.sql =====
-- Tahap 6: laporan dan ekspor (aditif).
-- Satu definisi rekap di database, dipakai Dashboard, halaman Rekap, dan ekspor.
-- Semua fungsi: set search_path = '', hak eksekusi dicabut dari public/anon/authenticated.

-- ============ pengaturan laporan ============
alter table public.pengaturan add column if not exists kades_pegawai_id text null references public.pegawai_desa(id) on update cascade on delete restrict;
alter table public.pengaturan add column if not exists sekdes_pegawai_id text null references public.pegawai_desa(id) on update cascade on delete restrict;
alter table public.pengaturan add column if not exists tempat_ttd text null;
alter table public.pengaturan add column if not exists dinas_luar_dihitung_hadir boolean not null default true;

-- ============ definisi ============
-- tanggal_final: hari ini bila penutupan hari ini sudah ada, selain itu kemarin (WIB).
create or replace function public.tanggal_final()
returns date
language sql
stable
set search_path = ''
as $$
  select case
    when exists (select 1 from public.penutupan_harian p where p.tanggal = (now() at time zone 'Asia/Jakarta')::date)
      then (now() at time zone 'Asia/Jakarta')::date
    else ((now() at time zone 'Asia/Jakarta')::date - 1)
  end;
$$;

-- Menit terlambat: satu definisi, sama dengan keteranganTerlambat di TypeScript.
create or replace function public.menit_terlambat(p_tanggal date, p_jam_masuk time)
returns integer
language sql
stable
set search_path = ''
as $$
  select greatest(0,
    extract(hour from p_jam_masuk)::integer * 60 + extract(minute from p_jam_masuk)::integer
    - extract(hour from a.batas_terlambat)::integer * 60 - extract(minute from a.batas_terlambat)::integer
  )
  from public.aturan_jam_kerja(p_tanggal) a
  where a.batas_terlambat is not null;
$$;

-- Rekap per pegawai. Persentase = (hadir + terlambat + (dinas luar bila dihitung)) / hari_wajib.
create or replace function public.rekap_pegawai(
  p_dari date,
  p_sampai date,
  p_jabatan text[] default null,
  p_pegawai_id text default null,
  p_termasuk_nonaktif boolean default false
)
returns table (
  pegawai_id text, nama text, jabatan text,
  hari_wajib bigint, hadir bigint, terlambat bigint, izin bigint, sakit bigint, dinas_luar bigint,
  alpha bigint, tanpa_catatan bigint, di_luar_jadwal bigint,
  menit_terlambat bigint, menit_kerja bigint, tanpa_jam_pulang bigint, persen_kehadiran numeric
)
language sql
stable
set search_path = ''
as $$
  with batas as (select least(p_sampai, public.tanggal_final()) as sampai),
  pg as (
    select p.id, p.nama, p.jabatan
    from public.pegawai_desa p
    where (p_termasuk_nonaktif or p.aktif)
      and (p_pegawai_id is null or p.id = p_pegawai_id)
      and (p_jabatan is null or p.jabatan = any(p_jabatan))
  ), wajib as (
    select pg.id as pegawai_id, d::date as tanggal
    from pg, batas
    cross join generate_series(p_dari, batas.sampai, interval '1 day') d
    where public.pegawai_wajib_hadir(pg.id, d::date)
  ), catatan as (
    select a.* from public.absensi_harian a
    join pg on pg.id = a.pegawai_id
    cross join batas
    where a.tanggal between p_dari and batas.sampai
  ), dasar as (
    select pg.id, pg.nama, pg.jabatan,
      (select count(*) from wajib w where w.pegawai_id = pg.id) as hari_wajib,
      (select count(*) from catatan c join wajib w on w.pegawai_id = c.pegawai_id and w.tanggal = c.tanggal where c.pegawai_id = pg.id and c.status = 'Hadir') as hadir,
      (select count(*) from catatan c join wajib w on w.pegawai_id = c.pegawai_id and w.tanggal = c.tanggal where c.pegawai_id = pg.id and c.status = 'Terlambat') as terlambat,
      (select count(*) from catatan c join wajib w on w.pegawai_id = c.pegawai_id and w.tanggal = c.tanggal where c.pegawai_id = pg.id and c.status = 'Izin') as izin,
      (select count(*) from catatan c join wajib w on w.pegawai_id = c.pegawai_id and w.tanggal = c.tanggal where c.pegawai_id = pg.id and c.status = 'Sakit') as sakit,
      (select count(*) from catatan c join wajib w on w.pegawai_id = c.pegawai_id and w.tanggal = c.tanggal where c.pegawai_id = pg.id and c.status = 'Dinas Luar') as dinas_luar,
      (select count(*) from catatan c join wajib w on w.pegawai_id = c.pegawai_id and w.tanggal = c.tanggal where c.pegawai_id = pg.id and c.status = 'Alpha') as alpha,
      (select count(*) from wajib w where w.pegawai_id = pg.id
        and not exists (select 1 from public.absensi_harian a where a.pegawai_id = pg.id and a.tanggal = w.tanggal)) as tanpa_catatan,
      (select count(*) from catatan c where c.pegawai_id = pg.id
        and not exists (select 1 from wajib w where w.pegawai_id = c.pegawai_id and w.tanggal = c.tanggal)) as di_luar_jadwal,
      (select coalesce(sum(public.menit_terlambat(c.tanggal, c.jam_masuk)), 0)::bigint from catatan c where c.pegawai_id = pg.id and c.status = 'Terlambat' and c.jam_masuk is not null) as menit_terlambat,
      (select coalesce(sum(extract(epoch from (c.jam_pulang - c.jam_masuk)) / 60), 0)::bigint from catatan c where c.pegawai_id = pg.id and c.jam_masuk is not null and c.jam_pulang is not null) as menit_kerja,
      (select count(*) from catatan c where c.pegawai_id = pg.id and c.status in ('Hadir','Terlambat') and c.jam_masuk is not null and c.jam_pulang is null) as tanpa_jam_pulang
    from pg
  )
  select d.id, d.nama, d.jabatan, d.hari_wajib, d.hadir, d.terlambat, d.izin, d.sakit, d.dinas_luar,
    d.alpha, d.tanpa_catatan, d.di_luar_jadwal, d.menit_terlambat, d.menit_kerja, d.tanpa_jam_pulang,
    case when d.hari_wajib = 0 then null
      else round((
        (d.hadir + d.terlambat + (case when (select p.dinas_luar_dihitung_hadir from public.pengaturan p where p.id = 1) then d.dinas_luar else 0 end))::numeric
        / d.hari_wajib * 100
      ), 1)
    end
  from dasar d
  order by d.nama;
$$;

-- Rekap per tanggal (grafik tren dan Dashboard).
create or replace function public.rekap_harian(p_dari date, p_sampai date, p_jabatan text[] default null)
returns table (
  tanggal date, jumlah_wajib bigint, hadir bigint, terlambat bigint, izin bigint, sakit bigint,
  dinas_luar bigint, alpha bigint, tanpa_catatan bigint, persen numeric
)
language sql
stable
set search_path = ''
as $$
  with batas as (select least(p_sampai, public.tanggal_final()) as sampai),
  hari as (
    select d::date as tgl from batas, generate_series(p_dari, batas.sampai, interval '1 day') d
    where public.hari_kerja_efektif(d::date)
  ), wajib as (
    select h.tgl, count(*) as jumlah
    from hari h
    join public.pegawai_desa p on p.aktif and (p_jabatan is null or p.jabatan = any(p_jabatan))
      and public.pegawai_wajib_hadir(p.id, h.tgl)
    group by h.tgl
  ), hitung as (
    select h.tgl,
      (select count(*) from public.absensi_harian a where a.tanggal = h.tgl and a.status = 'Hadir') as hadir,
      (select count(*) from public.absensi_harian a where a.tanggal = h.tgl and a.status = 'Terlambat') as terlambat,
      (select count(*) from public.absensi_harian a where a.tanggal = h.tgl and a.status = 'Izin') as izin,
      (select count(*) from public.absensi_harian a where a.tanggal = h.tgl and a.status = 'Sakit') as sakit,
      (select count(*) from public.absensi_harian a where a.tanggal = h.tgl and a.status = 'Dinas Luar') as dinas_luar,
      (select count(*) from public.absensi_harian a where a.tanggal = h.tgl and a.status = 'Alpha') as alpha,
      (select count(*) from public.pegawai_desa p where p.aktif and public.pegawai_wajib_hadir(p.id, h.tgl)
        and not exists (select 1 from public.absensi_harian a where a.pegawai_id = p.id and a.tanggal = h.tgl)) as tanpa_catatan,
      coalesce(w.jumlah, 0) as jumlah_wajib
    from hari h
    left join wajib w on w.tgl = h.tgl
  )
  select c.tgl, c.jumlah_wajib, c.hadir, c.terlambat, c.izin, c.sakit, c.dinas_luar, c.alpha, c.tanpa_catatan,
    case when c.jumlah_wajib = 0 then null
      else round((
        (c.hadir + c.terlambat + (case when (select p.dinas_luar_dihitung_hadir from public.pengaturan p where p.id = 1) then c.dinas_luar else 0 end))::numeric
        / c.jumlah_wajib * 100
      ), 1)
    end
  from hitung c
  order by c.tgl;
$$;

-- Matriks bulanan: satu huruf per pegawai per tanggal.
create or replace function public.rekap_matriks_bulanan(p_tahun int, p_bulan int, p_jabatan text[] default null)
returns table (
  pegawai_id text, nama text, tanggal date, kode text, jam_masuk time, jam_pulang time
)
language sql
stable
set search_path = ''
as $$
  with hari as (
    select d::date as tgl
    from generate_series(make_date(p_tahun, p_bulan, 1), (make_date(p_tahun, p_bulan, 1) + interval '1 month - 1 day')::date, interval '1 day') d
  )
  select p.id, p.nama, h.tgl,
    case
      when h.tgl > public.tanggal_final() then ''
      when not public.pegawai_wajib_hadir(p.id, h.tgl) then 'L'
      else coalesce(a.kode, '-')
    end,
    a.jam_masuk, a.jam_pulang
  from hari h
  cross join public.pegawai_desa p
  left join lateral (
    select case a2.status
      when 'Hadir' then 'H'
      when 'Terlambat' then 'T'
      when 'Izin' then 'I'
      when 'Sakit' then 'S'
      when 'Dinas Luar' then 'DL'
      when 'Alpha' then 'A'
      else '-'
    end as kode, a2.jam_masuk, a2.jam_pulang
    from public.absensi_harian a2
    where a2.pegawai_id = p.id and a2.tanggal = h.tgl
    limit 1
  ) a on true
  where p.aktif and (p_jabatan is null or p.jabatan = any(p_jabatan))
  order by p.nama, h.tgl;
$$;

-- Tahunan: per pegawai per bulan.
create or replace function public.rekap_tahunan(p_tahun int, p_jabatan text[] default null)
returns table (
  pegawai_id text, nama text, bulan int, hari_wajib bigint, hadir_efektif bigint, persen numeric
)
language sql
stable
set search_path = ''
as $$
  with dasar as (
    select r.id, r.nama, b.bulan,
      (select count(*) from generate_series(make_date(p_tahun, b.bulan, 1), (make_date(p_tahun, b.bulan, 1) + interval '1 month - 1 day')::date, interval '1 day') d
        where public.pegawai_wajib_hadir(r.id, d::date)) as hari_wajib,
      (select count(*) from public.absensi_harian a
        where a.pegawai_id = r.id and a.status in ('Hadir','Terlambat')
          and a.tanggal between make_date(p_tahun, b.bulan, 1) and (make_date(p_tahun, b.bulan, 1) + interval '1 month - 1 day')::date) as hadir_efektif
    from (select p.id, p.nama from public.pegawai_desa p where p.aktif and (p_jabatan is null or p.jabatan = any(p_jabatan))) r
    cross join generate_series(1, 12) as b(bulan)
  )
  select d.id, d.nama, d.bulan, d.hari_wajib, d.hadir_efektif,
    case when d.hari_wajib = 0 then null else round(d.hadir_efektif::numeric / d.hari_wajib * 100, 1) end
  from dasar d
  order by d.nama, d.bulan;
$$;

-- Detail harian satu pegawai.
create or replace function public.rekap_detail_pegawai(p_pegawai_id text, p_dari date, p_sampai date)
returns table (
  tanggal date, hari_nama text, kode text, status text, jam_masuk time, jam_pulang time,
  menit_terlambat integer, sumber text, dikoreksi boolean, keterangan text, di_luar_jadwal boolean
)
language sql
stable
set search_path = ''
as $$
  select h.tgl,
    to_char(h.tgl, 'Day'),
    case
      when h.tgl > public.tanggal_final() then ''
      when not public.pegawai_wajib_hadir(p_pegawai_id, h.tgl) then 'L'
      else coalesce(a.kode, '-')
    end,
    a.status, a.jam_masuk, a.jam_pulang,
    case when a.jam_masuk is not null then public.menit_terlambat(h.tgl, a.jam_masuk) else null end,
    a.sumber, a.dikoreksi, coalesce(a.keterangan, ''),
    (a.id is not null) and not public.pegawai_wajib_hadir(p_pegawai_id, h.tgl)
  from (select d::date as tgl from generate_series(p_dari, least(p_sampai, public.tanggal_final()), interval '1 day') d) h
  left join lateral (
    select a2.id, a2.status, a2.jam_masuk, a2.jam_pulang, a2.sumber, a2.keterangan,
      case a2.status
        when 'Hadir' then 'H' when 'Terlambat' then 'T' when 'Izin' then 'I'
        when 'Sakit' then 'S' when 'Dinas Luar' then 'DL' when 'Alpha' then 'A' else '-'
      end as kode,
      exists (select 1 from public.koreksi_absensi k where k.absensi_id = a2.id) as dikoreksi
    from public.absensi_harian a2
    where a2.pegawai_id = p_pegawai_id and a2.tanggal = h.tgl
    limit 1
  ) a on true
  order by h.tgl;
$$;

revoke execute on function public.tanggal_final() from public, anon, authenticated;
revoke execute on function public.menit_terlambat(date, time) from public, anon, authenticated;
revoke execute on function public.rekap_pegawai(date, date, text[], text, boolean) from public, anon, authenticated;
revoke execute on function public.rekap_harian(date, date, text[]) from public, anon, authenticated;
revoke execute on function public.rekap_matriks_bulanan(int, int, text[]) from public, anon, authenticated;
revoke execute on function public.rekap_tahunan(int, text[]) from public, anon, authenticated;
revoke execute on function public.rekap_detail_pegawai(text, date, date) from public, anon, authenticated;


-- ===== 20261213130459_tahap7_notifikasi.sql =====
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
