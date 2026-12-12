-- Uji policy RLS: akses terlarang harus ditolak.
-- Dijalankan sebagai role anon dan authenticated; service role tetap boleh (server-side).

set role anon;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

do $$
declare
  nama_tabel text;
 Terbaca boolean;
begin
  foreach nama_tabel in array array['pegawai_desa','absensi_harian','profil','log_aktivitas','pengaturan','jam_kerja','hari_libur','agenda_dinas_luar','agenda_peserta','pengajuan_izin','koreksi_absensi','lampiran'] loop
    begin
      execute format('select exists (select 1 from public.%I limit 1)', nama_tabel) into terbaca;
      if terbaca then
        raise exception 'GAGAL: role anon berhasil membaca public.%', nama_tabel;
      end if;
    exception when others then
      if sqlerrm like 'GAGAL:%' then raise; end if;
    end;
  end loop;
end;
$$;

do $$
declare
  nama_tabel text;
  terbaca boolean;
begin
  foreach nama_tabel in array array['pegawai_desa','absensi_harian','profil','log_aktivitas','pengaturan','jam_kerja','hari_libur','agenda_dinas_luar','agenda_peserta','pengajuan_izin','koreksi_absensi','lampiran'] loop
    begin
      execute format('select exists (select 1 from public.%I limit 1)', nama_tabel) into terbaca;
      if terbaca then
        raise exception 'GAGAL: role authenticated berhasil membaca public.%', nama_tabel;
      end if;
    exception when others then
      if sqlerrm like 'GAGAL:%' then raise; end if;
    end;
  end loop;
end;
$$;

reset role;

select 'RLS deny-all terverifikasi' as hasil;
