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
                    "aktif": boolean,"created_at": string,"dusun": string | null,"id": string,"jabatan": string,"nama": string,"nipd": string,"tanggal_berhenti": string | null,"tanggal_mulai": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aktif"?: boolean,"created_at"?: string,"dusun"?: string | null,"id": string,"jabatan": string,"nama": string,"nipd": string,"tanggal_berhenti"?: string | null,"tanggal_mulai"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "aktif"?: boolean,"created_at"?: string,"dusun"?: string | null,"id"?: string,"jabatan"?: string,"nama"?: string,"nipd"?: string,"tanggal_berhenti"?: string | null,"tanggal_mulai"?: string | null,"updated_at"?: string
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
                },"profil": {
                  Row: {
                    "aktif": boolean,"created_at": string,"id": string,"nama": string,"pegawai_id": string | null,"peran": string,"updated_at": string,"username": string,"wajib_ganti_password": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "aktif"?: boolean,"created_at"?: string,"id": string,"nama": string,"pegawai_id"?: string | null,"peran": string,"updated_at"?: string,"username": string,"wajib_ganti_password"?: boolean
                  }
                  Update: {
                    "aktif"?: boolean,"created_at"?: string,"id"?: string,"nama"?: string,"pegawai_id"?: string | null,"peran"?: string,"updated_at"?: string,"username"?: string,"wajib_ganti_password"?: boolean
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
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            [_ in never]: never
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
