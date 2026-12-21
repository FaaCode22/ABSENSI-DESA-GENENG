// Tipe hasil generate: npm run db:types (sumber: skema Supabase).
// Dibuat ulang setelah migrasi Tahap 2 (profil, log_aktivitas, percobaan_login).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "absensi_harian": {
                  Row: {
                    "akurasi_meter": number | null,"created_at": string,"dibuat_oleh": string | null,"diubah_oleh": string | null,"foto_path": string | null,"id": string,"jam_masuk": string | null,"jam_pulang": string | null,"keterangan": string,"lat": number | null,"lng": number | null,"pegawai_id": string,"status": string,"sumber": string,"tanggal": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "akurasi_meter"?: number | null,"created_at"?: string,"dibuat_oleh"?: string | null,"diubah_oleh"?: string | null,"foto_path"?: string | null,"id"?: string,"jam_masuk"?: string | null,"jam_pulang"?: string | null,"keterangan"?: string,"lat"?: number | null,"lng"?: number | null,"pegawai_id": string,"status": string,"sumber"?: string,"tanggal": string,"updated_at"?: string
                  }
                  Update: {
                    "akurasi_meter"?: number | null,"created_at"?: string,"dibuat_oleh"?: string | null,"diubah_oleh"?: string | null,"foto_path"?: string | null,"id"?: string,"jam_masuk"?: string | null,"jam_pulang"?: string | null,"keterangan"?: string,"lat"?: number | null,"lng"?: number | null,"pegawai_id"?: string,"status"?: string,"sumber"?: string,"tanggal"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "absensi_harian_pegawai_id_fkey"
      columns: ["pegawai_id"]
isOneToOne: false
      referencedRelation: "pegawai_desa"
      referencedColumns: ["id"]
    }
                  ]
                },"log_aktivitas": {
                  Row: {
                    "aksi": string,"entitas": string | null,"entitas_id": string | null,"id": string,"ip": string | null,"nilai_baru": Json | null,"nilai_lama": Json | null,"peran": string | null,"user_agent": string | null,"user_id": string | null,"username": string | null,"waktu": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aksi": string,"entitas"?: string | null,"entitas_id"?: string | null,"id"?: string,"ip"?: string | null,"nilai_baru"?: Json | null,"nilai_lama"?: Json | null,"peran"?: string | null,"user_agent"?: string | null,"user_id"?: string | null,"username"?: string | null,"waktu"?: string
                  }
                  Update: {
                    "aksi"?: string,"entitas"?: string | null,"entitas_id"?: string | null,"id"?: string,"ip"?: string | null,"nilai_baru"?: Json | null,"nilai_lama"?: Json | null,"peran"?: string | null,"user_agent"?: string | null,"user_id"?: string | null,"username"?: string | null,"waktu"?: string
                  }
                  Relationships: [
                    
                  ]
                },"pegawai_desa": {
                  Row: {
                    "aktif": boolean,"created_at": string,"dusun": string | null,"id": string,"jabatan": string,"nama": string,"nipd": string,"pin_diubah_pada": string | null,"pin_hash": string | null,"tanggal_berhenti": string | null,"tanggal_mulai": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aktif"?: boolean,"created_at"?: string,"dusun"?: string | null,"id": string,"jabatan": string,"nama": string,"nipd": string,"pin_diubah_pada"?: string | null,"pin_hash"?: string | null,"tanggal_berhenti"?: string | null,"tanggal_mulai"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "aktif"?: boolean,"created_at"?: string,"dusun"?: string | null,"id"?: string,"jabatan"?: string,"nama"?: string,"nipd"?: string,"pin_diubah_pada"?: string | null,"pin_hash"?: string | null,"tanggal_berhenti"?: string | null,"tanggal_mulai"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"percobaan_login": {
                  Row: {
                    "ip": string,"jumlah_gagal": number,"terkunci_sampai": string | null,"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ip": string,"jumlah_gagal"?: number,"terkunci_sampai"?: string | null,"updated_at"?: string,"username": string
                  }
                  Update: {
                    "ip"?: string,"jumlah_gagal"?: number,"terkunci_sampai"?: string | null,"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profil": {                  Row: {
                    "aktif": boolean,"created_at": string,"email_notifikasi": string | null,"id": string,"nama": string,"no_whatsapp": string | null,"notif_eksternal_pengajuan": boolean,"notif_eksternal_pengingat": boolean,"pegawai_id": string | null,"peran": string,"terima_ringkasan": boolean,"updated_at": string,"username": string,"wajib_ganti_password": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "aktif"?: boolean,"created_at"?: string,"email_notifikasi"?: string | null,"id": string,"nama": string,"no_whatsapp"?: string | null,"notif_eksternal_pengajuan"?: boolean,"notif_eksternal_pengingat"?: boolean,"pegawai_id"?: string | null,"peran": string,"terima_ringkasan"?: boolean,"updated_at"?: string,"username": string,"wajib_ganti_password"?: boolean
                  }
                  Update: {
                    "aktif"?: boolean,"created_at"?: string,"email_notifikasi"?: string | null,"id"?: string,"nama"?: string,"no_whatsapp"?: string | null,"notif_eksternal_pengajuan"?: boolean,"notif_eksternal_pengingat"?: boolean,"pegawai_id"?: string | null,"peran"?: string,"terima_ringkasan"?: boolean,"updated_at"?: string,"username"?: string,"wajib_ganti_password"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "profil_pegawai_id_fkey"
      columns: ["pegawai_id"]
isOneToOne: true
      referencedRelation: "pegawai_desa"
      referencedColumns: ["id"]
    }
                  ]
                },"pengaturan": {
                  Row: {
                    "absen_mandiri_aktif": boolean,"akurasi_maks_meter": number,"alamat": string,"dinas_luar_dihitung_hadir": boolean,"email": string,"geofence_wajib": boolean,"id": number,"jam_pengingat_masuk": string | null,"jam_pengingat_pulang": string | null,"jam_ringkasan": string | null,"jam_tutup": string,"kabupaten": string,"kades_pegawai_id": string | null,"kecamatan": string,"kiosk_aktif": boolean,"lokasi_lat": number | null,"lokasi_lng": number | null,"nama_desa": string,"penutupan_aktif": boolean,"penutupan_mulai_tanggal": string | null,"provinsi": string,"qr_interval_detik": number,"qr_wajib": boolean,"radius_meter": number,"retensi_lokasi_bulan": number,"saluran_email_aktif": boolean,"saluran_whatsapp_aktif": boolean,"sekdes_pegawai_id": string | null,"telepon": string,"tempat_ttd": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "absen_mandiri_aktif"?: boolean,"akurasi_maks_meter"?: number,"alamat"?: string,"dinas_luar_dihitung_hadir"?: boolean,"email"?: string,"geofence_wajib"?: boolean,"id"?: number,"jam_pengingat_masuk"?: string | null,"jam_pengingat_pulang"?: string | null,"jam_ringkasan"?: string | null,"jam_tutup"?: string,"kabupaten"?: string,"kades_pegawai_id"?: string | null,"kecamatan"?: string,"kiosk_aktif"?: boolean,"lokasi_lat"?: number | null,"lokasi_lng"?: number | null,"nama_desa"?: string,"penutupan_aktif"?: boolean,"penutupan_mulai_tanggal"?: string | null,"provinsi"?: string,"qr_interval_detik"?: number,"qr_wajib"?: boolean,"radius_meter"?: number,"retensi_lokasi_bulan"?: number,"saluran_email_aktif"?: boolean,"saluran_whatsapp_aktif"?: boolean,"sekdes_pegawai_id"?: string | null,"telepon"?: string,"tempat_ttd"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "absen_mandiri_aktif"?: boolean,"akurasi_maks_meter"?: number,"alamat"?: string,"dinas_luar_dihitung_hadir"?: boolean,"email"?: string,"geofence_wajib"?: boolean,"id"?: number,"jam_pengingat_masuk"?: string | null,"jam_pengingat_pulang"?: string | null,"jam_ringkasan"?: string | null,"jam_tutup"?: string,"kabupaten"?: string,"kades_pegawai_id"?: string | null,"kecamatan"?: string,"kiosk_aktif"?: boolean,"lokasi_lat"?: number | null,"lokasi_lng"?: number | null,"nama_desa"?: string,"penutupan_aktif"?: boolean,"penutupan_mulai_tanggal"?: string | null,"provinsi"?: string,"qr_interval_detik"?: number,"qr_wajib"?: boolean,"radius_meter"?: number,"retensi_lokasi_bulan"?: number,"saluran_email_aktif"?: boolean,"saluran_whatsapp_aktif"?: boolean,"sekdes_pegawai_id"?: string | null,"telepon"?: string,"tempat_ttd"?: string | null,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"periode_jam_kerja": {
                  Row: {
                    "created_at": string,"id": string,"jenis": string,"mulai": string,"nama": string,"selesai": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"jenis": string,"mulai": string,"nama": string,"selesai"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"jenis"?: string,"mulai"?: string,"nama"?: string,"selesai"?: string | null,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"jam_kerja_hari": {
                  Row: {
                    "hari": number,"hari_kerja": boolean,"jam_masuk": string | null,"jam_pulang": string | null,"periode_id": string,"toleransi_menit": number
                  }
                  ComputedFields: never
                  Insert: {
                    "hari": number,"hari_kerja"?: boolean,"jam_masuk"?: string | null,"jam_pulang"?: string | null,"periode_id": string,"toleransi_menit"?: number
                  }
                  Update: {
                    "hari"?: number,"hari_kerja"?: boolean,"jam_masuk"?: string | null,"jam_pulang"?: string | null,"periode_id"?: string,"toleransi_menit"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "jam_kerja_hari_periode_id_fkey"
      columns: ["periode_id"]
isOneToOne: false
      referencedRelation: "periode_jam_kerja"
      referencedColumns: ["id"]
    }
                  ]
                },"hari_libur": {
                  Row: {
                    "created_at": string,"dibuat_oleh": string | null,"id": string,"jenis": string,"keterangan": string,"nama": string,"sumber": string,"tanggal": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dibuat_oleh"?: string | null,"id"?: string,"jenis": string,"keterangan"?: string,"nama": string,"sumber"?: string,"tanggal": string
                  }
                  Update: {
                    "created_at"?: string,"dibuat_oleh"?: string | null,"id"?: string,"jenis"?: string,"keterangan"?: string,"nama"?: string,"sumber"?: string,"tanggal"?: string
                  }
                  Relationships: [

                  ]
                },"penutupan_harian": {
                  Row: {
                    "dijalankan_oleh": string | null,"dijalankan_pada": string,"jumlah_alpha": number,"sumber": string,"tanggal": string
                  }
                  ComputedFields: never
                  Insert: {
                    "dijalankan_oleh"?: string | null,"dijalankan_pada"?: string,"jumlah_alpha"?: number,"sumber": string,"tanggal": string
                  }
                  Update: {
                    "dijalankan_oleh"?: string | null,"dijalankan_pada"?: string,"jumlah_alpha"?: number,"sumber"?: string,"tanggal"?: string
                  }
                  Relationships: [

                  ]
                },"pengajuan_izin": {
                  Row: {
                    "alasan": string,"asal": string,"catatan_peninjau": string | null,"diajukan_oleh": string | null,"diajukan_pada": string,"ditinjau_oleh": string | null,"ditinjau_pada": string | null,"id": string,"jenis": string,"pegawai_id": string,"status": string,"tanggal_mulai": string,"tanggal_selesai": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alasan": string,"asal"?: string,"catatan_peninjau"?: string | null,"diajukan_oleh"?: string | null,"diajukan_pada"?: string,"ditinjau_oleh"?: string | null,"ditinjau_pada"?: string | null,"id"?: string,"jenis": string,"pegawai_id": string,"status"?: string,"tanggal_mulai": string,"tanggal_selesai": string,"updated_at"?: string
                  }
                  Update: {
                    "alasan"?: string,"asal"?: string,"catatan_peninjau"?: string | null,"diajukan_oleh"?: string | null,"diajukan_pada"?: string,"ditinjau_oleh"?: string | null,"ditinjau_pada"?: string | null,"id"?: string,"jenis"?: string,"pegawai_id"?: string,"status"?: string,"tanggal_mulai"?: string,"tanggal_selesai"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "pengajuan_izin_pegawai_id_fkey"
      columns: ["pegawai_id"]
isOneToOne: false
      referencedRelation: "pegawai_desa"
      referencedColumns: ["id"]
    }
                  ]
                },"agenda_dinas_luar": {
                  Row: {
                    "created_at": string,"dibuat_oleh": string | null,"id": string,"judul": string,"keterangan": string,"nomor_surat_tugas": string,"status": string,"tanggal_mulai": string,"tanggal_selesai": string,"tujuan": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dibuat_oleh"?: string | null,"id"?: string,"judul": string,"keterangan"?: string,"nomor_surat_tugas"?: string,"status"?: string,"tanggal_mulai": string,"tanggal_selesai": string,"tujuan"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"dibuat_oleh"?: string | null,"id"?: string,"judul"?: string,"keterangan"?: string,"nomor_surat_tugas"?: string,"status"?: string,"tanggal_mulai"?: string,"tanggal_selesai"?: string,"tujuan"?: string,"updated_at"?: string
                  }
                  Relationships: [

                  ]
                },"agenda_peserta": {
                  Row: {
                    "agenda_id": string,"pegawai_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agenda_id": string,"pegawai_id": string
                  }
                  Update: {
                    "agenda_id"?: string,"pegawai_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "agenda_peserta_agenda_id_fkey"
      columns: ["agenda_id"]
isOneToOne: false
      referencedRelation: "agenda_dinas_luar"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "agenda_peserta_pegawai_id_fkey"
      columns: ["pegawai_id"]
isOneToOne: false
      referencedRelation: "pegawai_desa"
      referencedColumns: ["id"]
    }
                  ]
                },"koreksi_absensi": {
                  Row: {
                    "absensi_id": string | null,"alasan": string,"dikoreksi_oleh": string | null,"dikoreksi_pada": string,"id": string,"nilai_baru": unknown,"nilai_lama": unknown,"pegawai_id": string,"tanggal": string
                  }
                  ComputedFields: never
                  Insert: {
                    "absensi_id"?: string | null,"alasan": string,"dikoreksi_oleh"?: string | null,"dikoreksi_pada"?: string,"id"?: string,"nilai_baru": unknown,"nilai_lama"?: unknown,"pegawai_id": string,"tanggal": string
                  }
                  Update: {
                    "absensi_id"?: string | null,"alasan"?: string,"dikoreksi_oleh"?: string | null,"dikoreksi_pada"?: string,"id"?: string,"nilai_baru"?: unknown,"nilai_lama"?: unknown,"pegawai_id"?: string,"tanggal"?: string
                  }
                  Relationships: [

                  ]
                },"lampiran": {
                  Row: {
                    "agenda_id": string | null,"created_at": string,"diunggah_oleh": string | null,"id": string,"mime": string,"nama_asli": string,"path": string,"pengajuan_id": string | null,"ukuran": number
                  }
                  ComputedFields: never
                  Insert: {
                    "agenda_id"?: string | null,"created_at"?: string,"diunggah_oleh"?: string | null,"id"?: string,"mime": string,"nama_asli": string,"path": string,"pengajuan_id"?: string | null,"ukuran": number
                  }
                  Update: {
                    "agenda_id"?: string | null,"created_at"?: string,"diunggah_oleh"?: string | null,"id"?: string,"mime"?: string,"nama_asli"?: string,"path"?: string,"pengajuan_id"?: string | null,"ukuran"?: number
                  }
                  Relationships: [

                  ]
                },"notifikasi": {
                  Row: {
                    "dibaca_pada": string | null,"dibuat_pada": string,"id": string,"isi": string,"jenis": string,"judul": string,"kunci_dedup": string | null,"penerima_id": string,"tautan": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "dibaca_pada"?: string | null,"dibuat_pada"?: string,"id"?: string,"isi"?: string,"jenis": string,"judul": string,"kunci_dedup"?: string | null,"penerima_id": string,"tautan"?: string | null
                  }
                  Update: {
                    "dibaca_pada"?: string | null,"dibuat_pada"?: string,"id"?: string,"isi"?: string,"jenis"?: string,"judul"?: string,"kunci_dedup"?: string | null,"penerima_id"?: string,"tautan"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifikasi_penerima_id_fkey"
      columns: ["penerima_id"]
isOneToOne: false
      referencedRelation: "profil"
      referencedColumns: ["id"]
    }
                  ]
                },"antrean_notifikasi": {
                  Row: {
                    "dijadwalkan_pada": string,"dikirim_pada": string | null,"id": string,"notifikasi_id": string,"percobaan": number,"pesan_error": string | null,"saluran": string,"status": string,"tujuan": string
                  }
                  ComputedFields: never
                  Insert: {
                    "dijadwalkan_pada"?: string,"dikirim_pada"?: string | null,"id"?: string,"notifikasi_id": string,"percobaan"?: number,"pesan_error"?: string | null,"saluran": string,"status"?: string,"tujuan": string
                  }
                  Update: {
                    "dijadwalkan_pada"?: string,"dikirim_pada"?: string | null,"id"?: string,"notifikasi_id"?: string,"percobaan"?: number,"pesan_error"?: string | null,"saluran"?: string,"status"?: string,"tujuan"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "antrean_notifikasi_notifikasi_id_fkey"
      columns: ["notifikasi_id"]
isOneToOne: false
      referencedRelation: "notifikasi"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            aturan_jam_kerja: {
              Args: { p_tanggal: string }
              Returns: { hari_kerja: boolean; jam_masuk: string; jam_pulang: string; toleransi_menit: number; batas_terlambat: string; nama_periode: string }[]
            }
            hari_kerja_efektif: {
              Args: { p_tanggal: string }
              Returns: boolean
            }
            pegawai_wajib_hadir: {
              Args: { p_pegawai_id: string; p_tanggal: string }
              Returns: boolean
            }
            status_masuk: {
              Args: { p_tanggal: string; p_jam: string }
              Returns: string
            }
            tutup_hari: {
              Args: { p_tanggal: string; p_sumber: string; p_oleh?: string | null }
              Returns: number
            }
            tutup_hari_ini_bila_waktunya: {
              Args: Record<string, never>
              Returns: undefined
            }
            catat_masuk: {
              Args: { p_pegawai_id: string; p_sumber: string; p_lat: number | null; p_lng: number | null; p_akurasi: number | null; p_oleh: string | null }
              Returns: Database["public"]["Tables"]["absensi_harian"]["Row"][]
            }
            catat_pulang: {
              Args: { p_pegawai_id: string; p_sumber: string; p_konfirmasi_awal: boolean; p_oleh: string | null }
              Returns: Database["public"]["Tables"]["absensi_harian"]["Row"][]
            }
            buat_id_pegawai: {
              Args: Record<string, never>
              Returns: string
            }
            terapkan_rentang_absensi: {
              Args: { p_pegawai_id: string; p_dari: string; p_sampai: string; p_status: string; p_keterangan: string; p_sumber: string; p_izin_id: string | null; p_agenda_id: string | null; p_oleh: string | null }
              Returns: { diterapkan: number; dilewati: unknown }[]
            }
            buat_pengajuan: {
              Args: { p_pegawai_id: string; p_jenis: string; p_mulai: string; p_selesai: string; p_alasan: string; p_asal: string; p_oleh: string | null }
              Returns: Database["public"]["Tables"]["pengajuan_izin"]["Row"]
            }
            setujui_pengajuan: {
              Args: { p_id: string; p_oleh: string | null; p_catatan?: string | null }
              Returns: { diterapkan: number; dilewati: unknown }[]
            }
            tolak_pengajuan: {
              Args: { p_id: string; p_oleh: string | null; p_catatan: string }
              Returns: undefined
            }
            batalkan_pengajuan: {
              Args: { p_id: string; p_oleh: string | null; p_boleh_semua: boolean }
              Returns: undefined
            }
            buat_agenda: {
              Args: { p_judul: string; p_tujuan: string; p_nomor_surat: string; p_keterangan: string; p_mulai: string; p_selesai: string; p_peserta: string[]; p_oleh: string | null }
              Returns: Database["public"]["Tables"]["agenda_dinas_luar"]["Row"]
            }
            batalkan_agenda: {
              Args: { p_id: string; p_oleh: string | null }
              Returns: undefined
            }
            koreksi_catatan_absensi: {
              Args: { p_pegawai_id: string; p_tanggal: string; p_status: string; p_jam_masuk: string | null; p_jam_pulang: string | null; p_keterangan: string; p_alasan: string; p_oleh: string | null }
              Returns: Database["public"]["Tables"]["absensi_harian"]["Row"]
            }
            buat_pengingat_masuk: {
              Args: Record<string, never>
              Returns: number
            }
            buat_pengingat_pulang: {
              Args: Record<string, never>
              Returns: number
            }
            buat_ringkasan_harian: {
              Args: Record<string, never>
              Returns: number
            }
            bersihkan_data_lama: {
              Args: Record<string, never>
              Returns: undefined
            }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
