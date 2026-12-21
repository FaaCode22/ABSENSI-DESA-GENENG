import { renderPdf, logoDataUri } from "@/lib/laporan/pdf";
import type { IdentitasLaporan } from "@/lib/laporan/identitas";

interface RekapPegawai {
  nama: string; jabatan: string; hari_wajib: number; hadir: number; terlambat: number; izin: number;
  sakit: number; dinas_luar: number; alpha: number; tanpa_catatan: number; menit_terlambat: number; persen_kehadiran: number | null;
}
interface Matriks { pegawai_id: string; nama: string; tanggal: string; kode: string }

const KOP: Record<string, string>[] = [];

function kopSurat(identitas: IdentitasLaporan) {
  const logo = logoDataUri();
  const baris = [
    identitas.kabupaten ? `PEMERINTAH KABUPATEN ${identitas.kabupaten.toUpperCase()}` : null,
    identitas.kecamatan ? `KECAMATAN ${identitas.kecamatan.toUpperCase()}` : null,
    `DESA ${identitas.namaDesa.toUpperCase()}`,
  ].filter((baris): baris is string => Boolean(baris));
 baris.push([identitas.alamat, identitas.telepon && `Telp. ${identitas.telepon}`, identitas.email].filter(Boolean).join(" · "));
  return {
    columns: [
      ...(logo ? [{ image: logo, width: 56, margin: [0, 0, 12, 0] }] : []),
      { width: "*", stack: baris.map((teks, index) => ({ text: teks, fontSize: index === baris.length - 2 ? 14 : 9, bold: index === baris.length - 2, alignment: "center" })) },
      ...(logo ? [{ width: 56, text: "" }] : []),
    ],
    margin: [0, 0, 0, 4],
  } as Record<string, unknown>;
}

function blokTandaTangan(identitas: IdentitasLaporan) {
  const tanggalCetak = identitas.waktuCetak.slice(0, 10);
  const penandatangan = (label: string, orang: { nama: string; nipd: string } | null) => ({
    width: "*",
    stack: [
      { text: label, fontSize: 9, alignment: "center" },
      { text: "\n\n\n", fontSize: 9 },
      { text: orang ? orang.nama : "................................", fontSize: 10, bold: Boolean(orang), alignment: "center" },
      { text: orang ? `NIPD ${orang.nipd}` : "NIPD ............................", fontSize: 8, alignment: "center" },
    ],
  });
  return {
    unbreakable: true,
    margin: [0, 18, 0, 0],
    stack: [
      { text: `${identitas.tempatTtd}, ${tanggalCetak}`, fontSize: 9, alignment: "right", margin: [0, 0, 0, 10] },
      {
        columns: [
          penandatangan("Mengetahui,\nKepala Desa", identitas.kades),
          penandatangan("Sekretaris Desa", identitas.sekdes),
        ],
      },
    ],
  } as Record<string, unknown>;
}

