import HalamanLog from "@/components/HalamanLog";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function LogPage() {
  const pengguna = await guardHalaman("halaman:log");
  if (!pengguna) return <AksesDitolak keterangan="Halaman log aktivitas hanya untuk Administrator." />;
  return <HalamanLog />;
}
