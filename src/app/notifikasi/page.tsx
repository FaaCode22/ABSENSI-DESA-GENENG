import HalamanNotifikasi from "@/components/HalamanNotifikasi";
import { redirect } from "next/navigation";
import { guardHalaman } from "@/lib/auth/pengguna";

export default async function NotifikasiPage() {
  const pengguna = await guardHalaman("halaman:profil");
  if (!pengguna) redirect("/login");
  return <HalamanNotifikasi />;
}
