import AttendancePage from "@/components/AttendancePage";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function RekapPage() {
  const pengguna = await guardHalaman("halaman:rekap");
  if (!pengguna) return <AksesDitolak keterangan="Halaman rekap hanya untuk Administrator, Operator, dan Pimpinan." />;
  return <AttendancePage mode="rekap" />;
}
