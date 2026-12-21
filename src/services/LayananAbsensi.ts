import { CatatanAbsensi, STATUS_ABSENSI, type StatusAbsensi } from "@/domain/CatatanAbsensi";
import { RepositoryAbsensi, type FilterRiwayat } from "@/repositories/RepositoryAbsensi";
import type { JabatanDesa, PegawaiDesa } from "@/domain/PegawaiDesa";

const STATUS_KHUSUS: StatusAbsensi[] = ["Dinas Luar", "Izin", "Sakit", "Alpha"];

// Service mengoordinasikan objek domain dan repository untuk use case absensi.
export class LayananAbsensi {
  constructor(private readonly repository: RepositoryAbsensi) {}

  async ambilSemuaPegawai() { return this.repository.ambilSemuaPegawai(); }
  async pastikanSeedPegawai() { return this.repository.pastikanSeedPegawai(); }
  async ambilRiwayatAbsensi(filter: FilterRiwayat = {}) { return this.repository.ambilRiwayatAbsensi(filter); }
  async tambahPegawai(data: { nama: string; nipd: string; jabatan: JabatanDesa; dusun?: string | null; tanggalMulai?: string | null; tanggalBerhenti?: string | null }): Promise<PegawaiDesa> { return this.repository.tambahPegawai(data); }
  async perbaruiPegawai(id: string, data: { nama: string; nipd: string; jabatan: JabatanDesa; dusun?: string | null; tanggalMulai?: string | null; tanggalBerhenti?: string | null }): Promise<PegawaiDesa> { return this.repository.perbaruiPegawai(id, data); }
  async hapusPegawai(id: string) { return this.repository.hapusPegawai(id); }

  async tandaiAlphaOtomatis(tanggal: string): Promise<number> {
    // Penutupan sekarang ditangani fungsi DB tutup_hari (aturan jam kerja + hari libur + masa tugas).
    return this.repository.tutupHari(tanggal);
  }

  async aturanJamKerja(tanggal: string) { return this.repository.aturanJamKerja(tanggal); }

  // Laporan: satu definisi di DB.
  async tanggalFinal() { return this.repository.tanggalFinal(); }
  async rekapPegawai(dari: string, sampai: string, jabatan?: string[], pegawaiId?: string, termasukNonaktif = false) { return this.repository.rekapPegawai(dari, sampai, jabatan, pegawaiId, termasukNonaktif); }
  async rekapHarian(dari: string, sampai: string, jabatan?: string[]) { return this.repository.rekapHarian(dari, sampai, jabatan); }
  async rekapMatriks(tahun: number, bulan: number, jabatan?: string[]) { return this.repository.rekapMatriks(tahun, bulan, jabatan); }
  async rekapTahunan(tahun: number, jabatan?: string[]) { return this.repository.rekapTahunan(tahun, jabatan); }
  async rekapDetail(pegawaiId: string, dari: string, sampai: string) { return this.repository.rekapDetail(pegawaiId, dari, sampai); }

  // Polimorfisme: evaluasi dipanggil pada PegawaiDesa tanpa memilih subclass di sini.
  // Status Hadir/Terlambat ditentukan SERVER dari aturan jam kerja (bukan data klien).
  async catatMasuk(pegawaiId: string, tanggal: string, jamMasuk: string, oleh?: string): Promise<CatatanAbsensi> {
    const [pegawai, hariIni] = await Promise.all([this.repository.ambilSemuaPegawai(), this.repository.ambilAbsensiByTanggal(tanggal)]);
    if (hariIni.some((catatan) => catatan.pegawaiId === pegawaiId)) throw new Error("Perangkat ini sudah memiliki catatan absensi untuk tanggal tersebut.");
    const perangkat = pegawai.find((entry) => entry.id === pegawaiId);
    if (!perangkat) throw new Error("Perangkat desa tidak ditemukan.");
    const hariKerja = await this.repository.hariKerjaEfektif(tanggal);
    if (!hariKerja) {
      const namaLibur = await this.repository.namaHariLibur(tanggal);
      throw new Error(namaLibur ? `Tanggal ini hari libur: ${namaLibur}` : "Tanggal ini bukan hari kerja (akhir pekan).");
    }
    const statusServer = await this.repository.statusMasuk(tanggal, jamMasuk);
    if (!statusServer) throw new Error("Aturan jam kerja untuk tanggal ini belum tersedia.");
    const aturan = await this.repository.aturanJamKerja(tanggal);
    const statusDomain = aturan?.batasTerlambat ? perangkat.evaluasiJamMasuk(jamMasuk, aturan.batasTerlambat) : statusServer;
    const catatan = new CatatanAbsensi({ id: this.repository.buatId(), pegawaiId, tanggal, status: statusDomain, jamMasuk, keterangan: "" });
    return this.repository.simpanAbsensi(catatan, oleh);
  }

