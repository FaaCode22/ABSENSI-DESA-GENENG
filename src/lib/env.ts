import "server-only";

// Validasi env saat start. Hanya nama variabel yang dilaporkan, TIDAK PERNAH nilainya.
interface Spesifikasi { nama: string; wajib: boolean; alasan: string }

const SPESIFIKASI: Spesifikasi[] = [
  { nama: "NEXT_PUBLIC_SUPABASE_URL", wajib: true, alasan: "URL project Supabase" },
  { nama: "NEXT_PUBLIC_SUPABASE_ANON_KEY", wajib: true, alasan: "kunci publik untuk klien auth" },
  { nama: "SUPABASE_SERVICE_ROLE_KEY", wajib: true, alasan: "akses data di server" },
  { nama: "QR_SECRET", wajib: false, alasan: "token QR absen mandiri (minimal 32 karakter)" },
  { nama: "CRON_SECRET", wajib: false, alasan: "endpoint cron penutupan/notifikasi" },
  { nama: "APP_URL", wajib: false, alasan: "domain publik untuk tautan QR dan notifikasi" },
  { nama: "SUPABASE_DB_URL", wajib: false, alasan: "cadangan pg_dump (scripts/backup.sh)" },
];

export function periksaEnv(): { hilang: string[]; peringatan: string[] } {
  const hilang: string[] = [];
  const peringatan: string[] = [];
  for (const spek of SPESIFIKASI) {
    const nilai = process.env[spek.nama];
    if (!nilai) {
      if (spek.wajib) hilang.push(spek.nama);
      continue;
    }
    if (spek.nama === "QR_SECRET" && nilai.length < 32) peringatan.push("QR_SECRET kurang dari 32 karakter");
  }
  return { hilang, peringatan };
}

export function pastikanEnvWajib(): void {
  const { hilang } = periksaEnv();
  if (hilang.length) {
    throw new Error(`Konfigurasi server belum lengkap. Variabel wajib belum diisi: ${hilang.join(", ")}.`);
  }
}
