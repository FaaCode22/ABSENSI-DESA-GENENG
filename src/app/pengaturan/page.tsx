import HalamanPengaturan from "@/components/HalamanPengaturan";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function PengaturanPage() {
  const pengguna = await guardHalaman("halaman:pengaturan");
  if (!pengguna) return <AksesDitolak keterangan="Halaman pengaturan hanya untuk Administrator, Operator, dan Pimpinan." />;
  return <HalamanPengaturan peran={pengguna.peran} />;
}
