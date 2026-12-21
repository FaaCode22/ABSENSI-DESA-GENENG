"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const id = error.digest ?? "TIDAK-DIKETAHUI";
  return <html lang="id"><body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
    <main style={{ textAlign: "center", maxWidth: "440px", padding: "24px" }}>
      <h1 style={{ fontSize: "22px" }}>Aplikasi gagal dimuat</h1>
      <p>Terjadi kesalahan serius. Muat ulang halaman; bila berulang, hubungi administrator.</p>
      <p style={{ fontSize: "13px", opacity: 0.7 }}>ID kejadian: {id}</p>
      <button type="button" onClick={reset} style={{ padding: "10px 18px", border: 0, borderRadius: "8px", background: "#178548", color: "#fff", cursor: "pointer" }}>Muat ulang</button>
    </main>
  </body></html>;
}
