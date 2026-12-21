import HalamanIzin from "@/components/HalamanIzin";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function IzinPage() {
  const pengguna = await guardHalaman("halaman:izin");
  if (!pengguna) return <AksesDitolak keterangan="Halaman izin tidak tersedia untuk peran Anda." />;
  return <HalamanIzin peran={pengguna.peran} />;
}
