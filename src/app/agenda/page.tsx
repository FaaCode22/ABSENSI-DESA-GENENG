import HalamanAgenda from "@/components/HalamanAgenda";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function AgendaPage() {
  const pengguna = await guardHalaman("halaman:agenda");
  if (!pengguna) return <AksesDitolak keterangan="Halaman agenda tidak tersedia untuk peran Anda." />;
  return <HalamanAgenda peran={pengguna.peran} />;
}
