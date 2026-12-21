import { NextRequest, NextResponse } from "next/server";
import { wajibAkses, KesalahanOtorisasi } from "@/lib/auth/pengguna";
import { buatKlienSupabaseService } from "@/lib/supabase/service";
import { catatAktivitas } from "@/lib/log/aktivitas";
import { pastikanAsalSah } from "@/lib/auth/csrf";
import { buatNotifikasi } from "@/lib/notifikasi/buat";

export const runtime = "nodejs";

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

function gagal(error: unknown): NextResponse {
  if (error instanceof KesalahanOtorisasi) return NextResponse.json({ error: error.message }, { status: error.status });
  const pesan = error instanceof Error ? error.message : "Permintaan tidak dapat diproses.";
  return NextResponse.json({ error: pesan }, { status: /tidak ditemukan|dibatalkan/i.test(pesan) ? 409 : 422 });
}

export async function GET() {
  try {
    await wajibAkses("halaman:agenda");
    const service = buatKlienSupabaseService();
    const { data, error } = await service.from("agenda_dinas_luar")
      .select("id,judul,tujuan,nomor_surat_tugas,keterangan,tanggal_mulai,tanggal_selesai,status,created_at,agenda_peserta(pegawai_id,pegawai_desa(nama,nipd))")
      .order("tanggal_mulai", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    const { data: pegawai } = await service.from("pegawai_desa").select("id,nama").eq("aktif", true).order("nama");
    return NextResponse.json({ data: data ?? [], pegawai: pegawai ?? [] });
  } catch (error) {
    return gagal(error);
  }
}

// POST /api/agenda { aksi: "buat" | "batalkan", ... }
export async function POST(request: NextRequest) {
  try {
    await pastikanAsalSah(request);
    const pengguna = await wajibAkses("halaman:agenda");
    if (pengguna.peran !== "ADMIN" && pengguna.peran !== "OPERATOR") throw new KesalahanOtorisasi(403, "Hanya Administrator atau Operator yang dapat mengubah agenda.");
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body.aksi !== "string") throw new Error("Permintaan tidak valid.");
    const service = buatKlienSupabaseService();

    if (body.aksi === "buat") {
      const mulai = typeof body.mulai === "string" ? body.mulai : "";
      const selesai = typeof body.selesai === "string" ? body.selesai : "";
      if (!POLA_TANGGAL.test(mulai) || !POLA_TANGGAL.test(selesai)) throw new Error("Tanggal agenda tidak valid.");
      const peserta = Array.isArray(body.peserta) ? (body.peserta as unknown[]).filter((x): x is string => typeof x === "string") : [];
      const { data, error } = await service.rpc("buat_agenda", {
        p_judul: typeof body.judul === "string" ? body.judul : "",
        p_tujuan: typeof body.tujuan === "string" ? body.tujuan : "",
        p_nomor_surat: typeof body.nomorSurat === "string" ? body.nomorSurat : "",
        p_keterangan: typeof body.keterangan === "string" ? body.keterangan : "",
        p_mulai: mulai,
        p_selesai: selesai,
        p_peserta: peserta,
        p_oleh: pengguna.userId,
      });
      if (error) throw new Error(error.message);
      await catatAktivitas({ aksi: "AGENDA_DIBUAT", entitas: "agenda_dinas_luar", entitasId: (data as { id?: string } | null)?.id, nilaiBaru: { judul: body.judul, mulai, selesai, peserta: peserta.length } }, pengguna);
      // Beri tahu peserta yang punya akun.
      if (peserta.length) {
        const { data: profilPeserta } = await service.from("profil").select("id").in("pegawai_id", peserta).eq("aktif", true);
        await Promise.all((profilPeserta ?? []).map((p) => buatNotifikasi({ penerimaId: p.id, jenis: "agenda-baru", judul: "Agenda Dinas Luar", isi: `Anda masuk agenda "${typeof body.judul === "string" ? body.judul : "Dinas Luar"}" (${mulai} s.d. ${selesai}).`, tautan: "/agenda" })));
      }
      return NextResponse.json({ data }, { status: 201 });
    }

    if (body.aksi === "batalkan") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!id) throw new Error("ID agenda wajib diisi.");
      const { error } = await service.rpc("batalkan_agenda", { p_id: id, p_oleh: pengguna.userId });
      if (error) throw new Error(error.message);
      await catatAktivitas({ aksi: "AGENDA_DIBATALKAN", entitas: "agenda_dinas_luar", entitasId: id }, pengguna);
      return NextResponse.json({ ok: true });
    }

    throw new Error("Aksi tidak dikenal.");
  } catch (error) {
    return gagal(error);
  }
}
