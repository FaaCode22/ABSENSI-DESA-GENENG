import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buatPegawai, type JabatanDesa, type PegawaiDesa } from "@/domain/PegawaiDesa";
import { CatatanAbsensi, type DataCatatanAbsensi, type SumberAbsensi } from "@/domain/CatatanAbsensi";

interface BarisPegawai { id: string; nama: string; nipd: string; jabatan: JabatanDesa; aktif?: boolean; dusun: string | null; tanggal_mulai: string | null; tanggal_berhenti: string | null }
interface BarisAbsensi { id: string; pegawai_id: string; tanggal: string; status: DataCatatanAbsensi["status"]; jam_masuk: string | null; jam_pulang: string | null; keterangan: string; sumber: SumberAbsensi }
export interface FilterRiwayat { tanggal?: string; dari?: string; sampai?: string; status?: string; pencarian?: string; pegawaiId?: string }
export interface AturanJamKerja { hariKerja: boolean; jamMasuk: string | null; jamPulang: string | null; toleransiMenit: number; batasTerlambat: string | null; namaPeriode: string | null }

// Kolom publik yang boleh dikirim ke klien. foto_path, lat, lng, dan kolom jejak
// internal sengaja tidak pernah dipilih pada kueri baca.
const KOLOM_PEGAWAI = "id,nama,nipd,jabatan,aktif,dusun,tanggal_mulai,tanggal_berhenti";
const KOLOM_ABSENSI = "id,pegawai_id,tanggal,status,jam_masuk,jam_pulang,keterangan,sumber";

const DAFTAR_JABATAN: JabatanDesa[] = [
  "Kepala Desa",
  "Sekretaris Desa",
  "Kaur Tata Usaha dan Umum",
  "Kaur Keuangan",
  "Kaur Perencanaan",
  "Kasi Pemerintahan",
  "Kasi Kesejahteraan",
  "Kasi Pelayanan",
  "Kepala Dusun (Kasun)",
];

export function isJabatanDesa(value: unknown): value is JabatanDesa {
  return typeof value === "string" && DAFTAR_JABATAN.includes(value as JabatanDesa);
}

function pesanSupabase(error: { code?: string; message: string; details?: string }): Error {
  if (error.code === "23505") return new Error("Perangkat ini sudah memiliki catatan absensi untuk tanggal tersebut.");
  if (error.code === "23503") return new Error("Perangkat desa tidak ditemukan.");
  return new Error(`Operasi database absensi gagal: ${error.message}`);
}

function ubahJadiCatatan(row: BarisAbsensi): CatatanAbsensi {
  return CatatanAbsensi.fromJSON({
    id: row.id,
    pegawaiId: row.pegawai_id,
    tanggal: row.tanggal,
    status: row.status,
    jamMasuk: row.jam_masuk?.slice(0, 5) || undefined,
    jamPulang: row.jam_pulang?.slice(0, 5) || undefined,
    keterangan: row.keterangan,
    sumber: row.sumber,
  });
}

// Repository mengabstraksikan Supabase; service dan domain tidak bergantung pada SQL.
export class RepositoryAbsensi {
  private client: SupabaseClient | null = null;

