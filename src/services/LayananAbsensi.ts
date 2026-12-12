import { CatatanAbsensi, STATUS_ABSENSI, type StatusAbsensi } from "@/domain/CatatanAbsensi";
import { RepositoryAbsensi, type FilterRiwayat } from "@/repositories/RepositoryAbsensi";
import type { JabatanDesa, PegawaiDesa } from "@/domain/PegawaiDesa";

const STATUS_KHUSUS: StatusAbsensi[] = ["Dinas Luar", "Izin", "Sakit", "Alpha"];
export const BATAS_ABSEN_HARIAN = "15:00";

// Service mengoordinasikan objek domain dan repository untuk use case absensi.
export class LayananAbsensi {
  private static antreanAlpha: Promise<void> = Promise.resolve();

  constructor(private readonly repository: RepositoryAbsensi) {}

  async ambilSemuaPegawai() { return this.repository.ambilSemuaPegawai(); }
  async pastikanSeedPegawai() { return this.repository.pastikanSeedPegawai(); }
  async ambilRiwayatAbsensi(filter: FilterRiwayat = {}) { return this.repository.ambilRiwayatAbsensi(filter); }
  async tambahPegawai(data: { nama: string; nipd: string; jabatan: JabatanDesa }): Promise<PegawaiDesa> { return this.repository.tambahPegawai(data); }
  async perbaruiPegawai(id: string, data: { nama: string; nipd: string; jabatan: JabatanDesa }): Promise<PegawaiDesa> { return this.repository.perbaruiPegawai(id, data); }
  async hapusPegawai(id: string) { return this.repository.hapusPegawai(id); }

  async tandaiAlphaOtomatis(tanggal: string, sekarang = new Date()): Promise<number> {
    let bukaAntrean!: () => void;
    const antreanSebelumnya = LayananAbsensi.antreanAlpha;
    LayananAbsensi.antreanAlpha = new Promise<void>((resolve) => { bukaAntrean = resolve; });
    await antreanSebelumnya;

    try {
      const bagianTanggal = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(sekarang);
      const nilaiTanggal = (jenis: string) => bagianTanggal.find((bagian) => bagian.type === jenis)?.value ?? "";
      const tanggalWib = `${nilaiTanggal("year")}-${nilaiTanggal("month")}-${nilaiTanggal("day")}`;
      if (tanggal > tanggalWib) return 0;

      if (tanggal === tanggalWib) {
        const bagianWaktu = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        }).formatToParts(sekarang);
        const jam = bagianWaktu.find((bagian) => bagian.type === "hour")?.value ?? "00";
        const menit = bagianWaktu.find((bagian) => bagian.type === "minute")?.value ?? "00";
        if (`${jam}:${menit}` < BATAS_ABSEN_HARIAN) return 0;
      }

      const [pegawai, catatanHariIni] = await Promise.all([
        this.repository.ambilSemuaPegawai(),
        this.repository.ambilAbsensiByTanggal(tanggal),
      ]);
      const sudahTercatat = new Set(catatanHariIni.map((catatan) => catatan.pegawaiId));
      let totalDitandai = 0;
      for (const person of pegawai) {
        if (sudahTercatat.has(person.id)) continue;
        const catatan = new CatatanAbsensi({
          id: this.repository.buatId(),
          pegawaiId: person.id,
          tanggal,
          status: "Alpha",
          keterangan: `Otomatis: tidak ada absensi hingga batas ${BATAS_ABSEN_HARIAN} WIB.`,
        });
        await this.repository.simpanAbsensi(catatan);
        totalDitandai += 1;
      }
      return totalDitandai;
    } finally {
      bukaAntrean();
    }
  }

  // Polimorfisme: evaluasi dipanggil pada PegawaiDesa tanpa memilih subclass di sini.
  async catatMasuk(pegawaiId: string, tanggal: string, jamMasuk: string, oleh?: string): Promise<CatatanAbsensi> {
    const [pegawai, hariIni] = await Promise.all([this.repository.ambilSemuaPegawai(), this.repository.ambilAbsensiByTanggal(tanggal)]);
    if (hariIni.some((catatan) => catatan.pegawaiId === pegawaiId)) throw new Error("Perangkat ini sudah memiliki catatan absensi untuk tanggal tersebut.");
    const perangkat = pegawai.find((entry) => entry.id === pegawaiId);
    if (!perangkat) throw new Error("Perangkat desa tidak ditemukan.");
    const catatan = new CatatanAbsensi({ id: this.repository.buatId(), pegawaiId, tanggal, status: perangkat.evaluasiJamMasuk(jamMasuk), jamMasuk, keterangan: "" });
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
    const [pegawai, absensi] = await Promise.all([this.repository.ambilSemuaPegawai(), this.repository.ambilAbsensiByTanggal(tanggal)]);
    const jumlah = Object.fromEntries(STATUS_ABSENSI.map((status) => [status, absensi.filter((entry) => entry.status === status).length])) as Record<StatusAbsensi, number>;
    return { tanggal, jumlah, totalPegawai: pegawai.length, belumAbsen: Math.max(0, pegawai.length - absensi.length), absensi, pegawai };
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
