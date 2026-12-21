import { redirect } from "next/navigation";
import LayarQr from "@/components/LayarQr";
import { guardHalaman } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { jamSekarangWIB } from "@/lib/waktu";

export const dynamic = "force-dynamic";

export default async function LayarQrPage() {
  const pengguna = await guardHalaman("halaman:layar-qr");
  if (!pengguna) redirect("/");
  const { data } = await buatKlienSupabaseService().from("pengaturan").select("nama_desa").eq("id", 1).maybeSingle();
  return <LayarQr namaDesa={data?.nama_desa ?? "Geneng"} jamAwal={jamSekarangWIB()} />;
}
