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
