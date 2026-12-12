import test from "node:test";
import assert from "node:assert/strict";
import { SEMUA_PERAN, peranBoleh, peranDiizinkan, pastikanAkses, KesalahanOtorisasi, type SumberDaya } from "../src/lib/auth/matriks.ts";

const HALAMAN: SumberDaya[] = ["halaman:dashboard", "halaman:rekap", "halaman:pegawai", "halaman:pengguna", "halaman:log", "halaman:profil"];
const API: SumberDaya[] = ["api:absensi:baca", "api:absensi:tulis", "api:pegawai:kelola", "api:rekap:baca", "api:pengguna:kelola", "api:log:baca"];

// Matriks ekspektasi yang ditulis terpisah dari implementasi (uji independen).
const HARAPAN: Record<SumberDaya, string[]> = {
  "halaman:dashboard": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "halaman:rekap": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "halaman:pegawai": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "halaman:pengguna": ["ADMIN"],
  "halaman:log": ["ADMIN"],
  "halaman:profil": ["ADMIN", "OPERATOR", "PIMPINAN", "PEGAWAI"],
  "api:absensi:baca": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "api:absensi:tulis": ["ADMIN", "OPERATOR"],
  "api:pegawai:kelola": ["ADMIN", "OPERATOR"],
  "api:rekap:baca": ["ADMIN", "OPERATOR", "PIMPINAN"],
  "api:pengguna:kelola": ["ADMIN"],
  "api:log:baca": ["ADMIN"],
};

test("setiap peran x setiap sumber daya sesuai matriks", () => {
  for (const sumber of [...HALAMAN, ...API]) {
    for (const peran of SEMUA_PERAN) {
      const harusBoleh = HARAPAN[sumber].includes(peran);
      assert.equal(peranBoleh(peran, sumber), harusBoleh, `${peran} vs ${sumber}`);
    }
  }
});

test("PIMPINAN tidak boleh menulis apa pun", () => {
  const tulis: SumberDaya[] = ["api:absensi:tulis", "api:pegawai:kelola", "api:pengguna:kelola"];
  for (const sumber of tulis) {
    assert.equal(peranBoleh("PIMPINAN", sumber), false, sumber);
    assert.throws(() => pastikanAkses("PIMPINAN", sumber), (e) => e instanceof KesalahanOtorisasi && e.status === 403);
  }
});

test("PEGAWAI hanya boleh /profil", () => {
  for (const sumber of [...HALAMAN, ...API]) {
    const boleh = sumber === "halaman:profil";
    assert.equal(peranBoleh("PEGAWAI", sumber), boleh, sumber);
  }
});

test("ADMIN boleh semua", () => {
  for (const sumber of [...HALAMAN, ...API]) assert.equal(peranBoleh("ADMIN", sumber), true, sumber);
});

test("guard melempar 403 dan pesan Indonesia", () => {
  try {
    pastikanAkses("PIMPINAN", "api:absensi:tulis");
    assert.fail("seharusnya melempar");
  } catch (error) {
    assert.ok(error instanceof KesalahanOtorisasi);
    assert.equal(error.status, 403);
    assert.match(error.message, /izin/);
  }
});

test("peranDiizinkan tidak pernah kosong dan tidak memuat peran tak dikenal", () => {
  for (const sumber of [...HALAMAN, ...API]) {
    const daftar = peranDiizinkan(sumber);
    assert.ok(daftar.length > 0);
    for (const peran of daftar) assert.ok((SEMUA_PERAN as readonly string[]).includes(peran));
  }
});
