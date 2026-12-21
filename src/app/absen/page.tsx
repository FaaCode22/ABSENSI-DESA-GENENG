import { redirect } from "next/navigation";
import HalamanAbsen from "@/components/HalamanAbsen";
import { guardHalaman } from "@/lib/auth/pengguna";

export const dynamic = "force-dynamic";

export default async function AbsenPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const pengguna = await guardHalaman("halaman:absen");
  if (!pengguna) redirect("/");
  // Bila wajib ganti password, guardHalaman sudah mengalihkan ke /profil.
  const { t } = await searchParams;
  return <HalamanAbsen tokenAwal={typeof t === "string" ? t : ""} />;
}
