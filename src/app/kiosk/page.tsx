import { redirect } from "next/navigation";
import HalamanKiosk from "@/components/HalamanKiosk";
import { guardHalaman } from "@/lib/auth/pengguna";
import { ambilPengaturanAbsen } from "@/lib/absen/aturan";

export const dynamic = "force-dynamic";

export default async function KioskPage() {
  const pengguna = await guardHalaman("halaman:kiosk");
  if (!pengguna) redirect("/");
  const pengaturan = await ambilPengaturanAbsen();
  return <HalamanKiosk aktif={pengaturan.kioskAktif} />;
}
