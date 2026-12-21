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
