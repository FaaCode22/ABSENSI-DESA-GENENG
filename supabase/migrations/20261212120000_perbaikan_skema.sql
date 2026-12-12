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
