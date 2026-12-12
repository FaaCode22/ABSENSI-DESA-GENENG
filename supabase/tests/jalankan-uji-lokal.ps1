param(
  [string]$Psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe",
  [string]$Server = "127.0.0.1",
  [int]$Port = 5433,
  [string]$User = "postgres",
  [string]$Database = "absensi_uji"
)

$ErrorActionPreference = "Continue"
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$env:PGPASSWORD = ""

function Invoke-Sql([string]$file, [string]$database) {
  Write-Host "== $file -> $database" -ForegroundColor Cyan
  & $Psql -U $User -h $Server -p $Port -d $database -v ON_ERROR_STOP=1 -q -f $file 2>&1 | ForEach-Object { "$_" }
  if ($LASTEXITCODE -ne 0) { throw "Gagal menjalankan $file" }
}

& $Psql -U $User -h $Server -p $Port -d postgres -v ON_ERROR_STOP=1 -q -c "drop database if exists $Database" 2>&1 | Out-Null
& $Psql -U $User -h $Server -p $Port -d postgres -v ON_ERROR_STOP=1 -q -c "create database $Database" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Gagal menyiapkan database $Database" }

Invoke-Sql (Join-Path $root "supabase\tests\000_persiapan_lokal.sql") $Database

Get-ChildItem (Join-Path $root "supabase\migrations") -Filter *.sql | Sort-Object Name | ForEach-Object {
  Invoke-Sql $_.FullName $Database
}

Invoke-Sql (Join-Path $root "supabase\seed.sql") $Database

Get-ChildItem (Join-Path $root "supabase\tests") -Filter "*.sql" | Where-Object { $_.Name -ne "000_persiapan_lokal.sql" } | Sort-Object Name | ForEach-Object {
  Invoke-Sql $_.FullName $Database
}

Write-Host "Semua migrasi dan pengujian database lulus." -ForegroundColor Green
