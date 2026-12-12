import type { Peran } from "@/lib/auth/matriks";
import { LABEL_PERAN } from "@/lib/auth/matriks";

export type { Peran } from "@/lib/auth/matriks";

// Data pengguna yang aman dikirim ke komponen klien (tanpa secret).
export interface PenggunaSesi {
  userId: string;
  username: string;
  nama: string;
  peran: Peran;
  pegawaiId: string | null;
  wajibGantiPassword: boolean;
}

export function labelPeran(peran: Peran): string {
  return LABEL_PERAN[peran];
}