  async catatStatusKhusus(pegawaiId: string, tanggal: string, status: StatusAbsensi, keterangan: string, oleh?: string): Promise<CatatanAbsensi> {
    if (!STATUS_KHUSUS.includes(status)) throw new Error("Status khusus hanya dapat diisi dengan Dinas Luar, Izin, Sakit, atau Alpha.");
    if (!keterangan.trim()) throw new Error("Keterangan wajib diisi untuk status khusus.");
    if (!(await this.repository.ambilSemuaPegawai()).some((pegawai) => pegawai.id === pegawaiId)) throw new Error("Perangkat desa tidak ditemukan.");
    if ((await this.repository.ambilAbsensiByTanggal(tanggal)).some((entry) => entry.pegawaiId === pegawaiId)) throw new Error("Perangkat ini sudah memiliki catatan absensi untuk tanggal tersebut.");
    return this.repository.simpanAbsensi(new CatatanAbsensi({ id: this.repository.buatId(), pegawaiId, tanggal, status, keterangan }), oleh);
  }

  async catatPulang(catatanId: string, jamPulang: string, oleh?: string): Promise<CatatanAbsensi> {
    const catatan = (await this.repository.ambilRiwayatAbsensi()).find((entry) => entry.id === catatanId);
    if (!catatan) throw new Error("Catatan absensi tidak ditemukan.");
    catatan.catatKepulangan(jamPulang);
    return this.repository.perbaruiAbsensi(catatan, oleh);
  }

  async perbaruiStatusAbsensi(catatanId: string, status: StatusAbsensi, keterangan: string, oleh?: string): Promise<CatatanAbsensi> {
    const catatan = (await this.repository.ambilRiwayatAbsensi()).find((entry) => entry.id === catatanId);
    if (!catatan) throw new Error("Catatan absensi tidak ditemukan.");
    catatan.ubahStatus(status, keterangan);
    return this.repository.perbaruiAbsensi(catatan, oleh);
  }

  async buatRingkasanHarian(tanggal: string) {
    const [pegawai, absensi, hariKerja] = await Promise.all([this.repository.ambilSemuaPegawai(), this.repository.ambilAbsensiByTanggal(tanggal), this.repository.hariKerjaEfektif(tanggal)]);
    // Hanya pegawai aktif yang berada dalam masa tugas pada tanggal itu.
    const wajib = pegawai.filter((person) => (!person.tanggalMulai || person.tanggalMulai <= tanggal) && (!person.tanggalBerhenti || person.tanggalBerhenti >= tanggal));
    const jumlah = Object.fromEntries(STATUS_ABSENSI.map((status) => [status, absensi.filter((entry) => entry.status === status).length])) as Record<StatusAbsensi, number>;
    const tercatat = absensi.filter((entry) => wajib.some((person) => person.id === entry.pegawaiId)).length;
    return { tanggal, jumlah, totalPegawai: wajib.length, belumAbsen: hariKerja ? Math.max(0, wajib.length - tercatat) : 0, absensi, pegawai: wajib };
  }

  async eksporCSV(filter: FilterRiwayat = {}): Promise<string> {
    const [records, employees] = await Promise.all([this.repository.ambilRiwayatAbsensi(filter), this.repository.ambilSemuaPegawai()]);
    const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const rows = [["Tanggal", "Nama", "NIPD", "Jabatan", "Kategori Tugas", "Status", "Jam Masuk", "Jam Pulang", "Keterangan"]];
    for (const record of records) {
      const person = employees.find((item) => item.id === record.pegawaiId);
      if (person) rows.push([record.tanggal, person.nama, person.nipd, person.jabatan, person.getKategoriTugas(), record.status, record.jamMasuk ?? "", record.jamPulang ?? "", record.keterangan]);
    }
    return `\uFEFF${rows.map((row) => row.map(escape).join(",")).join("\r\n")}`;
  }
}
