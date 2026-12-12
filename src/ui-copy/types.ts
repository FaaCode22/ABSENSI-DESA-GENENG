// Satu sumber status absensi: re-export dari entity domain.
export { STATUS_ABSENSI, type StatusAbsensi } from "@/domain/CatatanAbsensi";

export type Pegawai = { id: string; nama: string; nipd: string; jabatan: string; kategori: string };
export type Catatan = { pegawaiId: string; status: string; jamMasuk?: string; keterangan: string };
export type DataDashboard = { pegawai: Pegawai[]; absensi: Catatan[]; ringkasan: { jumlah: Record<string, number>; totalPegawai: number; belumAbsen: number } | null };
export type CatatanBulanan = { tanggal: string; status: string; pegawaiId: string };
export type HariTren = { tanggal: string; label: string; shortLabel: string; persentase: number };
export type Ringkasan = { jumlah: Record<string, number>; totalPegawai: number; belumAbsen: number };

const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function tanggalHariIni(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function bulanLokal(tanggal: string): string {
  return tanggal.slice(0, 7);
}

export function keteranganTerlambat(jamMasuk?: string): string {
  if (!jamMasuk) return "Terlambat";
  const [jam, menit] = jamMasuk.split(":").map(Number);
  const selisihMenit = Math.max(0, jam * 60 + menit - 480);
  const jamTerlambat = Math.floor(selisihMenit / 60);
  const sisaMenit = selisihMenit % 60;
  if (jamTerlambat && sisaMenit) return `Terlambat ${jamTerlambat} jam ${sisaMenit} menit`;
  if (jamTerlambat) return `Terlambat ${jamTerlambat} jam`;
  return `Terlambat ${sisaMenit} menit`;
}

export function statusTone(status: string): string {
  if (status === "Hadir") return "hadir";
  if (status === "Terlambat") return "terlambat";
  if (status === "Alpha") return "alpha";
  if (status === "Belum Absen") return "belum";
  return "khusus";
}