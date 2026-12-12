import Dashboard from "@/components/Dashboard";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function Home() {
  const pengguna = await guardHalaman("halaman:dashboard");
  if (!pengguna) return <AksesDitolak keterangan="Halaman dashboard hanya untuk Administrator, Operator, dan Pimpinan." />;
  return <Dashboard />;
}
