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
