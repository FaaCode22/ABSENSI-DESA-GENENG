import type { Metadata } from "next";
import AppShell from "@/components/AppShell";
import { ambilPengguna } from "@/lib/auth/pengguna";
import type { PenggunaSesi } from "@/lib/auth/sesi-ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sistem Informasi Kehadiran Perangkat Desa",
  description: "Pencatatan kehadiran harian dan agenda dinas luar perangkat desa.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const pengguna = await ambilPengguna();
  const sesi: PenggunaSesi | null = pengguna
    ? { userId: pengguna.userId, username: pengguna.username, nama: pengguna.nama, peran: pengguna.peran, pegawaiId: pengguna.pegawaiId, wajibGantiPassword: pengguna.wajibGantiPassword }
    : null;
  return <html lang="id" data-scroll-behavior="smooth"><body><AppShell pengguna={sesi}>{children}</AppShell></body></html>;
}
