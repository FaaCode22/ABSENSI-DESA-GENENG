import { NextRequest, NextResponse } from "next/server";
import writeXlsxFile from "write-excel-file/node";
import { RepositoryAbsensi } from "@/repositories/RepositoryAbsensi";
import { LayananAbsensi } from "@/services/LayananAbsensi";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { validasiRentang, amanSelRumus } from "@/lib/laporan/rekap";

export const runtime = "nodejs";

const layanan = new LayananAbsensi(new RepositoryAbsensi());

type Sel = { value: string | number | null; type?: "string" | "number"; fontWeight?: "bold"; format?: string };

function selHeader(teks: string): Sel { return { value: teks, fontWeight: "bold" }; }
function selTeks(teks: string | null): Sel { return { value: teks === null || teks === "" ? null : amanSelRumus(String(teks)) }; }
function selAngka(n: number | null): Sel { return { value: n === null || n === undefined ? null : Number(n), type: "number" }; }

export async function GET(request: NextRequest) {
  try {
    const pengguna = await wajibAkses("api:rekap:baca");
    const params = request.nextUrl.searchParams;
    const dari = params.get("dari") || "";
    const sampai = params.get("sampai") || "";
    validasiRentang(dari, sampai);
    const jabatan = params.get("jabatan") ? params.get("jabatan")!.split(",").filter(Boolean) : undefined;
    const termasukNonaktif = params.get("termasukNonaktif") === "1";
    const bolehLihatKeterangan = pengguna.peran === "ADMIN" || pengguna.peran === "OPERATOR";

    const [pegawai, harian, tanggalFinal] = await Promise.all([
      layanan.rekapPegawai(dari, sampai, jabatan, undefined, termasukNonaktif),
      layanan.rekapHarian(dari, sampai, jabatan),
      layanan.tanggalFinal(),
    ]);
    const bulanDari = dari.slice(0, 7);
    const [tahunStr, bulanStr] = bulanDari.split("-");
    const [matriks, detailSemua] = await Promise.all([
      layanan.rekapMatriks(Number(tahunStr), Number(bulanStr), jabatan),
      layanan.rekapDetail((pegawai[0]?.pegawai_id as string | undefined) ?? "", dari, sampai).catch(() => []),
    ]);
    void detailSemua;

    const ringkasan: Sel[][] = [
      [selHeader("REKAP KEHADIRAN PERANGKAT DESA")],
      [{ value: `Periode ${dari} s.d. ${sampai} · Data sampai ${tanggalFinal}` }],
      [],
      [selHeader("Nama"), selHeader("Jabatan"), selHeader("Hari Wajib"), selHeader("Hadir"), selHeader("Terlambat"), selHeader("Izin"), selHeader("Sakit"), selHeader("Dinas Luar"), selHeader("Alpha"), selHeader("Tanpa Catatan"), selHeader("Menit Terlambat"), selHeader("Menit Kerja"), selHeader("Tanpa Jam Pulang"), selHeader("% Kehadiran")],
      ...pegawai.map((r) => [
        selTeks(r.nama as string), selTeks(r.jabatan as string), selAngka(r.hari_wajib as number), selAngka(r.hadir as number),
        selAngka(r.terlambat as number), selAngka(r.izin as number), selAngka(r.sakit as number), selAngka(r.dinas_luar as number),
        selAngka(r.alpha as number), selAngka(r.tanpa_catatan as number), selAngka(r.menit_terlambat as number), selAngka(r.menit_kerja as number),
        selAngka(r.tanpa_jam_pulang as number), selAngka(r.persen_kehadiran as number | null),
      ]),
    ];

    const tanggalMatriks = [...new Set(matriks.map((m) => m.tanggal as string))];
    const namaPegawai = [...new Map(matriks.map((m) => [m.pegawai_id as string, m.nama as string])).entries()];
    const selMatriks = new Map(matriks.map((m) => [`${m.pegawai_id}|${m.tanggal}`, m.kode as string]));
    const sheetMatriks: Sel[][] = [
      [selHeader(`MATRIKS ${bulanDari}`)],
      [selHeader("Nama"), ...tanggalMatriks.map((t) => selHeader(t.slice(8)))],
      ...namaPegawai.map(([id, nama]) => [selTeks(nama), ...tanggalMatriks.map((t) => selTeks(selMatriks.get(`${id}|${t}`) ?? ""))]),
    ];

    const sheetHarian: Sel[][] = [
      [selHeader("REKAP HARIAN")],
      [selHeader("Tanggal"), selHeader("Wajib"), selHeader("Hadir"), selHeader("Terlambat"), selHeader("Izin"), selHeader("Sakit"), selHeader("Dinas Luar"), selHeader("Alpha"), selHeader("Tanpa Catatan"), selHeader("%")],
      ...harian.map((h) => [selTeks(h.tanggal as string), selAngka(h.jumlah_wajib as number), selAngka(h.hadir as number), selAngka(h.terlambat as number), selAngka(h.izin as number), selAngka(h.sakit as number), selAngka(h.dinas_luar as number), selAngka(h.alpha as number), selAngka(h.tanpa_catatan as number), selAngka(h.persen as number | null)]),
    ];

    const sheetInfo: Sel[][] = [
      [selHeader("INFORMASI LAPORAN")],
      [selTeks("Periode"), selTeks(`${dari} s.d. ${sampai}`)],
      [selTeks("Data sampai dengan"), selTeks(tanggalFinal)],
      [selTeks("Filter jabatan"), selTeks(jabatan?.join(", ") ?? "Semua")],
      [selTeks("Termasuk nonaktif"), selTeks(termasukNonaktif ? "Ya" : "Tidak")],
      [selTeks("Dicetak oleh"), selTeks(pengguna.nama)],
      [selTeks("Waktu cetak (WIB)"), selTeks(new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }))],
      [selTeks("Persentase"), selTeks("(Hadir + Terlambat + Dinas Luar) / hari wajib × 100")],
      [selTeks("Menit terlambat"), selTeks("Selisih jam masuk terhadap batas terlambat pada tanggal itu")],
      [selTeks("Keterangan"), selTeks(bolehLihatKeterangan ? "Kolom keterangan izin/sakit tersedia untuk ADMIN/OPERATOR" : "Kolom keterangan tidak disertakan untuk peran ini")],
    ];

    const hasil = await writeXlsxFile(
      [
        { data: ringkasan, sheet: "Ringkasan" },
        { data: sheetMatriks, sheet: "Matriks" },
        { data: sheetHarian, sheet: "Harian" },
        { data: sheetInfo, sheet: "Info" },
      ],
    );
    const buffer = await hasil.toBuffer();

    await catatAktivitas({ aksi: "LAPORAN_DIUNDUH", entitas: "laporan", nilaiBaru: { format: "xlsx", dari, sampai, jabatan, termasukNonaktif } }, pengguna);
    const namaBerkas = `rekap-kehadiran-${dari}-${sampai}.xlsx`.replace(/[^a-zA-Z0-9.-]/g, "-");
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${namaBerkas}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ekspor Excel tidak dapat dibuat." }, { status: 400 });
  }
}
