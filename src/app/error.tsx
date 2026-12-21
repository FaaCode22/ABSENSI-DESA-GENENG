"use client";

import { useEffect } from "react";

// ID kejadian singkat untuk dicocokkan dengan log server (tanpa data pribadi).
function idKejadian(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const id = error.digest ?? idKejadian();
  useEffect(() => {
    // Tercatat di konsol server/klien; pesan tidak ditampilkan ke pengguna.
    console.error(`[error ${id}]`, error.message);
  }, [error, id]);

  return <div className="records-page" style={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
    <section style={{ textAlign: "center", maxWidth: "440px" }}>
      <p className="section-kicker">TERJADI KESALAHAN</p>
      <h2>Ada yang tidak beres</h2>
      <p>Silakan coba lagi. Bila masih gagal, hubungi administrator dan sebutkan ID kejadian di bawah.</p>
      <p style={{ fontFamily: "var(--mono)", fontSize: "13px" }}>ID kejadian: {id}</p>
      <button type="button" className="checkin-submit" onClick={reset}>Coba lagi</button>
    </section>
  </div>;
}
