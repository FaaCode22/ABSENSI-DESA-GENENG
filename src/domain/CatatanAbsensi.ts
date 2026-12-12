export const STATUS_ABSENSI = ["Hadir", "Terlambat", "Izin", "Sakit", "Dinas Luar", "Alpha"] as const;
export type StatusAbsensi = (typeof STATUS_ABSENSI)[number];

// Selaras dengan constraint absensi_sumber_check di database.
export const SUMBER_ABSENSI = ["manual", "qr", "kiosk", "sistem"] as const;
export type SumberAbsensi = (typeof SUMBER_ABSENSI)[number];

// Status khusus wajib keterangan (selaras absensi_status_khusus_keterangan_check).
const STATUS_WAJIB_KETERANGAN: readonly StatusAbsensi[] = ["Izin", "Sakit", "Dinas Luar", "Alpha"];
// Status khusus ini tidak boleh memiliki jam masuk/pulang (selaras absensi_status_khusus_tanpa_jam_check).
const STATUS_TANPA_JAM: readonly StatusAbsensi[] = ["Izin", "Sakit", "Alpha"];
// Hadir/Terlambat wajib jam masuk (selaras absensi_status_kehadiran_jam_masuk_check).
const STATUS_WAJIB_JAM_MASUK: readonly StatusAbsensi[] = ["Hadir", "Terlambat"];

export interface DataCatatanAbsensi {
  id: string;
  pegawaiId: string;
  tanggal: string;
  status: StatusAbsensi;
  jamMasuk?: string;
  jamPulang?: string;
  keterangan: string;
  sumber?: SumberAbsensi;
}

const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function validasiAturanStatus(status: StatusAbsensi, keterangan: string, jamMasuk?: string, jamPulang?: string): void {
  if (STATUS_WAJIB_KETERANGAN.includes(status) && !keterangan.trim()) {
    throw new Error("Keterangan wajib diisi untuk status Izin, Sakit, Dinas Luar, atau Alpha.");
  }
  if (STATUS_TANPA_JAM.includes(status) && (jamMasuk || jamPulang)) {
    throw new Error(`Jam masuk dan jam pulang harus kosong untuk status ${status}.`);
  }
  if (STATUS_WAJIB_JAM_MASUK.includes(status) && !jamMasuk) {
    throw new Error(`Jam masuk wajib diisi untuk status ${status}.`);
  }
}

// Entity domain dengan state privat; perubahan dilakukan melalui method bisnis.
export class CatatanAbsensi {
  private readonly _id: string;
  private readonly _pegawaiId: string;
  private readonly _tanggal: string;
  private _status: StatusAbsensi;
  private readonly _jamMasuk?: string;
  private _jamPulang?: string;
  private _keterangan: string;
  private readonly _sumber: SumberAbsensi;

  constructor(data: DataCatatanAbsensi) {
    if (!data.id || !data.pegawaiId) throw new Error("ID catatan dan perangkat wajib diisi.");
    if (!VALID_DATE.test(data.tanggal) || Number.isNaN(Date.parse(`${data.tanggal}T00:00:00Z`))) throw new Error("Tanggal harus menggunakan format YYYY-MM-DD yang valid.");
    if (!STATUS_ABSENSI.includes(data.status)) throw new Error("Status absensi tidak valid.");
    if (data.jamMasuk && !VALID_TIME.test(data.jamMasuk)) throw new Error("Jam masuk harus menggunakan format HH:mm.");
    if (data.sumber !== undefined && !SUMBER_ABSENSI.includes(data.sumber)) throw new Error("Sumber absensi tidak valid.");
    this._id = data.id;
    this._pegawaiId = data.pegawaiId;
    this._tanggal = data.tanggal;
    this._status = data.status;
    this._jamMasuk = data.jamMasuk || undefined;
    this._jamPulang = data.jamPulang || undefined;
    this._keterangan = data.keterangan.trim();
    this._sumber = data.sumber ?? "manual";
    if (this._jamPulang && !VALID_TIME.test(this._jamPulang)) throw new Error("Jam pulang harus menggunakan format HH:mm.");
    if (this._jamPulang && (!this._jamMasuk || this._jamPulang < this._jamMasuk)) throw new Error("Jam pulang tidak boleh lebih awal dari jam masuk.");
    validasiAturanStatus(this._status, this._keterangan, this._jamMasuk, this._jamPulang);
  }

  get id(): string { return this._id; }
  get pegawaiId(): string { return this._pegawaiId; }
  get tanggal(): string { return this._tanggal; }
  get status(): StatusAbsensi { return this._status; }
  get jamMasuk(): string | undefined { return this._jamMasuk; }
  get jamPulang(): string | undefined { return this._jamPulang; }
  get keterangan(): string { return this._keterangan; }
  get sumber(): SumberAbsensi { return this._sumber; }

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
    validasiAturanStatus(status, keterangan.trim(), this._jamMasuk, this._jamPulang);
    this._status = status;
    this._keterangan = keterangan.trim();
  }

  apakahDinasLuar(): boolean { return this._status === "Dinas Luar"; }

  toJSON(): DataCatatanAbsensi {
    return { id: this.id, pegawaiId: this.pegawaiId, tanggal: this.tanggal, status: this.status, jamMasuk: this.jamMasuk, jamPulang: this.jamPulang, keterangan: this.keterangan, sumber: this.sumber };
  }

  static fromJSON(data: DataCatatanAbsensi): CatatanAbsensi { return new CatatanAbsensi(data); }
}
