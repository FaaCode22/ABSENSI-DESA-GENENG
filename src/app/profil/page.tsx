import FormGantiPassword from "@/components/FormGantiPassword";
import FormNotifikasi from "@/components/FormNotifikasi";
import { ambilPengguna, guardHalaman } from "@/lib/auth/pengguna";
import { LABEL_PERAN } from "@/lib/auth/matriks";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ProfilPage() {
  const pengguna = await guardHalaman("halaman:profil");
  if (!pengguna) redirect("/");
  const wajib = pengguna.wajibGantiPassword;
  return <div className="records-page">
    <section className="page-intro"><div className="page-intro-copy"><p className="section-kicker">AKUN SAYA</p><h2>Profil</h2><p>Informasi akun dan keamanan sesi Anda.</p></div></section>
    <section className="surface" aria-labelledby="judul-info-profil">
      <div className="section-heading"><div><p className="section-kicker">IDENTITAS</p><h2 id="judul-info-profil">Informasi Akun</h2></div></div>
      <dl className="profil-info">
        <div><dt>Nama</dt><dd>{pengguna.nama}</dd></div>
        <div><dt>Nama pengguna</dt><dd>{pengguna.username}</dd></div>
        <div><dt>Peran</dt><dd>{LABEL_PERAN[pengguna.peran]}</dd></div>
      </dl>
      {pengguna.peran === "PEGAWAI" && <div className="notice" role="status">Anda dapat melakukan absen mandiri di halaman <a href="/absen">Absen Saya</a>.</div>}
    </section>
    <FormGantiPassword wajib={wajib} />
    {!wajib && <FormNotifikasi peran={pengguna.peran} />}
  </div>;
}