// Laporan resmi bulanan: kop, ringkasan per pegawai, tanda tangan.
export async function buatPdfBulanan(identitas: IdentitasLaporan, pegawai: RekapPegawai[], matriks: Matriks[]): Promise<Buffer> {
  const tanggalMatriks = [...new Set(matriks.map((m) => m.tanggal))];
  const namaPegawai = [...new Map(matriks.map((m) => [m.pegawai_id, m.nama])).entries()];
  const sel = new Map(matriks.map((m) => [`${m.pegawai_id}|${m.tanggal}`, m.kode]));

  const barisMatriks: unknown[][] = [
    [{ text: "Nama", bold: true, fontSize: 6 }, ...tanggalMatriks.map((t) => ({ text: t.slice(8), bold: true, fontSize: 6, alignment: "center" }))],
    ...namaPegawai.map(([id, nama]) => [{ text: nama, fontSize: 6 }, ...tanggalMatriks.map((t) => ({ text: sel.get(`${id}|${t}`) === "" ? "" : sel.get(`${id}|${t}`) ?? "-", fontSize: 6, alignment: "center" }))]),
  ];

  const doc = {
    pageSize: "A4",
    pageOrientation: "landscape",
    pageMargins: [28, 28, 28, 40],
    footer: (halaman: number, total: number) => ({
      margin: [28, 8, 28, 0],
      columns: [
        { text: `Dicetak oleh ${identitas.dicetakOleh} pada ${identitas.waktuCetak} WIB`, fontSize: 7 },
        { text: `Halaman ${halaman} dari ${total}`, fontSize: 7, alignment: "right" },
      ],
    }),
    content: [
      kopSurat(identitas),
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: 786, y2: 0, lineWidth: 1.2 }] },
      { text: "LAPORAN REKAPITULASI KEHADIRAN PERANGKAT DESA", fontSize: 11, bold: true, alignment: "center", margin: [0, 8, 0, 2] },
      { text: `Periode ${identitas.dari} s.d. ${identitas.sampai} · Data sampai dengan ${identitas.tanggalFinal}`, fontSize: 8, alignment: "center", margin: [0, 0, 0, 10] },
      {
        table: { headerRows: 1, widths: ["auto", ...tanggalMatriks.map(() => "*")], body: barisMatriks },
        fontSize: 6,
      },
      { text: "Legenda: H Hadir · T Terlambat · I Izin · S Sakit · DL Dinas Luar · A Alpha · - Tanpa catatan · L Libur/akhir pekan · kosong = masa depan atau di luar masa tugas", fontSize: 7, margin: [0, 6, 0, 0] },
      { text: "Persentase kehadiran = (Hadir + Terlambat + Dinas Luar) / hari wajib × 100. Menit terlambat dihitung terhadap batas terlambat aturan jam kerja pada tanggal tersebut.", fontSize: 7, margin: [0, 2, 0, 0] },
      { text: "Catatan: kolom keterangan izin/sakit tidak ditampilkan pada laporan resmi.", fontSize: 7, italic: true, margin: [0, 2, 0, 10] },
      {
        table: {
          headerRows: 1,
          widths: ["*", 60, 32, 32, 32, 32, 32, 32, 32, 32, 40],
          body: [
            ["Nama", "Jabatan", "Wajib", "H", "T", "I", "S", "DL", "A", "T. Catatan", "%"],
            ...pegawai.map((r) => [r.nama, r.jabatan, String(r.hari_wajib), String(r.hadir), String(r.terlambat), String(r.izin), String(r.sakit), String(r.dinas_luar), String(r.alpha), String(r.tanpa_catatan), r.persen_kehadiran === null ? "–" : `${r.persen_kehadiran}%`]),
          ].map((baris, index) => baris.map((teks) => ({ text: teks as string, fontSize: 7, bold: index === 0 }))),
        },
      },
      pegawai.some((r) => Number(r.tanpa_catatan) > 0) ? { text: "Ada pegawai dengan hari tanpa catatan. Periksa penutupan harian.", fontSize: 7, color: "#a05a00", margin: [0, 4, 0, 0] } : { text: "" },
      blokTandaTangan(identitas),
    ],
  };
  void KOP;
  return renderPdf(doc as unknown as { content: unknown[] } & Record<string, unknown>);
}

// Laporan individual satu pegawai.
export async function buatPdfPegawai(identitas: IdentitasLaporan, nama: string, jabatan: string, detail: { tanggal: string; kode: string; status: string | null; jam_masuk: string | null; jam_pulang: string | null; menit_terlambat: number | null; keterangan: string }[]): Promise<Buffer> {
  const doc = {
    pageSize: "A4",
    pageMargins: [40, 36, 40, 48],
    footer: (halaman: number, total: number) => ({ margin: [40, 8, 40, 0], columns: [{ text: `Dicetak oleh ${identitas.dicetakOleh} pada ${identitas.waktuCetak} WIB`, fontSize: 7 }, { text: `Halaman ${halaman} dari ${total}`, fontSize: 7, alignment: "right" }] }),
    content: [
      kopSurat(identitas),
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: 515, y2: 0, lineWidth: 1.2 }] },
      { text: "LAPORAN KEHADIRAN PEGAWAI", fontSize: 11, bold: true, alignment: "center", margin: [0, 8, 0, 2] },
      { text: `${nama} · ${jabatan}`, fontSize: 9, alignment: "center" },
      { text: `Periode ${identitas.dari} s.d. ${identitas.sampai} · Data sampai dengan ${identitas.tanggalFinal}`, fontSize: 8, alignment: "center", margin: [0, 0, 0, 10] },
      {
        table: {
          headerRows: 1,
          widths: [70, 30, 60, 45, 45, 50, "*"],
          body: [
            ["Tanggal", "Kode", "Status", "Masuk", "Pulang", "Terlambat", "Keterangan"],
            ...detail.map((d) => [d.tanggal, d.kode || "–", d.status ?? "–", d.jam_masuk?.slice(0, 5) ?? "–", d.jam_pulang?.slice(0, 5) ?? "–", d.menit_terlambat === null ? "–" : `${d.menit_terlambat} mnt`, d.keterangan || "–"]),
          ].map((baris, index) => baris.map((teks) => ({ text: teks as string, fontSize: 8, bold: index === 0 }))),
        },
      },
      blokTandaTangan(identitas),
    ],
  };
  return renderPdf(doc as unknown as { content: unknown[] } & Record<string, unknown>);
}
