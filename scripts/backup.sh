#!/usr/bin/env bash
# Cadangan manual database Supabase.
# Butuh: SUPABASE_DB_URL (Dashboard > Database > Connection string > URI) dan pg_dump.
# Opsional: CADANGAN_ENKRIPSI=1 untuk mengenkripsi hasil dengan gpg.
set -euo pipefail

: "${SUPABASE_DB_URL:?SUPABASE_DB_URL wajib diisi (connection string Postgres Supabase)}"

folder="${1:-cadangan}"
tanggal="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$folder"
berkas="$folder/absensi-$tanggal.sql.gz"

echo "Mencadangkan database ke $berkas ..."
pg_dump --no-owner --no-privileges "$SUPABASE_DB_URL" | gzip > "$berkas"

if [[ "${CADANGAN_ENKRIPSI:-0}" == "1" ]]; then
  gpg --symmetric --cipher-algo AES256 "$berkas"
  rm -f "$berkas"
  berkas="$berkas.gpg"
fi

echo "Selesai: $berkas ($(du -h "$berkas" | cut -f1))"
echo "Pulihkan dengan: gunzip -c <berkas> | psql \"\$SUPABASE_DB_URL\""
