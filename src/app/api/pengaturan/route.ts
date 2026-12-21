import { NextRequest, NextResponse } from "next/server";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import { jamSekarangWIB, tanggalHariIniWIB } from "@/lib/waktu";

export const runtime = "nodejs";

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const POLA_JAM = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const JENIS_LIBUR = ["nasional", "cuti_bersama", "desa"] as const;

function gagal(error: unknown): NextResponse {
  if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
  return NextResponse.json({ error: error instanceof Error ? error.message : "Permintaan tidak dapat diproses." }, { status: 400 });
}

// Baca: pengaturan + periode/jam kerja + hari libur tahun berjalan.
export async function GET(request: NextRequest) {
  try {
    await wajibAkses("api:pengaturan:baca");
    const service = buatKlienSupabaseService();
    const tahun = request.nextUrl.searchParams.get("tahun") || tanggalHariIniWIB().slice(0, 4);
    const [{ data: pengaturan }, { data: periode }, { data: jamHari }, { data: libur }, { data: penutupan }, { data: pegawaiAktif }] = await Promise.all([
      service.from("pengaturan").select("*").eq("id", 1).maybeSingle(),
      service.from("periode_jam_kerja").select("id,nama,jenis,mulai,selesai").order("jenis").order("mulai"),
      service.from("jam_kerja_hari").select("periode_id,hari,hari_kerja,jam_masuk,jam_pulang,toleransi_menit"),
      service.from("hari_libur").select("id,tanggal,nama,jenis,keterangan,sumber").gte("tanggal", `${tahun}-01-01`).lte("tanggal", `${tahun}-12-31`).order("tanggal"),
      service.from("penutupan_harian").select("tanggal,dijalankan_pada,jumlah_alpha,sumber").order("tanggal", { ascending: false }).limit(20),
      service.from("pegawai_desa").select("id,nama,jabatan").eq("aktif", true).order("nama"),
    ]);
    return NextResponse.json({
      pengaturan: pengaturan ? {
        ...pengaturan,
        lokasi_lat: pengaturan.lokasi_lat === null ? null : Number(pengaturan.lokasi_lat),
        lokasi_lng: pengaturan.lokasi_lng === null ? null : Number(pengaturan.lokasi_lng),
      } : null,
      periode: (periode ?? []).map((p) => ({ ...p, hari: (jamHari ?? []).filter((j) => j.periode_id === p.id) })),
      libur: libur ?? [],
      penutupan: penutupan ?? [],
      pegawai: pegawaiAktif ?? [],
      server: { tanggal: tanggalHariIniWIB(), jam: jamSekarangWIB() },
    });
  } catch (error) {
    return gagal(error);
  }
}

