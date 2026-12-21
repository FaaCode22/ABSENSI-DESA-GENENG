import "server-only";
import { buatKlienSupabaseService } from "@/lib/supabase/service";

export interface IdentitasLaporan {
  namaDesa: string;
  kecamatan: string;
  kabupaten: string;
  alamat: string;
  telepon: string;
  email: string;
  tempatTtd: string;
  kades: { nama: string; nipd: string } | null;
  sekdes: { nama: string; nipd: string } | null;
  dari: string;
  sampai: string;
  tanggalFinal: string;
  dicetakOleh: string;
  waktuCetak: string;
}

// Satu sumber identitas laporan untuk PDF: pengaturan desa + penandatangan.
export async function ambilIdentitasLaporan(dicetakOleh: string, dari: string, sampai: string, waktuCetak: string, tanggalFinal: string): Promise<IdentitasLaporan> {
  const supabase = buatKlienSupabaseService();
  const { data: s } = await supabase.from("pengaturan")
    .select("nama_desa,kecamatan,kabupaten,alamat,telepon,email,tempat_ttd,kades_pegawai_id,sekdes_pegawai_id")
    .eq("id", 1).maybeSingle();
  const [{ data: kades }, { data: sekdes }, { data: pegawaiJabatan }] = await Promise.all([
    s?.kades_pegawai_id ? supabase.from("pegawai_desa").select("nama,nipd,jabatan").eq("id", s.kades_pegawai_id).maybeSingle() : Promise.resolve({ data: null }),
    s?.sekdes_pegawai_id ? supabase.from("pegawai_desa").select("nama,nipd,jabatan").eq("id", s.sekdes_pegawai_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("pegawai_desa").select("nama,nipd,jabatan").eq("aktif", true).in("jabatan", ["Kepala Desa", "Sekretaris Desa"]),
  ]);
  const cariJabatan = (jabatan: string) => (pegawaiJabatan ?? []).filter((p) => p.jabatan === jabatan);
  const kadesFinal = kades ?? (cariJabatan("Kepala Desa").length === 1 ? cariJabatan("Kepala Desa")[0] : null);
  const sekdesFinal = sekdes ?? (cariJabatan("Sekretaris Desa").length === 1 ? cariJabatan("Sekretaris Desa")[0] : null);
  return {
    namaDesa: s?.nama_desa ?? "Geneng",
    kecamatan: s?.kecamatan ?? "",
    kabupaten: s?.kabupaten ?? "",
    alamat: s?.alamat ?? "",
    telepon: s?.telepon ?? "",
    email: s?.email ?? "",
    tempatTtd: s?.tempat_ttd || (s?.nama_desa ?? "Geneng"),
    kades: kadesFinal ? { nama: kadesFinal.nama, nipd: kadesFinal.nipd } : null,
    sekdes: sekdesFinal ? { nama: sekdesFinal.nama, nipd: sekdesFinal.nipd } : null,
    dari, sampai, tanggalFinal, dicetakOleh, waktuCetak,
  };
}
