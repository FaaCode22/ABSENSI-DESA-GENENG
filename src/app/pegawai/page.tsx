import AttendancePage from "@/components/AttendancePage";
import AksesDitolak from "@/components/AksesDitolak";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function PegawaiPage() {
  const pengguna = await guardHalaman("halaman:pegawai");
  if (!pengguna) return <AksesDitolak keterangan="Halaman daftar pegawai hanya untuk Administrator, Operator, dan Pimpinan." />;
  return <AttendancePage mode="pegawai" />;
}
