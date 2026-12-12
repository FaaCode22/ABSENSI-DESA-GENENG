-- Verifikasi skema Tahap 2: profil, log_aktivitas, percobaan_login.
-- Jalankan setelah seluruh migrasi pada database kosong/uji.

do $$
declare
  uid uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values (uid, 'uji@geneng.internal') on conflict do nothing;

  -- ===== profil =====
  begin
    insert into public.profil (id, username, nama, peran) values (uid, 'Bukan_Huruf_Kecil!', 'Uji', 'ADMIN');
    raise exception 'GAGAL: username tidak valid diterima';
  exception when check_violation then null;
  end;

  begin
    insert into public.profil (id, username, nama, peran) values (uid, 'ujiadmin', 'Uji', 'SUPERUSER');
    raise exception 'GAGAL: peran tidak valid diterima';
  exception when check_violation then null;
  end;

  begin
    insert into public.profil (id, username, nama, peran) values (uid, 'ujipegawai', 'Uji', 'PEGAWAI');
    raise exception 'GAGAL: PEGAWAI tanpa pegawai_id diterima';
  exception when check_violation then null;
  end;

  insert into public.profil (id, username, nama, peran) values (uid, 'ujiadmin', 'Admin Uji', 'ADMIN');
  if not exists (select 1 from public.profil where id = uid) then
    raise exception 'GAGAL: profil valid tidak dapat disimpan';
  end if;

  -- ===== log_aktivitas append-only =====
  insert into public.log_aktivitas (aksi, entitas, nilai_baru) values ('UJI', 'profil', '{"x":1}'::jsonb);
  begin
    update public.log_aktivitas set aksi = 'DIUBAH' where aksi = 'UJI';
    raise exception 'GAGAL: update log diterima';
  exception when others then
    if sqlerrm like 'GAGAL:%' then raise; end if;
    if position('append-only' in sqlerrm) = 0 then raise; end if;
  end;
  begin
    delete from public.log_aktivitas where aksi = 'UJI';
    raise exception 'GAGAL: delete log diterima';
  exception when others then
    if sqlerrm like 'GAGAL:%' then raise; end if;
    if position('append-only' in sqlerrm) = 0 then raise; end if;
  end;
  begin
    truncate public.log_aktivitas;
    raise exception 'GAGAL: truncate log diterima';
  exception when others then
    if sqlerrm like 'GAGAL:%' then raise; end if;
  end;

  -- ===== percobaan_login =====
  insert into public.percobaan_login (username, ip, jumlah_gagal) values ('ujiadmin', '127.0.0.1', 2)
  on conflict (username, ip) do update set jumlah_gagal = 2;
  if not exists (select 1 from public.percobaan_login where username = 'ujiadmin' and ip = '127.0.0.1') then
    raise exception 'GAGAL: percobaan_login tidak tersimpan';
  end if;

  -- ===== RLS aktif =====
  if not (select relrowsecurity from pg_class where oid = 'public.profil'::regclass) then raise exception 'GAGAL: RLS profil tidak aktif'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.log_aktivitas'::regclass) then raise exception 'GAGAL: RLS log_aktivitas tidak aktif'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.percobaan_login'::regclass) then raise exception 'GAGAL: RLS percobaan_login tidak aktif'; end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename in ('profil', 'log_aktivitas', 'percobaan_login')) then
    raise exception 'GAGAL: ada policy pada tabel baru';
  end if;

  -- Bersihkan data uji (log tidak bisa dihapus, jadi tidak dimasukkan ke pembersihan).
  delete from public.percobaan_login where username = 'ujiadmin';
  delete from public.profil where id = uid;
end;
$$;

-- ===== anon/authenticated tidak bisa membaca tabel baru =====
set role anon;
do $$
declare t text; terbaca boolean;
begin
  foreach t in array array['profil','log_aktivitas','percobaan_login'] loop
    begin
      execute format('select exists (select 1 from public.%I limit 1)', t) into terbaca;
      if terbaca then raise exception 'GAGAL: anon membaca %.', t; end if;
    exception when others then
      if sqlerrm like 'GAGAL:%' then raise; end if;
    end;
  end loop;
end;
$$;
reset role;

set role authenticated;
do $$
declare t text; terbaca boolean;
begin
  foreach t in array array['profil','log_aktivitas','percobaan_login'] loop
    begin
      execute format('select exists (select 1 from public.%I limit 1)', t) into terbaca;
      if terbaca then raise exception 'GAGAL: authenticated membaca %.', t; end if;
    exception when others then
      if sqlerrm like 'GAGAL:%' then raise; end if;
    end;
  end loop;
end;
$$;
reset role;

select 'Verifikasi skema Tahap 2 lulus' as hasil;
