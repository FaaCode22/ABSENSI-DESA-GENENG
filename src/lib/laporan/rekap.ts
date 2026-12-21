// Perhitungan rekap (murni, bisa diuji tanpa server).

export const KODE_STATUS: Record<string, string> = {
  Hadir: "H", Terlambat: "T", Izin: "I", Sakit: "S", "Dinas Luar": "DL", Alpha: "A",
};

export function menitTerlambat(jamMasuk: string, batasTerlambat: string): number {
  const [jam, menit] = jamMasuk.split(":").map(Number);
  const [batasJam, batasMenit] = batasTerlambat.split(":").map(Number);
  return Math.max(0, jam * 60 + menit - (batasJam * 60 + batasMenit));
}

export function persenKehadiran(hadir: number, terlambat: number, dinasLuar: number, hariWajib: number, dinasLuarDihitung = true): number | null {
  if (hariWajib <= 0) return null;
  const efektif = hadir + terlambat + (dinasLuarDihitung ? dinasLuar : 0);
  return Math.round((efektif / hariWajib) * 1000) / 10;
}

export interface BarisRekap {
  hari_wajib: number; hadir: number; terlambat: number; izin: number; sakit: number; dinas_luar: number;
  alpha: number; tanpa_catatan: number;
}

// Invarian wajib: semua kategori hari wajib terjumlah tepat.
export function invarianTerpenuhi(r: BarisRekap): boolean {
  return r.hadir + r.terlambat + r.izin + r.sakit + r.dinas_luar + r.alpha + r.tanpa_catatan === r.hari_wajib;
}

// Sanitasi sel teks ekspor agar tidak dieksekusi sebagai rumus (=, +, -, @).
export function amanSelRumus(nilai: string): string {
  return /^[=+\-@]/.test(nilai) ? `'${nilai}` : nilai;
}

// Tanggal awal/akhir satu bulan dalam format YYYY-MM-DD.
export function rentangBulan(tahun: number, bulan: number): { dari: string; sampai: string } {
  const dari = `${tahun}-${String(bulan).padStart(2, "0")}-01`;
  const sampai = new Date(Date.UTC(tahun, bulan, 0)).toISOString().slice(0, 10);
  return { dari, sampai };
}

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

export function validasiRentang(dari: string, sampai: string): void {
  if (!POLA_TANGGAL.test(dari) || !POLA_TANGGAL.test(sampai)) throw new Error("Tanggal harus berformat YYYY-MM-DD.");
  if (sampai < dari) throw new Error("Tanggal sampai tidak boleh sebelum tanggal dari.");
  const hari = (Date.parse(sampai) - Date.parse(dari)) / 86_400_000;
  if (hari > 366) throw new Error("Rentang maksimum 366 hari.");
}

export interface BarisHarian {
  jumlah_wajib: number; hadir: number; terlambat: number; izin: number; sakit: number;
  dinas_luar: number; alpha: number;
}

export interface RingkasanBulanan {
  hariAktif: number; wajib: number; hadir: number; terlambat: number; tidakHadir: number; persen: number;
}

// Satu sumber agregasi untuk Dashboard: memakai baris rekap_harian yang sama
// dengan halaman Rekap, lalu persentase dihitung dengan definisi yang sama.
export function ringkasHarian(baris: BarisHarian[], dinasLuarDihitung = true): RingkasanBulanan {
  const wajib = baris.reduce((acc, h) => acc + Number(h.jumlah_wajib), 0);
  const hadir = baris.reduce((acc, h) => acc + Number(h.hadir), 0);
  const terlambat = baris.reduce((acc, h) => acc + Number(h.terlambat), 0);
  const dinasLuar = baris.reduce((acc, h) => acc + Number(h.dinas_luar), 0);
  const tidakHadir = baris.reduce((acc, h) => acc + Number(h.alpha) + Number(h.izin) + Number(h.sakit), 0);
  const persen = wajib ? Math.round(((hadir + terlambat + (dinasLuarDihitung ? dinasLuar : 0)) / wajib) * 1000) / 10 : 0;
  return { hariAktif: baris.length, wajib, hadir, terlambat, tidakHadir, persen };
}
