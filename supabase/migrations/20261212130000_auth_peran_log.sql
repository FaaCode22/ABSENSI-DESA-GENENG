-- Tahap 2: keamanan, akun, peran, dan jejak audit (aditif).
-- Jangan menghapus tabel/kolom lama. Semua tabel baru: RLS aktif TANPA policy (deny-all).

-- ===== profil: peran pengguna, sumber kebenaran (bukan user_metadata) =====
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
  constraint profil_pegawai_wajib_check check (peran <> 'PEGAWAI' or pegawai_id is not null)
);

drop trigger if exists set_profil_updated_at on public.profil;
create trigger set_profil_updated_at
before update on public.profil
for each row execute function public.set_updated_at();

alter table public.profil enable row level security;

-- ===== log_aktivitas: append-only (tidak bisa diubah/dihapus, termasuk service role) =====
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
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Log aktivitas bersifat append-only: % tidak diizinkan.', tg_op;
end;
$$;

drop trigger if exists log_aktivitas_append_only on public.log_aktivitas;
create trigger log_aktivitas_append_only
before update or delete on public.log_aktivitas
for each row execute function public.tolak_perubahan_log();

drop trigger if exists log_aktivitas_append_only_truncate on public.log_aktivitas;
create trigger log_aktivitas_append_only_truncate
before truncate on public.log_aktivitas
for each statement execute function public.tolak_perubahan_log();

alter table public.log_aktivitas enable row level security;

-- ===== percobaan_login: proteksi brute-force per (username + ip) =====
create table if not exists public.percobaan_login (
  username text not null,
  ip text not null,
  jumlah_gagal integer not null default 0 check (jumlah_gagal >= 0),
  terkunci_sampai timestamptz null,
  updated_at timestamptz not null default now(),
  primary key (username, ip)
);

drop trigger if exists set_percobaan_login_updated_at on public.percobaan_login;
create trigger set_percobaan_login_updated_at
before update on public.percobaan_login
for each row execute function public.set_updated_at();

alter table public.percobaan_login enable row level security;

-- Catatan: fungsi helper peran_saya() sengaja tidak dibuat karena belum dibutuhkan
-- (akses data hanya lewat server/service role, tanpa policy RLS).