  private get supabase(): SupabaseClient {
    if (this.client) return this.client;
    const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceRoleKey) {
      throw new Error("Konfigurasi Supabase belum lengkap. Isi SUPABASE_URL/NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di environment server.");
    }
    this.client = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return this.client;
  }

  async ambilSemuaPegawai(): Promise<PegawaiDesa[]> {
    const { data, error } = await this.supabase
      .from("pegawai_desa")
      .select(KOLOM_PEGAWAI)
      .eq("aktif", true)
      .order("nama");
    if (error) throw pesanSupabase(error);
    return (data as BarisPegawai[]).map((pegawai) => buatPegawai({ ...pegawai, dusun: pegawai.dusun ?? undefined, tanggalMulai: pegawai.tanggal_mulai ?? undefined, tanggalBerhenti: pegawai.tanggal_berhenti ?? undefined }));
  }

  async tambahPegawai(input: { nama: string; nipd: string; jabatan: JabatanDesa; dusun?: string | null; tanggalMulai?: string | null; tanggalBerhenti?: string | null }): Promise<PegawaiDesa> {
    // ID dari sequence DB (tidak bentrok dengan data lama).
    const { data: idBaru, error: idError } = await this.supabase.rpc("buat_id_pegawai");
    if (idError || !idBaru) throw new Error(`ID pegawai tidak dapat dibuat: ${idError?.message ?? "kosong"}`);
    const dusun = input.jabatan === "Kepala Dusun (Kasun)" ? (input.dusun?.trim() || null) : null;
    const pegawai = buatPegawai({ id: idBaru, nama: input.nama, nipd: input.nipd, jabatan: input.jabatan, dusun: dusun ?? undefined, tanggalMulai: input.tanggalMulai ?? undefined, tanggalBerhenti: input.tanggalBerhenti ?? undefined });
    const { error } = await this.supabase.from("pegawai_desa").insert({
      id: pegawai.id,
      nama: pegawai.nama,
      nipd: pegawai.nipd,
      jabatan: pegawai.jabatan,
      dusun,
      tanggal_mulai: input.tanggalMulai ?? null,
      tanggal_berhenti: input.tanggalBerhenti ?? null,
    });
    if (error?.code === "23505") throw new Error("NIPD tersebut sudah digunakan pegawai lain.");
    if (error) throw pesanSupabase(error);
    return pegawai;
  }

  async perbaruiPegawai(id: string, input: { nama: string; nipd: string; jabatan: JabatanDesa; dusun?: string | null; tanggalMulai?: string | null; tanggalBerhenti?: string | null }): Promise<PegawaiDesa> {
    const { data, error: cariError } = await this.supabase
      .from("pegawai_desa")
      .select(KOLOM_PEGAWAI)
      .eq("id", id)
      .maybeSingle();
    if (cariError) throw pesanSupabase(cariError);
    if (!data) throw new Error("Pegawai tidak ditemukan.");

    const pegawai = buatPegawai({ ...(data as BarisPegawai), dusun: (data as BarisPegawai).dusun ?? undefined, tanggalMulai: (data as BarisPegawai).tanggal_mulai ?? undefined, tanggalBerhenti: (data as BarisPegawai).tanggal_berhenti ?? undefined });
    const dusun = input.jabatan === "Kepala Dusun (Kasun)" ? (input.dusun?.trim() || null) : null;
    pegawai.perbaruiProfil(input.nama, input.nipd, input.jabatan);
    const { error } = await this.supabase
      .from("pegawai_desa")
      .update({ nama: pegawai.nama, nipd: pegawai.nipd, jabatan: pegawai.jabatan, dusun, tanggal_mulai: input.tanggalMulai ?? null, tanggal_berhenti: input.tanggalBerhenti ?? null })
      .eq("id", id);
    if (error?.code === "23505") throw new Error("NIPD tersebut sudah digunakan pegawai lain.");
    if (error) throw pesanSupabase(error);
    return pegawai;
  }

  // Tidak ada hapus fisik: pegawai selalu dinonaktifkan agar riwayat utuh.
  async hapusPegawai(id: string): Promise<{ dinonaktifkan: boolean }> {
    const { data, error } = await this.supabase.from("pegawai_desa").update({ aktif: false }).eq("id", id).eq("aktif", true).select("id").maybeSingle();
    if (error) throw pesanSupabase(error);
    if (!data) throw new Error("Pegawai tidak ditemukan atau sudah dinonaktifkan.");
    return { dinonaktifkan: true };
  }

  async ambilAbsensiByTanggal(tanggal: string): Promise<CatatanAbsensi[]> {
    const { data, error } = await this.supabase
      .from("absensi_harian")
      .select(KOLOM_ABSENSI)
      .eq("tanggal", tanggal);
    if (error) throw pesanSupabase(error);
    return (data as BarisAbsensi[]).map(ubahJadiCatatan);
  }

  async ambilRiwayatAbsensi(filter: FilterRiwayat = {}): Promise<CatatanAbsensi[]> {
    let query = this.supabase
      .from("absensi_harian")
      .select(KOLOM_ABSENSI);
    if (filter.tanggal) query = query.eq("tanggal", filter.tanggal);
    if (filter.dari) query = query.gte("tanggal", filter.dari);
    if (filter.sampai) query = query.lte("tanggal", filter.sampai);
    if (filter.status && filter.status !== "Semua status") query = query.eq("status", filter.status);
    if (filter.pegawaiId) query = query.eq("pegawai_id", filter.pegawaiId);
    const { data, error } = await query.order("tanggal", { ascending: false }).order("jam_masuk", { ascending: true });
    if (error) throw pesanSupabase(error);
    return (data as BarisAbsensi[]).map(ubahJadiCatatan);
  }

  async simpanAbsensi(catatan: CatatanAbsensi, oleh?: string): Promise<CatatanAbsensi> {
    const data = catatan.toJSON();
    const { error } = await this.supabase.from("absensi_harian").insert({
      id: data.id,
      pegawai_id: data.pegawaiId,
      tanggal: data.tanggal,
      status: data.status,
      jam_masuk: data.jamMasuk ?? null,
      jam_pulang: data.jamPulang ?? null,
      keterangan: data.keterangan,
      sumber: data.sumber ?? "manual",
      dibuat_oleh: oleh ?? null,
    });
    if (error) throw pesanSupabase(error);
    return catatan;
  }

  async perbaruiAbsensi(catatan: CatatanAbsensi, oleh?: string): Promise<CatatanAbsensi> {
    const data = catatan.toJSON();
    const { data: updated, error } = await this.supabase
      .from("absensi_harian")
      .update({
        status: data.status,
        jam_masuk: data.jamMasuk ?? null,
        jam_pulang: data.jamPulang ?? null,
        keterangan: data.keterangan,
        diubah_oleh: oleh ?? null,
      })
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    if (error) throw pesanSupabase(error);
    if (!updated) throw new Error("Catatan absensi tidak ditemukan.");
    return catatan;
  }

  async pastikanSeedPegawai(): Promise<void> {
    const { data: ada, error: cekError } = await this.supabase.from("pegawai_desa").select("id").limit(1);
    if (cekError) throw pesanSupabase(cekError);
    if ((ada ?? []).length > 0) return;
    const seed: BarisPegawai[] = [
      { id: "pg-001", nama: "Siti Aminah", nipd: "3204011201800001", jabatan: "Sekretaris Desa", dusun: null, tanggal_mulai: null, tanggal_berhenti: null },
      { id: "pg-002", nama: "Budi Santoso", nipd: "3204011502850002", jabatan: "Kaur Keuangan", dusun: null, tanggal_mulai: null, tanggal_berhenti: null },
      { id: "pg-003", nama: "Rina Marlina", nipd: "3204014803900003", jabatan: "Kaur Perencanaan", dusun: null, tanggal_mulai: null, tanggal_berhenti: null },
      { id: "pg-004", nama: "Agus Setiawan", nipd: "3204011001820004", jabatan: "Kasi Pemerintahan", dusun: null, tanggal_mulai: null, tanggal_berhenti: null },
      { id: "pg-005", nama: "Dewi Lestari", nipd: "3204016104880005", jabatan: "Kasi Pelayanan", dusun: null, tanggal_mulai: null, tanggal_berhenti: null },
      { id: "pg-006", nama: "Hendra Gunawan", nipd: "3204010501790006", jabatan: "Kepala Dusun (Kasun)", dusun: "Dusun I", tanggal_mulai: null, tanggal_berhenti: null },
      { id: "pg-007", nama: "Yusuf Maulana", nipd: "3204012202830007", jabatan: "Kepala Dusun (Kasun)", dusun: "Dusun II", tanggal_mulai: null, tanggal_berhenti: null },
      { id: "pg-008", nama: "Ratna Wulandari", nipd: "3204016804870008", jabatan: "Kepala Dusun (Kasun)", dusun: "Dusun III", tanggal_mulai: null, tanggal_berhenti: null },
    ];
    const { error } = await this.supabase.from("pegawai_desa").upsert(seed.map((pegawai) => ({ ...pegawai, aktif: true })), { onConflict: "id", ignoreDuplicates: true });
    if (error) throw pesanSupabase(error);
  }

  buatId(): string { return randomUUID(); }

  // ===== Aturan waktu kerja (fungsi DB = sumber kebenaran) =====

  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.supabase.rpc(fn, args);
    if (error) throw pesanSupabase(error);
    return data as T;
  }

  async aturanJamKerja(tanggal: string): Promise<AturanJamKerja | null> {
    const baris = await this.rpc<Record<string, unknown>[]>("aturan_jam_kerja", { p_tanggal: tanggal });
    const pertama = baris[0];
    if (!pertama) return null;
    return {
      hariKerja: Boolean(pertama.hari_kerja),
      jamMasuk: (pertama.jam_masuk as string | null)?.slice(0, 5) ?? null,
      jamPulang: (pertama.jam_pulang as string | null)?.slice(0, 5) ?? null,
      toleransiMenit: Number(pertama.toleransi_menit ?? 0),
      batasTerlambat: (pertama.batas_terlambat as string | null)?.slice(0, 5) ?? null,
      namaPeriode: (pertama.nama_periode as string | null) ?? null,
    };
  }

  async hariKerjaEfektif(tanggal: string): Promise<boolean> {
    return this.rpc<boolean>("hari_kerja_efektif", { p_tanggal: tanggal });
  }

  async statusMasuk(tanggal: string, jam: string): Promise<"Hadir" | "Terlambat" | null> {
    return this.rpc<"Hadir" | "Terlambat" | null>("status_masuk", { p_tanggal: tanggal, p_jam: `${jam}:00` });
  }

  async namaHariLibur(tanggal: string): Promise<string | null> {
    const { data, error } = await this.supabase
      .from("hari_libur")
      .select("nama")
      .eq("tanggal", tanggal)
      .maybeSingle();
    if (error) throw pesanSupabase(error);
    return (data as { nama: string } | null)?.nama ?? null;
  }

  async tutupHari(tanggal: string, oleh?: string): Promise<number> {
    return this.rpc<number>("tutup_hari", { p_tanggal: tanggal, p_sumber: "manual", p_oleh: oleh ?? null });
  }

  // ===== Laporan (fungsi DB = satu definisi dengan Dashboard dan ekspor) =====

  async tanggalFinal(): Promise<string> {
    return this.rpc<string>("tanggal_final", {});
  }

  async rekapPegawai(dari: string, sampai: string, jabatan?: string[], pegawaiId?: string, termasukNonaktif = false): Promise<Record<string, unknown>[]> {
    return (await this.rpc<Record<string, unknown>[]>("rekap_pegawai", {
      p_dari: dari, p_sampai: sampai, p_jabatan: jabatan ?? null, p_pegawai_id: pegawaiId ?? null, p_termasuk_nonaktif: termasukNonaktif,
    })) ?? [];
  }

  async rekapHarian(dari: string, sampai: string, jabatan?: string[]): Promise<Record<string, unknown>[]> {
    return (await this.rpc<Record<string, unknown>[]>("rekap_harian", { p_dari: dari, p_sampai: sampai, p_jabatan: jabatan ?? null })) ?? [];
  }

  async rekapMatriks(tahun: number, bulan: number, jabatan?: string[]): Promise<Record<string, unknown>[]> {
    return (await this.rpc<Record<string, unknown>[]>("rekap_matriks_bulanan", { p_tahun: tahun, p_bulan: bulan, p_jabatan: jabatan ?? null })) ?? [];
  }

  async rekapTahunan(tahun: number, jabatan?: string[]): Promise<Record<string, unknown>[]> {
    return (await this.rpc<Record<string, unknown>[]>("rekap_tahunan", { p_tahun: tahun, p_jabatan: jabatan ?? null })) ?? [];
  }

  async rekapDetail(pegawaiId: string, dari: string, sampai: string): Promise<Record<string, unknown>[]> {
    return (await this.rpc<Record<string, unknown>[]>("rekap_detail_pegawai", { p_pegawai_id: pegawaiId, p_dari: dari, p_sampai: sampai })) ?? [];
  }
}
