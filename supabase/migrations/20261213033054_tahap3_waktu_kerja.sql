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
