-- Data contoh untuk lingkungan lokal dan staging saja.
-- Jangan jalankan di produksi: data ini contoh perangkat desa Geneng.

insert into public.pegawai_desa (id, nama, nipd, jabatan, dusun, aktif, tanggal_mulai) values
  ('pg-001', 'Siti Aminah', '3204011201800001', 'Sekretaris Desa', null, true, current_date),
  ('pg-002', 'Budi Santoso', '3204011502850002', 'Kaur Keuangan', null, true, current_date),
  ('pg-003', 'Rina Marlina', '3204014803900003', 'Kaur Perencanaan', null, true, current_date),
  ('pg-004', 'Agus Setiawan', '3204011001820004', 'Kasi Pemerintahan', null, true, current_date),
  ('pg-005', 'Dewi Lestari', '3204016104880005', 'Kasi Pelayanan', null, true, current_date),
  ('pg-006', 'Hendra Gunawan', '3204010501790006', 'Kepala Dusun (Kasun)', 'Dusun I', true, current_date),
  ('pg-007', 'Yusuf Maulana', '3204012202830007', 'Kepala Dusun (Kasun)', 'Dusun II', true, current_date),
  ('pg-008', 'Ratna Wulandari', '3204016804870008', 'Kepala Dusun (Kasun)', 'Dusun III', true, current_date)
on conflict (id) do nothing;