// Tulis: satu aksi per permintaan, semua divalidasi server.
export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("api:pengaturan:kelola");
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body.aksi !== "string") throw new Error("Permintaan tidak valid.");
    const service = buatKlienSupabaseService();
    const aksi = body.aksi;

    if (aksi === "simpan-data-desa") {
      if (pengguna.peran !== "ADMIN") throw new KesalahanOtorisasi(403, "Hanya Administrator yang dapat mengubah data desa.");
      const teks = (kunci: string) => (typeof body[kunci] === "string" ? (body[kunci] as string).trim() : "");
      await service.from("pengaturan").update({
        nama_desa: teks("namaDesa"), kecamatan: teks("kecamatan"), kabupaten: teks("kabupaten"),
        provinsi: teks("provinsi"), alamat: teks("alamat"), telepon: teks("telepon"), email: teks("email"),
      }).eq("id", 1);
      await catatAktivitas({ aksi: "PENGATURAN_DIUBAH", entitas: "pengaturan", entitasId: "data-desa", nilaiBaru: { namaDesa: teks("namaDesa"), kecamatan: teks("kecamatan"), kabupaten: teks("kabupaten") } }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "simpan-jam-hari") {
      // ADMIN boleh semua; OPERATOR hanya hari libur (lihat matriks).
      if (pengguna.peran === "OPERATOR") throw new KesalahanOtorisasi(403, "Operator hanya dapat mengelola hari libur.");
      const periodeId = typeof body.periodeId === "string" ? body.periodeId : "";
      const hari = Number(body.hari);
      const hariKerja = Boolean(body.hariKerja);
      const jamMasuk = typeof body.jamMasuk === "string" && body.jamMasuk ? body.jamMasuk : null;
      const jamPulang = typeof body.jamPulang === "string" && body.jamPulang ? body.jamPulang : null;
      const toleransi = Number(body.toleransiMenit ?? 0);
      if (!periodeId || !Number.isInteger(hari) || hari < 1 || hari > 7) throw new Error("Periode dan hari wajib dipilih.");
      if (jamMasuk && !POLA_JAM.test(jamMasuk)) throw new Error("Jam masuk tidak valid.");
      if (jamPulang && !POLA_JAM.test(jamPulang)) throw new Error("Jam pulang tidak valid.");
      if (hariKerja && (!jamMasuk || !jamPulang)) throw new Error("Hari kerja wajib punya jam masuk dan jam pulang.");
      if (hariKerja && jamMasuk && jamPulang && jamPulang <= jamMasuk) throw new Error("Jam pulang harus setelah jam masuk.");
      if (!Number.isInteger(toleransi) || toleransi < 0 || toleransi > 120) throw new Error("Toleransi harus 0-120 menit.");
      const { error } = await service.from("jam_kerja_hari").upsert({ periode_id: periodeId, hari, hari_kerja: hariKerja, jam_masuk: hariKerja ? jamMasuk : null, jam_pulang: hariKerja ? jamPulang : null, toleransi_menit: toleransi }, { onConflict: "periode_id,hari" });
      if (error) throw new Error(`Jam kerja tidak dapat disimpan: ${error.message}`);
      await catatAktivitas({ aksi: "PENGATURAN_DIUBAH", entitas: "jam_kerja_hari", entitasId: `${periodeId}:${hari}`, nilaiBaru: { hariKerja, jamMasuk, jamPulang, toleransi } }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "simpan-periode") {
      if (pengguna.peran === "OPERATOR") throw new KesalahanOtorisasi(403, "Operator hanya dapat mengelola hari libur.");
      const nama = typeof body.nama === "string" ? body.nama.trim() : "";
      const mulai = typeof body.mulai === "string" ? body.mulai : "";
      const selesai = typeof body.selesai === "string" ? body.selesai : "";
      if (!nama) throw new Error("Nama periode wajib diisi.");
      if (!POLA_TANGGAL.test(mulai) || !POLA_TANGGAL.test(selesai)) throw new Error("Tanggal periode harus YYYY-MM-DD.");
      if (selesai < mulai) throw new Error("Tanggal selesai tidak boleh sebelum mulai.");
      const { data, error } = await service.from("periode_jam_kerja").insert({ nama, jenis: "khusus", mulai, selesai }).select("id").maybeSingle();
      if (error) throw new Error(error.code === "23P01" ? "Periode khusus tumpang tindih dengan periode lain." : `Periode tidak dapat disimpan: ${error.message}`);
      // Salin jam kerja reguler sebagai titik awal periode khusus.
      const { data: reguler } = await service.from("jam_kerja_hari").select("hari,hari_kerja,jam_masuk,jam_pulang,toleransi_menit").eq("periode_id", (await service.from("periode_jam_kerja").select("id").eq("jenis", "reguler").maybeSingle()).data?.id ?? "");
      if (data?.id && reguler?.length) {
        await service.from("jam_kerja_hari").insert(reguler.map((j) => ({ ...j, periode_id: data.id })));
      }
      await catatAktivitas({ aksi: "PENGATURAN_DIUBAH", entitas: "periode_jam_kerja", entitasId: data?.id ?? undefined, nilaiBaru: { nama, mulai, selesai } }, pengguna);
      return NextResponse.json({ ok: true, id: data?.id ?? null });
    }

    if (aksi === "hapus-periode") {
      if (pengguna.peran === "OPERATOR") throw new KesalahanOtorisasi(403, "Operator hanya dapat mengelola hari libur.");
      const id = typeof body.periodeId === "string" ? body.periodeId : "";
      if (!id) throw new Error("Periode wajib dipilih.");
      const { data: periode } = await service.from("periode_jam_kerja").select("jenis,nama").eq("id", id).maybeSingle();
      if (!periode) throw new Error("Periode tidak ditemukan.");
      if (periode.jenis === "reguler") throw new Error("Periode reguler tidak dapat dihapus.");
      await service.from("periode_jam_kerja").delete().eq("id", id).eq("jenis", "khusus");
      await catatAktivitas({ aksi: "PENGATURAN_DIUBAH", entitas: "periode_jam_kerja", entitasId: id, nilaiLama: { nama: periode.nama } }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "tambah-libur") {
      const tanggal = typeof body.tanggal === "string" ? body.tanggal : "";
      const nama = typeof body.nama === "string" ? body.nama.trim() : "";
      const jenis = typeof body.jenis === "string" ? body.jenis : "nasional";
      const keterangan = typeof body.keterangan === "string" ? body.keterangan.trim() : "";
      if (!POLA_TANGGAL.test(tanggal)) throw new Error("Tanggal libur harus YYYY-MM-DD.");
      if (!nama) throw new Error("Nama libur wajib diisi.");
      if (!(JENIS_LIBUR as readonly string[]).includes(jenis)) throw new Error("Jenis libur tidak valid.");
      const { error } = await service.from("hari_libur").insert({ tanggal, nama, jenis, keterangan, dibuat_oleh: pengguna.userId });
      if (error) throw new Error(error.code === "23505" ? "Tanggal tersebut sudah tercatat sebagai hari libur." : `Hari libur tidak dapat disimpan: ${error.message}`);
      await catatAktivitas({ aksi: "HARI_LIBUR_DITAMBAH", entitas: "hari_libur", entitasId: tanggal, nilaiBaru: { tanggal, nama, jenis } }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "hapus-libur") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!id) throw new Error("Hari libur wajib dipilih.");
      const { data } = await service.from("hari_libur").select("tanggal,nama").eq("id", id).maybeSingle();
      await service.from("hari_libur").delete().eq("id", id);
      await catatAktivitas({ aksi: "HARI_LIBUR_DIHAPUS", entitas: "hari_libur", entitasId: data?.tanggal ?? id, nilaiLama: data ?? null }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "impor-libur") {
      // CSV: tanggal,nama,jenis
      const csv = typeof body.csv === "string" ? body.csv : "";
      const baris = csv.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
      const dataImpor: { tanggal: string; nama: string; jenis: string; sumber: string; dibuat_oleh: string }[] = [];
      const ditolak: string[] = [];
      for (const line of baris) {
        const [tanggal, nama, jenisRaw] = line.split(",").map((bagian) => bagian.trim());
        if (tanggal === "tanggal") continue;
        const jenis = jenisRaw || "nasional";
        if (!POLA_TANGGAL.test(tanggal ?? "") || !nama || !(JENIS_LIBUR as readonly string[]).includes(jenis)) { ditolak.push(line); continue; }
        dataImpor.push({ tanggal, nama, jenis, sumber: "impor", dibuat_oleh: pengguna.userId });
      }
      let dibuat = 0;
      if (dataImpor.length) {
        const { data, error } = await service.from("hari_libur").upsert(dataImpor, { onConflict: "tanggal", ignoreDuplicates: true }).select("tanggal");
        if (error) throw new Error(`Impor gagal: ${error.message}`);
        dibuat = data?.length ?? 0;
      }
      await catatAktivitas({ aksi: "HARI_LIBUR_DIIMPOR", entitas: "hari_libur", nilaiBaru: { dibuat, ditolak: ditolak.length } }, pengguna);
      return NextResponse.json({ ok: true, dibuat, dilewati: dataImpor.length - dibuat, ditolak });
    }

    if (aksi === "simpan-absen-mandiri") {
      if (pengguna.peran !== "ADMIN") throw new KesalahanOtorisasi(403, "Hanya Administrator yang dapat mengatur absen mandiri.");
      const angka = (nilai: unknown, bawaan: number) => (typeof nilai === "number" && Number.isFinite(nilai) ? nilai : Number(nilai ?? bawaan));
      const lat = body.lat === null || body.lat === "" || body.lat === undefined ? null : angka(body.lat, 0);
      const lng = body.lng === null || body.lng === "" || body.lng === undefined ? null : angka(body.lng, 0);
      const aktif = Boolean(body.aktif);
      const qrWajib = Boolean(body.qrWajib);
      const geofenceWajib = Boolean(body.geofenceWajib);
      if ((lat === null) !== (lng === null)) throw new Error("Isi keduanya: lintang dan bujur lokasi balai desa.");
      if (lat !== null && (lat < -90 || lat > 90 || lng! < -180 || lng! > 180)) throw new Error("Koordinat lokasi tidak valid.");
      if (aktif && geofenceWajib && lat === null) throw new Error("Isi lokasi balai desa sebelum mengaktifkan geofence.");
      if (aktif && !qrWajib && !geofenceWajib) throw new Error("Pilih minimal satu syarat: QR atau lokasi.");
      const radius = angka(body.radius, 100);
      const akurasi = angka(body.akurasi, 100);
      const interval = angka(body.intervalQr, 60);
      if (radius < 20 || radius > 1000) throw new Error("Radius harus 20-1000 meter.");
      if (akurasi < 10 || akurasi > 500) throw new Error("Akurasi maksimal harus 10-500 meter.");
      if (interval < 15 || interval > 300) throw new Error("Interval QR harus 15-300 detik.");
      await service.from("pengaturan").update({
        absen_mandiri_aktif: aktif, kiosk_aktif: Boolean(body.kioskAktif), qr_wajib: qrWajib, geofence_wajib: geofenceWajib,
        lokasi_lat: lat, lokasi_lng: lng, radius_meter: radius, akurasi_maks_meter: akurasi, qr_interval_detik: interval,
      }).eq("id", 1);
      await catatAktivitas({ aksi: "PENGATURAN_DIUBAH", entitas: "pengaturan", entitasId: "absen-mandiri", nilaiBaru: { aktif, kioskAktif: Boolean(body.kioskAktif), qrWajib, geofenceWajib, radius, akurasi, interval, lokasi: lat !== null } }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "simpan-notifikasi") {
      if (pengguna.peran !== "ADMIN") throw new KesalahanOtorisasi(403, "Hanya Administrator yang dapat mengatur notifikasi.");
      const jam = (nilai: unknown) => (typeof nilai === "string" && POLA_JAM.test(nilai) ? nilai : null);
      const retensi = Number(body.retensiLokasiBulan ?? 12);
      if (!Number.isInteger(retensi) || retensi < 1 || retensi > 120) throw new Error("Retensi lokasi harus 1-120 bulan.");
      await service.from("pengaturan").update({
        jam_pengingat_masuk: jam(body.jamPengingatMasuk),
        jam_pengingat_pulang: jam(body.jamPengingatPulang),
        jam_ringkasan: jam(body.jamRingkasan),
        saluran_email_aktif: Boolean(body.saluranEmailAktif),
        saluran_whatsapp_aktif: Boolean(body.saluranWhatsappAktif),
        retensi_lokasi_bulan: retensi,
      }).eq("id", 1);
      await catatAktivitas({ aksi: "PENGATURAN_DIUBAH", entitas: "pengaturan", entitasId: "notifikasi", nilaiBaru: { jamPengingatMasuk: body.jamPengingatMasuk ?? null, jamRingkasan: body.jamRingkasan ?? null, saluranEmailAktif: Boolean(body.saluranEmailAktif), saluranWhatsappAktif: Boolean(body.saluranWhatsappAktif), retensi } }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "simpan-laporan") {
      if (pengguna.peran !== "ADMIN") throw new KesalahanOtorisasi(403, "Hanya Administrator yang dapat mengatur laporan.");
      const kades = typeof body.kadesPegawaiId === "string" && body.kadesPegawaiId ? body.kadesPegawaiId : null;
      const sekdes = typeof body.sekdesPegawaiId === "string" && body.sekdesPegawaiId ? body.sekdesPegawaiId : null;
      const tempat = typeof body.tempatTtd === "string" && body.tempatTtd.trim() ? body.tempatTtd.trim() : null;
      for (const id of [kades, sekdes]) {
        if (!id) continue;
        const { data: peg } = await service.from("pegawai_desa").select("id").eq("id", id).eq("aktif", true).maybeSingle();
        if (!peg) throw new Error("Penandatangan harus pegawai aktif.");
      }
      await service.from("pengaturan").update({ kades_pegawai_id: kades, sekdes_pegawai_id: sekdes, tempat_ttd: tempat, dinas_luar_dihitung_hadir: Boolean(body.dinasLuarDihitungHadir) }).eq("id", 1);
      await catatAktivitas({ aksi: "PENGATURAN_DIUBAH", entitas: "pengaturan", entitasId: "laporan", nilaiBaru: { kades, sekdes, tempat, dinasLuarDihitungHadir: Boolean(body.dinasLuarDihitungHadir) } }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "simpan-penutupan") {
      if (pengguna.peran !== "ADMIN") throw new KesalahanOtorisasi(403, "Hanya Administrator yang dapat mengatur penutupan harian.");
      const aktif = Boolean(body.aktif);
      const jamTutup = typeof body.jamTutup === "string" ? body.jamTutup : "17:00";
      const mulaiTanggal = typeof body.mulaiTanggal === "string" && body.mulaiTanggal ? body.mulaiTanggal : null;
      if (!POLA_JAM.test(jamTutup)) throw new Error("Jam tutup tidak valid.");
      if (mulaiTanggal && !POLA_TANGGAL.test(mulaiTanggal)) throw new Error("Tanggal mulai penutupan tidak valid.");
      if (aktif && !mulaiTanggal) throw new Error("Isi tanggal mulai sebelum mengaktifkan penutupan otomatis.");
      await service.from("pengaturan").update({ penutupan_aktif: aktif, jam_tutup: jamTutup, penutupan_mulai_tanggal: mulaiTanggal }).eq("id", 1);
      await catatAktivitas({ aksi: "PENGATURAN_DIUBAH", entitas: "pengaturan", entitasId: "penutupan", nilaiBaru: { aktif, jamTutup, mulaiTanggal } }, pengguna);
      return NextResponse.json({ ok: true });
    }

    if (aksi === "pratinjau-penutupan") {
      if (pengguna.peran !== "ADMIN") throw new KesalahanOtorisasi(403, "Hanya Administrator yang dapat menutup hari.");
      const tanggal = typeof body.tanggal === "string" ? body.tanggal : "";
      if (!POLA_TANGGAL.test(tanggal)) throw new Error("Tanggal tidak valid.");
      const [{ data: pegawai }, { data: absensi }, { data: hariKerja }] = await Promise.all([
        service.from("pegawai_desa").select("id,nama,tanggal_mulai,tanggal_berhenti").eq("aktif", true),
        service.from("absensi_harian").select("pegawai_id").eq("tanggal", tanggal),
        service.rpc("hari_kerja_efektif", { p_tanggal: tanggal }),
      ]);
      if (!hariKerja) return NextResponse.json({ ok: true, akanDitandai: [], catatan: "Bukan hari kerja efektif; tidak ada yang akan ditandai." });
      const sudah = new Set((absensi ?? []).map((a) => a.pegawai_id));
      const akanDitandai = (pegawai ?? []).filter((p) => (!p.tanggal_mulai || p.tanggal_mulai <= tanggal) && (!p.tanggal_berhenti || p.tanggal_berhenti >= tanggal) && !sudah.has(p.id)).map((p) => p.nama);
      return NextResponse.json({ ok: true, akanDitandai });
    }

    if (aksi === "jalankan-penutupan") {
      if (pengguna.peran !== "ADMIN") throw new KesalahanOtorisasi(403, "Hanya Administrator yang dapat menutup hari.");
      const tanggal = typeof body.tanggal === "string" ? body.tanggal : "";
      if (!POLA_TANGGAL.test(tanggal)) throw new Error("Tanggal tidak valid.");
      const { data, error } = await service.rpc("tutup_hari", { p_tanggal: tanggal, p_sumber: "manual", p_oleh: pengguna.userId });
      if (error) throw new Error(error.message);
      await catatAktivitas({ aksi: "PENUTUPAN_HARIAN_DIJALANKAN", entitas: "penutupan_harian", entitasId: tanggal, nilaiBaru: { jumlahAlpha: data } }, pengguna);
      return NextResponse.json({ ok: true, jumlahAlpha: data });
    }

    throw new Error("Aksi tidak dikenal.");
  } catch (error) {
    return gagal(error);
  }
}
