import "server-only";
import { buatKlienSupabaseService } from "@/lib/supabase/service";

export interface DataNotifikasi {
  penerimaId?: string;
  peran?: ("ADMIN" | "OPERATOR" | "PIMPINAN" | "PEGAWAI")[];
  jenis: string;
  judul: string;
  isi: string;
  tautan?: string | null;
  kunciDedup?: string | null;
}

// Buat notifikasi dalam aplikasi. Kegagalan dicatat di log server dan TIDAK
// menggagalkan aksi utama pemanggilnya.
export async function buatNotifikasi(data: DataNotifikasi): Promise<void> {
  try {
    const supabase = buatKlienSupabaseService();
    let penerima: string[] = data.penerimaId ? [data.penerimaId] : [];
    if (data.peran?.length) {
      const { data: profil } = await supabase.from("profil").select("id,peran").eq("aktif", true).in("peran", data.peran);
      penerima = [...new Set([...penerima, ...(profil ?? []).map((p) => p.id)])];
    }
    if (!penerima.length) return;
    const { error } = await supabase.from("notifikasi").insert(penerima.map((id) => ({
      penerima_id: id,
      jenis: data.jenis,
      judul: data.judul,
      isi: data.isi,
      tautan: data.tautan ?? null,
      kunci_dedup: data.kunciDedup ?? null,
    })));
    if (error && error.code !== "23505") console.error(`[notifikasi] gagal ${data.jenis}: ${error.message}`);
  } catch (cause) {
    console.error(`[notifikasi] gagal ${data.jenis}:`, cause instanceof Error ? cause.message : cause);
  }
}
