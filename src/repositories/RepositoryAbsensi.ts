import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buatPegawai, type JabatanDesa, type PegawaiDesa } from "@/domain/PegawaiDesa";
import { CatatanAbsensi, type DataCatatanAbsensi } from "@/domain/CatatanAbsensi";

interface BasisData { pegawai: Array<{ id: string; nama: string; nipd: string; jabatan: JabatanDesa }>; absensi: DataCatatanAbsensi[] }
export interface FilterRiwayat { tanggal?: string; dari?: string; sampai?: string; status?: string; pencarian?: string; pegawaiId?: string }

const SEED: BasisData["pegawai"] = [
  { id: "pg-001", nama: "Siti Aminah", nipd: "3204011201800001", jabatan: "Sekretaris Desa" },
  { id: "pg-002", nama: "Budi Santoso", nipd: "3204011502850002", jabatan: "Kaur Keuangan" },
  { id: "pg-003", nama: "Rina Marlina", nipd: "3204014803900003", jabatan: "Kaur Umum dan Perencanaan" },
  { id: "pg-004", nama: "Agus Setiawan", nipd: "3204011001820004", jabatan: "Kasi Pemerintahan" },
  { id: "pg-005", nama: "Dewi Lestari", nipd: "3204016104880005", jabatan: "Kasi Pelayanan" },
  { id: "pg-006", nama: "Hendra Gunawan", nipd: "3204010501790006", jabatan: "Kepala Dusun I" },
  { id: "pg-007", nama: "Yusuf Maulana", nipd: "3204012202830007", jabatan: "Kepala Dusun II" },
  { id: "pg-008", nama: "Ratna Wulandari", nipd: "3204016804870008", jabatan: "Kepala Dusun III" },
];

export class RepositoryAbsensi {
  private readonly filePath = path.join(process.cwd(), "data", "absensi.json");
  private static antreanTulis: Promise<void> = Promise.resolve();

  private async baca(): Promise<BasisData> {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    try {
      const data = JSON.parse(await readFile(this.filePath, "utf8")) as Partial<BasisData>;
      return { pegawai: data.pegawai ?? [], absensi: data.absensi ?? [] };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw new Error("Data absensi tidak dapat dibaca.");
      const initial: BasisData = { pegawai: SEED, absensi: [] };
      await this.tulis(initial);
      return initial;
    }
  }

  private async tulis(data: BasisData): Promise<void> {
    const write = RepositoryAbsensi.antreanTulis.then(async () => {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      await writeFile(this.filePath, JSON.stringify(data, null, 2), "utf8");
    });
    RepositoryAbsensi.antreanTulis = write.catch(() => undefined);
    await write;
  }

  async ambilSemuaPegawai(): Promise<PegawaiDesa[]> {
    const data = await this.baca();
    if (data.pegawai.length === 0) {
      data.pegawai = SEED;
      await this.tulis(data);
    }
    return data.pegawai.map((pegawai) => buatPegawai(pegawai));
  }

  async ambilAbsensiByTanggal(tanggal: string): Promise<CatatanAbsensi[]> {
    return (await this.baca()).absensi.filter((entry) => entry.tanggal === tanggal).map(CatatanAbsensi.fromJSON);
  }

  async ambilRiwayatAbsensi(filter: FilterRiwayat = {}): Promise<CatatanAbsensi[]> {
    let records = (await this.baca()).absensi.map(CatatanAbsensi.fromJSON);
    if (filter.tanggal) records = records.filter((entry) => entry.tanggal === filter.tanggal);
    if (filter.dari) records = records.filter((entry) => entry.tanggal >= filter.dari!);
    if (filter.sampai) records = records.filter((entry) => entry.tanggal <= filter.sampai!);
    if (filter.status && filter.status !== "Semua status") records = records.filter((entry) => entry.status === filter.status);
    if (filter.pegawaiId) records = records.filter((entry) => entry.pegawaiId === filter.pegawaiId);
    return records.sort((a, b) => b.tanggal.localeCompare(a.tanggal) || (a.jamMasuk ?? "").localeCompare(b.jamMasuk ?? ""));
  }

  async simpanAbsensi(catatan: CatatanAbsensi): Promise<CatatanAbsensi> {
    const data = await this.baca();
    if (data.absensi.some((record) => record.id === catatan.id)) throw new Error("Catatan absensi dengan ID tersebut sudah ada.");
    data.absensi.push(catatan.toJSON());
    await this.tulis(data);
    return catatan;
  }

  async perbaruiAbsensi(catatan: CatatanAbsensi): Promise<CatatanAbsensi> {
    const data = await this.baca();
    const index = data.absensi.findIndex((record) => record.id === catatan.id);
    if (index < 0) throw new Error("Catatan absensi tidak ditemukan.");
    data.absensi[index] = catatan.toJSON();
    await this.tulis(data);
    return catatan;
  }

  buatId(): string { return randomUUID(); }
}
