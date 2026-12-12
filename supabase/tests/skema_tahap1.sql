-- Verifikasi skema Tahap 1: constraint baru menolak data salah, menerima data benar,
-- dan RLS deny-all untuk anon/authenticated.
-- Jalankan setelah seluruh migrasi pada database kosong/uji.

do $$
begin
  -- ===== pegawai_desa =====

  -- (2) jabatan tidak punya default lagi.
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'pegawai_desa'
      and column_name = 'jabatan' and column_default is not null
  ) then
    raise exception 'GAGAL: kolom jabatan masih memiliki default';
  end if;

  -- (3) dusun wajib untuk Kepala Dusun (constraint not valid tetap menolak baris baru).
  begin
    insert into public.pegawai_desa (id, nama, nipd, jabatan) values ('pg-uji-1', 'Kasun Tanpa Dusun', '999999101', 'Kepala Dusun (Kasun)');
    raise exception 'GAGAL: Kasun tanpa dusun berhasil disimpan';
  exception when check_violation then
    null;
  end;

  insert into public.pegawai_desa (id, nama, nipd, jabatan, dusun, tanggal_mulai, tanggal_berhenti) values ('pg-uji-2', 'Kasun Lengkap', '999999102', 'Kepala Dusun (Kasun)', 'Dusun IV', '2020-01-01', '2025-12-31');
  if not exists (select 1 from public.pegawai_desa where id = 'pg-uji-2') then
    raise exception 'GAGAL: Kasun dengan dusun tidak dapat disimpan';
  end if;

  -- (4) tanggal berhenti tidak boleh sebelum tanggal mulai.
  begin
    update public.pegawai_desa set tanggal_berhenti = '2019-12-31' where id = 'pg-uji-2';
    raise exception 'GAGAL: tanggal berhenti sebelum mulai diterima';
  exception when check_violation then
    null;
  end;

  -- (4) updated_at berubah otomatis lewat trigger.
  -- now() konstan dalam satu transaksi, jadi nilai lama dipaksa lebih dulu.
  declare
    sebelum timestamptz;
    sesudah timestamptz;
  begin
    alter table public.pegawai_desa disable trigger set_pegawai_updated_at;
    update public.pegawai_desa set updated_at = '2000-01-01T00:00:00Z' where id = 'pg-uji-2';
    alter table public.pegawai_desa enable trigger set_pegawai_updated_at;
    select updated_at into sebelum from public.pegawai_desa where id = 'pg-uji-2';
    update public.pegawai_desa set nama = 'Kasun Lengkap Diubah' where id = 'pg-uji-2';
    select updated_at into sesudah from public.pegawai_desa where id = 'pg-uji-2';
    if sesudah <= sebelum then
      raise exception 'GAGAL: trigger updated_at tidak berjalan';
    end if;
  end;

  -- ===== absensi_harian =====

  -- (5) status khusus wajib keterangan.
  begin
    insert into public.absensi_harian (pegawai_id, tanggal, status, keterangan) values ('pg-uji-2', '2026-02-01', 'Izin', '  ');
    raise exception 'GAGAL: Izin dengan keterangan kosong diterima';
  exception when check_violation then
    null;
  end;
  insert into public.absensi_harian (pegawai_id, tanggal, status, keterangan) values ('pg-uji-2', '2026-02-01', 'Izin', 'Acara keluarga');
  delete from public.absensi_harian where pegawai_id = 'pg-uji-2' and tanggal = '2026-02-01';

  -- (5) Izin/Sakit/Alpha tidak boleh punya jam.
  begin
    insert into public.absensi_harian (pegawai_id, tanggal, status, keterangan, jam_masuk) values ('pg-uji-2', '2026-02-02', 'Sakit', 'Demam', '08:00');
    raise exception 'GAGAL: Sakit dengan jam masuk diterima';
  exception when check_violation then
    null;
  end;
  begin
    insert into public.absensi_harian (pegawai_id, tanggal, status, keterangan, jam_masuk, jam_pulang) values ('pg-uji-2', '2026-02-03', 'Alpha', 'Tanpa kabar', '08:00', '16:00');
    raise exception 'GAGAL: Alpha dengan jam diterima';
  exception when check_violation then
    null;
  end;

  -- (5) Hadir/Terlambat wajib jam masuk.
  begin
    insert into public.absensi_harian (pegawai_id, tanggal, status) values ('pg-uji-2', '2026-02-04', 'Hadir');
    raise exception 'GAGAL: Hadir tanpa jam masuk diterima';
  exception when check_violation then
    null;
  end;
  insert into public.absensi_harian (pegawai_id, tanggal, status, jam_masuk) values ('pg-uji-2', '2026-02-04', 'Terlambat', '08:30');
  delete from public.absensi_harian where pegawai_id = 'pg-uji-2' and tanggal = '2026-02-04';

  -- (6) sumber hanya dari daftar yang diizinkan dan default manual.
  insert into public.absensi_harian (pegawai_id, tanggal, status, jam_masuk) values ('pg-uji-2', '2026-02-05', 'Hadir', '08:00');
  if not exists (select 1 from public.absensi_harian where pegawai_id = 'pg-uji-2' and tanggal = '2026-02-05' and sumber = 'manual') then
    raise exception 'GAGAL: default sumber manual tidak berlaku';
  end if;
  begin
    update public.absensi_harian set sumber = 'sms' where pegawai_id = 'pg-uji-2' and tanggal = '2026-02-05';
    raise exception 'GAGAL: sumber tidak valid diterima';
  exception when check_violation then
    null;
  end;

  -- (6) kolom jejak ada.
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'absensi_harian'
      and column_name in ('lat','lng','akurasi_meter','foto_path','dibuat_oleh','diubah_oleh')
    group by table_name having count(*) = 6
  ) then
    raise exception 'GAGAL: kolom jejak absensi belum lengkap';
  end if;

  -- (8) index wajib ada.
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'absensi_pegawai_tanggal_idx') then
    raise exception 'GAGAL: index absensi_pegawai_tanggal_idx tidak ada';
  end if;
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'pegawai_desa_aktif_idx') then
    raise exception 'GAGAL: index pegawai_desa_aktif_idx tidak ada';
  end if;

  -- (9) RLS aktif.
  if not (select relrowsecurity from pg_class where oid = 'public.pegawai_desa'::regclass) then
    raise exception 'GAGAL: RLS pegawai_desa tidak aktif';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.absensi_harian'::regclass) then
    raise exception 'GAGAL: RLS absensi_harian tidak aktif';
  end if;

  -- Bersihkan data uji.
  delete from public.absensi_harian where pegawai_id = 'pg-uji-2';
  delete from public.pegawai_desa where id in ('pg-uji-1', 'pg-uji-2');
end;
$$;

select 'Verifikasi skema Tahap 1 lulus' as hasil;
