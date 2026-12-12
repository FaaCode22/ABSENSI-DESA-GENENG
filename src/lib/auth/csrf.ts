import "server-only";
import { headers } from "next/headers";
import type { NextRequest } from "next/server";

// Proteksi CSRF: untuk permintaan yang mengubah data dan memakai cookie sesi,
// header Origin (bila ada) harus cocok dengan Host, dan Sec-Fetch-Site tidak boleh lintas situs.
export async function pastikanAsalSah(request?: NextRequest): Promise<void> {
  const h = request ? request.headers : await headers();
  const host = h.get("host");
  const origin = h.get("origin");
  const situs = h.get("sec-fetch-site");
  if (situs === "cross-site") throw new Error("Permintaan lintas situs ditolak.");
  if (origin) {
    let originHost = "";
    try { originHost = new URL(origin).host; } catch { throw new Error("Asal permintaan tidak valid."); }
    if (!host || originHost !== host) throw new Error("Asal permintaan tidak cocok.");
  }
}
