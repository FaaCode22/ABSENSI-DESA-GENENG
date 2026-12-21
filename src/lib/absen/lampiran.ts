import { randomUUID } from "node:crypto";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { mimeDariBuffer, EKSTENSI_MIME } from "@/lib/absen/berkas";

const BUKA_AKSES = ["ADMIN", "OPERATOR"];

export interface LampiranMeta { id: string; path: string; nama_asli: string; mime: string; ukuran: number; pengajuan_id: string | null; agenda_id: string | null }

// Simpan lampiran via server. Kembalikan baris lampiran atau error.
export async function simpanLampiran(opts: {
  buffer: Buffer;
  namaAsli: string;
  pengajuanId: string | null;
  agendaId: string | null;
  diunggahOleh: string;
}): Promise<LampiranMeta> {
  const mime = mimeDariBuffer(opts.buffer);
  if (!mime) throw new Error("Jenis berkas tidak didukung. Gunakan PDF, JPG, atau PNG.");
  if (opts.buffer.length > 4 * 1024 * 1024) throw new Error("Ukuran berkas maksimal 4 MB.");
  if (!opts.pengajuanId && !opts.agendaId) throw new Error("Lampiran harus terhubung ke pengajuan atau agenda.");

  const folder = opts.pengajuanId ? `pengajuan/${opts.pengajuanId}` : `agenda/${opts.agendaId}`;
  const path = `${folder}/${randomUUID()}.${EKSTENSI_MIME[mime]}`;

  const supabase = buatKlienSupabaseService();
  const { error: unggahError } = await supabase.storage.from("lampiran").upload(path, opts.buffer, {
    contentType: mime,
    upsert: false,
  });
  if (unggahError) throw new Error(`Berkas gagal diunggah: ${unggahError.message}`);

  const { data, error } = await supabase.from("lampiran").insert({
    pengajuan_id: opts.pengajuanId,
    agenda_id: opts.agendaId,
    path,
    nama_asli: opts.namaAsli.slice(0, 255),
    mime,
    ukuran: opts.buffer.length,
    diunggah_oleh: opts.diunggahOleh,
  }).select("*").single();
  if (error) {
    // Bersihkan berkas agar tidak yatim.
    try { await supabase.storage.from("lampiran").remove([path]); } catch { /* abaikan */ }
    throw new Error(`Lampiran gagal dicatat: ${error.message}`);
  }
  return data as LampiranMeta;
}

// Unduh lewat signed URL pendek setelah cek hak akses.
export async function buatUrlUnduh(lampiranId: string, peran: string): Promise<{ url: string; nama: string; mime: string }> {
  const supabase = buatKlienSupabaseService();
  const { data: lampiran, error } = await supabase.from("lampiran").select("id,path,nama_asli,mime,pengajuan_id,agenda_id").eq("id", lampiranId).maybeSingle();
  if (error || !lampiran) throw new Error("Lampiran tidak ditemukan.");
  // Data kesehatan (lampiran pengajuan) hanya untuk pemilik + ADMIN/OPERATOR.
  if (lampiran.pengajuan_id && !BUKA_AKSES.includes(peran)) {
    throw new Error("Anda tidak memiliki izin untuk mengunduh lampiran ini.");
  }
  const { data: url } = await supabase.storage.from("lampiran").createSignedUrl(lampiran.path, 60);
  if (!url) throw new Error("URL unduh tidak dapat dibuat.");
  return { url: url.signedUrl, nama: lampiran.nama_asli, mime: lampiran.mime };
}
