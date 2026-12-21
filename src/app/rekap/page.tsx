import { Suspense } from "react";
import HalamanRekap from "@/components/HalamanRekap";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function RekapPage() {
  const pengguna = await guardHalaman("halaman:rekap");
  if (!pengguna) return <AksesDitolak keterangan="Halaman rekap hanya untuk Administrator, Operator, dan Pimpinan." />;
  return <Suspense fallback={<p style={{ padding: "24px" }}>Memuat rekap...</p>}><HalamanRekap /></Suspense>;
}
