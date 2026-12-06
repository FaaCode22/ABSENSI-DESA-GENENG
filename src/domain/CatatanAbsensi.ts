export const STATUS_ABSENSI = ["Hadir", "Terlambat", "Izin", "Sakit", "Dinas Luar", "Alpha"] as const;
export type StatusAbsensi = (typeof STATUS_ABSENSI)[number];

export interface DataCatatanAbsensi {
  id: string;
  pegawaiId: string;
  tanggal: string;
  status: StatusAbsensi;
  jamMasuk?: string;
  jamPulang?: string;
  keterangan: string;
}

const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

// Entity domain dengan state privat; perubahan dilakukan melalui method bisnis.
export class CatatanAbsensi {
  private readonly _id: string;
  private readonly _pegawaiId: string;
  private readonly _tanggal: string;
  private _status: StatusAbsensi;
  private readonly _jamMasuk?: string;
  private _jamPulang?: string;
  private _keterangan: string;

  constructor(data: DataCatatanAbsensi) {
    if (!data.id || !data.pegawaiId) throw new Error("ID catatan dan perangkat wajib diisi.");
    if (!VALID_DATE.test(data.tanggal) || Number.isNaN(Date.parse(`${data.tanggal}T00:00:00Z`))) throw new Error("Tanggal harus menggunakan format YYYY-MM-DD yang valid.");
    if (!STATUS_ABSENSI.includes(data.status)) throw new Error("Status absensi tidak valid.");
    if (data.jamMasuk && !VALID_TIME.test(data.jamMasuk)) throw new Error("Jam masuk harus menggunakan format HH:mm.");
    this._id = data.id;
    this._pegawaiId = data.pegawaiId;
    this._tanggal = data.tanggal;
    this._status = data.status;
    this._jamMasuk = data.jamMasuk || undefined;
    this._jamPulang = data.jamPulang || undefined;
    this._keterangan = data.keterangan.trim();
    if (this._jamPulang && !VALID_TIME.test(this._jamPulang)) throw new Error("Jam pulang harus menggunakan format HH:mm.");
    if (this._jamPulang && (!this._jamMasuk || this._jamPulang < this._jamMasuk)) throw new Error("Jam pulang tidak boleh lebih awal dari jam masuk.");
  }

  get id(): string { return this._id; }
  get pegawaiId(): string { return this._pegawaiId; }
  get tanggal(): string { return this._tanggal; }
  get status(): StatusAbsensi { return this._status; }
  get jamMasuk(): string | undefined { return this._jamMasuk; }
  get jamPulang(): string | undefined { return this._jamPulang; }
  get keterangan(): string { return this._keterangan; }

  // Enkapsulasi aturan pulang agar validasi selalu dijalankan oleh entity.
  catatKepulangan(jamPulang: string): void {
    if (!VALID_TIME.test(jamPulang)) throw new Error("Jam pulang harus menggunakan format HH:mm yang valid.");
    if (!this._jamMasuk) throw new Error("Jam masuk belum tercatat. Kepulangan tidak dapat dicatat.");
    if (jamPulang < this._jamMasuk) throw new Error("Jam pulang tidak boleh lebih awal dari jam masuk.");
    if (this._jamPulang) throw new Error("Jam pulang untuk catatan ini sudah tercatat.");
    this._jamPulang = jamPulang;
  }

  // Perubahan status tervalidasi di dalam objek, bukan mengubah properti langsung.
  ubahStatus(status: StatusAbsensi, keterangan: string): void {
    if (!STATUS_ABSENSI.includes(status)) throw new Error("Status absensi tidak valid.");
    if (["Izin", "Sakit", "Dinas Luar", "Alpha"].includes(status) && !keterangan.trim()) {
      throw new Error("Keterangan wajib diisi untuk status khusus.");
    }
    this._status = status;
    this._keterangan = keterangan.trim();
  }

  apakahDinasLuar(): boolean { return this._status === "Dinas Luar"; }

  toJSON(): DataCatatanAbsensi {
    return { id: this.id, pegawaiId: this.pegawaiId, tanggal: this.tanggal, status: this.status, jamMasuk: this.jamMasuk, jamPulang: this.jamPulang, keterangan: this.keterangan };
  }

  static fromJSON(data: DataCatatanAbsensi): CatatanAbsensi { return new CatatanAbsensi(data); }
}
