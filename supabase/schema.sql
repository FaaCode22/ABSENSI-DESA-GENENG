create extension if not exists pgcrypto;

create table if not exists public.pegawai_desa (
  id text primary key,
  nama text not null check (length(trim(nama)) > 0),
  nipd text not null unique check (nipd ~ '^[0-9]{6,30}$'),
  jabatan text not null check (jabatan in (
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

alter table public.pegawai_desa add column if not exists aktif boolean not null default true;

-- Upgrade instalasi lama tanpa menghapus pegawai atau riwayat absensi.
alter table public.pegawai_desa drop constraint if exists pegawai_desa_jabatan_check;
update public.pegawai_desa set jabatan = 'Kaur Perencanaan' where jabatan = 'Kaur Umum dan Perencanaan';
update public.pegawai_desa set jabatan = 'Kepala Dusun (Kasun)' where jabatan in ('Kepala Dusun I', 'Kepala Dusun II', 'Kepala Dusun III');
alter table public.pegawai_desa add constraint pegawai_desa_jabatan_check check (jabatan in (
  'Kepala Desa', 'Sekretaris Desa', 'Kaur Tata Usaha dan Umum', 'Kaur Keuangan',
  'Kaur Perencanaan', 'Kasi Pemerintahan', 'Kasi Kesejahteraan', 'Kasi Pelayanan',
  'Kepala Dusun (Kasun)'
));
alter table public.pegawai_desa alter column jabatan set default 'Sekretaris Desa';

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

drop trigger if exists set_absensi_updated_at on public.absensi_harian;
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger set_absensi_updated_at
before update on public.absensi_harian
for each row execute function public.set_updated_at();

insert into public.pegawai_desa (id, nama, nipd, jabatan) values
  ('pg-001', 'Siti Aminah', '3204011201800001', 'Sekretaris Desa'),
  ('pg-002', 'Budi Santoso', '3204011502850002', 'Kaur Keuangan'),
  ('pg-003', 'Rina Marlina', '3204014803900003', 'Kaur Perencanaan'),
  ('pg-004', 'Agus Setiawan', '3204011001820004', 'Kasi Pemerintahan'),
  ('pg-005', 'Dewi Lestari', '3204016104880005', 'Kasi Pelayanan'),
  ('pg-006', 'Hendra Gunawan', '3204010501790006', 'Kepala Dusun (Kasun)'),
  ('pg-007', 'Yusuf Maulana', '3204012202830007', 'Kepala Dusun (Kasun)'),
  ('pg-008', 'Ratna Wulandari', '3204016804870008', 'Kepala Dusun (Kasun)')
on conflict (id) do nothing;

-- Server-side service role only. Do not enable browser access using the service key.
alter table public.pegawai_desa enable row level security;
alter table public.absensi_harian enable row level security;
