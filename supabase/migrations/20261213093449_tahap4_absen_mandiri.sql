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
