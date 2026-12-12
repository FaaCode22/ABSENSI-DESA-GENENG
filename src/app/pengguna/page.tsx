import HalamanPengguna from "@/components/HalamanPengguna";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function PenggunaPage() {
  const pengguna = await guardHalaman("halaman:pengguna");
  if (!pengguna) return <AksesDitolak keterangan="Halaman kelola pengguna hanya untuk Administrator." />;
  return <HalamanPengguna />;
}
